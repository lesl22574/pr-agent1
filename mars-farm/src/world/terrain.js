import * as THREE from 'three';
import { createRng } from './random.js';

const { smoothstep } = THREE.MathUtils;

export const CRATERS = [
  { x: 27, z: -7, r: 6, depth: 1.8, rim: 0.9 },
  { x: -26, z: 18, r: 4.5, depth: 1.2, rim: 0.7 },
  { x: 4, z: -35, r: 9, depth: 2.4, rim: 1.4 },
  { x: -33, z: -22, r: 5.5, depth: 1.5, rim: 0.85 },
  { x: 23, z: 25, r: 3.5, depth: 1, rim: 0.55 },
  { x: -7, z: 31, r: 3, depth: 0.8, rim: 0.45 },
];

function hash(x, z) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x, z) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi);
  const b = hash(xi + 1, zi);
  const c = hash(xi, zi + 1);
  const d = hash(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, z) {
  return (
    valueNoise(x, z) * 0.57 +
    valueNoise(x * 2.03 + 17, z * 2.03 - 5) * 0.29 +
    valueNoise(x * 4.1 - 3, z * 4.1 + 11) * 0.14
  );
}

/** Высота поверхности: ровная площадка базы, вокруг — холмы и кратеры. */
export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  let h = smoothstep(r, 20.5, 36) * (fbm(x * 0.075, z * 0.075) - 0.42) * 7;
  h += smoothstep(r, 40, 95) * fbm(x * 0.035 + 9, z * 0.035 + 3) * 13;
  for (const crater of CRATERS) {
    const d = Math.hypot(x - crater.x, z - crater.z) / crater.r;
    if (d < 2) {
      if (d < 1) h -= crater.depth * (1 - d * d);
      h += crater.rim * Math.exp(-((d - 1) ** 2) * 14);
    }
  }
  return h;
}

export function createTerrain() {
  const size = 280;
  const segments = 140;
  const plane = new THREE.PlaneGeometry(size, size, segments, segments);
  plane.rotateX(-Math.PI / 2);

  const rng = createRng(42);
  const position = plane.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    let x = position.getX(i);
    let z = position.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 9) {
      x += (rng() - 0.5) * 1.1;
      z += (rng() - 0.5) * 1.1;
    }
    let y = heightAt(x, z);
    if (r > 9) y += (rng() - 0.5) * (r > 21 ? 0.45 : 0.08);
    position.setXYZ(i, x, y, z);
  }

  const geometry = plane.toNonIndexed();
  plane.dispose();
  geometry.computeVertexNormals();

  const tones = ['#a9553e', '#9d4d39', '#b16048', '#964736', '#b9694c'].map(
    (c) => new THREE.Color(c),
  );
  const highland = new THREE.Color('#c77d55');
  const lowland = new THREE.Color('#76332a');
  const steep = new THREE.Color('#7f372c');
  const packed = new THREE.Color('#b56548');
  const sand = new THREE.Color('#c8845c');

  const vertices = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const colors = new Float32Array(vertices.count * 3);
  const color = new THREE.Color();

  for (let i = 0; i < vertices.count; i += 3) {
    const x = (vertices.getX(i) + vertices.getX(i + 1) + vertices.getX(i + 2)) / 3;
    const y = (vertices.getY(i) + vertices.getY(i + 1) + vertices.getY(i + 2)) / 3;
    const z = (vertices.getZ(i) + vertices.getZ(i + 1) + vertices.getZ(i + 2)) / 3;
    const r = Math.hypot(x, z);

    const patch = fbm(x * 0.11, z * 0.11);
    color.copy(tones[Math.min(tones.length - 1, Math.floor(patch * 1.4 * tones.length))]);
    color.lerp(sand, smoothstep(fbm(x * 0.06 - 20, z * 0.06 + 8), 0.5, 0.72) * 0.85);
    color.lerp(highland, smoothstep(y, 2.5, 11));
    color.lerp(lowland, smoothstep(-y, 0.4, 1.8) * 0.8);
    color.lerp(steep, smoothstep(1 - normals.getY(i), 0.06, 0.3));
    color.lerp(packed, (1 - smoothstep(r, 13, 19)) * 0.55);
    color.multiplyScalar(0.95 + rng() * 0.1);

    for (let v = 0; v < 3; v += 1) colors.set([color.r, color.g, color.b], (i + v) * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.96 }),
  );
  mesh.receiveShadow = true;
  return mesh;
}
