/**
 * engine.js: the game core.
 *
 * Holds everything that does not care WHICH hero, item or place it is handling:
 * data registry, state schema, saving, audio, party maths, inventory, smithing,
 * quests, sprites and menus. All names, numbers and story live in src/data/*.
 *
 * Nothing here touches the DOM at import time, so the rules also run in Node.
 */

/* ════════════════════════ 1. Helpers ════════════════════════ */

export const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
export const pct = n => `${Math.round(n * 100)}%`;
export const fmt = n => Math.round(n).toLocaleString('en-CA');
export const uid = () => Math.random().toString(36).slice(2, 10);
export const clone = o => JSON.parse(JSON.stringify(o));

/** Small seeded generator (mulberry32), so maps and backdrops can be rebuilt from a seed. */
export function makeRng(seed) {
  let a = (typeof seed === 'string' ? hash(seed) : seed) >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.chance = p => r() < p;
  return r;
}
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Weighted choice. entries: [[value, weight], …] */
export function weighted(entries, rnd = Math.random) {
  const total = entries.reduce((s, e) => s + Math.max(0, e[1]), 0);
  let roll = rnd() * total;
  for (const [v, w] of entries) if ((roll -= Math.max(0, w)) < 0) return v;
  return entries.length ? entries[entries.length - 1][0] : undefined;
}

/**
 * DOM builder. Strings become text nodes, so player-typed names are always safe.
 * `html` is reserved for markup the game generates itself (sprites and icons).
 */
export function el(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const node = document.createElement(name || 'div');
  if (cls.length) node.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = `${node.className} ${v}`.trim();
    else if (k === 'html') node.innerHTML = v;
    else if (k === 'style') node.style.cssText = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k in node && typeof v === 'boolean') node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid || kid === 0) node.append(kid);
  return node;
}

/** True on tablets and phones, and as soon as a finger touches any other screen. */
export const isTouch = () => document.documentElement.classList.contains('touch');
/** Hover that only a mouse can trigger. Safari drops a tap if hovering changes the page first. */
export const onHover = fn => e => { if (e.pointerType === 'mouse') fn(e); };

/** Move keyboard focus to the nearest control in a direction. Shared by menus and battle. */
export function spatialNav(root, dir) {
  const items = [...root.querySelectorAll('button:not(:disabled),input,select,[tabindex="0"]')]
    .filter(n => n.offsetParent !== null);
  if (!items.length) return;
  const cur = items.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) { items[0].focus(); return; }
  const a = cur.getBoundingClientRect();
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bestScore = Infinity;
  for (const n of items) {
    if (n === cur) continue;
    const b = n.getBoundingClientRect();
    const dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
    const along = { left: -dx, right: dx, up: -dy, down: dy }[dir];
    const across = Math.abs(dir === 'left' || dir === 'right' ? dy : dx);
    if (along < 4) continue;
    const score = along + across * 2.2;
    if (score < bestScore) { bestScore = score; best = n; }
  }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
}

/** Tiny event bus. Quests, HUD and sound listen; systems never call each other directly. */
export const Bus = {
  map: new Map(),
  on(type, fn) {
    if (!this.map.has(type)) this.map.set(type, new Set());
    this.map.get(type).add(fn);
    return () => this.map.get(type).delete(fn);
  },
  emit(type, payload) { this.map.get(type)?.forEach(fn => fn(payload)); }
};

/* ════════════════════════ 2. Rules vocabulary ════════════════════════ */

export const SAVE_VERSION = 1;

export const ELEMENTS = {
  phys:  { name: 'Physical', color: '#d9d0b8' },
  fire:  { name: 'Fire',     color: '#ee7d43' },
  frost: { name: 'Frost',    color: '#86cbe8' },
  storm: { name: 'Storm',    color: '#e8cf52' },
  earth: { name: 'Earth',    color: '#8dbb62' },
  light: { name: 'Light',    color: '#f6e7a6' },
  dark:  { name: 'Dark',     color: '#b08be0' }
};

export const STATS = {
  hp: 'Health', mp: 'Focus', atk: 'Attack', mag: 'Magic',
  def: 'Defence', res: 'Resistance', spd: 'Speed', crit: 'Critical'
};

export const RARITY = [
  { name: 'Common', color: '#c9c3b1', mult: 1.00, affixes: 0, weight: 55 },
  { name: 'Fine',   color: '#8fd08a', mult: 1.12, affixes: 1, weight: 27 },
  { name: 'Rare',   color: '#7ab6f0', mult: 1.26, affixes: 2, weight: 12 },
  { name: 'Relic',  color: '#c79af2', mult: 1.44, affixes: 3, weight: 5 },
  { name: 'Fabled', color: '#f0ab55', mult: 1.68, affixes: 4, weight: 1 }
];

/**
 * Every passive modifier the rules understand. Passive trees, gear and affixes
 * may only use these keys (plus dmg_<element> and res_<element>).
 */
export const MODS = {
  hpPct: 'Health', mpPct: 'Focus', atkPct: 'Attack', magPct: 'Magic',
  defPct: 'Defence', resPct: 'Resistance', spdPct: 'Speed', critAdd: 'Critical chance',
  dmgPct: 'All damage', physPct: 'Physical damage', spellPct: 'Magic damage', critDmg: 'Critical damage',
  healPct: 'Healing done', shieldPct: 'Shield strength', breakPct: 'Break damage',
  dmgBroken: 'Damage to broken foes', dmgLowHp: 'Damage while below half health',
  lifesteal: 'Damage returned as health', counter: 'Chance to counter', evade: 'Chance to evade',
  hpRegen: 'Health back each turn', mpRegen: 'Focus back each turn', costCut: 'Lower focus costs',
  startShield: 'Shield at battle start', headStart: 'Earlier first turn', revive: 'Survive one fatal blow, health',
  statusChance: 'Chance to inflict effects', statusRes: 'Chance to shrug off effects',
  guardPct: 'Guard strength', threat: 'Enemy attention',
  xpPct: 'Experience', goldPct: 'Gold', dropPct: 'Item drops'
};
export function modLabel(key, value) {
  let name = MODS[key];
  if (!name) {
    const [kind, e] = key.split('_');
    name = kind === 'dmg' ? `${ELEMENTS[e]?.name} damage` : `${ELEMENTS[e]?.name} resistance`;
  }
  return `${name} ${value >= 0 ? '+' : ''}${Math.round(value * 1000) / 10}%`;
}

/** Tunable numbers. entities.js may export TUNING to override any of them. */
export const TUNING = {
  levelCap: 20,
  xpToNext: L => Math.floor(60 * L ** 1.6 + 20 * L),
  /** Creature growth by level, before each creature's own multipliers. */
  foe: { hp: L => 46 + 23 * L + 1.7 * L * L, power: L => 11 + 4.8 * L, guard: L => 5 + 2.6 * L, speed: L => 9 + 0.55 * L },
  plusCap: 5,
  plusStep: 0.12,          // each smith upgrade adds 12% to a piece of gear
  sellRate: 0.35,
  respecGoldPerLevel: 40,
  difficulty: {
    story:  { name: 'Story',  desc: 'Foes hit softly. For the tale.',         enemyHp: 0.75, enemyDmg: 0.65, xp: 1.15 },
    normal: { name: 'Steady', desc: 'Breaking foes and reading intents matters.', enemyHp: 1.0, enemyDmg: 1.0, xp: 1.0 },
    hard:   { name: 'Grim',   desc: 'Every turn counts.',                      enemyHp: 1.2, enemyDmg: 1.18, xp: 1.0 }
  }
};

/* ════════════════════════ 3. Data registry ════════════════════════ */

/**
 * Filled at boot from src/data/*. Shapes:
 *
 * CLASSES[id]   { name, role, desc, heroName, sprite, base:{stat}, growth:{stat}, abilities:[id×6],
 *                 startGear:{weapon,armor,accessory}, tree:[node] }
 *   tree node   { id, name, desc, col, row, max, requires?:nodeId, effects:{mod: perRank} }
 * ABILITIES[id] { name, desc, element?, kind:'phys'|'mag'|'support', target:'enemy'|'enemies'|'random'|'ally'|'allies'|'self',
 *                 cost?, learn?, power?, hits?, break?, delay?, cooldown?, crit?, lifesteal?, push?,
 *                 heal?, healPct?, healFlat?, mpFlat?, mpPct?, shield?, revive?, cleanse?, dispel?,
 *                 bonus?:{status|broken|lowHp, mult}, effects?:[{status,chance?,turns?,power?,to?:'self'}],
 *                 summon?:{id,count}, say? }
 * ENEMIES[id]   { name, desc, tags:[], sprite, scale?, mult:{hp,atk,mag,def,res,spd}, element?, weak:[], resist:[],
 *                 immune:[], absorb:[], toughness, abilities:[id], ai?:[{use,w,if?}], phases?:[…],
 *                 xp, gold, drops:[{id,chance,n?}], gear?:{chance,tier,luck?}, boss?, elite? }
 * ITEMS[id]     { name, type:'weapon'|'armor'|'accessory'|'consumable'|'material'|'key', desc, icon, price, tier?,
 *                 classes?, stats?, mods?, element?, unique?, use?:abilityLike, where?:'both'|'battle'|'field', infuse?:element }
 * AFFIXES[id]   { name, slots:[], stat|mod, base, perTier }
 * RECIPES[]     { id, out, n?, rarity?, gold, mats:{itemId:n}, tier, needs?:flag }
 * SMITH         { upgradeMats:{tier:itemId}, infuseGold }
 * REGIONS, SHOPS, NPCS, STORY, START, DUNGEONS are documented at the top of regions.js and dungeons.js.
 * QUESTS[id]    { name, main?, region, giver?, turnIn?, offer?:[line], thanks?:[line], desc, requires?:{quests,flags,level},
 *                 stages:[{text, objectives:[{type,target,count?,label,consume?}], flags?}],
 *                 rewards:{xp,gold,items:[{id,n?,rarity?}],flags?}, next?:questId }
 */
export const Data = {
  CLASSES: {}, ABILITIES: {}, ENEMIES: {}, ITEMS: {}, AFFIXES: {}, RECIPES: [], SMITH: { upgradeMats: {}, infuseGold: 150 },
  REGIONS: {}, SHOPS: {}, NPCS: {}, QUESTS: {}, STORY: {}, START: {}, DUNGEONS: {},
  register(...modules) {
    for (const m of modules) for (const key of Object.keys(m)) {
      if (key === 'TUNING') Object.assign(TUNING, m[key]);
      else if (key in this && typeof this[key] !== 'function') this[key] = m[key];
    }
    return this.validate();
  },
  /** Cross-check every reference so a typo in the data shows up at boot, not three hours in. */
  validate() {
    const bad = [];
    const need = (ok, msg) => { if (!ok) bad.push(msg); };
    const modOk = k => k in MODS || /^(dmg|res)_/.test(k) && k.slice(4) in ELEMENTS;
    for (const [id, c] of Object.entries(this.CLASSES)) {
      c.abilities.forEach(a => need(this.ABILITIES[a], `class ${id}: unknown ability ${a}`));
      Object.values(c.startGear || {}).forEach(i => need(this.ITEMS[i], `class ${id}: unknown gear ${i}`));
      const ids = new Set(c.tree.map(n => n.id));
      c.tree.forEach(n => {
        need(!n.requires || ids.has(n.requires), `class ${id}: node ${n.id} requires unknown ${n.requires}`);
        Object.keys(n.effects).forEach(k => need(modOk(k), `class ${id}: node ${n.id} has unknown modifier ${k}`));
      });
    }
    for (const [id, a] of Object.entries(this.ABILITIES)) {
      need(!a.element || ELEMENTS[a.element], `ability ${id}: unknown element ${a.element}`);
      if (a.summon) need(this.ENEMIES[a.summon.id], `ability ${id}: unknown summon ${a.summon.id}`);
    }
    for (const [id, e] of Object.entries(this.ENEMIES)) {
      e.abilities.forEach(a => need(this.ABILITIES[a], `enemy ${id}: unknown ability ${a}`));
      const plans = [e.ai || [], ...(e.phases || []).map(p => p.ai || [])].flat();
      plans.forEach(p => need(this.ABILITIES[p.use], `enemy ${id}: plan uses unknown ability ${p.use}`));
      (e.drops || []).forEach(d => need(this.ITEMS[d.id], `enemy ${id}: unknown drop ${d.id}`));
      for (const k of ['weak', 'resist', 'immune', 'absorb']) (e[k] || []).forEach(x => need(ELEMENTS[x], `enemy ${id}: unknown element ${x}`));
    }
    for (const [id, i] of Object.entries(this.ITEMS)) Object.keys(i.mods || {}).forEach(k => need(modOk(k), `item ${id}: unknown modifier ${k}`));
    for (const [id, a] of Object.entries(this.AFFIXES)) need(a.stat in STATS || modOk(a.mod || ''), `affix ${id}: needs a known stat or mod`);
    for (const r of this.RECIPES) {
      need(this.ITEMS[r.out], `recipe ${r.id}: unknown output ${r.out}`);
      Object.keys(r.mats).forEach(m => need(this.ITEMS[m], `recipe ${r.id}: unknown material ${m}`));
    }
    for (const [id, q] of Object.entries(this.QUESTS)) {
      need(!q.next || this.QUESTS[q.next], `quest ${id}: unknown next ${q.next}`);
      (q.rewards?.items || []).forEach(i => need(this.ITEMS[i.id], `quest ${id}: unknown reward ${i.id}`));
      q.stages.forEach(s => s.objectives.forEach(o => {
        if (o.type === 'collect') need(this.ITEMS[o.target], `quest ${id}: unknown item ${o.target}`);
        if (o.type === 'kill' && !o.target.startsWith('tag:')) need(this.ENEMIES[o.target], `quest ${id}: unknown enemy ${o.target}`);
      }));
    }
    for (const [id, s] of Object.entries(this.SHOPS)) (s.stock || []).forEach(i => need(this.ITEMS[i], `shop ${id}: unknown item ${i}`));
    if (bad.length) console.warn(`[data] ${bad.length} problem(s):\n${bad.join('\n')}`);
    return bad;
  }
};

/* ════════════════════════ 4. State schema ════════════════════════ */

/** The whole save file. Plain JSON: no classes, no functions, no DOM. */
export function createState({ names = {}, difficulty = 'normal', slot = 0 } = {}) {
  const start = Data.START || {};
  const state = {
    version: SAVE_VERSION,
    slot,                                  // 0..2, where autosaves go
    seed: Math.floor(Math.random() * 1e9), // drives procedural maps
    difficulty,
    playtime: 0,                           // seconds
    gold: start.gold ?? 120,
    party: [],                             // hero[], see createHero
    items: { ...(start.items || {}) },     // stackables: { itemId: count }
    gear: [],                              // equipment instances, see makeGear
    location: {                            // owned by world.js
      mode: 'overworld', region: start.region || null, x: start.x || 0, y: start.y || 0,
      dungeon: null, floor: 0, shrine: start.shrine || null
    },
    regions: {},                           // regionId  → { seen, opened, … }
    dungeons: {},                          // dungeonId → { floors:{}, cleared }
    shrines: start.shrine ? [start.shrine] : [],
    quests: {},                            // questId → { status:'active'|'ready'|'done', stage, progress:[] }
    tracked: null,                         // questId shown on the HUD
    flags: {},                             // story switches
    bestiary: {},                          // enemyId → { seen, kills, known:[element] }
    shops: {},                             // shopId → { stamp, gear:[] }
    stats: { battles: 0, wins: 0, breaks: 0, chests: 0, steps: 0 },
    prefs: { auto: false, speed: 1 }
  };
  for (const id of Object.keys(Data.CLASSES)) state.party.push(createHero(state, id, names[id]));
  return state;
}

