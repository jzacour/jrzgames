/**
 * entities.js: the four heroes, every ability, and every creature.
 */

/* ════════ Pace ════════ */

/** Set by simulating whole campaigns: see "How it was balanced" in README.md. */
export const TUNING = {
  xpToNext: L => Math.floor(95 * L ** 1.72 + 20 * L),
  foe: {
    hp: L => 48 + 25 * L + 3.4 * L * L,
    power: L => 12 + 5.6 * L + 0.24 * L * L,
    guard: L => 5 + 3 * L,
    speed: L => 9.5 + 0.62 * L
  }
};

/* ════════ Heroes ════════ */

/** Skill trees: three branches (columns), four steps each. The last step of a branch is a single strong point. */
const tree = (prefix, branches) => branches.flatMap((steps, col) => steps.map(([name, desc, effects, max = 3], row) => ({
  id: `${prefix}${col}${row}`, name, desc, effects, max, col, row, requires: row ? `${prefix}${col}${row - 1}` : undefined
})));

export const CLASSES = {
  warden: {
    name: 'Warden', heroName: 'Brann', role: 'Tank. Draws attacks and cracks stances.', desc: 'Holds the line and breaks theirs.',
    sprite: { c1: '#5f86a8', c2: '#33506b', c3: '#e0b45a', head: 'helm', weapon: 'shield' },
    base: { hp: 138, mp: 30, atk: 13, mag: 8, def: 13, res: 9, spd: 9, crit: 0.05 },
    growth: { hp: 27, mp: 2.6, atk: 2.8, mag: 1.2, def: 2.9, res: 2, spd: 0.45 },
    abilities: ['bash', 'standhere', 'bronzewall', 'groundbell', 'oath', 'lasttoll'],
    startGear: { weapon: 'w_gatekeeper', armor: 'a_ring' },
    tree: tree('w', [
      [['Thick Skin', '+5% health per point', { hpPct: 0.05 }], ['Shieldwork', '+6% defence per point', { defPct: 0.06 }], ['Unbowed', '+4% resistance, +8% effect resistance', { resPct: 0.04, statusRes: 0.08 }], ['Stand Again', 'Once per battle, survive a fatal blow with 40% health', { revive: 0.4 }, 1]],
      [['Heavy Hand', '+10% break damage per point', { breakPct: 0.1 }], ['Follow Through', '+10% damage to broken foes per point', { dmgBroken: 0.1 }], ['Iron Arm', '+5% attack per point', { atkPct: 0.05 }], ['Bellbreaker', '+30% break damage', { breakPct: 0.3 }, 1]],
      [['Deep Guard', 'Guard is 5% stronger per point', { guardPct: 0.05 }], ['Riposte', '8% chance to counter per point', { counter: 0.08 }], ['Second Wind', '1.5% health back each turn per point', { hpRegen: 0.015 }], ['First to the Gate', 'Begin battles with a shield worth 20% health', { startShield: 0.2 }, 1]]
    ])
  },
  cantor: {
    name: 'Cantor', heroName: 'Ilse', role: 'Healer. Mends, shields and lifts the party.', desc: 'Sings wounds shut.',
    sprite: { c1: '#e8dcc0', c2: '#8c5a78', c3: '#f0c868', head: 'long', hair: '#8b3f2a', weapon: 'mace' },
    base: { hp: 96, mp: 48, atk: 8, mag: 14, def: 8, res: 12, spd: 10, crit: 0.05 },
    growth: { hp: 18, mp: 4.6, atk: 1.4, mag: 2.9, def: 1.8, res: 2.6, spd: 0.5 },
    abilities: ['mend', 'clearnote', 'eveninghymn', 'fullchorus', 'unmake', 'risenow'],
    startGear: { weapon: 'c_handbell', armor: 'l_quilt' },
    tree: tree('c', [
      [['Warm Voice', '+7% healing per point', { healPct: 0.07 }], ['Long Breath', '+6% focus per point', { mpPct: 0.06 }], ['Harmony', '+12% shield strength per point', { shieldPct: 0.12 }], ['Perfect Pitch', '+20% healing', { healPct: 0.2 }, 1]],
      [['Bright Note', '+8% Light damage per point', { dmg_light: 0.08 }], ['Scholar', '+5% magic per point', { magPct: 0.05 }], ['Resonance', '+10% break damage per point', { breakPct: 0.1 }], ['Dawnsinger', '+20% magic damage', { spellPct: 0.2 }, 1]],
      [['Light Feet', '+3% speed per point', { spdPct: 0.03 }], ['Quiet Mind', '1% focus back each turn per point', { mpRegen: 0.01 }], ['Poise', '+4% health, +10% effect resistance', { hpPct: 0.04, statusRes: 0.1 }], ['Economy', 'Abilities cost 20% less focus', { costCut: 0.2 }, 1]]
    ])
  },
  storm: {
    name: 'Stormwright', heroName: 'Teo', role: 'Caster. Holds four elements.', desc: 'Argues with the weather and wins.',
    sprite: { c1: '#6a4f9a', c2: '#33285a', c3: '#ffb54d', head: 'hat', weapon: 'staff', skin: '#8d5b3e' },
    base: { hp: 86, mp: 54, atk: 7, mag: 16, def: 7, res: 11, spd: 10, crit: 0.05 },
    growth: { hp: 15.5, mp: 5, atk: 1.1, mag: 3.3, def: 1.5, res: 2.3, spd: 0.5 },
    abilities: ['firebolt', 'icicle', 'chainbolt', 'stonefall', 'wildfire', 'eyeofstorm'],
    startGear: { weapon: 's_ash', armor: 'l_quilt' },
    tree: tree('s', [
      [['Kindling', '+7% Fire damage per point', { dmg_fire: 0.07 }], ['Cold Front', '+7% Frost damage per point', { dmg_frost: 0.07 }], ['Static', '+7% Storm damage per point', { dmg_storm: 0.07 }], ['Tempest Born', '+18% magic damage', { spellPct: 0.18 }, 1]],
      [['Focused Mind', '+5% magic per point', { magPct: 0.05 }], ['Lingering', '+12% effect chance per point', { statusChance: 0.12 }], ['Cracks in Stone', '+10% break damage per point', { breakPct: 0.1 }], ['Killing Weather', '+35% damage to broken foes', { dmgBroken: 0.35 }, 1]],
      [['Reserves', '+7% focus per point', { mpPct: 0.07 }], ['Tailwind', '+3% speed per point', { spdPct: 0.03 }], ['Warded', '+5% health and resistance per point', { hpPct: 0.05, resPct: 0.05 }], ['Eye of Calm', '4% focus back each turn', { mpRegen: 0.04 }, 1]]
    ])
  },
  reaver: {
    name: 'Reaver', heroName: 'Kestrel', role: 'Striker. Fast, sharp, best against broken foes.', desc: 'Finds the gap, goes through it.',
    sprite: { c1: '#8f3f3c', c2: '#3c2830', c3: '#d8b070', head: 'hood', weapon: 'dagger' },
    base: { hp: 106, mp: 34, atk: 15, mag: 7, def: 9, res: 8, spd: 13, crit: 0.12 },
    growth: { hp: 20, mp: 3, atk: 3.2, mag: 1, def: 2, res: 1.7, spd: 0.62 },
    abilities: ['twincut', 'venomedge', 'duskstep', 'flurry', 'coup', 'redstorm'],
    startGear: { weapon: 'r_twin', armor: 'a_ring' },
    tree: tree('r', [
      [['Sharp Edge', '+5% attack per point', { atkPct: 0.05 }], ['Eye for Gaps', '+3% critical chance per point', { critAdd: 0.03 }], ['Cruelty', '+12% critical damage per point', { critDmg: 0.12 }], ['Executioner', '+40% damage to broken foes', { dmgBroken: 0.4 }, 1]],
      [['Quick', '+3% speed per point', { spdPct: 0.03 }], ['Slippery', '4% chance to evade per point', { evade: 0.04 }], ['Head Start', 'First turn comes 15% sooner per point', { headStart: 0.15 }], ['Blur', '+8% evade, +6% speed', { evade: 0.08, spdPct: 0.06 }, 1]],
      [['Bloodied', '+8% damage below half health per point', { dmgLowHp: 0.08 }], ['Leech', '2% of damage returns as health per point', { lifesteal: 0.02 }], ['Scavenger', '+8% item drops, +6% gold per point', { dropPct: 0.08, goldPct: 0.06 }], ['Too Fast to Die', 'Once per battle, survive a fatal blow with 30% health', { revive: 0.3 }, 1]]
    ])
  }
};

