/**
 * Геодезический купол оранжереи. Стойки и стекло, обращённые к камере,
 * становятся почти прозрачными, чтобы грядки всегда были хорошо видны.
 */
import * as THREE from 'three';
import { DOME_RADIUS, SITES } from '../config/layout.js';
import { createGlow } from './materials.js';
import { ModelBuilder } from './ModelBuilder.js';

const TAU = Math.PI * 2;

const RINGS = [
  { latitude: 0, count: 24, offset: 0 },
  { latitude: 21, count: 24, offset: 0.5 },
  { latitude: 42, count: 18, offset: 0 },
  { latitude: 64, count: 11, offset: 0.5 },
];

function onDome(latitude, azimuth, radius = DOME_RADIUS) {
  const lat = THREE.MathUtils.degToRad(latitude);
  return new THREE.Vector3(
    Math.cos(lat) * Math.cos(azimuth) * radius,
    Math.sin(lat) * radius,
    Math.cos(lat) * Math.sin(azimuth) * radius,
  );
}

/** Соединяет соседние кольца вершин треугольниками (нормали наружу). */
function triangulate() {
  const rings = RINGS.map(({ latitude, count, offset }) =>
    Array.from({ length: count }, (_, i) => ({
      angle: ((i + offset) / count) * TAU,
      point: onDome(latitude, ((i + offset) / count) * TAU),
    })),
  );
  const triangles = [];
  for (let k = 0; k < rings.length - 1; k += 1) {
    const lower = rings[k];
    const upper = rings[k + 1];
    const angleAt = (ring, i) => ring[i % ring.length].angle + TAU * Math.floor(i / ring.length);
    let i = 0;
    let j = 0;
    while (i < lower.length || j < upper.length) {
      const advanceLower = j >= upper.length || (i < lower.length && angleAt(lower, i + 1) <= angleAt(upper, j + 1));
      const a = lower[i % lower.length].point;
      const b = upper[j % upper.length].point;
      if (advanceLower) {
        triangles.push([a, b, lower[(i + 1) % lower.length].point]);
        i += 1;
      } else {
        triangles.push([a, b, upper[(j + 1) % upper.length].point]);
        j += 1;
      }
    }
  }
  const apex = new THREE.Vector3(0, DOME_RADIUS, 0);
  const top = rings.at(-1);
  top.forEach((vertex, i) => triangles.push([vertex.point, apex, top[(i + 1) % top.length].point]));
  return triangles;
}