export function createHero(state, classId, name) {
  const c = Data.CLASSES[classId];
  const hero = {
    id: classId, classId, name: (name || c.heroName).slice(0, 14), level: 1, xp: 0, points: 0,
    hp: 1, mp: 1, passives: {}, equip: { weapon: null, armor: null, accessory: null }
  };
  for (const [slot, itemId] of Object.entries(c.startGear || {})) {
    const g = makeGear(itemId, { rarity: 0 });
    state.gear.push(g);
    hero.equip[slot] = g.uid;
  }
  const s = heroStats(state, hero);
  hero.hp = s.hp; hero.mp = s.mp;
  return hero;
}

/** Repair a loaded or imported save: fill gaps, drop unknown ids, keep numbers in range. */
export function repairState(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.party) || !raw.party.length) throw new Error('This file is not a Fifth Bell save.');
  if ((raw.version || 0) > SAVE_VERSION) throw new Error('This save comes from a newer version of the game.');
  const base = createState({ difficulty: raw.difficulty in TUNING.difficulty ? raw.difficulty : 'normal' });
  const s = { ...base, ...raw, version: SAVE_VERSION, difficulty: base.difficulty };
  for (const k of ['location', 'stats', 'prefs']) s[k] = { ...base[k], ...(raw[k] || {}) };
  for (const k of ['regions', 'dungeons', 'quests', 'flags', 'bestiary', 'shops']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
  const num = (v, d, lo = 0, hi = 1e9) => Number.isFinite(+v) ? clamp(+v, lo, hi) : d;
  s.gold = Math.floor(num(raw.gold, 0));
  s.playtime = num(raw.playtime, 0);
  s.seed = num(raw.seed, base.seed);
  s.shrines = Array.isArray(raw.shrines) ? raw.shrines.map(String) : base.shrines;
  s.items = Object.fromEntries(Object.entries(raw.items || {}).filter(([id, n]) => Data.ITEMS[id] && n > 0).map(([id, n]) => [id, Math.floor(num(n, 1, 1, 9999))]));
  const fixGear = g => ({
    uid: String(g.uid || uid()), id: g.id, rarity: Math.floor(num(g.rarity, 0, 0, RARITY.length - 1)),
    plus: Math.floor(num(g.plus, 0, 0, TUNING.plusCap)), element: ELEMENTS[g.element] ? g.element : null,
    affixes: (Array.isArray(g.affixes) ? g.affixes : []).filter(a => Data.AFFIXES[a.id]).map(a => ({ id: a.id, v: num(a.v, 0, 0, 1e4) }))
  });
  const isGear = g => g && ['weapon', 'armor', 'accessory'].includes(Data.ITEMS[g.id]?.type);
  s.gear = (Array.isArray(raw.gear) ? raw.gear : []).filter(isGear).map(fixGear);
  for (const shop of Object.values(s.shops)) shop.gear = (Array.isArray(shop.gear) ? shop.gear : []).filter(isGear).map(fixGear);
  s.quests = Object.fromEntries(Object.entries(s.quests).filter(([id, q]) => Data.QUESTS[id] && q).map(([id, q]) => {
    const stage = Math.floor(num(q.stage, 0, 0, Data.QUESTS[id].stages.length - 1));
    const objectives = Data.QUESTS[id].stages[stage].objectives;
    return [id, { status: ['active', 'ready', 'done'].includes(q.status) ? q.status : 'active', stage, progress: objectives.map((_, i) => num(q.progress?.[i], 0)) }];
  }));
  if (!s.quests[s.tracked]) s.tracked = null;
  s.party = Object.keys(Data.CLASSES).map(cid => {
    const h = raw.party.find(p => p?.classId === cid);
    if (!h) return createHero(s, cid);
    const hero = {
      id: cid, classId: cid, name: String(h.name || Data.CLASSES[cid].heroName).slice(0, 14),
      level: Math.floor(num(h.level, 1, 1, TUNING.levelCap)), xp: Math.floor(num(h.xp, 0)),
      points: 0, hp: num(h.hp, 1), mp: num(h.mp, 0), passives: {}, equip: { weapon: null, armor: null, accessory: null }
    };
    let spent = 0;
    for (const n of Data.CLASSES[cid].tree) {
      const r = Math.floor(num(h.passives?.[n.id], 0, 0, n.max));
      if (r && spent + r <= hero.level - 1) { hero.passives[n.id] = r; spent += r; }
    }
    hero.points = hero.level - 1 - spent;
    for (const slot of Object.keys(hero.equip)) {
      const g = s.gear.find(x => x.uid === h.equip?.[slot]);
      if (g && Data.ITEMS[g.id].type === slot) hero.equip[slot] = g.uid;
    }
    return hero;
  });
  s.party.forEach(h => clampVitals(s, h));
  return s;
}

/* ════════════════════════ 5. Party maths ════════════════════════ */

export function gearStats(g) {
  const d = Data.ITEMS[g.id];
  const k = RARITY[g.rarity].mult * (1 + TUNING.plusStep * g.plus);
  const stats = {}, mods = { ...(d.mods || {}) };
  for (const [s, v] of Object.entries(d.stats || {})) stats[s] = s === 'crit' ? v : Math.round(v * k);
  for (const a of g.affixes) {
    const def = Data.AFFIXES[a.id];
    if (def.stat) stats[def.stat] = (stats[def.stat] || 0) + a.v;
    else mods[def.mod] = (mods[def.mod] || 0) + a.v;
  }
  return { stats, mods, element: g.element || d.element || null };
}

/** Final numbers for a hero: class growth, then gear, then percentage modifiers. */
export function heroStats(state, hero, equip = hero.equip) {
  const c = Data.CLASSES[hero.classId];
  const out = {}, mods = {};
  for (const s of Object.keys(STATS)) out[s] = (c.base[s] || 0) + (c.growth[s] || 0) * (hero.level - 1);
  const addMods = (src, k = 1) => { for (const [m, v] of Object.entries(src)) mods[m] = (mods[m] || 0) + v * k; };
  for (const n of c.tree) if (hero.passives[n.id]) addMods(n.effects, hero.passives[n.id]);
  let element = 'phys';
  for (const [slot, id] of Object.entries(equip)) {
    const g = id && state.gear.find(x => x.uid === id);
    if (!g) continue;
    const gs = gearStats(g);
    for (const [s, v] of Object.entries(gs.stats)) out[s] += v;
    addMods(gs.mods);
    if (slot === 'weapon' && gs.element) element = gs.element;
    if (slot === 'armor' && gs.element) mods[`res_${gs.element}`] = (mods[`res_${gs.element}`] || 0) + 0.25;
  }
  for (const s of ['hp', 'mp', 'atk', 'mag', 'def', 'res', 'spd']) out[s] = Math.max(1, Math.round(out[s] * (1 + (mods[`${s}Pct`] || 0))));
  out.crit = clamp(out.crit + (mods.critAdd || 0), 0, 0.75);
  out.mods = mods;
  out.element = element;
  return out;
}

export function clampVitals(state, hero) {
  const s = heroStats(state, hero);
  hero.hp = clamp(Math.round(hero.hp), 0, s.hp);
  hero.mp = clamp(Math.round(hero.mp), 0, s.mp);
  return s;
}
export const knownAbilities = hero => Data.CLASSES[hero.classId].abilities.filter(a => (Data.ABILITIES[a].learn || 1) <= hero.level);
export const partyLevel = state => Math.round(state.party.reduce((s, h) => s + h.level, 0) / state.party.length);

/** Adds experience; returns what changed so screens can celebrate it. */
export function gainXp(state, hero, amount) {
  const from = hero.level, before = new Set(knownAbilities(hero));
  if (hero.level >= TUNING.levelCap) return { from, to: from, learned: [] };
  hero.xp += Math.round(amount);
  while (hero.level < TUNING.levelCap && hero.xp >= TUNING.xpToNext(hero.level)) {
    const old = heroStats(state, hero);
    hero.xp -= TUNING.xpToNext(hero.level);
    hero.level++;
    hero.points++;
    const now = heroStats(state, hero);
    if (hero.hp > 0) hero.hp += now.hp - old.hp;
    hero.mp += now.mp - old.mp;
  }
  if (hero.level >= TUNING.levelCap) hero.xp = 0;
  clampVitals(state, hero);
  return { from, to: hero.level, learned: knownAbilities(hero).filter(a => !before.has(a)) };
}

export function healParty(state, { hp = 1, mp = 1, revive = true } = {}) {
  for (const h of state.party) {
    const s = heroStats(state, h);
    if (h.hp <= 0 && !revive) continue;
    h.hp = clamp(Math.round(h.hp + s.hp * hp), 1, s.hp);
    h.mp = clamp(Math.round(h.mp + s.mp * mp), 0, s.mp);
  }
  Bus.emit('party');
}

export function canLearn(hero, node) {
  const rank = hero.passives[node.id] || 0;
  if (rank >= node.max) return 'Fully trained';
  if (node.requires && !hero.passives[node.requires]) return `Needs ${Data.CLASSES[hero.classId].tree.find(n => n.id === node.requires).name}`;
  if (hero.points < 1) return 'No skill points';
  return null;
}
export function learnPassive(state, hero, node) {
  if (canLearn(hero, node)) return false;
  hero.passives[node.id] = (hero.passives[node.id] || 0) + 1;
  hero.points--;
  clampVitals(state, hero);
  return true;
}
export function respec(state, hero) {
  const cost = TUNING.respecGoldPerLevel * hero.level;
  if (state.gold < cost) return false;
  state.gold -= cost;
  hero.points += Object.values(hero.passives).reduce((a, b) => a + b, 0);
  hero.passives = {};
  clampVitals(state, hero);
  return true;
}

/* ════════════════════════ 6. Inventory, loot, smithing ════════════════════════ */

export const Inv = {
  count: (state, id) => state.items[id] || 0,
  add(state, id, n = 1, opts = {}) {
    const d = Data.ITEMS[id];
    if (!d) { console.warn(`[items] unknown item ${id}`); return null; }
    let made = null;
    if (['weapon', 'armor', 'accessory'].includes(d.type)) {
      for (let i = 0; i < n; i++) { made = makeGear(id, opts); state.gear.push(made); }
    } else state.items[id] = (state.items[id] || 0) + n;
    Bus.emit('item', { id, n });
    return made;
  },
  remove(state, id, n = 1) {
    if (this.count(state, id) < n) return false;
    state.items[id] -= n;
    if (state.items[id] <= 0) delete state.items[id];
    Bus.emit('item', { id, n: -n });
    return true;
  },
  owner: (state, gearUid) => state.party.find(h => Object.values(h.equip).includes(gearUid)) || null,
  canEquip(hero, g) {
    const d = Data.ITEMS[g.id];
    return !d.classes || d.classes.includes(hero.classId);
  },
  equip(state, hero, gearUid) {
    const g = state.gear.find(x => x.uid === gearUid);
    if (!g || !this.canEquip(hero, g)) return false;
    const slot = Data.ITEMS[g.id].type, prev = this.owner(state, gearUid);
    if (prev && prev !== hero) { // trade pieces rather than leaving the other hero bare
      const mine = state.gear.find(x => x.uid === hero.equip[slot]);
      prev.equip[slot] = mine && this.canEquip(prev, mine) ? mine.uid : null;
      clampVitals(state, prev);
    }
    hero.equip[slot] = gearUid;
    clampVitals(state, hero);
    Bus.emit('party');
    return true;
  },
  unequip(state, hero, slot) { hero.equip[slot] = null; clampVitals(state, hero); Bus.emit('party'); },
  /** One number for "is this better for this hero", used by Equip best and the ▲ markers. */
  score(state, hero, equip) {
    const s = heroStats(state, hero, equip), g = Data.CLASSES[hero.classId].growth;
    const main = (g.mag || 0) > (g.atk || 0) ? 'mag' : 'atk', off = main === 'mag' ? 'atk' : 'mag';
    const mods = Object.entries(s.mods).reduce((t, [k, v]) => t + (k in MODS ? v : v * 0.4), 0);
    return s[main] * 3 + s[off] * 0.4 + s.def * 1.3 + s.res * 1.3 + s.hp * 0.25 + s.mp * 0.25 + s.spd * 3 + s.crit * 120 + mods * 40 * (1 + hero.level / 5);
  },
  equipBest(state, hero) {
    let changed = 0;
    for (const slot of Object.keys(hero.equip)) {
      let best = hero.equip[slot], top = this.score(state, hero, hero.equip);
      for (const g of state.gear) {
        if (Data.ITEMS[g.id].type !== slot || !this.canEquip(hero, g) || this.owner(state, g.uid)) continue;
        const v = this.score(state, hero, { ...hero.equip, [slot]: g.uid });
        if (v > top) { top = v; best = g.uid; }
      }
      if (best !== hero.equip[slot]) { this.equip(state, hero, best); changed++; }
    }
    return changed;
  },
  price: g => Math.round(Data.ITEMS[g.id].price * RARITY[g.rarity].mult ** 2 * (1 + g.plus * 0.25)),
  sellGear(state, gearUid) {
    if (this.owner(state, gearUid)) return 0;
    const i = state.gear.findIndex(x => x.uid === gearUid);
    if (i < 0 || Data.ITEMS[state.gear[i].id].unique) return 0;
    const gold = Math.max(1, Math.round(this.price(state.gear[i]) * TUNING.sellRate));
    state.gear.splice(i, 1);
    state.gold += gold;
    return gold;
  },
  /** Use a consumable outside battle. Returns a sentence, or null when it would be wasted. */
  useField(state, id, hero) {
    const u = Data.ITEMS[id]?.use;
    if (!u || Data.ITEMS[id].where === 'battle' || !this.count(state, id)) return null;
    const targets = u.target === 'allies' ? state.party : [hero];
    let did = 0;
    for (const h of targets) {
      const s = heroStats(state, h);
      if (h.hp <= 0) {
        if (!u.revive) continue;
        h.hp = Math.max(1, Math.round(s.hp * u.revive)); did++;
        continue;
      }
      const hp = (u.healFlat || 0) + s.hp * (u.healPct || 0), mp = (u.mpFlat || 0) + s.mp * (u.mpPct || 0);
      if (hp && h.hp < s.hp) { h.hp = clamp(Math.round(h.hp + hp), 0, s.hp); did++; }
      if (mp && h.mp < s.mp) { h.mp = clamp(Math.round(h.mp + mp), 0, s.mp); did++; }
    }
    if (!did) return null;
    this.remove(state, id);
    Bus.emit('party');
    return u.target === 'allies' ? `${Data.ITEMS[id].name} used on everyone.` : `${Data.ITEMS[id].name} used on ${hero.name}.`;
  }
};

/** Create one piece of equipment. Gear is an instance; everything else is a count. */
export function makeGear(id, { rarity = 0, plus = 0, element = null, rnd = Math.random } = {}) {
  const d = Data.ITEMS[id];
  const g = { uid: uid(), id, rarity, plus, element, affixes: [] };
  const pool = Object.entries(Data.AFFIXES).filter(([, a]) => a.slots.includes(d.type));
  for (let i = 0; i < RARITY[rarity].affixes && pool.length; i++) {
    const [[aid, a]] = pool.splice(Math.floor(rnd() * pool.length), 1);
    const v = (a.base + a.perTier * ((d.tier || 1) - 1)) * (0.8 + rnd() * 0.4);
    g.affixes.push({ id: aid, v: a.stat && a.stat !== 'crit' ? Math.max(1, Math.round(v)) : Math.round(v * 1000) / 1000 });
  }
  return g;
}
export function rollRarity(luck = 0, rnd = Math.random) {
  return weighted(RARITY.map((r, i) => [i, r.weight * (1 + luck * i)]), rnd);
}
export function rollGear({ tier = 1, luck = 0, slot = null, min = 0, rnd = Math.random } = {}) {
  const pool = Object.entries(Data.ITEMS).filter(([, d]) =>
    ['weapon', 'armor', 'accessory'].includes(d.type) && !d.unique && (!slot || d.type === slot) && d.tier <= tier && d.tier >= tier - 1);
  if (!pool.length) return null;
  const id = weighted(pool.map(([k, d]) => [k, d.tier === tier ? 3 : 1]), rnd);
  return makeGear(id, { rarity: Math.max(min, rollRarity(luck, rnd)), rnd });
}
export const gearName = g => `${Data.ITEMS[g.id].name}${g.plus ? ` +${g.plus}` : ''}`;

