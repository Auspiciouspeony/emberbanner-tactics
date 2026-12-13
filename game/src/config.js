// Emberbanner — classes, terrain and balance tables. One job: the numbers.
export const W = 12, H = 9;

// Terrain: move = movement cost (99 = impassable), def = damage soaked,
// avo = hit-chance penalty for attackers, rng = bonus attack range (ranged only).
export const TERRAIN = {
  '.': { name: 'Ashfield', move: 1, def: 0, avo: 0, rng: 0, desc: 'Open ground.' },
  'f': { name: 'Emberwood', move: 2, def: 2, avo: 20, rng: 0, desc: 'Cover: +2 DEF, attackers -20 Hit.' },
  '^': { name: 'Cinder Hill', move: 2, def: 1, avo: 10, rng: 1, desc: 'High ground: +1 DEF, +10 Avo, +1 range for bows & spells.' },
  '~': { name: 'Lava Channel', move: 99, def: 0, avo: 0, rng: 0, desc: 'Impassable.' },
  '#': { name: 'Basalt Wall', move: 99, def: 0, avo: 0, rng: 0, desc: 'Impassable. Blocks movement, not arrows.' },
  'v': { name: 'Ember Vent', move: 1, def: 0, avo: -10, rng: 0, desc: 'Hazard: 4 damage at the start of your phase. Exposed: +10 to be hit.' },
  's': { name: 'Lantern Shrine', move: 1, def: 1, avo: 10, rng: 0, desc: 'Heals 6 HP at the start of your phase. +1 DEF.' },
  'g': { name: 'Banner Gate', move: 1, def: 1, avo: 10, rng: 0, desc: 'Seize it to win the map. +1 DEF.' },
};

// Six banner classes + five ash-host classes. Distinct range / move / role.
export const CLASSES = {
  knight: { name: 'Knight', glyph: 'K', hp: 34, atk: 11, def: 5, skl: 7, spd: 5, mov: 4, minR: 1, maxR: 1, ranged: false,
    color: '#3e7cb1', trim: '#ffd166', ability: 'Shield Wall', abDesc: '+5 DEF and no counter damage taken until next turn.', cd: 3 },
  lancer: { name: 'Lancer', glyph: 'L', hp: 28, atk: 10, def: 3, skl: 8, spd: 8, mov: 6, minR: 1, maxR: 1, ranged: false,
    color: '#2a9d8f', trim: '#e9f5db', ability: 'Ember Charge', abDesc: 'Attack with +5 damage if you moved 3+ tiles this turn.', cd: 2 },
  rogue: { name: 'Rogue', glyph: 'R', hp: 24, atk: 9, def: 2, skl: 12, spd: 11, mov: 5, minR: 1, maxR: 1, ranged: false,
    color: '#7b5ea7', trim: '#f1c0e8', ability: 'Shadowstep', abDesc: 'Teleport to any tile within 3, then you may still act.', cd: 3 },
  archer: { name: 'Archer', glyph: 'A', hp: 24, atk: 10, def: 2, skl: 11, spd: 8, mov: 5, minR: 2, maxR: 3, ranged: true,
    color: '#588157', trim: '#ffe8a3', ability: 'Volley', abDesc: 'Rain arrows on a 3x3 area at range 2-3 for 60% damage.', cd: 3 },
  mage: { name: 'Pyromancer', glyph: 'M', hp: 22, atk: 13, def: 1, skl: 9, spd: 6, mov: 4, minR: 1, maxR: 2, ranged: true,
    color: '#c1443c', trim: '#ffb703', ability: 'Ember Nova', abDesc: 'Blast a plus-shaped area at range 1-2 for full damage. Hits everyone.', cd: 3 },
  cleric: { name: 'Cleric', glyph: 'C', hp: 25, atk: 7, def: 3, skl: 8, spd: 7, mov: 5, minR: 1, maxR: 2, ranged: true, healer: true,
    color: '#e8e3d3', trim: '#e0a458', ability: 'Radiant Mend', abDesc: 'Heal an ally within 3 for 16 HP and cleanse nothing but despair.', cd: 2 },
  brute: { name: 'Ash Brute', glyph: 'B', hp: 36, atk: 12, def: 4, skl: 5, spd: 4, mov: 4, minR: 1, maxR: 1, ranged: false,
    color: '#8d3b3b', trim: '#ffb4a2', ability: 'Slam', abDesc: 'Heavy blow.', cd: 3 },
  slinger: { name: 'Cinder Slinger', glyph: 'S', hp: 23, atk: 9, def: 2, skl: 9, spd: 8, mov: 5, minR: 2, maxR: 3, ranged: true,
    color: '#9c6644', trim: '#ede0d4', ability: 'Volley', abDesc: 'Stones from afar.', cd: 3 },
  hexer: { name: 'Hexer', glyph: 'X', hp: 22, atk: 12, def: 1, skl: 9, spd: 6, mov: 4, minR: 1, maxR: 2, ranged: true,
    color: '#5a189a', trim: '#e0aaff', ability: 'Ember Nova', abDesc: 'Cursed fire.', cd: 3 },
  wraith: { name: 'Wraith', glyph: 'W', hp: 24, atk: 10, def: 2, skl: 12, spd: 11, mov: 6, minR: 1, maxR: 1, ranged: false,
    color: '#5a6b7a', trim: '#caf0f8', ability: 'Shadowstep', abDesc: 'It is already behind you.', cd: 3 },
  warlord: { name: 'Ash Warlord', glyph: '★', hp: 46, atk: 13, def: 6, skl: 9, spd: 6, mov: 4, minR: 1, maxR: 2, ranged: true, boss: true,
    color: '#6a040f', trim: '#ffba08', ability: 'Ember Nova', abDesc: 'The banner must fall.', cd: 2 },
};

export const NAMES = {
  knight: 'Ser Brann', lancer: 'Pell', rogue: 'Vesper', archer: 'Yara', mage: 'Odo', cleric: 'Sister Miri',
};
