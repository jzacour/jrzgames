/**
 * items.js: gear, supplies, materials, keepsakes, affixes and smithing.
 * Numbers per tier live in short tables; each line of gear is a name for a tier.
 */
const PRICE = [0, 60, 230, 560, 1150, 2200];

/* ── Weapons: one line per class, five tiers ── */
const line = (cls, icon, stats, list) => Object.fromEntries(list.map(([id, name, desc, extra = {}], i) => [id, {
  name, desc, icon, type: 'weapon', tier: i + 1, price: PRICE[i + 1], classes: [cls],
  stats: Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, v[i]])), ...extra
}]));
const weapons = {
  ...line('warden', 'sword', { atk: [6, 14, 24, 36, 50], def: [1, 3, 5, 8, 11] }, [
    ['w_gatekeeper', 'Gatekeeper’s Sword', 'Issued to whoever stands nearest the gate.'],
    ['w_reedcutter', 'Reedcutter', 'Wide, plain, and good against anything that grows.'],
    ['w_coldiron', 'Cold Iron Blade', 'Quenched in snowmelt. Never quite warms.'],
    ['w_dunewall', 'Dunewall Falchion', 'Its curve matches the last wall of a lost city.'],
    ['w_vigil', 'The Long Vigil', 'Every notch is a night someone did not run.']]),
  ...line('cantor', 'mace', { mag: [6, 13, 23, 34, 47], atk: [3, 6, 11, 16, 22], mp: [2, 5, 9, 14, 20] }, [
    ['c_handbell', 'Schoolroom Bell', 'It still means “come inside now”.'],
    ['c_fogbell', 'Fog Bell', 'Leads boats home. Sometimes people.'],
    ['c_choir', 'Choir Handbell', 'One of a set of nine. The others are missed.'],
    ['c_caravan', 'Caravan Bell', 'A camel wore it across the Wastes and back.'],
    ['c_matins', 'Matins', 'Rings a half-second before you strike.']]),
  ...line('storm', 'staff', { mag: [7, 15, 26, 39, 54] }, [
    ['s_ash', 'Ash Staff', 'Cut from a tree that was struck twice.'],
    ['s_bogoak', 'Bog Oak Staff', 'A thousand years underwater taught it patience.'],
    ['s_rimewood', 'Rimewood Staff', 'Frost grows along it in the shape of ferns.'],
    ['s_glass', 'Fulgurite Rod', 'Lightning met sand, and this was left.'],
    ['s_eyewall', 'Eyewall', 'Quiet in the middle. Only there.']]),
  ...line('reaver', 'dagger', { atk: [7, 15, 26, 39, 54], crit: [0.03, 0.04, 0.05, 0.06, 0.08], spd: [0, 1, 1, 2, 3] }, [
    ['r_twin', 'Kitchen Pair', 'One for bread. One not for bread.'],
    ['r_eel', 'Eel Knives', 'Thin and slightly crooked, like the eel.'],
    ['r_pick', 'Picker’s Knives', 'Made for ice. Works on people.'],
    ['r_scorp', 'Stinger Pair', 'Still a little venomous. Mind the grip.'],
    ['r_hush', 'Hush and Hurry', 'Named by their last owner, briefly.']])
};

/* ── Armour: heavy for the Warden and Reaver, light for the Cantor and Stormwright ── */
const armour = (ids, icon, stats, list) => Object.fromEntries(list.map(([id, name, desc], i) => [id, {
  name, desc, icon, type: 'armor', tier: i + 1, price: Math.round(PRICE[i + 1] * 0.9), classes: ids,
  stats: Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, v[i]]))
}]));
const armours = {
  ...armour(['warden', 'reaver'], 'armor', { def: [5, 11, 19, 28, 39], res: [2, 5, 9, 14, 20], hp: [0, 15, 35, 60, 95] }, [
    ['a_ring', 'Ring Mail', 'Heavy, honest, slightly rusty.'],
    ['a_scale', 'Pikescale Coat', 'The marsh’s largest fish, worn with respect.'],
    ['a_plate', 'Miner’s Plate', 'Built to survive a ceiling.'],
    ['a_brig', 'Sunburnt Brigandine', 'Pale outside, cool within.'],
    ['a_obsidian', 'Obsidian Harness', 'Black glass on steel. It drinks torchlight.']]),
  ...armour(['cantor', 'storm'], 'robe', { def: [3, 7, 12, 18, 26], res: [5, 11, 19, 28, 39], mp: [3, 7, 12, 18, 26] }, [
    ['l_quilt', 'Quilted Robe', 'Every square was someone’s old coat.'],
    ['l_wax', 'Waxed Mantle', 'Rain gives up on it.'],
    ['l_fur', 'Snowhare Cloak', 'Soft enough to be suspicious.'],
    ['l_veil', 'Dunewalker Veils', 'Seven layers, each a different silence.'],
    ['l_star', 'Nightwoven Vestment', 'Stitched in the dark, by feel.']])
};

