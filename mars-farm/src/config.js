// Общие настройки мира и игры. Меняйте здесь — всё остальное подхватит.

export const CONFIG = {
  // Поле
  gridSize: 6,          // грядок по стороне
  plotSize: 2.2,        // размер одной грядки
  plotGap: 0.55,        // промежуток между грядками
  farmRadius: 11,       // радиус ровной площадки фермы

  // Время
  dayLength: 90,        // секунд на один марсианский день (полный цикл солнца)
  startCredits: 120,
  startWater: 35,
  startEnergy: 42,
  energyCapacity: 100,
  solarDayOutput: 1.35,
  solarNightOutput: 0.08,
  extractorWaterRate: 0.28,
  extractorEnergyUse: 0.12,
  greenhouseEnergyUse: 0.11,
  buildingCosts: { greenhouse: 24, solar: 48, extractor: 38 },

  // Камера
  cameraStart: [19, 15, 19],
  cameraTarget: [0, 1, 0],
  cameraMinDistance: 8,
  cameraMaxDistance: 55,
  cameraMaxPolarAngle: Math.PI * 0.49,

  // Свет
  sunIntensity: 2.6,
  hemiIntensity: 0.55,
  shadowMapSize: 2048,

  // Пыль
  dustCount: 700,
};

export const COLORS = {
  skyDay: 0xf2a56b,
  skyNight: 0x1b1030,
  fog: 0xd98a5a,
  terrainA: 0xb5522e,
  terrainB: 0x8f3a20,
  terrainC: 0xd97a45,
  soil: 0x5a2e18,
  soilWet: 0x3d1e0f,
  path: 0xc98a5e,
  dome: 0xbfe8ff,
  metal: 0xd8dee6,
  metalDark: 0x5b6672,
  solar: 0x1d3a6e,
  accent: 0xff8a3d,
};