export const Smith = {
  upgradeCost(g) {
    if (g.plus >= TUNING.plusCap) return null;
    const t = Data.ITEMS[g.id].tier || 1;
    return { gold: Math.round(35 * t ** 1.5 * (g.plus + 1) ** 1.3 * RARITY[g.rarity].mult), mats: { [Data.SMITH.upgradeMats[t]]: g.plus + 1 } };
  },
  canPay: (state, cost) => state.gold >= cost.gold && Object.entries(cost.mats).every(([id, n]) => Inv.count(state, id) >= n),
  pay(state, cost) {
    if (!this.canPay(state, cost)) return false;
    state.gold -= cost.gold;
    for (const [id, n] of Object.entries(cost.mats)) Inv.remove(state, id, n);
    return true;
  },
  upgrade(state, g) {
    const cost = this.upgradeCost(g);
    if (!cost || !this.pay(state, cost)) return false;
    g.plus++;
    return true;
  },
  craft(state, recipe) {
    if (!this.pay(state, recipe)) return null;
    const rarity = Math.max(recipe.rarity || 0, rollRarity(0.4));
    return { id: recipe.out, gear: Inv.add(state, recipe.out, recipe.n || 1, { rarity }) };
  },
  /** Bind an elemental essence to a weapon (attack element) or armour (25% resistance). */
  infuse(state, g, essenceId) {
    const element = Data.ITEMS[essenceId].infuse;
    if (!element || Data.ITEMS[g.id].type === 'accessory') return false;
    if (!this.pay(state, { gold: Data.SMITH.infuseGold, mats: { [essenceId]: 1 } })) return false;
    g.element = element;
    return true;
  }
};

/* ════════════════════════ 7. Quests ════════════════════════ */

export const Quests = {
  /** Can this quest be offered right now? */
  available(state, id) {
    const q = Data.QUESTS[id], r = q?.requires || {};
    return !!q && !state.quests[id]
      && (r.quests || []).every(x => state.quests[x]?.status === 'done')
      && (r.flags || []).every(f => state.flags[f])
      && partyLevel(state) >= (r.level || 1);
  },
  start(state, id) {
    const q = Data.QUESTS[id];
    if (!q || state.quests[id]) return false;
    state.quests[id] = { status: 'active', stage: 0, progress: q.stages[0].objectives.map(() => 0) };
    if (!state.tracked || q.main) state.tracked = id;
    Bus.emit('quest', { id, what: 'start' });
    this.check(state, id);
    return true;
  },
  value(state, id, i) {
    const s = state.quests[id], o = Data.QUESTS[id].stages[s.stage].objectives[i];
    const max = o.count || 1;
    // These read the world itself, so things done before the quest was taken still count.
    if (o.type === 'collect') return Math.min(Inv.count(state, o.target), max);
    if (o.type === 'clear') return state.dungeons[o.target]?.cleared ? 1 : 0;
    if (o.type === 'reach' || o.type === 'use') return Math.min(+state.flags[`${o.type}:${o.target}`] || 0, max);
    return s.progress[i] || 0;
  },
  /** Systems report what happened; matching objectives advance. */
  notify(state, type, payload = {}) {
    if (!state) return;
    for (const [id, s] of Object.entries(state.quests)) {
      if (s.status !== 'active') continue;
      let hit = ['item', 'clear', 'reach', 'use'].includes(type);
      Data.QUESTS[id].stages[s.stage].objectives.forEach((o, i) => {
        if (o.type !== type) return;
        const tag = o.target.startsWith('tag:') && (payload.tags || []).includes(o.target.slice(4));
        if (o.target !== payload.id && !tag) return;
        const max = o.count || 1;
        if ((s.progress[i] || 0) < max) { s.progress[i] = Math.min(max, (s.progress[i] || 0) + (payload.n || 1)); hit = true; }
      });
      if (hit) { this.check(state, id); Bus.emit('quest', { id, what: 'progress' }); }
    }
  },
  check(state, id) {
    const s = state.quests[id], q = Data.QUESTS[id];
    if (s.status !== 'active') return;
    const stage = q.stages[s.stage];
    if (!stage.objectives.every((o, i) => this.value(state, id, i) >= (o.count || 1))) return;
    const last = s.stage >= q.stages.length - 1;
    if (last && q.turnIn) { s.status = 'ready'; Bus.emit('quest', { id, what: 'ready' }); return; }
    this.closeStage(state, stage);
    if (last) { this.finish(state, id); return; }
    s.stage++;
    s.progress = q.stages[s.stage].objectives.map(() => 0);
    Bus.emit('quest', { id, what: 'stage' });
    this.check(state, id);
  },
  closeStage(state, stage) {
    for (const o of stage.objectives) if (o.type === 'collect' && o.consume) Inv.remove(state, o.target, o.count || 1);
    for (const f of stage.flags || []) state.flags[f] = true;
  },
  /** Hand in a finished quest to its NPC. */
  turnIn(state, id) {
    const s = state.quests[id], q = Data.QUESTS[id];
    if (s?.status !== 'ready') return false;
    const stage = q.stages[s.stage];
    if (!stage.objectives.every((o, i) => this.value(state, id, i) >= (o.count || 1))) { s.status = 'active'; return false; }
    this.finish(state, id);
    this.closeStage(state, stage);
    return true;
  },
  finish(state, id) {
    const s = state.quests[id], q = Data.QUESTS[id], r = q.rewards || {};
    s.status = 'done';
    state.gold += r.gold || 0;
    for (const f of r.flags || []) state.flags[f] = true;
    for (const i of r.items || []) Inv.add(state, i.id, i.n || 1, { rarity: i.rarity || 0 });
    const levels = r.xp ? state.party.map(h => ({ hero: h, ...gainXp(state, h, r.xp) })) : [];
    if (state.tracked === id) state.tracked = Object.keys(state.quests).find(k => state.quests[k].status !== 'done') || null;
    Bus.emit('quest', { id, what: 'done', levels });
    Bus.emit('party');
    if (q.next) this.start(state, q.next);
  },
  /** Marker for an NPC: '?' can hand in, '!' has a new quest, null otherwise. */
  marker(state, npcId) {
    if (Object.entries(state.quests).some(([id, s]) => s.status === 'ready' && Data.QUESTS[id].turnIn === npcId)) return '?';
    if (Object.entries(Data.QUESTS).some(([id, q]) => q.giver === npcId && this.available(state, id))) return '!';
    return null;
  }
};

/* ════════════════════════ 8. Saving ════════════════════════ */

const KEY = 'fifth-bell';
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(`${KEY}:${k}`)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(`${KEY}:${k}`, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(`${KEY}:${k}`); } catch { /* storage is off; nothing to delete */ } }
};

export const Save = {
  SLOTS: 3,
  wrap(state) {
    return {
      game: KEY, version: SAVE_VERSION, savedAt: Date.now(),
      summary: { level: partyLevel(state), playtime: Math.floor(state.playtime), place: Game.world?.placeName?.(state) || '', names: state.party.map(h => h.name) },
      state: clone(state)
    };
  },
  peek: slot => { const s = store.get(`slot${slot}`); return s?.game === KEY ? s : null; },
  write(state, slot = state.slot) {
    const prev = state.slot;
    state.slot = slot;
    const ok = store.set(`slot${slot}`, this.wrap(state));
    if (!ok) state.slot = prev;
    return ok;
  },
  read(slot) {
    const s = this.peek(slot);
    if (!s) return null;
    const state = repairState(s.state);
    state.slot = slot;
    return state;
  },
  erase: slot => store.del(`slot${slot}`),
  text(state) { return JSON.stringify(this.wrap(state)); },
  /** Hands the player a file, by whichever way this browser allows. Returns true if one was offered. */
  async exportFile(state) {
    const name = `fifth-bell-lv${partyLevel(state)}-${new Date().toISOString().slice(0, 10)}.json`, text = this.text(state);
    if (window.claude?.use) { // running as a Claude artifact, where ordinary downloads are blocked
      const d = await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(r, 4000, null))]);
      if (!d) return false;
      await d.save({ filename: name, data: text });
      return true;
    }
    const file = new File([text], name, { type: 'application/json' });
    if (isTouch() && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return true; } // iPad share sheet: Save to Files, AirDrop…
    const a = el('a', { href: URL.createObjectURL(file), download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return true;
  },
  parse(text) {
    let raw;
    try { raw = JSON.parse(text.trim()); } catch { throw new Error('That is not a complete save.'); }
    if (raw?.game !== KEY) throw new Error('This is not a Fifth Bell save.');
    return repairState(raw.state);
  },
  prefs: () => ({ sfx: 0.7, music: 0.35, shake: true, ...(store.get('prefs') || {}) }),
  setPrefs: p => store.set('prefs', p)
};

/* ════════════════════════ 9. Audio: synthesised, no files ════════════════════════ */

export const Sound = {
  ctx: null, sfxBus: null, musicBus: null, prefs: { sfx: 0.7, music: 0.35 }, theme: null, timer: 0, beat: 0, nextAt: 0,
  /** Browsers only allow sound after a tap or key press, so this runs on the first one. */
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; } // Safari also has an 'interrupted' state
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.sfxBus = this.ctx.createGain();
    this.musicBus = this.ctx.createGain();
    const comp = this.ctx.createDynamicsCompressor();
    this.sfxBus.connect(comp); this.musicBus.connect(comp); comp.connect(this.ctx.destination);
    this.setVolumes(this.prefs);
    if (this.theme) this.startMusic();
  },
  setVolumes(p) {
    this.prefs = { ...this.prefs, ...p };
    if (!this.ctx) return;
    this.sfxBus.gain.value = this.prefs.sfx;
    this.musicBus.gain.value = this.prefs.music * 0.5;
  },
  tone(freq, dur, { type = 'sine', vol = 0.3, at = 0, to = null, attack = 0.005, bus = this.sfxBus } = {}) {
    const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus);
    o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, { vol = 0.3, from = 2000, to = 400, q = 1, type = 'bandpass', at = 0 } = {}) {
    if (!this.buf) {
      this.buf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = this.ctx.currentTime + at, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.buf; s.loop = true;
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.sfxBus);
    s.start(t); s.stop(t + dur);
  },
  /** A struck bell: the slightly out-of-tune partials are what make it read as bronze. */
  bell(freq = 220, dur = 2.6, vol = 0.35, at = 0, bus = this.sfxBus) {
    [[0.5, 0.5, 1], [1, 1, 0.8], [1.19, 0.5, 0.6], [1.5, 0.3, 0.5], [2, 0.45, 0.45], [2.74, 0.2, 0.25], [4.07, 0.1, 0.15]]
      .forEach(([r, v, d]) => this.tone(freq * r, dur * d, { vol: vol * v * 0.5, at, bus }));
  },
  sfx: {
    click: s => s.tone(620, 0.06, { type: 'triangle', vol: 0.12 }),
    back: s => s.tone(380, 0.07, { type: 'triangle', vol: 0.12 }),
    error: s => { s.tone(170, 0.14, { type: 'square', vol: 0.08 }); s.tone(140, 0.16, { type: 'square', vol: 0.08, at: 0.09 }); },
    step: s => s.noise(0.05, { vol: 0.05, from: 700, to: 300 }),
    bump: s => s.tone(110, 0.09, { vol: 0.2, to: 70 }),
    swing: s => s.noise(0.14, { vol: 0.16, from: 900, to: 3200, q: 1.5 }),
    hit: s => { s.noise(0.1, { vol: 0.32, from: 1600, to: 300 }); s.tone(150, 0.12, { vol: 0.32, to: 60 }); },
    crit: s => { s.noise(0.18, { vol: 0.4, from: 3200, to: 300 }); s.tone(210, 0.22, { type: 'sawtooth', vol: 0.18, to: 50 }); s.tone(1500, 0.12, { vol: 0.1 }); },
    guard: s => { s.tone(520, 0.25, { type: 'triangle', vol: 0.16 }); s.tone(790, 0.3, { vol: 0.1 }); },
    miss: s => s.noise(0.18, { vol: 0.09, from: 3000, to: 900, q: 2 }),
    break: s => { s.noise(0.35, { vol: 0.35, from: 4500, to: 200 }); s.bell(330, 1.6, 0.5); },
    ko: s => { s.tone(240, 0.45, { type: 'sawtooth', vol: 0.14, to: 45 }); s.noise(0.4, { vol: 0.12, from: 900, to: 100 }); },
    heal: s => [523, 659, 784].forEach((f, i) => s.tone(f, 0.35, { vol: 0.12, at: i * 0.07 })),
    buff: s => { s.tone(330, 0.25, { type: 'triangle', vol: 0.14, to: 660 }); },
    debuff: s => { s.tone(420, 0.3, { type: 'triangle', vol: 0.14, to: 170 }); },
    fire: s => { s.noise(0.5, { vol: 0.3, from: 300, to: 1800, q: 0.6 }); s.tone(90, 0.4, { type: 'sawtooth', vol: 0.1, to: 50 }); },
    frost: s => [1900, 2500, 3100, 2200].forEach((f, i) => s.tone(f, 0.22, { vol: 0.06, at: i * 0.04 })),
    storm: s => { s.noise(0.09, { vol: 0.45, from: 6000, to: 1500 }); s.noise(0.5, { vol: 0.22, from: 400, to: 60, at: 0.06 }); },
    earth: s => { s.tone(75, 0.4, { vol: 0.4, to: 38 }); s.noise(0.3, { vol: 0.2, from: 500, to: 90 }); },
    light: s => [880, 1318, 1760].forEach((f, i) => s.tone(f, 0.5, { vol: 0.08, at: i * 0.05 })),
    dark: s => { s.tone(130, 0.6, { type: 'sawtooth', vol: 0.12, to: 62 }); s.tone(137, 0.6, { type: 'sawtooth', vol: 0.12, to: 58 }); },
    phys: s => s.sfx.swing(s),
    encounter: s => { [196, 233, 294].forEach((f, i) => s.tone(f, 0.22, { type: 'sawtooth', vol: 0.1, at: i * 0.08 })); s.noise(0.4, { vol: 0.12, from: 200, to: 3000 }); },
    victory: s => [392, 523, 659, 784].forEach((f, i) => s.bell(f, 1.4, 0.3, i * 0.14)),
    defeat: s => [220, 196, 165].forEach((f, i) => s.bell(f, 2.2, 0.35, i * 0.4)),
    level: s => [523, 659, 784, 1046].forEach((f, i) => s.tone(f, 0.4, { type: 'triangle', vol: 0.14, at: i * 0.09 })),
    chest: s => { s.noise(0.12, { vol: 0.15, from: 500, to: 200 }); [659, 880, 1175].forEach((f, i) => s.tone(f, 0.3, { vol: 0.12, at: 0.12 + i * 0.07 })); },
    door: s => { s.noise(0.35, { vol: 0.25, from: 260, to: 90 }); s.tone(70, 0.35, { vol: 0.25 }); },
    coin: s => { s.tone(1318, 0.08, { type: 'square', vol: 0.05 }); s.tone(1760, 0.2, { type: 'square', vol: 0.05, at: 0.06 }); },
    forge: s => [0, 0.18, 0.36].forEach(at => { s.tone(1240, 0.2, { type: 'triangle', vol: 0.16, at }); s.noise(0.06, { vol: 0.2, from: 5000, to: 2000, at }); }),
    quest: s => { s.bell(440, 1.2, 0.3); s.bell(587, 1.4, 0.3, 0.16); },
    shrine: s => s.bell(196, 3.4, 0.6),
    toll: s => s.bell(98, 5, 0.9),
    trap: s => { s.noise(0.2, { vol: 0.35, from: 5000, to: 700 }); s.tone(90, 0.3, { type: 'square', vol: 0.12, to: 40 }); }
  },
  play(name) { if (this.ctx && this.prefs.sfx > 0 && this.sfx[name]) this.sfx[name](this); },
  /**
   * Quiet generative music: a drone plus sparse notes from a scale.
   * theme: { root:Hz, scale:[semitones], tempo:seconds per beat, density:0..1, drive?:bool }
   */
  music(theme) {
    this.theme = theme;
    if (this.ctx) this.startMusic();
  },
  startMusic() {
    clearInterval(this.timer);
    if (!this.theme) return;
    this.beat = 0;
    this.nextAt = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => {
      if (this.ctx.state !== 'running' || !this.prefs.music) { this.nextAt = this.ctx.currentTime + 0.1; return; }
      while (this.nextAt < this.ctx.currentTime + 0.4) {
        const t = this.theme, at = Math.max(0, this.nextAt - this.ctx.currentTime);
        const hz = n => t.root * 2 ** (n / 12);
        if (this.beat % 16 === 0) for (const n of [0, 7]) this.tone(hz(n) / 2, t.tempo * 17, { vol: 0.16, at, attack: t.tempo * 4, bus: this.musicBus });
        if (t.drive && this.beat % 2 === 0) this.tone(hz(this.beat % 16 === 12 ? 3 : 0) / 2, t.tempo * 0.9, { type: 'triangle', vol: 0.3, at, bus: this.musicBus });
        if (Math.random() < t.density) {
          const n = t.scale[Math.floor(Math.random() * t.scale.length)] + (Math.random() < 0.3 ? 12 : 0);
          if (t.drive) this.tone(hz(n) * 2, t.tempo * 1.6, { type: 'triangle', vol: 0.14, at, bus: this.musicBus });
          else this.bell(hz(n) * 2, t.tempo * 6, 0.22, at, this.musicBus);
        }
        this.beat++;
        this.nextAt += t.tempo;
      }
    }, 120);
  }
};
export const THEMES = {
  title:  { root: 98,  scale: [0, 3, 5, 7, 10], tempo: 0.7, density: 0.28 },
  town:   { root: 131, scale: [0, 2, 4, 7, 9],  tempo: 0.5, density: 0.4 },
  battle: { root: 110, scale: [0, 3, 5, 7, 10], tempo: 0.2, density: 0.42, drive: true },
  boss:   { root: 82,  scale: [0, 1, 5, 7, 8],  tempo: 0.18, density: 0.5, drive: true }
};