/* ════════ Hero abilities ════════ */

const heroAbilities = {
  // Warden
  bash: { name: 'Shield Bash', desc: 'A blow that cracks a foe’s stance.', kind: 'phys', target: 'enemy', power: 1.1, break: 32, cost: 5 },
  standhere: { name: 'Stand Here', desc: 'Every single-target attack comes to you. Raises defence.', icon: 'shield', kind: 'support', target: 'self', cost: 5, delay: 0.7, effects: [{ status: 'taunt', turns: 3 }, { status: 'defUp', turns: 3 }] },
  bronzewall: { name: 'Bronze Wall', desc: 'Shields the whole party.', icon: 'shield', kind: 'support', target: 'allies', shield: 1.7, shieldStat: 'def', cost: 12, cooldown: 2, learn: 4 },
  groundbell: { name: 'Groundbell', desc: 'Earth shakes under every foe. May slow them.', kind: 'phys', element: 'earth', target: 'enemies', power: 1.05, break: 20, cost: 13, effects: [{ status: 'slow', chance: 0.4 }], learn: 7 },
  oath: { name: 'Oath of the Gate', desc: 'Raises the party’s attack and magic, and you strike back when hit.', icon: 'bell', kind: 'support', target: 'allies', cost: 15, cooldown: 3, effects: [{ status: 'atkUp', turns: 3 }, { status: 'magUp', turns: 3 }, { status: 'counter', turns: 3, to: 'self' }], learn: 11 },
  lasttoll: { name: 'Last Toll', desc: 'Everything behind one swing. Slow, and shatters stances.', kind: 'phys', target: 'enemy', power: 3, break: 80, cost: 22, delay: 1.35, cooldown: 2, learn: 15 },
  // Cantor
  mend: { name: 'Mend', desc: 'Heals one ally.', icon: 'heart', kind: 'support', target: 'ally', heal: 2.3, healPct: 0.08, cost: 6 },
  clearnote: { name: 'Clear Note', desc: 'A bright, piercing tone. Light damage.', kind: 'mag', element: 'light', target: 'enemy', power: 1.3, break: 24, cost: 5 },
  eveninghymn: { name: 'Evening Hymn', desc: 'The party mends each turn and defends better.', icon: 'charm', kind: 'support', target: 'allies', cost: 13, cooldown: 2, effects: [{ status: 'regen', turns: 3 }, { status: 'defUp', turns: 3, power: 0.25 }], learn: 4 },
  fullchorus: { name: 'Full Chorus', desc: 'Heals everyone.', icon: 'heart', kind: 'support', target: 'allies', heal: 1.6, healPct: 0.08, cost: 17, learn: 7 },
  unmake: { name: 'Unmake', desc: 'Strips a foe’s blessings and leaves it exposed and marked.', element: 'light', kind: 'mag', target: 'enemy', power: 1.4, break: 30, dispel: true, cost: 14, effects: [{ status: 'defDown', turns: 3 }, { status: 'mark', turns: 3 }], learn: 11 },
  risenow: { name: 'Rise Now', desc: 'Brings a fallen ally back with most of their health.', icon: 'light', kind: 'support', target: 'ally', revive: 0.7, cost: 26, learn: 9 },
  // Stormwright
  firebolt: { name: 'Firebolt', desc: 'Fire damage. May leave a burn.', kind: 'mag', element: 'fire', target: 'enemy', power: 1.45, break: 26, cost: 6, effects: [{ status: 'burn', chance: 0.4 }] },
  icicle: { name: 'Icicle', desc: 'Frost damage. May slow.', kind: 'mag', element: 'frost', target: 'enemy', power: 1.35, break: 26, cost: 6, effects: [{ status: 'slow', chance: 0.5 }] },
  chainbolt: { name: 'Chain Bolt', desc: 'Storm damage to all foes. May shock them, so they break sooner.', kind: 'mag', element: 'storm', target: 'enemies', power: 1, break: 18, cost: 12, effects: [{ status: 'shock', chance: 0.35 }], learn: 4 },
  stonefall: { name: 'Stonefall', desc: 'Four rocks, landing where they like. Earth damage.', kind: 'mag', element: 'earth', target: 'random', hits: 4, power: 0.75, break: 13, cost: 13, learn: 7 },
  wildfire: { name: 'Wildfire', desc: 'Fire takes the whole field. Often burns.', kind: 'mag', element: 'fire', target: 'enemies', power: 1.6, break: 26, cost: 22, effects: [{ status: 'burn', chance: 0.6 }], learn: 11 },
  eyeofstorm: { name: 'Eye of the Storm', desc: 'The sky comes down. Slow, vast Storm damage.', kind: 'mag', element: 'storm', target: 'enemies', power: 2.6, break: 40, cost: 38, delay: 1.35, cooldown: 2, learn: 15 },
  // Reaver
  twincut: { name: 'Twin Cut', desc: 'Two quick cuts.', kind: 'phys', target: 'enemy', hits: 2, power: 0.72, break: 13, cost: 4 },
  venomedge: { name: 'Venom Edge', desc: 'Earth damage and poison.', kind: 'phys', element: 'earth', target: 'enemy', power: 1, break: 20, cost: 6, effects: [{ status: 'poison', turns: 3, chance: 0.85 }] },
  duskstep: { name: 'Duskstep', desc: 'A Dark strike from behind that pushes the foe’s turn back.', kind: 'phys', element: 'dark', target: 'enemy', power: 1.25, break: 26, push: 0.45, cost: 9, learn: 4 },
  flurry: { name: 'Flurry', desc: 'Five cuts at random foes.', kind: 'phys', target: 'random', hits: 5, power: 0.56, break: 9, cost: 12, learn: 7 },
  coup: { name: 'Coup de Grâce', desc: 'Twice as strong against broken foes.', kind: 'phys', target: 'enemy', power: 1.8, break: 16, bonus: { broken: true, mult: 2 }, cost: 14, cooldown: 1, learn: 11 },
  redstorm: { name: 'Red Storm', desc: 'Cuts every foe twice. They bleed.', kind: 'phys', target: 'enemies', hits: 2, power: 0.95, break: 14, cost: 26, cooldown: 2, effects: [{ status: 'bleed', chance: 0.7 }], learn: 15 }
};

