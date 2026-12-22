import * as THREE from 'three';
import { MAP } from '../config/map.js';
import { createRng } from '../core/rng.js';
import { createHabitat, createLaunchPad, lampGeometry, paverGeometries } from '../models/base.js';
import { material } from '../models/materials.js';
import { pathPoints } from './layout.js';

const PAVER_COLORS = ['#e8c7a2', '#dcb590', '#d2a581', '#edd2b2'];

/** Неподвижная часть фермы: дом, посадочная площадка, дорожки и фонари. */
export class Base {
  constructor(terrain) {
    this.group = new THREE.Group();

    const { habitat, launchPad } = MAP;
    const home = createHabitat();
    home.position.set(habitat.x, 0, habitat.z);
    home.rotation.y = habitat.turn;
    const pad = createLaunchPad();
    pad.position.set(launchPad.x, 0, launchPad.z);
    this.group.add(home, pad);

    this.#addPaths(terrain);
    this.#addLamps(terrain);
  }

  #addPaths(terrain) {
    const rng = createRng(404);
    const geometries = paverGeometries();
    const buckets = geometries.map(() => []);
    for (const path of MAP.paths) {
      const lanes = path.width > 1.4 ? [-0.41, 0.41] : [-0.3, 0.36];
      for (const point of pathPoints(path, 0.84)) {
        for (const lane of lanes) {
          if (rng.next() < 0.05) continue;
          const side = lane + rng.range(-0.09, 0.09);
          const along = (lane > 0 ? 0.36 : 0) + rng.range(-0.08, 0.08);
          const x = point.x - point.dz * side + point.dx * along;
          const z = point.z + point.dx * side + point.dz * along;
          rng.pick(buckets).push({ x, z, turn: rng.range(0, 6.28), size: rng.range(0.78, 1.04), color: rng.pick(PAVER_COLORS) });
        }
      }
    }

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    geometries.forEach((geometry, i) => {
      const mesh = new THREE.InstancedMesh(geometry, material.solid, buckets[i].length);
      buckets[i].forEach((paver, j) => {
        dummy.position.set(paver.x, terrain.heightAt(paver.x, paver.z) - 0.025, paver.z);
        dummy.rotation.y = paver.turn;
        dummy.scale.set(paver.size, 1, paver.size);
        dummy.updateMatrix();
        mesh.setMatrixAt(j, dummy.matrix);
        mesh.setColorAt(j, color.set(paver.color));
      });
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    });
  }

  #addLamps(terrain) {
    const mesh = new THREE.InstancedMesh(lampGeometry(), material.solid, MAP.lamps.length);
    const matrix = new THREE.Matrix4();
    MAP.lamps.forEach(([x, z], i) => mesh.setMatrixAt(i, matrix.setPosition(x, terrain.heightAt(x, z) - 0.03, z)));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.group.add(mesh);
  }
}
