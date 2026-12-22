import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { createRng } from '../core/rng.js';
import { material } from './materials.js';

const matrixOf = ({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx = s, sy = s, sz = s }) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
    new THREE.Vector3(sx, sy, sz),
  );

const v = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const colorA = new THREE.Color();
const colorB = new THREE.Color();

/**
 * Конструктор low poly моделей. Собирает простые формы в одну геометрию
 * с цветом в вершинах, поэтому любая модель рисуется одним вызовом.
 *
 *   const k = new Kit(seed);
 *   k.box(1, 0.4, 1, '#fff');                      // стоит на y = 0
 *   k.at({ x: 2, ry: 0.5 }, () => k.cone(…));      // группа со своим сдвигом и поворотом
 *   const mesh = k.mesh();
 *
 * Общие параметры форм (последний аргумент):
 *   x y z rx ry rz s sx sy sz — положение, поворот, масштаб
 *   top    — цвет верхушки: получится градиент снизу вверх
 *   vary   — разброс яркости граней, даёт «рукотворный» вид
 *   jitter — случайный сдвиг вершин, для камней и листвы
 *   glow   — свечение всегда; night — свечение только в темноте
 *   gloss  — глянец от 0 до 1: стекло, металл, солнечные элементы
 *   lift   — насколько развернуть нормали к небу (0…1): листва светлеет и кажется мягче
 */
export class Kit {
  #position = [];
  #color = [];
  #glow = [];
  #lift = [];
  #stack = [new THREE.Matrix4()];

  constructor(seed = 1) {
    this.rng = createRng(seed);
  }

  /** Группа: всё внутри draw получает общее преобразование. */
  at(transform, draw) {
    this.#stack.push(this.#stack.at(-1).clone().multiply(matrixOf(transform)));
    draw(this);
    this.#stack.pop();
    return this;
  }

  /** Повторяет draw(i, угол) по кругу. */
  around(count, draw, offset = 0) {
    for (let i = 0; i < count; i++) {
      const ry = offset + (i / count) * Math.PI * 2;
      this.at({ ry }, () => draw(i, ry));
    }
    return this;
  }

  /** Добавляет любую геометрию three.js. */
  add(geometry, color, options = {}) {
    const { top, vary = 0.05, jitter = 0, glow = 0, night = 0, gloss = 0, lift = 0 } = options;
    const source = geometry.index ? geometry.toNonIndexed() : geometry;
    const { position } = source.attributes;
    const matrix = this.#stack.at(-1).clone().multiply(matrixOf(options));
    const mirrored = matrix.determinant() < 0;

    let min = Infinity;
    let max = -Infinity;
    if (top) {
      for (let i = 0; i < position.count; i++) {
        min = Math.min(min, position.getY(i));
        max = Math.max(max, position.getY(i));
      }
    }

    // Одинаковые вершины сдвигаются одинаково, чтобы не появлялись щели
    const shifts = new Map();
    const shiftOf = (p) => {
      const key = [p.x, p.y, p.z].map((n) => Math.round(n * 500)).join();
      if (!shifts.has(key)) {
        shifts.set(key, [this.rng.range(-1, 1), this.rng.range(-1, 1), this.rng.range(-1, 1)]);
      }
      return shifts.get(key);
    };

    colorA.set(color);
    if (top) colorB.set(top);

    for (let face = 0; face < position.count; face += 3) {
      const light = 1 + this.rng.range(-vary, vary);
      for (let corner = 0; corner < 3; corner++) {
        const i = face + (mirrored ? 2 - corner : corner);
        v.fromBufferAttribute(position, i);
        const t = top ? (v.y - min) / (max - min || 1) : 0;
        if (jitter) {
          const [a, b, c] = shiftOf(v);
          v.x += a * jitter;
          v.y += b * jitter;
          v.z += c * jitter;
        }
        v.applyMatrix4(matrix);
        this.#position.push(v.x, v.y, v.z);
        const r = top ? colorA.r + (colorB.r - colorA.r) * t : colorA.r;
        const g = top ? colorA.g + (colorB.g - colorA.g) * t : colorA.g;
        const b = top ? colorA.b + (colorB.b - colorA.b) * t : colorA.b;
        this.#color.push(r * light, g * light, b * light);
        this.#glow.push(glow, night, gloss);
        this.#lift.push(lift);
      }
    }
    return this;
  }

  // ── Формы ────────────────────────────────────────────────────────────
  // Коробки, цилиндры и конусы стоят основанием на y = 0, шары — по центру.

