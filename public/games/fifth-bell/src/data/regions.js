/**
 * regions.js: the five regions, their people, shops, quests and story.
 *
 * REGIONS[id] = {
 *   name, tier, level:[low, high], w, h, seed,
 *   land:  { edge, water, rock, tree, grass }   how the ground is grown (thresholds 0..1)
 *   look:  colours and tree shape                what it looks like
 *   theme: battle backdrop      music: { root, scale, tempo, density }
 *   town:  { x, y, buildings:[{ kind, dx, dy, npc?, text? }] }
 *   shrines, gate (the bell tower), exits, spots, bounties
 *   chests, ore, roam           how many to scatter
 *   encounters: [{ foes:[id], w }]      loot: { tier, luck, items:[[id, weight]] }
 * }
 */

const MINOR = [0, 3, 5, 7, 10], MAJOR = [0, 2, 4, 7, 9];

export const START = {
  region: 'vale', x: 22, y: 25, shrine: 'sh_lowbell', gold: 80, quest: 'm1',
  items: { tonic: 4, ether: 2, salts: 1, m_copper: 3 }
};

export const STORY = {
  title: 'The Fifth Bell',
  tagline: 'Four bells have stopped. The dark has noticed.',
  intro: [
    { lines: ['Every dusk for nine hundred years, five bells rang from five towers, and the Hush stayed on the far side of the hills.', 'This autumn the bell in Candlewick Vale did not ring. Then the Marsh fell quiet, then the Peaks, then the Wastes.', 'People have begun to misplace things. Keys, at first. Then the names of their children.'] },
    { speaker: 'Old Maren', sprite: { c1: '#6a7d5a', c2: '#4a3a30', c3: '#d9974f', head: 'long', hair: '#d8d4c8', weapon: 'staff' }, lines: ['You four came when I asked. Good. I had written it on my hand in case I forgot I asked.', 'I rang the Vale’s bell for thirty years. My successor went up Hollowroot Tower in September and has not come down, and nor has the sound.', 'North-east of the village. Go up, find out what sits on the bell, and make it stop sitting there.', 'Buy tonics first. And talk to people. It helps them remember that they are people.'] }
  ]
};

