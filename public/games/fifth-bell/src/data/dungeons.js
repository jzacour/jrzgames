/**
 * dungeons.js: the five bell towers.
 *
 * Floors are described, not drawn: world.js grows each one from its description, always the
 * same way, and proves that it can be finished. Per floor:
 *   cols, rows   grid of rooms          seed     change it for a different layout
 *   gates        what blocks the way, in order: 'lock' 'lever' 'sluice' 'boulder' 'chimes'
 *   ice, warps   rooms of sliding ice, pairs of violet pads
 *   spikes       passages of spikes that rise and fall with your steps      snares   hidden traps
 *   chests, secret, roam, lamp (rest point at the entrance), elite, boss, note (index into notes)
 */
const VOICE = { aurel: { c1: '#8a7a5a', c2: '#2c3440', c3: '#ffcf7a', head: 'hood', weapon: 'mace', hair: '#cfc8b8' }, maren: { c1: '#6a7d5a', c2: '#4a3a30', c3: '#d9974f', head: 'long', hair: '#d8d4c8', weapon: 'staff' } };

export const DUNGEONS = {
  hollowroot: {
    name: 'Hollowroot Tower', region: 'vale', level: 3,
    look: { floor: '#7d6e54', wall: '#5e6a48' },
    theme: { kind: 'cave', far: '#3a4a38', mid: '#7a6a4c', ground: '#5e5a40', glow: '#ffd98a' },
    music: { root: 98, scale: [0, 3, 5, 7, 10], tempo: 0.7, density: 0.25 },
    intro: ['Roots as thick as barrels have come up through the flagstones. Somewhere above, very slowly, wood creaks like a rope under load.'],
    floors: [
      { cols: 3, rows: 3, gates: ['lock'], spikes: 1, chests: 2, roam: 4, note: 0 },
      { cols: 4, rows: 3, gates: ['lever', 'lock'], spikes: 2, snares: 2, chests: 3, secret: true, roam: 5, elite: 'boar', note: 1 },
      { cols: 4, rows: 3, gates: ['boulder'], spikes: 2, snares: 3, chests: 3, secret: true, roam: 5, lamp: true, boss: 'gnarlmother', note: 2 }
    ],
    notes: [
      { title: 'Ringer’s log, spring', lines: ['“First week with the rope. Maren says the ache moves from the arms to the back and then goes away. She did not say where it goes.”'] },
      { title: 'Ringer’s log, summer', lines: ['“Could not think of the word for the yellow flower by the door. Rang anyway. In the morning I could not think which door.”'] },
      { title: 'Ringer’s log, autumn', lines: ['“If I stay here I cannot forget where I am. If I hold still I cannot lose anything else. It is only sensible.”', 'The last line has a seed pressed into it. It has sprouted.'] }
    ],
    encounters: [{ foes: ['thornling', 'mudslug'], w: 4 }, { foes: ['rook', 'rook', 'thornling'], w: 3 }, { foes: ['footpad', 'waxbee'], w: 3 }, { foes: ['mudslug', 'mudslug'], w: 2 }, { foes: ['footpad', 'rook', 'waxbee'], w: 2 }],
    loot: { tier: 1, luck: 0.4, items: [['tonic', 5], ['ether', 4], ['firepot', 4], ['m_copper', 5], ['e_fire', 2], ['salts', 1]] },
    boss: { level: 6, reward: 'u_rootheart', clapper: 'k_clap1',
      before: ['She has grown up through the bell and folded herself around it. Her eyes open one at a time.', '“Hush, now. If nothing rings, nothing is taken.”'],
      after: [{ lines: ['The roots let go all at once. The bell swings free, and speaks, and every bird in the Vale goes up.', 'Among the roots lies the bell’s tongue, wrapped in living bark. It is warm.'] }] }
  },

  drowned: {
    name: 'The Drowned Belfry', region: 'marsh', level: 7, needs: 'door_drowned', closed: 'A flooded door, chained shut. The Reeve of Stiltwater would have the key.',
    look: { floor: '#4f7272', wall: '#355560' },
    theme: { kind: 'cave', far: '#1f3c46', mid: '#4f706c', ground: '#3f5c5a', glow: '#9ff0e0' },
    music: { root: 92, scale: [0, 2, 3, 7, 8], tempo: 0.75, density: 0.26 },
    intro: ['The nave is knee-deep in black water. Iron wheels stand by the pillars, painted red and blue. Below, a choir is holding one long note.'],
    floors: [
      { cols: 4, rows: 3, gates: ['sluice'], spikes: 1, snares: 2, chests: 3, roam: 5, note: 0 },
      { cols: 4, rows: 3, gates: ['lock', 'sluice'], spikes: 2, snares: 3, chests: 3, secret: true, roam: 5, elite: 'sluicewarden', note: 1 },
      { cols: 4, rows: 4, gates: ['sluice', 'lever'], spikes: 3, snares: 3, chests: 4, secret: true, roam: 6, lamp: true, boss: 'merrow', note: 2 }
    ],
    notes: [
      { title: 'Abbey hymnal', lines: ['Between the hymns, in the margin: “The water is in the crypt. Sister Ide says it is only a spring. We moved evensong upstairs.”'] },
      { title: 'Abbey accounts', lines: ['“Candles, 40. Rope, 1. Boats, 0. We should have bought the boats.”'] },
      { title: 'A child’s slate', lines: ['“Abess Merow says if we all sing the same note we wont hear it come in.”'] }
    ],
    encounters: [{ foes: ['ringer', 'chorister'], w: 4 }, { foes: ['bogslime', 'eel'], w: 3 }, { foes: ['ringer', 'ringer', 'bogslime'], w: 3 }, { foes: ['adder', 'toadking'], w: 2 }, { foes: ['chorister', 'eel', 'ringer'], w: 2 }],
    loot: { tier: 2, luck: 0.5, items: [['tonic2', 4], ['ether', 5], ['antidote', 3], ['m_bogiron', 5], ['e_storm', 2], ['salts', 2], ['whetstone', 2]] },
    boss: { level: 10, reward: 'u_merrow', clapper: 'k_clap2',
      before: ['She stands where the altar was, conducting. The choir turns its drowned faces toward you, all together.', '“You are late for evensong. Never mind. There is room. There is always room.”'],
      after: [{ lines: ['One by one the choristers stop, look at each other, and laugh, the way people do when they have been holding their breath.', 'The Abbess listens to the quiet a moment. “Oh,” she says. “That is lovely too.” Then there is only water, and it is going down.'] }] }
  },

  coldforge: {
    name: 'Coldforge Deep', region: 'peaks', level: 11, needs: 'door_coldforge', closed: 'Iron doors, warm to the touch. Something inside is hammering. The Smith-Thane in Anvilrest knows the word that opens them.',
    look: { floor: '#7a7f86', wall: '#4a525e' },
    theme: { kind: 'cave', far: '#2a323e', mid: '#6a6058', ground: '#565a62', glow: '#ff9a4a' },
    music: { root: 82, scale: [0, 3, 5, 6, 10], tempo: 0.6, density: 0.3 },
    intro: ['The upper galleries have frozen solid. The lower ones glow. Between the two, regular as breath, a hammer falls.'],
    floors: [
      { cols: 4, rows: 3, gates: ['lever'], ice: 1, spikes: 1, snares: 2, chests: 3, roam: 5, note: 0 },
      { cols: 4, rows: 3, gates: ['boulder', 'lock'], ice: 1, spikes: 2, snares: 2, chests: 3, secret: true, roam: 5 },
      { cols: 4, rows: 4, gates: ['lock', 'lever'], ice: 2, spikes: 2, snares: 3, chests: 4, secret: true, roam: 6, lamp: true, elite: 'anvilguard', note: 1 },
      { cols: 4, rows: 4, gates: ['lever', 'boulder', 'lock'], ice: 1, spikes: 3, snares: 4, chests: 4, secret: true, roam: 6, lamp: true, boss: 'forgeheart', note: 2 }
    ],
    notes: [
      { title: 'Shift board', lines: ['“Bram came down again. Asked for a job. Told him he has a job. He said the rope is not enough to keep his hands busy.”'] },
      { title: 'Smith’s sketch', lines: ['A drawing of a heart with a flywheel. Beneath it: “He says a tired man forgets. He says a thing that is not tired will not. We are paid in advance.”'] },
      { title: 'Scratched in the wall', lines: ['“NOT TIRED” · “NOT TIRED” · “NOT TIRED” · and, very small, near the floor: “please”'] }
    ],
    encounters: [{ foes: ['emberling', 'emberling', 'kobold'], w: 4 }, { foes: ['scree', 'kobold'], w: 3 }, { foes: ['rimewitch', 'emberling'], w: 3 }, { foes: ['crag', 'rimewitch'], w: 2 }, { foes: ['kobold', 'kobold', 'scree'], w: 2 }],
    loot: { tier: 3, luck: 0.6, items: [['tonic2', 5], ['ether2', 3], ['icepot', 3], ['m_steel', 5], ['e_fire', 2], ['e_frost', 2], ['salts', 2], ['incense', 2]] },
    boss: { level: 14, reward: 'u_forge', clapper: 'k_clap3',
      before: ['It kneels at an anvil the size of a cart, striking nothing, over and over. It does not look up.', '“Shift’s not done. Shift’s not done. Mind your fingers.”'],
      after: [{ lines: ['The hammer slips. The great hand opens and closes, looking for it, and then does not look for it.', '“Is it evening?” says the voice in the iron. You tell it yes. The fires go down, one by one, like windows.'] }] }
  },

  echoes: {
    name: 'The Tomb of Echoes', region: 'wastes', level: 15, needs: 'door_echoes', closed: 'A sealed door, carved with a crown and a blank space where the name should be. Someone in Lastwell must know how it opens.',
    look: { floor: '#b89a68', wall: '#8a6c44' },
    theme: { kind: 'cave', far: '#4a3a34', mid: '#a8844e', ground: '#8a7048', glow: '#ffe08a' },
    music: { root: 87, scale: [0, 1, 4, 5, 7, 8, 10], tempo: 0.7, density: 0.27 },
    intro: ['Every footstep comes back a moment late. After a while you notice that some of the footsteps coming back are not yours.'],
    floors: [
      { cols: 4, rows: 3, gates: ['chimes'], spikes: 2, snares: 4, chests: 3, roam: 5, note: 0 },
      { cols: 4, rows: 3, gates: ['boulder', 'chimes'], chimes: 4, spikes: 2, snares: 4, chests: 3, secret: true, roam: 6, note: 1 },
      { cols: 4, rows: 4, gates: ['lock', 'chimes'], chimes: 4, warps: 1, spikes: 3, snares: 5, chests: 4, secret: true, roam: 6, lamp: true, elite: 'tombwatch' },
      { cols: 4, rows: 4, gates: ['lever', 'boulder', 'chimes'], chimes: 5, spikes: 3, snares: 5, chests: 5, secret: true, roam: 6, lamp: true, boss: 'unnamed', note: 2 }
    ],
    notes: [
      { title: 'Royal annals', lines: ['“In his fourth year the King dismissed the ringer and took the rope himself, saying that no subject of his should pay what he would not.”'] },
      { title: 'Royal annals', lines: ['“In his ninth year the King asked the Queen her name. She told him. He wrote it down and thanked her.”'] },
      { title: 'Royal annals', lines: ['“We asked the King what should be carved upon his tomb. He was quiet for a long time. Then he asked us which king.”'] }
    ],
    encounters: [{ foes: ['courtier', 'mourner'], w: 4 }, { foes: ['glassscorp', 'glassscorp', 'mirageeye'], w: 3 }, { foes: ['mourner', 'mourner', 'mirageeye'], w: 3 }, { foes: ['courtier', 'courtier'], w: 3 }, { foes: ['dunewyrm', 'courtier'], w: 2 }],
    loot: { tier: 4, luck: 0.7, items: [['tonic3', 4], ['ether2', 5], ['stormjar', 3], ['m_sunglass', 5], ['e_dark', 2], ['e_light', 2], ['salts', 2]] },
    boss: { level: 18, reward: 'u_crown', clapper: 'k_clap4',
      before: ['He sits very straight on a throne of sand, one hand raised as if a bell rope hung there.', '“Ah. Visitors. Forgive me. I had something to say, and I have been saying it to myself so that I would not lose it, and I have lost it.”', '“You will have to kneel, I think. One of us will.”'],
      after: [{ lines: ['He lowers the hand. It shakes; it has been up a very long time.', '“Did it work?” he asks. “Did they sleep? The people?”', 'Yes, you tell him. Every night, for four hundred years. “Well then,” says the King, and is sand.'] }] }
  },

  spire: {
    name: 'The Silent Spire', region: 'citadel', level: 18, needs: 'door_spire', closed: 'The door of the Spire has no handle and makes no sound when you knock. Maren is at the camp. She should hear about this first.',
    look: { floor: '#5a5e70', wall: '#2f3344' },
    theme: { kind: 'cave', far: '#1a1c28', mid: '#4a4c5e', ground: '#3a3d4c', glow: '#c79af2' },
    music: { root: 73, scale: [0, 1, 5, 7, 8], tempo: 0.8, density: 0.24 },
    intro: ['You say something to each other on the threshold. Nobody hears it. A few steps further in, sound comes back, thin and late, like something returned by a borrower.'],
    floors: [
      { cols: 4, rows: 3, gates: ['sluice', 'lock'], warps: 1, spikes: 2, snares: 4, chests: 3, roam: 6, note: 0 },
      { cols: 4, rows: 4, gates: ['chimes', 'lever'], chimes: 4, warps: 1, ice: 1, spikes: 3, snares: 4, chests: 4, secret: true, roam: 6, lamp: true, note: 1 },
      { cols: 5, rows: 4, gates: ['boulder', 'sluice', 'lock'], warps: 2, ice: 1, spikes: 4, snares: 5, chests: 5, secret: true, roam: 7, lamp: true, elite: 'gatewright', note: 2 },
      { cols: 5, rows: 4, gates: ['lever', 'chimes', 'lock'], chimes: 5, warps: 2, spikes: 4, snares: 5, chests: 5, secret: true, roam: 7, lamp: true, boss: 'aurel', note: 3 }
    ],
    notes: [
      { title: 'Aurel’s ledger, first page', lines: ['“Osric, 41 years: the sea. Ide, 28: her sister. Bram, 33: rest. I have started writing down what it takes. Someone ought to keep the receipts.”'] },
      { title: 'Aurel’s ledger', lines: ['“The Hush is not kept out by the bell. It is fed by it. We hand it one mind, slowly, and it leaves the rest alone. That is the whole of the holy mystery.”'] },
      { title: 'Aurel’s ledger', lines: ['“I found my own name on the list of things I had forgotten. Maren would laugh. I think Maren is my sister.”'] },
      { title: 'Aurel’s ledger, last page', lines: ['“So I will break it. No more ringers. Let it come hungry to the door, and let us all be there to meet it, together, for once.”', '“I did not think that they would be so frightened.”'] }
    ],
    encounters: [{ foes: ['blackknight', 'whisperer'], w: 4 }, { foes: ['nightmaw', 'archer', 'archer'], w: 3 }, { foes: ['stormeye', 'gargoyle'], w: 3 }, { foes: ['whisperer', 'whisperer', 'nightmaw'], w: 2 }, { foes: ['blackknight', 'blackknight', 'stormeye'], w: 2 }],
    loot: { tier: 5, luck: 0.8, items: [['tonic3', 5], ['ether2', 5], ['dawnvial', 4], ['m_obsidian', 5], ['e_light', 2], ['stew', 2], ['salts', 2]] },
    boss: { level: 20, reward: 'u_ringer', clapper: 'k_clap5',
      before: ['An old man sits on the floor beside a bell split from lip to crown. A hammer lies across his knees. He has Maren’s eyebrows.', '“They sent four. Good. It was always one before. That was the mistake.”', '“But I cannot let you mend it. Not back to what it was. You see that? I have the whole list here. I cannot let you add your names to it.”'],
      then: [{ foe: 'thehush', theme: { kind: 'citadel', sky: ['#0c0c14', '#3a2f4c'], far: '#1a1a28', mid: '#101018', ground: '#26283a', glow: '#e8e0ff' }, between: [
        { speaker: 'Aurel', sprite: 'aurel', lines: ['He puts the hammer down. He looks relieved to have it out of his hands.', '“You fought together the whole way up. I heard you. All that noise.” He is almost smiling.', '“It feeds on one mind at a time. It has never been offered a crowd. I was so busy stopping it that I never thought. What if everyone held the rope?”'] },
        { lines: ['The room goes quiet. Then the quiet goes on, and gets larger, and opens its eye.', 'Four bells begin to ring, very far off. You feel your strength come back with the sound.'] }] }],
      after: [
        { lines: ['It does not die. It stops being hungry. The silence that is left is only the ordinary kind, the sort that comes before someone says something.'] },
        { speaker: 'Old Maren', sprite: VOICE.maren, lines: ['“You climbed all this way to break a bell,” says Maren, out of breath, at the top of the stairs. “You could have written.”', '“I wrote,” says Aurel. “I forgot to post it.”'] },
        { speaker: 'Aurel', sprite: VOICE.aurel, lines: ['“We melt all five tongues into the crack. We hang a rope down the outside, long enough to reach the square. And at dusk whoever is about takes hold of it. All of them. Everyone.”', '“It will still take something. A word. The name of a tune. Split a thousand ways, you would hardly miss it. And there will be someone next to you who remembers.”'] },
        { lines: ['That evening the rope goes down from the Spire into a crowd: miners, eelwives, glassblowers, a boy counting everybody.', 'Nobody rings alone. The fifth bell speaks, cracked and mended and slightly flat, and four others answer it.', 'THE END', 'Thank you for playing. The road is still open: there are cairns to read, bounties to claim, and a great deal of weather.'] }
      ] }
  }
};
