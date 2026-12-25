/**
 * world.js: everything between battles.
 *
 *  1. Map building   Pure functions. Regions and dungeon floors are grown from the
 *                    descriptions in data/, always the same way, so no map is stored.
 *  2. solveFloor     Plays a floor on paper. A floor that cannot be finished is thrown
 *                    away and grown again, so keys and puzzles can never lock you out.
 *  3. Art            Tiles are painted once onto small canvases and reused.
 *  4. World          Movement, roaming foes, talking, chests, puzzles, travel.
 */
import {
  Data, RARITY, Inv, Quests, Sound, THEMES, UI, Hud, Town, Game,
  heroStats, healParty, partyLevel, rollGear, gearName, clamp, makeRng, weighted, el, isTouch, icon, spriteSVG, shade
} from './engine.js';

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const D4 = Object.values(DIRS);
const key = (x, y) => `${x},${y}`;

/* ════════════════════════ 1a. Growing a region ════════════════════════ */

/** Smooth 0..1 noise. */
function noise(seed, scale) {
  const r = makeRng(seed), g = Array.from({ length: 4096 }, r);
  const at = (x, y) => g[(x * 73 + y * 179 + 4096) & 4095], s = t => t * t * (3 - 2 * t);
  return (x, y) => {
    x /= scale; y /= scale;
    const i = Math.floor(x), j = Math.floor(y), u = s(x - i), v = s(y - j);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

/** Cheapest route over a grid. Used for laying roads and for tap-to-walk. */
export function route(w, h, from, to, cost) {
  const dist = new Float64Array(w * h).fill(Infinity), prev = new Int32Array(w * h).fill(-1), heap = [[0, from[1] * w + from[0]]];
  const goal = to[1] * w + to[0];
  dist[heap[0][1]] = 0;
  while (heap.length) {
    const [d, i] = heap[0], tail = heap.pop();
    if (heap.length) { // sift down
      let p = 0;
      heap[0] = tail;
      for (;;) { const l = p * 2 + 1, q = l + 1 < heap.length && heap[l + 1][0] < heap[l][0] ? l + 1 : l; if (q >= heap.length || heap[q][0] >= heap[p][0]) break; [heap[p], heap[q]] = [heap[q], heap[p]]; p = q; }
    }
    if (d > dist[i]) continue;
    if (i === goal) break;
    const x = i % w, y = (i - x) / w;
    for (const [dx, dy] of D4) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx, nd = d + (n === goal ? 1 : cost(nx, ny));
      if (nd >= dist[n]) continue;
      dist[n] = nd; prev[n] = i;
      let c = heap.push([nd, n]) - 1; // sift up
      while (c) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; }
    }
  }
  if (dist[goal] === Infinity) return null;
  const path = [];
  for (let i = goal; i !== -1; i = prev[i]) path.push([i % w, Math.floor(i / w)]);
  return path.reverse();
}

/** Tiles: . ground  , tall grass  = road  + bridge  T tree  M rock  W water  B building */
const REGION_BLOCK = 'TMWB';

export function buildRegion(id) {
  const R = Data.REGIONS[id], { w, h, land } = R, t = Array.from({ length: h }, () => Array(w).fill('.'));
  const rng = makeRng(`${id}-${R.seed}`), high = noise(`${id}h${R.seed}`, 7), wet = noise(`${id}w${R.seed}`, 5);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = high(x, y), m = wet(x, y), rim = Math.min(x, y, w - 1 - x, h - 1 - y);
    if (rim < 2 || rim < 4 && rng.chance(0.55)) t[y][x] = land.edge;
    else if (e < land.water) t[y][x] = 'W';
    else if (e > land.rock) t[y][x] = 'M';
    else if (m > land.tree) t[y][x] = rng.chance(0.78) ? 'T' : '.';
    else if (m < land.grass) t[y][x] = ',';
    else if (rng.chance(0.035)) t[y][x] = 'T';
  }
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const clear = (cx, cy, rx, ry = rx) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (inside(x, y) && ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.15) t[y][x] = '.'; };
  const ents = [], town = R.town, add = e => { ents.push(e); return e; };

  clear(town.x, town.y, 9, 6);
  for (const s of R.shrines) clear(s.x, s.y, 2);
  clear(R.gate.x, R.gate.y + 1, 3, 2.5);
  for (const b of town.buildings) {
    const x = town.x + b.dx, y = town.y + b.dy;
    clear(x + 1, y + 1, 3, 2.5);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) t[y + j][x + i] = 'B';
    add({ t: 'building', x: x + 1, y: y + 1, bx: x, by: y, ...b, block: true });
  }
  { // the bell tower stands three wide and two deep, its door in the middle of the front
    const { x, y } = R.gate;
    for (let j = -1; j < 1; j++) for (let i = -1; i < 2; i++) t[y + j][x + i] = 'B';
    add({ t: 'gate', x, y, dungeon: R.gate.dungeon, block: true });
  }
  const cost = (x, y) => {
    const rim = Math.min(x, y, w - 1 - x, h - 1 - y);
    return rim < 2 ? 60 : { '=': 0.6, '+': 0.6, '.': 1, ',': 1.1, T: 2.5, M: 4, W: 4.5, B: Infinity }[t[y][x]] + wet(x * 2, y * 2) * 1.5;
  };
  const lay = (from, to, road) => {
    for (const [x, y] of route(w, h, from, to, cost) || []) {
      const c = t[y][x];
      if (c === 'B') continue;
      if (road) t[y][x] = c === 'W' || c === '+' ? '+' : '=';
      else if (REGION_BLOCK.includes(c)) t[y][x] = c === 'W' ? '+' : '.';
    }
  };
  const hub = [town.x, town.y];
  for (const b of town.buildings) lay(hub, [town.x + b.dx + 1, town.y + b.dy + 2], true);
  for (const s of R.shrines) { lay(hub, [s.x, s.y + 1], true); add({ t: 'shrine', ...s, block: true }); }
  lay(hub, [R.gate.x, R.gate.y + 1], true);
  for (const e of R.exits) { lay(hub, [e.x, e.y], true); add({ t: 'exit', ...e }); }
  for (const [nid, n] of Object.entries(Data.NPCS)) if (n.region === id && !n.indoors) {
    const x = n.at ? n.at[0] : town.x + n.dx, y = n.at ? n.at[1] : town.y + n.dy;
    if (REGION_BLOCK.includes(t[y][x])) t[y][x] = '.';
    lay(hub, [x, y + 1], false);
    add({ t: 'npc', x, y, npc: nid, block: true });
  }
  const taken = new Set(ents.map(e => key(e.x, e.y)));
  const place = (e, x, y) => { clear(x, y, 1); lay(hub, [x, y + 1], false); taken.add(key(x, y)); add({ ...e, x, y, block: true }); };
  for (const s of R.spots || []) place({ t: 'spot', ...s }, s.x, s.y);
  for (const b of R.bounties || []) place({ t: 'bounty', ...b }, b.x, b.y);
  // Chests and ore sit in quiet corners, well apart, off the road.
  const scatter = (n, kind, far) => {
    for (let i = 0, tries = 0; i < n && tries < 4000; tries++) {
      const x = rng.int(5, w - 6), y = rng.int(5, h - 7);
      if ('=+WB'.includes(t[y][x]) || t[y + 1][x] === 'B' || Math.hypot(x - town.x, (y - town.y) * 1.4) < 11 || ents.some(e => Math.hypot(e.x - x, e.y - y) < (e.t === kind ? far : 4))) continue;
      place({ t: kind, id: `${kind}${i}` }, x, y);
      i++;
    }
  };
  scatter(R.chests, 'chest', 11);
  scatter(R.ore, 'ore', 8);
  // Something placed late may stand on an earlier trail, so walk every trail once more around it.
  const solid = new Set(ents.filter(e => e.block).map(e => key(e.x, e.y)));
  for (const e of ents) if (['npc', 'spot', 'bounty', 'chest', 'ore'].includes(e.t)) {
    const p = route(w, h, hub, [e.x, e.y + 1], (x, y) => solid.has(key(x, y)) ? Infinity : cost(x, y));
    for (const [x, y] of p || []) if (REGION_BLOCK.includes(t[y][x])) t[y][x] = t[y][x] === 'W' ? '+' : '.';
  }
  return { kind: 'region', id, w, h, t: t.map(r => r.join('')), ents };
}

/* ════════════════════════ 1b. Growing a dungeon floor ════════════════════════ */

const CW = 12, CH = 10; // each room lives in its own cell, so passages can never touch by accident
const CHIMES = ['Owl', 'Hare', 'Stag', 'Fox', 'Moth'];

const FLOORS = new Map();
export function buildFloor(did, n) {
  const id = `${did}:${n}`;
  if (FLOORS.has(id)) return FLOORS.get(id);
  const spec = Data.DUNGEONS[did].floors[n];
  for (let a = 0; a < 400; a++) {
    const f = growFloor(did, n, spec, makeRng(`${did}/${n}/${spec.seed || 0}/${a}`));
    if (f && solveFloor(f).ok) { f.attempt = a; FLOORS.set(id, f); return f; }
  }
  throw new Error(`No solvable layout for ${id}. Give it more rooms or fewer gates.`);
}