  /** taper — во сколько раз верх уже основания. */
  box(w, h, d, color, { taper = 1, ...options } = {}) {
    const geometry = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
    if (taper !== 1) {
      const { position } = geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        if (position.getY(i) > h / 2) {
          position.setX(i, position.getX(i) * taper);
          position.setZ(i, position.getZ(i) * taper);
        }
      }
    }
    return this.add(geometry, color, options);
  }

  /** Коробка со скошенными рёбрами. */
  bevel(w, h, d, edge, color, options = {}) {
    const points = [];
    for (const sx of [-1, 1]) {
      for (const sy of [0, 1]) {
        for (const sz of [-1, 1]) {
          const x = (sx * w) / 2;
          const y = sy * h;
          const z = (sz * d) / 2;
          const inY = sy ? -edge : edge;
          points.push(
            new THREE.Vector3(x - sx * edge, y, z - sz * edge),
            new THREE.Vector3(x, y + inY, z - sz * edge),
            new THREE.Vector3(x - sx * edge, y + inY, z),
          );
        }
      }
    }
    return this.add(new ConvexGeometry(points), color, options);
  }

  /** Выпуклая форма по набору точек [x, y, z]. */
  hull(points, color, options = {}) {
    return this.add(new ConvexGeometry(points.map((p) => new THREE.Vector3(...p))), color, options);
  }

  cyl(radiusTop, radiusBottom, h, sides, color, options = {}) {
    const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, h, sides).translate(0, h / 2, 0);
    return this.add(geometry, color, options);
  }

  cone(radius, h, sides, color, options = {}) {
    return this.add(new THREE.ConeGeometry(radius, h, sides).translate(0, h / 2, 0), color, options);
  }

  ico(radius, detail, color, options = {}) {
    return this.add(new THREE.IcosahedronGeometry(radius, detail), color, options);
  }

  /** Верхняя половина шара: купола, шляпки грибов. */
  cap(radius, sides, rings, color, options = {}) {
    return this.add(
      new THREE.SphereGeometry(radius, sides, rings, 0, Math.PI * 2, 0, Math.PI / 2),
      color,
      options,
    );
  }

  /** Тело вращения по профилю [[радиус, высота], …] снизу вверх. */
  lathe(profile, sides, color, options = {}) {
    const points = profile.map(([r, y]) => new THREE.Vector2(r, y));
    return this.add(new THREE.LatheGeometry(points, sides), color, options);
  }

  /** Кольцо с прямоугольным сечением. */
  ring(inner, outer, h, sides, color, options = {}) {
    return this.lathe(
      [[inner, 0], [outer, 0], [outer, h], [inner, h], [inner, 0]],
      sides,
      color,
      options,
    );
  }

  torus(radius, tube, sides, segments, color, options = {}) {
    return this.add(new THREE.TorusGeometry(radius, tube, sides, segments), color, options);
  }

  /** Балка между двумя точками [x, y, z]. */
  beam(from, to, radius, color, { sides = 5, end = radius, ...options } = {}) {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const geometry = new THREE.CylinderGeometry(end, radius, dir.length(), sides)
      .translate(0, dir.length() / 2, 0)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()))
      .translate(a.x, a.y, a.z);
    return this.add(geometry, color, options);
  }

  /**
   * Лист: растёт из начала координат вверх, bend наклоняет его к +z.
   * Это тонкая замкнутая форма, поэтому он виден с обеих сторон.
   */
  leaf(length, width, color, { bend = 0.25, fold = 0.12, belly = 0.45, lift = 0.7, glow = 0.06, ...options } = {}) {
    const w = width / 2;
    const mid = length * belly;
    const lean = length * bend;
    const p = {
      base: [0, 0, 0],
      left: [-w, mid, lean * 0.35 + w * fold],
      right: [w, mid, lean * 0.35 + w * fold],
      front: [0, mid, lean * 0.35 - w * 0.12],
      back: [0, mid * 0.98, lean * 0.35 - w * 0.12 - 0.012],
      tip: [0, length * (1 - bend * 0.25), lean],
    };
    const faces = [
      p.base, p.front, p.left, p.base, p.right, p.front,
      p.left, p.front, p.tip, p.front, p.right, p.tip,
      p.base, p.left, p.back, p.base, p.back, p.right,
      p.left, p.tip, p.back, p.back, p.tip, p.right,
    ];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(faces.flat(), 3));
    return this.add(geometry, color, { lift, glow, ...options });
  }

  // ── Результат ────────────────────────────────────────────────────────

  geometry() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.#position, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.#color, 3));
    geometry.setAttribute('glow', new THREE.Float32BufferAttribute(this.#glow, 3));
    geometry.computeVertexNormals(); // вершины не общие, поэтому нормали получаются плоскими
    const { normal } = geometry.attributes;
    this.#lift.forEach((lift, i) => {
      if (!lift) return;
      v.fromBufferAttribute(normal, i).lerp(UP, lift).normalize();
      normal.setXYZ(i, v.x, v.y, v.z);
    });
    geometry.computeBoundingSphere();
    return geometry;
  }

  mesh({ sway = false, castShadow = true, receiveShadow = true, material: custom } = {}) {
    const mesh = new THREE.Mesh(this.geometry(), custom ?? (sway ? material.foliage : material.solid));
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    return mesh;
  }
}
