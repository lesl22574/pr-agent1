import { doorAngle, MAP } from '../config/map.js';

const CELL = 0.5;
const HALF = 32;
const SIZE = (HALF * 2) / CELL;

const toCell = (v) => Math.floor((v + HALF) / CELL);
const toWorld = (i) => (i + 0.5) * CELL - HALF;
const inside = (cx, cz) => cx >= 0 && cz >= 0 && cx < SIZE && cz < SIZE;

/** Сетка проходимости и поиск пути (A*), чтобы фермер обходил постройки и заходил в двери. */
export class NavGrid {
  constructor() {
    this.blocked = new Uint8Array(SIZE * SIZE);
  }

  /** Пересобирается, когда появляется новая постройка. */
  rebuild(buildings) {
    this.blocked.fill(0);
    for (const plot of MAP.plots) {
      const building = buildings[plot.id];
      if (!building) continue;
      if (plot.kind === 'dome') this.#blockDome(plot);
      else this.#block(plot.x, plot.z, 2, (dx, dz) => Math.max(Math.abs(dx), Math.abs(dz)) < 1.75);
    }

    const { habitat, launchPad, lake } = MAP;
    const local = (x, z, r) => {
      const cos = Math.cos(habitat.turn);
      const sin = Math.sin(habitat.turn);
      this.#circle(habitat.x + x * cos + z * sin, habitat.z - x * sin + z * cos, r);
    };
    local(0, 0, 3.3);
    local(-3.4, -1.3, 1.5);
    local(-4.7, -1.8, 1.2);
    local(2.7, 2.4, 0.95);
    this.#circle(launchPad.x, launchPad.z, 1.9);
    this.#circle(launchPad.x + launchPad.radius * 0.74, launchPad.z - launchPad.radius * 0.62, 0.8);
    this.#circle(launchPad.x - launchPad.radius * 0.45, launchPad.z - launchPad.radius * 0.86, 1.1);
    this.#circle(lake.x, lake.z, lake.radius * 0.95);
    for (const [x, z] of MAP.lamps) this.#circle(x, z, 0.35);
  }

