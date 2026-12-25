/**
 * combat.js: tactical turn-based battles.
 *
 *  Battle      Pure rules. No DOM, no timers. Every call returns a list of events.
 *  CombatView  Plays those events on screen and collects the player's choices.
 *  Combat      The door the rest of the game uses: Combat.run(state, opts, root).
 *
 * Keeping rules and picture apart means the same Battle class can be run
 * thousands of times in Node to check balance.
 */
import {
  Data, ELEMENTS, TUNING, RARITY, Inv, Sound, UI, Game,
  heroStats, gainXp, knownAbilities, partyLevel, rollGear, gearName, clampVitals, abilityMeta,
  clamp, pct, fmt, clone, weighted, makeRng, el, isTouch, onHover, icon, spriteSVG, shade, spatialNav
} from './engine.js';

/* ════════════════════════ 1. Status effects ════════════════════════ */

/** p is the default strength; abilities can override it with effects:[{power}]. */
export const STATUS = {
  atkUp:   { name: 'Sharpened', good: true, p: 0.30, desc: 'Attack raised' },
  magUp:   { name: 'Attuned',   good: true, p: 0.30, desc: 'Magic raised' },
  defUp:   { name: 'Fortified', good: true, p: 0.40, desc: 'Defence and resistance raised' },
  spdUp:   { name: 'Quickened', good: true, p: 0.30, desc: 'Turns come sooner' },
  critUp:  { name: 'Keen',      good: true, p: 0.25, desc: 'Critical chance raised' },
  regen:   { name: 'Mending',   good: true, p: 0.08, desc: 'Heals each turn' },
  counter: { name: 'Riposte',   good: true, p: 0.70, desc: 'Strikes back when hit' },
  taunt:   { name: 'Defiant',   good: true, p: 1,    desc: 'Foes must target this ally' },
  guard:   { name: 'Guarding',  good: true, p: 0.50, desc: 'Damage taken halved' },
  atkDown: { name: 'Weakened',  p: 0.25, desc: 'Attack and magic lowered' },
  defDown: { name: 'Exposed',   p: 0.30, desc: 'Defence and resistance lowered' },
  slow:    { name: 'Slowed',    p: 0.30, desc: 'Turns come later' },
  burn:    { name: 'Burning',   p: 0.35, dot: 'fire',  desc: 'Fire damage each turn' },
  poison:  { name: 'Poisoned',  p: 0.05, dot: 'earth', desc: 'Loses a share of health each turn' },
  bleed:   { name: 'Bleeding',  p: 0.35, dot: 'phys',  desc: 'Physical damage each turn' },
  shock:   { name: 'Shocked',   p: 0.35, desc: 'Takes extra break damage' },
  mark:    { name: 'Marked',    p: 0.25, desc: 'Takes extra damage' },
  stun:    { name: 'Stunned',   p: 1,    desc: 'Loses its next turn' },
  silence: { name: 'Silenced',  p: 1,    desc: 'Cannot use abilities' },
  blind:   { name: 'Blinded',   p: 0.40, desc: 'Physical blows often miss' }
};
const ATTACK = { id: '_attack', name: 'Attack', desc: 'A plain strike with your weapon. Restores a little focus.', kind: 'phys', target: 'enemy', power: 1, break: 12, basic: true, gain: 0.08 };
const GUARD  = { id: '_guard', name: 'Guard', desc: 'Halve damage until your next turn, which comes sooner. Restores focus.', kind: 'support', target: 'self', delay: 0.7, gain: 0.12, effects: [{ status: 'guard', turns: 1 }] };

/* ════════════════════════ 2. Units ════════════════════════ */

const TURN = 1000; // a unit with speed S waits TURN / S between turns

export function enemyStats(def, level) {
  const m = { hp: 1, atk: 1, mag: 1, def: 1, res: 1, spd: 1, ...(def.mult || {}) }, L = level, F = TUNING.foe;
  return {
    hp: Math.round(F.hp(L) * m.hp), mp: 0,
    atk: Math.round(F.power(L) * m.atk), mag: Math.round(F.power(L) * m.mag),
    def: Math.round(F.guard(L) * m.def), res: Math.round(F.guard(L) * m.res),
    spd: Math.round(F.speed(L) * m.spd), crit: 0.05, mods: {}, element: def.element || 'phys'
  };
}
const blank = () => ({ statuses: {}, shield: 0, cooldowns: {}, turns: 0, broken: false, time: 0, breaks: 0 });

function heroUnit(state, h) {
  const s = heroStats(state, h), c = Data.CLASSES[h.classId];
  return { ...blank(), uid: `h_${h.classId}`, side: 'hero', ref: h.classId, name: h.name, sprite: c.sprite, level: h.level, stats: s, hp: Math.min(h.hp, s.hp), mp: Math.min(h.mp, s.mp),
    abilities: knownAbilities(h), weak: [], resist: [], immune: [], absorb: [], toughMax: 0, tough: 0, saved: false };
}

/* ════════════════════════ 3. Battle rules ════════════════════════ */

export class Battle {
  constructor(state, { enemies, level, boss = false, canFlee = true, ambush = null, rng = Math.random }) {
    this.state = state;
    this.rng = rng;
    this.boss = boss;
    this.canFlee = canFlee && !boss;
    this.diff = TUNING.difficulty[state.difficulty] || TUNING.difficulty.normal;
    this.level = level || partyLevel(state);
    this.serial = 0;
    this.fleeTries = 0;
    this.over = null;
    this.defeated = [];
    this.breaks = 0;
    this.heroes = state.party.map(h => heroUnit(state, h));
    this.enemies = [];
    for (const e of enemies) this.enemies.push(this.enemyUnit(typeof e === 'string' ? e : e.id, e.level || this.level));
    for (const u of this.units()) {
      u.time = this.gap(u) * (0.75 + this.rng() * 0.3) * (1 - (u.stats.mods.headStart || 0));
      if (ambush === 'party' && u.side === 'enemy') u.time += this.gap(u);
      if (ambush === 'foes' && u.side === 'hero') u.time += this.gap(u) * 0.7;
      if (u.side === 'hero' && u.hp > 0 && u.stats.mods.startShield) u.shield = Math.round(u.stats.hp * u.stats.mods.startShield);
    }
    for (const e of this.enemies) this.plan(e);
  }

  enemyUnit(id, level) {
    const def = Data.ENEMIES[id], stats = enemyStats(def, level);
    stats.hp = Math.max(1, Math.round(stats.hp * this.diff.enemyHp));
    const same = this.enemies.filter(e => e.ref === id).length;
    const b = this.state.bestiary[id] ||= { seen: 0, kills: 0, known: [] };
    b.seen++;
    const tough = def.toughness || 50;
    return { ...blank(), uid: `e${this.serial++}`, side: 'enemy', ref: id, name: same ? `${def.name} ${same + 1}` : def.name, sprite: def.sprite, scale: def.scale || 1, level, stats, hp: stats.hp, mp: 0, boss: !!def.boss, elite: !!def.elite,
      abilities: def.abilities, ai: def.ai || def.abilities.map(a => ({ use: a, w: 1 })), phases: (def.phases || []).map(p => ({ ...p, done: false })),
      weak: [...(def.weak || [])], resist: [...(def.resist || [])], immune: [...(def.immune || [])], absorb: [...(def.absorb || [])], toughMax: tough, tough, intent: null, onceUsed: {} };
  }

  units() { return [...this.heroes, ...this.enemies]; }
  get(id) { return this.units().find(u => u.uid === id); }
  allies(u) { return u.side === 'hero' ? this.heroes : this.enemies; }
  foes(u) { return u.side === 'hero' ? this.enemies : this.heroes; }
  alive(list) { return list.filter(u => u.hp > 0); }
  known(u, e) { return u.side === 'hero' || this.state.bestiary[u.ref]?.known.includes(e); }

  /** Current value of a stat with buffs applied. */
  stat(u, k) {
    const st = u.statuses, p = id => st[id]?.power || 0;
    let v = u.stats[k];
    if (k === 'atk') v *= 1 + p('atkUp') - p('atkDown');
    if (k === 'mag') v *= 1 + p('magUp') - p('atkDown');
    if (k === 'def' || k === 'res') v *= 1 + p('defUp') - p('defDown');
    if (k === 'spd') v *= 1 + p('spdUp') - p('slow');
    if (k === 'crit') v += p('critUp');
    return Math.max(k === 'crit' ? 0 : 1, v);
  }
  gap(u, delay = 1) { return TURN / this.stat(u, 'spd') * delay; }
  cost(u, a) { return Math.ceil((a.cost || 0) * (1 - Math.min(0.6, u.stats.mods.costCut || 0))); }

  /** Who acts next, and after that. Passing a chosen ability shows where it would put its user. */
  timeline(count = 10, actor = null, delay = 1) {
    const q = this.alive(this.units()).map(u => ({ u, t: u.time }));
    const out = [];
    if (actor) {
      const me = q.find(x => x.u === actor);
      if (me) { out.push({ unit: actor, now: true }); me.t += this.gap(actor, delay); }
    }
    while (out.length < count && q.length) {
      q.sort((a, b) => a.t - b.t);
      out.push({ unit: q[0].u });
      q[0].t += this.gap(q[0].u);
    }
    return out;
  }

  /* ── Damage ── */

