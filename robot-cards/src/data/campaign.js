/**
 * Порядок боёв и стартовая колода.
 *
 * robot — вид робота из data/robots.js, arena — место боя из data/arenas.js.
 * energy и cardsPerTurn можно не указывать, тогда берутся значения из config.js.
 */
export const PLAYER = {
  robot: 'spark',
  hp: 50,
  deck: [
    'laser', 'laser', 'laser', 'laser',
    'shield', 'shield', 'shield', 'shield',
    'rockets',
    'mirror',
  ],
};

export const CAMPAIGN = [
  {
    robot: 'cadet',
    arena: 'sunset',
    hp: 32,
    energy: 2,
    cardsPerTurn: 4,
    style: { attack: 1.1, defense: 0.9 },
    deck: ['laser', 'laser', 'laser', 'punch', 'saw', 'shield', 'shield', 'shield'],
  },
  {
    robot: 'storm',
    arena: 'twilight',
    hp: 35,
    cardsPerTurn: 4,
    style: { attack: 0.95, defense: 1.1 },
    deck: [
      'lightning', 'lightning', 'laser', 'laser', 'plasma', 'saw',
      'shield', 'shield', 'smoke', 'mirror', 'overdrive', 'cooling',
    ],
  },
  {
    robot: 'titan',
    arena: 'ember',
    hp: 58,
    cardsPerTurn: 4,
    style: { attack: 1.1, defense: 1 },
    deck: [
      'rockets', 'rockets', 'plasma', 'railgun', 'punch', 'punch', 'laser',
      'armor', 'armor', 'shield', 'shield', 'overdrive', 'repair',
    ],
  },
];

/** Карты, которые можно получить в награду за победу. */
export const REWARDS = [
  'saw', 'punch', 'lightning', 'rockets', 'plasma', 'railgun',
  'cooling', 'mirror', 'smoke', 'repair', 'overdrive', 'armor',
];