/* ════════ Creature abilities ════════ */

const hit = (name, power, x = {}) => ({ name, desc: '', kind: 'phys', target: 'enemy', power, ...x });
const spell = (name, element, power, x = {}) => ({ name, desc: '', kind: 'mag', element, target: 'enemy', power, ...x });
const wide = { target: 'enemies' }, fx = (status, chance = 1, turns = 2, x = {}) => ({ status, chance, turns, ...x });
const boon = (name, target, effects, x = {}) => ({ name, desc: '', kind: 'support', target, effects, cooldown: 3, ...x });

const foeAbilities = {
  bite: hit('Bite', 1.15), rend: hit('Rend', 1, { effects: [fx('bleed', 0.45)] }), peck: hit('Peck', 0.6, { hits: 2 }), ram: hit('Ram', 1.6, { delay: 1.3, cooldown: 1 }), claw: hit('Claw', 1.25),
  sting: hit('Sting', 0.9, { element: 'earth', effects: [fx('poison', 0.55, 3)] }), swarm: hit('Swarm', 0.4, { target: 'random', hits: 4 }), howl: boon('Howl', 'allies', [fx('atkUp', 1, 3)]), curl: boon('Curl Up', 'self', [fx('defUp', 1, 3)]),
  spores: spell('Spores', 'earth', 0.55, { ...wide, cooldown: 2, effects: [fx('blind', 0.35)] }), lash: hit('Vine Lash', 1.2, { element: 'earth', effects: [fx('slow', 0.35)] }), pebbles: hit('Thrown Rocks', 0.55, { target: 'random', hits: 3 }), cutpurse: hit('Cheap Shot', 1.3, { effects: [fx('defDown', 0.4)] }),
  slimespit: spell('Slime Spit', 'earth', 1.05, { effects: [fx('slow', 0.4)] }), engulf: hit('Engulf', 1.35, { cooldown: 1, lifesteal: 0.5 }), wail: spell('Wail', 'dark', 0.6, { ...wide, cooldown: 2, effects: [fx('atkDown', 0.35)] }), coldhand: spell('Cold Hand', 'frost', 1.2, { effects: [fx('slow', 0.3)] }),
  snaplash: hit('Tail Lash', 1.25), jolt: spell('Jolt', 'storm', 1.15, { effects: [fx('shock', 0.4)] }), spit: spell('Venom Spit', 'earth', 0.95, { effects: [fx('poison', 0.6, 3)] }), croak: boon('Deep Croak', 'allies', [fx('regen', 1, 3)]), tongue: hit('Tongue', 0.9, { push: 0.3 }), dirge: { name: 'Dirge', desc: '', kind: 'support', target: 'ally', heal: 1.5, cooldown: 2 },
  icebreath: spell('Ice Breath', 'frost', 0.75, { ...wide, cooldown: 2, effects: [fx('slow', 0.35)] }), avalanche: spell('Rockslide', 'earth', 0.8, { ...wide, cooldown: 2 }), slam: hit('Slam', 1.5, { delay: 1.2, effects: [fx('stun', 0.2, 1)] }), cleave: hit('Cleave', 0.8, { ...wide, cooldown: 1 }), warcry: boon('War Cry', 'allies', [fx('atkUp', 1, 3), fx('spdUp', 1, 2)]), frostbolt: spell('Frostbolt', 'frost', 1.35), cinder: spell('Cinder Spit', 'fire', 1.25, { effects: [fx('burn', 0.4)] }), dive: hit('Dive', 1.55, { delay: 1.2, cooldown: 1 }),
  glasscut: hit('Glass Claws', 0.65, { hits: 2, effects: [fx('bleed', 0.35)] }), tailspike: hit('Tail Spike', 1.45, { element: 'earth', cooldown: 1, effects: [fx('poison', 0.7, 3)] }), sandblast: spell('Sandblast', 'earth', 0.75, { ...wide, cooldown: 2, effects: [fx('blind', 0.4)] }), sunray: spell('Sunray', 'fire', 1.4, { effects: [fx('burn', 0.35)] }), forget: spell('Forget', 'dark', 1, { effects: [fx('silence', 0.45, 2)] }), gaze: spell('Heavy Gaze', 'dark', 1.2, { effects: [fx('mark', 0.6, 3)] }), burrow: boon('Burrow', 'self', [fx('defUp', 1, 2), fx('spdUp', 1, 2)]), mirage: boon('Mirage', 'allies', [fx('spdUp', 1, 3)]),
  shadowcut: hit('Shadow Cut', 1.35, { element: 'dark' }), blackflame: spell('Black Flame', 'dark', 0.85, { ...wide, cooldown: 2, effects: [fx('burn', 0.35)] }), hushword: spell('Hush', 'dark', 0.6, { ...wide, cooldown: 3, effects: [fx('silence', 0.35, 1)] }), obsidianfist: hit('Glass Fist', 1.6, { delay: 1.2, effects: [fx('defDown', 0.4)] }), drain: spell('Drain', 'dark', 1.15, { lifesteal: 0.7 }), thunderclap: spell('Thunderclap', 'storm', 0.9, { ...wide, cooldown: 2, effects: [fx('shock', 0.4)] }), bulwark: { name: 'Bulwark', desc: '', kind: 'support', target: 'allies', shield: 1.6, shieldStat: 'def', cooldown: 3 }, volley: hit('Volley', 0.6, { target: 'random', hits: 4 }),
  // Guardians and bell keepers
  gorecharge: hit('Gore', 2, { delay: 1.3, cooldown: 2, effects: [fx('bleed', 0.8)] }), rootgrip: spell('Root Grip', 'earth', 0.7, { ...wide, cooldown: 3, effects: [fx('slow', 0.6)] }), budding: { name: 'Budding', desc: '', kind: 'support', target: 'self', summon: { id: 'thornling', count: 2 }, cooldown: 4 }, maw: hit('Great Maw', 1.9, { cooldown: 2, delay: 1.2, lifesteal: 0.4 }),
  callchoir: { name: 'Call the Choir', desc: '', kind: 'support', target: 'self', summon: { id: 'chorister', count: 1 }, cooldown: 5 }, undertow: spell('Undertow', 'frost', 0.9, { ...wide, cooldown: 2, push: 0.25 }), drownedpsalm: spell('Drowned Psalm', 'dark', 1.5, { effects: [fx('silence', 0.4, 1)] }),
  hammerfall: hit('Hammerfall', 2, { delay: 1.3, cooldown: 2, effects: [fx('stun', 0.5, 1)] }), bellows: spell('Bellows', 'fire', 0.95, { ...wide, cooldown: 2, effects: [fx('burn', 0.4)] }), quench: spell('Quench', 'frost', 1, { ...wide, cooldown: 2, effects: [fx('slow', 0.4)] }), temper: boon('Temper', 'self', [fx('defUp', 1, 3), fx('atkUp', 1, 3)], { cooldown: 5 }),
  decree: spell('Decree', 'dark', 1.6, { effects: [fx('mark', 1, 3)] }), takename: spell('Take Your Name', 'dark', 0.8, { ...wide, cooldown: 3, effects: [fx('silence', 0.5, 1), fx('atkDown', 0.5, 2)] }), courtiers: { name: 'Summon the Court', desc: '', kind: 'support', target: 'self', summon: { id: 'courtier', count: 2 }, cooldown: 5 }, sandstorm: spell('Burying Wind', 'earth', 1, { ...wide, cooldown: 2, effects: [fx('blind', 0.4)] }), royalcut: hit('Sword of Office', 1.7),
  bellblow: hit('Bell-Hammer', 1.8, { effects: [fx('stun', 0.25, 1)] }), crackednote: spell('Cracked Note', 'light', 1, { ...wide, cooldown: 2, effects: [fx('defDown', 0.5, 2)] }), sorrow: spell('Old Sorrow', 'dark', 1.5, { effects: [fx('atkDown', 0.6, 2)] }), mercy: { name: 'Mercy, Refused', desc: '', kind: 'support', target: 'self', healPct: 0.08, cleanse: true, cooldown: 5 },
  swallow: spell('Swallow Sound', 'dark', 1.05, { ...wide, cooldown: 2, effects: [fx('silence', 0.35, 1)] }), stare: spell('The Hush Looks at You', 'dark', 2, { cooldown: 1, delay: 1.2, effects: [fx('mark', 0.8, 2)] }), echoes: { name: 'Echoes', desc: '', kind: 'support', target: 'self', summon: { id: 'echo', count: 2 }, cooldown: 5 }, unmaking: spell('Unmaking', 'dark', 0.55, { target: 'random', hits: 6, cooldown: 2 })
};

