import * as THREE from 'three';
import { Farmer } from '../actors/Farmer.js';
import { Rocket } from '../actors/Rocket.js';
import { Rover } from '../actors/Rover.js';
import { MAP } from '../config/map.js';
import { THAW_STAGE } from '../config/stages.js';
import { damp, ease } from '../core/math.js';
import { Tweens } from '../core/tween.js';
import { fruitGeometry } from '../models/crops.js';
import { GLOW_COUNT, material, uniforms } from '../models/materials.js';
import { Base } from './Base.js';
import { BED_FX, Beds, SOIL_Y } from './Beds.js';
import { Buildings } from './Buildings.js';
import { Decor } from './Decor.js';
import { CameraRig } from './CameraRig.js';
import { Lake } from './Lake.js';
import { Nature } from './Nature.js';
import { NavGrid } from './NavGrid.js';
import { Particles } from './Particles.js';
import { Picker } from './Picker.js';
import { Sky } from './Sky.js';
import { Terrain } from './Terrain.js';

const projected = new THREE.Vector3();

/** Вся трёхмерная сцена. Слушает события логики и показывает их, сама правил игры не знает. */
export class World {
  constructor({ stage, sim, bus }) {
    Object.assign(this, { stage, sim, bus });
    const { scene, camera } = stage;
    this.time = 0;
    /** Плавные значения: погода и озеленение меняются постепенно. */
    this.dust = 0;
    this.rain = 0;
    this.life = sim.lifeRatio;
    this.thaw = sim.state.stage >= THAW_STAGE ? 1 : 0;
    /** Что под курсором: результат Picker.pick(). */
    this.hovered = null;

    this.tweens = new Tweens();
    this.sky = new Sky(scene);
    this.sky.setShadowSize(stage.quality.shadowSize);
    stage.onQuality = (quality) => this.sky.setShadowSize(quality.shadowSize);
    this.terrain = new Terrain();
    this.base = new Base(this.terrain);
    this.nature = new Nature(this.terrain);
    this.particles = new Particles(scene);
    this.sun = { direction: this.sky.lightDir, color: this.sky.key.color, power: { value: 1 } };
    this.lake = new Lake(this.sun);
    this.buildings = new Buildings({ sim, tweens: this.tweens, particles: this.particles, sun: this.sun });
    this.beds = new Beds(sim);
    this.decor = new Decor({ sim });
    this.rig = new CameraRig(camera);
    this.nav = new NavGrid();
    this.nav.rebuild(sim.state.buildings);

    this.farmer = new Farmer({
      nav: this.nav,
      particles: this.particles,
      groundAt: (x, z) => this.groundAt(x, z),
      isIndoors: (x, z) => this.isIndoors(x, z),
      onWork: (task) => this.#work(task),
    });
    this.rover = new Rover({ terrain: this.terrain, particles: this.particles });
    this.rocket = new Rocket({
      particles: this.particles,
      onShake: (power) => this.rig.shake(power),
      onSound: (name) => bus.emit('sound', { name }),
    });
    this.picker = new Picker({ camera, beds: this.beds, buildings: this.buildings, rover: this.rover, rocket: this.rocket });

    scene.add(
      this.terrain.mesh, this.lake.mesh, this.base.group, this.nature.group,
      this.buildings.group, this.beds.group, this.decor.group, this.farmer.group, this.rover.group, this.rocket.group,
    );
    this.#listen();
  }

  #listen() {
    const { bus, particles, buildings } = this;
    const at = (bedId, y = SOIL_Y + 0.1) => ({ x: this.beds.byId[bedId].x, y, z: this.beds.byId[bedId].z });

