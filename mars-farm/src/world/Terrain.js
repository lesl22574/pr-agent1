import * as THREE from 'three';
import { MAP } from '../config/map.js';
import { SUN_PATH } from '../config/daycycle.js';
import { angleDelta, clamp, lerp, smoothstep } from '../core/math.js';
import { createRng, fbm2, noise2 } from '../core/rng.js';
import { LAMP_LIGHT, uniforms } from '../models/materials.js';

const CELL = 2.7;

/** Округлые «ступени» для столовых гор. */
const terrace = (value, steps) => {
  const scaled = value * steps;
  const base = Math.floor(scaled);
  return (base + smoothstep(0.55, 1, scaled - base)) / steps;
};

/** Насколько точка далеко от фермы: 0 — ровная площадка, 1 — пустыня. */
function wildness(x, z) {
  const wobble = (fbm2(x * 0.03 + 9, z * 0.03 - 4, 3, 5) - 0.5) * 14;
  return smoothstep(MAP.plateau - 1, MAP.plateau + 24, Math.hypot(x, z) + wobble);
}

/** Высота рельефа как формула: из неё строится сетка. */
function shapeHeight(x, z) {
  const r = Math.hypot(x, z);
  const wild = wildness(x, z);

  const dunes = (fbm2(x * 0.035, z * 0.035, 4, 11) - 0.36) * 10;
  const mesaNoise = smoothstep(0.5, 0.72, fbm2(x * 0.019 + 40, z * 0.019 - 17, 3, 23));
  // В стороне заката — просвет между горами: туда садится солнце
  const valley = lerp(0.16, 1, smoothstep(0.2, 0.75, Math.abs(angleDelta(Math.atan2(x, z), SUN_PATH.sunset))));
  const mesas = terrace(mesaNoise, 3) * 13 * valley;
  const far = smoothstep(80, 126, r + (noise2(x * 0.03, z * 0.03, 2) - 0.5) * 30);
  const ridge = 1 - Math.abs(fbm2(x * 0.017, z * 0.017, 4, 31) * 2 - 1);
  const mountains = far * (2 + ridge * ridge * 25 * valley);

  let height = wild * (dunes + mesas) + mountains;
  height += (1 - wild) * (noise2(x * 0.33, z * 0.33, 8) - 0.5) * 0.24;

  for (const crater of [...MAP.craters, { ...MAP.lake, rim: 0.35 }]) {
    const d = Math.hypot(x - crater.x, z - crater.z) / crater.radius;
    if (d > 1.8) continue;
    height -= crater.depth * (1 - smoothstep(0.35, 1, d));
    height += crater.rim * Math.exp(-(((d - 1.06) / 0.2) ** 2));
  }
  return height;
}

const DRY = {
  low: new THREE.Color('#c86a46'),
  mid: new THREE.Color('#de8659'),
  sand: new THREE.Color('#efb07e'),
  cliff: new THREE.Color('#a9543f'),
  top: new THREE.Color('#e59a6c'),
};
const LUSH = {
  moss: new THREE.Color('#97a94c'),
  grass: new THREE.Color('#6fae48'),
  deep: new THREE.Color('#4c9550'),
  cliff: new THREE.Color('#a2674a'),
};

/** Low poly рельеф: каждый треугольник сам «решает», когда ему зазеленеть. */
export class Terrain {
  constructor() {
    this.#createGrid();
    this.mesh = new THREE.Mesh(this.#createGeometry(), createTerrainMaterial());
    this.mesh.receiveShadow = true;
    this.mesh.name = 'terrain';
  }

  #points = [];

  #createGrid() {
    const rng = createRng(12);
    this.count = Math.round(MAP.size / CELL);
    const half = (this.count * CELL) / 2;
    for (let row = 0; row <= this.count; row++) {
      for (let col = 0; col <= this.count; col++) {
        // Сдвигаем узлы, чтобы сетка не выглядела сеткой
        const x = col * CELL - half + rng.range(-0.36, 0.36) * CELL;
        const z = row * CELL - half + rng.range(-0.36, 0.36) * CELL;
        this.#points.push(new THREE.Vector3(x, shapeHeight(x, z), z));
      }
    }
    this.half = half;
  }