function growFloor(did, n, spec, rng) {
  const { cols, rows } = spec, count = cols * rows, W = cols * CW + 1, H = rows * CH + 1;
  const t = Array.from({ length: H }, () => Array(W).fill('#')), ents = [];
  const gates = spec.gates || [], add = e => { e.id = `${e.t}${ents.length}`; ents.push(e); return e; };
  const rooms = Array.from({ length: count }, (_, i) => ({ i, cx: i % cols, cy: Math.floor(i / cols), parent: -1, kids: [], depth: 0, zone: 0, use: null, salt: rng() })); // salt breaks ties the same way in every browser
  const near = i => D4.map(([dx, dy]) => [rooms[i].cx + dx, rooms[i].cy + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < cols && y < rows).map(([x, y]) => y * cols + x);

  // A branching tree of rooms from the entrance; the deepest one is the goal.
  const start = rng.pick([0, cols - 1, count - cols, count - 1]), seen = new Set([start]), stack = [start];
  while (stack.length) {
    const at = rng.chance(0.65) ? stack[stack.length - 1] : rng.pick(stack), opts = near(at).filter(i => !seen.has(i));
    if (!opts.length) { stack.splice(stack.indexOf(at), 1); continue; }
    const to = rng.pick(opts);
    seen.add(to); stack.push(to);
    rooms[to].parent = at; rooms[to].depth = rooms[at].depth + 1; rooms[at].kids.push(to);
  }
  const goal = rooms.filter(r => !r.kids.length).sort((a, b) => b.depth - a.depth || a.salt - b.salt)[0].i, path = [];
  for (let i = goal; i !== -1; i = rooms[i].parent) path.unshift(i);
  const links = path.length - 1, foe = spec.elite || spec.boss ? 1 : 0; // the last link is kept free for the guardian
  if (links - foe < gates.length + 1) return null;
  rooms[start].use = 'start'; rooms[goal].use = 'goal';

  // Gates cut the main path into zones. What opens a gate always lies in the zone before it.
  const edge = new Map(); // child room → kind of link
  gates.forEach((g, k) => { let at = Math.max(1, Math.round((k + 1) * (links - foe) / (gates.length + 0.6))); while (edge.has(path[at]) && at < links) at++; edge.set(path[at], { gate: g, k }); });
  if (edge.size !== gates.length || foe && edge.has(goal)) return null;
  const walk = i => { for (const c of rooms[i].kids) { rooms[c].zone = rooms[i].zone + (edge.get(c)?.gate ? 1 : 0); walk(c); } };
  walk(start);
  const free = z => rooms.filter(r => r.zone === z && !r.use).sort((a, b) => a.kids.length - b.kids.length || a.salt - b.salt);
  const claim = (z, use) => { const r = free(z)[0]; if (r) r.use = use; return r || rooms.find(x => x.zone === z && (x.i === start || x.i !== goal)); };
  const plan = [];
  for (const [child, e] of [...edge].sort((a, b) => a[1].k - b[1].k)) {
    const z = rooms[child].zone - 1, r = claim(z, e.gate);
    if (!r) return null;
    if (['boulder', 'chimes'].includes(e.gate) && r.use !== e.gate) return null;
    plan.push({ ...e, child, room: r, tablet: e.gate === 'chimes' ? claim(z, 'tablet') : null });
  }
  // One leaf hides behind a cracked wall; another may sit behind the opposite colour of bars.
  const leaves = () => rooms.filter(r => !r.kids.length && !r.use && r.i !== goal && !edge.has(r.i));
  const cache = [];
  if (spec.secret) { const r = leaves()[0]; if (!r) return null; r.use = 'secret'; edge.set(r.i, { secret: true }); cache.push(r); }
  if (gates.includes('sluice')) { const r = leaves().find(x => x.zone === plan.find(p => p.gate === 'sluice').child); if (r) { r.use = 'red'; edge.set(r.i, { red: true }); cache.push(r); } }
  for (let i = 0; i < (spec.warps || 0); i++) { const c = rooms.filter(r => r.parent >= 0 && !edge.has(r.i) && r.i !== goal && r.use !== 'secret'); if (!c.length) return null; edge.set(rng.pick(c).i, { warp: true }); }
  for (let i = 0; i < (spec.ice || 0); i++) { const c = rooms.filter(r => !r.use && r.kids.length); if (!c.length) return null; rng.pick(c).use = 'ice'; }

  for (const r of rooms) {
    const big = ['goal', 'boulder', 'chimes', 'ice'].includes(r.use);
    r.w = big ? 9 : rng.int(5, 9); r.h = big ? 7 : rng.int(4, 7);
    r.x = r.cx * CW + 2 + rng.int(0, CW - 3 - r.w); r.y = r.cy * CH + 2 + rng.int(0, CH - 3 - r.h);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) t[y][x] = r.use === 'ice' ? '~' : '.';
  }
  const mouths = new Set();
  const dig = (a, b) => { // returns the doorway tile on a's side
    const A = rooms[a], B = rooms[b], flat = A.cy === B.cy, pts = [];
    if (flat) {
      const s = B.cx > A.cx ? 1 : -1, ya = rng.int(A.y + 1, A.y + A.h - 2), yb = rng.int(B.y + 1, B.y + B.h - 2), mid = Math.max(A.cx, B.cx) * CW;
      const xa = s > 0 ? A.x + A.w : A.x - 1, xb = s > 0 ? B.x - 1 : B.x + B.w;
      for (let x = xa; x !== mid; x += s) pts.push([x, ya]);
      for (let y = ya; y !== yb; y += Math.sign(yb - ya)) pts.push([mid, y]);
      for (let x = mid; x !== xb + s; x += s) pts.push([x, yb]);
      mouths.add(key(xa - s, ya)); mouths.add(key(xb + s, yb));
    } else {
      const s = B.cy > A.cy ? 1 : -1, xa = rng.int(A.x + 1, A.x + A.w - 2), xb = rng.int(B.x + 1, B.x + B.w - 2), mid = Math.max(A.cy, B.cy) * CH;
      const ya = s > 0 ? A.y + A.h : A.y - 1, yb = s > 0 ? B.y - 1 : B.y + B.h;
      for (let y = ya; y !== mid; y += s) pts.push([xa, y]);
      for (let x = xa; x !== xb; x += Math.sign(xb - xa)) pts.push([x, mid]);
      for (let y = mid; y !== yb + s; y += s) pts.push([xb, y]);
      mouths.add(key(xa, ya - s)); mouths.add(key(xb, yb + s));
    }
    for (const [x, y] of pts) t[y][x] = '.';
    return { door: pts[0], pts };
  };
  const spotIn = r => { // an open tile that does not crowd a doorway
    for (let i = 0; i < 80; i++) {
      const x = rng.int(r.x, r.x + r.w - 1), y = rng.int(r.y, r.y + r.h - 1);
      if (t[y][x] !== '.' || ents.some(e => Math.abs(e.x - x) + Math.abs(e.y - y) < 2) || [[0, 0], ...D4].some(([dx, dy]) => mouths.has(key(x + dx, y + dy)))) continue;
      return { x, y };
    }
    return null;
  };
  const put = (r, e) => { const p = spotIn(r); return p ? add({ ...e, ...p }) : null; };

  const halls = [];
  let warped = [];
  for (const r of rooms) if (r.parent >= 0) {
    const e = edge.get(r.i) || {};
    if (e.warp) { warped.push(r); continue; }
    const { door: [x, y], pts } = dig(r.parent, r.i);
    if (e.gate) { const p = plan.find(q => q.child === r.i); p.at = add({ t: { lock: 'lock', sluice: 'bars' }[e.gate] || 'portcullis', x, y, block: true, blue: e.gate === 'sluice' }); }
    else if (e.secret) add({ t: 'secret', x, y, block: true });
    else if (e.red) add({ t: 'bars', x, y, red: true });
    else if (r.i === goal && foe && spec.elite) add({ t: 'elite', x, y, foe: spec.elite, block: true });
    else if (r.i !== goal) halls.push(pts);
  }
  for (const r of rooms) for (const o of near(r.i)) // a few loops, never across a gate or into a hidden room
    if (o > r.i && rooms[o].parent !== r.i && r.parent !== o && r.zone === rooms[o].zone && ![r, rooms[o]].some(x => ['secret', 'red', 'goal'].includes(x.use)) && rng.chance(0.28)) dig(r.i, o);

  // Ice rooms: rocks to stop against. solveFloor proves every doorway can be reached.
  for (const r of rooms) if (r.use === 'ice') for (let i = 0; i < 7; i++) { const x = rng.int(r.x, r.x + r.w - 1), y = rng.int(r.y, r.y + r.h - 1); if (!mouths.has(key(x, y))) t[y][x] = 'R'; }

  const S = rooms[start], G = rooms[goal], mid = r => ({ x: r.x + (r.w >> 1), y: r.y + (r.h >> 1) });
  add({ t: 'up', ...mid(S) });
  if (spec.boss) add({ t: 'boss', ...mid(G), foe: spec.boss, block: true }); else add({ t: 'down', ...mid(G) });
  for (const r of warped) { const a = put(rooms[r.parent], { t: 'warp' }), b = put(r, { t: 'warp' }); if (!a || !b) return null; a.to = [b.x, b.y]; b.to = [a.x, a.y]; }
  for (const p of plan) {
    const g = p.at, r = p.room, c = { x: r.x + 4, y: r.y + 3 };
    if (p.gate === 'lock') { if (!put(r, { t: 'key', block: true })) return null; }
    if (p.gate === 'lever') { if (!put(r, { t: 'lever', gate: g.id, block: true })) return null; }
    if (p.gate === 'sluice') { if (!put(r, { t: 'sluice', block: true }) || !put(rooms[p.child], { t: 'sluice', block: true })) return null; }
    if (p.gate === 'boulder') { const s = rng.pick([-1, 1]); add({ t: 'plate', x: c.x + 2 * s, y: c.y + rng.pick([-1, 1]), gate: g.id }); add({ t: 'boulder', x: c.x - s, y: c.y, block: true, room: [r.x, r.y, r.w, r.h] }); }
    if (p.gate === 'chimes') {
      const names = CHIMES.map(x => [rng(), x]).sort((a, b) => a[0] - b[0]).slice(0, spec.chimes || 3).map(x => x[1]), order = names.map(x => [rng(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
      names.forEach((name, i) => add({ t: 'chime', x: r.x + 1 + Math.round(i * 6 / (names.length - 1)), y: c.y + (i % 2 ? 1 : -1), name, gate: g.id, order, block: true }));
      if (!put(p.tablet && p.tablet !== r ? p.tablet : r, { t: 'tablet', order, block: true })) return null;
    }
  }
  for (const r of cache) if (!put(r, { t: 'chest', rich: true, block: true })) return null;
  const leafFirst = rooms.filter(r => !['start', 'goal', 'ice', 'secret', 'red', 'chimes', 'boulder'].includes(r.use)).sort((a, b) => a.kids.length - b.kids.length || a.salt - b.salt);
  if (!leafFirst.length) return null;
  for (let i = 0; i < (spec.chests || 0); i++) if (!put(leafFirst[i % leafFirst.length], { t: 'chest', block: true })) return null;
  if (spec.note !== undefined && !put(leafFirst[leafFirst.length - 1], { t: 'note', text: spec.note, block: true })) return null;
  if (spec.lamp && !put(S, { t: 'lamp', block: true })) return null;

  // Traps go last: spikes in passages (they rise and fall with your steps), snares under room floors.
  for (let i = 0; i < (spec.spikes || 0) && halls.length; i++) { const p = halls.splice(Math.floor(rng() * halls.length), 1)[0]; p.slice(1, 5).forEach(([x, y]) => { if (t[y][x] === '.' && !ents.some(e => e.x === x && e.y === y)) t[y][x] = '^'; }); }
  for (let i = 0; i < (spec.snares || 0); i++) { const p = spotIn(rng.pick(leafFirst)); if (p) t[p.y][p.x] = 'o'; }
  return { kind: 'dungeon', id: did, floor: n, w: W, h: H, t: t.map(r => r.join('')), ents, start: { x: mid(S).x, y: mid(S).y } };
}

/* ════════════════════════ 2. Proof that a floor can be finished ════════════════════════ */

/** Where one step from (x,y) ends, sliding over ice. blocked(x,y) says what stops you. */
export function slide(t, x, y, [dx, dy], blocked) {
  if (blocked(x + dx, y + dy)) return null;
  x += dx; y += dy;
  while (t[y][x] === '~' && !blocked(x + dx, y + dy)) { x += dx; y += dy; }
  return [x, y];
}

export function solveFloor(f) {
  const { t, ents, w } = f, at = new Map(ents.map(e => [key(e.x, e.y), e])), open = new Set(), used = new Set();
  let states;
  const enc = (x, y, s) => (y * w + x) * 2 + s;
  const flood = (from, back) => {
    const seen = new Set([from]), q = [from], links = back ? new Map() : null;
    while (q.length) {
      const c = q.pop(), s = c & 1, i = c >> 1, x = i % w, y = (i - x) / w;
      const blocked = (a, b) => { const c2 = t[b]?.[a]; if (!c2 || c2 === '#' || c2 === 'R') return true; const e = at.get(key(a, b)); if (!e || open.has(e.id)) return false; if (e.t === 'bars') return e.blue ? !s : !!s; return !!e.block; };
      const go = n => { if (links) { if (!links.has(n)) links.set(n, []); links.get(n).push(c); } if (!seen.has(n)) { seen.add(n); q.push(n); } };
      for (const d of D4) {
        const p = slide(t, x, y, d, blocked);
        if (p) go(enc(p[0], p[1], s));
        if (at.get(key(x + d[0], y + d[1]))?.t === 'sluice') go(enc(x, y, 1 - s));
      }
      const e = at.get(key(x, y));
      if (e?.t === 'warp') go(enc(e.to[0], e.to[1], s));
    }
    return { seen, links };
  };
  const touch = e => [[0, 0], ...D4].some(([dx, dy]) => [0, 1].some(s => states.has(enc(e.x + dx, e.y + dy, s))));
  const from = enc(f.start.x, f.start.y, 0);
  for (let go = true; go;) {
    go = false;
    states = flood(from).seen;
    const keys = ents.filter(e => e.t === 'key' && touch(e)).length;
    for (const e of ents) {
      if (open.has(e.id)) continue;
      let ok = false;
      if (e.t === 'secret' || e.t === 'elite') ok = touch(e);
      if (e.t === 'lock') ok = touch(e) && keys > used.size;
      if (e.t === 'portcullis') { const by = ents.filter(x => x.gate === e.id); ok = by.length > 0 && by.every(touch) && (!by.some(x => x.t === 'chime') || ents.some(x => x.t === 'tablet' && touch(x))); }
      if (ok) { if (e.t === 'lock') used.add(e.id); open.add(e.id); go = true; }
    }
  }
  const lost = ents.filter(e => !['bars'].includes(e.t) && !touch(e)).map(e => e.id);
  // Ice only slides one way, so also check that every place you can stand still leads home.
  const { seen, links } = flood(from, true), home = new Set([from]), q = [from];
  while (q.length) for (const p of links.get(q.pop()) || []) if (!home.has(p)) { home.add(p); q.push(p); }
  const stuck = [...seen].filter(s => !home.has(s)).length;
  return { ok: !lost.length && !stuck, lost, stuck, reach: seen.size };
}

/* ════════════════════════ 3. Art ════════════════════════ */

const Art = {
  cache: new Map(), sprites: new Map(), ts: 48, dpr: 1,
  /** Paint a tile-sized (or taller) picture once and reuse it. */
  get(id, w, h, paint) {
    let c = this.cache.get(id);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.ceil(w * this.ts * this.dpr); c.height = Math.ceil(h * this.ts * this.dpr);
      const g = c.getContext('2d');
      g.scale(this.ts * this.dpr, this.ts * this.dpr); // painters work in tiles: 1 = one tile
      paint(g, makeRng(id));
      this.cache.set(id, c);
    }
    return c;
  },
  sprite(id, spec) {
    let s = this.sprites.get(id);
    if (!s) { s = new Image(); s.src = `data:image/svg+xml,${encodeURIComponent(spriteSVG(spec).replace('<svg ', '<svg width="256" height="260" '))}`; this.sprites.set(id, s); }
    return s;
  }
};
const poly = (g, c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
const disc = (g, c, x, y, rx, ry = rx) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
const box = (g, c, x, y, w, h, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const line = (g, c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };

/** Ground patches (road, water) with corners rounded wherever the neighbour differs. mask: N1 E2 S4 W8 */
function patch(g, color, mask, inset = 0.06) {
  const [n, e, s, w] = [1, 2, 4, 8].map(b => mask & b), i = inset, r = 0.32;
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(w ? -0.02 : i, n ? -0.02 : i, 1 + (w ? 0.02 : -i) + (e ? 0.02 : -i), 1 + (n ? 0.02 : -i) + (s ? 0.02 : -i), [n || w ? 0 : r, n || e ? 0 : r, s || e ? 0 : r, s || w ? 0 : r]);
  g.fill();
}
const TREES = {
  oak: (g, L, r) => { box(g, L.trunk, 0.43, 1.1, 0.14, 0.42, 0.04); disc(g, shade(L.leaf, -0.25), 0.5, 0.78, 0.44, 0.5); disc(g, L.leaf, 0.46, 0.7, 0.38, 0.42); disc(g, shade(L.leaf, 0.18), 0.36 + r() * 0.1, 0.55, 0.16, 0.13); },
  willow: (g, L, r) => { line(g, L.trunk, 0.12, [0.5, 1.5], [0.47, 0.9], [0.55, 0.5]); disc(g, shade(L.leaf, -0.2), 0.5, 0.55, 0.45, 0.34); for (let i = 0; i < 7; i++) line(g, i % 2 ? L.leaf : shade(L.leaf, -0.2), 0.08, [0.1 + i * 0.133, 0.6], [0.08 + i * 0.137, 1 + r() * 0.32]); disc(g, L.leaf, 0.48, 0.47, 0.36, 0.22); },
  pine: (g, L) => { box(g, L.trunk, 0.44, 1.2, 0.12, 0.32); [[0.62, 0.44], [0.35, 0.36], [0.08, 0.26]].forEach(([y, w], i) => { poly(g, shade(L.leaf, -0.25 + i * 0.08), [0.5, y - 0.02], [0.5 + w, y + 0.68], [0.5 - w, y + 0.68]); poly(g, L.snow, [0.5, y - 0.02], [0.5 + w * 0.42, y + 0.27], [0.5, y + 0.2], [0.5 - w * 0.42, y + 0.27]); }); },
  spire: (g, L, r) => { const h = 0.3 + r() * 0.3; poly(g, L.leaf, [0.2, 1.5], [0.3, h + 0.3], [0.52, h], [0.72, h + 0.4], [0.82, 1.5]); poly(g, shade(L.leaf, -0.25), [0.52, h], [0.72, h + 0.4], [0.82, 1.5], [0.55, 1.5]); line(g, shade(L.leaf, 0.2), 0.03, [0.27, 0.9], [0.52, 0.95]); line(g, shade(L.leaf, 0.2), 0.03, [0.24, 1.2], [0.54, 1.24]); },
  shard: (g, L, r) => { const h = 0.2 + r() * 0.4; poly(g, L.leaf, [0.24, 1.5], [0.36, h], [0.56, 1.5]); poly(g, shade(L.leaf, 0.16), [0.36, h], [0.56, 1.5], [0.42, 1.5]); poly(g, shade(L.leaf, -0.2), [0.5, 1.5], [0.7, h + 0.45], [0.84, 1.5]); poly(g, L.snow, [0.36, h], [0.4, h + 0.28], [0.33, h + 0.25]); }
};
const ENT_ART = { // everything you can touch, painted in a 1×1.5 tile box with its feet at y = 1.5
  chest: (g, o) => { disc(g, '#0004', 0.5, 1.38, 0.38, 0.1); box(g, '#7a4a28', 0.16, 0.95, 0.68, 0.42, 0.05); if (o) box(g, '#2a1a10', 0.2, 0.9, 0.6, 0.14, 0.03); box(g, '#9a6236', 0.14, o ? 0.6 : 0.78, 0.72, 0.24, [0.12, 0.12, 0.02, 0.02]); box(g, '#e0a05a', 0.44, o ? 0.72 : 0.92, 0.12, 0.16, 0.03); box(g, '#e0a05a', 0.14, 1.28, 0.72, 0.05); },
  rich: (g, o) => { disc(g, '#0004', 0.5, 1.38, 0.38, 0.1); box(g, '#2f6a62', 0.16, 0.95, 0.68, 0.42, 0.05); if (o) box(g, '#10252a', 0.2, 0.9, 0.6, 0.14, 0.03); box(g, '#4b9584', 0.14, o ? 0.6 : 0.78, 0.72, 0.24, [0.12, 0.12, 0.02, 0.02]); box(g, '#f3cf92', 0.44, o ? 0.72 : 0.92, 0.12, 0.16, 0.03); box(g, '#f3cf92', 0.14, 1.28, 0.72, 0.05); },
  shrine: g => { disc(g, '#0004', 0.5, 1.4, 0.44, 0.1); box(g, '#8f948a', 0.12, 1.2, 0.76, 0.2, 0.04); box(g, '#a8ac9f', 0.2, 0.4, 0.1, 0.82); box(g, '#858a80', 0.7, 0.4, 0.1, 0.82); box(g, '#b9bcae', 0.1, 0.26, 0.8, 0.16, 0.04); poly(g, '#e0a05a', [0.5, 0.42], [0.63, 0.56], [0.68, 0.9], [0.32, 0.9], [0.37, 0.56]); box(g, '#83cbb2', 0.32, 0.8, 0.36, 0.05); disc(g, '#5b3a22', 0.5, 0.95, 0.05); },
  ore: (g, o, c) => { disc(g, '#0004', 0.5, 1.38, 0.4, 0.1); poly(g, '#6f746f', [0.12, 1.38], [0.2, 0.95], [0.5, 0.78], [0.82, 1], [0.9, 1.38]); poly(g, '#8b908a', [0.2, 0.95], [0.5, 0.78], [0.56, 1.08], [0.3, 1.18]); if (!o) [[0.38, 1.05], [0.62, 1.12], [0.5, 1.28], [0.74, 1.27]].forEach(([x, y]) => poly(g, c, [x, y - 0.08], [x + 0.07, y], [x, y + 0.07], [x - 0.07, y])); },
  key: g => { disc(g, '#0004', 0.5, 1.36, 0.24, 0.07); g.strokeStyle = '#f0c868'; g.lineWidth = 0.08; g.beginPath(); g.arc(0.5, 0.84, 0.13, 0, 7); g.stroke(); line(g, '#f0c868', 0.08, [0.5, 0.97], [0.5, 1.28], [0.62, 1.28]); line(g, '#f0c868', 0.07, [0.5, 1.15], [0.6, 1.15]); },
  lock: g => { box(g, '#5e3d24', 0.02, 0.35, 0.96, 1.15, [0.3, 0.3, 0, 0]); for (let i = 0; i < 4; i++) box(g, '#7d5433', 0.06 + i * 0.225, 0.5, 0.2, 1); box(g, '#3f4a4a', 0.02, 0.72, 0.96, 0.08); box(g, '#3f4a4a', 0.02, 1.25, 0.96, 0.08); box(g, '#f0c868', 0.36, 0.88, 0.28, 0.28, 0.05); disc(g, '#2a1a10', 0.5, 1, 0.05); },
  portcullis: g => { for (let i = 0; i < 5; i++) { box(g, '#56676a', 0.06 + i * 0.2, 0.3, 0.09, 1.1); poly(g, '#56676a', [0.06 + i * 0.2, 1.38], [0.15 + i * 0.2, 1.38], [0.105 + i * 0.2, 1.5]); } [0.5, 0.8, 1.1].forEach(y => box(g, '#74888b', 0, y, 1, 0.07)); },
  secret: g => line(g, '#0009', 0.03, [0.3, 0.75], [0.45, 0.95], [0.38, 1.1], [0.6, 1.25], [0.55, 1.42]),
  lever: (g, o) => { box(g, '#6f746f', 0.22, 1.15, 0.56, 0.25, 0.05); line(g, '#b98a50', 0.09, [0.5, 1.2], o ? [0.78, 0.8] : [0.22, 0.8]); disc(g, o ? '#8fce6c' : '#f0806c', o ? 0.78 : 0.22, 0.78, 0.1); },
  sluice: (g, o) => { box(g, '#6f746f', 0.18, 1.1, 0.64, 0.3, 0.05); g.strokeStyle = o ? '#74b4e6' : '#f0806c'; g.lineWidth = 0.1; g.beginPath(); g.arc(0.5, 0.86, 0.24, 0, 7); g.stroke(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + (o ? 0.5 : 0); line(g, g.strokeStyle, 0.06, [0.5 - Math.cos(a) * 0.24, 0.86 - Math.sin(a) * 0.24], [0.5 + Math.cos(a) * 0.24, 0.86 + Math.sin(a) * 0.24]); } },
  chime: (g, o) => { box(g, '#8b6a42', 0.14, 0.4, 0.08, 1); box(g, '#8b6a42', 0.78, 0.4, 0.08, 1); box(g, '#a57f50', 0.08, 0.34, 0.84, 0.1, 0.03); [0.26, 0.42, 0.58].forEach((x, i) => box(g, o ? '#8fce6c' : '#f3cf92', x, 0.46, 0.1, 0.7 - i * 0.14, 0.03)); },
  tablet: g => { disc(g, '#0004', 0.5, 1.4, 0.36, 0.08); box(g, '#8f948a', 0.18, 0.6, 0.64, 0.8, [0.2, 0.2, 0.02, 0.02]); [0.82, 0.95, 1.08, 1.21].forEach((y, i) => box(g, '#4d534d', 0.28, y, 0.44 - (i % 2) * 0.12, 0.045)); },
  note: g => { box(g, '#8a6240', 0.44, 0.95, 0.12, 0.45); poly(g, '#8a6240', [0.14, 0.86], [0.86, 0.86], [0.78, 1.02], [0.22, 1.02]); poly(g, '#f0e8d4', [0.2, 0.72], [0.5, 0.78], [0.5, 0.92], [0.2, 0.86]); poly(g, '#d9ceb2', [0.8, 0.72], [0.5, 0.78], [0.5, 0.92], [0.8, 0.86]); },
  lamp: g => { box(g, '#4f5d5e', 0.46, 0.7, 0.08, 0.7); box(g, '#4f5d5e', 0.3, 1.34, 0.4, 0.08, 0.03); disc(g, '#f6e7a644', 0.5, 0.6, 0.36); box(g, '#e0a05a', 0.34, 0.42, 0.32, 0.36, 0.06); box(g, '#fff3c4', 0.4, 0.47, 0.2, 0.26, 0.04); },
  plate: (g, o) => { box(g, '#0005', 0.1, 0.64, 0.8, 0.76, 0.1); box(g, o ? '#8fce6c' : '#c9a25f', 0.17, 0.7, 0.66, 0.62, 0.08); box(g, '#0003', 0.3, 0.83, 0.4, 0.36, 0.05); },
  boulder: g => { disc(g, '#0004', 0.5, 1.36, 0.42, 0.12); disc(g, '#7d8580', 0.5, 0.98, 0.42, 0.41); disc(g, '#9ba39d', 0.42, 0.87, 0.26, 0.22); line(g, '#5d6561', 0.03, [0.6, 0.75], [0.68, 0.95], [0.58, 1.15]); },
  warp: g => { [['#c79af255', 0.46], ['#c79af2aa', 0.34], ['#10252a', 0.24], ['#e8d6ff', 0.1]].forEach(([c, r]) => disc(g, c, 0.5, 1.02, r, r * 0.86)); },
  up: g => { for (let i = 0; i < 4; i++) box(g, shade('#a8ac9f', -0.12 * i), 0.08 + i * 0.05, 1.32 - i * 0.2, 0.84 - i * 0.1, 0.18, 0.03); },
  down: g => { box(g, '#0b1b1f', 0.06, 0.56, 0.88, 0.88, 0.05); for (let i = 0; i < 4; i++) box(g, shade('#a8ac9f', -0.2 * i), 0.1 + i * 0.05, 0.6 + i * 0.2, 0.8 - i * 0.1, 0.13, 0.02); },
  grave: g => { disc(g, '#0004', 0.5, 1.4, 0.36, 0.08); box(g, '#8f948a', 0.26, 0.72, 0.48, 0.66, [0.24, 0.24, 0, 0]); box(g, '#5d6561', 0.46, 0.86, 0.08, 0.34); box(g, '#5d6561', 0.36, 0.95, 0.28, 0.07); },
  well: g => { disc(g, '#0004', 0.5, 1.38, 0.46, 0.1); box(g, '#9a8a6a', 0.12, 0.95, 0.76, 0.42, 0.08); disc(g, '#3a4a4a', 0.5, 0.98, 0.34, 0.1); box(g, '#7a5a3c', 0.16, 0.4, 0.07, 0.6); box(g, '#7a5a3c', 0.77, 0.4, 0.07, 0.6); poly(g, '#a86a3c', [0.05, 0.48], [0.5, 0.2], [0.95, 0.48]); },
  cairn: g => { disc(g, '#0004', 0.5, 1.38, 0.42, 0.1); [[1.24, 0.36, 0.15], [1.02, 0.28, 0.13], [0.83, 0.2, 0.11], [0.68, 0.12, 0.08]].forEach(([y, a, b], i) => disc(g, shade('#8f948a', i * 0.12), 0.5 + (i % 2 ? 0.04 : -0.03), y, a, b)); },
  post: (g, o) => { box(g, '#6a4c34', 0.44, 0.5, 0.12, 0.9); line(g, '#6a4c34', 0.07, [0.5, 0.56], [0.76, 0.56]); if (o) disc(g, '#ffd27a55', 0.76, 0.74, 0.3); box(g, o ? '#ffd27a' : '#3f4a4a', 0.66, 0.6, 0.2, 0.26, 0.05); },
  bundle: g => { disc(g, '#0004', 0.5, 1.36, 0.34, 0.08); box(g, '#a8783f', 0.24, 0.98, 0.52, 0.36, 0.14); line(g, '#5e3d24', 0.05, [0.5, 0.98], [0.5, 1.34]); disc(g, '#c9a25f', 0.5, 0.94, 0.12, 0.08); }
};
function paintBars(g, red, up) { const c = red ? '#f0806c' : '#74b4e6'; if (!up) { for (let i = 0; i < 4; i++) box(g, shade(c, -0.35), 0.1 + i * 0.22, 1.28, 0.12, 0.1, 0.03); return; } for (let i = 0; i < 4; i++) { box(g, c, 0.1 + i * 0.22, 0.45, 0.12, 0.95, 0.05); box(g, shade(c, 0.35), 0.12 + i * 0.22, 0.5, 0.03, 0.8); } }
function paintHouse(g, b, L) {
  const roof = { inn: '#a8503c', shop: '#c08a3e', smith: '#56606a', house: L.roof || '#7d6a4c' }[b.kind], wall = L.wall || '#e0d2ae';
  box(g, '#0003', 0.05, 2.4, 2.95, 0.16, 0.06); box(g, wall, 0.18, 1.25, 2.64, 1.22, 0.03); box(g, shade(wall, -0.22), 0.18, 1.25, 2.64, 0.24);
  for (const x of [0.18, 0.95, 1.95, 2.72]) box(g, '#6a4c34', x, 1.3, 0.1, 1.17);
  poly(g, shade(roof, -0.25), [0, 1.42], [0.42, 0.3], [2.58, 0.3], [3, 1.42]); poly(g, roof, [0.04, 1.3], [0.45, 0.3], [2.55, 0.3], [2.96, 1.3]);
  for (let i = 1; i < 4; i++) line(g, shade(roof, -0.18), 0.035, [0.45 - i * 0.1, 0.3 + i * 0.25], [2.55 + i * 0.1, 0.3 + i * 0.25]);
  if (b.kind === 'smith' || b.kind === 'inn') box(g, '#7d8580', 2.05, 0.02, 0.3, 0.55, 0.03);
  box(g, '#4a3020', 1.22, 1.72, 0.56, 0.76, [0.26, 0.26, 0, 0]); disc(g, '#e0a05a', 1.66, 2.13, 0.04);
  for (const x of [0.42, 2.12]) { box(g, '#4a3020', x, 1.66, 0.46, 0.42, 0.04); box(g, '#ffdf93', x + 0.05, 1.71, 0.36, 0.32, 0.02); line(g, '#4a3020', 0.04, [x + 0.23, 1.7], [x + 0.23, 2.05]); }
  if (b.kind !== 'house') { box(g, '#4a3020', 1.24, 1.16, 0.52, 0.42, 0.06); const c = '#f3cf92'; if (b.kind === 'inn') { box(g, c, 1.36, 1.36, 0.3, 0.1, 0.02); disc(g, c, 1.4, 1.32, 0.05); } if (b.kind === 'shop') { disc(g, c, 1.5, 1.4, 0.11); box(g, c, 1.46, 1.23, 0.08, 0.1); } if (b.kind === 'smith') { box(g, c, 1.36, 1.26, 0.28, 0.1, 0.02); box(g, c, 1.47, 1.3, 0.06, 0.2); } }
}
function paintTower(g, L, lit) {
  const s = L.tower || '#8f948a';
  box(g, '#0004', 0, 3.9, 3, 0.16, 0.06);
  poly(g, s, [0.3, 3.95], [0.55, 1.35], [2.45, 1.35], [2.7, 3.95]); poly(g, shade(s, -0.22), [1.9, 1.35], [2.45, 1.35], [2.7, 3.95], [1.95, 3.95]);
  for (let i = 0; i < 9; i++) box(g, shade(s, i % 2 ? 0.1 : -0.14), 0.62 + (i * 0.47) % 1.5, 1.6 + i * 0.24, 0.3, 0.09, 0.02);
  box(g, shade(s, 0.12), 0.42, 1.25, 2.16, 0.16, 0.03); box(g, shade(s, -0.1), 0.62, 0.62, 0.16, 0.66); box(g, shade(s, -0.25), 2.22, 0.62, 0.16, 0.66); box(g, '#0b1b1f', 0.78, 0.62, 1.44, 0.63);
  poly(g, lit ? '#e0a05a' : '#6b5a48', [1.5, 0.64], [1.72, 0.78], [1.82, 1.16], [1.18, 1.16], [1.28, 0.78]);
  poly(g, L.roof || '#55697a', [0.4, 0.66], [1.5, -0.1], [2.6, 0.66]); poly(g, shade(L.roof || '#55697a', -0.25), [1.5, -0.1], [2.6, 0.66], [1.5, 0.66]);
  box(g, '#10181a', 1.08, 2.95, 0.84, 1, [0.42, 0.42, 0, 0]); g.strokeStyle = shade(s, 0.25); g.lineWidth = 0.08; g.beginPath(); g.roundRect(1.08, 2.95, 0.84, 1.02, [0.42, 0.42, 0, 0]); g.stroke();
}

/* ════════════════════════ 4. The living world ════════════════════════ */

const STEP = 150, FOE_STEP = 430, SIGHT = 7;
const packSeen = a => { let s = ''; for (let i = 0; i < a.length; i += 4) s += (a[i] | a[i + 1] << 1 | a[i + 2] << 2 | a[i + 3] << 3).toString(16); return s; };
const readSeen = (s, n) => { const a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = parseInt(s?.[i >> 2] || '0', 16) >> (i & 3) & 1; return a; };

export const World = {
  canvas: null, g: null, state: null, map: null, at: new Map(), foes: [], trail: [], held: [], path: null, busy: true, facing: 'down',
  seen: null, view: null, parity: 0, calmSteps: 0, sparks: [], tween: 1, chimeLog: [],

  mount(stage) {
    this.canvas = el('canvas', { 'aria-label': 'The world. Use the arrow keys to walk and Enter to interact.' });
    this.g = this.canvas.getContext('2d');
    stage.append(this.canvas);
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    new ResizeObserver(() => this.resize()).observe(stage);
    this.resize();
    const dirOf = e => ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' })[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    addEventListener('keydown', e => {
      if (Game.mode !== 'world' || UI.busy() || e.ctrlKey || e.metaKey || e.altKey) return;
      const d = dirOf(e);
      if (d) { e.preventDefault(); this.path = null; if (!this.held.includes(d)) this.held.unshift(d); return; }
      if (['Enter', ' ', 'e', 'E'].includes(e.key) && !e.repeat && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); this.interactAhead(); }
    });
    addEventListener('keyup', e => { const d = dirOf(e); if (d) this.held = this.held.filter(x => x !== d); });
    addEventListener('blur', () => { this.held = []; });
    this.canvas.addEventListener('pointerdown', e => {
      if (Game.mode !== 'world' || UI.busy() || this.busy) return;
      document.activeElement?.blur?.();
      const c = this.camera(), r = this.canvas.getBoundingClientRect();
      this.walkTo(Math.floor((e.clientX - r.left + c.x) / Art.ts), Math.floor((e.clientY - r.top + c.y) / Art.ts));
    });
    this.touchControls(stage);
    let last = performance.now();
    const loop = now => { requestAnimationFrame(loop); const dt = Math.min(60, now - last); last = now; if (Game.mode === 'world' && this.map) { this.update(dt, now); this.draw(now); } };
    requestAnimationFrame(loop);
  },
  /** A thumb pad and an action button, shown on touch screens. Slide the thumb to change direction. */
  touchControls(stage) {
    let dir = null, thumb = null;
    const steer = e => {
      const r = pad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      const d = Math.hypot(x, y) < r.width * 0.1 ? null : Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down';
      if (d === dir) return; // only a change of direction counts, so leaning on a door does not reopen it
      dir = d; pad.dataset.dir = d || ''; this.path = null; this.held = d ? [d] : [];
    };
    const drop = e => { if (e.pointerId === thumb) { thumb = dir = null; pad.dataset.dir = ''; this.held = []; } };
    const pad = el('div.pad', { role: 'group', 'aria-label': 'Move', html: Object.keys(DIRS).map(d => `<svg class="${d}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5l8 12H4z"/></svg>`).join(''),
      onpointerdown: e => { e.preventDefault(); thumb = e.pointerId; try { pad.setPointerCapture(thumb); } catch { /* the finger already left */ } steer(e); },
      onpointermove: e => { if (e.pointerId === thumb) steer(e); }, onpointerup: drop, onpointercancel: drop });
    stage.append(el('div.touchpad', null, pad, el('button.act', { type: 'button', onclick: () => { if (Game.mode === 'world' && !UI.busy()) this.interactAhead(); } }, 'Act')));
  },
  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect();
    if (!r.width) return;
    this.vw = r.width; this.vh = r.height;
    const dpr = Math.min(2, devicePixelRatio || 1), ts = Math.round(clamp(Math.min(r.width / 11, r.height / 13.5), 34, 76));
    this.canvas.width = r.width * dpr; this.canvas.height = r.height * dpr;
    if (ts !== Art.ts || dpr !== Art.dpr) { Art.ts = ts; Art.dpr = dpr; Art.cache.clear(); }
  },

  /* ── Loading places ── */

  enter(state) { this.state = state; this.load(); },
  leave() { this.map = null; this.state = null; this.foes = []; this.path = null; },
  resume() { this.held = []; this.path = null; this.tween = 1; this.playMusic(); },
  region() { return Data.REGIONS[this.state.location.region]; },
  dungeon() { return this.state.location.dungeon ? Data.DUNGEONS[this.state.location.dungeon] : null; },
  placeName(state) {
    const l = state.location, d = l.dungeon && Data.DUNGEONS[l.dungeon];
    return d ? `${d.name}, floor ${l.floor + 1}` : Data.REGIONS[l.region]?.name || '';
  },
  playMusic() { const m = (this.dungeon() || this.region())?.music; Sound.music(m || THEMES.town); },

  /** This save's memory of the current map. */
  memo() {
    const s = this.state, l = s.location;
    if (l.dungeon) { const d = s.dungeons[l.dungeon] ||= { floors: {}, cleared: false }; d.floors ||= {}; const f = d.floors[l.floor] ||= {}; f.done ||= {}; f.keys ||= 0; return f; }
    const r = s.regions[l.region] ||= {};
    r.done ||= {};
    return r;
  },
  load() {
    const s = this.state, l = s.location;
    Art.cache.clear(); // tablets have little canvas memory, so only keep the current place
    if (l.dungeon && !Data.DUNGEONS[l.dungeon]?.floors[l.floor]) l.dungeon = null;
    if (!Data.REGIONS[l.region]) Object.assign(l, { region: Data.START.region, x: Data.START.x, y: Data.START.y });
    l.mode = l.dungeon ? 'dungeon' : 'overworld';
    this.map = l.dungeon ? buildFloor(l.dungeon, l.floor) : buildRegion(l.region);
    const m = this.memo(), quest = b => s.quests[b.quest]?.status === 'active' && !m.done[b.id];
    this.ents = this.map.ents.map(e => ({ ...e })).filter(e => e.t !== 'bounty' || quest(e));
    for (const e of this.ents) this.settleEnt(e, m);
    this.index();
    this.seen = readSeen(m.seen, this.map.w * this.map.h);
    if (this.blocked(l.x, l.y)) Object.assign(l, this.nearestFree(l.x, l.y));
    this.trail = Array.from({ length: 8 }, () => [l.x, l.y]);
    this.from = [l.x, l.y]; this.tween = 1; this.path = null; this.held = []; this.chimeLog = [];
    this.foes = [];
    for (let i = 0; i < this.roamCount(); i++) this.spawnFoe();
    this.calmSteps = 0;
    this.sparks = Array.from({ length: this.still ? 0 : 42 }, () => ({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random() * 0.6 }));
    this.look();
    this.busy = false;
    this.playMusic();
    this.reached(l.dungeon || l.region);
    if (l.dungeon) this.reached(`${l.dungeon}:${l.floor + 1}`);
    Hud.draw();
  },
  /** Apply what this save already did to a freshly built map object. */
  settleEnt(e, m) {
    const d = m.done[e.id];
    if (e.t === 'bars') { const open = e.blue ? !!m.sluice : !m.sluice; e.up = !open; e.block = !open; }
    else if (e.t === 'sluice') e.on = !!m.sluice;
    else if (['lock', 'portcullis', 'secret', 'elite', 'boss', 'key'].includes(e.t) && d) { e.gone = true; e.block = false; }
    else if (e.t === 'plate' || e.t === 'lever' || e.t === 'chime') e.on = !!m.done[e.gate];
    else if (e.t === 'ore') e.on = d && this.state.playtime - d < 1500; // veins refill after 25 minutes
    else if (d) e.on = true;
    if (e.t === 'boulder' && m.done[this.ents.find(p => p.t === 'plate' && p.x >= e.room[0] && p.x < e.room[0] + e.room[2] && p.y >= e.room[1] && p.y < e.room[1] + e.room[3])?.gate]) { e.gone = true; e.block = false; }
  },
  index() { this.at = new Map(); for (const e of this.ents) if (!e.gone) { const k = key(e.x, e.y); if (!this.at.has(k) || e.block) this.at.set(k, e); } },
  saveSeen() { this.memo().seen = packSeen(this.seen); },

  terrainBlocks(x, y) {
    const c = this.map.t[y]?.[x];
    return !c || (this.map.kind === 'region' ? REGION_BLOCK.includes(c) : c === '#' && this.at.get(key(x, y))?.t !== 'secret' || c === 'R');
  },
  blocked(x, y) { return this.terrainBlocks(x, y) || !!this.at.get(key(x, y))?.block; },
  nearestFree(x, y) {
    for (let r = 0; r < 60; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && !this.blocked(x + i, y + j)) return { x: x + i, y: y + j };
    return { x, y };
  },
  reached(id) {
    const f = this.state.flags;
    if (f[`reach:${id}`]) return;
    f[`reach:${id}`] = 1;
    Quests.notify(this.state, 'reach', { id });
  },
  go(to) { this.saveSeen(); Object.assign(this.state.location, { dungeon: null, floor: 0 }, to); this.load(); Game.autosave(); },

  /** Fade out, change place, fade in. */
  async travel(to, sound = 'door') {
    if (this.busy) return;
    this.busy = true;
    Sound.play(sound);
    await this.canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: this.still ? 1 : 220, fill: 'forwards' }).finished;
    this.go(to);
    this.canvas.animate([{ opacity: 0 }, { opacity: 1 }], { duration: this.still ? 1 : 260, fill: 'forwards' });
    UI.toast(this.placeName(this.state));
    const d = this.dungeon(), f = this.state.flags;
    if (d && this.state.location.floor === 0 && !f[`intro:${d.region}`]) { f[`intro:${d.region}`] = true; await UI.dialogue({ lines: d.intro }); }
  },

  /* ── Sight ── */

  look() {
    const { w, h, t, kind } = this.map, { x, y } = this.state.location, region = kind === 'region', R = region ? 9 : SIGHT;
    this.view = new Uint8Array(w * h);
    const mark = (a, b) => { if (a >= 0 && b >= 0 && a < w && b < h) { this.view[b * w + a] = 1; this.seen[b * w + a] = 1; } };
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      if (i * i + j * j > R * R + 2) continue;
      if (region) { mark(x + i, y + j); continue; }
      const n = Math.max(Math.abs(i), Math.abs(j)); // walk a line of sight and stop at the first wall
      let clear = true;
      for (let s = 1; s < n && clear; s++) { const a = Math.round(x + i * s / n), b = Math.round(y + j * s / n), e = this.at.get(key(a, b)); if ((t[b]?.[a] ?? '#') === '#' || e && ['lock', 'secret'].includes(e.t)) clear = false; }
      if (clear) mark(x + i, y + j);
    }
  },
  sees(x, y) { return this.map.kind === 'region' || !!this.view[y * this.map.w + x]; },

  /* ── Moving ── */

  update(dt, now) {
    if (UI.busy() || this.busy) { this.held = UI.busy() ? [] : this.held; this.tween = Math.min(1, this.tween + dt / STEP); return; }
    if (this.tween < 1) { this.tween = Math.min(1, this.tween + dt / (this.sliding ? STEP * 0.55 : STEP)); if (this.tween < 1) return; this.arrive(); if (this.busy || UI.busy()) return; }
    if (this.sliding) { this.step(this.facing); return; }
    if (now - (this.foeClock || 0) > FOE_STEP && now - (this.movedAt || -9999) < 1600) { this.foeClock = now; this.moveFoes(); if (this.busy) return; }
    const d = this.held[0];
    if (d) this.step(d);
    else if (this.path) {
      const dir = this.path.shift();
      if (dir) this.step(dir); else this.path = null;
    }
  },
  step(dir) {
    const l = this.state.location, [dx, dy] = DIRS[dir], x = l.x + dx, y = l.y + dy, e = this.at.get(key(x, y));
    this.facing = dir;
    this.movedAt = performance.now();
    const foe = this.foes.find(f => f.x === x && f.y === y);
    if (foe) { this.sliding = false; this.fightFoe(foe, foe.alert ? null : 'party'); return; }
    if (e?.t === 'boulder' && !this.sliding && this.push(e, dx, dy)) { /* the boulder moved, so the way is open */ }
    else if (this.blocked(x, y)) {
      const slid = this.sliding;
      this.sliding = false;
      if (slid) { this.held = []; return; }
      if (e && !this.terrainlessBump(e)) { this.held = []; this.path = null; this.interact(e); }
      else { this.path = null; if (now2() - (this.bumpAt || 0) > 350) { this.bumpAt = now2(); Sound.play('bump'); } }
      return;
    }
    this.from = [l.x, l.y];
    this.trail.unshift([l.x, l.y]);
    this.trail.length = 8;
    l.x = x; l.y = y;
    this.tween = 0;
  },
  /** Bars and raised gates only bump; everything else reacts when walked into. */
  terrainlessBump: e => e.t === 'bars',
  arrive() {
    const s = this.state, l = s.location, c = this.map.t[l.y][l.x], e = this.at.get(key(l.x, l.y));
    this.look();
    s.stats.steps++; this.calmSteps++; this.parity ^= 1;
    if (c === '~') { this.sliding = !this.blocked(l.x + DIRS[this.facing][0], l.y + DIRS[this.facing][1]); if (this.sliding) return; } else this.sliding = false;
    if (s.stats.steps % 2) Sound.play('step');
    if (this.map.kind === 'dungeon') {
      this.resetBoulders();
      if (c === '^' && this.parity) this.trap('Spikes catch you as they rise.', 0.08);
      if (c === 'o' && !this.memo().done[`sn${key(l.x, l.y)}`]) { this.memo().done[`sn${key(l.x, l.y)}`] = true; this.trap('A snare snaps shut underfoot.', 0.12); }
      if (e?.t === 'warp' && !this.justWarped) { this.justWarped = true; Sound.play('dark'); [l.x, l.y] = e.to; this.trail = this.trail.map(() => [l.x, l.y]); this.from = [l.x, l.y]; this.path = null; this.held = []; this.look(); return; }
      if (e?.t !== 'warp') this.justWarped = false;
      if (e?.t === 'down') { this.takeStairs(1); return; }
      if (e?.t === 'up' && s.stats.steps && this.calmSteps > 1) { this.takeStairs(-1); return; }
    } else if (e?.t === 'exit') { this.useExit(e); return; }
    const foe = this.foes.find(f => f.x === l.x && f.y === l.y);
    if (foe) { this.fightFoe(foe); return; }
    const src = this.dungeon() || this.region();
    if (this.map.kind === 'region' ? c === ',' && this.calmSteps > 5 && Math.random() < 0.085 : this.calmSteps > 16 && Math.random() < 0.02) { this.calmSteps = 0; this.fight(weighted(src.encounters.map(x => [x.foes, x.w || 1]))); return; }
    if (s.stats.steps % 45 === 0 && this.foes.length < this.roamCount()) this.spawnFoe();
  },
  trap(text, share) {
    Sound.play('trap');
    this.path = null;
    for (const h of this.state.party) if (h.hp > 0) h.hp = Math.max(1, Math.round(h.hp - heroStats(this.state, h).hp * share)); // traps wound but never kill
    if (!this.still) this.canvas.animate([{ transform: 'none' }, { transform: 'translate(6px,-3px)' }, { transform: 'translate(-6px,3px)' }, { transform: 'none' }], { duration: 200 });
    UI.toast(text);
    Hud.draw();
  },
  push(b, dx, dy) {
    const x = b.x + dx, y = b.y + dy, [rx, ry, rw, rh] = b.room, on = this.at.get(key(x, y));
    if (this.map.t[y][x] !== '.' || on?.block || x < rx || y < ry || x >= rx + rw || y >= ry + rh || this.foes.some(f => f.x === x && f.y === y)) return false;
    b.x = x; b.y = y;
    Sound.play('earth');
    this.index();
    if (on?.t === 'plate') { on.on = true; b.gone = true; b.block = false; this.openGate(on.gate, 'The boulder settles. Somewhere, a gate lifts.'); }
    return true;
  },
  /** A stuck boulder rolls home once the party leaves its room. */
  resetBoulders() {
    const l = this.state.location;
    for (const b of this.ents) if (b.t === 'boulder' && !b.gone) {
      const [x, y, w, h] = b.room, home = this.map.ents.find(e => e.id === b.id);
      if ((l.x < x || l.y < y || l.x >= x + w || l.y >= y + h) && (b.x !== home.x || b.y !== home.y)) { b.x = home.x; b.y = home.y; this.index(); }
    }
  },
  walkTo(x, y) {
    const { w, h } = this.map, l = this.state.location;
    if (x < 0 || y < 0 || x >= w || y >= h || !this.seen[y * w + x] && this.map.kind === 'dungeon') return;
    if (x === l.x && y === l.y) { this.interactAhead(); return; }
    if (this.map.t.some(r => r.includes('~'))) { this.held = []; this.path = this.icePath(x, y); return; }
    const p = route(w, h, [l.x, l.y], [x, y], (a, b) => this.blocked(a, b) || this.map.kind === 'dungeon' && !this.seen[b * w + a] ? Infinity : this.map.t[b][a] === '^' ? 3 : this.map.t[b][a] === ',' ? 1.3 : ['exit', 'up', 'down', 'warp'].includes(this.at.get(key(a, b))?.t) ? 20 : 1);
    if (p) { this.held = []; this.path = p.slice(1).map(([a, b], i) => Object.keys(DIRS).find(k => p[i][0] + DIRS[k][0] === a && p[i][1] + DIRS[k][1] === b)); }
  },
  /** On floors with ice, plan in slides. If no slide stops where you tapped, go to the nearest place that one does. */
  icePath(x, y) {
    const { w, t } = this.map, l = this.state.location, prev = new Map([[key(l.x, l.y), null]]), q = [[l.x, l.y]];
    const shut = (a, b) => this.blocked(a, b) || !this.seen[b * w + a], trace = (k, end = []) => { while (prev.get(k)) { end.unshift(prev.get(k)[1]); k = prev.get(k)[0]; } return end; };
    let best = null, near = Math.abs(l.x - x) + Math.abs(l.y - y);
    while (q.length) {
      const [a, b] = q.shift(), here = key(a, b), far = Math.abs(a - x) + Math.abs(b - y);
      if (a === x && b === y) return trace(here);
      if (far < near) { near = far; best = here; }
      for (const [d, v] of Object.entries(DIRS)) {
        if (a + v[0] === x && b + v[1] === y && this.at.get(key(x, y))?.block) return trace(here, [d]); // walk up to it and touch it
        const p = slide(t, a, b, v, shut);
        if (!p || prev.has(key(...p)) || ['up', 'down', 'warp'].includes(this.at.get(key(...p))?.t) && (p[0] !== x || p[1] !== y)) continue;
        prev.set(key(...p), [here, d]); q.push(p);
      }
    }
    return best ? trace(best) : null;
  },
  interactAhead() {
    if (this.busy || this.tween < 1 || !this.map) return;
    const l = this.state.location, order = [this.facing, ...Object.keys(DIRS)];
    for (const d of order) { const e = this.at.get(key(l.x + DIRS[d][0], l.y + DIRS[d][1])); if (e?.block && !['bars', 'boulder', 'secret'].includes(e.t)) { this.facing = d; this.interact(e); return; } }
  },

  /* ── Roaming foes ── */

  roamCount() { return this.dungeon() ? this.dungeon().floors[this.state.location.floor].roam || 0 : this.region().roam; },
  spawnFoe() {
    const { w, h, t, kind } = this.map, l = this.state.location, src = this.dungeon() || this.region(), town = kind === 'region' && this.region().town;
    for (let i = 0; i < 200; i++) {
      const x = Math.floor(Math.random() * w), y = Math.floor(Math.random() * h);
      if (!'.,'.includes(t[y][x]) || this.at.get(key(x, y)) || Math.hypot(x - l.x, y - l.y) < (kind === 'region' ? 10 : 8) || town && Math.hypot(x - town.x, (y - town.y) * 1.4) < 12 || this.foes.some(f => f.x === x && f.y === y)) continue;
      // A map tile with walls on every side is not a place to stand.
      if (D4.every(([dx, dy]) => this.blocked(x + dx, y + dy))) continue;
      const foes = weighted(src.encounters.map(e => [e.foes, e.w || 1]));
      this.foes.push({ x, y, from: [x, y], moved: 0, foes, lead: foes[0], alert: false, rest: 0, left: false });
      return;
    }
  },
  moveFoes() {
    const l = this.state.location, now = performance.now();
    for (const f of [...this.foes]) {
      if (f.rest > now) continue;
      const dx = l.x - f.x, dy = l.y - f.y, dist = Math.abs(dx) + Math.abs(dy), was = f.alert;
      f.alert = dist <= (f.alert ? 7 : 4) && this.sees(f.x, f.y);
      if (f.alert && !was) { f.bang = now + 700; continue; } // a beat of warning before it gives chase
      let opts = Object.values(DIRS);
      if (f.alert) opts = [Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)], Math.abs(dx) > Math.abs(dy) ? [0, Math.sign(dy)] : [Math.sign(dx), 0]];
      else { if (Math.random() < 0.5) continue; opts = [opts[Math.floor(Math.random() * 4)]]; }
      for (const [mx, my] of opts) {
        const x = f.x + mx, y = f.y + my;
        if (!mx && !my || !'.,='.includes(this.map.t[y]?.[x] || '#') || this.at.get(key(x, y)) || this.foes.some(o => o !== f && o.x === x && o.y === y)) continue;
        f.from = [f.x, f.y]; f.moved = now;
        if (mx) f.left = mx < 0;
        if (x === l.x && y === l.y) { const [ax, ay] = DIRS[this.facing]; this.fightFoe(f, ax === mx && ay === my ? 'foes' : null); return; }
        f.x = x; f.y = y;
        break;
      }
    }
  },
  async fightFoe(f, ambush) {
    const out = await this.fight(f.foes, { ambush });
    if (out?.result === 'win') this.foes = this.foes.filter(x => x !== f);
    else if (out?.result === 'flee') f.rest = performance.now() + 6000;
  },
  zoneLevel() { const d = this.dungeon(); if (d) return d.level + this.state.location.floor; const [lo, hi] = this.region().level; return clamp(partyLevel(this.state), lo, hi); },
  async fight(foes, opts = {}) {
    if (this.busy) return null;
    this.busy = true;
    this.path = null; this.held = []; this.sliding = false;
    this.saveSeen();
    const src = this.dungeon() || this.region();
    const out = await Game.battle({ enemies: foes, level: this.zoneLevel(), theme: src.theme, seed: Math.floor(Math.random() * 1e6), ...opts });
    this.busy = false;
    this.calmSteps = 0;
    if (out.result === 'lose') await this.wake();
    return out;
  },
  /** After a defeat: back to the last shrine or lamp, healed, a little poorer. */
  async wake() {
    const s = this.state, camp = s.location.camp, lost = Math.floor(s.gold * 0.08);
    s.gold -= lost;
    healParty(s);
    if (camp) this.go({ ...camp }); else this.go({ ...this.shrinePlace(s.location.shrine) });
    await UI.dialogue({ lines: [`You wake by a warm light, whole again. ${lost ? `${lost} gold slipped away in the dark.` : ''}`] });
  },

  /* ── Touching things ── */

  async interact(e) {
    if (this.busy || UI.busy()) return;
    const s = this.state, m = this.memo(), d = this.dungeon(), say = (...lines) => UI.dialogue({ lines });
    this.held = [];
    switch (e.t) {
      case 'npc': return this.talk(e.npc);
      case 'building': return e.npc ? this.talk(e.npc) : say(e.text || 'The door is barred from inside. A candle moves behind the shutters.');
      case 'shrine': return this.useShrine(e);
      case 'gate': return this.useGate(e);
      case 'chest': return this.openChest(e, m);
      case 'ore': {
        if (e.on) return UI.toast('This vein is spent. It will fill again in time.');
        const id = Data.SMITH.upgradeMats[this.region().tier], n = 1 + Math.floor(Math.random() * 3);
        m.done[e.id] = Math.max(1, Math.floor(s.playtime)); e.on = true;
        Sound.play('forge'); Inv.add(s, id, n); UI.toast(`Mined ${Data.ITEMS[id].name} ×${n}`);
        return undefined;
      }
      case 'spot': return this.useSpot(e, m);
      case 'bounty': {
        await UI.dialogue({ lines: [e.text] });
        const out = await this.fight([{ id: e.foe, level: e.level }, ...(e.with || [])], { level: e.level, canFlee: true });
        if (out?.result === 'win') { m.done[e.id] = true; e.gone = true; e.block = false; this.index(); Game.autosave(); }
        return undefined;
      }
      case 'key': m.keys++; this.finish(e, m); Sound.play('chest'); return UI.toast('Found a bronze key.');
      case 'lock':
        if (!m.keys) { Sound.play('error'); return UI.toast('Locked. There is a key somewhere on this floor.'); }
        m.keys--; this.finish(e, m); Sound.play('door'); this.look(); return UI.toast('The key turns.');
      case 'portcullis': Sound.play('bump'); return UI.toast({ lever: 'A gate. A lever must raise it.', plate: 'A gate. Something heavy must hold it open.', chime: 'A gate with chimes carved along the arch. It listens for the right order.' }[this.ents.find(x => x.gate === e.id)?.t] || 'The gate does not move.');
      case 'secret': this.finish(e, m); Sound.play('break'); this.look(); return UI.toast('The cracked wall gives way.');
      case 'lever': if (!e.on) this.openGate(e.gate, 'The lever grinds over. Somewhere, a gate lifts.'); return undefined;
      case 'sluice': m.sluice = !m.sluice; Sound.play('door'); for (const x of this.ents) this.settleEnt(x, m); this.index(); return UI.toast(m.sluice ? 'Water rushes below. Blue bars sink, red bars rise.' : 'The water turns. Red bars sink, blue bars rise.');
      case 'chime': return this.ring(e);
      case 'tablet': return say(`Cut into the stone: “${e.order.map((n, i) => (i === 0 ? `First the ${n}` : i === e.order.length - 1 ? `and last the ${n}` : `then the ${n}`)).join(', ')}.”`);
      case 'note': { const n = d.notes[e.text]; return UI.dialogue({ speaker: n.title, lines: n.lines }); }
      case 'lamp': {
        healParty(s); s.location.camp = { region: s.location.region, dungeon: s.location.dungeon, floor: s.location.floor, x: s.location.x, y: s.location.y };
        this.saveSeen(); Sound.play('shrine'); Game.autosave();
        return UI.toast('You rest by the ringer’s lamp. Healed, and saved.');
      }
      case 'elite': {
        const E = Data.ENEMIES[e.foe];
        const go = await UI.dialogue({ speaker: E.name, sprite: E.sprite, lines: [E.taunt || 'It has not moved in a long time. It moves now.'], choices: [{ label: 'Fight', value: 1 }, { label: 'Step back', value: 0 }] });
        if (!go) return undefined;
        const out = await this.fight([e.foe, ...(E.escort || [])], { boss: true, level: this.zoneLevel() + 1 });
        if (out?.result === 'win') { this.finish(e, m); this.look(); Game.autosave(); }
        return undefined;
      }
      case 'boss': return this.faceBoss(e, m, d);
      default: return undefined;
    }
  },
  /** Mark a map object as dealt with, for good. */
  finish(e, m) { m.done[e.id] = true; e.gone = true; e.block = false; this.index(); },
  openGate(id, text) {
    const m = this.memo(), g = this.ents.find(x => x.id === id);
    m.done[id] = true;
    for (const x of this.ents) if (x.gate === id) x.on = true;
    if (g) { g.gone = true; g.block = false; }
    this.index(); this.look();
    Sound.play('door');
    UI.toast(text);
  },
  ring(e) {
    if (e.on) return;
    Sound.bell && Sound.ctx && Sound.bell([392, 440, 523, 587, 659][CHIMES.indexOf(e.name)], 1.4, 0.4);
    this.chimeLog.push(e.name);
    const i = this.chimeLog.length - 1;
    if (e.order[i] !== e.name) { this.chimeLog = []; this.trap(`The ${e.name} chime rings sour. The floor answers with darts.`, 0.07); return; }
    UI.toast(`The ${e.name} chime rings true (${i + 1} of ${e.order.length}).`);
    if (this.chimeLog.length === e.order.length) { this.chimeLog = []; this.openGate(e.gate, 'The chimes agree. The gate lifts.'); }
  },
  loot({ tier, luck = 0, rich = false, items }) {
    const s = this.state, got = [];
    if (rich || Math.random() < 0.5) { const g = rollGear({ tier, luck: luck + (rich ? 1.5 : 0.3), min: rich ? 2 : 1 }); if (g) { s.gear.push(g); got.push(`${RARITY[g.rarity].name} ${gearName(g)}`); } }
    if (!got.length || rich) { const id = weighted(items.map(([i, w]) => [i, w])), n = Data.ITEMS[id].type === 'material' ? 2 + Math.floor(Math.random() * 2) : 1 + (Math.random() < 0.4); Inv.add(s, id, n); got.push(`${Data.ITEMS[id].name}${n > 1 ? ` ×${n}` : ''}`); }
    const gold = Math.round((18 + 22 * tier ** 1.6) * (0.8 + Math.random() * 0.5) * (rich ? 2 : 1));
    s.gold += gold;
    got.push(`${gold} gold`);
    return got;
  },
  openChest(e, m) {
    if (e.on) return;
    const src = this.dungeon() || this.region();
    m.done[e.id] = true; e.on = true;
    this.state.stats.chests++;
    Sound.play('chest');
    UI.toast(`Found ${this.loot({ ...src.loot, rich: e.rich }).join(', ')}.`, 'gold');
    Game.autosave();
    Hud.draw();
  },
  async useSpot(e, m) {
    const s = this.state, live = !e.quest || s.quests[e.quest]?.status === 'active';
    if (e.on || !live) { await UI.dialogue({ lines: [e.on ? e.after || 'There is nothing more to do here.' : e.idle || 'Nothing here needs you yet.'] }); return; }
    await UI.dialogue({ lines: [].concat(e.text) });
    m.done[e.id] = true; e.on = true;
    if (e.gives) { Inv.add(s, e.gives); UI.toast(`Found ${Data.ITEMS[e.gives].name}.`); }
    s.flags[`use:${e.group}`] = (+s.flags[`use:${e.group}`] || 0) + 1;
    Sound.play(e.sound || 'light');
    Quests.notify(s, 'use', { id: e.group });
    Game.autosave();
  },

  /* ── People ── */

  async talk(id) {
    const s = this.state, n = Data.NPCS[id], me = { speaker: n.name, sprite: n.sprite };
    this.path = null;
    Quests.notify(s, 'talk', { id });
    // 1. Hand in finished work.
    for (const [qid, st] of Object.entries(s.quests)) if (st.status === 'ready' && Data.QUESTS[qid].turnIn === id) {
      const q = Data.QUESTS[qid];
      await UI.dialogue({ ...me, lines: q.thanks || ['You did it. Thank you.'] });
      if (Quests.turnIn(s, qid)) Game.autosave();
    }
    // 2. Offer new work.
    for (const [qid, q] of Object.entries(Data.QUESTS)) if (q.giver === id && Quests.available(s, qid)) {
      const yes = await UI.dialogue({ ...me, lines: q.offer || [q.desc], choices: [{ label: 'We will help', value: 1 }, { label: 'Not now', value: 0 }] });
      if (yes) { Quests.start(s, qid); this.refreshBounties(); Game.autosave(); }
      if (n.service) break;
      return;
    }
    // 3. Trade, or just talk. The newest line that fits the story wins.
    const v = n.service, said = [...(n.talk || [])].reverse().find(t => !t.after || s.flags[t.after] || s.quests[t.after]?.status === 'done' || s.dungeons[t.after]?.cleared);
    if (v?.type === 'inn') { await Town.inn({ ...v, speaker: n.name, sprite: n.sprite }); return; }
    if (said) {
      const label = { shop: 'See the goods', smith: 'To the anvil' }[v?.type];
      const pick = await UI.dialogue({ ...me, lines: said.lines, choices: label ? [{ label, value: 1 }, { label: 'Goodbye', value: 0 }] : null });
      if (!label || !pick) return;
    }
    if (v?.type === 'shop') await Town.shop(v.id);
    if (v?.type === 'smith') await Town.smith(v);
    Game.autosave();
  },
  refreshBounties() {
    if (this.map.kind !== 'region') return;
    const m = this.memo();
    for (const b of this.map.ents) if (b.t === 'bounty' && this.state.quests[b.quest]?.status === 'active' && !m.done[b.id] && !this.ents.some(e => e.id === b.id)) this.ents.push({ ...b });
    this.index();
  },

  /* ── Travel ── */

  shrinePlace(id) {
    for (const [region, R] of Object.entries(Data.REGIONS)) { const s = R.shrines.find(x => x.id === id); if (s) return { region, x: s.x, y: s.y + 1 }; }
    return { region: Data.START.region, x: Data.START.x, y: Data.START.y };
  },
  async useShrine(e) {
    const s = this.state, fresh = !s.shrines.includes(e.id);
    if (fresh) s.shrines.push(e.id);
    s.location.shrine = e.id; s.location.camp = null;
    healParty(s);
    this.saveSeen();
    Sound.play('shrine');
    Game.autosave();
    const others = Object.entries(Data.REGIONS).flatMap(([region, R]) => R.shrines.filter(x => x.id !== e.id && s.shrines.includes(x.id)).map(x => ({ ...x, place: R.name })));
    UI.toast(fresh ? `${e.name} answers you. You can travel here from any shrine.` : 'Rested and saved.');
    if (!others.length) return;
    const entry = UI.open({
      cls: 'small', label: e.name,
      render: () => el('div.card', null, el('h2', null, e.name), el('p.dim', null, 'Everyone is healed and the game is saved. Strike the bell to travel:'),
        el('div.stackcol', null, others.map((o, i) => el('button.gear', { type: 'button', 'data-k': o.id, 'data-first': i === 0, onclick: () => { UI.close(entry); this.travel(this.shrinePlace(o.id), 'toll'); } }, el('span.slot-ico', { html: icon('bell') }), el('span.gear-main', null, el('b', null, o.name), el('small', null, o.place))))),
        el('div.row.end', null, UI.btn('Stay here', () => UI.close(entry), { sound: 'back' })))
    });
  },
  async useExit(e) {
    const s = this.state;
    if (e.needs && !s.flags[e.needs]) {
      Sound.play('bump');
      [s.location.x, s.location.y] = this.from; this.trail = this.trail.map(() => [...this.from]);
      this.path = null; this.held = [];
      await UI.dialogue({ lines: [e.closed] });
      return;
    }
    await this.travel({ region: e.to.region, x: e.to.x, y: e.to.y });
  },
  async useGate(e) {
    const s = this.state, d = Data.DUNGEONS[e.dungeon];
    this.reached(`${e.dungeon}-door`);
    if (d.needs && !s.flags[d.needs]) { Sound.play('bump'); await UI.dialogue({ lines: [d.closed] }); return; }
    const deep = Object.keys(s.dungeons[e.dungeon]?.floors || {}).map(Number).filter(n => n > 0);
    const from = deep.length ? await UI.dialogue({ speaker: d.name, lines: [s.dungeons[e.dungeon].cleared ? 'The bell above you hums. Foes still walk the lower dark.' : 'The stair remembers how far you went.'], choices: [{ label: `Go to floor ${Math.max(...deep) + 1}`, value: Math.max(...deep) }, { label: 'Start at floor 1', value: 0 }, { label: 'Not now', value: null }] }) : 0;
    if (from === null) return;
    const { x, y } = buildFloor(e.dungeon, from).start;
    await this.travel({ region: s.location.region, dungeon: e.dungeon, floor: from, x, y: y });
  },
  async takeStairs(by) {
    const s = this.state, l = s.location, n = l.floor + by, d = this.dungeon();
    this.path = null; this.held = [];
    if (n < 0) { await this.leaveDungeon(); return; }
    const f = buildFloor(l.dungeon, n), to = by > 0 ? f.start : f.ents.find(e => e.t === 'down');
    await this.travel({ dungeon: l.dungeon, region: d.region, floor: n, x: to.x, y: to.y });
  },
  async leaveDungeon() { const R = Data.REGIONS[this.dungeon().region]; this.state.location.camp = null; await this.travel({ region: this.dungeon().region, x: R.gate.x, y: R.gate.y + 1 }); },

  /** A bell's keeper. Some fights come in more than one part. */
  async faceBoss(e, m, d) {
    const s = this.state, first = Data.ENEMIES[e.foe];
    const go = await UI.dialogue({ speaker: first.name, sprite: first.sprite, lines: d.boss.before, choices: [{ label: 'Fight', value: 1 }, { label: 'Not yet', value: 0 }] });
    if (!go) return;
    const parts = [{ foe: e.foe }, ...(d.boss.then || [])];
    for (const [i, p] of parts.entries()) {
      if (i) { for (const page of p.between) await UI.dialogue({ ...page, sprite: page.sprite && Data.ENEMIES[page.sprite].sprite }); healParty(s); }
      const out = await this.fight([p.foe, ...(p.with || [])], { boss: true, level: d.boss.level, theme: p.theme || d.theme });
      if (out?.result !== 'win') return;
    }
    this.finish(e, m);
    s.dungeons[s.location.dungeon].cleared = true;
    if (d.boss.reward) { Inv.add(s, d.boss.reward, 1, { rarity: 4 }); UI.toast(`Claimed ${Data.ITEMS[d.boss.reward].name}.`, 'gold'); }
    if (d.boss.clapper) Inv.add(s, d.boss.clapper);
    Sound.play('toll');
    for (const page of d.boss.after) await UI.dialogue(page);
    Quests.notify(s, 'clear', { id: s.location.dungeon });
    healParty(s);
    await this.leaveDungeon();
  },

  /* ── Drawing ── */

  camera() {
    const [fx, fy] = this.from || [0, 0], l = this.state.location, k = this.tween, ts = Art.ts, W = this.map.w * ts, H = this.map.h * ts;
    const x = (fx + (l.x - fx) * k + 0.5) * ts - this.vw / 2, y = (fy + (l.y - fy) * k + 0.5) * ts - this.vh / 2;
    return { x: W <= this.vw ? (W - this.vw) / 2 : clamp(x, 0, W - this.vw), y: H <= this.vh ? (H - this.vh) / 2 : clamp(y, 0, H - this.vh) };
  },
  draw(now) {
    const g = this.g, { ts, dpr } = Art, m = this.map, c = this.camera(), region = m.kind === 'region', L = (region ? this.region() : this.dungeon()).look;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = region ? L.ground : '#0a1417';
    g.fillRect(0, 0, this.vw, this.vh);
    const x0 = Math.max(0, Math.floor(c.x / ts) - 1), y0 = Math.max(0, Math.floor(c.y / ts) - 1), x1 = Math.min(m.w - 1, Math.ceil((c.x + this.vw) / ts) + 1), y1 = Math.min(m.h - 1, Math.ceil((c.y + this.vh) / ts) + 3);
    const px = x => Math.round(x * ts - c.x), blit = (img, x, y, w, h) => g.drawImage(img, x, y, w * ts, h * ts);
    const vr = (x, y) => (x * 7 + y * 13 + (x * y) % 5) % 4;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this[region ? 'tileRegion' : 'tileFloor'](L, x, y, Math.round(x * ts - c.x), Math.round(y * ts - c.y), blit, vr(x, y), now);

    // Things that stand up are sorted by how near they are.
    const things = [];
    if (region) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const t = m.t[y][x], v = vr(x, y);
      if (t === 'T') things.push([y, () => blit(Art.get(`tree-${L.tree}${v}${this.state.location.region}`, 1, 1.6, (q, r) => TREES[L.tree](q, L, r)), px(x), Math.round((y - 0.6) * ts - c.y), 1, 1.6)]);
      else if (t === 'M') things.push([y, () => blit(Art.get(`rock${v}${this.state.location.region}`, 1, 1.4, (q, r) => { const a = 0.05 + r() * 0.25; poly(q, L.rock, [0, 1.4], [0.08, 0.6], [0.36, a], [0.74, 0.25 + a], [1, 0.75], [1, 1.4]); poly(q, shade(L.rock, 0.2), [0.08, 0.6], [0.36, a], [0.46, 0.7], [0.22, 1]); poly(q, shade(L.rock, -0.2), [0.74, 0.25 + a], [1, 0.75], [1, 1.4], [0.62, 1.4]); if (L.snow && L.tree === 'pine') poly(q, L.snow, [0.36, a], [0.56, 0.12 + a], [0.44, 0.3 + a], [0.24, 0.34 + a]); }), px(x), Math.round((y - 0.4) * ts - c.y), 1, 1.4)]);
    }
    for (const e of this.ents) {
      if (e.gone && e.t !== 'lock' || e.x < x0 - 3 || e.x > x1 + 3 || e.y < y0 || e.y > y1 + 3 || !region && !this.seen[e.y * m.w + e.x]) continue;
      if (e.gone) continue;
      const flat = ['plate', 'warp', 'up', 'down', 'secret'].includes(e.t);
      things.push([flat ? e.y - 0.9 : e.y, () => this.drawEnt(e, L, c, blit, now)]);
    }
    const lerp = (a, b, k) => a + (b - a) * k;
    for (const f of this.foes) if (this.sees(f.x, f.y)) {
      const k = clamp((now - f.moved) / 300, 0, 1), x = lerp(f.from[0], f.x, k), y = lerp(f.from[1], f.y, k);
      things.push([y, () => this.drawBody(Data.ENEMIES[f.lead].sprite, f.lead, x, y, c, { left: f.left, bob: k < 1 ? k : 0, size: 1.15, dim: f.rest > now, bang: f.bang > now })]);
    }
    const l = this.state.location, spots = [[l.x, l.y], ...this.trail];
    this.state.party.forEach((h, i) => {
      const a = i ? this.trail[i] || spots[i] : this.from, b = spots[i], x = lerp(a[0], b[0], this.tween), y = lerp(a[1], b[1], this.tween);
      if (i && b[0] === l.x && b[1] === l.y) return; // standing in the same spot, so only the leader shows
      const left = b[0] !== a[0] ? b[0] < a[0] : i ? h.left : this.facing === 'left' ? true : this.facing === 'right' ? false : h.left;
      (this.faces ||= [])[i] = left ?? this.faces[i];
      things.push([y + 0.01 - i * 0.001, () => this.drawBody(Data.CLASSES[h.classId].sprite, h.classId, x, y, c, { left: this.faces[i], bob: this.tween < 1 && !this.sliding ? this.tween : 0, size: 1.12, dim: h.hp <= 0 })]);
    });
    things.sort((a, b) => a[0] - b[0]).forEach(t => t[1]());

    if (!region) { // darkness: remembered places are dim, the lamplight falls off softly
      g.fillStyle = 'rgba(8,16,19,.62)';
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this.seen[y * m.w + x] && !this.view[y * m.w + x]) g.fillRect(Math.round(x * ts - c.x), Math.round(y * ts - c.y), ts, ts);
      const cx = (lerp(this.from[0], l.x, this.tween) + 0.5) * ts - c.x, cy = (lerp(this.from[1], l.y, this.tween) + 0.5) * ts - c.y, r = g.createRadialGradient(cx, cy, ts * 2, cx, cy, ts * 8.5);
      r.addColorStop(0, 'rgba(255,200,120,.08)'); r.addColorStop(0.45, 'rgba(8,16,19,.05)'); r.addColorStop(1, 'rgba(8,16,19,.5)');
      g.fillStyle = r; g.fillRect(0, 0, this.vw, this.vh);
    } else this.weather(L, now, c);
    this.prompt(c);
  },
  tileRegion(L, x, y, sx, sy, blit, v, now) {
    const t = this.map.t, c = t[y][x], id = this.state.location.region, same = (a, b, set) => set.includes(t[b]?.[a] ?? c);
    blit(Art.get(`g${v}${id}`, 1, 1, (q, r) => { q.fillStyle = L.ground; q.fillRect(0, 0, 1.02, 1.02); for (let i = 0; i < 5; i++) disc(q, shade(L.ground, r() < 0.5 ? -0.09 : 0.08), r(), r(), 0.04 + r() * 0.1, 0.03 + r() * 0.04); if (v === 1 && L.bloom) for (let i = 0; i < 3; i++) disc(q, L.bloom, 0.2 + r() * 0.6, 0.2 + r() * 0.6, 0.045); }), sx, sy, 1.02, 1.02);
    const mask = set => (same(x, y - 1, set) ? 1 : 0) | (same(x + 1, y, set) ? 2 : 0) | (same(x, y + 1, set) ? 4 : 0) | (same(x - 1, y, set) ? 8 : 0);
    if (c === '=') { const k = mask('=+'); blit(Art.get(`r${k}${v}${id}`, 1, 1, (q, r) => { patch(q, shade(L.road, -0.14), k, 0.03); patch(q, L.road, k, 0.1); for (let i = 0; i < 4; i++) disc(q, shade(L.road, r() < 0.5 ? -0.12 : 0.12), 0.2 + r() * 0.6, 0.2 + r() * 0.6, 0.05, 0.03); }), sx, sy, 1, 1); }
    else if (c === 'W' || c === '+') {
      const k = mask('W+'), f = this.still ? 0 : Math.floor(now / 500 + x + y) % 2;
      blit(Art.get(`w${k}${f}${v}${id}`, 1, 1, (q, r) => { patch(q, shade(L.water, 0.28), k, 0.02); patch(q, L.water, k, 0.1); for (let i = 0; i < 2; i++) { const a = 0.15 + r() * 0.5, b = 0.25 + r() * 0.5; line(q, shade(L.water, 0.22), 0.035, [a + f * 0.06, b], [a + 0.2 + f * 0.06, b]); } }), sx, sy, 1, 1);
      if (c === '+') { const flat = same(x - 1, y, '=+') && !same(x, y - 1, '=+'); blit(Art.get(`b${flat}`, 1, 1, q => { for (let i = 0; i < 5; i++) flat ? box(q, i % 2 ? '#8a6240' : '#9c7049', i * 0.2, 0.1, 0.19, 0.8, 0.02) : box(q, i % 2 ? '#8a6240' : '#9c7049', 0.1, i * 0.2, 0.8, 0.19, 0.02); }), sx, sy, 1, 1); }
    } else if (c === ',') { const sway = this.still ? 0 : Math.floor(now / 700 + x * 0.7) % 2; blit(Art.get(`t${v}${sway}${id}`, 1, 1, (q, r) => { for (let i = 0; i < 9; i++) { const a = 0.08 + (i % 5) * 0.2 + r() * 0.06, b = i < 5 ? 0.55 : 0.95; line(q, i % 2 ? L.tall : shade(L.tall, -0.2), 0.055, [a, b], [a + (sway ? 0.07 : -0.03), b - 0.34 - r() * 0.12]); } }), sx, sy, 1, 1); }
  },
  tileFloor(L, x, y, sx, sy, blit, v) {
    const { w, t, id } = this.map;
    if (!this.seen[y * w + x]) return;
    const at = (a, b) => this.at.get(key(a, b))?.t === 'secret' ? '#' : t[b]?.[a] ?? '#'; // an unopened hidden door looks like wall
    const c = at(x, y), k = id;
    if (c === '#') {
      const front = at(x, y + 1) !== '#';
      blit(Art.get(`#${front}${v}${k}`, 1, 1, (q, r) => {
        q.fillStyle = front ? L.wall : shade(L.wall, -0.45); q.fillRect(0, 0, 1.02, 1.02);
        if (!front) { for (let i = 0; i < 3; i++) box(q, shade(L.wall, -0.38), r() * 0.7, r() * 0.8, 0.3, 0.12, 0.03); return; }
        for (let j = 0; j < 3; j++) for (let i = -1; i < 3; i++) box(q, shade(L.wall, -0.1 + r() * 0.24), i * 0.5 + (j % 2) * 0.25 + 0.02, 0.24 + j * 0.25, 0.46, 0.21, 0.03);
        box(q, shade(L.wall, -0.3), 0, 0, 1.02, 0.22); box(q, '#0005', 0, 0.94, 1.02, 0.08);
      }), sx, sy, 1.02, 1.02);
      return;
    }
    blit(Art.get(`f${v}${k}`, 1, 1, (q, r) => { q.fillStyle = shade(L.floor, -0.16); q.fillRect(0, 0, 1.02, 1.02); box(q, shade(L.floor, r() * 0.08), 0.02, 0.02, 0.96, 0.96, 0.05); if (v === 2) line(q, shade(L.floor, -0.2), 0.025, [0.2, 0.3], [0.45, 0.42], [0.5, 0.7]); if (v === 0) disc(q, shade(L.floor, -0.08), 0.6, 0.6, 0.18, 0.08); }), sx, sy, 1.02, 1.02);
    if (c === '~' || c === 'R') blit(Art.get(`ice${v}`, 1, 1, q => { q.fillStyle = '#a9d8ea'; q.fillRect(0, 0, 1.02, 1.02); line(q, '#e4f6fb', 0.05, [0.15, 0.55], [0.5, 0.2]); if (v % 2) line(q, '#86bdd6', 0.03, [0.45, 0.85], [0.8, 0.5]); }), sx, sy, 1.02, 1.02);
    if (c === 'R') blit(Art.get('icerock', 1, 1, q => { disc(q, '#0003', 0.5, 0.86, 0.42, 0.1); poly(q, '#6f8a99', [0.08, 0.86], [0.16, 0.38], [0.46, 0.08], [0.82, 0.32], [0.93, 0.86]); poly(q, '#a5c0cc', [0.16, 0.38], [0.46, 0.08], [0.52, 0.48], [0.3, 0.7]); }), sx, sy, 1, 1);
    if (c === '^') { const up = !this.parity; blit(Art.get(`sp${up}`, 1, 1, q => { for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const a = 0.2 + i * 0.3, b = 0.32 + j * 0.28; disc(q, '#0007', a, b, 0.07, 0.045); if (up) poly(q, '#d5dfdc', [a - 0.05, b], [a, b - 0.26], [a + 0.05, b]); } }), sx, sy, 1, 1); }
    if (c === 'o') { const l = this.state.location, near = Math.abs(l.x - x) + Math.abs(l.y - y) <= 2, sprung = this.memo().done[`sn${key(x, y)}`]; if (near || sprung) blit(Art.get(`sn${!!sprung}`, 1, 1, q => { q.strokeStyle = sprung ? '#0006' : '#f0806ccc'; q.lineWidth = 0.05; q.setLineDash([0.1, 0.07]); q.beginPath(); q.arc(0.5, 0.52, 0.28, 0, 7); q.stroke(); }), sx, sy, 1, 1); }
  },
  drawEnt(e, L, c, blit, now) {
    const ts = Art.ts, X = Math.round(e.x * ts - c.x), Y = y => Math.round(y * ts - c.y);
    if (e.t === 'building') { blit(Art.get(`h-${e.kind}${this.state.location.region}`, 3, 2.6, q => paintHouse(q, e, L)), Math.round(e.bx * ts - c.x), Y(e.by - 0.5), 3, 2.6); if (e.npc) this.marker(e.npc, X + ts / 2, Y(e.by - 0.55), now); return; }
    if (e.t === 'gate') { const lit = !!this.state.dungeons[e.dungeon]?.cleared; blit(Art.get(`tower${lit}${this.state.location.region}`, 3, 4.1, q => paintTower(q, L, lit)), Math.round((e.x - 1) * ts - c.x), Y(e.y - 2.98), 3, 4.1); return; }
    if (e.t === 'exit') return;
    if (e.t === 'npc') { this.drawBody(Data.NPCS[e.npc].sprite, `n-${e.npc}`, e.x, e.y, c, { left: this.state.location.x < e.x, size: 1.12 }); this.marker(e.npc, X + ts / 2, Y(e.y - 0.42), now); return; }
    if (['elite', 'boss', 'bounty'].includes(e.t)) { const E = Data.ENEMIES[e.foe], size = e.t === 'boss' ? 2.6 : 1.8; this.drawBody(E.sprite, e.foe, e.x, e.y, c, { left: true, size, breathe: now }); return; }
    if (e.t === 'bars') { blit(Art.get(`bars${!!e.red}${!!e.up}`, 1, 1.5, q => paintBars(q, e.red, e.up)), X, Y(e.y - 0.5), 1, 1.5); return; }
    const kind = e.t === 'chest' && e.rich ? 'rich' : e.t === 'spot' ? e.look : e.t, paint = ENT_ART[kind];
    if (!paint) return;
    const ore = kind === 'ore' ? L.vein : '';
    blit(Art.get(`e-${kind}${!!e.on}${ore}`, 1, 1.5, q => paint(q, !!e.on, ore)), X, Y(e.y - 0.5), 1, 1.5);
    if (e.t === 'chime') this.label(e.name, X + ts / 2, Y(e.y - 0.35));
    if (e.t === 'spot' && !e.on && this.state.quests[e.quest]?.status === 'active') this.glyph('!', X + ts / 2, Y(e.y - 0.3), now);
  },
  drawBody(spec, id, x, y, c, { left = false, bob = 0, size = 1, dim = false, breathe = 0, bang = false } = {}) {
    const g = this.g, ts = Art.ts, img = Art.sprite(id, spec), w = ts * size, h = w * 130 / 128, cx = (x + 0.5) * ts - c.x, by = (y + 0.96) * ts - c.y, up = Math.sin(bob * Math.PI) * ts * 0.09, s = breathe && !this.still ? 1 + Math.sin(breathe / 500) * 0.02 : 1;
    g.fillStyle = '#0004'; g.beginPath(); g.ellipse(cx, by - ts * 0.05, w * 0.32, ts * 0.09, 0, 0, 7); g.fill();
    if (!img.complete || !img.naturalWidth) return;
    g.save(); g.globalAlpha = dim ? 0.5 : 1; g.translate(cx, by - up); g.scale(left ? -1 : 1, s); g.drawImage(img, -w / 2, -h + ts * 0.02, w, h); g.restore();
    if (bang) this.glyph('!', cx, by - h - ts * 0.1, 0, '#f0806c');
  },
  marker(npc, x, y, now) { const m = Quests.marker(this.state, npc); if (m) this.glyph(m, x, y, now, m === '?' ? '#8fce6c' : '#f0c868'); },
  glyph(text, x, y, now, color = '#f0c868') { const g = this.g, ts = Art.ts; y += this.still ? 0 : Math.sin(now / 300) * ts * 0.05; g.font = `800 ${ts * 0.55}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = ts * 0.12; g.lineJoin = 'round'; g.strokeStyle = '#10252a'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y); },
  label(text, x, y) { const g = this.g; g.font = '600 14px Optima, Candara, "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(text).width + 16; g.fillStyle = '#10252ae6'; g.beginPath(); g.roundRect(x - w / 2, y - 12, w, 24, 6); g.fill(); g.fillStyle = '#f0e8d4'; g.fillText(text, x, y + 1); },
  /** Names whatever you are facing, so nothing has to be guessed at. */
  prompt(c) {
    if (UI.busy() || this.busy || this.tween < 1) return;
    const l = this.state.location, [dx, dy] = DIRS[this.facing], e = this.at.get(key(l.x + dx, l.y + dy)), ts = Art.ts;
    if (!e || !e.block) return;
    const text = { npc: () => Data.NPCS[e.npc].name, building: () => ({ inn: 'Inn', shop: 'Shop', smith: 'Smith', house: 'House' })[e.kind], shrine: () => e.name, gate: () => Data.DUNGEONS[e.dungeon].name, chest: () => e.on ? 'Empty' : 'Chest', ore: () => e.on ? 'Spent vein' : 'Ore vein', spot: () => e.name, bounty: () => Data.ENEMIES[e.foe].name, elite: () => Data.ENEMIES[e.foe].name, boss: () => Data.ENEMIES[e.foe].name, lever: () => 'Lever', sluice: () => 'Sluice wheel', tablet: () => 'Tablet', note: () => 'Open book', lamp: () => 'Ringer’s lamp', lock: () => 'Locked door', key: () => 'Key', portcullis: () => 'Gate' }[e.t]?.();
    if (text) this.label(text, (e.x + 0.5) * ts - c.x, (e.y - (e.t === 'gate' ? 3.2 : e.t === 'building' ? 1.7 : e.t === 'boss' ? 2 : e.t === 'elite' || e.t === 'bounty' ? 1.2 : 0.75)) * ts - c.y);
  },
  weather(L, now, c) {
    const g = this.g, k = L.air;
    for (const p of this.sparks) {
      const t = now / 1000 * p.s, wrap = v => ((v % 1) + 1) % 1;
      const [vx, vy] = { flies: [Math.sin(t + p.x * 9) * 0.02, Math.cos(t * 0.8 + p.y * 9) * 0.02], mist: [t * 0.02, 0], snow: [t * 0.02 + Math.sin(t) * 0.01, t * 0.09], sand: [t * 0.3, t * 0.03], ash: [-t * 0.03, t * 0.05] }[k];
      const x = wrap(p.x + vx - c.x / this.vw * 0.9) * this.vw, y = wrap(p.y + vy - c.y / this.vh * 0.9) * this.vh;
      if (k === 'mist') { g.fillStyle = `rgba(220,235,225,${0.035 * p.s})`; g.beginPath(); g.ellipse(x, y, 150 * p.s, 34 * p.s, 0, 0, 7); g.fill(); continue; }
      g.fillStyle = { flies: `rgba(255,240,150,${0.35 + 0.35 * Math.sin(t * 3)})`, snow: 'rgba(255,255,255,.8)', sand: 'rgba(255,236,190,.45)', ash: 'rgba(255,170,120,.5)' }[k];
      if (k === 'sand') g.fillRect(x, y, 16 * p.s, 1.6); else { g.beginPath(); g.arc(x, y, 2.6 * p.s, 0, 7); g.fill(); }
    }
  },

  /* ── Map tab ── */

  mapView(state) {
    const m = this.map, region = m.kind === 'region', L = (region ? this.region() : this.dungeon()).look, k = 10;
    this.saveSeen();
    const cv = el('canvas', { width: m.w * k, height: m.h * k, role: 'img', 'aria-label': `Map of ${this.placeName(state)}` }), g = cv.getContext('2d');
    g.fillStyle = '#0d1f23'; g.fillRect(0, 0, cv.width, cv.height);
    const color = region ? { '.': L.ground, ',': L.tall, '=': L.road, '+': '#9c7049', T: shade(L.leaf, -0.15), M: L.rock, W: L.water, B: '#d8c9a4' } : { '#': null, '.': L.floor, '^': '#b98a8a', o: L.floor, '~': '#a9d8ea', R: '#6f8a99' };
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (this.seen[y * m.w + x] && color[m.t[y][x]] && this.at.get(key(x, y))?.t !== 'secret') { g.fillStyle = color[m.t[y][x]]; g.fillRect(x * k, y * k, k, k); }
    const pin = (x, y, c, r = 0.75) => { g.fillStyle = '#10252a'; g.beginPath(); g.arc((x + 0.5) * k, (y + 0.5) * k, r * k + 2.5, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc((x + 0.5) * k, (y + 0.5) * k, r * k, 0, 7); g.fill(); };
    const PIN = { shrine: ['Shrine', '#83cbb2'], gate: ['Bell tower', '#e0a05a'], exit: ['Road out', '#f0e8d4'], chest: ['Unopened chest', '#f0c868'], lock: ['Locked door', '#c98a4a'], down: ['Stairs down', '#74b4e6'], up: ['Stairs up', '#c7d9e6'], lamp: ['Ringer’s lamp', '#f6e7a6'], boss: ['Bell keeper', '#f0806c'], elite: ['Guardian', '#f0806c'], bounty: ['Bounty', '#f0806c'] }, shown = new Map();
    for (const e of this.ents) { const p = PIN[e.t]; if (!p || e.gone || e.on || !this.seen[e.y * m.w + e.x] && !(region && ['gate', 'exit', 'bounty'].includes(e.t))) continue; pin(e.x, e.y, p[1]); shown.set(p[0], p[1]); }
    if (region) for (const e of this.ents) { const id = e.npc, mark = id && Quests.marker(state, id); if (mark) { pin(e.x, e.y, mark === '?' ? '#8fce6c' : '#f0c868', 0.9); shown.set(mark === '?' ? 'Quest to hand in' : 'New quest', mark === '?' ? '#8fce6c' : '#f0c868'); } }
    pin(state.location.x, state.location.y, '#ffffff', 0.95); shown.set('You', '#ffffff');
    return el('div.mapbox', null, cv, el('div.mapside', null, el('h2', null, this.placeName(state)),
      el('ul.legend', null, [...shown].map(([n, c]) => el('li', null, el('i', { style: `background:${c}` }), n))),
      el('h3', null, 'The five regions'),
      el('ul.regions', null, Object.entries(Data.REGIONS).map(([id, R]) => { const been = state.flags[`reach:${id}`], d = state.dungeons[R.gate.dungeon]; return el('li', { class: id === state.location.region ? 'here' : been ? '' : 'dim' }, el('b', null, been ? R.name : 'Unvisited'), el('small', null, been ? `Levels ${R.level[0]} to ${R.level[1]}. Bell ${d?.cleared ? 'ringing' : 'silent'}. Shrines ${R.shrines.filter(s => state.shrines.includes(s.id)).length} of ${R.shrines.length}.` : `Levels ${R.level[0]} to ${R.level[1]}`)); }))));
  }
};
const now2 = () => performance.now();
