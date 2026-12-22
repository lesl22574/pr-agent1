/** Парящая low-poly арена, небо, горы, город и освещение. */
import * as THREE from 'three';
import { flat, glowMaterial, additiveMaterial } from './materials.js';
import { part, prism, torus, ico, octa, chamferBox, taperedBox, hull } from './geometry.js';
import { createRng } from '../core/rng.js';

const PLAYER_COLOR = '#35e0ff';
const ENEMY_COLOR = '#ff4d6d';

export function createArena(stage) {
  const { scene } = stage;
  const rng = createRng(2026);
  const rand = (min, max) => min + rng() * (max - min);
  const group = new THREE.Group();
  const animations = [];
  scene.add(group);
  scene.fog = new THREE.Fog('#24134a', 42, 160);

  addLights(scene);
  group.add(createSky(), createStars(rand), createPlanet());
  addHorizon(group, rand);
  addPlatform(group, rand);
  const pads = {
    player: createPad(PLAYER_COLOR),
    enemy: createPad(ENEMY_COLOR),
  };
  group.add(pads.player, pads.enemy);
  addPylons(group, animations);
  addRocks(group, rand, animations);
  addDrones(group, rand, animations);
  addDust(group, rand, animations);

  animations.push((t) => {
    for (const pad of Object.values(pads)) {
      pad.userData.rim.material.opacity = 0.75 + Math.sin(t * 2.4) * 0.25;
    }
  });
  stage.updaters.add((dt, t) => animations.forEach((animate) => animate(t, dt)));

  return { group, pads };
}

function addLights(scene) {
  scene.add(new THREE.HemisphereLight('#a9bcff', '#2b1337', 0.9));

  const sun = new THREE.DirectionalLight('#ffe1c4', 2.3);
  sun.position.set(-7, 15, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 2, far: 45 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const violet = new THREE.DirectionalLight('#7d5cff', 1.4);
  violet.position.set(9, 6, -10);
  const pink = new THREE.DirectionalLight('#ff4f8b', 0.8);
  pink.position.set(-11, 4, -7);
  scene.add(violet, pink);
}

function createSky() {
  const uniforms = {
    top: { value: new THREE.Color('#060a1e') },
    middle: { value: new THREE.Color('#2a1662') },
    horizon: { value: new THREE.Color('#a8436f') },
    bottom: { value: new THREE.Color('#120a26') },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 top, middle, horizon, bottom;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 color = mix(horizon, middle, smoothstep(-0.02, 0.12, h));
        color = mix(color, top, smoothstep(0.1, 0.45, h));
        color = mix(color, bottom, smoothstep(-0.03, -0.3, h));
        gl_FragColor = vec4(color, 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), material);
}

function createStars(rand) {
  const positions = [];
  for (let i = 0; i < 900; i++) {
    const v = new THREE.Vector3(rand(-1, 1), rand(0.04, 1), rand(-1, 0.4)).normalize().multiplyScalar(260);
    positions.push(v.x, v.y, v.z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: '#cfd8ff', size: 0.9, fog: false, transparent: true, opacity: 0.85 });
  return new THREE.Points(geometry, material);
}

function createPlanet() {
  const planet = new THREE.Group();
  const body = new THREE.Mesh(
    ico(10, 1),
    new THREE.MeshStandardMaterial({ color: '#6b4bb8', flatShading: true, emissive: '#2a1248', fog: false }),
  );
  const ring = new THREE.Mesh(torus(16, 0.55, 3, 40), new THREE.MeshBasicMaterial({ color: '#ff9fc2', fog: false }));
  ring.rotation.set(Math.PI / 2 - 0.35, 0.25, 0);
  planet.add(body, ring);
  planet.position.set(-62, 16, -135);
  return planet;
}

function addHorizon(group, rand) {
  // Горы вдалеке.
  const mountain = flat('#2a1c52', { roughness: 1, metalness: 0 });
  const mountainLight = flat('#3a2463', { roughness: 1, metalness: 0 });
  for (let i = 0; i < 38; i++) {
    const angle = -Math.PI * 1.05 + (i / 37) * Math.PI * 1.1;
    const radius = rand(95, 125);
    const height = rand(12, 27);
    const mesh = new THREE.Mesh(
      new THREE.ConeGeometry(rand(9, 18), height, Math.floor(rand(4, 7))),
      i % 3 ? mountain : mountainLight,
    );
    mesh.position.set(Math.cos(angle) * radius, -20 + height / 2, Math.sin(angle) * radius);
    mesh.rotation.y = rand(0, Math.PI);
    group.add(mesh);
  }

  // Неоновый город под ареной.
  const building = flat('#1b1438', { roughness: 0.8 });
  const windows = ['#35e0ff', '#ff5fa8', '#ffc65c', '#9b7bff'].map((c) => glowMaterial(c, 1.3));
  for (let i = 0; i < 70; i++) {
    const x = rand(-70, 70);
    const z = rand(-80, -36);
    const h = rand(8, 22) * (Math.abs(x) < 14 ? 0.75 : 1);
    const w = rand(2, 5);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), building);
    tower.position.set(x, -22 + h / 2, z);
    group.add(tower);
    const material = windows[i % windows.length];
    for (let row = 0; row < 3; row++) {
      if (rand(0, 1) < 0.45) continue;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w * rand(0.35, 0.8), 0.16, 0.05), material);
      strip.position.set(x, -22 + h - 0.8 - row * rand(0.8, 1.6), z + w / 2 + 0.03);
      group.add(strip);
    }
  }
}

