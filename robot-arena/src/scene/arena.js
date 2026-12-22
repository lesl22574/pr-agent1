import * as THREE from 'three';
import { createRng } from '../game/random.js';
import { cone, cyl, glowMat, group, ico, jitter, mat, part, rbox, torus } from './geometry.js';

const TEAM = { player: 0x2fb8ff, enemy: 0xff3f7e };

/** Low-poly арена: платформа, неон, пилоны, летающие скалы, город и небо. */
export function createArena() {
  const root = new THREE.Group();
  const animated = [];
  const rng = createRng(2026);

  buildPlatform(root, rng);
  const pads = buildPads(root, animated);
  buildPylons(root, animated);
  buildRocks(root, animated, rng);
  buildCity(root, rng);
  buildSky(root, animated, rng);

  return {
    group: root,
    update(t) {
      for (const fn of animated) fn(t);
    },
    setSeparation(x) {
      pads.player.position.x = -x;
      pads.enemy.position.x = x;
    },
    setPadsVisible(visible) {
      pads.player.visible = visible;
      pads.enemy.visible = visible;
    },
  };
}

function buildPlatform(root, rng) {
  const platform = group(root);
  const body = mat(0x1d1b36, { metalness: 0.35, roughness: 0.7 });
  part(platform, cyl(6.9, 6.3, 0.7, 12), body, { p: [0, -0.45, 0] });
  part(platform, cyl(6.5, 6.5, 0.12, 12), mat(0x2b2850, { metalness: 0.3 }), { p: [0, -0.8, 0] });
  const rock = mat(0x241c3a, { roughness: 0.95 });
  part(platform, jitter(new THREE.ConeGeometry(6.1, 4.4, 11, 3), 0.55, 3), rock, {
    p: [0, -3.1, 0],
    r: [Math.PI, 0, 0],
    shadow: false,
  });
  for (let i = 0; i < 14; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 1.5 + rng() * 3.5;
    const crystal = glowMat(rng() > 0.5 ? 0x8a5cff : 0x2fd8ff, 1.6);
    part(platform, cone(0.14 + rng() * 0.16, 0.7 + rng() * 0.9, 5), crystal, {
      p: [Math.cos(a) * r, -1.5 - (6 - r) * 0.45 - rng(), Math.sin(a) * r],
      r: [Math.PI + (rng() - 0.5) * 0.6, 0, (rng() - 0.5) * 0.6],
      shadow: false,
    });
  }

  // Гексагональные плитки пола.
  const size = 0.52;
  const tiles = [];
  for (let q = -9; q <= 9; q += 1) {
    for (let r = -9; r <= 9; r += 1) {
      const x = size * Math.sqrt(3) * (q + r / 2);
      const z = size * 1.5 * r;
      if (Math.hypot(x, z) < 6.0) tiles.push([x, z]);
    }
  }
  const tileMesh = new THREE.InstancedMesh(cyl(size * 0.95, size * 0.95, 0.16, 6), mat(0xffffff, { metalness: 0.35, roughness: 0.55 }), tiles.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = [0x2a2a4e, 0x24244a, 0x2f2d58, 0x232142];
  tiles.forEach(([x, z], i) => {
    dummy.position.set(x, -0.085 - rng() * 0.035, z);
    dummy.updateMatrix();
    tileMesh.setMatrixAt(i, dummy.matrix);
    color.set(palette[Math.floor(rng() * palette.length)]);
    if (Math.hypot(x, z) < 1.2) color.multiplyScalar(1.35);
    tileMesh.setColorAt(i, color);
  });
  tileMesh.receiveShadow = true;
  platform.add(tileMesh);

  // Неоновая кромка: половина синяя, половина красная.
  const corners = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return new THREE.Vector2(Math.sin(a) * 6.72, Math.cos(a) * 6.72);
  });
  const rimMats = { player: glowMat(TEAM.player, 1.8), enemy: glowMat(TEAM.enemy, 1.8) };
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const length = a.distanceTo(b) * 0.86;
    part(platform, rbox(length, 0.07, 0.09, 0.02), mid.x < 0 ? rimMats.player : rimMats.enemy, {
      p: [mid.x, -0.06, mid.y],
      r: [0, Math.atan2(-(b.y - a.y), b.x - a.x), 0],
      shadow: false,
    });
  });

  // Центральная эмблема.
  const emblem = glowMat(0x7a6cff, 1.3, { transparent: true, opacity: 0.85 });
  part(platform, new THREE.RingGeometry(0.95, 1.02, 6), emblem, { p: [0, 0.012, 0], r: [-Math.PI / 2, 0, 0], shadow: false });
  part(platform, new THREE.RingGeometry(0.42, 0.5, 3), emblem, { p: [0, 0.012, 0], r: [-Math.PI / 2, 0, Math.PI / 2], shadow: false });
  part(platform, new THREE.PlaneGeometry(0.05, 7.6), glowMat(0x6b5cff, 0.9, { transparent: true, opacity: 0.55 }), {
    p: [0, 0.008, 0],
    r: [-Math.PI / 2, 0, 0],
    shadow: false,
  });
}