export const ABILITIES = { ...heroAbilities, ...foeAbilities };

/* ════════ Creatures ════════ */

const PART = [0, 'm_pelt', 'm_eelskin', 'm_frosthide', 'm_chitin', 'm_shadow'], ORE = [0, 'm_copper', 'm_bogiron', 'm_steel', 'm_sunglass', 'm_obsidian'], TONIC = [0, 'tonic', 'tonic', 'tonic2', 'tonic2', 'tonic3'];

/** An ordinary creature of a region's tier. */
const foe = (tier, name, desc, sprite, weak, abilities, x = {}) => ({
  name, desc, sprite, weak, abilities, tags: x.tags || [], resist: [], toughness: 48 + tier * 6, xp: 1, gold: 1,
  gear: { chance: 0.07, tier }, ...x,
  mult: { ...(x.mult || {}), ...(x.elite || x.boss || tier < 2 ? {} : { atk: (x.mult?.atk || 1) * 1.18, mag: (x.mult?.mag || 1) * 1.18 }) },
  drops: [{ id: PART[tier], chance: 0.38 }, { id: ORE[tier], chance: 0.16 }, { id: TONIC[tier], chance: 0.07 }, ...(x.drops || [])]
});
const guard = (tier, name, desc, sprite, weak, abilities, x = {}) => foe(tier, name, desc, sprite, weak, abilities, {
  elite: true, toughness: 120 + tier * 12, xp: 5, gold: 5, scale: 1.25, ...x, gear: { chance: 1, tier, luck: 1.2, min: 2 }, mult: { hp: 4.2, atk: 1.34, mag: 1.34, spd: 1.45, ...(x.mult || {}) }
});
const keeper = (tier, name, desc, sprite, weak, abilities, x = {}) => foe(tier, name, desc, sprite, weak, abilities, {
  boss: true, toughness: 170 + tier * 18, xp: 14, gold: 14, ...x, gear: { chance: 1, tier: Math.min(5, tier + 1), luck: 2, min: 2 }, mult: { hp: 7.4, atk: 1.2, mag: 1.2, def: 1.05, res: 1.05, spd: 1.6, ...(x.mult || {}) }
});
const ess = (id, chance = 0.14) => ({ id: `e_${id}`, chance });