    bus.on('plant', ({ bedId }) =>
      particles.burst(at(bedId), { count: 12, colors: BED_FX.soil, size: [0.03, 0.07], up: 1.7, spread: 0.4, gravity: 5, floor: SOIL_Y }));
    bus.on('water', ({ bedId, by }) => {
      if (by === 'drone') buildings.views[bedId.split(':')[0]]?.drone?.water(this.beds.byId[bedId]);
      else particles.burst(at(bedId, 1.25), { count: 22, colors: BED_FX.water, size: [0.025, 0.06], speed: [0.2, 0.9], up: 0.5, spread: 0.35, gravity: 6, floor: SOIL_Y });
    });
    bus.on('harvest', ({ bedId, cropId, amount }) => {
      particles.burst(at(bedId, SOIL_Y + 0.4), { count: 16, colors: BED_FX.leaf, size: [0.04, 0.09], up: 2, spread: 0.4, gravity: 3, squash: 0.25 });
      particles.burst(at(bedId, SOIL_Y + 0.5), { count: 8, colors: BED_FX.gold, size: [0.025, 0.05], up: 2.4, spread: 0.4, gravity: 2, bright: true });
      this.#tossFruit(bedId, cropId, amount);
    });
    bus.on('ripe', ({ bedId }) =>
      particles.burst(at(bedId, SOIL_Y + 0.8), { count: 7, colors: BED_FX.gold, size: [0.025, 0.05], up: 1, spread: 0.35, gravity: 0.6, bright: true }));