/* ── Accessories, open to everyone ── */
const acc = (name, icon, tier, desc, x) => ({ name, icon, tier, desc, type: 'accessory', price: Math.round(PRICE[tier] * 1.1), ...x });
const accessories = {
  t_copper: acc('Copper Ring', 'ring', 1, 'Turns fingers green. Works anyway.', { stats: { hp: 18 } }),
  t_feather: acc('Rook Feather', 'charm', 1, 'You feel a little lighter.', { stats: { spd: 1 }, mods: { evade: 0.03 } }),
  t_frogstone: acc('Frogstone', 'ring', 2, 'Warm when poison is near.', { stats: { hp: 40 }, mods: { statusRes: 0.2 } }),
  t_lantern: acc('Pocket Lantern', 'charm', 2, 'Never quite goes out.', { stats: { mag: 5, mp: 8 }, mods: { mpRegen: 0.02 } }),
  t_horn: acc('Ram’s Horn', 'charm', 3, 'Blow it and people stand up straighter.', { stats: { def: 7, hp: 60 }, mods: { breakPct: 0.12 } }),
  t_ember: acc('Ember Ring', 'ring', 3, 'A coal that agreed to be jewellery.', { stats: { atk: 9, mag: 9 }, mods: { res_frost: 0.2 } }),
  t_scarab: acc('Glass Scarab', 'charm', 4, 'It moves when you are not looking.', { stats: { atk: 12, spd: 2 }, mods: { critAdd: 0.06, critDmg: 0.15 } }),
  t_hourglass: acc('Cracked Hourglass', 'hourglass', 4, 'Leaks a few seconds in your favour.', { stats: { mag: 12, spd: 2 }, mods: { headStart: 0.3, costCut: 0.08 } }),
  t_onyx: acc('Onyx Signet', 'ring', 5, 'The seal is of a bell with no clapper.', { stats: { hp: 150, def: 12, res: 12 }, mods: { res_dark: 0.25 } }),
  t_star: acc('Fallen Star', 'essence', 5, 'It would like to go home.', { stats: { atk: 20, mag: 20 }, mods: { dmgPct: 0.08 } }),
  // One of a kind, taken from the five bell keepers.
  u_rootheart: acc('Rootheart', 'heart', 2, 'Still beating, very slowly.', { unique: true, stats: { hp: 70 }, mods: { hpRegen: 0.03, healPct: 0.08 } }),
  u_merrow: acc('Merrow’s Rosary', 'charm', 3, 'Nine beads. Each hums a different name.', { unique: true, stats: { mag: 14, mp: 22 }, mods: { mpRegen: 0.03, statusRes: 0.2 } }),
  u_forge: acc('Forgeheart Core', 'essence', 4, 'Hot one side, frozen the other.', { unique: true, stats: { atk: 22, mag: 22 }, mods: { res_fire: 0.3, res_frost: 0.3 } }),
  u_crown: acc('Crown of No One', 'ring', 5, 'You keep forgetting you are wearing it.', { unique: true, stats: { hp: 160, spd: 3 }, mods: { dmgPct: 0.1, startShield: 0.15 } }),
  u_ringer: acc('The Ringer’s Rope', 'bell', 5, 'Worn smooth by a thousand hands.', { unique: true, stats: { atk: 26, mag: 26, spd: 4 }, mods: { breakPct: 0.25, revive: 0.4 } })
};

