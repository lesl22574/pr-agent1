/** Помощники для low-poly моделей. Всё строится кодом — без внешних файлов. */
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

const v3 = ([x, y, z]) => new THREE.Vector3(x, y, z);

/** Выпуклое тело по точкам [x, y, z]. */
export function hull(points) {
  return new ConvexGeometry(points.map(v3));
}

/** Брус со скошенными рёбрами — основа брони. */
export function chamferBox(w, h, d, c = Math.min(w, h, d) * 0.18) {
  const points = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = (sx * w) / 2;
        const y = (sy * h) / 2;
        const z = (sz * d) / 2;
        points.push([x, y - sy * c, z - sz * c], [x - sx * c, y, z - sz * c], [x - sx * c, y - sy * c, z]);
      }
    }
  }
  return hull(points);
}

/** Брус, сужающийся снизу вверх (или наоборот). */
export function taperedBox(bottomW, bottomD, topW, topD, h) {
  const points = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      points.push([(sx * bottomW) / 2, -h / 2, (sz * bottomD) / 2]);
      points.push([(sx * topW) / 2, h / 2, (sz * topD) / 2]);
    }
  }
  return hull(points);
}

export const prism = (top, bottom, height, sides = 6) => new THREE.CylinderGeometry(top, bottom, height, sides);

export const torus = (radius, tube, radial = 4, tubular = 8) => new THREE.TorusGeometry(radius, tube, radial, tubular);

export const ico = (radius, detail = 0) => new THREE.IcosahedronGeometry(radius, detail);

export const octa = (radius) => new THREE.OctahedronGeometry(radius, 0);

/** Гранёная «труба» между двумя точками. */
export function segment(from, to, radiusFrom, radiusTo = radiusFrom, sides = 6) {
  const a = v3(from);
  const direction = v3(to).sub(a);
  const length = direction.length();
  const geometry = new THREE.CylinderGeometry(radiusTo, radiusFrom, length, sides);
  geometry.translate(0, length / 2, 0);
  geometry.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()),
  );
  geometry.translate(a.x, a.y, a.z);
  return geometry;
}

/** Меш с позицией/поворотом/масштабом и тенями. */
export function part(geometry, material, { pos, rot, scale, cast = true, receive = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  if (pos) mesh.position.set(...pos);
  if (rot) mesh.rotation.set(...rot);
  if (scale) mesh.scale.set(...scale);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}