    bus.on('build', ({ plotId }) => {
      buildings.build(plotId);
      this.nav.rebuild(this.sim.state.buildings);
    });
    bus.on('upgrade', ({ plotId }) => buildings.upgrade(plotId));
    bus.on('decor', ({ decorId }) => this.decor.add(decorId));
    bus.on('order:done', () => this.rocket.launch());
    bus.on('stage', () => {
      buildings.refreshMarkers();
      this.farmer.wave();
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        particles.burst({ x: Math.sin(a) * 8, y: 0.4, z: Math.cos(a) * 8 }, {
          count: 5, colors: [...BED_FX.leaf, '#ffd257'], size: [0.05, 0.12], speed: [0.6, 2.4], up: 3, life: [1.2, 2.2], gravity: 1.4, bright: i % 2 === 0,
        });
      }
    });
  }

  /** Фермер дошёл до грядки: выполняем подходящее действие. */
  #work({ bedId, seed }) {
    const result = this.sim.tend(bedId, seed);
    if (!result.ok && result.reason !== 'wait') this.bus.emit('refuse', { reason: result.reason, cropId: seed });
    return result.action;
  }

  /** Урожай выпрыгивает из грядки и улетает в ранец фермера. */
  #tossFruit(bedId, cropId, amount) {
    const bed = this.beds.byId[bedId];
    for (let i = 0; i < Math.min(amount, 5); i++) {
      const fruit = new THREE.Mesh(fruitGeometry(cropId), material.solid);
      fruit.castShadow = true;
      const dx = (Math.random() - 0.5) * 0.9;
      const dz = (Math.random() - 0.5) * 0.9;
      const spin = (Math.random() - 0.5) * 7;
      fruit.visible = false;
      this.stage.scene.add(fruit);
      this.tweens.add({
        delay: i * 0.05,
        duration: 0.75,
        easing: ease.linear,
        update: (k) => {
          fruit.visible = true;
          const back = ease.inCubic(k);
          const to = this.farmer.position;
          fruit.position.set(
            (bed.x + dx * Math.min(1, k * 3)) * (1 - back) + to.x * back,
            SOIL_Y + 0.3 + Math.sin(Math.min(1, k * 1.15) * Math.PI) * 1.35 + back * 0.5,
            (bed.z + dz * Math.min(1, k * 3)) * (1 - back) + to.z * back,
          );
          fruit.rotation.set(k * spin * 0.4, k * spin, 0);
          fruit.scale.setScalar(0.72 * Math.min(1, k * 7) * (1 - back * 0.75));
        },
        done: () => this.stage.scene.remove(fruit),
      });
    }
  }

  // ── Справки для актёров и интерфейса ─────────────────────────────────

  isIndoors(x, z) {
    return Object.values(this.buildings.views).some(({ dome, plot }) => dome && Math.hypot(x - plot.x, z - plot.z) < MAP.domeRadius - 0.1);
  }

  /** Высота, на которой стоит фермер: пол купола, площадка ракеты или земля. */
  groundAt(x, z) {
    if (this.isIndoors(x, z)) return 0.15;
    const { launchPad } = MAP;
    if (Math.hypot(x - launchPad.x, z - launchPad.z) < launchPad.radius) return 0.33;
    return this.terrain.heightAt(x, z) + 0.05;
  }

  /** Поручить фермеру грядку: он подойдёт и сделает то, что ей сейчас нужно. */
  tendBed(bedId, seed) {
    const { x, z } = this.beds.byId[bedId];
    return this.farmer.add({ kind: 'bed', bedId, x, z, seed });
  }

  walkTo(x, z) {
    this.farmer.add({ kind: 'walk', x, z });
  }

  /** Точка мира → пиксели экрана. visible = false, если она за камерой. */
  toScreen(x, y, z) {
    const { camera, canvas } = this.stage;
    projected.set(x, y, z).project(camera);
    return {
      x: (projected.x * 0.5 + 0.5) * canvas.clientWidth,
      y: (-projected.y * 0.5 + 0.5) * canvas.clientHeight,
      visible: projected.z < 1,
    };
  }

  // ── Кадр ─────────────────────────────────────────────────────────────

  /**
   * @param {number} dt      игровое время: его можно ускорить
   * @param {number} realDt  настоящее время: по нему движется камера
   */
  tick(dt, realDt = dt) {
    const { sim, sky, stage } = this;
    const { state } = sim;
    this.time += dt;
    this.life = damp(this.life, sim.lifeRatio, 0.55, dt);
    this.dust = damp(this.dust, state.weather.type === 'dust' ? 1 : 0, 0.45, dt);
    this.rain = damp(this.rain, state.weather.type === 'rain' ? 1 : 0, 0.45, dt);

    this.thaw = damp(this.thaw, state.stage >= THAW_STAGE ? 1 : 0, 0.45, dt);

    this.tweens.tick(dt);
    this.rig.tick(realDt);
    const { camera } = stage;
    sky.update({ time: sim.dayTime, life: this.life, dust: this.dust, rain: this.rain, focus: this.rig.target, cameraPosition: camera.position });

    uniforms.uTime.value = this.time;
    uniforms.uWind.value = 1 + this.dust * 1.8 + this.rain * 0.4;
    uniforms.uLife.value = this.life;
    uniforms.uSkyTop.value.copy(sky.now.top);
    uniforms.uSkyLow.value.copy(sky.now.low);
    this.sun.power.value = Math.min(1, sky.now.sunPower / 3);
    this.#updateGlows(dt);

    this.nature.tick(dt, { life: this.life, thaw: this.thaw, night: sky.night });
    this.lake.tick(this.thaw);
    this.farmer.tick(dt);
    this.rover.tick(dt);
    this.rocket.tick(dt);

    const hovered = this.hovered?.id ?? null;
    this.buildings.tick(dt, {
      time: this.time,
      sun: sky.sunDir,
      energy: state.energy / sim.energyCap,
      water: state.water / sim.waterCap,
      powered: state.powered,
      farmer: this.farmer.position,
      hovered,
      view: this.rig.now,
    });
    this.decor.tick(dt);
    this.beds.tick(dt, { time: this.time, zoom: this.rig.now.dist, hovered, isQueued: (id) => this.farmer.isQueued(id) });
    this.particles.tick(dt, {
      focus: this.rig.target, sky, dust: this.dust, rain: this.rain, life: this.life,
      viewportHeight: stage.canvas.height, fov: camera.fov,
    });
  }

  /** Расставляет огни: фонари, дверь дома, купола, фары ровера и пламя ракеты. */
  #updateGlows(dt) {
    const glows = uniforms.uGlows.value;
    this.power = damp(this.power ?? 1, this.sim.state.powered ? 1 : 0.3, 3, dt);
    let i = 0;
    const add = (x, y, z, strength) => {
      if (i < GLOW_COUNT) glows[i++].set(x, y, z, strength);
    };
    for (const [x, z] of MAP.lamps) add(x, 1.95, z, 1.5 * this.power);
    const { habitat } = MAP;
    add(habitat.x + Math.sin(habitat.turn) * 3.7, 1.7, habitat.z + Math.cos(habitat.turn) * 3.7, 1.5 * this.power);
    for (const { dome, plot } of Object.values(this.buildings.views)) {
      if (dome) add(plot.x, 3, plot.z, 3.4 * this.power);
    }
    const { position, rotation } = this.rover.group;
    add(position.x + Math.sin(rotation.y) * 2, position.y + 0.7, position.z + Math.cos(rotation.y) * 2, 1.2);
    while (i < GLOW_COUNT) glows[i++].set(0, -99, 0, 0);

    const { group, thrust } = this.rocket;
    uniforms.uBlast.value.set(group.position.x, group.position.y + 0.9, group.position.z, group.visible ? thrust * 1.5 : 0);
  }
}