function buildPads(root, animated) {
  const pads = {};
  for (const side of ['player', 'enemy']) {
    const pad = group(root, { p: [side === 'player' ? -3.3 : 3.3, 0.02, 0] });
    const ring = part(pad, new THREE.RingGeometry(1.28, 1.36, 8), glowMat(TEAM[side], 1.9), { r: [-Math.PI / 2, 0, 0], shadow: false });
    part(pad, new THREE.CircleGeometry(1.28, 8), glowMat(TEAM[side], 0.6, { transparent: true, opacity: 0.16, depthWrite: false }), {
      p: [0, -0.005, 0],
      r: [-Math.PI / 2, 0, 0],
      shadow: false,
    });
    const dashes = group(pad);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      part(dashes, rbox(0.32, 0.03, 0.07, 0.01), glowMat(TEAM[side], 1.4), {
        p: [Math.cos(a) * 1.56, 0, Math.sin(a) * 1.56],
        r: [0, -a + Math.PI / 2, 0],
        shadow: false,
      });
    }
    animated.push((t) => {
      dashes.rotation.y = t * (side === 'player' ? 0.35 : -0.35);
      ring.material.opacity = 0.8 + Math.sin(t * 2) * 0.2;
    });
    pads[side] = pad;
  }
  return pads;
}

function buildPylons(root, animated) {
  const stone = mat(0x2a2648, { metalness: 0.45, roughness: 0.5 });
  const cap = mat(0x3d3766, { metalness: 0.5, roughness: 0.45 });
  const positions = [
    [-9.2, -2.5, 'player'],
    [-6.6, -7.4, 'player'],
    [-2.6, -9.6, 'player'],
    [2.6, -9.6, 'enemy'],
    [6.6, -7.4, 'enemy'],
    [9.2, -2.5, 'enemy'],
  ];
  positions.forEach(([x, z, side], i) => {
    const height = 3.2 + (i % 2) * 0.9;
    const pylon = group(root, { p: [x, -1.6, z] });
    part(pylon, cyl(0.28, 0.55, height, 6), stone, { p: [0, height / 2, 0] });
    part(pylon, cyl(0.46, 0.34, 0.24, 6), cap, { p: [0, height, 0] });
    const neon = glowMat(TEAM[side], 1.9);
    part(pylon, cyl(0.44, 0.44, 0.06, 6), neon, { p: [0, height * 0.55, 0], shadow: false });
    part(pylon, cyl(0.36, 0.36, 0.05, 6), neon, { p: [0, height * 0.8, 0], shadow: false });
    const crystal = part(pylon, new THREE.OctahedronGeometry(0.34), neon, { p: [0, height + 0.75, 0], s: [1, 1.5, 1], shadow: false });
    animated.push((t) => {
      crystal.position.y = height + 0.75 + Math.sin(t * 1.4 + i) * 0.14;
      crystal.rotation.y = t * 0.8 + i;
    });
    // Связка-дуга в основании.
    part(pylon, torus(0.7, 0.06, 4, 12), cap, { p: [0, 0.6, 0], r: [Math.PI / 2, 0, 0] });
  });
}

