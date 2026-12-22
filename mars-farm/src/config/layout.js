/**
 * Планировка базы. Координаты — в мировых единицах three.js (ось Y вверх).
 * Камера по умолчанию смотрит с юго-востока (+X, +Z) на центр поля.
 */
export const GRID = { cols: 4, rows: 4, spacing: 2.5, size: 1.9 };

/** Грядки, открытые с самого начала (индексы по строкам, 0..15). */
export const STARTING_PLOTS = [5, 6, 9, 10, 13, 14];

export const DOME_RADIUS = 7.8;

export function plotPosition(index) {
  const col = index % GRID.cols;
  const row = Math.floor(index / GRID.cols);
  return {
    x: (col - (GRID.cols - 1) / 2) * GRID.spacing,
    z: (row - (GRID.rows - 1) / 2) * GRID.spacing,
  };
}

export const SITES = {
  habitat: { x: -12.2, z: -7.2 },
  solar: { x: 1.5, z: -13.2 },
  battery: { x: 8.8, z: -10.6 },
  extractor: { x: 12.6, z: -3.4 },
  tanks: { x: 11.4, z: 2.4 },
  dronePad: { x: -1.5, z: 13 },
  rocket: { x: -10.8, z: 8 },
  flag: { x: -8.4, z: -11.6 },
  dish: { x: -15.4, z: -0.8 },
};

export const ROVER_PATH_RADIUS = 19;
