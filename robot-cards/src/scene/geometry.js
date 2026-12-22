import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Простые гранёные формы, из которых собрано всё в игре: роботы, скалы, эффекты.
 */

const pair = (value) => (Array.isArray(value) ? value : [value, value]);

/** Выпуклая фигура по точкам [[x, y, z], …]. */
export function hull(points) {
  return new ConvexGeometry(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
}

/**
 * Брусок со срезанными рёбрами.
 * top / bottom — сужение верха и низа (число или [по ширине, по глубине]);
 * lean — сдвиг верхней грани [x, z], чтобы наклонить форму.
 */
export function block(w, h, d, { chamfer = 0.05, top = 1, bottom = 1, lean = [0, 0] } = {}) {
  const points = [];
  for (const sy of [-1, 1]) {
    const [kx, kz] = pair(sy > 0 ? top : bottom);
    const [ox, oz] = sy > 0 ? lean : [0, 0];
    const hw = (w / 2) * kx;
    const hd = (d / 2) * kz;
    const c = Math.min(chamfer, hw * 0.8, hd * 0.8, h * 0.4);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        points.push(
          [ox + sx * hw, sy * (h / 2 - c), oz + sz * (hd - c)],
          [ox + sx * (hw - c), (sy * h) / 2, oz + sz * (hd - c)],
          [ox + sx * (hw - c), sy * (h / 2 - c), oz + sz * hd],
        );
      }
    }
  }
  return hull(points);
}

/** Гранёный цилиндр со срезанными краями, ось — вертикальная. */
export function drum(rTop, rBottom, h, sides = 8, { chamfer = 0.03, turn = 0 } = {}) {
  const c = Math.min(chamfer, h * 0.45);
  const points = [];
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) / sides) * Math.PI * 2 + turn;
    const x = Math.sin(a);
    const z = Math.cos(a);
    const ring = (r, y) => points.push([x * r, y, z * r]);
    ring(Math.max(rTop - c, 0.001), h / 2);
    ring(rTop, h / 2 - c);
    ring(rBottom, -h / 2 + c);
    ring(Math.max(rBottom - c, 0.001), -h / 2);
  }
  return hull(points);
}

/** Пластина: выпуклый контур [[x, y], …] с толщиной и фаской. */
export function plate(outline, depth, { chamfer = 0.03 } = {}) {
  const cx = outline.reduce((sum, [x]) => sum + x, 0) / outline.length;
  const cy = outline.reduce((sum, [, y]) => sum + y, 0) / outline.length;
  const points = [];
  for (const [x, y] of outline) {
    const dx = x - cx;
    const dy = y - cy;
    const k = Math.max(0, 1 - chamfer / Math.max(Math.hypot(dx, dy), 0.001));
    for (const side of [-1, 1]) {
      points.push([x, y, side * (depth / 2 - chamfer)]);
      points.push([cx + dx * k, cy + dy * k, (side * depth) / 2]);
    }
  }
  return hull(points);
}

/** Гранёный шар. */
export const ball = (radius, detail = 1) => new THREE.IcosahedronGeometry(radius, detail);

/** Шестерня, лежит в плоскости XY. */
export function gear(radius, depth, teeth = 10, { hole = 0.45, tooth = 0.18 } = {}) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const inner = radius * (1 - tooth);
    const corners = [
      [inner, a],
      [inner, a + step * 0.28],
      [radius, a + step * 0.4],
      [radius, a + step * 0.78],
      [inner, a + step * 0.9],
    ];
    corners.forEach(([r, angle], k) => {
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0 && k === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  if (hole > 0) {
    const cut = new THREE.Path();
    cut.absarc(0, 0, radius * hole, 0, Math.PI * 2, true);
    shape.holes.push(cut);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    curveSegments: 6,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: radius * 0.03,
    bevelThickness: radius * 0.03,
  });
  return geometry.translate(0, 0, -depth / 2);
}

/** Камень: шар, у которого вершины немного сдвинуты. */
export function rock(radius, rng, { detail = 1, rough = 0.28 } = {}) {
  const geometry = ball(radius, detail);
  const moved = new Map();
  const position = geometry.attributes.position;
  const vertex = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i);
    // Вершина повторяется в соседних гранях — сдвигать их нужно одинаково.
    const key = `${vertex.x.toFixed(3)},${vertex.y.toFixed(3)},${vertex.z.toFixed(3)}`;
    if (!moved.has(key)) moved.set(key, 1 - rough / 2 + rng() * rough);
    vertex.multiplyScalar(moved.get(key));
    position.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Общий вид для склейки: без индексов и текстурных координат. */
function plain(geometry) {
  const result = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(result.attributes)) {
    if (!['position', 'normal', 'color'].includes(name)) result.deleteAttribute(name);
  }
  if (!result.attributes.normal) result.computeVertexNormals();
  return result;
}

const shade = new THREE.Color();

/**
 * Красит грани. gradient темнит низ формы и осветляет верх, jitter слегка
 * меняет яркость каждой грани — получается ручная, живая раскраска.
 */
export function paint(geometry, color, { gradient = 0.14, jitter = 0.03, rng = Math.random } = {}) {
  const result = plain(geometry);
  const { position } = result.attributes;
  result.computeBoundingBox();
  const { min, max } = result.boundingBox;
  const height = Math.max(max.y - min.y, 0.0001);
  const base = new THREE.Color(color);
  const colors = new Float32Array(position.count * 3);

  for (let i = 0; i < position.count; i += 3) {
    const light = 1 + (rng() - 0.5) * 2 * jitter;
    for (let k = 0; k < 3; k++) {
      const t = (position.getY(i + k) - min.y) / height;
      shade.copy(base).multiplyScalar(light * (1 + (t - 0.6) * gradient));
      shade.toArray(colors, (i + k) * 3);
    }
  }
  result.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return result;
}

/** Склеивает раскрашенные формы в одну, чтобы видеокарте было легче. */
export function merge(geometries) {
  return mergeGeometries(geometries.map(plain));
}