export const ENEMIES = {
  /* Candlewick Vale */
  fenwolf: foe(1, 'Fold Wolf', 'Bolder since the bell stopped.', { body: 'beast', c1: '#7d8b8f', c2: '#4a5560', c3: '#ffd23f' }, ['fire'], ['bite', 'howl'], { tags: ['wolf', 'beast'], mult: { hp: 0.9, spd: 1.15 }, ai: [{ use: 'bite', w: 4 }, { use: 'howl', w: 1, if: { every: 3 } }] }),
  rook: foe(1, 'Belfry Rook', 'Nested in the tower until something moved in.', { body: 'bird', c1: '#4b4f6a', c2: '#2b2d42', c3: '#e8a13a' }, ['storm', 'light'], ['peck'], { tags: ['bird'], mult: { hp: 0.7, spd: 1.35 } }),
  waxbee: foe(1, 'Wax Bee', 'As big as a cat. Makes excellent candles.', { body: 'insect', c1: '#d9a032', c2: '#4a3424', c3: '#fff0b0' }, ['fire', 'frost'], ['sting', 'swarm'], { tags: ['insect'], mult: { hp: 0.75, spd: 1.2 }, drops: [{ id: 'm_waxcomb', chance: 0.75 }] }),
  thornling: foe(1, 'Thornling', 'A seedling with opinions.', { body: 'plant', c1: '#6aa04e', c2: '#b8586a', c3: '#ffe36b' }, ['fire'], ['lash', 'spores'], { tags: ['plant'], resist: ['earth'], mult: { hp: 0.8, spd: 0.9 }, drops: [ess('earth', 0.08)] }),
  mudslug: foe(1, 'Loam Slime', 'Topsoil that got ambitious.', { body: 'blob', c1: '#a07a4a', c2: '#5e4428', c3: '#fff3cc' }, ['frost', 'storm'], ['slimespit', 'curl'], { tags: ['slime'], resist: ['earth'], mult: { hp: 1.15, spd: 0.8 } }),
  footpad: foe(1, 'Hollow Footpad', 'He cannot remember why he turned to robbery.', { body: 'humanoid', c1: '#7a5a3c', c2: '#40352c', c3: '#c8a060', head: 'hood', weapon: 'dagger' }, ['dark', 'light'], ['cutpurse', 'pebbles'], { tags: ['human'], gold: 1.8 }),
  boar: guard(1, 'Tusker of the Third Stair', 'It wandered in as a piglet and never found the way out.', { body: 'beast', c1: '#7a5442', c2: '#3a2620', c3: '#ff8a4a' }, ['fire', 'light'], ['ram', 'gorecharge', 'rend', 'curl'], { taunt: 'Something huge breathes on the stair, scraping one hoof.', tags: ['beast'] }),
  gnarlmother: keeper(1, 'The Gnarlmother', 'The Vale’s ringer planted herself beneath the bell so that she would never have to leave it.', { body: 'plant', c1: '#4c7a3e', c2: '#7a2f4e', c3: '#ffcf4a' }, ['fire', 'dark'], ['lash', 'rootgrip', 'maw', 'budding', 'spores'], {
    resist: ['earth'], mult: { hp: 5.2, atk: 0.96, mag: 0.98, spd: 1.45 }, ai: [{ use: 'lash', w: 3 }, { use: 'maw', w: 3 }, { use: 'rootgrip', w: 2 }, { use: 'budding', w: 3, if: { alliesUnder: 2, after: 2 } }],
    phases: [{ hpBelow: 0.5, say: 'Her roots tear loose from the bell', effects: [{ status: 'atkUp', turns: 4 }], ai: [{ use: 'maw', w: 4 }, { use: 'rootgrip', w: 3 }, { use: 'spores', w: 2 }, { use: 'lash', w: 2 }] }] }),

  /* Sunken Marsh */
  bogslime: foe(2, 'Bog Slime', 'It was a pond last spring.', { body: 'blob', c1: '#6fa052', c2: '#36592c', c3: '#f3f0c0' }, ['frost', 'storm'], ['slimespit', 'engulf'], { tags: ['slime'], resist: ['phys', 'earth'], mult: { hp: 1.2, spd: 0.85 } }),
  ringer: foe(2, 'Drowned Ringer', 'Still pulling a rope that is not there.', { body: 'wraith', c1: '#7fa7b5', c2: '#2c4654', c3: '#8ef0ff' }, ['light', 'fire'], ['coldhand', 'wail'], { tags: ['spirit'], resist: ['phys'], immune: ['dark'], mult: { hp: 0.8, atk: 0.9 }, drops: [ess('dark', 0.07)] }),
  eel: foe(2, 'Causeway Eel', 'Waits under the third plank.', { body: 'serpent', c1: '#4c7a86', c2: '#20424e', c3: '#ffe45c' }, ['earth'], ['snaplash', 'jolt'], { tags: ['eel'], absorb: ['storm'], mult: { spd: 1.15, hp: 0.95 }, drops: [ess('storm'), { id: 'm_eelskin', chance: 0.4 }] }),
  adder: foe(2, 'Reed Adder', 'You hear it after.', { body: 'serpent', c1: '#8a9a4a', c2: '#465222', c3: '#ff9f40' }, ['frost'], ['spit', 'bite'], { tags: ['serpent'], mult: { hp: 0.85, spd: 1.2 } }),
  toadking: foe(2, 'Puddle Baron', 'Holds court on a lily pad. Taxes flies.', { body: 'eye', c1: '#6a8a4a', c2: '#3a5228', c3: '#ffc23c' }, ['dark', 'fire'], ['tongue', 'croak', 'claw'], { tags: ['beast'], mult: { hp: 1.3, spd: 0.85 } }),
  chorister: foe(2, 'Drowned Chorister', 'The mouth moves. The song comes a moment later.', { body: 'wraith', c1: '#a6b8c6', c2: '#4a5a70', c3: '#ffe9a8' }, ['light', 'storm'], ['dirge', 'coldhand'], { tags: ['spirit'], resist: ['frost'], mult: { hp: 0.7 }, ai: [{ use: 'dirge', w: 3, if: { allyHurt: 0.7 } }, { use: 'coldhand', w: 3 }] }),
  sluicewarden: guard(2, 'The Sluice-Warden', 'He was told to keep the water in. No one told him to stop.', { body: 'golem', c1: '#5c7f7a', c2: '#2a4240', c3: '#6ee6d8' }, ['storm', 'earth'], ['slam', 'undertow', 'cleave'], { resist: ['phys'], taunt: 'Weed-hung stone unfolds across the passage, water running from its joints.', tags: ['construct'], toughness: 130 }),
  merrow: keeper(2, 'Abbess Merrow', 'She led the abbey in song while the water rose, so that no one would be afraid.', { body: 'wraith', c1: '#5f8f9c', c2: '#1f3a4c', c3: '#d8fff2', extra: 'halo' }, ['storm', 'light'], ['drownedpsalm', 'undertow', 'callchoir', 'wail'], {
    resist: ['phys'], absorb: ['frost'], mult: { hp: 4.9, mag: 0.98, atk: 0.94, spd: 1.4 }, ai: [{ use: 'drownedpsalm', w: 4 }, { use: 'undertow', w: 3 }, { use: 'callchoir', w: 4, if: { alliesUnder: 2 } }, { use: 'wail', w: 1 }],
    phases: [{ hpBelow: 0.45, say: 'The water climbs. The Abbess sings louder', effects: [{ status: 'magUp', turns: 5 }, { status: 'regen', turns: 3, power: 0.02 }] }] }),

  /* Ironcrag Peaks */
  crag: foe(3, 'Crag Hound', 'Bred to dig out buried miners. Now it buries them.', { body: 'beast', c1: '#c9d3d8', c2: '#6f8594', c3: '#6fd3ff' }, ['fire'], ['claw', 'icebreath', 'howl'], { tags: ['wolf', 'beast'], resist: ['frost'], mult: { spd: 1.2 }, drops: [ess('frost')] }),
  scree: foe(3, 'Scree Golem', 'A landslide with a grudge.', { body: 'golem', c1: '#8b8378', c2: '#4a443c', c3: '#ffb347' }, ['storm', 'dark'], ['slam', 'avalanche'], { tags: ['construct'], resist: ['phys', 'fire'], mult: { hp: 1.35, def: 1.3, spd: 0.75 }, toughness: 84 }),
  harpy: foe(3, 'Squall Harrier', 'Its shadow arrives first.', { body: 'bird', c1: '#7d9ab8', c2: '#3c526e', c3: '#ffd27a' }, ['frost', 'earth'], ['dive', 'peck'], { tags: ['bird'], resist: ['storm'], mult: { hp: 0.8, spd: 1.35 }, drops: [ess('storm')] }),
  kobold: foe(3, 'Hollow Miner', 'Swings at rock, at air, at you.', { body: 'humanoid', c1: '#8a6a3c', c2: '#3c3a44', c3: '#ffcf6a', head: 'horns', weapon: 'axe' }, ['light', 'fire'], ['cleave', 'cutpurse', 'warcry'], { tags: ['human'], gold: 1.7, ai: [{ use: 'cleave', w: 3 }, { use: 'cutpurse', w: 3 }, { use: 'warcry', w: 1, if: { every: 4 } }] }),
  emberling: foe(3, 'Forge Imp', 'Escaped from the coals. Misses them.', { body: 'blob', c1: '#d9662c', c2: '#7a2a1a', c3: '#fff0a0' }, ['frost'], ['cinder', 'engulf'], { tags: ['slime', 'fire'], absorb: ['fire'], mult: { hp: 0.85, spd: 1.1 }, drops: [ess('fire', 0.2)] }),
  rimewitch: foe(3, 'Rime Witch', 'Breathes out and the window freezes.', { body: 'humanoid', c1: '#9cc4d8', c2: '#3a5a78', c3: '#e8fbff', head: 'hood', weapon: 'staff', skin: '#c4d6de' }, ['fire', 'dark'], ['frostbolt', 'icebreath'], { tags: ['human'], absorb: ['frost'], mult: { hp: 0.8, mag: 1.12 }, drops: [ess('frost', 0.2)] }),
  anvilguard: guard(3, 'The Anvil-Guard', 'Armour with no one in it, standing exactly where it was left.', { body: 'humanoid', c1: '#7f8a94', c2: '#2f3a44', c3: '#ff9a4a', head: 'helm', weapon: 'axe', skin: '#1c2428' }, ['storm', 'frost'], ['hammerfall', 'cleave', 'temper'], { resist: ['phys'], taunt: 'The empty helm turns to follow your light.', tags: ['construct'] }),
  forgeheart: keeper(3, 'Forgeheart', 'The Peaks’ ringer asked the smiths to build him a heart that would not tire. They were very good smiths.', { body: 'golem', c1: '#8a4a34', c2: '#3a1f1a', c3: '#ffb03a' }, ['frost', 'earth'], ['hammerfall', 'bellows', 'temper', 'slam', 'quench'], {
    absorb: ['fire'], resist: ['phys'], ai: [{ use: 'hammerfall', w: 3 }, { use: 'bellows', w: 4 }, { use: 'slam', w: 2 }, { use: 'temper', w: 1, if: { after: 2 } }],
    phases: [{ hpBelow: 0.55, say: 'It plunges into the quenching pool. Steam, then frost', weak: ['fire', 'storm'], resist: ['phys'], absorb: ['frost'], ai: [{ use: 'quench', w: 4 }, { use: 'hammerfall', w: 3 }, { use: 'slam', w: 2 }] },
      { hpBelow: 0.22, say: 'Both furnaces roar at once', weak: ['storm', 'light'], absorb: ['fire', 'frost'], effects: [{ status: 'spdUp', turns: 5 }], ai: [{ use: 'bellows', w: 3 }, { use: 'quench', w: 3 }, { use: 'hammerfall', w: 2 }] }] }),

  /* Whispering Wastes */
  glassscorp: foe(4, 'Glass Scorpion', 'You can see its last meal.', { body: 'insect', c1: '#9fc7bd', c2: '#4c7a74', c3: '#ff8f5a' }, ['storm', 'frost'], ['glasscut', 'tailspike'], { tags: ['scorpion', 'insect'], resist: ['fire'], mult: { def: 1.2 } }),
  dunewyrm: foe(4, 'Dune Wyrm', 'The ripple in the sand that does not stop.', { body: 'serpent', c1: '#c99a5a', c2: '#7a5428', c3: '#ffe9b0' }, ['frost'], ['maw', 'burrow', 'sandblast'], { tags: ['serpent'], resist: ['earth'], mult: { hp: 1.3, spd: 0.95 }, ai: [{ use: 'maw', w: 3 }, { use: 'sandblast', w: 3 }, { use: 'burrow', w: 1 }] }),
  mourner: foe(4, 'Nameless Mourner', 'It asks who you are. It is hoping for a hint.', { body: 'wraith', c1: '#b8a88a', c2: '#5a4a3c', c3: '#ffd98a' }, ['light'], ['forget', 'wail'], { tags: ['spirit'], resist: ['phys'], immune: ['dark'], mult: { hp: 0.85 }, drops: [ess('dark', 0.16)] }),
  sundrake: foe(4, 'Sun Drake', 'Basks until noon, hunts until midnight.', { body: 'drake', c1: '#d08a32', c2: '#8a3a22', c3: '#fff0a8' }, ['frost', 'dark'], ['sunray', 'claw', 'dive'], { tags: ['drake'], absorb: ['fire'], mult: { hp: 1.2, mag: 1.08 }, drops: [ess('fire', 0.2)] }),
  mirageeye: foe(4, 'Mirage Eye', 'The oasis was looking at you.', { body: 'eye', c1: '#5aa0a8', c2: '#2a5860', c3: '#ffb54d' }, ['light', 'earth'], ['gaze', 'mirage', 'forget'], { tags: ['eye'], mult: { hp: 0.9, spd: 1.15 }, ai: [{ use: 'gaze', w: 4 }, { use: 'forget', w: 2 }, { use: 'mirage', w: 1, if: { every: 3 } }] }),
  courtier: foe(4, 'Buried Courtier', 'Bows before every blow.', { body: 'humanoid', c1: '#a8863c', c2: '#4a3a5a', c3: '#ffe08a', head: 'crown', weapon: 'sword', skin: '#8f8468' }, ['fire', 'light'], ['shadowcut', 'cleave', 'bulwark'], { tags: ['spirit'], resist: ['dark'], ai: [{ use: 'shadowcut', w: 4 }, { use: 'cleave', w: 2 }, { use: 'bulwark', w: 1, if: { every: 4 } }] }),
  tombwatch: guard(4, 'The Tomb-Watch', 'Four hundred years on duty. No relief has come.', { body: 'golem', c1: '#c2a468', c2: '#6a4e2c', c3: '#7af0e0' }, ['frost', 'storm'], ['obsidianfist', 'sandblast', 'temper'], { resist: ['phys', 'fire'], taunt: 'The statue’s palm comes up: stop.', tags: ['construct'] }),
  unnamed: keeper(4, 'The Unnamed King', 'He gave the bell his memories until there was no one left to give more.', { body: 'humanoid', c1: '#6a5a8a', c2: '#2a2240', c3: '#ffd75a', head: 'crown', weapon: 'sword', skin: '#a89c80' }, ['light', 'fire'], ['decree', 'royalcut', 'takename', 'courtiers', 'sandstorm'], {
    resist: ['dark', 'earth'], mult: { hp: 6.8 }, ai: [{ use: 'royalcut', w: 4 }, { use: 'decree', w: 3 }, { use: 'takename', w: 2 }, { use: 'courtiers', w: 4, if: { alliesUnder: 2, after: 2 } }],
    phases: [{ hpBelow: 0.5, say: '“Tell me. Tell me who I was.”', weak: ['light', 'storm'], resist: ['fire', 'earth'], absorb: ['dark'], effects: [{ status: 'spdUp', turns: 4 }], ai: [{ use: 'takename', w: 3 }, { use: 'sandstorm', w: 3 }, { use: 'royalcut', w: 4 }, { use: 'decree', w: 2 }] }] }),

  /* Obsidian Citadel */
  blackknight: foe(5, 'Oathless Knight', 'Swore something to someone.', { body: 'humanoid', c1: '#3f4654', c2: '#1d2028', c3: '#e0604f', head: 'helm', weapon: 'shield', skin: '#1a1c22' }, ['light', 'storm'], ['shadowcut', 'obsidianfist', 'bulwark'], { tags: ['human', 'knight'], resist: ['phys', 'dark'], mult: { def: 1.2, hp: 1.1 }, ai: [{ use: 'shadowcut', w: 4 }, { use: 'obsidianfist', w: 2 }, { use: 'bulwark', w: 1, if: { every: 3 } }] }),
  gargoyle: foe(5, 'Citadel Gargoyle', 'The rain spout is smiling.', { body: 'drake', c1: '#5a5f6e', c2: '#2c303c', c3: '#ff7a5a' }, ['earth', 'light'], ['dive', 'rend', 'curl'], { tags: ['construct'], resist: ['phys', 'frost'], mult: { def: 1.15 } }),
  nightmaw: foe(5, 'Night Maw', 'A gap in the dark with teeth.', { body: 'blob', c1: '#3c2f52', c2: '#1a1428', c3: '#ff6fae' }, ['light', 'fire'], ['engulf', 'blackflame'], { tags: ['shadow'], absorb: ['dark'], mult: { hp: 1.15 }, drops: [ess('dark', 0.2)] }),
  whisperer: foe(5, 'Whisperer', 'It repeats the last thing you forgot.', { body: 'wraith', c1: '#5c4a7a', c2: '#241c38', c3: '#ff9ac8' }, ['light', 'frost'], ['hushword', 'drain', 'forget'], { tags: ['spirit', 'shadow'], resist: ['phys'], immune: ['dark'], mult: { hp: 0.85, mag: 1.08 } }),
  stormeye: foe(5, 'Turret Eye', 'Someone is on the other side of it.', { body: 'eye', c1: '#4a5a8a', c2: '#20284a', c3: '#ffe04a' }, ['earth', 'dark'], ['thunderclap', 'gaze', 'jolt'], { tags: ['eye'], absorb: ['storm'], mult: { hp: 0.9 }, drops: [ess('storm', 0.2)] }),
  archer: foe(5, 'Rampart Shade', 'Its quiver is empty. It has not noticed.', { body: 'humanoid', c1: '#5a3a4a', c2: '#241a24', c3: '#d88aa0', head: 'hood', weapon: 'bow', skin: '#4a4450' }, ['fire', 'light'], ['volley', 'shadowcut'], { tags: ['human', 'shadow'], mult: { hp: 0.8, spd: 1.2 } }),
  echo: foe(5, 'Echo', 'Your own voice, a little late.', { body: 'wraith', c1: '#8a94a8', c2: '#30384a', c3: '#ffffff' }, ['light', 'fire'], ['drain', 'shadowcut'], { tags: ['spirit', 'shadow'], resist: ['dark'], mult: { hp: 0.6 }, xp: 0.5 }),
  gatewright: guard(5, 'The Gatewright', 'It built the last door and then stood in it.', { body: 'golem', c1: '#3a3f4e', c2: '#16181f', c3: '#ff6a4a' }, ['light', 'earth'], ['obsidianfist', 'hammerfall', 'blackflame', 'bulwark'], { resist: ['phys', 'dark'], taunt: 'The door has arms.', tags: ['construct'], mult: { hp: 4.2 } }),
  aurel: keeper(5, 'Aurel, the Fifth Ringer', 'He cracked the last bell with his own hammer, and wept, and did not explain.', { body: 'humanoid', c1: '#8a7a5a', c2: '#2c3440', c3: '#ffcf7a', head: 'hood', weapon: 'mace', hair: '#cfc8b8' }, ['dark', 'storm'], ['bellblow', 'crackednote', 'sorrow', 'mercy'], {
    resist: ['light'], mult: { hp: 8.4, atk: 1.42, mag: 1.42, spd: 1.7 }, ai: [{ use: 'bellblow', w: 4 }, { use: 'crackednote', w: 3 }, { use: 'sorrow', w: 3 }, { use: 'mercy', w: 2, if: { hpBelow: 0.5 } }],
    phases: [{ hpBelow: 0.5, say: '“I counted what it took from them. Every name.”', effects: [{ status: 'atkUp', turns: 4 }, { status: 'magUp', turns: 4 }] }] }),
  thehush: keeper(5, 'The Hush', 'Not a creature. A silence that learned to want.', { body: 'eye', c1: '#1f2430', c2: '#0c0e14', c3: '#e8e0ff' }, ['light', 'fire'], ['swallow', 'stare', 'unmaking', 'echoes'], {
    absorb: ['dark'], mult: { hp: 9, atk: 1.24, mag: 1.24, spd: 1.65 }, xp: 20, ai: [{ use: 'stare', w: 3 }, { use: 'swallow', w: 3 }, { use: 'unmaking', w: 3 }],
    phases: [{ hpBelow: 0.7, say: 'It learns your voices', weak: ['storm', 'frost'], absorb: ['dark'], ai: [{ use: 'stare', w: 3 }, { use: 'unmaking', w: 3 }, { use: 'swallow', w: 2 }, { use: 'echoes', w: 5, if: { alliesUnder: 2 } }] },
      { hpBelow: 0.35, say: 'Four bells ring, far away. It flinches', weak: ['light', 'fire', 'storm', 'earth'], absorb: ['dark'], effects: [{ status: 'atkUp', turns: 6, power: 0.2 }, { status: 'magUp', turns: 6, power: 0.2 }] }] }),

  /* Bounties */
  mudjaw: guard(2, 'Old Mudjaw', 'The causeway has been rebuilt nine times. He has eaten it nine times.', { body: 'drake', c1: '#5a7048', c2: '#2c3a24', c3: '#ffd23f' }, ['storm', 'frost'], ['maw', 'snaplash', 'gorecharge', 'curl'], { tags: ['bounty'], mult: { hp: 4.6 } }),
  hoarfang: guard(3, 'Hoarfang', 'The hound that went into the pass alone and came back alone.', { body: 'beast', c1: '#e8f0f4', c2: '#8fb0c4', c3: '#4ac8ff' }, ['fire', 'light'], ['icebreath', 'gorecharge', 'claw', 'howl'], { tags: ['bounty', 'wolf'], absorb: ['frost'], mult: { hp: 4.6, spd: 1.55 } }),
  sandmaw: guard(4, 'Sandmaw', 'Caravans steer by where it is not.', { body: 'serpent', c1: '#a86a3a', c2: '#4a2a18', c3: '#7af0c0' }, ['frost', 'light'], ['maw', 'sandstorm', 'tailspike', 'burrow'], { tags: ['bounty', 'serpent'], resist: ['earth', 'phys'], mult: { hp: 5 } }),
  blackrook: guard(5, 'The Black Rook', 'It took one shining thing from every ringer who climbed.', { body: 'bird', c1: '#23262f', c2: '#0e1016', c3: '#ffcf4a' }, ['storm', 'light'], ['dive', 'volley', 'blackflame', 'mirage'], { tags: ['bounty', 'bird'], mult: { hp: 4.8, spd: 1.7 } })
};
