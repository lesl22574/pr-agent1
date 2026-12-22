import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MATERIALS } from './materials.js';
import { createRng } from './random.js';

const UP = new THREE.Vector3(0, 1, 0);
const tmpColor = new THREE.Color();
const tmpMatrix = new THREE.Matrix4();
const tmpPosition = new THREE.Vector3();
const tmpScale = new THREE.Vector3();
const tmpQuaternion = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();

/**
 * Конструктор low-poly моделей из простых фигур. Все части сливаются в одну
 * геометрию на слой (solid, glossy, glow, lamps) — это быстро рисуется.
 *
 * Параметры каждой части: p — позиция, r — поворот (Эйлер), s — масштаб,
 * q — кватернион вместо r, layer — слой материала, jitter — разброс оттенка.
 *
 * Пример:
 *   new ModelBuilder()
 *     .box(1, 1, 1, '#ff8a3d', { p: [0, 0.5, 0] })
 *     .cone(0.5, 1, '#ffffff', { p: [0, 1.5, 0] })
 *     .toObject();
 */
export class ModelBuilder {
  constructor({ jitter = 0.06, seed = 7 } = {}) {
    this.jitter = jitter;
    this.random = createRng(seed);
    this.layers = { solid: [], glossy: [], glow: [], lamps: [] };
  }

  add(geometry, color, { p = [0, 0, 0], r = [0, 0, 0], s = 1, q, jitter, layer = 'solid' } = {}) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(part.attributes)) {
      if (name !== 'position') part.deleteAttribute(name);
    }
    if (q) tmpQuaternion.copy(q);
    else tmpQuaternion.setFromEuler(tmpEuler.set(r[0], r[1], r[2]));
    const scale = Array.isArray(s) ? s : [s, s, s];
    tmpMatrix.compose(tmpPosition.set(...p), tmpQuaternion, tmpScale.set(...scale));
    part.applyMatrix4(tmpMatrix);
    part.computeVertexNormals();

    const unlit = layer === 'glow' || layer === 'lamps';
    this.#paint(part, color, jitter ?? (unlit ? 0 : this.jitter));
    this.layers[layer].push(part);
    return this;
  }

  /** Каждый треугольник чуть отличается оттенком — это даёт фактуру low-poly. */
  #paint(geometry, color, jitter) {
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 3) {
      tmpColor.set(color);
      if (jitter) tmpColor.multiplyScalar(1 + (this.random() - 0.5) * jitter * 2);
      for (let v = 0; v < 3; v += 1) {
        colors.set([tmpColor.r, tmpColor.g, tmpColor.b], (i + v) * 3);
      }
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  box(w, h, d, color, options) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, options);
  }

  cylinder(top, bottom, height, color, { segments = 8, open = false, ...options } = {}) {
    const geometry = new THREE.CylinderGeometry(top, bottom, height, segments, 1, open);
    return this.add(geometry, color, options);
  }

  cone(radius, height, color, { segments = 6, ...options } = {}) {
    return this.add(new THREE.ConeGeometry(radius, height, segments), color, options);
  }

  ico(radius, color, { detail = 0, ...options } = {}) {
    return this.add(new THREE.IcosahedronGeometry(radius, detail), color, options);
  }

  dome(radius, color, { segments = 10, rings = 4, ...options } = {}) {
    const geometry = new THREE.SphereGeometry(radius, segments, rings, 0, Math.PI * 2, 0, Math.PI / 2);
    return this.add(geometry, color, options);
  }

  torus(radius, tube, color, { segments = 12, ...options } = {}) {
    return this.add(new THREE.TorusGeometry(radius, tube, 4, segments), color, options);
  }

  /** Балка между двумя точками. */
  beam(from, to, radius, color, { segments = 5, ...options } = {}) {
    const start = new THREE.Vector3(...from);
    const end = new THREE.Vector3(...to);
    const direction = end.clone().sub(start);
    const length = direction.length();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, direction.normalize());
    const middle = start.add(end).multiplyScalar(0.5);
    const geometry = new THREE.CylinderGeometry(radius, radius, length, segments);
    return this.add(geometry, color, { ...options, q, p: middle.toArray() });
  }

  /** Готовые геометрии по слоям — их удобно переиспользовать в разных мешах. */
  build() {
    const result = {};
    for (const [layer, parts] of Object.entries(this.layers)) {
      if (!parts.length) continue;
      result[layer] = mergeGeometries(parts, false);
      parts.forEach((part) => part.dispose());
      this.layers[layer] = [];
    }
    return result;
  }

  toObject(options) {
    return createModel(this.build(), options);
  }
}

export function createModel(geometries, { castShadow = true, receiveShadow = true } = {}) {
  const group = new THREE.Group();
  for (const [layer, geometry] of Object.entries(geometries)) {
    const mesh = new THREE.Mesh(geometry, MATERIALS[layer]);
    const lit = layer === 'solid' || layer === 'glossy';
    mesh.castShadow = castShadow && lit;
    mesh.receiveShadow = receiveShadow && lit;
    group.add(mesh);
  }
  return group;
}

export function disposeModel(object) {
  object.traverse((child) => child.geometry?.dispose());
}