/* ── Supplies ── */
const sup = (name, icon, price, desc, use, x = {}) => ({ name, icon, price, desc, use, type: 'consumable', ...x });
const supplies = {
  tonic: sup('Red Tonic', 'potion', 18, 'Restores 90 health.', { target: 'ally', healFlat: 90 }),
  tonic2: sup('Strong Tonic', 'potion', 60, 'Restores 240 health.', { target: 'ally', healFlat: 240 }),
  tonic3: sup('Great Tonic', 'potion', 160, 'Restores 600 health.', { target: 'ally', healFlat: 600 }),
  ether: sup('Blue Draught', 'flask', 30, 'Restores 25 focus.', { target: 'ally', mpFlat: 25 }),
  ether2: sup('Deep Draught', 'flask', 95, 'Restores 70 focus.', { target: 'ally', mpFlat: 70 }),
  stew: sup('Traveller’s Stew', 'food', 110, 'The whole party regains 30% health and focus.', { target: 'allies', healPct: 0.3, mpPct: 0.3 }, { where: 'field' }),
  salts: sup('Smelling Salts', 'charm', 70, 'Brings a fallen ally back with half health.', { target: 'ally', revive: 0.5 }),
  antidote: sup('Marsh Balm', 'herb', 25, 'Clears every harmful effect from one ally.', { target: 'ally', cleanse: true, healFlat: 30 }, { where: 'battle' }),
  firepot: sup('Fire Pot', 'bomb', 45, 'Fire damage to all foes.', { target: 'enemies', damageFlat: 55, element: 'fire', break: 22 }, { where: 'battle' }),
  icepot: sup('Rime Flask', 'bomb', 80, 'Frost damage to all foes, and may slow them.', { target: 'enemies', damageFlat: 120, element: 'frost', break: 26, effects: [{ status: 'slow', chance: 0.5 }] }, { where: 'battle' }),
  stormjar: sup('Storm Jar', 'bomb', 140, 'Storm damage to all foes, and may shock them.', { target: 'enemies', damageFlat: 230, element: 'storm', break: 30, effects: [{ status: 'shock', chance: 0.6 }] }, { where: 'battle' }),
  dawnvial: sup('Vial of Dawn', 'light', 220, 'Light damage to all foes.', { target: 'enemies', damageFlat: 360, element: 'light', break: 36 }, { where: 'battle' }),
  whetstone: sup('Whetstone Oil', 'ore', 55, 'Raises one ally’s attack and critical chance.', { target: 'ally', effects: [{ status: 'atkUp', turns: 4 }, { status: 'critUp', turns: 4 }] }, { where: 'battle' }),
  incense: sup('Temple Incense', 'fire', 55, 'Raises one ally’s magic, and mends them each turn.', { target: 'ally', effects: [{ status: 'magUp', turns: 4 }, { status: 'regen', turns: 4 }] }, { where: 'battle' })
};

/* ── Materials ── */
const mat = (name, icon, price, desc, x = {}) => ({ name, icon, price, desc, type: 'material', ...x });
const materials = {
  m_copper: mat('Copper Ore', 'ore', 8, 'Forges tier 1 gear.'), m_bogiron: mat('Bog Iron', 'ore', 18, 'Forges tier 2 gear.'),
  m_steel: mat('Cold Steel', 'ore', 36, 'Forges tier 3 gear.'), m_sunglass: mat('Sunglass', 'ore', 65, 'Forges tier 4 gear.'), m_obsidian: mat('Obsidian Shard', 'ore', 110, 'Forges tier 5 gear.'),
  m_pelt: mat('Thick Pelt', 'hide', 10, 'Cut from Vale beasts.'), m_eelskin: mat('Eel Skin', 'hide', 20, 'Slippery, waterproof, prized.'),
  m_frosthide: mat('Frost Hide', 'hide', 38, 'Stays cold by the fire.'), m_chitin: mat('Glass Chitin', 'bone', 66, 'Clear as a window, hard as a wall.'), m_shadow: mat('Shadow Thread', 'essence', 105, 'A strand of something’s edge.'),
  m_waxcomb: mat('Waxcomb', 'food', 9, 'Dark honey in a paper cell.'),
  e_fire: mat('Ember Essence', 'essence', 90, 'Binds Fire to weapons or armour.', { infuse: 'fire' }), e_frost: mat('Rime Essence', 'essence', 90, 'Binds Frost to weapons or armour.', { infuse: 'frost' }),
  e_storm: mat('Thunder Essence', 'essence', 90, 'Binds Storm to weapons or armour.', { infuse: 'storm' }), e_earth: mat('Loam Essence', 'essence', 90, 'Binds Earth to weapons or armour.', { infuse: 'earth' }),
  e_light: mat('Dawn Essence', 'essence', 130, 'Binds Light to weapons or armour.', { infuse: 'light' }), e_dark: mat('Dusk Essence', 'essence', 130, 'Binds Dark to weapons or armour.', { infuse: 'dark' })
};

/* ── Keepsakes ── */
const kept = (name, icon, desc) => ({ name, icon, desc, type: 'key', price: 0 });
const keepsakes = {
  k_clap1: kept('Root Clapper', 'bell', 'The tongue of the Vale’s bell, wrapped in living bark.'),
  k_clap2: kept('Tide Clapper', 'bell', 'The tongue of the Marsh’s bell. It drips and never dries.'),
  k_clap3: kept('Forge Clapper', 'bell', 'The tongue of the Peaks’ bell, still faintly warm.'),
  k_clap4: kept('Sand Clapper', 'bell', 'The tongue of the Wastes’ bell. It weighs almost nothing.'),
  k_clap5: kept('Shard of the Fifth', 'bell', 'A splinter of the cracked bell. It hums when you hum.'),
  k_kettle: kept('Dented Kettle', 'potion', 'Whistles two notes. Nan was right.'),
  k_ledger: kept('Aurel’s Ledger', 'scroll', 'Names, in a careful hand. The last page is blank.')
};