/* ════════════════════════ 10. Icons and sprites ════════════════════════ */

const S = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';
const ICONS = {
  phys: '<path d="M20 3v3L11 15l-2-2 9-9zM6 12l6 6-1.6 1.6-2-2L5 21l-2-2 3.4-3.4-2-2z"/>',
  fire: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2.6-7 1.6 1 2 2.4 2 3.800C12.2 9 13 6 12 2z"/>',
  frost: `<path ${S} d="M12 3v18M4.2 7.500l15.6 9M19.8 7.500l-15.6 9M9.5 4.5 12 7l2.5-2.500M9.5 19.5 12 17l2.5 2.5"/>`,
  storm: '<path d="M13.5 2 5 13.500h5.500L9 22l9.5-12.500h-6z"/>',
  earth: '<path d="M20 4C9 4 4 9 4 15c0 2 .6 4 1 5 .6-5 4-9 9-11-4 3.5-6.5 7-7 10.500C16 21 20 14 20 4z"/>',
  light: `<circle cx="12" cy="12" r="4.2"/><path ${S} d="M12 2.500v2.500M12 19v2.500M2.5 12H5M19 12h2.500M5.3 5.3 7 7M17 17l1.7 1.700M18.7 5.3 17 7M7 17l-1.7 1.7"/>`,
  dark: '<path d="M15 3a9.3 9.3 0 1 0 6 12.500A7.5 7.5 0 0 1 15 3z"/>',
  sword: '<path d="M21 3v4L10.5 17.500l-4-4L17 3zM4 13l7 7-2 1.5-2-2L4.5 22 2 19.5 4.5 17l-2-2z"/>',
  axe: '<path d="M14 3c4 0 7 3 7 7-2-1-4-1-6 1L6 21l-3-3 9.5-9.500C11 7 12 4 14 3z"/>',
  staff: `<path ${S} d="M5 21 15 9"/><circle cx="17.5" cy="6.5" r="4"/>`,
  mace: `<path ${S} d="M4 20 13 11"/><path d="M12 8l4-5 5 5-5 4z"/>`,
  dagger: '<path d="M20 4 12.5 15 9 11.500zM7 11l6 6-1.5 1.5-2-2L6 20l-2-2 3.5-3.5-2-2z"/>',
  bow: `<path ${S} d="M6 3c10 2 13 8 15 15M6 3 21 18M4 20 15 9M4 20v-4M4 20h4"/>`,
  shield: '<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/>',
  armor: '<path d="M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3c-1 2-7 2-8 0z"/>',
  robe: '<path d="M9 3 5 7l2 4-3 10h16l-3-10 2-4-4-4-3 4z"/>',
  ring: `<circle cx="12" cy="15" r="6" ${S}/><path d="M9 4h6l2 3-5 4-5-4z"/>`,
  charm: `<path ${S} d="M6 3c0 6 3 7 6 8 3-1 6-2 6-8"/><path d="M12 10l4 5-4 6-4-6z"/>`,
  potion: '<path d="M9 2h6v2h-1v5l5 9c1 2-.5 4-2.5 4h-9C5.5 22 4 20 5 18l5-9V4H9z"/>',
  flask: '<path d="M10 2h4v5a7.5 7.5 0 1 1-4 0z"/>',
  bomb: `<circle cx="10.5" cy="14.5" r="7"/><path ${S} d="M15 9l3-3M18 6c1-2 2-2 3-2"/>`,
  herb: '<path d="M12 22c0-6 0-9 .5-12C8 11 5 9 4 5c5-1 8 1 8.5 4C13 5 16 2 21 3c0 5-3 8-7.5 8-.5 3-.5 6-.5 11z"/>',
  ore: '<path d="M7 5l7-2 6 6-1 8-8 4-7-5-1-6zM9 8l-2 5 5 3 5-4-2-5z" fill-rule="evenodd"/>',
  hide: '<path d="M6 3l3 2h6l3-2 2 4-3 3v5l3 4-4 2-4-3-4 3-4-2 3-4v-5L4 7z"/>',
  essence: '<path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>',
  key: '<path d="M8 3a5.5 5.5 0 0 1 5.2 7.300L21 18v3h-4v-2h-2v-2h-2l-2.5-2.700A5.5 5.5 0 1 1 8 3zm-1 3.500A1.8 1.8 0 1 0 7 10a1.8 1.8 0 0 0 0-3.500z" fill-rule="evenodd"/>',
  scroll: '<path d="M6 3h12a3 3 0 0 1 0 6h-1v12H6a3 3 0 0 1 0-6h1V9H6a3 3 0 0 1 0-6zm3 7v2h6v-2zm0 4v2h6v-2z" fill-rule="evenodd"/>',
  food: '<path d="M13 3a7 7 0 0 1 5 12c-2 2-5 2-7 1l-4 4a2 2 0 1 1-3-1 2 2 0 1 1 1-3l4-4c-1-3 0-9 4-9z"/>',
  bone: '<path d="M17 3a3 3 0 0 1 1.5 3A3 3 0 0 1 21 9a3 3 0 0 1-5 2l-5 5a3 3 0 0 1-2 5 3 3 0 0 1-3-2.500A3 3 0 0 1 3 15a3 3 0 0 1 5-2l5-5a3 3 0 0 1 4-5z"/>',
  bell: '<path d="M12 2a2 2 0 0 1 2 2c3 1 4 4 4 7 0 4 1 5 3 7H3c2-2 3-3 3-7 0-3 1-6 4-7a2 2 0 0 1 2-2zM9 20h6a3 3 0 0 1-6 0z"/>',
  gold: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4l4 5-4 5-4-5z" fill-rule="evenodd"/>',
  heart: '<path d="M12 21C5 15 3 12 3 8.500A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.500C21 12 19 15 12 21z"/>',
  hourglass: '<path d="M6 2h12v4l-4.5 6L18 18v4H6v-4l4.5-6L6 6z"/>',
  summon: `<circle cx="12" cy="12" r="9" ${S}/><path d="M12 6l2 4 4 2-4 2-2 4-2-4-4-2 4-2z"/>`,
  run: `<path ${S} d="M4 7h7M3 12h7M5 17h6M13 5l7 7-7 7"/>`
};
export function icon(name, color) {
  return `<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"${color ? ` style="color:${color}"` : ''}>${ICONS[name] || ICONS.essence}</svg>`;
}

/** Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour. */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = c => clamp(Math.round(amt > 0 ? c + (255 - c) * amt : c * (1 + amt)), 0, 255);
  return `#${((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0')}`;
}

/**
 * Draws any creature from a short description, facing right:
 *   { body, c1, c2, c3, head?, weapon?, skin?, hair?, extra? }
 * body: humanoid beast blob wraith golem serpent bird insect plant drake eye
 * head (humanoid): hood helm hair horns crown hat   weapon: sword axe staff mace dagger bow shield
 */