  /** Два треугольника клетки; диагональ чередуется. */
  #triangles(row, col) {
    const w = this.count + 1;
    const p = this.#points;
    const a = p[row * w + col];
    const b = p[row * w + col + 1];
    const c = p[(row + 1) * w + col];
    const d = p[(row + 1) * w + col + 1];
    return (row + col) % 2 ? [[a, c, b], [b, c, d]] : [[a, d, b], [a, c, d]];
  }

  #createGeometry() {
    const position = [];
    const color = [];
    const lush = [];
    const rng = createRng(4);
    const normal = new THREE.Vector3();
    const center = new THREE.Vector3();
    const triangle = new THREE.Triangle();
    const dry = new THREE.Color();
    const green = new THREE.Color();

    for (let row = 0; row < this.count; row++) {
      for (let col = 0; col < this.count; col++) {
        for (const [a, b, c] of this.#triangles(row, col)) {
          triangle.set(a, b, c);
          triangle.getNormal(normal);
          triangle.getMidpoint(center);
          const { x, y, z } = center;
          const steep = smoothstep(0.86, 0.6, normal.y);
          const tone = fbm2(x * 0.05, z * 0.05, 3, 51);

          dry.lerpColors(DRY.low, DRY.mid, smoothstep(0.25, 0.55, tone));
          dry.lerp(DRY.sand, smoothstep(0.5, 0.78, tone));
          dry.lerp(DRY.top, smoothstep(6, 16, y) * 0.6);
          dry.lerp(DRY.cliff, steep * 0.85);
          dry.multiplyScalar(1 + rng.range(-0.055, 0.055));

          green.lerpColors(LUSH.moss, LUSH.grass, smoothstep(0.3, 0.55, tone));
          green.lerp(LUSH.deep, smoothstep(0.52, 0.75, tone));
          green.lerp(LUSH.cliff, steep * 0.8);
          green.multiplyScalar(1 + rng.range(-0.07, 0.07));

          const threshold = greenThreshold(x, z, y) + steep * 0.25;
          for (const p of [a, b, c]) {
            position.push(p.x, p.y, p.z);
            color.push(dry.r, dry.g, dry.b);
            lush.push(green.r, green.g, green.b, threshold);
          }
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geometry.setAttribute('lush', new THREE.Float32BufferAttribute(lush, 4));
    geometry.computeVertexNormals();
    return geometry;
  }

  /** Точная высота поверхности в точке — чтобы предметы стояли на земле, а не парили. */
  heightAt(x, z) {
    const col = Math.floor((x + this.half) / CELL);
    const row = Math.floor((z + this.half) / CELL);
    for (let r = row - 1; r <= row + 1; r++) {
      for (let c = col - 1; c <= col + 1; c++) {
        if (r < 0 || c < 0 || r >= this.count || c >= this.count) continue;
        for (const [p1, p2, p3] of this.#triangles(r, c)) {
          const area = (p2.z - p3.z) * (p1.x - p3.x) + (p3.x - p2.x) * (p1.z - p3.z);
          const k1 = ((p2.z - p3.z) * (x - p3.x) + (p3.x - p2.x) * (z - p3.z)) / area;
          const k2 = ((p3.z - p1.z) * (x - p3.x) + (p1.x - p3.x) * (z - p3.z)) / area;
          const k3 = 1 - k1 - k2;
          if (k1 >= -1e-4 && k2 >= -1e-4 && k3 >= -1e-4) return k1 * p1.y + k2 * p2.y + k3 * p3.y;
        }
      }
    }
    return 0;
  }
}

/** При какой доле озеленения (0…1) эта точка становится зелёной: сначала у фермы, потом вдали. */
export function greenThreshold(x, z, y = 0) {
  const distance = Math.hypot(x, z) / 88;
  const patches = fbm2(x * 0.09 + 3, z * 0.09 + 8, 3, 91) - 0.5;
  return clamp(0.02 + distance * 0.72 + patches * 0.55 + Math.max(0, y) * 0.012, 0.015, 1.4);
}

function createTerrainMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  material.onBeforeCompile = (shader) => {
    const { uLife, uNight, uGlows, uBlast } = uniforms;
    Object.assign(shader.uniforms, { uLife, uNight, uGlows, uBlast });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 lush;\nuniform float uLife;\n${LAMP_LIGHT.vertexHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${LAMP_LIGHT.vertexMain}`)
      .replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        vColor.rgb = mix(vColor.rgb, lush.rgb, smoothstep(lush.a, lush.a + 0.05, uLife));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${LAMP_LIGHT.fragmentHead}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${LAMP_LIGHT.fragmentMain}`);
  };
  return material;
}