/** Материал, «растворяющий» передние и верхние части купола. */
function fadingMaterial(options) {
  const material = new THREE.MeshStandardMaterial({ ...options, transparent: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDomePosition;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 domePosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          domePosition = instanceMatrix * domePosition;
        #endif
        vDomePosition = (modelMatrix * domePosition).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDomePosition;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float facing = dot(normalize(vDomePosition.xz + vec2(0.0001)), normalize(cameraPosition.xz + vec2(0.0001)));
        float front = smoothstep(-0.35, 0.45, facing);
        float crown = smoothstep(3.2, 6.8, vDomePosition.y);
        diffuseColor.a *= mix(1.0, 0.07, front) * mix(1.0, 0.3, crown);`,
      );
  };
  return material;
}

export function createGreenhouse() {
  const group = new THREE.Group();
  const triangles = triangulate();

  // Стекло: видим только дальние (изнаночные) грани
  const glassGeometry = new THREE.BufferGeometry().setFromPoints(triangles.flat());
  glassGeometry.computeVertexNormals();
  const glass = new THREE.Mesh(
    glassGeometry,
    new THREE.MeshStandardMaterial({
      color: '#bfe4ff',
      transparent: true,
      opacity: 0.085,
      roughness: 0.15,
      side: THREE.BackSide,
      depthWrite: false,
      flatShading: true,
    }),
  );
  glass.renderOrder = 2;
  group.add(glass);

  // Стойки и узлы каркаса
  const edges = new Map();
  const joints = new Map();
  const keyOf = (v) => `${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}`;
  for (const triangle of triangles) {
    for (let i = 0; i < 3; i += 1) {
      const a = triangle[i];
      const b = triangle[(i + 1) % 3];
      joints.set(keyOf(a), a);
      edges.set([keyOf(a), keyOf(b)].sort().join('|'), [a, b]);
    }
  }

  const strutMaterial = fadingMaterial({ color: '#eef3f8', roughness: 0.4, metalness: 0.15, opacity: 0.95 });
  const struts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5), strutMaterial, edges.size);
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  [...edges.values()].forEach(([a, b], i) => {
    const direction = b.clone().sub(a);
    dummy.position.copy(a).add(b).multiplyScalar(0.5);
    dummy.scale.set(1, direction.length(), 1);
    dummy.quaternion.setFromUnitVectors(up, direction.normalize());
    dummy.updateMatrix();
    struts.setMatrixAt(i, dummy.matrix);
  });
  struts.renderOrder = 3;

  const nodes = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.085, 0),
    fadingMaterial({ color: '#ffb27a', roughness: 0.5 }),
    joints.size,
  );
  dummy.scale.setScalar(1);
  [...joints.values()].forEach((point, i) => {
    dummy.position.copy(point);
    dummy.updateMatrix();
    nodes.setMatrixAt(i, dummy.matrix);
  });
  nodes.renderOrder = 3;
  group.add(struts, nodes);

  // Основание купола с проёмом под переход
  const base = new ModelBuilder({ seed: 17 });
  const doorAngle = Math.atan2(SITES.habitat.z, SITES.habitat.x);
  const lamps = [];
  const segments = RINGS[0].count;
  for (let i = 0; i < segments; i += 1) {
    const a = (i / segments) * TAU;
    const b = ((i + 1) / segments) * TAU;
    const middle = (a + b) / 2;
    const toDoor = Math.abs(Math.atan2(Math.sin(middle - doorAngle), Math.cos(middle - doorAngle)));
    const chord = 2 * DOME_RADIUS * Math.sin(TAU / segments / 2);
    if (toDoor > 0.2) {
      const r = DOME_RADIUS * Math.cos(TAU / segments / 2);
      base.box(chord + 0.06, 0.3, 0.4, '#9aa3ad', {
        p: [Math.cos(middle) * r, 0.13, Math.sin(middle) * r],
        r: [0, -middle + Math.PI / 2, 0],
      });
      base.box(chord * 0.82, 0.05, 0.16, '#ff8a3d', {
        p: [Math.cos(middle) * r, 0.29, Math.sin(middle) * r],
        r: [0, -middle + Math.PI / 2, 0],
      });
    }
    if (i % 3 === 0 && toDoor > 0.3) {
      const x = Math.cos(a) * (DOME_RADIUS + 0.28);
      const z = Math.sin(a) * (DOME_RADIUS + 0.28);
      base.cylinder(0.09, 0.12, 0.34, '#4a525d', { p: [x, 0.17, z] });
      base.ico(0.1, '#8ff7ff', { p: [x, 0.43, z], layer: 'glow' });
      lamps.push([x, z]);
    }
  }
  // Дверная арка у перехода
  const doorX = Math.cos(doorAngle) * (DOME_RADIUS - 0.05);
  const doorZ = Math.sin(doorAngle) * (DOME_RADIUS - 0.05);
  base.torus(1.02, 0.14, '#ff8a3d', { segments: 14, p: [doorX, 1.05, doorZ], r: [0, -doorAngle + Math.PI / 2, 0] });
  group.add(base.toObject());

  const nightGlows = lamps.map(([x, z]) => {
    const glow = createGlow('#7ff2ff', 1.4, 0);
    glow.position.set(x, 0.45, z);
    group.add(glow);
    return { sprite: glow, strength: 0.8 };
  });

  return { group, nightGlows };
}

/** Пол оранжереи с дорожками между грядками и трубами полива. */
export function createFarmFloor() {
  const b = new ModelBuilder({ seed: 19, jitter: 0.05 });
  b.cylinder(DOME_RADIUS - 0.1, DOME_RADIUS - 0.1, 0.06, '#a65d43', { segments: 24, p: [0, 0.01, 0] });
  const half = (offset) => Math.min(5.55, Math.sqrt((DOME_RADIUS - 0.6) ** 2 - offset ** 2));
  for (const offset of [-5, -2.5, 0, 2.5, 5]) {
    const length = half(offset) * 2;
    b.box(length, 0.05, 0.46, '#868d97', { p: [0, 0.05, offset] });
    b.box(0.46, 0.052, length, '#868d97', { p: [offset, 0.05, 0] });
    for (let t = -length / 2 + 0.3; t < length / 2; t += 0.42) {
      b.box(0.06, 0.02, 0.4, '#686f7a', { p: [t, 0.082, offset] });
    }
  }
  for (const x of [-5.45, 5.45]) {
    b.cylinder(0.07, 0.07, 10, '#3fb6ff', { segments: 6, p: [x, 0.3, 0], r: [Math.PI / 2, 0, 0] });
    for (let z = -4.6; z <= 4.6; z += 2.3) {
      b.cylinder(0.05, 0.05, 0.3, '#aeb8c2', { segments: 5, p: [x, 0.16, z] });
      b.ico(0.09, '#e8edf2', { p: [x, 0.4, z] });
    }
  }
  return b.toObject({ castShadow: false });
}
