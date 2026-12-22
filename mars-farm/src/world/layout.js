import { MAP } from '../config/map.js';

/** Геометрия карты: где дорожки, где постройки и где можно расставлять природу. */

/** Точки дорожек с равным шагом. */
export function pathPoints(path, step = 0.8) {
  const result = [];
  for (let i = 0; i + 1 < path.points.length; i++) {
    const [ax, az] = path.points[i];
    const [bx, bz] = path.points[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    const count = Math.max(1, Math.round(length / step));
    for (let j = 0; j < count; j++) {
      const t = j / count;
      result.push({
        x: ax + (bx - ax) * t,
        z: az + (bz - az) * t,
        dx: (bx - ax) / length,
        dz: (bz - az) / length,
      });
    }
  }
  return result;
}

function distanceToSegment(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

const loop = (points) => [...points, points[0]];

/** Расстояние до ближайшего занятого места. Отрицательное — точка внутри. */
export function clearance(x, z, { route = false } = {}) {
  let best = Infinity;
  const consider = (value) => {
    best = Math.min(best, value);
  };
  for (const plot of MAP.plots) {
    consider(
      plot.kind === 'dome'
        ? Math.hypot(x - plot.x, z - plot.z) - (MAP.domeRadius + 0.5)
        : Math.max(Math.abs(x - plot.x), Math.abs(z - plot.z)) - 1.8,
    );
    // Перед дверью купола оставляем свободный проход
    if (plot.kind === 'dome') {
      const [ax, az] = plot.door === 'east' ? [7, 0] : [0, 7];
      consider(Math.hypot(x - plot.x - ax, z - plot.z - az) - 1.4);
    }
  }
  consider(Math.hypot(x - MAP.habitat.x, z - MAP.habitat.z) - 4.6);
  consider(Math.hypot(x - MAP.launchPad.x, z - MAP.launchPad.z) - (MAP.launchPad.radius + 0.6));
  consider(Math.hypot(x - MAP.lake.x, z - MAP.lake.z) - MAP.lake.radius);
  for (const path of MAP.paths) {
    for (let i = 0; i + 1 < path.points.length; i++) {
      consider(distanceToSegment(x, z, path.points[i], path.points[i + 1]) - path.width / 2 - 0.15);
    }
  }
  for (const [lx, lz] of MAP.lamps) consider(Math.hypot(x - lx, z - lz) - 0.4);
  if (route) {
    const points = loop(MAP.roverRoute);
    for (let i = 0; i + 1 < points.length; i++) consider(distanceToSegment(x, z, points[i], points[i + 1]) - 1.5);
  }
  return best;
}