export const REGIONS = {
  vale: {
    name: 'Candlewick Vale', tier: 1, level: [1, 5], w: 60, h: 42, seed: 3,
    land: { edge: 'T', water: 0.24, rock: 0.83, tree: 0.64, grass: 0.34 },
    look: { ground: '#7fa862', tall: '#4f8a48', road: '#d3b483', water: '#4d93a8', leaf: '#4d8a4a', trunk: '#6a4c34', tree: 'oak', rock: '#8d9288', bloom: '#f6e7a6', roof: '#b0603e', wall: '#eadcb8', tower: '#a39c88', vein: '#e08a4a', air: 'flies' },
    theme: { kind: 'hills', sky: ['#7fb9b4', '#f0dca4'], far: '#7aa58a', mid: '#4f8058', ground: '#6b9a55', glow: '#fff0b8' },
    music: { root: 131, scale: MAJOR, tempo: 0.55, density: 0.34 },
    town: { x: 22, y: 23, buildings: [{ kind: 'inn', dx: -7, dy: -4, npc: 'hob' }, { kind: 'shop', dx: -1, dy: -5, npc: 'pell' }, { kind: 'smith', dx: 5, dy: -4, npc: 'dunna' }, { kind: 'house', dx: 5, dy: 2, text: 'Seven coats hang by the door. A note reads: “the blue one is yours, Tam”.' }] },
    shrines: [{ id: 'sh_lowbell', name: 'Lowbell Shrine', x: 18, y: 27 }, { id: 'sh_orchard', name: 'Orchard Shrine', x: 45, y: 31 }],
    gate: { x: 47, y: 10, dungeon: 'hollowroot' },
    exits: [{ x: 59, y: 25, to: { region: 'marsh', x: 2, y: 22 }, needs: 'road_marsh', closed: 'The Causeway Gate is barred. A sign says: SHUT UNTIL THE VALE BELL RINGS. Someone has added: please.' },
      { x: 30, y: 0, to: { region: 'peaks', x: 26, y: 38 }, needs: 'road_peaks', closed: 'Snow and fallen stone choke the pass. The miners at the top would have to clear it from their side.' }],
    spots: [{ id: 'kettle', x: 9, y: 35, look: 'bundle', name: 'Abandoned Camp', quest: 's_kettle', group: 'kettle', gives: 'k_kettle', text: ['Cold ashes, a torn blanket, and one very dented kettle. When the wind crosses the spout it whistles two notes.'], after: 'Cold ashes. Nothing else worth carrying.', idle: 'A cold camp. Someone left in a hurry.' },
      { id: 'cairn1', x: 53, y: 37, look: 'cairn', name: 'Ringer’s Cairn', quest: 's_cairns', group: 'cairn', text: ['Flat river stones. Scratched on the lowest: “Osric rang here 41 years. He forgot the sea.”'], after: '“Osric rang here 41 years. He forgot the sea.”', idle: 'A small stack of stones. There is writing on it, but moss has most of it.' }],
    chests: 6, ore: 5, roam: 8,
    encounters: [{ foes: ['fenwolf', 'fenwolf'], w: 4 }, { foes: ['mudslug', 'thornling'], w: 4 }, { foes: ['waxbee', 'waxbee'], w: 4 }, { foes: ['rook', 'fenwolf'], w: 3 }, { foes: ['footpad', 'footpad'], w: 2 }, { foes: ['waxbee', 'thornling', 'rook'], w: 2 }],
    loot: { tier: 1, luck: 0.2, items: [['tonic', 5], ['ether', 3], ['firepot', 3], ['m_copper', 4], ['e_fire', 1], ['e_earth', 1]] }
  },

  marsh: {
    name: 'Sunken Marsh', tier: 2, level: [5, 9], w: 60, h: 44, seed: 8,
    land: { edge: 'W', water: 0.41, rock: 0.93, tree: 0.66, grass: 0.36 },
    look: { ground: '#6d8a5c', tall: '#41683f', road: '#a8926a', water: '#2f6166', leaf: '#5b8460', trunk: '#4a4232', tree: 'willow', rock: '#6f7a72', bloom: '#d9a8d8', roof: '#4f7a6c', wall: '#c8bd98', tower: '#7a8a84', vein: '#b8502f', air: 'mist' },
    theme: { kind: 'marsh', sky: ['#3f7a7c', '#d9c98f'], far: '#4f857a', mid: '#33594f', ground: '#4d6b45', glow: '#f7e6b0' },
    music: { root: 110, scale: MINOR, tempo: 0.62, density: 0.3 },
    town: { x: 20, y: 22, buildings: [{ kind: 'inn', dx: -7, dy: -4, npc: 'wick' }, { kind: 'shop', dx: -1, dy: -5, npc: 'sable' }, { kind: 'smith', dx: 5, dy: -4, npc: 'gorse' }, { kind: 'house', dx: -7, dy: 3, text: 'Wet boots, nine pairs, from very large to very small.' }] },
    shrines: [{ id: 'sh_stilt', name: 'Stiltwater Shrine', x: 24, y: 27 }, { id: 'sh_drift', name: 'Driftwood Shrine', x: 42, y: 12 }],
    gate: { x: 50, y: 32, dungeon: 'drowned' },
    exits: [{ x: 0, y: 22, to: { region: 'vale', x: 57, y: 25 } }, { x: 38, y: 0, to: { region: 'wastes', x: 30, y: 42 }, needs: 'road_wastes', closed: 'The old salt road runs north into a wall of blowing sand. No caravan will try it until the wind drops.' }],
    spots: [{ id: 'lan1', x: 10, y: 11, look: 'post', name: 'Causeway Lantern', quest: 's_lantern', group: 'lantern', sound: 'fire', text: ['You trim the wick and light it. Across the water, someone lights a window in answer.'], after: 'The lantern burns steadily.', idle: 'An unlit lantern, its glass clouded with salt.' },
      { id: 'lan2', x: 30, y: 38, look: 'post', name: 'Causeway Lantern', quest: 's_lantern', group: 'lantern', sound: 'fire', text: ['A family of frogs has moved in. You light it carefully, around them.'], after: 'The frogs seem pleased.', idle: 'An unlit lantern. Something inside it blinks.' },
      { id: 'lan3', x: 53, y: 20, look: 'post', name: 'Causeway Lantern', quest: 's_lantern', group: 'lantern', sound: 'fire', text: ['The last one. Its light runs along the wet planks all the way back to Stiltwater.'], after: 'The lantern burns steadily.', idle: 'An unlit lantern, leaning.' },
      { id: 'cairn2', x: 7, y: 37, look: 'cairn', name: 'Ringer’s Cairn', quest: 's_cairns', group: 'cairn', text: ['The stones are half drowned. “Sister Ide, 28 years. She forgot her sister.”'], after: '“Sister Ide, 28 years. She forgot her sister.”', idle: 'A small stack of stones, slick with weed.' }],
    bounties: [{ id: 'b_mudjaw', x: 32, y: 7, foe: 'mudjaw', level: 9, quest: 's_mudjaw', text: 'What you took for the end of the causeway opens one yellow eye.' }],
    chests: 7, ore: 5, roam: 8,
    encounters: [{ foes: ['bogslime', 'adder'], w: 4 }, { foes: ['eel', 'eel'], w: 4 }, { foes: ['ringer', 'chorister'], w: 3 }, { foes: ['toadking', 'adder'], w: 3 }, { foes: ['ringer', 'bogslime', 'eel'], w: 3 }, { foes: ['toadking', 'bogslime'], w: 2 }],
    loot: { tier: 2, luck: 0.3, items: [['tonic', 4], ['tonic2', 2], ['ether', 4], ['antidote', 3], ['m_bogiron', 4], ['e_storm', 1], ['e_dark', 1], ['whetstone', 2]] }
  },

  peaks: {
    name: 'Ironcrag Peaks', tier: 3, level: [9, 13], w: 56, h: 42, seed: 5,
    land: { edge: 'M', water: 0.17, rock: 0.62, tree: 0.62, grass: 0.38 },
    look: { ground: '#c9d6d8', tall: '#8fa8a4', road: '#a39a8c', water: '#7fb8d0', leaf: '#3f6a62', trunk: '#5a4636', tree: 'pine', rock: '#74828c', snow: '#f4fafb', roof: '#4a5a6c', wall: '#b8aa94', tower: '#7f8790', vein: '#9ad0ee', air: 'snow' },
    theme: { kind: 'peaks', sky: ['#5b83a6', '#e8d8c8'], far: '#8597ab', mid: '#55677c', ground: '#9aa9ad', glow: '#ffffff' },
    music: { root: 98, scale: [0, 2, 3, 7, 10], tempo: 0.6, density: 0.3 },
    town: { x: 27, y: 28, buildings: [{ kind: 'inn', dx: -7, dy: -4, npc: 'marta' }, { kind: 'shop', dx: -1, dy: -5, npc: 'finch' }, { kind: 'smith', dx: 5, dy: -4, npc: 'harl' }, { kind: 'house', dx: 5, dy: 2, text: 'A slate by the door lists who is underground. Six names have no tick.' }] },
    shrines: [{ id: 'sh_anvil', name: 'Anvilrest Shrine', x: 22, y: 32 }, { id: 'sh_eyrie', name: 'Eyrie Shrine', x: 11, y: 13 }],
    gate: { x: 40, y: 9, dungeon: 'coldforge' },
    exits: [{ x: 26, y: 41, to: { region: 'vale', x: 30, y: 2 } }, { x: 55, y: 24, to: { region: 'wastes', x: 2, y: 20 }, needs: 'road_wastes', closed: 'The eastern stair drops away into blowing sand. You cannot see the bottom, or the next step.' }],
    spots: [{ id: 'cairn3', x: 49, y: 35, look: 'cairn', name: 'Ringer’s Cairn', quest: 's_cairns', group: 'cairn', text: ['Iron nails hold these stones together. “Bram, 33 years. He forgot how to be tired.”'], after: '“Bram, 33 years. He forgot how to be tired.”', idle: 'A small stack of stones, pinned with iron nails.' }],
    bounties: [{ id: 'b_hoarfang', x: 8, y: 25, foe: 'hoarfang', level: 13, quest: 's_hoarfang', text: 'The snowbank stands up.' }],
    chests: 7, ore: 8, roam: 8,
    encounters: [{ foes: ['crag', 'crag'], w: 4 }, { foes: ['scree', 'emberling'], w: 3 }, { foes: ['harpy', 'harpy'], w: 3 }, { foes: ['kobold', 'kobold', 'emberling'], w: 3 }, { foes: ['rimewitch', 'crag'], w: 3 }, { foes: ['scree', 'harpy', 'rimewitch'], w: 2 }],
    loot: { tier: 3, luck: 0.4, items: [['tonic2', 5], ['ether', 3], ['ether2', 2], ['icepot', 3], ['m_steel', 5], ['e_frost', 2], ['e_fire', 1], ['incense', 2]] }
  },

  wastes: {
    name: 'Whispering Wastes', tier: 4, level: [13, 17], w: 62, h: 44, seed: 11,
    land: { edge: 'M', water: 0.1, rock: 0.76, tree: 0.72, grass: 0.33 },
    look: { ground: '#dcb87c', tall: '#b08a48', road: '#efd9a8', water: '#4aa39a', leaf: '#b0804e', trunk: '#7a5430', tree: 'spire', rock: '#b07c4c', roof: '#a8503c', wall: '#e8cf9c', tower: '#b8935c', vein: '#ffe9a0', air: 'sand' },
    theme: { kind: 'wastes', sky: ['#c98a52', '#f6dca0'], far: '#c99a62', mid: '#a87444', ground: '#cfa468', glow: '#fff3cc' },
    music: { root: 104, scale: [0, 1, 4, 5, 7, 8], tempo: 0.58, density: 0.3 },
    town: { x: 28, y: 24, buildings: [{ kind: 'inn', dx: -7, dy: -4, npc: 'oba' }, { kind: 'shop', dx: -1, dy: -5, npc: 'tariq' }, { kind: 'smith', dx: 5, dy: -4, npc: 'ines' }, { kind: 'house', dx: -7, dy: 3, text: 'Chalk covers the door: a name, crossed out, written again, crossed out.' }] },
    shrines: [{ id: 'sh_lastwell', name: 'Lastwell Shrine', x: 32, y: 29 }, { id: 'sh_pillar', name: 'Broken Pillar Shrine', x: 50, y: 32 }],
    gate: { x: 12, y: 11, dungeon: 'echoes' },
    exits: [{ x: 30, y: 43, to: { region: 'marsh', x: 38, y: 2 } }, { x: 0, y: 20, to: { region: 'peaks', x: 52, y: 24 } }, { x: 44, y: 0, to: { region: 'citadel', x: 26, y: 37 }, needs: 'road_citadel', closed: 'A wall of black glass, perfectly smooth. You can hear your own heartbeat reflected in it. Nothing opens it yet.' }],
    spots: [{ id: 'well1', x: 10, y: 34, look: 'well', name: 'Dry Well', quest: 's_wells', group: 'well', sound: 'frost', text: ['You lower the charm stone. A long wait. Then, far down, a splash.'], after: 'Cool air rises from the well.', idle: 'A dry well. A pebble dropped in makes no sound at all.' },
      { id: 'well2', x: 52, y: 14, look: 'well', name: 'Dry Well', quest: 's_wells', group: 'well', sound: 'frost', text: ['The rope comes up dark and wet. A lizard arrives almost at once.'], after: 'Three lizards now.', idle: 'A dry well, half filled with sand.' },
      { id: 'well3', x: 26, y: 8, look: 'well', name: 'Dry Well', quest: 's_wells', group: 'well', sound: 'frost', text: ['This one answers immediately, as though it had been waiting to be asked.'], after: 'The water is close to the top.', idle: 'A dry well. Someone has left flowers.' },
      { id: 'cairn4', x: 55, y: 38, look: 'cairn', name: 'Ringer’s Cairn', quest: 's_cairns', group: 'cairn', text: ['Sand has polished the words almost flat. “Here is a king. We forget the rest.”'], after: '“Here is a king. We forget the rest.”', idle: 'A small stack of stones, polished by sand.' }],
    bounties: [{ id: 'b_sandmaw', x: 44, y: 21, foe: 'sandmaw', level: 17, quest: 's_sandmaw', text: 'The dune ahead of you was not there this morning.' }],
    chests: 8, ore: 7, roam: 9,
    encounters: [{ foes: ['glassscorp', 'glassscorp'], w: 4 }, { foes: ['dunewyrm', 'mirageeye'], w: 3 }, { foes: ['mourner', 'mourner', 'courtier'], w: 3 }, { foes: ['sundrake', 'glassscorp'], w: 3 }, { foes: ['courtier', 'courtier', 'mirageeye'], w: 2 }, { foes: ['sundrake', 'dunewyrm'], w: 2 }],
    loot: { tier: 4, luck: 0.5, items: [['tonic2', 5], ['tonic3', 2], ['ether2', 4], ['stormjar', 3], ['m_sunglass', 5], ['e_fire', 1], ['e_dark', 2], ['e_light', 1], ['stew', 2]] }
  },

  citadel: {
    name: 'Obsidian Citadel', tier: 5, level: [17, 20], w: 54, h: 40, seed: 4,
    land: { edge: 'M', water: 0.24, rock: 0.7, tree: 0.64, grass: 0.36 },
    look: { ground: '#4e5262', tall: '#6e5478', road: '#81859a', water: '#c8502f', leaf: '#2b2e3b', trunk: '#1a1c24', tree: 'shard', rock: '#343848', snow: '#8d94b4', roof: '#8a4a3c', wall: '#8c8a92', tower: '#2f3342', vein: '#c79af2', air: 'ash' },
    theme: { kind: 'citadel', sky: ['#2a2638', '#a8584a'], far: '#3c3a50', mid: '#24232f', ground: '#474a58', glow: '#ffb070' },
    music: { root: 87, scale: [0, 1, 5, 7, 8], tempo: 0.66, density: 0.28 },
    town: { x: 26, y: 27, buildings: [{ kind: 'inn', dx: -7, dy: -4, npc: 'hob2' }, { kind: 'shop', dx: -1, dy: -5, npc: 'sable2' }, { kind: 'smith', dx: 5, dy: -4, npc: 'dunna2' }] },
    shrines: [{ id: 'sh_breach', name: 'Breach Camp Shrine', x: 21, y: 31 }, { id: 'sh_foot', name: 'Spirefoot Shrine', x: 33, y: 12 }],
    gate: { x: 26, y: 8, dungeon: 'spire' },
    exits: [{ x: 26, y: 39, to: { region: 'wastes', x: 44, y: 2 } }],
    spots: ['A shield, its crest worn smooth. You scratch a name on it from the list: “Corin.”', 'A lute with one string. The list says “Vesna, who sang flat”.', 'A pair of very small boots, kept for someone. “Tam’s father.”', 'No marker, only a circle of black glass where the ground melted. The last name fits here.'].map((text, i) => ({ id: `grave${i}`, x: [9, 45, 44, 10][i], y: [12, 14, 31, 25][i], look: 'grave', name: 'Unmarked Grave', quest: 's_graves', group: 'grave', text: [text], after: 'A name, freshly cut.', idle: 'A grave with no name on it.' })).concat([
      { id: 'cairn5', x: 38, y: 22, look: 'cairn', name: 'Ringer’s Cairn', quest: 's_cairns', group: 'cairn', text: ['There are only four stones. The top one is blank. Beside it, in charcoal, a careful hand: “not yet. — A.”'], after: '“not yet. — A.”', idle: 'A small stack of stones. It looks unfinished.' }]),
    bounties: [{ id: 'b_rook', x: 46, y: 22, foe: 'blackrook', level: 20, quest: 's_rook', text: 'A nest of spoons, buckles, lockets and one glass eye. Its owner lands behind you.' }],
    chests: 7, ore: 7, roam: 9,
    encounters: [{ foes: ['blackknight', 'archer'], w: 4 }, { foes: ['gargoyle', 'gargoyle'], w: 3 }, { foes: ['nightmaw', 'whisperer'], w: 3 }, { foes: ['stormeye', 'archer', 'archer'], w: 3 }, { foes: ['blackknight', 'whisperer', 'stormeye'], w: 2 }, { foes: ['nightmaw', 'gargoyle'], w: 2 }],
    loot: { tier: 5, luck: 0.6, items: [['tonic3', 5], ['ether2', 4], ['dawnvial', 3], ['m_obsidian', 5], ['e_light', 2], ['e_dark', 1], ['stew', 2]] }
  }
};

