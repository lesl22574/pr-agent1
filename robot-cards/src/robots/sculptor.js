import * as THREE from 'three';
import { ball, block, drum, gear, hull, merge, paint, plate } from '../scene/geometry.js';

/** Разворот формы, чтобы её ось смотрела вбок (x) или вперёд (z). */
const AXIS = { x: [0, 0, Math.PI / 2], z: [Math.PI / 2, 0, 0] };

/** Зеркальная копия по оси X — из левой руки получается правая. */
function mirrorX(geometry) {
  for (const { array } of Object.values(geometry.attributes)) {
    // Порядок вершин в треугольнике меняется, чтобы грань смотрела наружу.
    for (let i = 0; i < array.length; i += 9) {
      for (let k = 0; k < 3; k++) {
        [array[i + 3 + k], array[i + 6 + k]] = [array[i + 6 + k], array[i + 3 + k]];
      }
    }
  }
  for (const name of ['position', 'normal']) {
    const { array } = geometry.attributes[name];
    for (let i = 0; i < array.length; i += 3) array[i] *= -1;
  }
  return geometry;
}

/**
 * Скульптор собирает одну деталь робота из простых форм.
 *
 * Цвет указывается названием из палитры робота: main, light, trim, dark, metal.
 * Формы цвета glow попадают в отдельный светящийся слой.
 *
 * Общие параметры каждой формы: at — положение, rot — поворот, axis — 'x' или 'z',
 * если форму нужно положить набок.
 */
export class Sculptor {
  constructor(colors) {
    this.colors = colors;
    this.solids = [];
    this.glows = [];
  }

  block(w, h, d, color, options = {}) {
    return this.#add(block(w, h, d, options), color, options);
  }

  drum(rTop, rBottom, h, sides, color, options = {}) {
    return this.#add(drum(rTop, rBottom, h, sides, options), color, options);
  }

  ball(radius, color, options = {}) {
    return this.#add(ball(radius, options.detail ?? 1), color, options);
  }

  plate(outline, depth, color, options = {}) {
    return this.#add(plate(outline, depth, options), color, options);
  }

  hull(points, color, options = {}) {
    return this.#add(hull(points), color, options);
  }

  gear(radius, depth, teeth, color, options = {}) {
    return this.#add(gear(radius, depth, teeth, options), color, options);
  }

  /** Повторяет рисунок для обеих сторон: fn(1) и fn(-1). */
  both(fn) {
    fn(1);
    fn(-1);
    return this;
  }

  /** Готовая деталь: группа с обычным и светящимся слоями. */
  build({ solid, glow, mirror = false }) {
    const group = new THREE.Group();
    for (const [pieces, material] of [[this.solids, solid], [this.glows, glow]]) {
      if (pieces.length === 0) continue;
      const geometry = merge(pieces);
      const mesh = new THREE.Mesh(mirror ? mirrorX(geometry) : geometry, material);
      mesh.castShadow = material === solid;
      mesh.receiveShadow = material === solid;
      group.add(mesh);
    }
    return group;
  }

  #add(geometry, color, { at = [0, 0, 0], rot = [0, 0, 0], axis } = {}) {
    if (axis) geometry.rotateX(AXIS[axis][0]).rotateZ(AXIS[axis][2]);
    geometry.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]);
    geometry.translate(...at);
    if (color === 'glow') {
      this.glows.push(paint(geometry, '#ffffff', { gradient: 0, jitter: 0 }));
    } else {
      this.solids.push(paint(geometry, this.colors[color], { gradient: 0.22, jitter: 0.025 }));
    }
    return this;
  }
}