  affinity(tgt, e) {
    if (tgt.absorb.includes(e)) return 'absorb';
    if (tgt.immune.includes(e)) return 'immune';
    if (tgt.weak.includes(e)) return 'weak';
    if (tgt.resist.includes(e)) return 'resist';
    return 'even';
  }
  elementOf(src, a) { return a.element || (a.basic || a.useWeapon ? src.stats.element : 'phys'); }

  /** Expected damage of one hit, before variance and criticals. */
  estimate(src, tgt, a, honest = true) {
    if (!a.power) return 0;
    const m = src.stats.mods, e = this.elementOf(src, a), phys = a.kind !== 'mag';
    const off = this.stat(src, phys ? 'atk' : 'mag');
    let def = this.stat(tgt, phys ? 'def' : 'res') * (1 - (a.pierce || 0));
    let d = off * a.power * (1 - def / (def + 22 + 6 * src.level));
    let k = 1 + (m.dmgPct || 0) + (phys ? m.physPct || 0 : m.spellPct || 0) + (m[`dmg_${e}`] || 0);
    if (tgt.broken) k += m.dmgBroken || 0;
    if (src.hp < src.stats.hp / 2) k += m.dmgLowHp || 0;
    d *= k;
    const b = a.bonus;
    if (b && (b.broken && tgt.broken || b.status && tgt.statuses[b.status] || b.lowHp && tgt.hp < tgt.stats.hp * b.lowHp)) d *= b.mult;
    const aff = honest || this.known(tgt, e) ? this.affinity(tgt, e) : 'even';
    d *= { weak: 1.5, resist: 0.5, immune: 0, absorb: -0.5, even: 1 }[aff];
    if (tgt.side === 'hero') d *= clamp(1 - (tgt.stats.mods[`res_${e}`] || 0), 0.2, 2) * this.diff.enemyDmg;
    if (tgt.broken) d *= 1.5;
    if (tgt.statuses.mark) d *= 1 + tgt.statuses.mark.power;
    if (tgt.statuses.guard) d *= 1 - clamp(tgt.statuses.guard.power + (tgt.stats.mods.guardPct || 0), 0, 0.85);
    return d;
  }

  snap(u) { return { uid: u.uid, hp: u.hp, mp: u.mp, shield: u.shield, tough: u.tough, broken: u.broken, statuses: Object.entries(u.statuses).map(([id, s]) => ({ id, turns: s.turns })) }; }

  hurt(u, amount, ev, extra = {}) {
    amount = Math.max(0, Math.round(amount));
    const soaked = Math.min(u.shield, amount);
    u.shield -= soaked;
    u.hp = Math.max(0, u.hp - (amount - soaked));
    let saved = false;
    if (u.hp <= 0 && u.stats.mods.revive && !u.saved) { u.saved = true; saved = true; u.hp = Math.max(1, Math.round(u.stats.hp * u.stats.mods.revive)); }
    ev.push({ t: 'hurt', amount, soaked, ...extra, unit: this.snap(u) });
    if (saved) ev.push({ t: 'note', uid: u.uid, text: 'Refuses to fall', good: true, unit: this.snap(u) });
    if (u.hp <= 0) this.fall(u, ev);
    return amount;
  }
  fall(u, ev) {
    u.statuses = {}; u.shield = 0; u.broken = false; u.intent = null;
    ev.push({ t: 'ko', uid: u.uid, unit: this.snap(u) });
    if (u.side === 'enemy') {
      this.defeated.push({ id: u.ref, level: u.level });
      this.state.bestiary[u.ref].kills++;
    }
  }
  mend(u, amount, ev) {
    if (u.hp <= 0) return 0;
    const before = u.hp;
    u.hp = Math.min(u.stats.hp, u.hp + Math.round(amount));
    ev.push({ t: 'heal', amount: Math.round(amount), unit: this.snap(u) });
    return u.hp - before;
  }

  strike(src, tgt, a, ev) {
    const e = this.elementOf(src, a), phys = a.kind !== 'mag', m = src.stats.mods;
    const miss = phys && src.statuses.blind && this.rng() < src.statuses.blind.power, evade = this.rng() < (tgt.stats.mods.evade || 0) && !tgt.broken;
    if (miss || evade) { ev.push({ t: 'miss', uid: tgt.uid, text: miss ? 'Miss' : 'Evaded' }); return 0; }
    const aff = this.affinity(tgt, e);
    if (tgt.side === 'enemy') {
      const b = this.state.bestiary[tgt.ref];
      if (!b.known.includes(e)) { b.known.push(e); if (aff !== 'even') ev.push({ t: 'learn', uid: tgt.uid, element: e, aff }); }
    }
    let d = this.estimate(src, tgt, a) * (0.93 + this.rng() * 0.14);
    if (aff === 'absorb') { this.mend(tgt, -d, ev); return 0; }
    if (aff === 'immune') { ev.push({ t: 'miss', uid: tgt.uid, text: 'Immune' }); return 0; }
    const crit = this.rng() < this.stat(src, 'crit') + (a.crit || 0);
    if (crit) d *= 1.5 + (m.critDmg || 0);
    const dealt = this.hurt(tgt, Math.max(1, d), ev, { element: e, aff, crit, from: src.uid });
    const back = (m.lifesteal || 0) + (a.lifesteal || 0);
    if (back && dealt && src.hp > 0 && src.hp < src.stats.hp) this.mend(src, dealt * back, ev);
    if (tgt.hp > 0 && tgt.toughMax && !tgt.broken) {
      let b = (a.break ?? 12 * a.power) * { weak: 1.6, even: 0.5, resist: 0.2 }[aff] * (1 + (m.breakPct || 0));
      if (tgt.statuses.shock) b *= 1 + tgt.statuses.shock.power;
      if (crit) b *= 1.25;
      tgt.tough = Math.max(0, tgt.tough - b);
      if (tgt.tough <= 0) this.shatter(tgt, ev);
      else ev.push({ t: 'sync', unit: this.snap(tgt) });
    }
    return dealt;
  }
  /** Break: lose the telegraphed action, lose the next turn, take half again as much damage until then. */
  shatter(u, ev) {
    u.broken = true;
    u.breaks++;
    this.breaks++;
    this.state.stats.breaks++;
    u.intent = null;
    u.time += this.gap(u) * 0.6;
    ev.push({ t: 'break', uid: u.uid, unit: this.snap(u) });
  }

  afflict(src, u, fx, ev) {
    const def = STATUS[fx.status];
    if (!def || u.hp <= 0) return;
    if (!def.good) {
      const base = fx.chance ?? 1;
      let chance = base * (1 + (src?.stats.mods.statusChance || 0)) * (1 - Math.min(0.9, u.stats.mods.statusRes || 0));
      if (u.boss && (fx.status === 'stun' || fx.status === 'silence')) chance *= 0.25;
      if (this.rng() >= chance) { if (base >= 0.5) ev.push({ t: 'miss', uid: u.uid, text: 'Resisted' }); return; }
    } else if (fx.chance && this.rng() >= fx.chance) return;
    let power = fx.power ?? def.p;
    // Damage over time remembers who caused it, so it scales with them.
    if (fx.status === 'burn' || fx.status === 'bleed') power = Math.round(this.stat(src, fx.status === 'burn' ? 'mag' : 'atk') * power);
    if (fx.status === 'poison' && (u.boss || u.elite)) power *= 0.3;
    const old = u.statuses[fx.status];
    // A status on yourself, during your own turn, must survive that turn ending.
    const turns = (fx.turns || 3) + (src === u ? 1 : 0);
    u.statuses[fx.status] = { turns: Math.max(turns, old?.turns || 0), power: Math.max(power, old?.power || 0) };
    ev.push({ t: 'status', uid: u.uid, status: fx.status, good: !!def.good, unit: this.snap(u) });
    if (fx.status === 'taunt') for (const e of this.alive(this.foes(u))) this.redirect(e);
  }

  /* ── Performing an action ── */

  targetsFor(u, a, targetId) {
    const foes = this.alive(this.foes(u)), pals = this.alive(this.allies(u));
    switch (a.target) {
      case 'enemies': return foes;
      case 'allies': return a.revive ? this.allies(u) : pals;
      case 'self': return [u];
      case 'random': return foes;
      case 'ally': { const t = this.get(targetId); return t && (t.hp > 0 || a.revive) ? [t] : [pals[0]]; }
      default: { const t = this.get(targetId); return t && t.hp > 0 && t.side !== u.side ? [t] : foes.slice(0, 1); }
    }
  }

