/**
 * Общие настройки баланса и темпа игры.
 * Меняйте числа здесь — логика подхватит их сама.
 */
export const BALANCE = {
  /** Длительность марсианских суток (сола) в секундах. */
  solDuration: 240,
  /** Время восхода и заката в долях суток (0 = полночь, 0.5 = полдень). */
  sunrise: 0.22,
  sunset: 0.8,
  startTime: 0.32,

  start: { credits: 60, water: 30, energy: 70 },
  baseCapacity: { water: 40, energy: 100 },

  /** Сколько воды уходит на один полив. */
  waterPerWatering: 2,
  /** Сколько энергии тратит бур на единицу воды. */
  extractorEnergyPerWater: 1.2,

  /** Цены расчистки новых грядок по порядку. */
  plotCosts: [40, 60, 80, 110, 140, 180, 230, 290, 360, 440],

  /** Опыт, нужный для уровня N (levelXp[0] — уровень 1). */
  levelXp: [0, 30, 90, 180, 320, 520, 800, 1200, 1800, 2600],

  orders: { slots: 3, refreshDelay: 16, rewardMultiplier: 1.6 },
  rocket: { awayTime: 14 },

  weather: {
    firstStorm: 300,
    gap: [260, 460],
    duration: [25, 40],
    warning: 10,
    solarFactor: 0.35,
  },

  drone: { travelTime: 1.3, rest: 0.8, energyPerTask: 1.5 },

  autosaveInterval: 5,
};