  #circle(x, z, r) {
    this.#block(x, z, r, (dx, dz) => dx * dx + dz * dz < r * r);
  }

  #block(x, z, reach, test) {
    for (let cz = toCell(z - reach); cz <= toCell(z + reach); cz++) {
      for (let cx = toCell(x - reach); cx <= toCell(x + reach); cx++) {
        if (inside(cx, cz) && test(toWorld(cx) - x, toWorld(cz) - z)) this.blocked[cz * SIZE + cx] = 1;
      }
    }
  }

  #blockDome(plot) {
    const R = MAP.domeRadius;
    const turn = doorAngle(plot);
    const step = MAP.bedStep;
    this.#block(plot.x, plot.z, R + 1.4, (dx, dz) => {
      // Координаты относительно двери: она смотрит на +z
      const across = dx * Math.cos(turn) - dz * Math.sin(turn);
      const along = dx * Math.sin(turn) + dz * Math.cos(turn);
      const distance = Math.hypot(dx, dz);
      const doorway = Math.abs(across) < 0.6 && along > 0;
      if (along > 3.9 && along < 5.8 && Math.abs(across) < 1.6) return !doorway;
      if (distance > R - 0.7 && distance < R + 0.5) return !doorway;
      const onBed = (value) => Math.abs(value - Math.round(value / step) * step) < 0.86 && Math.abs(value) < step + 0.9;
      return onBed(dx) && onBed(dz);
    });
  }

  isFree(x, z) {
    const cx = toCell(x);
    const cz = toCell(z);
    return inside(cx, cz) && !this.blocked[cz * SIZE + cx];
  }

  /** Ближайшая к точке свободная клетка. */
  nearestFree(x, z, reach = 8) {
    let best = null;
    let bestDistance = Infinity;
    for (let cz = toCell(z - reach); cz <= toCell(z + reach); cz++) {
      for (let cx = toCell(x - reach); cx <= toCell(x + reach); cx++) {
        if (!inside(cx, cz) || this.blocked[cz * SIZE + cx]) continue;
        const distance = Math.hypot(toWorld(cx) - x, toWorld(cz) - z);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = { x: toWorld(cx), z: toWorld(cz) };
        }
      }
    }
    return best;
  }

  /**
   * Путь из точки from к to. Достаточно подойти на расстояние reach.
   * @returns {{x:number,z:number}[] | null}
   */
  findPath(from, to, reach = 0.4) {
    const start = this.isFree(from.x, from.z) ? from : this.nearestFree(from.x, from.z);
    if (!start) return null;
    const startIndex = toCell(start.z) * SIZE + toCell(start.x);

    const cost = new Float32Array(SIZE * SIZE).fill(Infinity);
    const parent = new Int32Array(SIZE * SIZE).fill(-1);
    const heap = new Heap();
    const estimate = (cx, cz) => Math.max(0, Math.hypot(toWorld(cx) - to.x, toWorld(cz) - to.z) - reach);

    cost[startIndex] = 0;
    heap.push(startIndex, estimate(toCell(start.x), toCell(start.z)));
    while (heap.size) {
      const index = heap.pop();
      const cx = index % SIZE;
      const cz = Math.floor(index / SIZE);
      if (Math.hypot(toWorld(cx) - to.x, toWorld(cz) - to.z) <= reach) {
        return this.#smooth(from, this.#trace(parent, index));
      }
      for (const [dx, dz, length] of STEPS) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (!inside(nx, nz) || this.blocked[nz * SIZE + nx]) continue;
        // Не срезаем углы сквозь стены
        if (dx && dz && (this.blocked[cz * SIZE + nx] || this.blocked[nz * SIZE + cx])) continue;
        const next = nz * SIZE + nx;
        const price = cost[index] + length;
        if (price >= cost[next]) continue;
        cost[next] = price;
        parent[next] = index;
        heap.push(next, price + estimate(nx, nz));
      }
    }
    return null;
  }

  #trace(parent, index) {
    const points = [];
    for (let i = index; i !== -1; i = parent[i]) {
      points.push({ x: toWorld(i % SIZE), z: toWorld(Math.floor(i / SIZE)) });
    }
    return points.reverse();
  }

  /** Убирает лишние точки: идём по прямой, пока ничего не мешает. */
  #smooth(from, points) {
    const result = [];
    let anchor = this.isFree(from.x, from.z) ? from : points[0];
    if (anchor === points[0]) result.push(anchor);
    for (let i = 1; i < points.length; i++) {
      if (this.#clearLine(anchor, points[i])) continue;
      anchor = points[i - 1];
      result.push(anchor);
    }
    result.push(points.at(-1));
    return result;
  }

  #clearLine(a, b) {
    const count = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.16);
    for (let i = 1; i < count; i++) {
      const t = i / count;
      if (!this.isFree(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
    }
    return true;
  }
}

const D = Math.SQRT2;
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, D], [1, -1, D], [-1, 1, D], [-1, -1, D]]
  .map(([x, z, length]) => [x, z, length * CELL]);

/** Очередь с приоритетом. */
class Heap {
  #items = [];
  #ranks = [];

  get size() {
    return this.#items.length;
  }

  push(item, rank) {
    const items = this.#items;
    const ranks = this.#ranks;
    let i = items.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (ranks[up] <= rank) break;
      items[i] = items[up];
      ranks[i] = ranks[up];
      i = up;
    }
    items[i] = item;
    ranks[i] = rank;
  }

  pop() {
    const items = this.#items;
    const ranks = this.#ranks;
    const result = items[0];
    const item = items.pop();
    const rank = ranks.pop();
    const { length } = items;
    if (length) {
      let i = 0;
      for (;;) {
        let child = i * 2 + 1;
        if (child >= length) break;
        if (child + 1 < length && ranks[child + 1] < ranks[child]) child++;
        if (ranks[child] >= rank) break;
        items[i] = items[child];
        ranks[i] = ranks[child];
        i = child;
      }
      items[i] = item;
      ranks[i] = rank;
    }
    return result;
  }
}