  perform(u, a, targetId, ev) {
    const m = u.stats.mods, targets = this.targetsFor(u, a, targetId).filter(Boolean);
    ev.push({ t: 'use', uid: u.uid, name: a.name, kind: a.kind, element: a.power ? this.elementOf(u, a) : a.element || null, targets: targets.map(t => t.uid), basic: !!a.basic, item: !!a.item, offensive: !!a.power, say: a.say });
    const struck = new Set();
    if (a.power) {
      const hits = a.hits || 1;
      if (a.target === 'random') {
        for (let i = 0; i < hits; i++) { const pool = this.alive(this.foes(u)); if (!pool.length) break; const t = pool[Math.floor(this.rng() * pool.length)]; if (this.strike(u, t, a, ev)) struck.add(t); }
      } else for (let i = 0; i < hits; i++) for (const t of targets) if (t.hp > 0 && this.strike(u, t, a, ev)) struck.add(t);
    }
    if (a.damageFlat) for (const t of targets) { // bombs: fixed damage that still respects affinities
      const aff = this.affinity(t, a.element || 'phys'), b = this.state.bestiary[t.ref];
      if (b && !b.known.includes(a.element || 'phys')) b.known.push(a.element || 'phys');
      if (aff === 'immune' || aff === 'absorb') { ev.push({ t: 'miss', uid: t.uid, text: 'No effect' }); continue; }
      this.hurt(t, a.damageFlat * { weak: 1.5, resist: 0.5, even: 1 }[aff] * (t.broken ? 1.5 : 1), ev, { element: a.element || 'phys', aff, from: u.uid });
      struck.add(t);
      if (t.hp > 0 && !t.broken && t.toughMax) { t.tough = Math.max(0, t.tough - (a.break || 0) * (aff === 'weak' ? 1 : 0.5)); if (!t.tough) this.shatter(t, ev); else ev.push({ t: 'sync', unit: this.snap(t) }); }
    }
    for (const t of targets) {
      if (a.revive && t.hp <= 0) {
        t.hp = Math.max(1, Math.round(t.stats.hp * a.revive * (1 + (a.item ? 0 : m.healPct || 0))));
        t.time = u.time + this.gap(t);
        ev.push({ t: 'revive', uid: t.uid, unit: this.snap(t) });
        continue;
      }
      if (t.hp <= 0) continue;
      const heal = ((a.heal || 0) * this.stat(u, 'mag') + (a.healPct || 0) * t.stats.hp) * (a.item ? 1 : 1 + (m.healPct || 0)) + (a.healFlat || 0);
      if (heal) this.mend(t, heal, ev);
      const mp = (a.mpFlat || 0) + (a.mpPct || 0) * t.stats.mp;
      if (mp) { t.mp = clamp(Math.round(t.mp + mp), 0, t.stats.mp); ev.push({ t: 'focus', amount: Math.round(mp), unit: this.snap(t) }); }
      if (a.shield) { t.shield = Math.max(t.shield, Math.round(a.shield * this.stat(u, a.shieldStat || 'mag') * (1 + (m.shieldPct || 0)))); ev.push({ t: 'shield', uid: t.uid, unit: this.snap(t) }); }
      if (a.cleanse || a.dispel) {
        const wipe = Object.keys(t.statuses).filter(id => a.cleanse ? !STATUS[id].good : STATUS[id].good);
        wipe.forEach(id => delete t.statuses[id]);
        if (wipe.length) ev.push({ t: 'note', uid: t.uid, text: a.cleanse ? 'Cleansed' : 'Stripped', good: !!a.cleanse, unit: this.snap(t) });
      }
      // Pushing a foe back only works if something actually landed.
      if (a.push && (!a.power || struck.has(t))) { t.time += this.gap(t) * a.push * (t.boss ? 0.4 : 1); ev.push({ t: 'note', uid: t.uid, text: a.push > 0 ? 'Delayed' : 'Hastened', good: a.push < 0, unit: this.snap(t) }); }
    }
    for (const fx of a.effects || []) {
      if (fx.to === 'self') { this.afflict(u, u, fx, ev); continue; }
      const on = a.power || a.damageFlat ? targets.filter(t => struck.has(t)) : targets;
      for (const t of on) this.afflict(u, t, fx, ev);
    }
    if (a.gain) { u.mp = clamp(u.mp + Math.ceil(u.stats.mp * a.gain), 0, u.stats.mp); ev.push({ t: 'sync', unit: this.snap(u) }); }
    if (a.summon) for (let i = 0; i < (a.summon.count || 1) && this.alive(this.enemies).length < 5; i++) {
      this.enemies = this.enemies.filter(e => e.hp > 0); // free the fallen's places
      const s = this.enemyUnit(a.summon.id, u.level);
      s.time = u.time + this.gap(s) * (0.8 + this.rng() * 0.4);
      s.summoned = true;
      this.enemies.push(s);
      this.plan(s);
      ev.push({ t: 'summon', uid: s.uid });
    }
    // Ripostes: only against single physical attackers, and never against another riposte.
    if (a.power && a.kind !== 'mag' && !a.riposte && a.target === 'enemy') for (const t of struck) {
      const chance = (t.stats.mods.counter || 0) + (t.statuses.counter ? 1 : 0);
      if (t.hp > 0 && u.hp > 0 && !t.broken && !t.statuses.stun && this.rng() < chance) {
        ev.push({ t: 'note', uid: t.uid, text: 'Riposte', good: true });
        this.perform(t, { ...ATTACK, name: 'Riposte', power: t.statuses.counter?.power || 0.7, gain: 0, riposte: true }, u.uid, ev);
      }
    }
    for (const e of this.enemies) this.phaseCheck(e, ev);
    return ev;
  }

  phaseCheck(u, ev) {
    for (const p of u.phases || []) {
      if (p.done || u.hp <= 0 || u.hp > u.stats.hp * p.hpBelow) continue;
      p.done = true;
      if (p.ai) u.ai = p.ai;
      for (const k of ['weak', 'resist', 'immune', 'absorb']) if (p[k]) u[k] = [...p[k]];
      if (p.weak || p.resist || p.immune || p.absorb) this.state.bestiary[u.ref].known = []; // its nature changed, so test it again
      if (p.toughness) u.toughMax = p.toughness;
      u.broken = false;
      u.tough = u.toughMax;
      if (p.cleanse) for (const id of Object.keys(u.statuses)) if (!STATUS[id].good) delete u.statuses[id];
      ev.push({ t: 'phase', uid: u.uid, say: p.say, unit: this.snap(u) });
      for (const fx of p.effects || []) this.afflict(u, u, fx, ev);
      this.plan(u);
    }
  }

  /* ── Turn flow: begin() → act() ── */

  /** Moves to the next unit and settles start-of-turn effects. */
  begin() {
    const u = this.alive(this.units()).sort((a, b) => a.time - b.time)[0], ev = [];
    u.turns++;
    this.actor = u;
    delete u.statuses.guard;
    ev.push({ t: 'turn', uid: u.uid, unit: this.snap(u) });
    const m = u.stats.mods, s = u.statuses;
    if (s.burn) this.hurt(u, s.burn.power * (this.affinity(u, 'fire') === 'weak' ? 1.5 : 1), ev, { element: 'fire', aff: 'even', dot: true });
    if (u.hp > 0 && s.bleed) this.hurt(u, s.bleed.power, ev, { element: 'phys', aff: 'even', dot: true });
    if (u.hp > 0 && s.poison) this.hurt(u, u.stats.hp * s.poison.power, ev, { element: 'earth', aff: 'even', dot: true });
    if (u.hp > 0) {
      const regen = (s.regen ? s.regen.power : 0) + (m.hpRegen || 0);
      if (regen && u.hp < u.stats.hp) this.mend(u, u.stats.hp * regen, ev);
      if (m.mpRegen && u.mp < u.stats.mp) { u.mp = Math.min(u.stats.mp, u.mp + Math.ceil(u.stats.mp * m.mpRegen)); ev.push({ t: 'sync', unit: this.snap(u) }); }
    }
    this.phaseCheck(u, ev);
    this.judge();
    let skip = u.hp <= 0;
    if (!skip && u.broken) {
      skip = true;
      u.broken = false;
      if (u.boss || u.elite) u.toughMax = Math.round(u.toughMax * 1.15); // long fights cannot be broken forever
      u.tough = u.toughMax;
      ev.push({ t: 'recover', uid: u.uid, unit: this.snap(u) });
    } else if (!skip && s.stun) { skip = true; ev.push({ t: 'note', uid: u.uid, text: 'Stunned', unit: this.snap(u) }); }
    if (skip) this.finish(u, 1, ev);
    return { unit: u, skip, events: ev };
  }

  /** What the acting hero may do. */
  options(u) {
    const list = u.abilities.map(id => {
      const a = { id, ...Data.ABILITIES[id] }, cost = this.cost(u, a);
      const why = u.statuses.silence ? 'Silenced' : u.cooldowns[id] ? `Ready in ${u.cooldowns[id]}` : u.mp < cost ? 'Not enough focus' : null;
      return { a, cost, why };
    });
    return { attack: ATTACK, guard: GUARD, abilities: list, items: Object.keys(this.state.items).filter(i => Data.ITEMS[i].use && Data.ITEMS[i].where !== 'field') };
  }

  /** action: { type:'attack'|'guard'|'ability'|'item'|'flee', id?, target? } */
  act(u, action) {
    const ev = [];
    let delay = 1;
    if (action.type === 'flee') {
      const spd = l => l.reduce((t, x) => t + this.stat(x, 'spd'), 0) / l.length;
      const p = clamp(0.5 + (spd(this.alive(this.heroes)) / spd(this.alive(this.enemies)) - 1) * 0.5 + this.fleeTries++ * 0.25, 0.25, 1);
      if (this.canFlee && this.rng() < p) { this.over = 'flee'; ev.push({ t: 'fled' }); return ev; }
      ev.push({ t: 'note', uid: u.uid, text: 'Could not escape' });
    } else if (action.type === 'item') {
      if (Inv.remove(this.state, action.id)) {
        const d = Data.ITEMS[action.id], a = { kind: 'support', name: d.name, delay: 0.85, ...d.use, item: true };
        delay = a.delay;
        this.perform(u, a, action.target, ev);
      }
    } else {
      let a = action.type === 'guard' ? GUARD : ATTACK;
      if (action.type === 'ability') {
        a = { id: action.id, ...Data.ABILITIES[action.id] };
        if (u.side === 'hero') u.mp = Math.max(0, u.mp - this.cost(u, a));
        if (a.cooldown) u.cooldowns[action.id] = a.cooldown + 1;
      }
      delay = a.delay || 1;
      this.perform(u, a, action.target, ev);
    }
    this.judge();
    this.finish(u, delay, ev);
    return ev;
  }

