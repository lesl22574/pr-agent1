import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

/** Сокращения для low-poly деталей. */
export const rbox = (w, h, d, r = 0.07) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2, h / 2, d / 2));
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (top, bottom, height, segments = 8) => new THREE.CylinderGeometry(top, bottom, height, segments);
export const ico = (radius, detail = 0) => new THREE.IcosahedronGeometry(radius, detail);
export const cone = (radius, height, segments = 6) => new THREE.ConeGeometry(radius, height, segments);
export const torus = (radius, tube, radial = 6, tubular = 12) => new THREE.TorusGeometry(radius, tube, radial, tubular);
export const hull = (points) => new ConvexGeometry(points.map((p) => new THREE.Vector3(...p)));

export function mat(color, { metalness = 0.2, roughness = 0.6, emissive, emissiveIntensity = 1, ...rest } = {}) {
  const material = new THREE.MeshStandardMaterial({ color, metalness, roughness, flatShading: true, ...rest });
  if (emissive !== undefined) {
    material.emissive.set(emissive);
    material.emissiveIntensity = emissiveIntensity;
  }
  return material;
}

/** Яркий материал, который подхватывает bloom. */
export function glowMat(color, intensity = 2, options = {}) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), ...options });
}

/** Создаёт меш, задаёт положение/поворот/масштаб и прикрепляет к родителю. */
export function part(parent, geometry, material, { p, r, s, shadow = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  if (p) mesh.position.set(...p);
  if (r) mesh.rotation.set(...r);
  if (s) mesh.scale.set(...s);
  if (shadow) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  if (parent) parent.add(mesh);
  return mesh;
}

export function group(parent, { p, r, s } = {}) {
  const g = new THREE.Group();
  if (p) g.position.set(...p);
  if (r) g.rotation.set(...r);
  if (s) g.scale.set(...s);
  if (parent) parent.add(g);
  return g;
}

/** Случайно смещает вершины (одинаковые точки смещаются одинаково — без щелей). */
export function jitter(geometry, amount, seed = 1) {
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  const noise = (x, y, z, n) => {
    const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + n * 4.1414 + seed) * 43758.5453;
    return s - Math.floor(s) - 0.5;
  };
  for (let i = 0; i < position.count; i += 1) {
    v.fromBufferAttribute(position, i);
    const x = Math.round(v.x * 1000) / 1000;
    const y = Math.round(v.y * 1000) / 1000;
    const z = Math.round(v.z * 1000) / 1000;
    position.setXYZ(i, v.x + noise(x, y, z, 1) * amount, v.y + noise(x, y, z, 2) * amount, v.z + noise(x, y, z, 3) * amount);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}