export const ITEMS = { ...weapons, ...armours, ...accessories, ...supplies, ...materials, ...keepsakes };

/** Random bonuses. A piece of rarity N rolls N of these. */
export const AFFIXES = {
  keen: { name: 'Keen', slots: ['weapon'], stat: 'atk', base: 2, perTier: 3 },
  wise: { name: 'Wise', slots: ['weapon', 'armor'], stat: 'mag', base: 2, perTier: 3 },
  hale: { name: 'Hale', slots: ['armor', 'accessory'], stat: 'hp', base: 12, perTier: 18 },
  deep: { name: 'Deep', slots: ['armor', 'accessory', 'weapon'], stat: 'mp', base: 3, perTier: 4 },
  stout: { name: 'Stout', slots: ['armor', 'accessory'], stat: 'def', base: 2, perTier: 2 },
  calm: { name: 'Calm', slots: ['armor', 'accessory'], stat: 'res', base: 2, perTier: 2 },
  swift: { name: 'Swift', slots: ['accessory', 'armor'], mod: 'spdPct', base: 0.03, perTier: 0.008 },
  cruel: { name: 'Cruel', slots: ['weapon', 'accessory'], mod: 'critDmg', base: 0.1, perTier: 0.04 },
  sharp: { name: 'Sharp', slots: ['weapon', 'accessory'], mod: 'critAdd', base: 0.03, perTier: 0.008 },
  heavy: { name: 'Heavy', slots: ['weapon'], mod: 'breakPct', base: 0.08, perTier: 0.03 },
  thirsty: { name: 'Thirsty', slots: ['weapon'], mod: 'lifesteal', base: 0.03, perTier: 0.008 },
  kindly: { name: 'Kindly', slots: ['accessory', 'weapon'], mod: 'healPct', base: 0.06, perTier: 0.02 },
  guarded: { name: 'Guarded', slots: ['armor'], mod: 'startShield', base: 0.05, perTier: 0.015 },
  steady: { name: 'Steady', slots: ['armor', 'accessory'], mod: 'statusRes', base: 0.1, perTier: 0.03 },
  lucky: { name: 'Lucky', slots: ['accessory'], mod: 'dropPct', base: 0.06, perTier: 0.02 },
  warmfire: { name: 'Fireproof', slots: ['armor'], mod: 'res_fire', base: 0.1, perTier: 0.03 },
  warmfrost: { name: 'Winterproof', slots: ['armor'], mod: 'res_frost', base: 0.1, perTier: 0.03 },
  ember: { name: 'Burning', slots: ['weapon'], mod: 'dmg_fire', base: 0.08, perTier: 0.03 },
  rime: { name: 'Freezing', slots: ['weapon'], mod: 'dmg_frost', base: 0.08, perTier: 0.03 },
  thunder: { name: 'Thundering', slots: ['weapon'], mod: 'dmg_storm', base: 0.08, perTier: 0.03 },
  dawn: { name: 'Shining', slots: ['weapon'], mod: 'dmg_light', base: 0.08, perTier: 0.03 }
};

/* ── Smithing ── */
const ORE = { 1: 'm_copper', 2: 'm_bogiron', 3: 'm_steel', 4: 'm_sunglass', 5: 'm_obsidian' };
const PART = { 1: 'm_pelt', 2: 'm_eelskin', 3: 'm_frosthide', 4: 'm_chitin', 5: 'm_shadow' };
export const SMITH = { upgradeMats: ORE, infuseGold: 150 };

const isGear = d => ['weapon', 'armor', 'accessory'].includes(d.type) && !d.unique;
export const RECIPES = [
  // Any ordinary piece can be made: weapons want ore, armour wants hide, trinkets a little of each.
  ...Object.entries(ITEMS).filter(([, d]) => isGear(d)).map(([id, d]) => ({
    id: `r_${id}`, out: id, tier: d.tier, rarity: 1, gold: Math.round(d.price * 0.55),
    mats: { [ORE[d.tier]]: { weapon: 5, armor: 2, accessory: 3 }[d.type], [PART[d.tier]]: { weapon: 2, armor: 5, accessory: 3 }[d.type] }
  })),
  { id: 'r_firepot', out: 'firepot', n: 3, tier: 1, gold: 30, mats: { m_copper: 2, m_waxcomb: 1 } },
  { id: 'r_icepot', out: 'icepot', n: 3, tier: 3, gold: 90, mats: { m_steel: 1, e_frost: 1 } },
  { id: 'r_stormjar', out: 'stormjar', n: 3, tier: 4, gold: 160, mats: { m_sunglass: 1, e_storm: 1 } },
  { id: 'r_dawnvial', out: 'dawnvial', n: 3, tier: 5, gold: 260, mats: { m_obsidian: 1, e_light: 1 } }
];