export function spriteSVG(spec, title = '') {
  const { body = 'humanoid', c1 = '#6f8f88', c2 = '#2f4a4c', c3 = '#e8c060', skin = '#e2b590', hair = '#4a3022' } = spec;
  const d1 = shade(c1, -0.28), l1 = shade(c1, 0.22), d2 = shade(c2, -0.3), ink = shade(c2, -0.6);
  const eye = (x, y, r = 2.6, c = c3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const parts = {
    humanoid() {
      const heads = {
        hood: `<path d="M41 46c-2-20 10-30 22-29 12 0 19 11 17 27l-7-9c-6-5-14-4-17 3l-3 15z" fill="${c2}"/><path d="M41 46c-1-12 4-22 12-27-5 9-4 20 0 34z" fill="${d2}"/>`,
        helm: `<path d="M44 42c-1-16 8-23 18-23s18 8 17 21H64l-3 12c-9 0-16-3-17-10z" fill="${l1}"/><path d="M61 19c-10-9-21-4-23 5 7-2 14 0 18 3z" fill="${c3}"/><path d="M64 40h15v3H63z" fill="${ink}"/>`,
        hair: `<path d="M45 47c-6-17 4-29 18-28 12 1 17 9 15 17-8 1-14-2-18-6-1 7-5 12-9 13l-1 9c-3 0-4-2-5-5z" fill="${hair}"/>`,
        long: `<path d="M46 40c-3-15 6-22 17-21 12 1 17 9 14 17-8 0-13-3-17-6-1 7-4 11-8 13 0 12-1 22-6 32-7-3-8-14-5-24 1-5 4-8 5-11z" fill="${hair}"/>`,
        horns: `<path d="M47 33C35 31 31 20 36 10c3 9 9 12 17 14zM73 29c12-3 15-13 10-22-2 8-7 11-15 14z" fill="${c3}"/><path d="M46 40c0-14 8-20 17-20s16 7 15 16l-14-3c-3 5-6 8-13 10z" fill="${c2}"/>`,
        crown: `<path d="M45 32l-4-17 10 7 10-12 9 12 11-6-5 17z" fill="${c3}"/><path d="M45 31h32v5H46z" fill="${shade(c3, -0.3)}"/>`,
        hat: `<path d="M34 37c12-6 38-7 54-1-3 3-7 4-10 4l-33 1c-4 0-8-2-11-4z" fill="${d2}"/><path d="M46 35C45 20 50 8 72 4c-5 6-2 20 5 30z" fill="${c2}"/>`
      };
      const weapons = {
        sword: `<path d="M88 82 L107 30l7-8-1 11-19 51z" fill="#dfe6e2"/><path d="M107 30l7-8-1 11-19 51-3-1z" fill="#a9b8b5"/><path d="M80 78l18 7-1.5 4-18-7z" fill="${c3}"/>`,
        axe: `<path d="M84 98 104 28l4 1-19 70z" fill="#6e5038"/><path d="M99 26c10-9 21-2 21 13-6-4-13-4-20 1z" fill="#ccd6d2"/>`,
        staff: `<path d="M86 118 97 26l4 .5-11 92z" fill="#7a5a3c"/><circle cx="100" cy="19" r="10" fill="${c3}" opacity=".3"/><circle cx="100" cy="19" r="6" fill="${c3}"/><circle cx="98" cy="17" r="2" fill="#fff" opacity=".7"/>`,
        mace: `<path d="M86 98 98 46l4 1-12 52z" fill="#7a5a3c"/><path d="M92 48c-1-14 2-23 10-23s12 11 9 24z" fill="${c3}"/><path d="M90 47h23v5H90z" fill="${shade(c3, -0.3)}"/><circle cx="101" cy="55" r="3.5" fill="${shade(c3, -0.4)}"/>`,
        dagger: `<path d="M88 80l22-18-14 24z" fill="#dfe6e2"/><path d="M84 78l9 10-3 3-9-10z" fill="${c3}"/><path d="M35 84 17 70l10 21z" fill="#c4cfcc"/>`,
        bow: `<path d="M92 40c18 10 20 48 2 62" fill="none" stroke="#8a6240" stroke-width="4"/><path d="M92 40l2 62" stroke="#e9e2cf" stroke-width="1"/>`,
        shield: `<path d="M88 82 107 34l6-7-1 10-18 47z" fill="#dfe6e2"/><path d="M80 79l17 6-1.5 4-17-6z" fill="${c3}"/>`,
        none: ''
      };
      const w = spec.weapon || 'none';
      const big = w === 'shield' ? `<path d="M22 60l21-7 19 8c1 21-6 35-20 43C28 96 21 81 22 60z" fill="${c3}"/><path d="M27 63l16-5 14 6c0 16-5 27-15 33-10-6-15-18-15-34z" fill="${c1}"/><path d="M42 58v39c-10-6-15-18-15-34z" fill="${d1}"/><path d="M42 67c5 0 6 4 6 8 0 5 2 6 3 8H33c1-2 3-3 3-8 0-4 1-8 6-8z" fill="${c3}"/>` : '';
      return `<path d="M47 58c-15 12-20 36-20 58 12 3 24 2 30-3l4-50z" fill="${c2}"/>
        <path d="M49 92l-1 28h12l3-25zM64 94l3 26h12l-3-30z" fill="${ink}"/>
        <path d="M46 60c8-6 23-6 30 0 3 13 4 26 7 40-13 6-31 6-41 0 1-14 1-27 4-40z" fill="${c1}"/>
        <path d="M46 60c4-3 9-4 14-4-6 14-7 31-5 48-5-1-10-2-13-4 1-14 1-27 4-40z" fill="${d1}"/>
        <path d="M43 84c12 5 26 5 37 0l1 6c-12 5-27 5-39 0z" fill="${c3}"/>
        <circle cx="62" cy="40" r="16.5" fill="${skin}"/>
        <ellipse cx="67" cy="41" rx="1.9" ry="2.7" fill="${ink}"/><ellipse cx="74.5" cy="41" rx="1.7" ry="2.7" fill="${ink}"/>
        ${heads[spec.head || 'hair'] || heads.hair}
        ${weapons[w] ?? ''}
        <path d="M70 62c8 1 14 9 18 19l-6 5c-6-6-11-11-15-15z" fill="${l1}"/><circle cx="86" cy="83" r="5" fill="${skin}"/>${big}`;
    },
    beast() {
      return `<path d="M22 74C10 66 6 52 12 42c3 11 9 17 19 21z" fill="${d1}"/>
        <path d="M30 88l-4 32h9l7-28zM74 90l4 30h9l-2-34z" fill="${d1}"/>
        <path d="M20 78c0-18 16-26 36-25 18 0 34 8 34 23 0 14-15 21-36 21-20 0-34-5-34-19z" fill="${c1}"/>
        <path d="M24 87c14 7 44 8 60 0-6 8-18 11-32 11s-24-4-28-11z" fill="${l1}"/>
        <path d="M42 90l-3 30h10l5-28zM64 90l3 30h10l0-32z" fill="${c1}"/>
        <path d="M34 56l5-13 7 9 8-12 6 11 9-10 3 13c-10 6-28 8-38 2z" fill="${c2}"/>
        <path d="M68 60c-2-16 8-26 21-25 9 1 13 8 22 14 5 4 2 12-5 13-6 7-22 11-30 8z" fill="${c1}"/>
        <path d="M75 42l-3-18 14 13zM88 37l5-15 8 18z" fill="${c2}"/>
        <path d="M90 63l19-3-3 4-3 5-3-4-3 5-3-5z" fill="#f2ecdc"/><circle cx="111" cy="51" r="3" fill="${ink}"/>
        ${eye(92, 48, 3)}<circle cx="93" cy="48" r="1.2" fill="${ink}"/>`;
    },
    blob() {
      return `<path d="M14 112C8 82 26 44 60 44s54 36 47 68c-3 10-18 6-26 9-10 3-17-2-26 1-14 3-37 3-41-10z" fill="${c1}"/>
        <path d="M14 112C8 82 26 44 60 44c-22 12-33 42-24 77-11 1-20-1-22-9z" fill="${d1}"/>
        <ellipse cx="72" cy="60" rx="15" ry="7" fill="${l1}" opacity=".75" transform="rotate(18 72 60)"/>
        <circle cx="38" cy="96" r="6" fill="${c2}" opacity=".5"/><circle cx="50" cy="107" r="3.5" fill="${c2}" opacity=".5"/>
        <ellipse cx="69" cy="82" rx="6" ry="8" fill="${ink}"/><ellipse cx="90" cy="82" rx="5" ry="8" fill="${ink}"/>
        ${eye(71, 80, 2.5)}${eye(92, 80, 2.2)}
        <path d="M69 98c6 6 17 6 22 0" fill="none" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>`;
    },
    wraith() {
      return `<path d="M36 60C34 28 48 14 64 14s28 16 26 44c0 26 6 40 14 56-9-6-14-5-19 6-6-9-11-9-17 1-6-10-12-9-19 0-4-10-11-11-22-5 9-16 9-32 9-56z" fill="${c1}" opacity=".94"/>
        <path d="M36 60C34 28 48 14 64 14c-14 10-16 36-15 60 0 18-2 32-8 44-3-6-8-6-14-2 9-16 9-32 9-56z" fill="${d1}"/>
        <path d="M50 46c0-16 7-23 17-23s17 8 16 23c-1 12-8 19-16 19s-16-7-17-19z" fill="${ink}"/>
        ${eye(63, 44, 4)}${eye(77, 44, 3.5)}
        <path d="M84 70c14-4 24 2 30 12-8-3-11-2-13 2-3-5-7-5-10-2-1-6-4-9-7-12zM40 72c-12 0-20 8-22 18 6-4 10-3 12 0 2-5 5-6 9-4 0-6 0-10 1-14z" fill="${l1}"/>
        <path d="M58 76h20M60 84h16" stroke="${c3}" stroke-width="2.5" opacity=".7"/>`;
    },
    golem() {
      return `<path d="M36 92l-7 28h24l4-26zM66 94l4 26h26l-9-30z" fill="${d1}"/>
        <path d="M24 50l22-14 38 2 16 20-8 36-28 8-30-6-14-24z" fill="${c1}"/>
        <path d="M24 50l22-14 8 26-10 36-10-2-14-24z" fill="${d1}"/><path d="M46 36l38 2 8 12-24 4z" fill="${l1}"/>
        <path d="M48 16l22-6 16 10-2 18-20 6-16-10z" fill="${c1}"/><path d="M48 16l22-6-4 12-18 12z" fill="${l1}"/>
        <path d="M96 52l16 14 4 28-12 10-12-12z" fill="${c1}"/><path d="M96 52l16 14-12 6z" fill="${l1}"/>
        <path d="M24 54 8 72l0 26 14 8 10-18z" fill="${d1}"/>
        ${eye(68, 27, 3.5)}${eye(79, 27, 3)}
        <path d="M70 60l8 10-8 12-8-12z" fill="${c3}"/><path d="M70 82l4 12M78 70l12-4M62 70l-14 6" stroke="${c3}" stroke-width="2" opacity=".7"/>`;
    },
    serpent() {
      return `<path d="M10 112c-4-18 14-30 38-28 22 2 34 8 34 0 0-9-24-8-29-25-5-19 8-37 28-38 18-1 31 10 31 21 0 8-8 10-17 10-10 0-16 2-15 8 2 9 27 11 27 32 0 22-24 30-54 29-22 0-39-1-43-9z" fill="${c1}"/>
        <path d="M10 112c-2-10 3-18 11-23 2 12 18 18 40 17 20 0 36-5 45-16-1 22-24 32-53 31-22 0-39-1-43-9z" fill="${d1}"/>
        <path d="M58 54c-3-13 4-25 15-29-5 9-5 20 1 29 6 9 22 12 27 22-14-8-39-7-43-22z" fill="${l1}"/>
        <path d="M74 21c-6-9-2-15 3-19 0 7 5 11 11 17zM88 20c0-8 5-12 10-13-2 6 1 11 5 16z" fill="${c2}"/>
        ${eye(93, 34, 4)}<rect x="92.3" y="30.5" width="1.8" height="7" fill="${ink}"/>
        <path d="M110 45l9 4-6 1 4 5-9-5z" fill="#d9524a"/><path d="M98 51l2 8 4-8z" fill="#f2ecdc"/>`;
    },
    bird() {
      return `<path d="M52 98l-6 20M66 98l2 20M46 118h-9M46 118h6M68 118h-6M68 118h9" stroke="${c3}" stroke-width="4" stroke-linecap="round" fill="none"/>
        <path d="M34 84C20 92 12 104 8 114c12-2 24-8 34-18z" fill="${c2}"/>
        <path d="M32 78c0-26 16-40 34-40 14 0 24 10 23 26-1 22-14 36-32 36-15 0-25-8-25-22z" fill="${c1}"/>
        <path d="M44 98c16-2 28-14 34-34 6 18-6 34-20 36-5 1-10 0-14-2z" fill="${l1}"/>
        <path d="M60 58C46 40 26 28 4 28c6 8 8 12 8 18 4-1 7 1 8 6 4-1 8 2 9 7 5-1 9 3 10 8 7 8 20 8 25-2z" fill="${c2}"/>
        <path d="M60 58C46 40 26 28 4 28c18 6 36 18 48 38 6 0 10-3 12-8z" fill="${d1}"/>
        <path d="M62 40c0-13 9-20 19-19 11 1 17 9 16 19-1 11-10 16-19 15-10 0-16-6-16-15z" fill="${c1}"/>
        <path d="M95 32l19 9-19 7z" fill="${c3}"/><path d="M70 22c-3-9-9-13-15-13 4 5 3 10 6 17z" fill="${c2}"/>
        <circle cx="85" cy="37" r="4.5" fill="#fff"/><circle cx="86.5" cy="37" r="2.5" fill="${ink}"/>`;
    },
    insect() {
      return `<path d="M40 78 22 96l-8 24M54 84l-10 16v20M70 84l8 18-2 18M82 76l18 18 4 26" fill="none" stroke="${d2}" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round"/>
        <path d="M8 66c0-19 14-28 30-26 14 2 20 12 19 24-1 15-13 23-27 22C16 85 8 78 8 66z" fill="${c1}"/>
        <path d="M18 45c-2 13 0 28 8 41M32 40c-2 15 0 31 6 46M46 44c-2 12-1 25 3 36" stroke="${d1}" stroke-width="4" fill="none"/>
        <ellipse cx="66" cy="64" rx="17" ry="15" fill="${c2}"/>
        <path d="M74 58c2-12 12-17 21-14 9 3 12 11 9 19-3 9-12 12-20 9-7-2-11-7-10-14z" fill="${c1}"/>
        <path d="M101 70c9-1 14 5 13 13-4-5-9-6-15-5zM92 74c4 6 4 12-1 16 0-6-3-9-7-12z" fill="${c3}"/>
        <path d="M88 45c0-12 5-20 15-24M96 45c3-9 9-14 17-14" fill="none" stroke="${d2}" stroke-width="3" stroke-linecap="round"/>
        ${eye(96, 55, 4)}<circle cx="97" cy="55" r="1.5" fill="${ink}"/>`;
    },
    plant() {
      return `<path d="M58 120C48 96 52 80 60 66l8 3c-6 15-8 30 1 51z" fill="${d1}"/>
        <path d="M58 104c-18-14-38-10-48 4 16-3 24 8 48 4zM64 108c14-18 34-16 46-4-16 0-22 12-46 10z" fill="${c1}"/>
        <path d="M58 104c-18-14-38-10-48 4 14-8 30-8 48-4z" fill="${l1}"/>
        <path d="M62 68C40 72 24 58 26 38c14 0 22 4 28 10-4-14 0-28 14-36 10 9 12 20 8 34 8-7 18-10 32-6-2 20-20 32-46 28z" fill="${c2}"/>
        <path d="M44 60c-4-16 6-26 23-25 18 1 27 11 23 25-10 9-34 10-46 0z" fill="${ink}"/>
        <path d="M46 48l6 9 4-13 7 10 5-14 6 14 7-10 3 13 6-9-2 13c-10 8-32 9-43 0z" fill="#f2ecdc"/>
        ${eye(56, 34, 4)}${eye(80, 34, 4)}`;
    },
    drake() {
      return `<path d="M30 92C14 96 6 108 2 120c14-3 26-8 36-18z" fill="${d1}"/>
        <path d="M46 58C36 34 22 20 4 12c2 10 0 16-2 24 6 0 9 3 10 9 6-1 10 3 11 10 6-1 10 3 12 9z" fill="${c2}"/>
        <path d="M46 58C36 34 22 20 4 12c10 14 20 30 26 48z" fill="${d2}"/>
        <path d="M40 94l-6 26h14l6-24zM70 94l4 26h14l-4-32z" fill="${d1}"/>
        <path d="M26 86c-2-20 14-32 32-32 8-6 8-20 14-28 8-10 24-12 34-3 6 5 12 9 13 15 0 7-8 8-17 8-6 1-8 6-7 13 2 26-13 42-36 42-18 0-31-3-33-15z" fill="${c1}"/>
        <path d="M58 98c14-6 22-22 22-42l14-2c5 26-8 46-34 47z" fill="${l1}"/>
        <path d="M80 20c-8-2-14-8-14-17 7 5 14 6 22 9zM92 16c-4-5-4-11-1-16 3 6 8 8 12 14z" fill="${c3}"/>
        <path d="M66 32l-9-4 5 11-9 0 7 9M54 56l-8-7v11l-9-4 2 9" fill="${c3}"/>
        ${eye(96, 27, 3.5)}<circle cx="97" cy="27" r="1.5" fill="${ink}"/><path d="M100 45l3 6 3-6 3 5 3-6z" fill="#f2ecdc"/>`;
    },
    eye() {
      return `<path d="M30 84c-8 10-6 22-14 32M48 94c-4 12 2 18-4 28M68 96c4 10-2 18 4 26M86 86c10 8 6 20 16 28" fill="none" stroke="${d1}" stroke-width="7" stroke-linecap="round"/>
        <circle cx="60" cy="54" r="43" fill="${c1}"/><path d="M60 11a43 43 0 0 0-20 81c-10-24-6-60 20-81z" fill="${d1}"/>
        <path d="M34 22 26 4l20 11zM74 13l12-11 2 19zM99 38l17-8-9 20z" fill="${c2}"/>
        <ellipse cx="68" cy="54" rx="29" ry="24" fill="#f4ecd9"/><circle cx="76" cy="54" r="16" fill="${c3}"/><ellipse cx="78" cy="54" rx="5.5" ry="13" fill="${ink}"/><circle cx="71" cy="46" r="4" fill="#fff"/>
        <path d="M38 48c6-16 20-24 34-22 14 1 24 10 26 24-10-9-22-13-33-12-11 0-19 3-27 10z" fill="${c1}"/>`;
    }
  };
  const art = (parts[body] || parts.humanoid)();
  const halo = spec.extra === 'halo' ? `<ellipse cx="62" cy="9" rx="17" ry="4.5" fill="none" stroke="${c3}" stroke-width="3"/>` : '';
  return `<svg class="sprite" xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 128 130" role="img" aria-label="${title.replace(/[<>"&]/g, '')}">${halo}${art}</svg>`;
}

/* ════════════════════════ 11. Interface toolkit ════════════════════════ */

const $ = id => document.getElementById(id);

export const UI = {
  stack: [],
  busy() { return this.stack.length > 0; },

  /** Push a panel. render() is called again by refresh(), so panels stay a pure picture of the state. */
  open({ render, cls = '', closable = true, onClose, label = '' }) {
    const root = el('div.modal', { class: cls, role: 'dialog', 'aria-modal': 'true', 'aria-label': label });
    const entry = { root, render, closable, onClose, back: document.activeElement };
    this.stack.push(entry);
    $('modals').append(root);
    this.paint(entry);
    this.focusFirst(root);
    return entry;
  },
  paint(entry) {
    const keep = document.activeElement?.dataset?.k;
    const scrolls = [...entry.root.querySelectorAll('[data-scroll]')].map(n => [n.dataset.scroll, n.scrollTop]);
    entry.root.replaceChildren(...[entry.render(entry)].flat(Infinity).filter(Boolean));
    for (const [k, y] of scrolls) { const n = entry.root.querySelector(`[data-scroll="${k}"]`); if (n) n.scrollTop = y; }
    if (keep) [...entry.root.querySelectorAll('[data-k]')].find(n => n.dataset.k === keep)?.focus({ preventScroll: true });
  },
  refresh() { const top = this.stack[this.stack.length - 1]; if (top) this.paint(top); Hud.draw(); },
  focusFirst(root) { (root.querySelector('[data-first]') || root.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true }); },
  close(entry = this.stack[this.stack.length - 1], value) {
    const i = this.stack.indexOf(entry);
    if (i < 0) return;
    this.stack.splice(i, 1);
    entry.root.remove();
    if (entry.back?.isConnected) entry.back.focus({ preventScroll: true });
    entry.onClose?.(value);
    Hud.draw();
  },
  closeAll() { while (this.stack.length) this.close(); },

  toast(text, kind = '') {
    const box = $('toasts');
    if (!box) return;
    while (box.children.length >= 4) box.firstChild.remove();
    const t = el('div.toast', { class: kind }, text);
    box.append(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, 3200);
  },

  btn(label, onclick, props = {}) {
    const { sound = 'click', ...rest } = props;
    return el('button.btn', { type: 'button', 'data-k': typeof label === 'string' ? label : undefined, ...rest, onclick: e => { Sound.play(sound); onclick(e); } }, label);
  },

  confirm(title, text, { yes = 'Yes', no = 'Cancel', danger = false } = {}) {
    return new Promise(resolve => {
      const entry = this.open({
        cls: 'small', label: title, onClose: v => resolve(v === true),
        render: () => el('div.card', null, el('h2', null, title), el('p', null, text),
          el('div.row.end', null, this.btn(no, () => this.close(entry, false), { 'data-first': true, sound: 'back' }), this.btn(yes, () => this.close(entry, true), { class: danger ? 'danger' : 'primary' })))
      });
    });
  },

  /**
   * Conversation box. Resolves with the picked choice's value (or null).
   * { speaker, sprite, lines:[…], choices?:[{label, value}] }
   */
  dialogue({ speaker = '', sprite = null, lines = [], choices = null }) {
    return new Promise(resolve => {
      let i = 0;
      const entry = this.open({
        cls: 'talk', closable: false, label: speaker || 'Conversation', onClose: v => resolve(v ?? null),
        render: () => {
          const last = i >= lines.length - 1;
          const next = () => { if (last) this.close(entry); else { i++; this.paint(entry); this.focusFirst(entry.root); } };
          return el('div.talkbox', null,
            sprite && el('div.portrait', { html: spriteSVG(sprite, speaker) }),
            el('div.talktext', null, speaker && el('h2', null, speaker), el('p', { 'aria-live': 'polite' }, lines[i] || ''),
              el('div.row.end', null, last && choices
                ? choices.map((c, n) => this.btn(c.label, () => this.close(entry, c.value), { 'data-first': n === 0, class: n === 0 ? 'primary' : '' }))
                : this.btn(last ? 'Close' : 'Next', next, { 'data-first': true, class: 'primary', 'data-k': 'next' }))));
        }
      });
    });
  },

  bar: (kind, now, max, label) => el('div.bar', { class: kind, role: 'meter', 'aria-valuenow': Math.round(now), 'aria-valuemax': max, 'aria-label': label || kind },
    el('i', { style: `width:${clamp(now / Math.max(1, max), 0, 1) * 100}%` })),
  face: (spec, name = '') => el('span.face', { html: spriteSVG(spec, name) }),
  elem: e => el('span.elem', { title: ELEMENTS[e].name, html: icon(e, ELEMENTS[e].color) }),
  money: n => el('span.money', { html: icon('gold') }, fmt(n))
};

