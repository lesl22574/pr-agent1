/** Частицы (земля, капли, искры, пламя) и пыль в воздухе. */
import * as THREE from 'three';
import { getGlowTexture } from './materials.js';
import { createRng } from './random.js';

const CAPACITY = 1400;

export function createEffects() {
  const group = new THREE.Group();

  const mesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.065, 0),
    new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.95 }),
    CAPACITY,
  );
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.setColorAt(0, new THREE.Color());
  group.add(mesh);
  const particles = [];
  const dummy = new THREE.Object3D();
  const colorCache = new Map();
  const colorOf = (hex) => {
    if (!colorCache.has(hex)) colorCache.set(hex, new THREE.Color(hex));
    return colorCache.get(hex);
  };

  // Пыль, летящая с ветром
  const rng = createRng(123);
  const calmDust = 900;
  const dustCount = 2800; // вся пыль видна только во время бури
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    dustPositions.set([(rng() - 0.5) * 80, rng() ** 2 * 12, (rng() - 0.5) * 80], i * 3);
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMaterial = new THREE.PointsMaterial({
    color: '#ffc9a0',
    map: getGlowTexture(),
    size: 0.12,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  dustGeometry.setDrawRange(0, calmDust);
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  group.add(dust);
  let storm = 0;

  return {
    group,

    burst(origin, {
      colors = ['#ffffff'],
      count = 12,
      speed = 2,
      spread = 0.4,
      gravity = -6,
      size = 1,
      life = 0.9,
      flat = false,
    } = {}) {
      for (let i = 0; i < count && particles.length < CAPACITY; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const outward = Math.random() * speed * (flat ? 1 : 0.55);
        particles.push({
          x: origin.x + (Math.random() - 0.5) * spread,
          y: origin.y + (Math.random() - 0.5) * spread * (flat ? 0.2 : 0.5),
          z: origin.z + (Math.random() - 0.5) * spread,
          vx: Math.cos(angle) * outward,
          vy: flat ? Math.random() * 0.8 : speed * (0.4 + Math.random() * 0.6) * (gravity < -10 ? -1 : 1),
          vz: Math.sin(angle) * outward,
          gravity,
          size: size * (0.6 + Math.random() * 0.8),
          age: 0,
          life: life * (0.7 + Math.random() * 0.6),
          color: colorOf(colors[Math.floor(Math.random() * colors.length)]),
        });
      }
    },

    update(dt, stormActive) {
      let count = 0;
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          particles[i] = particles[particles.length - 1];
          particles.pop();
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.05, p.y + p.vy * dt);
        p.z += p.vz * dt;
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.setScalar(p.size * Math.min(1, (1 - p.age / p.life) * 2));
        dummy.rotation.set(p.age * 4, p.age * 3, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(count, dummy.matrix);
        mesh.setColorAt(count, p.color);
        count += 1;
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

      storm += ((stormActive ? 1 : 0) - storm) * Math.min(1, dt * 0.7);
      dustMaterial.opacity = 0.45 + storm * 0.4;
      dustMaterial.size = 0.12 + storm * 0.3;
      dustGeometry.setDrawRange(0, Math.round(calmDust + (dustCount - calmDust) * storm));
      const wind = 0.6 + storm * 11;
      const position = dustGeometry.attributes.position;
      for (let i = 0; i < dustCount; i += 1) {
        let x = position.getX(i) + wind * dt * (0.6 + (i % 7) * 0.12);
        if (x > 40) x -= 80;
        position.setX(i, x);
      }
      position.needsUpdate = true;
    },
  };
}