/* ════════ Shops ════════ */

export const SHOPS = {
  vale: { name: 'Pell’s Dry Goods', stock: ['tonic', 'ether', 'salts', 'firepot'], gear: { tier: 1, count: 6, luck: 0.3 } },
  marsh: { name: 'The Dry Shelf', stock: ['tonic', 'tonic2', 'ether', 'salts', 'antidote', 'firepot', 'whetstone', 'stew'], gear: { tier: 2, count: 6, luck: 0.35 } },
  peaks: { name: 'Finch and Daughter', stock: ['tonic2', 'ether', 'ether2', 'salts', 'antidote', 'icepot', 'incense', 'stew', 'e_frost', 'e_fire'], gear: { tier: 3, count: 7, luck: 0.4 } },
  wastes: { name: 'Tariq’s Shade', stock: ['tonic2', 'tonic3', 'ether2', 'salts', 'antidote', 'stormjar', 'whetstone', 'incense', 'stew', 'e_storm', 'e_earth'], gear: { tier: 4, count: 7, luck: 0.45 } },
  citadel: { name: 'Sable’s Last Shelf', stock: ['tonic3', 'ether2', 'salts', 'antidote', 'dawnvial', 'stormjar', 'whetstone', 'incense', 'stew', 'e_light', 'e_dark'], gear: { tier: 5, count: 8, luck: 0.6 } }
};

