import * as THREE from 'three';
import { bedPositions, MAP } from '../config/map.js';
import { clamp, damp, ease, lerp, smoothstep } from '../core/math.js';
import { cropGeometry } from '../models/crops.js';
import { Kit } from '../models/kit.js';
import { material } from '../models/materials.js';
import { C } from '../models/palette.js';

/** Высота земли в грядке. */
export const SOIL_Y = 0.44;

const SOIL_DRY = new THREE.Color('#c9946c');
const SOIL_WET = new THREE.Color('#61382a');
/** Доли роста, с которых начинаются стадии: росток, молодое растение, взрослое. */
const STAGE_FROM = [0, 0.24, 0.62, 1];

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const dummy = new THREE.Object3D();
const color = new THREE.Color();

const stageOf = (bed) => {
  if (!bed.crop) return -1;
  if (bed.growth >= 1) return 3;
  return bed.growth >= STAGE_FROM[2] ? 2 : bed.growth >= STAGE_FROM[1] ? 1 : 0;
};

/** Земля, растения и метки над грядками. Читает состояние логики, но не меняет его. */
export class Beds {
  constructor(sim) {
    this.sim = sim;
    this.group = new THREE.Group();
    this.list = [];
    this.byId = {};

    const domes = MAP.plots.filter((plot) => plot.kind === 'dome');
    for (const plot of domes) {
      bedPositions(plot).forEach(({ x, z }, i) => {
        const bed = { id: `${plot.id}:${i}`, plotId: plot.id, x, z, index: this.list.length, crop: null, stage: -1, height: 0, pop: 1, wet: 0, alarm: 0, gold: 0, mesh: null };
        this.list.push(bed);
        this.byId[bed.id] = bed;
      });
    }

    this.soil = this.#instances(soilGeometry());
    this.ripeMarks = this.#instances(ripeMarkGeometry(), { shadow: false });
    this.dropMarks = this.#instances(dropGeometry(), { shadow: false });
    this.queueMarks = this.#instances(frameGeometry('#5fe3d2'), { shadow: false });
    this.hoverMark = new THREE.Mesh(frameGeometry('#fff6e6'), material.solid);
    this.hoverMark.visible = false;
    this.group.add(this.hoverMark);
  }

  #instances(geometry, { shadow = true } = {}) {
    const mesh = new THREE.InstancedMesh(geometry, material.solid, this.list.length);
    for (const bed of this.list) mesh.setMatrixAt(bed.index, HIDDEN);
    mesh.receiveShadow = shadow;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  /** Верх грядки вместе с растениями: здесь висят метки и подписи. */
  topOf(bed) {
    return SOIL_Y + Math.max(0.1, bed.height);
  }

  /**
   * @param {{ time:number, zoom:number, hovered:string|null, isQueued:(id:string)=>boolean }} view
   *   zoom — расстояние камеры: вдали метки становятся крупнее
   */
  tick(dt, { time, zoom, hovered, isQueued }) {
    const markSize = clamp(zoom / 22, 1, 2);
    this.hoverMark.visible = false;

    for (const bed of this.list) {
      const state = this.sim.state.beds[bed.id];
      if (!state) continue;
      this.#updatePlant(bed, state, dt, time);
      this.#updateSoil(bed, state, dt);

      const ripe = bed.stage === 3;
      const thirsty = bed.stage >= 0 && bed.stage < 3 && state.moisture < 0.2;
      bed.alarm = damp(bed.alarm, thirsty ? 1 : 0, 7, dt);
      bed.gold = damp(bed.gold, ripe ? 1 : 0, 7, dt);
      const top = this.topOf(bed) + 0.18 + markSize * 0.16;
      const float = Math.sin(time * 2.4 + bed.index) * 0.06;
      this.#place(this.ripeMarks, bed, bed.gold * markSize, top + float, time * 1.4 + bed.index);
      this.#place(this.dropMarks, bed, bed.alarm * markSize * (1 + Math.sin(time * 5) * 0.06), top + float, 0);

      const queued = isQueued(bed.id);
      this.#place(this.queueMarks, bed, queued ? 1 + Math.sin(time * 6) * 0.015 : 0, 0.56, 0);
      if (hovered === bed.id) {
        this.hoverMark.visible = true;
        this.hoverMark.position.set(bed.x, 0.565, bed.z);
      }
    }
    for (const mesh of [this.soil, this.ripeMarks, this.dropMarks, this.queueMarks]) mesh.instanceMatrix.needsUpdate = true;
    this.soil.instanceColor.needsUpdate = true;
  }