/* ════════════════════════ 12. HUD while exploring ════════════════════════ */

export const Hud = {
  draw() {
    const hud = $('hud'), s = Game.state;
    if (!hud) return;
    hud.hidden = !s || Game.mode !== 'world';
    if (hud.hidden) return;
    const q = s.tracked && s.quests[s.tracked]?.status !== 'done' ? Data.QUESTS[s.tracked] : null;
    const qs = q && s.quests[s.tracked];
    hud.replaceChildren(
      el('button.hud-party', { type: 'button', 'aria-label': 'Open party menu', onclick: () => Menu.open('party') }, s.party.map(h => {
        const st = heroStats(s, h), c = Data.CLASSES[h.classId];
        return el('span.hud-hero', { class: h.hp <= 0 ? 'down' : '' }, UI.face(c.sprite, h.name),
          el('span.hud-bars', null, el('b', null, h.name, h.points ? el('em', { title: 'Skill points to spend' }, `+${h.points}`) : null), UI.bar('hp', h.hp, st.hp), UI.bar('mp', h.mp, st.mp)));
      })),
      el('div.hud-right', null,
        el('div.hud-place', null, el('b', null, Game.world?.placeName?.(s) || ''), UI.money(s.gold)),
        q && el('button.hud-quest', { type: 'button', onclick: () => Menu.open('quests') }, el('b', null, q.name),
          qs.status === 'ready' ? el('span', null, `Return to ${Data.NPCS[q.turnIn]?.name || 'the quest giver'}`)
            : q.stages[qs.stage].objectives.map((o, i) => el('span', null, `${o.label}${(o.count || 1) > 1 ? ` ${Quests.value(s, s.tracked, i)}/${o.count}` : ''}`))),
        el('div.hud-menu', null, [['Menu', 'party'], ['Items', 'items'], ['Map', 'map']].map(([t, tab]) => UI.btn(t, () => Menu.open(tab), { class: 'mini' })))));
  }
};

/* ════════════════════════ 13. Main menu ════════════════════════ */

function gearLines(g) {
  const { stats, mods, element } = gearStats(g), d = Data.ITEMS[g.id];
  return [
    ...Object.entries(stats).filter(([, v]) => v).map(([k, v]) => `${STATS[k]} +${k === 'crit' ? pct(v) : v}`),
    ...Object.entries(mods).map(([k, v]) => modLabel(k, v)),
    element && d.type === 'weapon' ? `Strikes as ${ELEMENTS[element].name}` : null,
    element && d.type === 'armor' ? `${ELEMENTS[element].name} resistance +25%` : null
  ].filter(Boolean);
}
function gearCard(g, { right = null, note = null, lines = true } = {}) {
  const d = Data.ITEMS[g.id], r = RARITY[g.rarity];
  return [
    el('span.slot-ico', { style: `--rare:${r.color}`, html: icon(d.icon) }),
    el('span.gear-main', null,
      el('b', { style: `color:${r.color}` }, gearName(g)),
      el('small', null, `${r.name}, tier ${d.tier || 1}${note ? `, ${note}` : ''}`),
      lines && el('small.lines', null, gearLines(g).join(' · '))),
    right && el('span.gear-right', null, right)
  ];
}
function statDelta(state, hero, slot, gearUid) {
  const a = heroStats(state, hero), b = heroStats(state, hero, { ...hero.equip, [slot]: gearUid });
  return Object.keys(STATS).map(k => [k, k === 'crit' ? Math.round((b[k] - a[k]) * 100) : b[k] - a[k]]).filter(([, v]) => v)
    .map(([k, v]) => el('span.delta', { class: v > 0 ? 'up' : 'dn' }, `${STATS[k]} ${v > 0 ? '+' : ''}${v}${k === 'crit' ? '%' : ''}`));
}
export function abilityMeta(a) {
  const target = { enemy: 'one foe', enemies: 'all foes', random: 'random foes', ally: 'one ally', allies: 'whole party', self: 'self' }[a.target];
  return [a.cost ? `${a.cost} focus` : null, target, a.hits > 1 ? `${a.hits} hits` : null, a.cooldown ? `${a.cooldown}-turn wait` : null,
    a.delay && a.delay !== 1 ? (a.delay < 1 ? 'quick' : 'slow') : null].filter(Boolean).join(' · ');
}

export const Menu = {
  tab: 'party', hero: 0, slot: 'weapon', filter: 'consumable', entry: null,
  TABS: { party: 'Party', gear: 'Gear', skills: 'Skills', items: 'Items', quests: 'Quests', bestiary: 'Bestiary', map: 'Map', system: 'System' },

  open(tab = this.tab) {
    if (!Game.state || Game.mode !== 'world' || UI.busy()) return;
    this.tab = tab;
    this.entry = UI.open({ cls: 'full', label: 'Menu', render: () => this.render(), onClose: () => { this.entry = null; } });
  },
  go(tab) { this.tab = tab; UI.refresh(); },
  render() {
    const s = Game.state;
    return el('div.sheet', null,
      el('header.tabs', { role: 'tablist' },
        Object.entries(this.TABS).map(([id, name]) => el('button.tab', { type: 'button', role: 'tab', 'aria-selected': String(id === this.tab), 'data-k': `tab-${id}`, 'data-first': id === this.tab, onclick: () => { Sound.play('click'); this.go(id); } }, name)),
        el('span.grow'), UI.money(s.gold), UI.btn('Close', () => UI.close(), { sound: 'back' })),
      el('div.sheet-body', { 'data-scroll': `body-${this.tab}` }, this[this.tab](s)));
  },
  heroPicker(s) {
    return el('div.heropick', null, s.party.map((h, i) => el('button.pick', { type: 'button', 'data-k': `hero-${i}`, 'aria-pressed': String(i === this.hero), onclick: () => { Sound.play('click'); this.hero = i; UI.refresh(); } },
      UI.face(Data.CLASSES[h.classId].sprite, h.name), el('span', null, h.name, el('small', null, `Level ${h.level}${h.points ? ` · ${h.points} to spend` : ''}`)))));
  },

  party(s) {
    return el('div.partygrid', null, s.party.map((h, i) => {
      const st = heroStats(s, h), c = Data.CLASSES[h.classId], next = TUNING.xpToNext(h.level);
      return el('article.card.hero', { class: h.hp <= 0 ? 'down' : '' },
        el('div.hero-top', null, UI.face(c.sprite, h.name), el('div', null, el('h2', null, h.name), el('p.dim', null, `${c.name}, level ${h.level}`), el('p.dim', null, c.role))),
        el('label.meter', null, el('span', null, 'Health'), el('span', null, `${h.hp} / ${st.hp}`)), UI.bar('hp', h.hp, st.hp),
        el('label.meter', null, el('span', null, 'Focus'), el('span', null, `${h.mp} / ${st.mp}`)), UI.bar('mp', h.mp, st.mp),
        el('label.meter', null, el('span', null, 'Experience'), el('span', null, h.level >= TUNING.levelCap ? 'Highest level' : `${fmt(h.xp)} / ${fmt(next)}`)), UI.bar('xp', h.level >= TUNING.levelCap ? 1 : h.xp, h.level >= TUNING.levelCap ? 1 : next),
        el('dl.stats', null, ['atk', 'mag', 'def', 'res', 'spd', 'crit'].map(k => el('div', null, el('dt', null, STATS[k]), el('dd', null, k === 'crit' ? pct(st.crit) : st[k])))),
        el('div.row', null, UI.btn('Gear', () => { this.hero = i; this.go('gear'); }, { 'data-k': `g${i}` }), UI.btn(h.points ? `Skills (${h.points})` : 'Skills', () => { this.hero = i; this.go('skills'); }, { 'data-k': `s${i}`, class: h.points ? 'primary' : '' })));
    }));
  },

  gear(s) {
    const h = s.party[this.hero], c = Data.CLASSES[h.classId], slots = { weapon: 'Weapon', armor: 'Armour', accessory: 'Accessory' };
    const owned = s.gear.filter(g => Data.ITEMS[g.id].type === this.slot && Inv.canEquip(h, g)).sort((a, b) =>
      Inv.score(s, h, { ...h.equip, [this.slot]: b.uid }) - Inv.score(s, h, { ...h.equip, [this.slot]: a.uid }));
    return [this.heroPicker(s), el('div.split', null,
      el('div.stackcol', null,
        Object.entries(slots).map(([slot, name]) => {
          const g = s.gear.find(x => x.uid === h.equip[slot]);
          return el('button.gear', { type: 'button', 'data-k': `slot-${slot}`, 'aria-pressed': String(slot === this.slot), onclick: () => { Sound.play('click'); this.slot = slot; UI.refresh(); } },
            g ? gearCard(g, { note: name.toLowerCase() }) : [el('span.slot-ico', { html: icon('shield') }), el('span.gear-main', null, el('b', null, `No ${name.toLowerCase()}`))]);
        }),
        el('div.row', null,
          UI.btn('Equip best', () => { const n = Inv.equipBest(s, h); UI.toast(n ? `${h.name} changed ${n} piece${n > 1 ? 's' : ''}.` : `${h.name} is already wearing the best.`); UI.refresh(); }, { class: 'primary' }),
          UI.btn('Take off', () => { Inv.unequip(s, h, this.slot); UI.refresh(); }, { disabled: !h.equip[this.slot] }))),
      el('div.stackcol', null, el('h2', null, `${{ weapon: 'Weapons', armor: 'Armour', accessory: 'Accessories' }[this.slot]} ${h.name} can use`),
        owned.length ? owned.map(g => {
          const who = Inv.owner(s, g.uid), mine = who === h;
          return el('button.gear', { type: 'button', 'data-k': g.uid, disabled: mine, onclick: () => { Sound.play('guard'); Inv.equip(s, h, g.uid); UI.refresh(); } },
            gearCard(g, { note: mine ? 'equipped' : who ? `worn by ${who.name}` : null, right: mine ? null : statDelta(s, h, this.slot, g.uid) }));
        }) : el('p.empty', null, `Nothing yet. The ${c.name} can find or craft some.`)))];
  },

  skills(s) {
    const h = s.party[this.hero], c = Data.CLASSES[h.classId], spent = Object.values(h.passives).reduce((a, b) => a + b, 0);
    const cost = TUNING.respecGoldPerLevel * h.level;
    return [this.heroPicker(s), el('div.split.wide', null,
      el('div.stackcol', null, el('h2', null, 'Abilities'), c.abilities.map(id => {
        const a = Data.ABILITIES[id], locked = (a.learn || 1) > h.level;
        return el('div.ability', { class: locked ? 'locked' : '' }, el('span.slot-ico', { html: icon(a.icon || a.element || 'essence', ELEMENTS[a.element]?.color) }),
          el('div', null, el('b', null, a.name), el('small', null, locked ? `Learned at level ${a.learn}` : abilityMeta(a)), el('p', null, a.desc)));
      })),
      el('div.stackcol', null,
        el('div.row.between', null, el('h2', null, `Training: ${h.points} point${h.points === 1 ? '' : 's'} to spend`),
          UI.btn(`Unlearn all (${cost} gold)`, async () => { if (await UI.confirm('Unlearn all training?', `${h.name} gets all ${spent} points back for ${cost} gold.`, { yes: 'Unlearn' })) { respec(s, h); UI.refresh(); } }, { disabled: !spent || s.gold < cost, 'data-k': 'respec' })),
        el('div.tree', null, c.tree.map(n => {
          const rank = h.passives[n.id] || 0, why = canLearn(h, n);
          return el('button.node', { type: 'button', 'data-k': n.id, style: `grid-column:${n.col + 1};grid-row:${n.row + 1}`, class: [rank ? 'on' : '', rank >= n.max ? 'maxed' : '', n.requires ? 'linked' : ''].join(' '), 'aria-disabled': String(!!why),
            onclick: () => { if (learnPassive(s, h, n)) Sound.play('level'); else { Sound.play('error'); UI.toast(why); } UI.refresh(); } },
            el('b', null, n.name), el('small', null, n.desc), el('span.pips', { 'aria-label': `${rank} of ${n.max}` }, Array.from({ length: n.max }, (_, i) => el('i', { class: i < rank ? 'on' : '' }))),
            why && !rank && n.requires && !h.passives[n.requires] ? el('small.why', null, why) : null);
        }))))];
  },

  items(s) {
    const kinds = { consumable: 'Supplies', material: 'Materials', key: 'Keepsakes' };
    const list = Object.entries(s.items).filter(([id]) => Data.ITEMS[id].type === this.filter).sort((a, b) => Data.ITEMS[a[0]].name.localeCompare(Data.ITEMS[b[0]].name));
    return [el('div.row', null, Object.entries(kinds).map(([k, n]) => el('button.chip', { type: 'button', 'data-k': `f-${k}`, 'aria-pressed': String(k === this.filter), onclick: () => { Sound.play('click'); this.filter = k; UI.refresh(); } }, n))),
      list.length ? el('div.itemgrid', null, list.map(([id, n]) => {
        const d = Data.ITEMS[id], usable = d.use && d.where !== 'battle';
        return el('div.item', null, el('span.slot-ico', { html: icon(d.icon, ELEMENTS[d.infuse]?.color) }),
          el('div.gear-main', null, el('b', null, d.name, el('em', null, ` ×${n}`)), el('small.lines', null, d.desc)),
          usable && UI.btn('Use', () => this.useItem(s, id), { class: 'mini', 'data-k': `use-${id}` }));
      })) : el('p.empty', null, { consumable: 'No supplies. Shops sell them, and chests often hold some.', material: 'No materials. Foes drop them, and smiths turn them into gear.', key: 'No keepsakes yet.' }[this.filter])];
  },
  useItem(s, id) {
    const d = Data.ITEMS[id];
    const apply = h => { const msg = Inv.useField(s, id, h); Sound.play(msg ? 'heal' : 'error'); UI.toast(msg || 'That would do nothing right now.'); return !!msg; };
    if (d.use.target === 'allies') { apply(null); UI.refresh(); return; }
    const entry = UI.open({
      cls: 'small', label: `Use ${d.name}`, onClose: () => UI.refresh(),
      render: () => el('div.card', null, el('h2', null, `Use ${d.name} on`), el('p.dim', null, `${d.desc} You have ${Inv.count(s, id)}.`),
        s.party.map((h, i) => { const st = heroStats(s, h);
          return el('button.gear', { type: 'button', 'data-k': `u${i}`, 'data-first': i === 0, onclick: () => { apply(h); if (Inv.count(s, id)) UI.refresh(); else UI.close(entry); } },
            UI.face(Data.CLASSES[h.classId].sprite, h.name), el('span.gear-main', null, el('b', null, h.name), el('small', null, `${h.hp}/${st.hp} health · ${h.mp}/${st.mp} focus`), UI.bar('hp', h.hp, st.hp))); }),
        el('div.row.end', null, UI.btn('Done', () => UI.close(entry), { sound: 'back' })))
    });
  },

  quests(s) {
    const ids = Object.keys(s.quests), group = f => ids.filter(f);
    const card = id => {
      const q = Data.QUESTS[id], st = s.quests[id], done = st.status === 'done';
      return el('article.card.quest', { class: [q.main ? 'main' : '', done ? 'done' : ''].join(' ') },
        el('div.row.between', null, el('h3', null, q.name), !done && UI.btn(s.tracked === id ? 'Tracked' : 'Track', () => { s.tracked = id; UI.refresh(); }, { class: 'mini', disabled: s.tracked === id, 'data-k': `t-${id}` })),
        el('p.dim', null, `${q.main ? 'Main story' : 'Side quest'}${Data.REGIONS[q.region] ? `, ${Data.REGIONS[q.region].name}` : ''}`),
        el('p', null, done ? q.desc : q.stages[st.stage].text || q.desc),
        !done && el('ul.objectives', null, q.stages[st.stage].objectives.map((o, i) => {
          const v = Quests.value(s, id, i), max = o.count || 1;
          return el('li', { class: v >= max ? 'ok' : '' }, `${o.label}${max > 1 ? `: ${v} of ${max}` : ''}`);
        })),
        st.status === 'ready' && el('p.callout', null, `Return to ${Data.NPCS[q.turnIn]?.name || 'the quest giver'}.`),
        !done && q.rewards && el('p.dim', null, `Reward: ${[q.rewards.xp && `${fmt(q.rewards.xp)} experience`, q.rewards.gold && `${fmt(q.rewards.gold)} gold`, ...(q.rewards.items || []).map(i => `${Data.ITEMS[i.id].name}${i.n > 1 ? ` ×${i.n}` : ''}`)].filter(Boolean).join(', ')}`));
    };
    const open = group(id => s.quests[id].status !== 'done').sort((a, b) => !!Data.QUESTS[b].main - !!Data.QUESTS[a].main), done = group(id => s.quests[id].status === 'done');
    return [open.length ? el('div.questgrid', null, open.map(card)) : el('p.empty', null, 'No open quests. People marked with ! have work for you.'),
      done.length ? [el('h2', null, `Finished (${done.length})`), el('div.questgrid', null, done.map(card))] : null];
  },

  bestiary(s) {
    const all = Object.entries(Data.ENEMIES), met = all.filter(([id]) => s.bestiary[id]?.seen);
    return [el('p.dim', null, `${met.length} of ${all.length} creatures met. Hit a foe with an element to record how it reacts.`),
      met.length ? el('div.beastgrid', null, met.map(([id, e]) => {
        const b = s.bestiary[id], known = list => (list || []).filter(x => b.known.includes(x));
        const row = (name, list) => list.length ? el('p.elems', null, el('span.dim', null, name), list.map(UI.elem)) : null;
        const left = (e.weak || []).length - known(e.weak).length;
        return el('article.card.beast', null, UI.face(e.sprite, e.name), el('div', null, el('h3', null, e.name), el('p.dim', null, `Defeated ${b.kills}`), el('p', null, e.desc || ''),
          row('Weak to', known(e.weak)), left > 0 ? el('p.dim', null, `${left} weakness${left > 1 ? 'es' : ''} still unknown`) : null,
          row('Resists', known(e.resist)), row('Immune to', known(e.immune)), row('Absorbs', known(e.absorb))));
      })) : el('p.empty', null, 'Nothing recorded yet. Your first battle will start the list.')];
  },

  map(s) { return Game.world?.mapView?.(s, () => UI.close()) || el('p.empty', null, 'No map here.'); },

  system(s) {
    const slider = (key, name) => el('label.field', null, el('span', null, name), el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: Game.prefs[key], 'data-k': `p-${key}`,
      oninput: e => { Game.prefs[key] = +e.target.value; Save.setPrefs(Game.prefs); Sound.setVolumes(Game.prefs); }, onchange: () => Sound.play('coin') }));
    return el('div.split', null,
      el('div.stackcol', null, el('h2', null, 'Save'),
        Array.from({ length: Save.SLOTS }, (_, i) => {
          const p = Save.peek(i);
          return el('button.gear', { type: 'button', 'data-k': `save-${i}`, onclick: async () => {
            if (p && i !== s.slot && !await UI.confirm(`Replace slot ${i + 1}?`, 'The game already saved there will be gone.', { yes: 'Replace', danger: true })) return;
            const ok = Save.write(s, i);
            Sound.play(ok ? 'shrine' : 'error');
            UI.toast(ok ? `Saved to slot ${i + 1}.` : 'This browser would not save. Back up this game instead.');
            UI.refresh();
          } }, el('span.gear-main', null, el('b', null, `Slot ${i + 1}${i === s.slot ? ' (this game)' : ''}`), el('small', null, p ? slotText(p) : 'Empty')));
        }),
        el('div.row', null, UI.btn('Back up this game', () => Game.backUp()), UI.btn('Load a backup', () => Game.importSave(s.slot))),
        el('p.dim', null, 'The game also saves itself after battles, at shrines and between floors. Saves live in this browser only, so back up now and then, or to move to another device.')),
      el('div.stackcol', null, el('h2', null, 'Settings'), slider('sfx', 'Sound effects'), slider('music', 'Music'),
        el('label.field', null, el('span', null, 'Screen shake'), el('input', { type: 'checkbox', checked: Game.prefs.shake, 'data-k': 'shake', onchange: e => { Game.prefs.shake = e.target.checked; Save.setPrefs(Game.prefs); } })),
        el('label.field', null, el('span', null, 'Difficulty'), el('select', { 'data-k': 'diff', onchange: e => { s.difficulty = e.target.value; UI.refresh(); } }, Object.entries(TUNING.difficulty).map(([k, d]) => el('option', { value: k, selected: k === s.difficulty }, d.name)))),
        el('p.dim', null, TUNING.difficulty[s.difficulty].desc),
        el('h2', null, 'Journey'), el('dl.stats', null, [['Time played', clock(s.playtime)], ['Battles won', s.stats.wins], ['Foes broken', s.stats.breaks], ['Chests opened', s.stats.chests]].map(([a, b]) => el('div', null, el('dt', null, a), el('dd', null, b)))),
        UI.btn('Save and quit to title', () => { if (Save.write(s)) Game.toTitle(); else UI.toast('This browser would not save, so the game stays open. Back it up first.'); })));
  }
};