/* ════════ People ════════
 * dx, dy are steps from the town centre. talk lines unlock in order: `after` is a flag, a finished quest or a cleared dungeon.
 */
const who = (c1, c2, c3, head, x = {}) => ({ c1, c2, c3, head, ...x });
const MAREN = who('#6a7d5a', '#4a3a30', '#d9974f', 'long', { hair: '#d8d4c8', weapon: 'staff' });

export const NPCS = {
  maren: { name: 'Old Maren', region: 'vale', dx: -2, dy: 1, sprite: MAREN, talk: [
    { lines: ['Hollowroot Tower is north-east, past the orchard road. If a thing is made of roots, set it on fire. That is all my wisdom.', 'When a foe’s stance breaks, that is when you hit it with everything. Watch what they are about to do, too. They cannot help showing you.'] },
    { after: 'hollowroot', lines: ['I heard it. I was in the garden and I sat straight down in the beans.', 'I remembered my mother’s laugh. I had not noticed it was gone. That is the worst of it, you know. You do not notice.'] },
    { after: 'coldforge', lines: ['Three bells. You can hear them argue with each other at dusk.', 'I had a brother who used to say they were in the wrong key. He rang the Fifth. We do not write.'] }] },
  tam: { name: 'Tam', region: 'vale', dx: 3, dy: 2, sprite: who('#5f8fb0', '#2f4a5c', '#f0c868', 'hair', { hair: '#b8763a' }), talk: [
    { lines: ['I’m counting everybody. If I count every day then nobody can get forgotten. You’re thirty-one to thirty-four.'] }, { after: 'hollowroot', lines: ['Did you hear it? It went right through my feet!', 'You’re still thirty-one to thirty-four, but now I do it for fun.'] }] },
  wenna: { name: 'Wenna the Shepherd', region: 'vale', at: [35, 33], sprite: who('#a8885a', '#5a4a34', '#f0e8d4', 'hood', { weapon: 'staff' }), talk: [{ lines: ['Forty-one sheep. Forty, if you count the one that thinks it is a dog.'] }, { after: 's_wolves', lines: ['Quiet nights now. The sheep are bored. It is wonderful.'] }] },
  nan: { name: 'Nan Threlkeld', region: 'vale', dx: -7, dy: 3, sprite: who('#a86a7a', '#5a3440', '#f0e8d4', 'long', { hair: '#eeeae0' }), talk: [{ lines: ['Sit, sit. I would offer you tea but there is the matter of the kettle.'] }, { after: 's_kettle', lines: ['Two notes, hear that? My husband proposed over that kettle. I had the words but not the tune.'] }] },
  hob: { name: 'Hob', region: 'vale', indoors: true, sprite: who('#b07a4a', '#5a3a24', '#f0e8d4', 'hair', { hair: '#3a2a1e' }), service: { type: 'inn', name: 'the Snuffed Candle', price: 15 } },
  pell: { name: 'Pell', region: 'vale', indoors: true, sprite: who('#7a9a5a', '#3a4a2a', '#f0c868', 'hat'), service: { type: 'shop', id: 'vale' }, talk: [{ lines: ['Tonics are red, draughts are blue, fire pots go away from you.'] }] },
  dunna: { name: 'Dunna', region: 'vale', indoors: true, sprite: who('#5a5f66', '#2f3338', '#ff9a4a', 'long', { hair: '#2a2024', skin: '#a8714a', weapon: 'mace' }), service: { type: 'smith', name: 'Dunna’s Forge', tier: 1 }, talk: [{ lines: ['Bring ore, bring gold, bring patience. I can improve what you have or make you something new.'] }] },

  odda: { name: 'Reeve Odda', region: 'marsh', dx: -2, dy: 1, sprite: who('#4f7a80', '#24404a', '#e0b45a', 'long', { hair: '#5a4a3a', skin: '#c08a62' }), talk: [
    { lines: ['The Drowned Belfry is south-east, down the long causeway. Turn the sluice wheels inside and the bars trade places: blue for red, red for blue.'] },
    { after: 'drowned', lines: ['The water has dropped a hand’s width. We found a road under it. We found a whole bakery.'] }] },
  brindle: { name: 'Brindle', region: 'marsh', dx: 3, dy: 2, sprite: who('#8a7a4a', '#4a4024', '#ffd27a', 'hat'), talk: [{ lines: ['I light the causeway. That is to say, I used to, and then I could not think where the lanterns were.'] }, { after: 's_lantern', lines: ['I sit out here and look at them. My wife says I am showing off. I am.'] }] },
  yarrow: { name: 'Yarrow Eelwife', region: 'marsh', at: [10, 28], sprite: who('#6a8a7a', '#2f4a44', '#ff9f40', 'hood', { weapon: 'dagger' }), talk: [{ lines: ['Slippery is a compliment, where I come from.'] }, { after: 's_eels', lines: ['Best boots in the marsh, and I have the only pair. For now.'] }] },
  wick: { name: 'Wick', region: 'marsh', indoors: true, sprite: who('#7a5a7a', '#3a2a40', '#ffe9a8', 'hair', { hair: '#c8b088' }), service: { type: 'inn', name: 'the Ninth Step', price: 35 } },
  sable: { name: 'Sable', region: 'marsh', indoors: true, sprite: who('#3f4f5f', '#1f2a34', '#83cbb2', 'long', { hair: '#1a1a22', skin: '#7a4e36' }), service: { type: 'shop', id: 'marsh' }, talk: [{ lines: ['Everything here is dry. That is the entire sales pitch.'] }] },
  gorse: { name: 'Gorse', region: 'marsh', indoors: true, sprite: who('#7a6a4a', '#3a3424', '#c8502f', 'horns', { weapon: 'axe' }), service: { type: 'smith', name: 'The Bog Forge', tier: 2 }, talk: [{ lines: ['Bog iron. Pulled from the mud, still thinks it is mud. We correct it.'] }] },

  harl: { name: 'Smith-Thane Harl', region: 'peaks', indoors: true, sprite: who('#6a5a5a', '#2f2628', '#ffb03a', 'horns', { weapon: 'mace', skin: '#c89070' }), service: { type: 'smith', name: 'Anvilrest Great Forge', tier: 3 }, talk: [
    { lines: ['My grandfather helped build the thing in Coldforge. A heart, the ringer asked for. We should have asked what for.'] }, { after: 'coldforge', lines: ['It stopped easy, at the end? Good. Good. He was a kind man, Bram. He used to fix toys.'] }] },
  edda: { name: 'Edda Coldstair', region: 'peaks', dx: -2, dy: 1, sprite: who('#7a9ab0', '#34506a', '#f4fafb', 'hood', { weapon: 'bow' }), talk: [{ lines: ['On ice you go until something stops you. Look for the rock before you step, not after.'] }, { after: 's_hoarfang', lines: ['I went up to the pass and stood there a while. Nothing came. I cried a bit, then I had lunch.'] }] },
  pim: { name: 'Pim', region: 'peaks', dx: 3, dy: 2, sprite: who('#a86a3a', '#4a3020', '#f0c868', 'hair', { hair: '#6a3a24', skin: '#d8a880' }), talk: [{ lines: ['Da is underground. He is on the slate. There’s no tick yet, but there is chalk.'] }, { after: 'coldforge', lines: ['THERE’S A TICK! There’s SIX ticks!'] }] },
  sorrel: { name: 'Sorrel the Trapper', region: 'peaks', at: [13, 32], sprite: who('#6a6a4a', '#34342a', '#c8a060', 'hood', { weapon: 'dagger' }), talk: [{ lines: ['Cold? No. Cold is when the fire goes out from respect.'] }, { after: 's_hides', lines: ['Sixteen miners in fur collars. They look like a choir of bears.'] }] },
  marta: { name: 'Marta', region: 'peaks', indoors: true, sprite: who('#b0604a', '#5a2f28', '#f0e8d4', 'long', { hair: '#7a4a2a' }), service: { type: 'inn', name: 'the Warm Ledge', price: 60 } },
  finch: { name: 'Finch', region: 'peaks', indoors: true, sprite: who('#c8a04a', '#5a4420', '#4a8a9a', 'hat', { skin: '#9a6a48' }), service: { type: 'shop', id: 'peaks' }, talk: [{ lines: ['My daughter does the prices. I do the apologising.'] }] },

  yusra: { name: 'Yusra Farwalker', region: 'wastes', dx: -2, dy: 1, sprite: who('#c86a4a', '#5a2f3a', '#ffe08a', 'hood', { weapon: 'staff', skin: '#9a6440' }), talk: [
    { lines: ['The Tomb of Echoes is north-west. Its gates listen for chimes, and the order is always written down somewhere near. Read before you ring.'] },
    { after: 'echoes', lines: ['We carved a stone for him. We put every king’s name on it that we know. One of them will be right.'] }] },
  dela: { name: 'Dela', region: 'wastes', dx: 3, dy: 2, sprite: who('#4a8a8a', '#1f4a4a', '#f0e8d4', 'long', { hair: '#2a1a14', skin: '#a8714a' }), talk: [{ lines: ['My mother dug every well from here to the salt flats. She could smell water. I can only smell camel.'] }, { after: 's_wells', lines: ['Three wells! She would have pretended not to be impressed. For at least a minute.'] }] },
  korin: { name: 'Korin Glassblower', region: 'wastes', at: [40, 35], sprite: who('#8a6aa0', '#3a2a4a', '#9fe0d0', 'hair', { hair: '#e8d8b0', skin: '#c89868' }), talk: [{ lines: ['Sand, heat, breath. That is all glass is. That is all anybody is, out here.'] }, { after: 's_glass', lines: ['Forty lamps from one scorpion’s back. Do not tell the customers.'] }] },
  oba: { name: 'Oba', region: 'wastes', indoors: true, sprite: who('#d0a04a', '#6a4a24', '#a8503c', 'hood', { skin: '#7a4a30' }), service: { type: 'inn', name: 'the Last Shade', price: 95 } },
  tariq: { name: 'Tariq', region: 'wastes', indoors: true, sprite: who('#5a7ab0', '#24344f', '#ffd75a', 'hat', { skin: '#a87850' }), service: { type: 'shop', id: 'wastes' }, talk: [{ lines: ['Water is free. Shade is free. Everything else pays for the water and the shade.'] }] },
  ines: { name: 'Ines', region: 'wastes', indoors: true, sprite: who('#8a5a3a', '#3a2418', '#ffe9a0', 'long', { hair: '#1f1a18', skin: '#b88058', weapon: 'mace' }), service: { type: 'smith', name: 'The Sun Anvil', tier: 4 }, talk: [{ lines: ['Sunglass must be struck at noon. Or at least with feeling.'] }] },

  maren2: { name: 'Old Maren', region: 'citadel', dx: -2, dy: 1, sprite: MAREN, talk: [
    { lines: ['I walked. It took nine days. I told every milestone where I was going so that I could ask on the way back.', 'If he is still in there, let him speak before you hit him. He was always slow to start.'] },
    { after: 'spire', lines: ['This morning I forgot the word for “ladle”. So did four other people. We stood in the kitchen laughing until it came back.', 'That is all it costs, split between us. One small word, now and then. Go home, you four. Or go and look at the sea.'] }] },
  ansel: { name: 'Captain Ansel', region: 'citadel', dx: 3, dy: 2, sprite: who('#7a8290', '#343a46', '#e0604f', 'helm', { weapon: 'shield' }), talk: [{ lines: ['The Spire’s rooms do not join up the way rooms should. If you see violet light on the floor, stand on it. It goes somewhere.'] }, { after: 'spire', lines: ['My people are remembering their own names. Roll call took an hour. Best hour of my life.'] }] },
  vesper: { name: 'Vesper', region: 'citadel', at: [36, 30], sprite: who('#5a4a6a', '#241c30', '#d8b8ff', 'hood', { skin: '#8a5a44' }), talk: [{ lines: ['Rooks remember faces, you know. For years. It is a comfort and also a threat.'] }, { after: 's_rook', lines: ['I am posting everything back. Forty-three parcels so far. One is just labelled “eye”.'] }] },
  hob2: { name: 'Hob', region: 'citadel', indoors: true, sprite: who('#b07a4a', '#5a3a24', '#f0e8d4', 'hair', { hair: '#3a2a1e' }), service: { type: 'inn', name: 'the Snuffed Candle, tent edition,', price: 140 } },
  sable2: { name: 'Sable', region: 'citadel', indoors: true, sprite: who('#3f4f5f', '#1f2a34', '#83cbb2', 'long', { hair: '#1a1a22', skin: '#7a4e36' }), service: { type: 'shop', id: 'citadel' }, talk: [{ lines: ['Followed the money. The money was following you.'] }] },
  dunna2: { name: 'Dunna', region: 'citadel', indoors: true, sprite: who('#5a5f66', '#2f3338', '#ff9a4a', 'long', { hair: '#2a2024', skin: '#a8714a', weapon: 'mace' }), service: { type: 'smith', name: 'Dunna’s Field Forge', tier: 5 }, talk: [{ lines: ['Obsidian. Glass that thinks it is a knife. I like its confidence.'] }] }
};