  #place(mesh, bed, size, y, turn) {
    if (size < 0.02) {
      mesh.setMatrixAt(bed.index, HIDDEN);
      return;
    }
    dummy.position.set(bed.x, y, bed.z);
    dummy.rotation.set(0, turn, 0);
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    mesh.setMatrixAt(bed.index, dummy.matrix);
  }

  #updateSoil(bed, state, dt) {
    bed.wet = damp(bed.wet, state.moisture, 5, dt);
    color.lerpColors(SOIL_DRY, SOIL_WET, smoothstep(0, 0.55, bed.wet));
    this.soil.setColorAt(bed.index, color);
    this.#place(this.soil, bed, 1, SOIL_Y, 0);
  }

  #updatePlant(bed, state, dt, time) {
    const stage = stageOf(state);
    if (stage !== bed.stage || state.crop !== bed.crop) {
      const grew = stage > bed.stage && bed.stage >= 0;
      bed.stage = stage;
      bed.crop = state.crop;
      bed.pop = 0;
      bed.fromScale = grew ? 0.82 : 0.15;
      if (stage >= 0) {
        if (!bed.mesh) {
          bed.mesh = new THREE.Mesh(undefined, material.foliage);
          bed.mesh.castShadow = bed.mesh.receiveShadow = true;
          bed.mesh.position.set(bed.x, SOIL_Y, bed.z);
          this.group.add(bed.mesh);
        }
        const geometry = cropGeometry(state.crop, stage);
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        bed.mesh.geometry = geometry;
        bed.height = geometry.boundingBox.max.y;
      } else {
        bed.height = 0;
      }
    }
    if (!bed.mesh) return;
    bed.mesh.visible = stage >= 0;
    if (stage < 0) return;

    // Внутри стадии растение плавно подрастает, а при смене стадии мягко пружинит
    bed.pop = Math.min(1, bed.pop + dt * 1.8);
    const inStage = stage < 3 ? (state.growth - STAGE_FROM[stage]) / (STAGE_FROM[stage + 1] - STAGE_FROM[stage]) : 1;
    const target = stage === 3 ? 1 : lerp(0.86, 1.14, inStage);
    const size = lerp(bed.fromScale, target, ease.outElastic(bed.pop));
    // Сухая земля — листья чуть опускаются, после полива расправляются
    const droop = stage < 3 ? 1 - bed.alarm * 0.13 : 1 + Math.sin(time * 2 + bed.index) * 0.012;
    bed.mesh.scale.set(size * (2 - droop), size * droop, size * (2 - droop));
  }
}

/** Рыхлая земля с бороздками. Цвет задаётся отдельно для каждой грядки. */
function soilGeometry() {
  const k = new Kit(401);
  const plane = new THREE.PlaneGeometry(1.34, 1.34, 5, 6).rotateX(-Math.PI / 2);
  const { position } = plane.attributes;
  for (let i = 0; i < position.count; i++) {
    const row = Math.round(((position.getZ(i) + 0.67) / 1.34) * 6);
    const edge = Math.max(Math.abs(position.getX(i)), Math.abs(position.getZ(i))) > 0.66;
    position.setY(i, edge ? -0.02 : row % 2 ? 0.035 : -0.025);
  }
  k.add(plane, '#ffffff', { jitter: 0.018, vary: 0.09 });
  return k.geometry();
}

/** Золотая метка спелого урожая: крошечная планета с кольцом. */
function ripeMarkGeometry() {
  const k = new Kit(402);
  k.at({ rz: 0.35 }, () => {
    k.ico(0.155, 1, '#ffa51f', { top: '#ffd750', glow: 0.7, vary: 0.08 });
    k.ring(0.2, 0.27, 0.025, 10, '#ffc93c', { glow: 0.7, y: -0.01 });
  });
  return k.geometry();
}

function dropGeometry() {
  const k = new Kit(403);
  k.lathe([[0, -0.15], [0.1, -0.11], [0.135, -0.01], [0.1, 0.09], [0.035, 0.2], [0, 0.27]], 7, '#3aa7ea', { top: '#b9f0ff', glow: 0.75, vary: 0.08 });
  return k.geometry();
}

/** Светлая рамка вокруг грядки. */
function frameGeometry(tint) {
  const k = new Kit(404);
  for (let side = 0; side < 4; side++) {
    k.at({ ry: (side * Math.PI) / 2 }, () => k.box(1.74, 0.045, 0.07, tint, { z: 0.835, glow: 0.7, night: 0.2, vary: 0.02 }));
  }
  return k.geometry();
}

/** Цвета брызг и листочков для частиц. */
export const BED_FX = {
  soil: ['#7a4a34', '#94603f', C.soil],
  water: ['#8fe0f5', '#5cc4ea', '#c9f4ff'],
  leaf: [C.leafLight, C.leaf, '#d6f08a'],
  gold: ['#ffd257', '#fff0b8', '#ffb52e'],
};
