import * as THREE from 'three';
import { CONFIG, COLORS } from '../config.js';

// Простой детерминированный шум (value noise) для холмов.
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return hash(xi, yi) * (1 - u) * (1 - v) + hash(xi + 1, yi) * u * (1 - v)
       + hash(xi, yi + 1) * (1 - u) * v + hash(xi + 1, yi + 1) * u * v;
}
function fbm(x, y) {
  return noise(x, y) * 0.6 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.12;
}

export function createTerrain() {
  const size = 260;
  const seg = 110;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cA = new THREE.Color(COLORS.terrainA);
  const cB = new THREE.Color(COLORS.terrainB);
  const cC = new THREE.Color(COLORS.terrainC);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const d = Math.hypot(x, z);
    // Ровная площадка под ферму в центре, дальше — холмы и кратеры.
    const flat = THREE.MathUtils.smoothstep(d, CONFIG.farmRadius * 0.9, CONFIG.farmRadius * 2.4);
    let h = (fbm(x * 0.03 + 10, z * 0.03 + 10) - 0.45) * 9 * flat;
    h += Math.max(0, fbm(x * 0.012, z * 0.012) - 0.55) * 16 * flat;
    // Кольцо кратера на расстоянии
    const crater = Math.exp(-Math.pow((d - 62) / 9, 2)) * 3.2;
    h += crater;
    pos.setY(i, h);

    const n = fbm(x * 0.08 + 40, z * 0.08 + 40);
    tmp.copy(cB).lerp(cA, n).lerp(cC, Math.max(0, n - 0.62) * 1.4);
    // Светлее на гребнях
    tmp.offsetHSL(0, 0, h * 0.006);
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

// Ровный круглый «двор» фермы под грядками.
export function createFarmPad() {
  const geo = new THREE.CircleGeometry(CONFIG.farmRadius, 48);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: COLORS.path, roughness: 1, flatShading: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.02;
  mesh.receiveShadow = true;
  mesh.name = 'farmPad';
  return mesh;
}

// Камни и скалы по краям карты.
export function createRocks(count = 90) {
  const group = new THREE.Group();
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0x9c4a2c, roughness: 1, flatShading: true });
  const mat2 = new THREE.MeshStandardMaterial({ color: 0x7c3822, roughness: 1, flatShading: true });
  const dummy = new THREE.Object3D();
  const rand = mulberry(1337);

  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = CONFIG.farmRadius + 4 + rand() * 70;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const s = 0.3 + rand() * 1.8;
    dummy.position.set(x, s * 0.25, z);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.scale.set(s, s * (0.6 + rand() * 0.6), s);
    dummy.updateMatrix();
    const m = new THREE.Mesh(geo, rand() > 0.5 ? mat : mat2);
    m.matrix.copy(dummy.matrix);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }
  group.name = 'rocks';
  return group;
}

export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
