/**
 * Карта фермы. Единица — примерно один шаг астронавта, y направлен вверх,
 * +z смотрит на камеру, +x — вправо. Центр мира — первый купол.
 */
export const MAP = {
  /** Сторона рельефа и радиус ровной площадки под ферму. */
  size: 270,
  plateau: 29,
  domeRadius: 5,
  /** Шаг между грядками в куполе. */
  bedStep: 2.15,

  /** Площадки. built — что стоит в начале игры. door — сторона двери купола. */
  plots: [
    { id: 'dome-a', kind: 'dome', x: 0, z: 0, door: 'south', built: 'dome' },
    { id: 'dome-b', kind: 'dome', x: -14, z: -3, door: 'south' },
    { id: 'dome-c', kind: 'dome', x: 2, z: -15, door: 'east' },
    { id: 'pad-1', kind: 'module', x: -6.5, z: -10.5, built: 'solar' },
    { id: 'pad-2', kind: 'module', x: -6.5, z: 10.5, built: 'drill' },
    { id: 'pad-3', kind: 'module', x: 9.5, z: -7 },
    { id: 'pad-4', kind: 'module', x: 3.5, z: 13.5 },
    { id: 'pad-5', kind: 'module', x: -12, z: -12.5 },
    { id: 'pad-6', kind: 'module', x: 10.5, z: -13.5 },
    { id: 'pad-7', kind: 'module', x: 18, z: 9 },
    { id: 'pad-8', kind: 'module', x: -20, z: 4.5 },
    { id: 'pad-9', kind: 'module', x: -19, z: -10 },
    { id: 'pad-10', kind: 'module', x: -11, z: -19 },
    { id: 'pad-11', kind: 'module', x: -5, z: -21 },
    { id: 'pad-12', kind: 'module', x: -3, z: 16 },
    { id: 'pad-13', kind: 'module', x: 9, z: -20 },
    { id: 'pad-14', kind: 'module', x: 9, z: 17 },
    { id: 'pad-15', kind: 'module', x: 15, z: 15 },
    { id: 'pad-16', kind: 'module', x: 17, z: -15 },
    /* Загоны: свои площадки, на них ставится только курятник или коровник. */
    { id: 'coop-1', kind: 'coop', x: 6, z: -24 },
    { id: 'coop-2', kind: 'coop', x: -24, z: -8 },
    { id: 'pen-1', kind: 'pen', x: -22, z: 16 },
    { id: 'pen-2', kind: 'pen', x: -26, z: 0 },
    { id: 'lab-1', kind: 'lab', x: 14, z: 24 },
    { id: 'kitchen-1', kind: 'kitchen', x: -14, z: 24 },
    { id: 'sheep-1', kind: 'sheep', x: -2, z: 24 },
    { id: 'sheep-2', kind: 'sheep', x: -2, z: -27 },
  ],

  /** Свободные места под декор: равномерно по периметру ровной площадки, ставится по порядку покупки. */
  decorSpots: [
    [25.75, 2.5], [24.25, 9.25], [21, 15.25], [16.5, 20.25], [10.75, 23.75], [4.25, 25.75],
    [-2, 20.75], [-9.25, 24.25], [-10.75, 21.5], [-22, 12.75], [-22, 9.75], [-25.75, 4.25],
    [-24, -2.5], [-20.75, -7], [-21, -15.25], [-16.5, -20.25], [-10.75, -23.75], [-4, -24.5],
    [2.5, -25.75], [9.25, -24.25], [15.25, -21], [20.25, -16.5], [23.75, -10.75], [26, -2],
  ],

  habitat: { x: 10.5, z: 4.5, turn: -0.35 },
  launchPad: { x: 19, z: -4.5, radius: 4 },
  lake: { x: -13.5, z: 13.5, radius: 6.2, depth: 1.7 },

  /** Дорожки: ломаные линии из точек [x, z]. */
  paths: [
    { width: 1.7, points: [[0, 5.2], [0, 9]] },
    { width: 1.7, points: [[0, 9], [6, 8.6], [10, 8.4], [15, 7.2], [17.2, 1.4], [18, -0.4]] },
    { width: 1.7, points: [[0, 9], [-4, 7.6], [-9, 5.6], [-14, 4.6], [-14, 2.4]] },
    { width: 1.5, points: [[15, 7.2], [13.2, 0.6], [12.6, -6], [11.8, -10.4], [9.6, -15], [7.4, -15]] },
    { width: 1.3, points: [[0, 9], [1.6, 11.2], [3.2, 11.6]] },
    { width: 1.3, points: [[-4, 7.6], [-5.6, 8.8]] },
  ],

  lamps: [
    [1.9, 7.4], [-2.6, 9.8], [5.2, 10.2], [-7.6, 7.3], [-12.2, 6.4],
    [14.6, 9.2], [15.4, 3], [14.2, -3.4], [13.4, -9], [8.6, -17],
  ],

  /** Маршрут ровера вокруг фермы, замкнутый. */
  roverRoute: [
    [-23, -6], [-19, -18], [-8, -23.5], [6, -24], [17, -19.5], [25.5, -9],
    [26, 4], [22.5, 15.5], [11, 20], [0, 19.5], [-7, 20.5], [-15, 22.5], [-23, 15], [-25, 5],
  ],

  /** Кратеры в пустыне вокруг. */
  craters: [
    { x: 41, z: 16, radius: 9, depth: 2.6, rim: 1.3 },
    { x: -46, z: -22, radius: 12, depth: 3.4, rim: 1.7 },
    { x: 22, z: -47, radius: 8, depth: 2.2, rim: 1.2 },
    { x: -30, z: 42, radius: 7, depth: 2, rim: 1 },
    { x: 58, z: -34, radius: 11, depth: 3, rim: 1.6 },
  ],
};

export const plotById = Object.fromEntries(MAP.plots.map((plot) => [plot.id, plot]));

/** Мировые координаты девяти грядок купола. */
export function bedPositions(plot) {
  const list = [];
  for (let row = -1; row <= 1; row++) {
    for (let col = -1; col <= 1; col++) {
      list.push({ x: plot.x + col * MAP.bedStep, z: plot.z + row * MAP.bedStep });
    }
  }
  return list;
}

const DOOR_ANGLES = { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 };

/** Поворот двери вокруг оси y: 0 — дверь смотрит на +z. */
export const doorAngle = (plot) => DOOR_ANGLES[plot.door ?? 'south'];