/* ════════ Quests ════════ */

const goal = (type, target, label, count = 1, x = {}) => ({ type, target, label, count, ...x });

export const QUESTS = {
  /* Main story */
  m1: { name: 'The First Silence', main: true, region: 'vale', turnIn: 'maren', next: 'm2', desc: 'The Vale’s bell has stopped. Something is sitting on it.',
    stages: [{ text: 'Follow the orchard road north-east from Lowbell to Hollowroot Tower.', objectives: [goal('reach', 'hollowroot', 'Enter Hollowroot Tower')] },
      { text: 'Climb to the top of Hollowroot and free the bell.', objectives: [goal('clear', 'hollowroot', 'Free the first bell')] }],
    thanks: ['You brought it back. And my successor?', 'I see. She always did hate stairs. I suppose she decided not to do them any more.', 'The Marsh has been quiet since October. The Causeway Gate will open for you now. Ask for Reeve Odda in Stiltwater.'],
    rewards: { xp: 260, gold: 150, items: [{ id: 't_copper', rarity: 1 }], flags: ['road_marsh'] } },
  m2: { name: 'Under the Water', main: true, region: 'marsh', turnIn: 'odda', next: 'm3', desc: 'The Marsh’s bell is under water, and still being sung to.',
    stages: [{ text: 'Take the east road out of the Vale, through the Causeway Gate.', objectives: [goal('reach', 'marsh', 'Reach the Sunken Marsh')] },
      { text: 'Find Reeve Odda in the village of Stiltwater.', objectives: [goal('talk', 'odda', 'Speak with Reeve Odda')], flags: ['door_drowned'] },
      { text: 'Go down into the Drowned Belfry, south-east of Stiltwater.', objectives: [goal('clear', 'drowned', 'Free the second bell')] }],
    thanks: ['We felt it in the stilts. The whole village hummed.', 'Abbess Merrow taught my mother to read. I am glad she can stop singing.', 'A runner came down from Ironcrag. Their miners have dug the pass clear from the top. They want to know who is ringing bells, and could you please hurry.'],
    rewards: { xp: 900, gold: 380, items: [{ id: 't_lantern', rarity: 1 }], flags: ['road_peaks'] } },
  m3: { name: 'A Heart That Would Not Tire', main: true, region: 'peaks', turnIn: 'harl', next: 'm4', desc: 'Something in Coldforge has not stopped hammering for a century.',
    stages: [{ text: 'Go back to the Vale and take the north pass up to Ironcrag.', objectives: [goal('reach', 'peaks', 'Reach the Ironcrag Peaks')] },
      { text: 'Speak with Smith-Thane Harl at the forge in Anvilrest.', objectives: [goal('talk', 'harl', 'Speak with Smith-Thane Harl')], flags: ['door_coldforge'] },
      { text: 'Go down through Coldforge Deep and still the thing at the bottom.', objectives: [goal('clear', 'coldforge', 'Free the third bell')] }],
    thanks: ['The hammering stopped. I had heard it every day of my life. I thought I had gone deaf.', 'He gave the bell so much of himself that he forgot he was allowed to stop. Bells do that, I think. Nobody writes it down.', 'The wind has dropped over the Wastes. Go by our east stair or by the salt road through the Marsh. Find Yusra Farwalker.'],
    rewards: { xp: 2300, gold: 800, items: [{ id: 't_horn', rarity: 2 }], flags: ['road_wastes'] } },
  m4: { name: 'Names in the Sand', main: true, region: 'wastes', turnIn: 'yusra', next: 'm5', desc: 'A king rang the fourth bell until he could not say who was ringing it.',
    stages: [{ text: 'Cross into the Whispering Wastes, from the Peaks or the Marsh.', objectives: [goal('reach', 'wastes', 'Reach the Whispering Wastes')] },
      { text: 'Find Yusra Farwalker at Lastwell.', objectives: [goal('talk', 'yusra', 'Speak with Yusra Farwalker')], flags: ['door_echoes'] },
      { text: 'Enter the Tomb of Echoes, north-west of Lastwell.', objectives: [goal('clear', 'echoes', 'Free the fourth bell')] }],
    thanks: ['Four. So you know, now, what the bells are paid in.', 'Every peal takes a memory from whoever holds the rope. It always has. The ringers knew. They told no one, because someone would still have to ring.', 'Someone at the Citadel decided to stop paying. The black wall in the north has cracked. An old woman went through it this morning, talking to the milestones.'],
    rewards: { xp: 5200, gold: 1500, items: [{ id: 't_hourglass', rarity: 2 }], flags: ['road_citadel'] } },
  m5: { name: 'The Fifth Bell', main: true, region: 'citadel', desc: 'The last bell is cracked, and the man who cracked it is still beside it.',
    stages: [{ text: 'Take the north road out of the Wastes, through the cracked wall.', objectives: [goal('reach', 'citadel', 'Reach the Obsidian Citadel')] },
      { text: 'Old Maren is at the Breach Camp. Hear what she has to say.', objectives: [goal('talk', 'maren2', 'Speak with Old Maren')], flags: ['door_spire'] },
      { text: 'Climb the Silent Spire. Find Aurel. Then face what comes when a bell goes quiet.', objectives: [goal('clear', 'spire', 'Reach the fifth bell')] }],
    rewards: { xp: 9000, gold: 3000, flags: ['the_end'] } },

  /* Candlewick Vale */
  s_wolves: { name: 'Wolves at the Fold', region: 'vale', giver: 'wenna', turnIn: 'wenna', offer: ['They used to run from the bell. Now they sit on the hill and watch me count.', 'Thin them out for me? Five would send the message.'], thanks: ['I counted twice. All here. Take this, it was my father’s, and he was a coward in it for sixty years.'], desc: 'Wenna’s flock is being watched from the hill.',
    stages: [{ text: 'Drive off wolves in the Vale. They like tall grass.', objectives: [goal('kill', 'fenwolf', 'Fold Wolves driven off', 5)] }], rewards: { xp: 150, gold: 90, items: [{ id: 'a_ring', rarity: 2 }] } },
  s_kettle: { name: 'Nan’s Kettle', region: 'vale', giver: 'nan', turnIn: 'nan', offer: ['There is a tune I have lost, and it is in my kettle, and my kettle is lost too.', 'My grandson took it camping, south-west somewhere. He came back without it. He came back without knowing he had been.'], thanks: ['That is it. That is the tune. Oh, there he is.', 'Sorry. My husband, I mean. Here, take these, I have plenty.'], desc: 'Nan Threlkeld wants her kettle back, for the sound of it.',
    stages: [{ text: 'Search the south-west of the Vale for an old camp.', objectives: [goal('collect', 'k_kettle', 'Find the dented kettle', 1, { consume: true })] }], rewards: { xp: 130, gold: 60, items: [{ id: 'tonic', n: 4 }, { id: 't_feather', rarity: 1 }] } },
  s_candles: { name: 'Honey for the Wake', region: 'vale', giver: 'hob', turnIn: 'hob', offer: ['We light a candle for everyone who went up the tower. I am out of wax, and I have had to write a list of who they were.', 'Bees in the long grass carry waxcomb. Six pieces would do it.'], thanks: ['Eleven candles. I read the list out loud. Every one of them got a story.'], desc: 'Hob is short of wax, and long on names.',
    stages: [{ text: 'Gather waxcomb from Wax Bees in the Vale.', objectives: [goal('collect', 'm_waxcomb', 'Waxcomb', 6, { consume: true })] }], rewards: { xp: 140, gold: 110, items: [{ id: 'e_light' }] } },
  s_cairns: { name: 'The Ringers’ Cairns', region: 'vale', giver: 'maren', turnIn: 'maren2', requires: { quests: ['m1'] }, offer: ['One more thing, and there is no hurry in it.', 'We ringers bury our own, out of the way, with a line about what they lost. One cairn in each land. I would like someone to read them.', 'You can tell me at the end. I expect I shall have gone on ahead.'], thanks: ['Osric. Ide. Bram. Some king. And a blank one, with his initial.', 'He wrote “not yet”. The fool. The dear fool. Take this, it was meant for a ringer. It will do for four.'], desc: 'Every region has one small cairn, and one line to read.',
    stages: [{ text: 'Find and read the cairn hidden in each of the five regions.', objectives: [goal('use', 'cairn', 'Cairns read', 5)] }], rewards: { xp: 4500, gold: 900, items: [{ id: 't_star', rarity: 3 }] } },

  /* Sunken Marsh */
  s_lantern: { name: 'Lanterns on the Causeway', region: 'marsh', giver: 'brindle', turnIn: 'brindle', offer: ['Three lanterns, and I have forgotten where I put them. They are twelve feet tall.', 'North-west, south, and far to the east, I think. Would you light them?'], thanks: ['There they are. Look at that. It looks like somewhere people live.'], desc: 'Three lanterns have gone dark along the causeway.',
    stages: [{ text: 'Find and light three causeway lanterns in the Marsh.', objectives: [goal('use', 'lantern', 'Lanterns lit', 3)] }], rewards: { xp: 520, gold: 240, items: [{ id: 't_frogstone', rarity: 2 }] } },
  s_eels: { name: 'The Eel Tax', region: 'marsh', giver: 'yarrow', turnIn: 'yarrow', offer: ['The eels have taken two nets, one boat and my left boot. I would like to be repaid in eel.', 'Seven skins. I am making boots.'], thanks: ['Lovely. These are the left ones. The right ones will have to wait until they rob me again.'], desc: 'Yarrow means to collect what she is owed.',
    stages: [{ text: 'Collect skins from creatures of the Marsh. Causeway Eels carry the most.', objectives: [goal('collect', 'm_eelskin', 'Eel skins', 7, { consume: true })] }], rewards: { xp: 480, gold: 320, items: [{ id: 'ether', n: 4 }] } },
  s_mudjaw: { name: 'Bounty: Old Mudjaw', region: 'marsh', giver: 'odda', turnIn: 'odda', requires: { quests: ['s_lantern'], level: 7 }, offer: ['With the lanterns lit we can finally see what has been eating the causeway. We preferred not knowing.', 'It lies up in the north, near the salt road. Take care. It is very old and extremely unbothered.'], thanks: ['We will build it a tenth time, then. Properly.'], desc: 'Something large has been eating the causeway.',
    stages: [{ text: 'Find Old Mudjaw in the north of the Marsh.', objectives: [goal('kill', 'mudjaw', 'Defeat Old Mudjaw')] }], rewards: { xp: 900, gold: 500, items: [{ id: 'w_reedcutter', rarity: 3 }] } },

  /* Ironcrag Peaks */
  s_letters: { name: 'Letters Uphill', region: 'marsh', giver: 'wick', turnIn: 'edda', requires: { flags: ['road_peaks'] }, offer: ['The post has not gone up to Ironcrag since the snow. I have two letters and a guilty conscience.', 'One for little Pim at Anvilrest, one for Edda Coldstair. Would you?'], thanks: ['From my sister! She says it is damp. She always says it is damp.', 'Oh. She says she remembers my birthday now. It was last month. She is sorry. Oh, that is the best letter.'], desc: 'Wick has two letters for Anvilrest.',
    stages: [{ text: 'Carry the first letter to Pim in Anvilrest.', objectives: [goal('talk', 'pim', 'Give Pim the letter')] }, { text: 'Now find Edda Coldstair, also in Anvilrest.', objectives: [goal('talk', 'edda', 'Give Edda the letter')] }], rewards: { xp: 1100, gold: 380, items: [{ id: 'ether2', n: 2 }] } },
  s_hides: { name: 'Collars for the Deep Shift', region: 'peaks', giver: 'sorrel', turnIn: 'sorrel', offer: ['Sixteen miners going back down, and not one warm neck between them.', 'Bring me eight frost hides. They stay cold on the outside, which means the inside is you.'], thanks: ['Good hides. You left the ears on. Pim will want the ears.'], desc: 'The miners need warm collars before the next shift.',
    stages: [{ text: 'Collect frost hides from creatures of the Peaks.', objectives: [goal('collect', 'm_frosthide', 'Frost hides', 8, { consume: true })] }], rewards: { xp: 1300, gold: 620, items: [{ id: 'l_fur', rarity: 2 }] } },
  s_hoarfang: { name: 'Bounty: Hoarfang', region: 'peaks', giver: 'edda', turnIn: 'edda', requires: { level: 11 }, offer: ['He was my hound. He dug men out of the snow for eleven years.', 'The bell stopped, and he went up to the west pass, and he does not know me. I cannot be the one to do it.'], thanks: ['Did he know you were there? Was he frightened?', 'No. He would not have been. Thank you. This was his.'], desc: 'Edda’s hound went into the pass and came back something else.',
    stages: [{ text: 'Find Hoarfang in the far west of the Peaks.', objectives: [goal('kill', 'hoarfang', 'Lay Hoarfang to rest')] }], rewards: { xp: 2200, gold: 900, items: [{ id: 't_ember', rarity: 3 }] } },

  /* Whispering Wastes */
  s_wells: { name: 'The Well-Digger’s Daughter', region: 'wastes', giver: 'dela', turnIn: 'dela', offer: ['Three of my mother’s wells have gone dry. Not empty. Dry. As if the water had forgotten it was there.', 'She left charm stones. Lower one into each, and be polite.'], thanks: ['You were polite. I can tell. The water is sweet.'], desc: 'Three wells have forgotten their water.',
    stages: [{ text: 'Find three dry wells in the Wastes: south-west, north and north-east.', objectives: [goal('use', 'well', 'Wells woken', 3)] }], rewards: { xp: 3200, gold: 1100, items: [{ id: 't_scarab', rarity: 2 }] } },
  s_glass: { name: 'Glass Teeth', region: 'wastes', giver: 'korin', turnIn: 'korin', offer: ['Glass scorpions. They wander into the furnace yard and I have to pretend to be brave.', 'Break eight of them. I will use the pieces.'], thanks: ['Eight! I had promised my apprentice it would be three. He will be insufferable.'], desc: 'Korin’s furnace yard has scorpions.',
    stages: [{ text: 'Defeat Glass Scorpions in the Wastes.', objectives: [goal('kill', 'tag:scorpion', 'Glass Scorpions broken', 8)] }], rewards: { xp: 3400, gold: 1300, items: [{ id: 'stormjar', n: 4 }] } },
  s_sandmaw: { name: 'Bounty: Sandmaw', region: 'wastes', giver: 'yusra', turnIn: 'yusra', requires: { level: 15 }, offer: ['Three caravans in a year. No tracks, no camels, one hat.', 'It hunts east of Lastwell. Walk softly until you find it. After that it will not matter.'], thanks: ['The hat’s owner would like to thank you. He was under it, further along. Very sunburnt.'], desc: 'A dune east of Lastwell keeps moving.',
    stages: [{ text: 'Find Sandmaw among the dunes east of Lastwell.', objectives: [goal('kill', 'sandmaw', 'Defeat Sandmaw')] }], rewards: { xp: 4600, gold: 1800, items: [{ id: 'a_brig', rarity: 3 }] } },

  /* Obsidian Citadel */
  s_graves: { name: 'Names for the Fallen', region: 'citadel', giver: 'ansel', turnIn: 'ansel', offer: ['I lost four people in the first assault. We buried them quickly, and then we forgot which was which.', 'Here is the roll. Put a name where it fits. If you cannot be sure, be kind.'], thanks: ['Corin. Vesna. Tam’s father. And Jory, who melted the wall. Yes. That is right. That is all of them.'], desc: 'Four graves near the Citadel have no names.',
    stages: [{ text: 'Find four unmarked graves around the Citadel.', objectives: [goal('use', 'grave', 'Graves named', 4)] }], rewards: { xp: 5200, gold: 1700, items: [{ id: 't_onyx', rarity: 2 }] } },
  s_knights: { name: 'Released from Service', region: 'citadel', giver: 'dunna2', turnIn: 'dunna2', offer: ['I made half the armour those knights are wearing. They come in for repairs and do not know why they are fighting.', 'They will not stop on their own. Release six of them for me.'], thanks: ['I will melt it all down. Ploughs. Pans. A slide, if Tam gets his way.'], desc: 'The Oathless Knights fight on with no idea why.',
    stages: [{ text: 'Defeat Oathless Knights around or inside the Citadel.', objectives: [goal('kill', 'tag:knight', 'Knights released', 6)] }], rewards: { xp: 5400, gold: 1500, items: [{ id: 'm_obsidian', n: 8 }] } },
  s_rook: { name: 'Bounty: The Black Rook', region: 'citadel', giver: 'vesper', turnIn: 'vesper', requires: { level: 18 }, offer: ['Every ringer who climbed that Spire had something shiny, and a rook has all of it.', 'Lockets, rings, letters in tin boxes. People’s last proof. It nests to the east. I want to send it all home.'], thanks: ['Look at this. There is a thimble here with a whole marriage engraved on it.'], desc: 'A rook has been collecting what the ringers left behind.',
    stages: [{ text: 'Find the Black Rook’s nest, east of the Breach Camp.', objectives: [goal('kill', 'blackrook', 'Defeat the Black Rook')] }], rewards: { xp: 6800, gold: 2400, items: [{ id: 'r_hush', rarity: 3 }, { id: 's_eyewall', rarity: 3 }] } }
};