export function clock(sec) { const m = Math.floor(sec / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; }
function slotText(p) {
  return [`Level ${p.summary.level}`, p.summary.place, clock(p.summary.playtime), new Date(p.savedAt).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })].filter(Boolean).join(' · ');
}

/* ════════════════════════ 14. Town screens ════════════════════════ */

export const Town = {
  /** Finished gear in a shop is rolled once and changes after each dungeon is cleared. */
  shopGear(s, id) {
    const def = Data.SHOPS[id], stamp = Object.values(s.dungeons).filter(d => d.cleared).length;
    if (!def.gear) return [];
    if (s.shops[id]?.stamp !== stamp) s.shops[id] = { stamp, gear: Array.from({ length: def.gear.count }, () => rollGear({ tier: def.gear.tier, luck: def.gear.luck || 0 })).filter(Boolean) };
    return s.shops[id].gear;
  },
  shop(id) {
    const def = Data.SHOPS[id], s = Game.state;
    let mode = 'buy';
    return new Promise(done => UI.open({
      cls: 'full', label: def.name, onClose: done,
      render: () => {
        const buyRow = (key, pic, name, sub, cost, buy) => el('div.item', null, pic, el('div.gear-main', null, name, sub),
          UI.btn([UI.money(cost)], () => { if (s.gold < cost) { Sound.play('error'); UI.toast('Not enough gold.'); return; } s.gold -= cost; buy(); UI.refresh(); }, { 'data-k': key, class: 'mini', disabled: s.gold < cost, sound: 'coin', 'aria-label': `Buy for ${cost} gold` }));
        const body = mode === 'buy' ? [
          def.stock?.length ? el('div.itemgrid', null, def.stock.map(i => { const d = Data.ITEMS[i];
            return buyRow(`b-${i}`, el('span.slot-ico', { html: icon(d.icon, ELEMENTS[d.infuse]?.color) }), el('b', null, d.name, el('em', null, ` you have ${Inv.count(s, i)}`)), el('small.lines', null, d.desc), d.price, () => Inv.add(s, i)); })) : null,
          this.shopGear(s, id).length ? [el('h2', null, 'Gear on the rack'), el('div.itemgrid', null, this.shopGear(s, id).map(g => {
            const wear = s.party.filter(h => Inv.canEquip(h, g)), better = wear.filter(h => Inv.score(s, h, { ...h.equip, [Data.ITEMS[g.id].type]: g.uid }) !== undefined && upgradeFor(s, h, g));
            const [pic, main] = gearCard(g, { note: wear.length === s.party.length ? 'anyone' : wear.map(h => h.name).join(', ') });
            return buyRow(g.uid, pic, main, better.length ? el('small.up', null, `Better for ${better.map(h => h.name).join(', ')}`) : null, Inv.price(g), () => { s.shops[id].gear = s.shops[id].gear.filter(x => x !== g); s.gear.push(g); });
          }))] : null
        ] : [
          el('div.row', null, UI.btn('Sell all unworn Common gear', async () => {
            const junk = s.gear.filter(g => !g.rarity && !g.plus && !Inv.owner(s, g.uid) && !Data.ITEMS[g.id].unique);
            if (!junk.length) { UI.toast('No spare Common gear.'); return; }
            const worth = junk.reduce((t, g) => t + Math.max(1, Math.round(Inv.price(g) * TUNING.sellRate)), 0);
            if (await UI.confirm('Sell spare Common gear?', `${junk.length} piece${junk.length > 1 ? 's' : ''} for ${worth} gold.`, { yes: 'Sell' })) { junk.forEach(g => Inv.sellGear(s, g.uid)); Sound.play('coin'); UI.refresh(); }
          })),
          el('div.itemgrid', null,
            s.gear.filter(g => !Inv.owner(s, g.uid) && !Data.ITEMS[g.id].unique).map(g => el('div.item', null, gearCard(g), UI.btn([UI.money(Math.max(1, Inv.price(g) * TUNING.sellRate))], () => { Inv.sellGear(s, g.uid); UI.refresh(); }, { 'data-k': g.uid, class: 'mini', sound: 'coin', 'aria-label': 'Sell' }))),
            Object.entries(s.items).filter(([i]) => Data.ITEMS[i].type !== 'key' && Data.ITEMS[i].price).map(([i, n]) => { const d = Data.ITEMS[i], each = Math.max(1, Math.round(d.price * TUNING.sellRate));
              return el('div.item', null, el('span.slot-ico', { html: icon(d.icon) }), el('div.gear-main', null, el('b', null, d.name, el('em', null, ` ×${n}`)), el('small', null, d.desc)), UI.btn([UI.money(each)], () => { if (Inv.remove(s, i)) s.gold += each; UI.refresh(); }, { 'data-k': `s-${i}`, class: 'mini', sound: 'coin', 'aria-label': `Sell one ${d.name}` })); }))
        ];
        return el('div.sheet', null, el('header.tabs', null, el('h1', null, def.name), ['buy', 'sell'].map(m => el('button.tab', { type: 'button', 'aria-selected': String(m === mode), 'data-k': `m-${m}`, onclick: () => { Sound.play('click'); mode = m; UI.refresh(); } }, m === 'buy' ? 'Buy' : 'Sell')), el('span.grow'), UI.money(s.gold), UI.btn('Leave', () => UI.close(), { sound: 'back' })),
          el('div.sheet-body', { 'data-scroll': mode }, body));
      }
    }));
  },
  /** opts: { name, tier } limits which recipes this smith knows. */
  smith({ name = 'Smith', tier = 1 } = {}) {
    const s = Game.state;
    let mode = 'upgrade', pick = null;
    return new Promise(done => UI.open({
      cls: 'full', label: name, onClose: done,
      render: () => {
        const cost = c => el('span.cost', null, UI.money(c.gold), Object.entries(c.mats).map(([id, n]) => el('span', { class: Inv.count(s, id) >= n ? '' : 'short' }, `${Data.ITEMS[id]?.name || id} ${Inv.count(s, id)}/${n}`)));
        const gear = [...s.gear].sort((a, b) => !!Inv.owner(s, b.uid) - !!Inv.owner(s, a.uid) || b.rarity - a.rarity);
        const views = {
          upgrade: () => el('div.itemgrid', null, gear.map(g => { const c = Smith.upgradeCost(g), who = Inv.owner(s, g.uid);
            return el('div.item', null, gearCard(g, { note: who ? `worn by ${who.name}` : null }), c ? el('div.pay', null, cost(c), UI.btn(`Forge to +${g.plus + 1}`, () => { if (Smith.upgrade(s, g)) UI.toast(`${gearName(g)} is ready.`); s.party.forEach(h => clampVitals(s, h)); UI.refresh(); }, { 'data-k': g.uid, class: 'mini', disabled: !Smith.canPay(s, c), sound: 'forge' })) : el('small.dim', null, 'Fully forged')); })),
          craft: () => { const list = Data.RECIPES.filter(r => r.tier <= tier && (!r.needs || s.flags[r.needs]));
            return list.length ? el('div.itemgrid', null, list.map(r => { const d = Data.ITEMS[r.out], isGear = !!d.stats || ['weapon', 'armor', 'accessory'].includes(d.type);
              return el('div.item', null, isGear ? gearCard({ uid: '', id: r.out, rarity: r.rarity || 0, plus: 0, affixes: [], element: null }, { note: r.rarity ? 'or better' : null }) : [el('span.slot-ico', { html: icon(d.icon) }), el('div.gear-main', null, el('b', null, d.name, r.n > 1 ? ` ×${r.n}` : ''), el('small.lines', null, d.desc))],
                el('div.pay', null, cost(r), UI.btn('Craft', () => { const out = Smith.craft(s, r); if (out) UI.toast(out.gear ? `Made: ${RARITY[out.gear.rarity].name} ${gearName(out.gear)}.` : `Made ${d.name}.`); UI.refresh(); }, { 'data-k': r.id, class: 'mini', disabled: !Smith.canPay(s, r), sound: 'forge' }))); })) : el('p.empty', null, 'This smith knows no recipes yet.'); },
          infuse: () => { const ess = Object.keys(s.items).filter(i => Data.ITEMS[i].infuse);
            if (!ess.length) return el('p.empty', null, 'Bring an elemental essence. Foes touched by an element sometimes leave one.');
            if (!ess.includes(pick)) pick = ess[0];
            return [el('p.dim', null, `Bind an essence for ${Data.SMITH.infuseGold} gold. A weapon strikes with that element; armour resists it by 25%.`),
              el('div.row', null, ess.map(i => el('button.chip', { type: 'button', 'data-k': `e-${i}`, 'aria-pressed': String(i === pick), onclick: () => { pick = i; UI.refresh(); } }, UI.elem(Data.ITEMS[i].infuse), `${Data.ITEMS[i].name} ×${s.items[i]}`))),
              el('div.itemgrid', null, gear.filter(g => Data.ITEMS[g.id].type !== 'accessory').map(g => { const same = gearStats(g).element === Data.ITEMS[pick].infuse;
                return el('div.item', null, gearCard(g, { note: Inv.owner(s, g.uid)?.name }), UI.btn(same ? 'Bound' : 'Bind', () => { if (Smith.infuse(s, g, pick)) UI.toast(`${gearName(g)} now carries ${ELEMENTS[g.element].name}.`); UI.refresh(); }, { 'data-k': g.uid, class: 'mini', disabled: same || s.gold < Data.SMITH.infuseGold, sound: 'forge' })); }))]; }
        };
        return el('div.sheet', null, el('header.tabs', null, el('h1', null, name), Object.entries({ upgrade: 'Upgrade', craft: 'Craft', infuse: 'Infuse' }).map(([m, t]) => el('button.tab', { type: 'button', 'aria-selected': String(m === mode), 'data-k': `m-${m}`, onclick: () => { Sound.play('click'); mode = m; UI.refresh(); } }, t)), el('span.grow'), UI.money(s.gold), UI.btn('Leave', () => UI.close(), { sound: 'back' })),
          el('div.sheet-body', { 'data-scroll': mode }, views[mode]()));
      }
    }));
  },
  async inn({ name = 'The inn', price = 20, speaker = 'Innkeeper', sprite = null } = {}) {
    const s = Game.state;
    const stay = await UI.dialogue({ speaker, sprite, lines: [`A night at ${name} is ${price} gold. You will wake fully healed.`], choices: [{ label: 'Stay the night', value: 'yes' }, { label: 'Not now', value: null }] });
    if (!stay) return false;
    if (s.gold < price) { await UI.dialogue({ speaker, sprite, lines: ['You are a little short. Come back when your purse is heavier.'] }); return false; }
    s.gold -= price;
    healParty(s);
    Sound.play('shrine');
    Game.autosave();
    UI.toast('Everyone is rested. Game saved.');
    return true;
  }
};
/** Would this piece (owned or not) beat what the hero is wearing? */
export function upgradeFor(s, h, g) {
  const slot = Data.ITEMS[g.id].type, probe = s.gear.includes(g) ? s : { ...s, gear: [...s.gear, g] };
  return Inv.score(probe, h, { ...h.equip, [slot]: g.uid }) > Inv.score(s, h, h.equip) * 1.005;
}

