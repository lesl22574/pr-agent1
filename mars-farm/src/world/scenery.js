/** Камни, скалы-останцы на горизонте и ледяные кристаллы. */
import * as THREE from 'three';
import { DOME_RADIUS, ROVER_PATH_RADIUS, SITES } from '../config/layout.js';
import { createGlow } from './materials.js';
import { ModelBuilder } from './ModelBuilder.js';
import { createRng } from './random.js';
import { heightAt } from './terrain.js';

function rockGeometry(seed) {
  const geometry = new THREE.IcosahedronGeometry(1, 0);
  const rng = createRng(seed);
  const offsets = new Map();
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    if (!offsets.has(key)) offsets.set(key, 0.65 + rng() * 0.6);
    const k = offsets.get(key);
    position.setXYZ(i, x * k, y * k * 0.72, z * k);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function isFreeSpot(x, z, margin) {
  const r = Math.hypot(x, z);
  if (r < DOME_RADIUS + 1.8) return false;
  if (Math.abs(r - ROVER_PATH_RADIUS) < 1.4 + margin) return false;
  return Object.values(SITES).every((site) => Math.hypot(x - site.x, z - site.z) > 4 + margin);
}

function createRocks() {
  const rng = createRng(5);
  const material = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.95 });
  const tones = ['#8d3a2c', '#9d4532', '#7a3128', '#a8533a', '#6c2c25'];
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  [rockGeometry(1), rockGeometry(2), rockGeometry(3)].forEach((geometry, variant) => {
    const count = 170;
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    let placed = 0;
    for (let attempt = 0; attempt < count * 4 && placed < count; attempt += 1) {
      const angle = rng() * Math.PI * 2;
      const radius = 9 + rng() ** 1.3 * 70;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const big = radius > 24 && rng() < 0.05;
      const scale = big ? 1 + rng() * 1.6 : 0.08 + rng() ** 2 * (radius > 18 ? 0.6 : 0.3);
      if (!isFreeSpot(x, z, scale)) continue;
      dummy.position.set(x, heightAt(x, z) + scale * 0.2, z);
      dummy.rotation.set(rng() * 0.6, rng() * Math.PI * 2, rng() * 0.6);
      dummy.scale.set(scale, scale * (0.8 + rng() * 0.5), scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed, dummy.matrix);
      mesh.setColorAt(placed, color.set(tones[(placed + variant) % tones.length]));
      placed += 1;
    }
    mesh.count = placed;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });
  return group;
}

/** Слоистые столовые горы на горизонте. */
function createMesas() {
  const rng = createRng(11);
  const builder = new ModelBuilder({ seed: 11, jitter: 0.07 });
  const count = 34;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + rng() * 0.14;
    const distance = 70 + rng() * 42;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    const radius = 3.5 + rng() * 7;
    const height = 4 + rng() * 11;
    const y = heightAt(x, z) - 1.5;
    const spin = rng() * Math.PI;
    builder
      .cylinder(radius * 0.8, radius * 1.15, height * 0.42, '#8b392c', {
        segments: 7,
        p: [x, y + height * 0.21, z],
        r: [0, spin, 0],
      })
      .cylinder(radius * 0.66, radius * 0.78, height * 0.34, '#a6482f', {
        segments: 7,
        p: [x, y + height * 0.59, z],
        r: [0, spin + 0.3, 0],
      })
      .cylinder(radius * 0.56, radius * 0.64, height * 0.12, '#c4643f', {
        segments: 7,
        p: [x, y + height * 0.82, z],
        r: [0, spin + 0.5, 0],
      })
      .cylinder(radius * 0.4, radius * 0.56, height * 0.14, '#9c422e', {
        segments: 7,
        p: [x, y + height * 0.95, z],
        r: [0, spin + 0.2, 0],
      });
  }
  return builder.toObject({ castShadow: false, receiveShadow: false });
}

function createIceCrystals(glows) {
  const rng = createRng(23);
  const builder = new ModelBuilder({ seed: 23, jitter: 0.1 });
  const clusters = [
    [16.4, -6.8],
    [15.6, 0.2],
    [-18.5, -13],
    [22, 9],
    [-12, 22],
  ];
  const group = new THREE.Group();
  for (const [cx, cz] of clusters) {
    const base = heightAt(cx, cz);
    for (let i = 0; i < 7; i += 1) {
      const x = cx + (rng() - 0.5) * 2;
      const z = cz + (rng() - 0.5) * 2;
      const size = 0.18 + rng() * 0.3;
      builder.ico(size, i % 3 ? '#bfefff' : '#8fdcff', {
        p: [x, base + size * 1.1, z],
        r: [(rng() - 0.5) * 0.7, rng() * 3, (rng() - 0.5) * 0.7],
        s: [0.65, 1.9 + rng(), 0.65],
        layer: 'glossy',
      });
    }
    const glow = createGlow('#6fd6ff', 4.5, 0);
    glow.position.set(cx, base + 0.8, cz);
    glows.push({ sprite: glow, strength: 0.35 });
    group.add(glow);
  }
  group.add(builder.toObject());
  return group;
}

export function createScenery() {
  const group = new THREE.Group();
  /** Свечения, яркость которых зависит от ночи. */
  const nightGlows = [];
  group.add(createRocks(), createMesas(), createIceCrystals(nightGlows));
  return { group, nightGlows };
}