function buildRocks(root, animated, rng) {
  const rockMat = mat(0x2c2448, { roughness: 0.95 });
  const spots = [
    [-13, 0.5, -4, 1.5],
    [13.5, 1.4, -6, 1.8],
    [-11, -3.5, 3, 1.1],
    [11.5, -3, 2, 0.9],
    [-17, 4, -16, 2.6],
    [18, 5, -19, 3],
    [-7, 6, -22, 1.6],
    [15, -2, -14, 1.3],
    [-15, -6, -10, 2],
  ];
  spots.forEach(([x, y, z, s], i) => {
    const rock = group(root, { p: [x, y, z] });
    part(rock, jitter(ico(s, 1), s * 0.45, i + 5), rockMat, { s: [1, 0.72, 1], shadow: false });
    const crystals = glowMat(i % 2 ? 0xff5fb0 : 0x46d9ff, 1.5);
    for (let c = 0; c < 3; c += 1) {
      part(rock, cone(s * 0.12, s * (0.5 + rng() * 0.45), 5), crystals, {
        p: [(rng() - 0.5) * s, s * 0.75, (rng() - 0.5) * s],
        r: [(rng() - 0.5) * 0.7, 0, (rng() - 0.5) * 0.7],
        shadow: false,
      });
    }
    animated.push((t) => {
      rock.position.y = y + Math.sin(t * 0.5 + i * 1.7) * 0.35;
      rock.rotation.y = t * 0.06 * (i % 2 ? 1 : -1) + i;
    });
  });
}

function buildCity(root, rng) {
  const city = group(root, { p: [0, -17, -44] });
  const count = 70;
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0x17143a, { roughness: 0.9 }), count);
  const windowsPerTower = 14;
  const windows = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.32), new THREE.MeshBasicMaterial({ color: 0xffffff }), count * windowsPerTower);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const lights = [0x6fe3ff, 0xff7ac8, 0xffd27a, 0x9d8bff];
  let w = 0;
  for (let i = 0; i < count; i += 1) {
    const x = (i / count) * 100 - 50 + rng() * 2;
    const z = rng() * 16 - 8;
    const width = 1.3 + rng() * 2;
    const height = 6 + rng() * 12 + Math.max(0, 1 - Math.abs(x) / 50) * 3;
    dummy.position.set(x, height / 2, z);
    dummy.scale.set(width, height, width);
    dummy.updateMatrix();
    towers.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < windowsPerTower; k += 1) {
      dummy.position.set(x + (rng() - 0.5) * width * 0.75, height * (0.35 + rng() * 0.62), z + width / 2 + 0.02);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      windows.setMatrixAt(w, dummy.matrix);
      color.set(lights[Math.floor(rng() * lights.length)]).multiplyScalar(0.7 + rng() * 1.1);
      windows.setColorAt(w, color);
      w += 1;
    }
  }
  city.add(towers, windows);
}

function buildSky(root, animated, rng) {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(100, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(0x04061a) },
        upper: { value: new THREE.Color(0x1a1456) },
        horizon: { value: new THREE.Color(0x6a2a7a) },
        below: { value: new THREE.Color(0x140c2e) },
        abyss: { value: new THREE.Color(0x05040f) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 top, upper, horizon, below, abyss;
        varying vec3 vDir;
        void main() {
          float h = vDir.y;
          vec3 c = mix(horizon, upper, smoothstep(-0.03, 0.16, h));
          c = mix(c, top, smoothstep(0.14, 0.55, h));
          c = mix(c, below, smoothstep(-0.04, -0.2, h));
          c = mix(c, abyss, smoothstep(-0.2, -0.55, h));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  sky.renderOrder = -1;
  root.add(sky);

  const stars = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i += 1) {
    const theta = rng() * Math.PI * 2;
    const y = rng() * 0.95 - 0.12;
    const r = Math.sqrt(1 - y * y);
    stars.set([Math.cos(theta) * r * 90, y * 90, Math.sin(theta) * r * 90], i * 3);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(stars, 3));
  const starField = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({ color: new THREE.Color(0xcfe0ff).multiplyScalar(1.3), size: 1.6, sizeAttenuation: false, fog: false }),
  );
  root.add(starField);
  animated.push((t) => {
    starField.rotation.y = t * 0.004;
  });

  const planet = group(root, { p: [11, 8.5, -60] });
  part(planet, jitter(ico(4.6, 2), 0.25, 9), mat(0x6b4aa8, { emissive: 0x2a1250, emissiveIntensity: 0.9, fog: false, roughness: 0.9 }), { shadow: false });
  part(planet, torus(6.8, 0.16, 3, 48), glowMat(0xff8fd0, 0.9, { fog: false }), { r: [Math.PI / 2 - 0.34, 0.24, 0], shadow: false });
  part(planet, torus(7.8, 0.07, 3, 48), glowMat(0x7fd4ff, 0.8, { fog: false }), { r: [Math.PI / 2 - 0.34, 0.24, 0], shadow: false });
  animated.push((t) => {
    planet.children[0].rotation.y = t * 0.03;
  });
}