/* ════════════════════════ 15. Title screen ════════════════════════ */

const Title = {
  setup: null,
  draw() {
    const box = $('title');
    box.hidden = false;
    box.replaceChildren(
      el('button.bigbell', { type: 'button', 'aria-label': 'Ring the bell', html: BELL_ART, onclick: e => { Sound.unlock(); Sound.play('toll'); const b = e.currentTarget; b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring'); } }),
      el('div.title-main', null, el('h1', null, Data.STORY.title || 'The Fifth Bell'), el('p.tagline', null, Data.STORY.tagline || ''),
        this.setup ? this.newGame() : this.slots()));
  },
  slots() {
    return el('div.slots', null, Array.from({ length: Save.SLOTS }, (_, i) => {
      const p = Save.peek(i);
      return el('div.slotrow', null,
        el('button.slot', { type: 'button', onclick: () => { Sound.unlock(); Sound.play('click'); if (p) Game.load(i); else { this.setup = { slot: i, names: {}, difficulty: 'normal' }; this.draw(); if (!isTouch()) $('title').querySelector('input')?.focus(); } } },
          el('b', null, p ? p.summary.names.join(', ') : 'New game'), el('small', null, p ? slotText(p) : `Slot ${i + 1}, empty`)),
        p && UI.btn('Erase', async () => { if (await UI.confirm(`Erase slot ${i + 1}?`, 'This saved game will be gone for good.', { yes: 'Erase', danger: true })) { Save.erase(i); this.draw(); } }, { class: 'mini', 'aria-label': `Erase slot ${i + 1}` }));
    }), el('div.row', null, UI.btn('Load a backup', () => Game.importSave())));
  },
  newGame() {
    const s = this.setup;
    return el('form.setup', { onsubmit: e => { e.preventDefault(); const cfg = this.setup; this.setup = null; Game.newGame(cfg); } },
      el('h2', null, 'Who climbs to the bells?'),
      el('div.namegrid', null, Object.entries(Data.CLASSES).map(([id, c]) => el('label.namecard', null, UI.face(c.sprite, c.name),
        el('span', null, el('b', null, c.name), el('small', null, c.desc), el('input', { type: 'text', maxlength: 14, value: s.names[id] || c.heroName, 'aria-label': `Name for the ${c.name}`, oninput: e => { s.names[id] = e.target.value.trim(); } }))))),
      el('div.row', { role: 'group', 'aria-label': 'Difficulty' }, Object.entries(TUNING.difficulty).map(([k, d]) => el('button.chip', { type: 'button', 'aria-pressed': String(k === s.difficulty), onclick: () => { s.difficulty = k; this.draw(); } }, d.name)), el('span.dim', null, TUNING.difficulty[s.difficulty].desc)),
      el('div.row', null, el('button.btn.primary', { type: 'submit' }, 'Begin'), UI.btn('Back', () => { this.setup = null; this.draw(); }, { sound: 'back' })));
  }
};
const BELL_ART = `<svg viewBox="0 0 600 720" aria-hidden="true"><defs>
  <linearGradient id="bz" x1="0" x2="1"><stop offset="0" stop-color="#5b3a22"/><stop offset=".3" stop-color="#d9974f"/><stop offset=".48" stop-color="#f3cf92"/><stop offset=".66" stop-color="#b87538"/><stop offset="1" stop-color="#3f2a1c"/></linearGradient>
  <linearGradient id="vd" x1="0" x2="1"><stop offset="0" stop-color="#2e5c54"/><stop offset=".45" stop-color="#8fd0b9"/><stop offset="1" stop-color="#1f403c"/></linearGradient></defs>
  <g class="swing"><path d="M262 62a38 38 0 0 1 76 0v34h-22V64a16 16 0 0 0-32 0v32h-22z" fill="url(#bz)"/>
  <circle class="clapper" cx="300" cy="622" r="38" fill="#4a3020"/>
  <path d="M232 100c24-16 112-16 136 0 52 34 66 118 72 220 5 90 28 158 84 212 10 10 8 38-6 44-96 26-340 26-436 0-14-6-16-34-6-44 56-54 79-122 84-212 6-102 20-186 72-220z" fill="url(#bz)"/>
  <path d="M187 178c60 18 166 18 226 0l6 24c-66 20-172 20-238 0zM163 300c74 20 200 20 274 0l1 14c-74 20-202 20-276 0zM152 392c84 22 212 22 296 0l3 12c-86 22-216 22-302 0z" fill="url(#vd)"/>
  <path d="M74 540c110 34 342 34 452 0 4 14 1 32-8 36-96 26-340 26-436 0-9-4-12-22-8-36z" fill="url(#vd)" opacity=".85"/>
  <path d="M362 402l-26 48 20 30-34 52 12 34" fill="none" stroke="#2a1a10" stroke-width="6" stroke-linejoin="round"/></g></svg>`;

/* ════════════════════════ 16. Game: ties it together ════════════════════════ */

export const Game = {
  state: null, mode: 'boot', world: null, combat: null, prefs: Save.prefs(),

  setMode(mode) {
    this.mode = mode;
    $('app').dataset.mode = mode;
    $('title').hidden = mode !== 'title';
    $('combat').hidden = mode !== 'combat';
    Hud.draw();
  },

  /** Loads the content modules, reports data mistakes, then shows the title. */
  async boot() {
    const parts = { 'src/combat.js': './combat.js', 'src/world.js': './world.js', 'src/data/entities.js': './data/entities.js', 'src/data/items.js': './data/items.js', 'src/data/regions.js': './data/regions.js', 'src/data/dungeons.js': './data/dungeons.js' };
    const got = {}, missing = [];
    await Promise.all(Object.entries(parts).map(async ([name, path]) => {
      try { got[name] = await import(path); } catch (e) { missing.push(name); console.error(`[boot] ${name}`, e); }
    }));
    if (missing.length) {
      $('boot').replaceChildren(el('div.boot-note', null, el('h1', null, 'The engine is ready'), el('p', null, 'These game files are missing or have an error:'), el('ul', null, missing.sort().map(m => el('li', null, m))), el('p', null, 'Add them to the folder and reload.')));
      return;
    }
    Data.register(got['src/data/entities.js'], got['src/data/items.js'], got['src/data/regions.js'], got['src/data/dungeons.js']);
    this.combat = got['src/combat.js'].Combat;
    this.world = got['src/world.js'].World;
    this.world.mount?.($('stage'), this);
    Sound.setVolumes(this.prefs);
    this.listen();
    $('boot').remove();
    this.toTitle();
  },

  listen() {
    // iPad and iPhone only allow sound once a tap has finished, so pointerdown alone is not enough.
    for (const t of ['pointerdown', 'pointerup', 'touchend', 'click']) addEventListener(t, () => Sound.unlock(), { capture: true, passive: true });
    if (matchMedia('(pointer: coarse)').matches) document.documentElement.classList.add('touch');
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') document.documentElement.classList.add('touch'); }, { capture: true });
    addEventListener('contextmenu', e => { if (isTouch() && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); });
    // Tablets drop background tabs without warning, so save and fall silent whenever the page is hidden.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (this.state && this.mode === 'world') Save.write(this.state); Sound.ctx?.suspend(); } else if (Sound.ctx) Sound.ctx.resume();
    });
    addEventListener('keydown', e => {
      Sound.unlock();
      const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !['checkbox', 'file'].includes(e.target.type);
      const top = UI.stack[UI.stack.length - 1];
      const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
      if (top) {
        if (e.key === 'Escape' && top.closable) { e.preventDefault(); Sound.play('back'); UI.close(top); }
        else if (dir && !typing) { e.preventDefault(); spatialNav(top.root, dir); }
        else if (e.key === 'Tab') this.trapTab(e, top.root);
        e.stopImmediatePropagation();
        return;
      }
      if (this.mode === 'title' && dir && !typing) { e.preventDefault(); spatialNav($('title'), dir); return; }
      if (this.mode !== 'world' || typing || e.ctrlKey || e.metaKey || e.altKey) return;
      const tab = { Escape: 'party', m: 'map', i: 'items', q: 'quests', k: 'skills', g: 'gear', b: 'bestiary' }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (tab) { e.preventDefault(); e.stopImmediatePropagation(); Menu.open(tab); }
    }, { capture: true });

    let last = Date.now();
    setInterval(() => {
      const now = Date.now(), dt = (now - last) / 1000;
      last = now;
      if (this.state && this.mode !== 'title' && !document.hidden) this.state.playtime += Math.min(dt, 5);
    }, 1000);
    // Closing the tab mid-walk keeps progress. Mid-battle it does not save, so the last autosave stands.
    addEventListener('pagehide', () => { if (this.state && this.mode === 'world') Save.write(this.state); });

    Bus.on('item', p => { if (p.n > 0) Quests.notify(this.state, 'item', p); });
    Bus.on('party', () => Hud.draw());
    Bus.on('quest', ({ id, what, levels }) => {
      const name = Data.QUESTS[id].name, text = { start: `New quest: ${name}`, stage: `${name}: next step`, ready: `${name}: ready to hand in`, done: `Quest complete: ${name}` }[what];
      if (text) { UI.toast(text, 'quest'); Sound.play('quest'); }
      (levels || []).filter(l => l.to > l.from).forEach(l => UI.toast(`${l.hero.name} reached level ${l.to}`, 'gold'));
      Hud.draw();
    });
  },
  trapTab(e, root) {
    const f = [...root.querySelectorAll('button:not(:disabled),input,select')].filter(n => n.offsetParent !== null);
    if (!f.length) return;
    const a = document.activeElement, edge = e.shiftKey ? f[0] : f[f.length - 1];
    if (a === edge || !root.contains(a)) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); }
  },

  toTitle() {
    this.world?.leave?.();
    this.state = null;
    UI.closeAll();
    Title.setup = null;
    this.setMode('title');
    Title.draw();
    Sound.music(THEMES.title);
  },
  async newGame(cfg) {
    this.state = createState(cfg);
    this.enterWorld();
    for (const page of Data.STORY.intro || []) await UI.dialogue(page);
    if (Data.START.quest) Quests.start(this.state, Data.START.quest);
    this.autosave();
  },
  load(slot) {
    try {
      const s = Save.read(slot);
      if (!s) throw new Error('That slot is empty.');
      this.state = s;
      this.enterWorld();
    } catch (e) { UI.toast(`Could not load: ${e.message}`); }
  },
  /** Backing up: a file where that works, and a copyable code that works everywhere. */
  backUp() {
    const s = this.state, code = Save.text(s);
    const entry = UI.open({ cls: 'small', label: 'Back up this game', render: () => el('div.card', null, el('h2', null, 'Back up this game'),
      el('p', null, 'Save a file, or copy the code and keep it in a note. Either one brings this game back on any device.'),
      el('div.row', null,
        UI.btn('Save a file', async () => { try { if (!await Save.exportFile(s)) UI.toast('Files are not available here. Copy the code instead.'); } catch (e) { if (e?.name !== 'AbortError') UI.toast('No file was saved. Copy the code instead.'); } }, { class: 'primary', 'data-first': true }),
        UI.btn('Copy the code', async () => { const box = entry.root.querySelector('textarea'); box.focus(); box.select(); box.setSelectionRange(0, code.length); try { await Promise.race([navigator.clipboard.writeText(code), new Promise((_, no) => setTimeout(no, 1500))]); UI.toast('Code copied.'); } catch { UI.toast('The code is selected below. Tap it and choose Copy.'); } })),
      el('textarea', { readonly: true, rows: 4, 'aria-label': 'Backup code' }, code),
      el('div.row.end', null, UI.btn('Done', () => UI.close(entry), { sound: 'back' }))) });
  },
  askBackup() {
    return new Promise(resolve => {
      const take = text => { try { const s = Save.parse(text); UI.close(entry, s); } catch (e) { Sound.play('error'); UI.toast(e.message); } };
      const entry = UI.open({ cls: 'small', label: 'Load a backup', onClose: s => resolve(s || null), render: () => el('div.card', null, el('h2', null, 'Load a backup'),
        el('label.field', null, el('span', null, 'From a file'), el('input', { type: 'file', accept: '.json,application/json,text/plain', onchange: async e => { const f = e.target.files[0]; if (f) take(await f.text()); } })),
        el('label.stackcol', null, 'Or paste the code', el('textarea', { rows: 4, id: 'backup-code', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' })),
        el('div.row.end', null, UI.btn('Cancel', () => UI.close(entry), { sound: 'back' }), UI.btn('Load the code', () => take(entry.root.querySelector('textarea').value), { class: 'primary' }))) });
    });
  },
  async importSave(slot = null) {
    try {
      const s = await this.askBackup();
      if (!s) return;
      if (slot === null) slot = [0, 1, 2].find(i => !Save.peek(i)) ?? null;
      if (slot === null || Save.peek(slot)) {
        if (slot === null) slot = 2;
        if (!await UI.confirm(`Load into slot ${slot + 1}?`, 'The game saved in that slot will be replaced by the file.', { yes: 'Replace', danger: true })) return;
      }
      if (!Save.write(s, slot)) UI.toast('Loaded, but this browser would not save it.');
      s.slot = slot;
      UI.closeAll();
      this.state = s;
      this.enterWorld();
      UI.toast(`Loaded into slot ${slot + 1}.`);
    } catch (e) { UI.toast(e.message); }
  },
  enterWorld() {
    this.setMode('world');
    this.world.enter(this.state);
    Hud.draw();
  },
  autosave() {
    if (!this.state) return;
    if (!Save.write(this.state)) {
      if (!this.warned) UI.toast('This browser is not saving. Use Back up in the System menu.');
      this.warned = true;
    }
  },

  /**
   * Runs one battle and settles the results.
   * opts: { enemies:[id | {id,level}], level, theme, boss?, canFlee?, ambush?:'party'|'foes' }
   * Resolves { result:'win'|'lose'|'flee' }. On 'lose' the world decides where the party wakes up.
   */
  async battle(opts) {
    const s = this.state;
    this.setMode('combat');
    Sound.play('encounter');
    Sound.music(opts.boss ? THEMES.boss : THEMES.battle);
    const out = await this.combat.run(s, opts, $('combat'));
    s.stats.battles++;
    if (out.result === 'win') {
      s.stats.wins++;
      for (const e of out.defeated) Quests.notify(s, 'kill', { id: e.id, tags: Data.ENEMIES[e.id].tags || [] });
    }
    this.setMode('world');
    this.world.resume?.(out);
    if (out.result !== 'lose') this.autosave();
    Hud.draw();
    return out;
  }
};

if (typeof document !== 'undefined') Game.boot();
