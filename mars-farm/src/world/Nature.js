import * as THREE from 'three';
import { MAP } from '../config/map.js';
import { clamp, ease, smoothstep } from '../core/math.js';
import { createRng, fbm2 } from '../core/rng.js';
import { material, uniforms } from '../models/materials.js';
import * as models from '../models/nature.js';
import { C } from '../models/palette.js';
import { clearance } from './layout.js';
import { greenThreshold } from './Terrain.js';

const matrix = new THREE.Matrix4();
const quaternion = new THREE.Quaternion();
const euler = new THREE.Euler();
const position = new THREE.Vector3();
const scale = new THREE.Vector3();
const color = new THREE.Color();

/** Насколько должно подрасти озеленение, чтобы росток раскрылся полностью. */
const GROW_SPAN = 0.045;

/**
 * Группа одинаковых растений. Экземпляры отсортированы по порогу озеленения,
 * поэтому рисуются только те, что уже выросли, а новые раскрываются на глазах.
 */
class GrowingLayer {
  constructor(geometry, items, { castShadow = false } = {}) {
    this.items = items.sort((a, b) => a.threshold - b.threshold);
    this.mesh = new THREE.InstancedMesh(geometry, material.foliage, Math.max(1, items.length));
    this.mesh.castShadow = castShadow;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.items.forEach((item, i) => {
      color.setHSL(0, 0, 1).multiplyScalar(item.tone);
      this.mesh.setColorAt(i, color);
      this.#place(i, 0);
    });
    this.life = -1;
  }

  #place(i, k) {
    const { x, y, z, turn, size, lean = 0 } = this.items[i];
    quaternion.setFromEuler(euler.set(lean, turn, 0));
    matrix.compose(position.set(x, y, z), quaternion, scale.setScalar(Math.max(0.0001, size * k)));
    this.mesh.setMatrixAt(i, matrix);
  }

  #firstAbove(value) {
    let low = 0;
    let high = this.items.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (this.items[mid].threshold < value) low = mid + 1;
      else high = mid;
    }
    return low;
  }

  setLife(life) {
    if (life === this.life) return;
    const from = this.#firstAbove(Math.min(life, this.life) - GROW_SPAN);
    const to = this.#firstAbove(life);
    for (let i = from; i < to; i++) {
      this.#place(i, ease.outBack(clamp((life - this.items[i].threshold) / GROW_SPAN)));
    }
    this.mesh.count = to;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.life = life;
  }
}

/** Камни, лёд, трава, цветы, деревья и облака. */
export class Nature {
  constructor(terrain) {
    this.group = new THREE.Group();
    this.terrain = terrain;
    this.rng = createRng(2024);
    this.layers = [];

    this.#addRocks();
    this.#addIce();
    this.#addPlants();
    this.#addClouds();
  }

