/**
 * Постройки и улучшения. Каждая запись описывает эффекты по уровням.
 * Поддерживаемые эффекты (складываются между собой, см. src/game/stats.js):
 *   solarPower, waterRate, waterCapacity, energyCapacity,
 *   waterDrones, harvestDrones, seederDrones
 */
const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));

export const UPGRADES = [
  {
    id: 'solar',
    name: 'Солнечные панели',
    about: 'Энергия солнца для бура и дронов',
    startLevel: 1,
    costs: [60, 130, 240, 400],
    effects: (level) => ({ solarPower: 1.4 * level }),
    describe: (level) => `${fmt(1.4 * level)} энергии/с в полдень`,
  },
  {
    id: 'extractor',
    name: 'Ледяной бур',
    about: 'Превращает марсианский лёд в воду',
    startLevel: 1,
    costs: [70, 150, 260, 420],
    effects: (level) => ({ waterRate: 0.3 * level }),
    describe: (level) => `${fmt(0.3 * level)} воды/с`,
  },
  {
    id: 'tank',
    name: 'Бак для воды',
    about: 'Больше воды про запас',
    startLevel: 0,
    costs: [45, 90, 160, 280],
    effects: (level) => ({ waterCapacity: 30 * level }),
    describe: (level) => `+${30 * level} к запасу воды`,
  },
  {
    id: 'battery',
    name: 'Аккумуляторы',
    about: 'Энергия про запас на ночь',
    startLevel: 0,
    costs: [50, 100, 180, 300],
    effects: (level) => ({ energyCapacity: 60 * level }),
    describe: (level) => `+${60 * level} к запасу энергии`,
  },
  {
    id: 'waterDrone',
    name: 'Дрон-поливальщик',
    about: 'Сам поливает грядки',
    startLevel: 0,
    costs: [200, 420],
    requiresLevel: 3,
    effects: (level) => ({ waterDrones: level }),
    describe: (level) => `дронов: ${level}`,
  },
  {
    id: 'harvestDrone',
    name: 'Дрон-сборщик',
    about: 'Сам собирает спелый урожай',
    startLevel: 0,
    costs: [320, 620],
    requiresLevel: 4,
    effects: (level) => ({ harvestDrones: level }),
    describe: (level) => `дронов: ${level}`,
  },
  {
    id: 'seederDrone',
    name: 'Дрон-сеятель',
    about: 'Сажает выбранные семена на пустые грядки',
    startLevel: 0,
    costs: [480],
    requiresLevel: 5,
    effects: (level) => ({ seederDrones: level }),
    describe: (level) => `дронов: ${level}`,
  },
];

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