  finish(u, delay, ev) {
    for (const [id, s] of Object.entries(u.statuses)) {
      if (id === 'guard') continue; // guard ends when the next turn begins
      if (--s.turns <= 0) delete u.statuses[id];
    }
    for (const id of Object.keys(u.cooldowns)) if (--u.cooldowns[id] <= 0) delete u.cooldowns[id];
    u.time += this.gap(u, delay);
    if (u.side === 'enemy' && u.hp > 0 && !this.over && !u.broken) this.plan(u);
    ev.push({ t: 'end', unit: this.snap(u) });
  }

  judge() {
    if (this.over) return;
    if (!this.alive(this.heroes).length) this.over = 'lose';
    else if (!this.alive(this.enemies).length) this.over = 'win';
  }

  /* ── Enemy intents ── */

  /** Conditions an enemy plan can use: hpBelow, hpAbove, every, after, alliesUnder, allyHurt, once. */
  allowed(u, p) {
    const c = p.if || {}, hp = u.hp / u.stats.hp, pals = this.alive(this.enemies);
    return !u.cooldowns[p.use] && !(c.once && u.onceUsed[p.use])
      && !(c.hpBelow && hp > c.hpBelow) && !(c.hpAbove && hp < c.hpAbove)
      && !(c.every && (u.turns + 1) % c.every) && !(c.after && u.turns < c.after)
      && !(c.alliesUnder && pals.length >= c.alliesUnder)
      && !(c.allyHurt && !pals.some(x => x.hp < x.stats.hp * c.allyHurt))
      && !(u.statuses.silence && !Data.ABILITIES[p.use].basic);
  }
  /** Decide the next action now, so it can be shown to the player before it happens. */
  plan(u) {
    const can = u.ai.filter(p => this.allowed(u, p));
    const use = can.length ? weighted(can.map(p => [p.use, p.w || 1]), this.rng) : null;
    u.intent = { id: use, ability: use ? { id: use, ...Data.ABILITIES[use] } : ATTACK, target: null };
    this.aim(u);
  }
  aim(u) {
    const a = u.intent.ability;
    if (a.target === 'ally') { u.intent.target = this.alive(this.allies(u)).sort((x, y) => x.hp / x.stats.hp - y.hp / y.stats.hp)[0]?.uid; return; }
    if (a.target !== 'enemy') { u.intent.target = null; return; }
    const pool = this.alive(this.heroes);
    if (!pool.length) return;
    const bold = pool.filter(h => h.statuses.taunt);
    const pick = bold.length ? bold[0] : weighted(pool.map(h => [h, Math.max(0.2, 1 + (h.stats.mods.threat || 0)) * (h.hp < h.stats.hp * 0.35 ? 1.4 : 1) * (h.statuses.mark ? 1.5 : 1)]), this.rng);
    u.intent.target = pick.uid;
  }
  redirect(u) { if (u.intent?.ability.target === 'enemy') this.aim(u); }

  enemyAction(u) {
    if (!u.intent) this.plan(u);
    // Silence or a cooldown may have landed since this was planned.
    if (u.intent.id && u.statuses.silence) { u.intent = { id: null, ability: ATTACK, target: null }; this.aim(u); }
    const { id, target } = u.intent, t = target && this.get(target);
    if (target && (!t || t.hp <= 0)) this.aim(u);
    if (id) u.onceUsed[id] = true;
    return id ? { type: 'ability', id, target: u.intent.target } : { type: 'attack', target: u.intent.target };
  }
  /** Rough damage shown beside a telegraphed attack. */
  intentDamage(u) {
    const i = u.intent;
    if (!i?.ability.power) return null;
    const pool = i.target ? [this.get(i.target)].filter(t => t?.hp > 0) : this.alive(this.heroes);
    if (!pool.length) return null;
    const each = pool.reduce((s, h) => s + this.estimate(u, h, i.ability), 0) / pool.length;
    return Math.max(1, Math.round(each * (i.ability.target === 'random' ? 1 : i.ability.hits || 1)));
  }

  /* ── Auto-battle ── */

  /** Scores every legal action using only what the player has discovered. */
  autoAction(u) {
    const opt = this.options(u), foes = this.alive(this.enemies), pals = this.alive(this.heroes), down = this.heroes.filter(h => h.hp <= 0);
    const foeHp = foes.reduce((s, f) => s + f.hp, 0), swing = Math.max(1, this.stat(u, 'atk'), this.stat(u, 'mag')) * 0.7;
    const long = foeHp > swing * pals.length * 4 || this.boss;
    let best = { score: -1, action: { type: 'guard' } };
    const consider = (score, action) => { if (score > best.score) best = { score, action }; };
    const worth = (a, t) => {
      let v = 0;
      if (a.power) {
        const d = this.estimate(u, t, a, false) * (a.hits || 1) / (a.target === 'random' ? foes.length : 1);
        v += Math.min(d, t.hp * 1.05) + (d >= t.hp ? t.stats.hp * 0.15 : 0);
        const e = this.elementOf(u, a);
        if (!t.broken && this.known(t, e) && t.weak.includes(e)) v += (a.break ?? 12 * a.power) / t.toughMax * swing * 1.6;
        if (!this.known(t, e) && !t.broken) v += swing * 0.12; // curiosity: untested elements are worth a try
      }
      return v;
    };
    const support = (a, t) => {
      const missing = t.stats.hp - t.hp;
      let v = 0;
      const heal = ((a.heal || 0) * this.stat(u, 'mag') + (a.healPct || 0) * t.stats.hp) * (1 + (u.stats.mods.healPct || 0)) + (a.healFlat || 0);
      if (heal) v += Math.min(heal, missing) * (t.hp < t.stats.hp * 0.35 ? 3 : t.hp < t.stats.hp * 0.6 ? 1.5 : 0.3);
      if (a.shield && !t.shield && long) v += swing * 0.5;
      if (a.cleanse) v += Object.keys(t.statuses).filter(s => !STATUS[s].good).length * swing * 0.35;
      return v;
    };
    const effects = (a, t) => (a.effects || []).filter(f => f.to !== 'self' && !t.statuses[f.status]).length * (long ? swing * 0.4 : swing * 0.05) * (a.effects?.[0]?.chance ?? 1);
    const selfFx = a => (a.effects || []).filter(f => f.to === 'self' && !u.statuses[f.status]).length * (long ? swing * 0.4 : 0);
    const rate = (a, cost, make) => {
      const tax = cost / Math.max(1, u.stats.mp) * swing * (long ? 0.8 : 1.8), quick = 1 / Math.sqrt(a.delay || 1);
      if (a.revive && down.length) { a.target === 'allies' ? consider(swing * 5, make(null)) : consider(swing * 5, make(down[0].uid)); return; }
      const good = ['ally', 'allies', 'self'].includes(a.target);
      const list = a.target === 'self' ? [u] : good ? pals : foes;
      if (['ally', 'enemy'].includes(a.target)) for (const t of list) consider(((good ? support(a, t) : worth(a, t)) + effects(a, t) + selfFx(a)) * quick - tax, make(t.uid));
      else consider((list.reduce((s, t) => s + (good ? support(a, t) : worth(a, t)) + effects(a, t), 0) * (a.target === 'random' ? 0.9 : 1) + selfFx(a)) * quick - tax, make(null));
    };
    rate(ATTACK, 0, t => ({ type: 'attack', target: t }));
    for (const { a, cost, why } of opt.abilities) if (!why) rate(a, cost, t => ({ type: 'ability', id: a.id, target: t }));
    if (u.hp < u.stats.hp * 0.25 && this.alive(this.enemies).some(e => e.intent?.target === u.uid)) consider(swing * 0.9, { type: 'guard' });
    return best.action;
  }

  /* ── Spoils ── */

  spoils() {
    const s = this.state, lvl = partyLevel(s), sum = k => this.heroes.reduce((t, h) => t + (h.stats.mods[k] || 0), 0);
    let xp = 0, gold = 0;
    const items = {}, gear = [], rnd = this.rng;
    for (const { id, level: L } of this.defeated) {
      const d = Data.ENEMIES[id], gap = clamp(1 + (L - lvl) * 0.15, 0.15, 1.5);
      xp += (12 + 8 * L + L * L) * (d.xp ?? 1) * gap;
      gold += (6 + 4 * L) * (d.gold ?? 1) * (0.85 + rnd() * 0.3);
      for (const drop of d.drops || []) if (rnd() < drop.chance * (1 + sum('dropPct'))) items[drop.id] = (items[drop.id] || 0) + (drop.n || 1);
      if (d.gear && rnd() < d.gear.chance) { const g = rollGear({ tier: d.gear.tier, luck: d.gear.luck || 0, min: d.gear.min || 0, rnd }); if (g) gear.push(g); }
    }
    return { xp: Math.round(xp * this.diff.xp * (1 + sum('xpPct'))), gold: Math.round(gold * (1 + sum('goldPct'))), items, gear };
  }
  /** Copy health and focus back to the save. */
  settle() {
    for (const u of this.heroes) {
      const h = this.state.party.find(p => p.classId === u.ref);
      h.hp = this.over === 'win' ? Math.max(1, u.hp) : u.hp;
      h.mp = u.mp;
      clampVitals(this.state, h);
    }
  }
}

