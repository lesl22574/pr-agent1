import * as THREE from 'three';
import { Drone } from '../actors/Drone.js';
import { BUILDINGS, BUILDING_IDS } from '../config/buildings.js';
import { doorAngle, MAP, plotById } from '../config/map.js';
import { clamp, damp, ease, smoothstep } from '../core/math.js';
import { createPlotLabel, createPlotMarker } from '../models/base.js';
import { BUILDING_MODELS } from '../models/buildings.js';
import { createDome } from '../models/dome.js';

const releaseGeometry = (group) => group.traverse((child) => child.geometry?.dispose());

/** Постройка, которая строится только на площадке этого типа (курятник, лаборатория и т. п.). */
function specialBuildingOf(plot) {
  if (plot.kind === 'dome' || plot.kind === 'module') return null;
  return BUILDING_IDS.find((id) => BUILDINGS[id].plot === plot.kind) ?? null;
}

/** Модели построек на своих площадках и разметка свободных мест. */
export class Buildings {
  constructor({ sim, tweens, particles, sun }) {
    Object.assign(this, { sim, tweens, particles, sun });
    this.group = new THREE.Group();
    /** plotId → { plot, type, level, group, tick?, dome?, drone? } */
    this.views = {};
    this.markers = {};

    for (const plot of MAP.plots) {
      const marker = createPlotMarker(plot.kind);
      marker.group.position.set(plot.x, 0, plot.z);
      const type = specialBuildingOf(plot);
      if (type) {
        // Особая площадка: подпись с названием постройки, видна только когда её можно построить
        marker.label = createPlotLabel(BUILDINGS[type].name);
        marker.group.add(marker.label);
      }
      this.markers[plot.id] = marker;
      this.group.add(marker.group);
    }
    for (const plotId of Object.keys(sim.state.buildings)) this.#create(plotId);
    this.refreshMarkers();
  }

  /** Свободная площадка видна, если на ней уже можно что-то построить. */
  refreshMarkers() {
    for (const plot of MAP.plots) {
      const marker = this.markers[plot.id];
      const free = !this.views[plot.id];
      // Разметка свободных мест — как раньше: купола только когда открыт купол, остальные всегда
      marker.group.visible = free && (plot.kind !== 'dome' || this.sim.isBuildingOpen('dome'));
      // Подпись постоянно висит над особой площадкой, где постройку уже можно поставить
      const type = specialBuildingOf(plot);
      if (marker.label) marker.label.visible = free && Boolean(type) && this.sim.isBuildingOpen(type);
    }
  }

  isMarked(plotId) {
    return this.markers[plotId].group.visible;
  }