function addPlatform(group, rand) {
  const R = 9.6;
  const rot = Math.PI / 8;
  const base = part(prism(R, R - 0.45, 0.9, 8), flat('#1d2040', { metalness: 0.45 }), { pos: [0, -0.52, 0], rot: [0, rot, 0] });
  const lower = part(prism(R - 0.7, R - 2, 0.8, 8), flat('#2b2350'), { pos: [0, -1.35, 0], rot: [0, rot, 0] });
  const rock = part(new THREE.ConeGeometry(R - 2, 6, 8), flat('#1a1233', { roughness: 0.95 }), {
    pos: [0, -4.75, 0], rot: [Math.PI, rot, 0],
  });
  group.add(base, lower, rock);
  for (let i = 0; i < 9; i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(2, 6);
    const spike = part(new THREE.ConeGeometry(rand(0.5, 1.2), rand(1.5, 3.5), 5), flat('#221743'), {
      pos: [Math.cos(a) * r, rand(-4.4, -2.4), Math.sin(a) * r], rot: [Math.PI, rand(0, 3), 0],
    });
    group.add(spike);
  }

  // Пол из шестиугольных плит.
  const hex = 0.78;
  const tiles = [];
  for (let q = -12; q <= 12; q++) {
    for (let r = -12; r <= 12; r++) {
      const x = hex * Math.sqrt(3) * (q + r / 2);
      const z = hex * 1.5 * r;
      // Только внутри восьмиугольника.
      const inside = [0, 1, 2, 3].every((i) => {
        const a = (i * Math.PI) / 4;
        return Math.abs(x * Math.cos(a) + z * Math.sin(a)) <= (R - 0.95) * Math.cos(Math.PI / 8);
      });
      if (inside) tiles.push([x, z]);
    }
  }
  const floor = new THREE.InstancedMesh(prism(hex - 0.04, hex - 0.02, 0.14, 6), flat('#ffffff', { metalness: 0.45, roughness: 0.5 }), tiles.length);
  const matrix = new THREE.Matrix4();
  const palette = ['#2b3058', '#30356a', '#262a4e', '#343a6e'].map((c) => new THREE.Color(c));
  tiles.forEach(([x, z], i) => {
    matrix.makeTranslation(x, -0.07 + (rng2(x, z) < 0.08 ? 0.015 : 0), z);
    floor.setMatrixAt(i, matrix);
    floor.setColorAt(i, palette[Math.floor(rng2(z, x) * palette.length)]);
  });
  floor.receiveShadow = true;
  group.add(floor);
  group.add(part(prism(R - 0.6, R - 0.6, 0.08, 8), flat('#141730'), { pos: [0, -0.12, 0], rot: [0, rot, 0], cast: false }));

  // Неоновые кромки и эмблема в центре.
  const edge = new THREE.Mesh(torus(R - 0.12, 0.07, 4, 8), glowMaterial('#43e8ff', 1.35));
  edge.rotation.set(Math.PI / 2, 0, rot);
  edge.position.y = -0.04;
  const edgeLow = new THREE.Mesh(torus(R - 0.55, 0.05, 4, 8), glowMaterial('#b45cff', 1.5));
  edgeLow.rotation.set(Math.PI / 2, 0, rot);
  edgeLow.position.y = -0.95;
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.55, 6), additiveMaterial('#8f7bff', 1.4, 0.55));
  const triangle = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.72, 3), additiveMaterial('#43e8ff', 1.4, 0.55));
  for (const mesh of [ring, triangle]) {
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.012;
  }
  triangle.rotation.z = Math.PI / 2;
  group.add(edge, edgeLow, ring, triangle);

  // Угловые блоки по краю.
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * Math.PI) / 4 + Math.PI / 8;
    const block = part(chamferBox(0.9, 0.42, 0.9, 0.12), flat('#3a3f70', { metalness: 0.5 }), {
      pos: [Math.sin(a) * (R - 0.55), 0.05, Math.cos(a) * (R - 0.55)], rot: [0, a, 0],
    });
    const lamp = part(chamferBox(0.45, 0.08, 0.45, 0.03), glowMaterial(i % 2 ? '#43e8ff' : '#ff5fa8', 1.6), {
      pos: [0, 0.24, 0], cast: false,
    });
    block.add(lamp);
    if (Math.cos(a) < 0.3) group.add(block); // спереди не ставим, чтобы не мешать обзору
  }
}