/* ════════════════════════ 4. Backdrops ════════════════════════ */

/** theme: { kind:'hills'|'marsh'|'peaks'|'wastes'|'citadel'|'cave', sky:[top,low], far, mid, ground, glow? } */
export function backdropSVG(theme = {}, seed = 1) {
  const t = { kind: 'hills', sky: ['#7fb0a8', '#e6d9a8'], far: '#6a978c', mid: '#47756a', ground: '#5d8a52', glow: '#f6e7a6', ...theme }, r = makeRng(seed);
  const pts = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i, 1600 * i / n)).join(' ');
  const ridge = (base, amp, n, color, sharp) => `<path d="M0 900 L${pts(n, (i, x) => `${x.toFixed(0)} ${(base - (sharp ? (i % 2 ? amp * (0.5 + r() * 0.5) : amp * 0.2 * r()) : amp * (0.3 + 0.7 * r()))).toFixed(0)}`).split(' ').reduce((o, v, i) => o + (i % 2 ? ' ' : i ? ' L' : '') + v, '')} L1600 900Z" fill="${color}"/>`;
  const roll = (base, amp, color) => { const p = r() * 6; return `<path d="M0 900 L${Array.from({ length: 41 }, (_, i) => `${i * 40} ${(base - Math.sin(i / 5 + p) * amp - Math.sin(i / 2.3 + p) * amp * 0.35).toFixed(0)}`).join(' L')} L1600 900Z" fill="${color}"/>`; };
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(r() * 1600, r, i)).join('');
  const kinds = {
    hills: () => `<circle cx="1180" cy="190" r="70" fill="${t.glow}" opacity=".85"/>${roll(430, 60, t.far)}${roll(500, 40, t.mid)}${many(16, x => { const y = 500 + r() * 30, h = 60 + r() * 60; return `<path d="M${x} ${y}v-${h * 0.4}" stroke="${shade(t.mid, -0.4)}" stroke-width="7"/><ellipse cx="${x}" cy="${y - h * 0.7}" rx="${h * 0.32}" ry="${h * 0.48}" fill="${shade(t.mid, -0.2)}"/>`; })}`,
    marsh: () => `<circle cx="420" cy="170" r="58" fill="${t.glow}" opacity=".6"/>${roll(450, 30, t.far)}${many(9, x => { const h = 220 + r() * 160; return `<path d="M${x} 540c-4-${h * 0.5} 10-${h * 0.7} 4-${h}M${x} ${540 - h * 0.6}q40-30 70-70M${x} ${540 - h * 0.75}q-40-20-60-60" fill="none" stroke="${t.mid}" stroke-width="14" stroke-linecap="round"/>`; })}<path d="M0 510h1600v90H0z" fill="${shade(t.far, -0.15)}" opacity=".8"/>${many(26, x => `<path d="M${x} 570q${-6 + r() * 12}-50 ${-8 + r() * 16}-${70 + r() * 60}" stroke="${shade(t.mid, -0.3)}" stroke-width="5" fill="none"/>`)}`,
    peaks: () => `${ridge(460, 330, 11, t.far, true)}${ridge(520, 210, 15, t.mid, true)}${many(20, x => `<circle cx="${x}" cy="${r() * 420}" r="${2 + r() * 3}" fill="#fff" opacity=".6"/>`)}`,
    wastes: () => `<circle cx="800" cy="250" r="110" fill="${t.glow}" opacity=".5"/><circle cx="800" cy="250" r="72" fill="${t.glow}" opacity=".7"/>${roll(470, 34, t.far)}${many(5, x => { const h = 130 + r() * 110; return `<path d="M${x} 540q10-${h} ${90}-${h}q-50 40-58 ${h}z" fill="${shade(t.far, 0.25)}"/>`; })}${roll(530, 26, t.mid)}`,
    citadel: () => `${many(13, (x, _, i) => { const w = 50 + r() * 60, h = 220 + r() * 300, c = i % 2 ? t.far : shade(t.far, -0.18); return `<path d="M${x} 560V${560 - h}l${w / 2}-${50 + r() * 60} ${w / 2} ${50 + r() * 60}V560z" fill="${c}"/><path d="M${x + w * 0.42} ${590 - h}h${w * 0.16}v22h-${w * 0.16}z" fill="${t.glow}"/>`; })}${ridge(560, 50, 22, t.mid, true)}`,
    cave: () => `<path d="M0 0h1600v600H0z" fill="${t.far}"/>${[0, 1, 2, 3].map(i => { const x = 60 + i * 400; return `<path d="M${x} 580V250q140-190 280 0v330z" fill="${shade(t.far, -0.35)}"/><path d="M${x + 34} 580V270q106-140 212 0v310z" fill="${shade(t.far, -0.55)}"/><path d="M${x + 300} 580V120h72v460z" fill="${t.mid}"/><path d="M${x + 286} 100h100v36h-100zM${x + 286} 556h100v30h-100z" fill="${shade(t.mid, 0.12)}"/><circle cx="${x + 336}" cy="290" r="54" fill="${t.glow}" opacity=".14"/><path d="M${x + 328} 300h16l-4 34h-8z" fill="#3a2a1e"/><path d="M${x + 336} 262c4 12 12 18 10 28-2 12-18 12-20 0-1-8 7-14 10-28z" fill="${t.glow}"/>`; }).join('')}`
  };
  return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="bsky" x2="0" y2="1"><stop stop-color="${t.sky[0]}"/><stop offset=".62" stop-color="${t.sky[1]}"/></linearGradient><linearGradient id="bgnd" x2="0" y2="1"><stop stop-color="${t.ground}"/><stop offset="1" stop-color="${shade(t.ground, -0.5)}"/></linearGradient></defs>
    <path d="M0 0h1600v900H0z" fill="url(#bsky)"/>${(kinds[t.kind] || kinds.hills)()}<path d="M0 556q400-26 800-10t800-4v358H0z" fill="url(#bgnd)"/>
    ${many(34, x => { const y = 590 + r() * 290, w = 20 + r() * 70; return `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * 0.12}" fill="${shade(t.ground, r() < 0.5 ? -0.25 : 0.1)}" opacity=".45"/>`; })}</svg>`;
}

/* ════════════════════════ 5. On screen ════════════════════════ */

/** Standing places as [x%, y% up from the bottom], by group size. */
const HERO_SPOTS = [[29, 8], [21, 27], [12, 6], [5.5, 25]];
const FOE_SPOTS = { 1: [[74, 12]], 2: [[64, 7], [84, 20]], 3: [[59, 5], [75, 24], [91, 6]], 4: [[56, 5], [68, 28], [80, 5], [92, 28]], 5: [[54, 4], [64, 29], [75, 4], [85, 29], [95, 4]] };
const INTENT_ICON = { mag: 'essence', support: 'charm', phys: 'phys' };

class CombatView {
  constructor(battle, state, opts, root) {
    Object.assign(this, { b: battle, state, opts, root, nodes: new Map(), pending: null, picking: null, hover: null, dead: false });
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  get speed() { return this.state.prefs.speed; }
  wait(ms) { return new Promise(r => setTimeout(r, ms / this.speed)); }

  mount() {
    this.time = el('ol.timeline', { 'aria-label': 'Turn order' });
    this.field = el('div.field');
    this.fx = el('div.fx', { 'aria-hidden': 'true' });
    this.banner = el('div.banner', { role: 'status', 'aria-live': 'polite' });
    this.party = el('div.b-party');
    this.cmd = el('div.b-cmd');
    this.toggles = el('div.b-toggles');
    this.root.replaceChildren(el('div.backdrop', { html: backdropSVG(this.opts.theme, this.opts.seed || this.state.seed) }),
      el('div.b-top', null, this.time, this.toggles), this.field, this.fx, this.banner, el('div.b-bottom', null, this.party, this.cmd));
    this.b.heroes.forEach((u, i) => this.addUnit(u, HERO_SPOTS[i] || HERO_SPOTS[3]));
    this.placeFoes();
    this.drawToggles();
    this.drawParty();
    this.drawTimeline();
    this.keys = e => this.onKey(e);
    addEventListener('keydown', this.keys);
  }
  unmount() { this.dead = true; removeEventListener('keydown', this.keys); this.root.replaceChildren(); }

  addUnit(u, spot) {
    const foe = u.side === 'enemy';
    const n = el('button.unit', { type: 'button', class: `${u.side}${u.boss ? ' boss' : ''}${u.elite ? ' elite' : ''}`, 'aria-label': u.name, tabindex: -1,
      onclick: () => this.clickUnit(u), onpointerenter: onHover(() => this.hoverUnit(u)), onfocus: () => this.hoverUnit(u), ...this.holdable(() => this.inspect(u)) },
      foe && el('span.intent'), el('span.body', { html: spriteSVG(u.sprite, u.name) }),
      foe && el('span.plate', null, el('b', null, u.name, el('small', null, ` ${u.level}`)), UI.bar('hp', u.hp, u.stats.hp, 'Health'), UI.bar('tough', u.tough, u.toughMax, 'Break gauge'), el('span.affin'), el('span.tags')));
    n.style.setProperty('--scale', u.scale || 1);
    this.nodes.set(u.uid, n);
    this.field.append(n);
    this.place(n, spot);
    if (u.hp <= 0) n.classList.add('ko');
    if (foe) this.drawFoe(u);
    return n;
  }
  place(n, [x, y]) { n.style.setProperty('--x', `${x}%`); n.style.bottom = `${y}%`; n.style.zIndex = String(100 - Math.round(y)); }
  placeFoes() {
    const live = this.b.enemies.filter(e => e.hp > 0), spots = FOE_SPOTS[clamp(live.length, 1, 5)];
    live.forEach((u, i) => { const n = this.nodes.get(u.uid); if (n) this.place(n, spots[i]); else this.addUnit(u, spots[i]); });
  }

  drawToggles() {
    const p = this.state.prefs;
    this.toggles.replaceChildren(
      el('button.chip', { type: 'button', 'aria-pressed': String(p.auto), title: 'Let the party fight for itself (A)', onclick: () => this.setAuto(!p.auto) }, 'Auto'),
      el('button.chip', { type: 'button', 'aria-pressed': String(p.speed === 2), title: 'Double speed (S)', onclick: () => this.setSpeed(p.speed === 2 ? 1 : 2) }, '2× speed'));
  }
  setSpeed(v) { this.state.prefs.speed = v; this.root.style.setProperty('--speed', v); Sound.play('click'); this.drawToggles(); }
  setAuto(v) {
    this.state.prefs.auto = v;
    Sound.play('click');
    this.drawToggles();
    if (v && this.pending) this.resolve(this.b.autoAction(this.actor));
  }

  drawTimeline(preview = null) {
    const list = this.b.timeline(11, this.pending ? this.actor : null, preview || 1);
    this.time.replaceChildren(...list.map((x, i) => el('li', { class: `${x.unit.side}${i === 0 ? ' first' : ''}${preview && i && x.unit === this.actor ? ' moved' : ''}${x.unit.uid === this.hover ? ' hot' : ''}`, title: x.unit.name }, el('span.face', { html: spriteSVG(x.unit.sprite, x.unit.name) }))));
  }
  drawParty() {
    this.party.replaceChildren(...this.b.heroes.map(u => {
      const card = el('button.pcard', { type: 'button', class: `${u.hp <= 0 ? 'down' : ''}${this.actor === u ? ' active' : ''}`, 'data-uid': u.uid, tabindex: -1, onclick: () => this.clickUnit(u), onpointerenter: onHover(() => this.hoverUnit(u)), onfocus: () => this.hoverUnit(u), ...this.holdable(() => this.inspect(u)) },
        UI.face(u.sprite, u.name), el('span.pmain', null, el('b', null, u.name, el('span.tags')), el('span.pbar', null, UI.bar('hp', u.hp, u.stats.hp, 'Health'), el('i.num')), el('span.pbar', null, UI.bar('mp', u.mp, u.stats.mp, 'Focus'), el('i.num'))));
      return card;
    }));
    this.b.heroes.forEach(u => this.sync(this.b.snap(u)));
    this.markTargets();
  }

  /** Paint a unit from an event snapshot, so bars move in step with the animation. */
  sync(s) {
    if (!s) return;
    const u = this.b.get(s.uid), n = this.nodes.get(s.uid);
    if (!u) return;
    const tags = s.statuses.map(({ id, turns }) => el('i.tag', { class: STATUS[id].good ? 'good' : 'bad', title: `${STATUS[id].name}: ${STATUS[id].desc} (${turns} turn${turns === 1 ? '' : 's'})` }, STATUS[id].name));
    const width = (root, kind, v, max) => { const i = root?.querySelector(`.bar.${kind} i`); if (i) i.style.width = `${clamp(v / Math.max(1, max), 0, 1) * 100}%`; };
    if (u.side === 'hero') {
      const c = this.party.querySelector(`[data-uid="${s.uid}"]`);
      if (!c) return;
      width(c, 'hp', s.hp, u.stats.hp); width(c, 'mp', s.mp, u.stats.mp);
      const [hp, mp] = c.querySelectorAll('.num');
      hp.textContent = `${s.hp}${s.shield ? ` +${s.shield}` : ''}`; mp.textContent = s.mp;
      c.classList.toggle('down', s.hp <= 0); c.classList.toggle('low', s.hp > 0 && s.hp < u.stats.hp * 0.3); c.classList.toggle('shielded', s.shield > 0);
      c.querySelector('.tags').replaceChildren(...tags);
    } else {
      width(n, 'hp', s.hp, u.stats.hp); width(n, 'tough', s.broken ? 0 : s.tough, u.toughMax);
      n?.querySelector('.tags')?.replaceChildren(...tags);
    }
    n?.classList.toggle('broken', !!s.broken);
    n?.classList.toggle('shielded', s.shield > 0);
  }

  drawFoe(u) {
    const n = this.nodes.get(u.uid);
    if (!n) return;
    const known = this.state.bestiary[u.ref].known, weak = u.weak.filter(e => known.includes(e));
    n.querySelector('.affin').replaceChildren(...weak.map(UI.elem), ...u.weak.filter(e => !known.includes(e)).map(() => el('span.elem.unknown', { title: 'Undiscovered weakness' }, '?')));
    const box = n.querySelector('.intent'), i = u.intent;
    if (!i || u.hp <= 0 || u.broken) { box.replaceChildren(); box.hidden = true; return; }
    box.hidden = false;
    const a = i.ability, t = i.target && this.b.get(i.target), dmg = this.b.intentDamage(u);
    const who = t ? t.name : { enemies: 'Everyone', random: 'At random', self: 'Itself', allies: 'Its allies' }[a.target] || '';
    const danger = dmg && (t ? dmg > t.hp * 0.45 : this.b.alive(this.b.heroes).some(h => dmg > h.hp * 0.45));
    box.className = `intent${danger ? ' danger' : ''}${a.power ? '' : ' calm'}`;
    box.title = `${u.name} will use ${a.name}`;
    box.innerHTML = icon(a.summon ? 'summon' : a.power ? this.b.elementOf(u, a) : INTENT_ICON[a.kind] || 'essence', a.power ? ELEMENTS[this.b.elementOf(u, a)].color : undefined);
    box.append(el('span', null, el('b', null, dmg ? `${a.name} ${dmg}` : a.name), el('small', null, a.target === 'random' && a.hits > 1 ? `${who}, ${a.hits} hits` : who)));
  }
  drawFoes() { this.b.enemies.forEach(u => this.drawFoe(u)); }

  /* ── Playing events ── */

  pop(uid, text, cls = '') {
    const n = this.nodes.get(uid);
    if (!n) return;
    const a = n.querySelector('.body').getBoundingClientRect(), f = this.fx.getBoundingClientRect();
    const p = el('span.pop', { class: cls, style: `left:${a.left - f.left + a.width / 2 + (Math.random() * 30 - 15)}px;top:${a.top - f.top + a.height * 0.3 + (Math.random() * 20 - 10)}px` }, text);
    this.fx.append(p);
    setTimeout(() => p.remove(), 1100 / this.speed);
  }
  flash(uid, color) {
    const n = this.nodes.get(uid);
    if (!n) return;
    const a = n.querySelector('.body').getBoundingClientRect(), f = this.fx.getBoundingClientRect(), size = Math.max(a.width, a.height) * 1.25;
    const s = el('span.burst', { style: `--c:${color};left:${a.left - f.left + a.width / 2}px;top:${a.top - f.top + a.height / 2}px;width:${size}px;height:${size}px` });
    this.fx.append(s);
    setTimeout(() => s.remove(), 500 / this.speed);
  }
  anim(uid, frames, ms) {
    const body = this.nodes.get(uid)?.querySelector('.body');
    if (body && !this.calm) body.animate(frames, { duration: ms / this.speed, easing: 'ease-out' });
  }
  shake(px = 6) {
    if (this.calm || !Game.prefs.shake) return;
    this.field.animate([{ transform: 'none' }, { transform: `translate(${px}px,${-px / 2}px)` }, { transform: `translate(${-px}px,${px / 2}px)` }, { transform: 'none' }], { duration: 220 / this.speed });
  }
  say(text, ms = 900) { this.banner.textContent = text; this.banner.classList.add('show'); clearTimeout(this.sayTimer); this.sayTimer = setTimeout(() => this.banner.classList.remove('show'), ms / this.speed); }

  async play(events) {
    for (let i = 0; i < events.length; i++) {
      if (this.dead) return;
      const e = events[i], next = events[i + 1], dir = this.b.get(e.uid)?.side === 'hero' ? 1 : -1;
      switch (e.t) {
        case 'turn': this.sync(e.unit); break;
        case 'use': {
          if (!e.basic) this.say(e.say || e.name, 1000);
          this.anim(e.uid, e.offensive ? [{ transform: 'none' }, { transform: `translateX(${-14 * dir}px)`, offset: 0.35 }, { transform: `translateX(${46 * dir}px)`, offset: 0.6 }, { transform: 'none' }] : [{ transform: 'none' }, { transform: 'translateY(-14px)' }, { transform: 'none' }], 420);
          await this.wait(e.basic ? 190 : 300);
          Sound.play(e.offensive ? e.element || 'phys' : e.item ? 'click' : 'buff');
          break;
        }
        case 'hurt': {
          const c = ELEMENTS[e.element]?.color || '#fff', back = this.b.get(e.unit.uid).side === 'hero' ? -1 : 1;
          this.flash(e.unit.uid, c);
          this.pop(e.unit.uid, e.amount - e.soaked > 0 || !e.soaked ? fmt(e.amount - e.soaked) : 'Blocked', `dmg${e.crit ? ' crit' : ''}${e.aff === 'weak' ? ' weak' : e.aff === 'resist' ? ' soft' : ''}${this.b.get(e.unit.uid).side === 'hero' ? ' ours' : ''}`);
          this.anim(e.unit.uid, [{ transform: 'none', filter: 'brightness(2.4)' }, { transform: `translateX(${10 * back}px)` }, { transform: 'none', filter: 'none' }], 240);
          this.sync(e.unit);
          Sound.play(e.soaked >= e.amount && e.amount ? 'guard' : e.crit ? 'crit' : 'hit');
          if (e.crit) this.shake(5);
          // Hits that land together (one swing, many foes) overlap instead of queueing.
          await this.wait(next?.t === 'hurt' && next.unit.uid !== e.unit.uid ? 70 : e.dot ? 340 : 210);
          break;
        }
        case 'heal': this.pop(e.unit.uid, `+${fmt(e.amount)}`, 'heal'); this.flash(e.unit.uid, '#a9e09a'); this.sync(e.unit); Sound.play('heal'); await this.wait(next?.t === 'heal' ? 90 : 260); break;
        case 'focus': this.pop(e.unit.uid, `+${e.amount} focus`, 'focus'); this.sync(e.unit); await this.wait(180); break;
        case 'shield': this.sync(e.unit); this.pop(e.uid, 'Shielded', 'note'); Sound.play('guard'); await this.wait(140); break;
        case 'miss': this.pop(e.uid, e.text, 'note'); Sound.play('miss'); this.anim(e.uid, [{ transform: 'none' }, { transform: `translateX(${-18 * dir}px)` }, { transform: 'none' }], 260); await this.wait(240); break;
        case 'learn': this.drawFoe(this.b.get(e.uid)); this.pop(e.uid, { weak: `Weak to ${ELEMENTS[e.element].name}`, resist: `Resists ${ELEMENTS[e.element].name}`, immune: 'Immune', absorb: `Absorbs ${ELEMENTS[e.element].name}` }[e.aff], 'learn'); break;
        case 'status': this.sync(e.unit); this.pop(e.uid, STATUS[e.status].name, e.good ? 'note' : 'badnote'); if (next?.t !== 'status') Sound.play(e.good ? 'buff' : 'debuff'); await this.wait(150); break;
        case 'note': if (e.unit) this.sync(e.unit); this.pop(e.uid, e.text, e.good ? 'note' : 'badnote'); await this.wait(280); break;
        case 'break': this.sync(e.unit); this.drawFoe(this.b.get(e.uid)); this.pop(e.uid, 'BREAK', 'break'); this.flash(e.uid, '#f0ab55'); Sound.play('break'); this.shake(9); await this.wait(420); break;
        case 'recover': this.sync(e.unit); this.pop(e.uid, 'Recovers', 'note'); await this.wait(420); break;
        case 'ko': { this.sync(e.unit); this.nodes.get(e.uid)?.classList.add('ko'); Sound.play('ko'); await this.wait(300); break; }
        case 'revive': this.nodes.get(e.uid)?.classList.remove('ko'); this.sync(e.unit); this.pop(e.uid, 'Back on their feet', 'heal'); Sound.play('light'); await this.wait(360); break;
        case 'summon': for (const [id, n] of this.nodes) if (!this.b.get(id)) { n.remove(); this.nodes.delete(id); } this.placeFoes(); this.flash(e.uid, '#c79af2'); Sound.play('dark'); await this.wait(320); break;
        case 'phase': this.sync(e.unit); this.drawFoe(this.b.get(e.uid)); this.shake(12); Sound.play('toll'); this.flash(e.uid, '#e0604f'); if (e.say) this.say(e.say, 2200); await this.wait(e.say ? 1500 : 600); break;
        case 'fled': this.say('You got away'); await this.wait(600); break;
        case 'sync': case 'end': this.sync(e.unit); break;
      }
    }
    if (!this.dead) { this.drawFoes(); this.drawTimeline(); }
  }

  /* ── Choosing an action ── */

  choose(u) {
    if (this.state.prefs.auto) return this.wait(120).then(() => this.b.autoAction(u));
    return new Promise(resolve => { this.pending = resolve; this.picking = null; this.menu = 'main'; this.drawTimeline(); this.drawCommands(); });
  }
  resolve(action) {
    const done = this.pending;
    this.pending = null; this.picking = null;
    this.cmd.replaceChildren();
    this.markTargets();
    done?.(action);
  }

  drawCommands() {
    const u = this.actor, o = this.b.options(u);
    this.hint = el('p.hint', { 'aria-live': 'polite' });
    let n = 0;
    const button = (label, sub, a, action, { why = null, ico, color, cls = '' } = {}) => {
      const key = ++n <= 10 ? String(n % 10) : null;
      const show = () => { this.hint.replaceChildren(el('b', null, label), ` ${a ? a.desc : ''} `, el('span.dim', null, why || (a ? abilityMeta({ ...a, cost: 0 }) : ''))); if (a && !why) this.drawTimeline(a.delay || 1); };
      return el('button.cmd', { type: 'button', class: cls, 'data-key': key, 'aria-disabled': String(!!why), onpointerenter: onHover(show), onfocus: show, ...this.holdable(show),
        onclick: () => { if (this.wasHeld()) return; if (why) { Sound.play('error'); show(); return; } Sound.play('click'); if (typeof action === 'function') action(); else this.pick(a, action); } },
        el('span.slot-ico', { html: icon(ico, color) }), el('span.cmd-main', null, el('b', null, label), sub && el('small', null, sub)), key && el('kbd', null, key));
    };
    let body;
    if (this.menu === 'items') {
      const list = o.items.map(id => { const d = Data.ITEMS[id]; return button(d.name, `×${Inv.count(this.state, id)}`, { kind: 'support', delay: 0.85, ...d.use, name: d.name, desc: d.desc }, { type: 'item', id }, { ico: d.icon }); });
      body = [el('div.cmds', null, list.length ? list : el('p.empty', null, 'Your bag is empty.')), el('div.cmd-side', null, button('Back', null, null, () => { this.menu = 'main'; this.drawCommands(); }, { ico: 'run' }))];
    } else {
      const we = u.stats.element;
      body = [el('div.cmds', null,
        button('Attack', we === 'phys' ? 'Restores focus' : `${ELEMENTS[we].name}, restores focus`, o.attack, { type: 'attack' }, { ico: we, color: ELEMENTS[we].color }),
        o.abilities.map(({ a, cost, why }) => button(a.name, why || (cost ? `${cost} focus` : 'Free'), a, { type: 'ability', id: a.id }, { why, ico: a.icon || a.element || 'essence', color: ELEMENTS[a.element]?.color }))),
      el('div.cmd-side', null,
        button('Guard', 'Halve damage', o.guard, { type: 'guard' }, { ico: 'shield' }),
        button('Items', `${o.items.length} kind${o.items.length === 1 ? '' : 's'}`, { desc: 'Use something from your bag.' }, () => { this.menu = 'items'; this.drawCommands(); }, { ico: 'potion', why: o.items.length ? null : 'Nothing to use' }),
        button('Flee', this.b.canFlee ? 'Try to escape' : 'No way out', { desc: 'Leave the battle. No spoils.' }, () => this.resolve({ type: 'flee' }), { ico: 'run', why: this.b.canFlee ? null : 'There is no escape' }))];
    }
    this.cmd.replaceChildren(el('div.cmd-head', null, el('b', null, u.name), this.hint), ...body);
    this.markTargets();
    if (!isTouch()) this.cmd.querySelector('.cmd')?.focus({ preventScroll: true });
    if (isTouch() && !this.state.flags.holdTip) { this.state.flags.holdTip = true; UI.toast('Tip: press and hold a command, a hero or a foe to read about it.'); }
  }

  pick(a, action) {
    if (!['enemy', 'ally'].includes(a.target)) { this.resolve(action); return; }
    const pool = a.target === 'enemy' ? this.b.alive(this.b.enemies) : this.b.heroes.filter(h => a.revive ? h.hp <= 0 || a.healPct || a.heal : h.hp > 0);
    if (!pool.length) { Sound.play('error'); this.hint.textContent = 'There is no one to use that on.'; return; }
    if (pool.length === 1) { this.resolve({ ...action, target: pool[0].uid }); return; }
    // Start on the most likely choice: a broken foe, one weak to this, or the ally who needs it most.
    const e = this.b.elementOf(this.actor, a);
    const rank = t => a.target === 'enemy' ? (t.broken ? 4 : 0) + (t.weak.includes(e) && this.b.known(t, e) ? 2 : 0) + (1 - t.hp / t.stats.hp) : 1 - t.hp / t.stats.hp;
    this.picking = { a, action, ids: pool.map(t => t.uid), at: pool.indexOf([...pool].sort((x, y) => rank(y) - rank(x))[0]) };
    this.showPick();
  }
  showPick() {
    const { a, ids, at } = this.picking, t = this.b.get(ids[at]);
    let text = `${a.name} on ${t.name}`;
    if (a.power && t.side === 'enemy') {
      const e = this.b.elementOf(this.actor, a), d = this.b.estimate(this.actor, t, a, false) * (a.hits || 1);
      text += `: about ${fmt(Math.max(0, d))}`;
      if (this.b.known(t, e)) text += { weak: ', weak to it', resist: ', resists it', immune: ', immune', absorb: ', absorbs it', even: '' }[this.b.affinity(t, e)];
    }
    this.cmd.replaceChildren(el('div.cmd-head.picking', null, el('b', null, text), el('p.hint', null, isTouch() ? `${a.desc} Tap a target.` : 'Click a target, or use the arrow keys and Enter.')),
      el('div.cmds', null, ids.map((id, i) => el('button.cmd', { type: 'button', 'aria-pressed': String(i === at), onclick: () => this.confirmPick(i), onpointerenter: onHover(() => { if (this.picking && this.picking.at !== i) { this.picking.at = i; this.showPick(); } }) }, el('span.cmd-main', null, el('b', null, this.b.get(id).name), el('small', null, pct(this.b.get(id).hp / this.b.get(id).stats.hp)))))),
      el('div.cmd-side', null, UI.btn('Back', () => this.cancelPick(), { sound: 'back' })));
    this.markTargets();
    this.cmd.querySelectorAll('.cmd')[at]?.focus({ preventScroll: true });
    this.drawTimeline(a.delay || 1);
  }
  confirmPick(i = this.picking.at) { const p = this.picking; Sound.play('click'); this.resolve({ ...p.action, target: p.ids[i] }); }
  cancelPick() { this.picking = null; this.drawTimeline(); this.drawCommands(); }
  markTargets() {
    const p = this.picking;
    for (const [id, n] of this.nodes) { n.classList.toggle('can', !!p?.ids.includes(id)); n.classList.toggle('aim', !!p && p.ids[p.at] === id); n.classList.toggle('acting', !!this.pending && this.actor?.uid === id); }
    this.party.querySelectorAll('.pcard').forEach(c => { c.classList.toggle('aim', !!p && p.ids[p.at] === c.dataset.uid); c.classList.toggle('active', this.actor?.uid === c.dataset.uid); });
  }
  /** Press and hold to read about something without using it: the touch answer to hovering. */
  holdable(show) {
    const stop = () => clearTimeout(this.holdTimer);
    return {
      onpointerdown: e => { this.held = false; if (e.pointerType === 'mouse') return; stop(); this.holdTimer = setTimeout(() => { this.held = true; show(); }, 380); },
      onpointerup: stop, onpointercancel: stop, onpointerleave: stop
    };
  }
  wasHeld() { const h = this.held; this.held = false; return h; }
  inspect(u) {
    if (!this.hint?.isConnected) return;
    const st = Object.entries(u.statuses).map(([id, s]) => `${STATUS[id].name}: ${STATUS[id].desc.toLowerCase()}, ${s.turns} turn${s.turns === 1 ? '' : 's'}`), i = u.intent;
    this.hint.replaceChildren(el('b', null, u.name), ` ${fmt(u.hp)} of ${fmt(u.stats.hp)} health. `, u.broken ? 'Broken: takes half again as much damage. ' : '', i ? `Next: ${i.ability.name}. ` : '', st.join('. '));
  }
  clickUnit(u) {
    if (this.wasHeld()) return;
    const i = this.picking?.ids.indexOf(u.uid) ?? -1;
    if (i >= 0) this.confirmPick(i);
    else if (this.pending && !this.picking && u.side === 'enemy' && u.hp > 0) { Sound.play('click'); this.resolve({ type: 'attack', target: u.uid }); } // clicking a foe is a quick attack
  }
  hoverUnit(u) {
    if (this.hover !== u.uid) { this.hover = u.uid; this.time.querySelectorAll('li').forEach(li => li.classList.toggle('hot', li.title === u.name)); }
    const i = this.picking?.ids.indexOf(u.uid) ?? -1;
    if (i >= 0 && i !== this.picking.at) { this.picking.at = i; this.showPick(); }
  }
  onKey(e) {
    if (UI.busy() || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'a') { this.setAuto(!this.state.prefs.auto); return; }
    if (k === 's') { this.setSpeed(this.speed === 2 ? 1 : 2); return; }
    if (!this.pending) return;
    if (this.picking) {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[k], len = this.picking.ids.length;
      if (step) { e.preventDefault(); this.picking.at = (this.picking.at + step + len) % len; this.showPick(); }
      else if (k === 'Escape' || k === 'Backspace') { e.preventDefault(); Sound.play('back'); this.cancelPick(); }
      return;
    }
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[k];
    if (dir) { e.preventDefault(); spatialNav(this.cmd, dir); }
    else if (/^\d$/.test(k)) this.cmd.querySelector(`[data-key="${k}"]`)?.click();
    else if (k === 'Escape' && this.menu === 'items') { this.menu = 'main'; this.drawCommands(); }
  }

  /* ── Main loop ── */

  async loop() {
    const b = this.b, first = b.enemies.find(e => e.boss) || b.enemies[0];
    this.root.style.setProperty('--speed', this.speed);
    this.say({ party: 'You catch them off guard', foes: 'Ambush!' }[this.opts.ambush] || (this.opts.boss ? first.name : ''), 1200);
    if (!this.opts.boss && !this.opts.ambush) this.banner.classList.remove('show');
    await this.wait(this.opts.boss ? 1100 : 500);
    while (!b.over && !this.dead) {
      const { unit, skip, events } = b.begin();
      this.actor = unit;
      this.markTargets();
      await this.play(events);
      if (skip || b.over) continue;
      if (unit.side === 'enemy') { this.nodes.get(unit.uid)?.classList.add('acting'); await this.wait(240); }
      const action = unit.side === 'hero' ? await this.choose(unit) : b.enemyAction(unit);
      this.nodes.get(unit.uid)?.classList.remove('acting');
      const events2 = b.act(unit, action);
      this.actor = null;
      await this.play(events2);
      this.markTargets();
    }
    await this.wait(450);
    return b.over;
  }
}

/* ════════════════════════ 6. After the battle ════════════════════════ */

function showSpoils(state, loot, rows) {
  return new Promise(resolve => {
    const entry = UI.open({
      cls: 'small', label: 'Victory', onClose: resolve,
      render: () => el('div.card.victory', null, el('h1', null, 'Victory'),
        el('div.row', null, el('b', null, `${fmt(loot.xp)} experience`), UI.money(loot.gold)),
        el('div.xpgrid', null, rows.map(({ hero, from, to, learned }) => {
          const cap = to >= TUNING.levelCap;
          return el('div.xprow', null, UI.face(Data.CLASSES[hero.classId].sprite, hero.name), el('div', null, el('b', null, hero.name, to > from ? el('em.up', null, ` Level ${to}!`) : el('small', null, ` Level ${to}`)),
            UI.bar('xp', cap ? 1 : hero.xp, cap ? 1 : TUNING.xpToNext(hero.level), 'Experience'), learned.map(id => el('small.up', null, `Learned ${Data.ABILITIES[id].name}`)))); })),
        (loot.gear.length || Object.keys(loot.items).length) ? el('ul.loot', null,
          loot.gear.map(g => el('li', { style: `color:${RARITY[g.rarity].color}` }, el('span', { html: icon(Data.ITEMS[g.id].icon) }), `${RARITY[g.rarity].name} ${gearName(g)}`)),
          Object.entries(loot.items).map(([id, n]) => el('li', null, el('span', { html: icon(Data.ITEMS[id].icon) }), `${Data.ITEMS[id].name}${n > 1 ? ` ×${n}` : ''}`))) : null,
        el('div.row.end', null, UI.btn('Continue', () => UI.close(entry), { class: 'primary', 'data-first': true })))
    });
    // While grinding on auto, the results close themselves unless someone levelled up.
    if (state.prefs.auto && !rows.some(r => r.to > r.from)) setTimeout(() => UI.close(entry), 1400 / state.prefs.speed);
  });
}

export const Combat = {
  Battle,
  /** Fights until there is a result. Losing offers another try from the moment the battle began. */
  async run(state, opts, root) {
    const before = clone({ party: state.party, items: state.items });
    for (;;) {
      const battle = new Battle(state, opts), view = new CombatView(battle, state, opts, root);
      view.mount();
      const result = await view.loop();
      battle.settle();
      if (result === 'win') {
        const loot = battle.spoils();
        state.gold += loot.gold;
        const rows = state.party.map(hero => ({ hero, ...gainXp(state, hero, loot.xp) }));
        loot.gear.forEach(g => state.gear.push(g));
        for (const [id, n] of Object.entries(loot.items)) Inv.add(state, id, n);
        view.drawParty();
        Sound.play(rows.some(r => r.to > r.from) ? 'level' : 'victory');
        await showSpoils(state, loot, rows);
        view.unmount();
        return { result, defeated: battle.defeated, loot };
      }
      if (result === 'flee') { view.unmount(); return { result, defeated: [] }; }
      Sound.play('defeat');
      const again = await UI.dialogue({ lines: ['The party has fallen. Try the battle again from the start, or wake at the last shrine you rested at?'], choices: [{ label: 'Try again', value: 'again' }, { label: 'Wake at the shrine', value: 'shrine' }] });
      view.unmount();
      if (again !== 'again') return { result: 'lose', defeated: [] };
      state.prefs.auto = false; // auto just lost this fight, so hand the choices back
      const copy = clone(before);
      state.party.splice(0, state.party.length, ...copy.party);
      state.items = copy.items;
    }
  }
};