  /** Случайные свободные точки в кольце [from, to]. */
  *#spots(count, from, to, { margin = 0.4, route = false, density, sparse = 0.47 } = {}) {
    let made = 0;
    for (let tries = 0; made < count && tries < count * 40; tries++) {
      const r = Math.sqrt(this.rng.range(from * from, to * to));
      const a = this.rng.range(0, Math.PI * 2);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (density && fbm2(x * 0.08, z * 0.08, 2, density) < sparse) continue;
      if (r < 34 && clearance(x, z, { route }) < margin) continue;
      made++;
      yield { x, z, r, y: this.terrain.heightAt(x, z) };
    }
  }

  #addInstances(geometry, items, { castShadow = true } = {}) {
    const mesh = new THREE.InstancedMesh(geometry, material.solid, items.length);
    items.forEach((item, i) => {
      quaternion.setFromEuler(euler.set(item.rx ?? 0, item.turn, item.rz ?? 0));
      matrix.compose(position.set(item.x, item.y, item.z), quaternion, scale.set(item.size, item.size * (item.tall ?? 1), item.size));
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.set(item.color));
    });
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  #addRocks() {
    const { rng } = this;
    const geometries = models.rockGeometries();
    const buckets = geometries.map(() => []);
    const add = (spots, sizes) => {
      for (const { x, y, z } of spots) {
        const size = rng.range(...sizes) * (rng.next() < 0.12 ? 1.6 : 1);
        rng.pick(buckets).push({
          x, z, y: y - size * 0.12, size, turn: rng.range(0, 6.28), rx: rng.range(-0.2, 0.2), rz: rng.range(-0.2, 0.2), color: rng.pick(C.rock),
        });
      }
    };
    add(this.#spots(70, 9, 31, { margin: 0.5, route: true }), [0.2, 0.55]);
    add(this.#spots(120, 30, 62), [0.5, 1.7]);
    add(this.#spots(70, 60, 112), [1.2, 3.6]);
    geometries.forEach((geometry, i) => this.#addInstances(geometry, buckets[i]));

    const spires = models.spireGeometries();
    const groups = spires.map(() => []);
    for (const { x, y, z } of this.#spots(15, 46, 96)) {
      const size = rng.range(1.1, 2.3);
      rng.pick(groups).push({ x, z, y: y - 0.6, size, tall: rng.range(0.9, 1.3), turn: rng.range(0, 6.28), color: rng.pick(C.rock) });
    }
    spires.forEach((geometry, i) => this.#addInstances(geometry, groups[i]));
  }

  #addIce() {
    const { lake } = MAP;
    this.ice = [];
    const spikes = models.iceGeometry();
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2 + this.rng.range(-0.15, 0.15);
      const r = lake.radius * this.rng.range(0.72, 1.12);
      const x = lake.x + Math.cos(a) * r;
      const z = lake.z + Math.sin(a) * r;
      if (Math.hypot(x + 6.5, z - 10.5) < 2.6) continue; // рядом стоит ледобур
      const mesh = new THREE.Mesh(spikes, material.solid);
      mesh.position.set(x, this.terrain.heightAt(x, z) - 0.05, z);
      mesh.rotation.y = this.rng.range(0, 6.28);
      mesh.castShadow = mesh.receiveShadow = true;
      this.ice.push({ mesh, size: this.rng.range(0.55, 1.25), melt: this.rng.range(0, 0.45) });
      this.group.add(mesh);
    }
  }

  #addPlants() {
    const { rng } = this;
    const layer = (geometries, spots, { late = 0, sizes, lean = 0.12, castShadow = false, pick }) => {
      const buckets = geometries.map(() => []);
      for (const { x, y, z, r } of spots) {
        const index = pick ? pick(x, z) : rng.int(0, geometries.length - 1);
        buckets[index].push({
          x, y: y - 0.03, z, turn: rng.range(0, 6.28), size: rng.range(...sizes), lean: rng.range(-lean, lean),
          tone: rng.range(0.86, 1.12), threshold: greenThreshold(x, z, y) + late * rng.range(0.7, 1.3) + (r < 12 ? 0 : 0.015),
        });
      }
      geometries.forEach((geometry, i) => {
        const result = new GrowingLayer(geometry, buckets[i], { castShadow });
        this.layers.push(result);
        this.group.add(result.mesh);
      });
    };

    layer(models.grassGeometries(), this.#spots(1700, 5.4, 27, { margin: 0.1, density: 61, sparse: 0.38 }), { sizes: [0.8, 1.6] });
    layer(models.grassGeometries(), this.#spots(1300, 25, 48, { margin: 0.12, density: 61 }), { sizes: [1, 1.9] });
    layer(models.grassGeometries(), this.#spots(700, 40, 74, { density: 61 }), { sizes: [1.3, 2.4] });
    // Цветы растут полянами одного цвета
    layer(models.flowerGeometries(), this.#spots(560, 6, 48, { margin: 0.25, density: 67 }), {
      late: 0.16, sizes: [0.9, 1.6],
      pick: (x, z) => Math.min(3, Math.floor(clamp((fbm2(x * 0.05, z * 0.05, 2, 71) - 0.3) * 2.5) * 4)),
    });
    layer([models.bushGeometry()], this.#spots(95, 14, 66, { margin: 0.9, route: true }), {
      late: 0.2, sizes: [0.7, 1.5], castShadow: true, lean: 0.05,
    });
    layer(models.treeGeometries(), this.#spots(150, 25, 82, { margin: 1.6, route: true }), {
      late: 0.34, sizes: [0.9, 1.75], castShadow: true, lean: 0.04,
      pick: (x, z) => (fbm2(x * 0.04, z * 0.04, 2, 83) > 0.5 ? 0 : rng.next() < 0.78 ? 1 : 2),
    });

    const lilies = [];
    for (let i = 0; i < 11; i++) {
      const a = rng.range(0, 6.28);
      const r = MAP.lake.radius * rng.range(0.25, 0.72);
      lilies.push({
        x: MAP.lake.x + Math.cos(a) * r, z: MAP.lake.z + Math.sin(a) * r, y: -0.3,
        turn: rng.range(0, 6.28), size: rng.range(0.7, 1.2), tone: 1, threshold: 0.5 + rng.range(0, 0.15),
      });
    }
    const pads = new GrowingLayer(models.lilyGeometry(), lilies);
    this.layers.push(pads);
    this.group.add(pads.mesh);
  }

  #addClouds() {
    this.clouds = [];
    const geometry = models.cloudGeometry();
    this.cloudMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0, fog: false, emissive: '#ffffff', emissiveIntensity: 0.18 });
    for (let i = 0; i < 9; i++) {
      const mesh = new THREE.Mesh(geometry, this.cloudMaterial);
      const angle = (i / 9) * Math.PI * 2 + this.rng.range(-0.2, 0.2);
      const distance = this.rng.range(105, 175);
      mesh.scale.setScalar(this.rng.range(1.2, 2.5));
      mesh.scale.y *= 0.75;
      this.clouds.push({ mesh, angle, distance, height: this.rng.range(36, 58), speed: this.rng.range(0.0022, 0.005) });
      this.group.add(mesh);
    }
  }

  /** life — видимая доля озеленения, thaw — насколько растаял лёд. */
  tick(dt, { life, thaw, night }) {
    for (const layer of this.layers) layer.setLife(life);

    for (const { mesh, size, melt } of this.ice) {
      const k = 1 - smoothstep(melt, melt + 0.5, thaw);
      mesh.visible = k > 0.01;
      mesh.scale.setScalar(size * k);
    }

    const cover = smoothstep(0.35, 0.8, life);
    this.cloudMaterial.opacity = cover * 0.92;
    this.cloudMaterial.emissiveIntensity = 0.3 * (1 - night);
    for (const cloud of this.clouds) {
      cloud.angle += cloud.speed * dt * uniforms.uWind.value;
      cloud.mesh.visible = cover > 0.01;
      cloud.mesh.position.set(Math.cos(cloud.angle) * cloud.distance, cloud.height, Math.sin(cloud.angle) * cloud.distance);
      cloud.mesh.rotation.y = -cloud.angle + Math.PI / 2;
    }
  }
}