// Детерминированный «шум» для разноцветных плит.
function rng2(x, z) {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function createPad(color) {
  const pad = new THREE.Group();
  const base = part(prism(1.75, 1.9, 0.12, 6), flat('#202447', { metalness: 0.6 }), { pos: [0, 0.03, 0] });
  const rim = new THREE.Mesh(torus(1.72, 0.055, 4, 6), glowMaterial(color, 1.5, { transparent: true }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.1;
  const inner = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.15, 6), additiveMaterial(color, 1.2, 0.5));
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.101;
  pad.add(base, rim, inner);
  pad.userData.rim = rim;
  return pad;
}

function addPylons(group, animations) {
  const spots = [[-8, -3.4, 3.4], [8, -3.4, 3.4], [-4.3, -7.4, 4.6], [4.3, -7.4, 4.6]];
  spots.forEach(([x, z, h], i) => {
    const color = x < 0 ? PLAYER_COLOR : ENEMY_COLOR;
    group.add(
      part(chamferBox(1, 0.4, 1, 0.1), flat('#2b2f57'), { pos: [x, 0.2, z] }),
      part(taperedBox(0.62, 0.62, 0.3, 0.3, h), flat('#3b3f72', { metalness: 0.5 }), { pos: [x, h / 2 + 0.4, z] }),
      part(chamferBox(0.1, h * 0.7, 0.04, 0.01), glowMaterial(color, 1.25), { pos: [x, h / 2 + 0.3, z + 0.25], rot: [-0.047, 0, 0], cast: false }),
    );
    const crystal = part(octa(0.34), glowMaterial(color, 1.6), { pos: [x, h + 1.15, z], scale: [1, 1.5, 1], cast: false });
    const halo = part(torus(0.55, 0.035, 4, 10), glowMaterial(color, 1.4), { pos: [x, h + 1.15, z], cast: false });
    group.add(crystal, halo);
    animations.push((t) => {
      crystal.rotation.y = t * 1.2 + i;
      crystal.position.y = h + 1.15 + Math.sin(t * 1.6 + i) * 0.14;
      halo.position.y = crystal.position.y;
      halo.rotation.set(Math.PI / 2 + Math.sin(t + i) * 0.3, Math.cos(t * 0.8 + i) * 0.3, 0);
    });
  });
}

function addRocks(group, rand, animations) {
  const material = flat('#2f2356', { roughness: 0.95, metalness: 0.05 });
  const crystals = [glowMaterial('#43e8ff', 1.6), glowMaterial('#c46bff', 1.6)];
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * rand(12.5, 30);
    const z = rand(-24, 2);
    const y = rand(-5, 6);
    const rock = new THREE.Group();
    const size = rand(0.5, 1.8);
    rock.add(part(new THREE.DodecahedronGeometry(size, 0), material, { scale: [1, rand(0.55, 0.85), 1], cast: false }));
    if (i % 3 === 0) {
      rock.add(part(octa(size * 0.3), crystals[i % 2], { pos: [0, size * 0.75, 0], scale: [0.7, 1.8, 0.7], cast: false }));
    }
    rock.position.set(x, y, z);
    rock.rotation.set(rand(-0.3, 0.3), rand(0, 6), rand(-0.3, 0.3));
    group.add(rock);
    const phase = rand(0, 6);
    animations.push((t) => {
      rock.position.y = y + Math.sin(t * 0.5 + phase) * 0.45;
      rock.rotation.y = phase + t * 0.05 * side;
    });
  }
}

function addDrones(group, rand, animations) {
  const body = flat('#8a93b8', { metalness: 0.6 });
  for (let i = 0; i < 5; i++) {
    const drone = new THREE.Group();
    drone.add(part(octa(0.3), body, { scale: [1.4, 0.7, 1.4] }));
    for (const x of [-0.5, 0.5]) {
      drone.add(part(torus(0.2, 0.025, 4, 8), body, { pos: [x, 0.08, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
    }
    const lamp = part(ico(0.09), glowMaterial(i % 2 ? '#ff5fa8' : '#43e8ff', 3), { pos: [0, -0.2, 0.25], cast: false });
    drone.add(lamp);
    group.add(drone);
    const radius = rand(12, 16);
    const height = rand(3.2, 6.2);
    const speed = rand(0.08, 0.16) * (i % 2 ? 1 : -1);
    const phase = (i / 5) * Math.PI * 2;
    animations.push((t) => {
      const a = phase + t * speed;
      drone.position.set(Math.cos(a) * radius, height + Math.sin(t * 2 + i) * 0.2, Math.sin(a) * radius * 0.75 - 3);
      drone.rotation.y = -a;
      lamp.visible = Math.sin(t * 5 + i * 2) > -0.4;
      drone.visible = drone.position.z < 3; // не пролетают прямо перед камерой
    });
  }
}

function addDust(group, rand, animations) {
  const count = 220;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions.set([rand(-14, 14), rand(0, 9), rand(-12, 6)], i * 3);
    speeds[i] = rand(0.1, 0.45);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: new THREE.Color('#9fb6ff').multiplyScalar(1.4), size: 0.05, transparent: true, opacity: 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }),
  );
  group.add(points);
  animations.push((t, dt) => {
    for (let i = 0; i < count; i++) {
      positions[i * 3 + 1] += speeds[i] * dt;
      if (positions[i * 3 + 1] > 9) positions[i * 3 + 1] = 0;
    }
    geometry.attributes.position.needsUpdate = true;
  });
}