  #create(plotId) {
    const { type, level } = this.sim.state.buildings[plotId];
    const plot = plotById[plotId];
    const view = { plot, type, level };
    if (type === 'dome') {
      view.dome = createDome({ turn: doorAngle(plot), sun: this.sun });
      view.group = view.dome.group;
      view.dome.cutaway.uCenter.value.set(plot.x, 0, plot.z);
      this.#updateDome(view);
    } else {
      Object.assign(view, BUILDING_MODELS[type](level));
    }
    view.group.position.set(plot.x, 0, plot.z);
    this.views[plotId] = view;
    this.group.add(view.group);
    return view;
  }

  /** Купол не пересобирается: на новых уровнях в нём появляются дрон и лампы. */
  #updateDome(view) {
    view.dome.growLamps.visible = view.level >= 3;
    if (view.level >= 2 && !view.drone) {
      view.drone = new Drone({ home: view.plot, particles: this.particles });
      this.group.add(view.drone.group);
    }
  }

  build(plotId) {
    const view = this.#create(plotId);
    this.refreshMarkers();
    this.#dust(view, 26);
    this.tweens.add({
      duration: view.dome ? 1.5 : 1.1,
      easing: ease.outElastic,
      update: (k) => view.group.scale.set(clamp(k, 0.02, 1.2), Math.max(0.02, k), clamp(k, 0.02, 1.2)),
      done: () => view.group.scale.setScalar(1),
    });
  }

  upgrade(plotId) {
    let view = this.views[plotId];
    const { level } = this.sim.state.buildings[plotId];
    if (view.dome) {
      view.level = level;
      this.#updateDome(view);
    } else {
      this.group.remove(view.group);
      releaseGeometry(view.group);
      view = this.#create(plotId);
    }
    this.#dust(view, 12);
    this.particles.burst({ x: view.plot.x, y: view.dome ? 4 : 2, z: view.plot.z }, {
      count: 26, colors: ['#ffd257', '#fff0b8', '#7ff0e6'], size: [0.05, 0.11], speed: [1, 3], up: 2.6, life: [0.7, 1.4], gravity: 3, spread: view.dome ? 2.4 : 0.9, bright: true,
    });
    this.tweens.add({
      duration: 0.9,
      easing: ease.outElastic,
      update: (k) => view.group.scale.set(1.12 - 0.12 * k, 0.8 + 0.2 * k, 1.12 - 0.12 * k),
      done: () => view.group.scale.setScalar(1),
    });
  }

  #dust({ plot, dome }, count) {
    const r = dome ? 5 : 1.6;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      this.particles.burst({ x: plot.x + Math.sin(a) * r, y: 0.15, z: plot.z + Math.cos(a) * r }, {
        count: 2, smoke: true, colors: ['#f0bd94', '#e29a6b', '#f7d9ba'], size: [0.16, 0.42], speed: [0.6, 1.9], up: 0.8, life: [0.8, 1.5], gravity: -0.2, drag: 1.8,
      });
    }
  }

  /**
   * @param {{ time, sun, energy, water, powered, farmer:THREE.Vector3, hovered:string|null,
   *   view:{ x, z, az, dist } }} ctx  view — куда и с какого расстояния смотрит камера
   */
  tick(dt, ctx) {
    for (const [plotId, view] of Object.entries(this.views)) {
      view.tick?.({ dt, ...ctx });
      view.drone?.tick(dt);
      if (!view.dome) continue;
      // Мембрана шлюза вспыхивает, когда рядом фермер
      const door = doorAngle(view.plot);
      const x = view.plot.x + Math.sin(door) * MAP.domeRadius;
      const z = view.plot.z + Math.cos(door) * MAP.domeRadius;
      const near = 1 - clamp((Math.hypot(ctx.farmer.x - x, ctx.farmer.z - z) - 0.3) / 1.2);
      // Вблизи купол раскрывается, чтобы было удобно ухаживать за грядками
      const { uOpen } = view.dome.cutaway;
      const focus = Math.hypot(ctx.view.x - view.plot.x, ctx.view.z - view.plot.z);
      uOpen.value = damp(uOpen.value, smoothstep(34, 30.5, ctx.view.dist) * smoothstep(11, 8, focus), 6, dt);
      const { gate, membrane } = view.dome;
      gate.castShadow = uOpen.value < 0.5; // раскрытый купол не затеняет грядки
      const { material } = membrane;
      membrane.scale.y = 1 - uOpen.value * 0.7;
      material.opacity = damp(material.opacity, 0.16 + near * 0.5 + (ctx.hovered === plotId ? 0.2 : 0), 9, dt);
    }
    for (const [plotId, { group, sign }] of Object.entries(this.markers)) {
      if (!group.visible) continue;
      const hovered = ctx.hovered === plotId;
      sign.rotation.y = ctx.view.az + Math.sin(ctx.time * 1.1 + group.position.z) * 0.45; // всегда лицом к игроку
      const size = damp(sign.scale.x, hovered ? 1.3 : 1, 10, dt);
      sign.scale.setScalar(size);
      sign.position.y += (Math.sin(ctx.time * 1.8 + group.position.x) * 0.1 + (plotById[plotId].kind === 'dome' ? 1.7 : 1.15) - sign.position.y) * Math.min(1, dt * 6);
    }
  }
}
