import { MAP } from '../config/map.js';
import { ease } from '../core/math.js';
import { createRocket } from '../models/vehicles.js';

const TAKEOFF = 5.2;
const AWAY = 5;
const LANDING = 5.4;
const TOP = 95;
const GROUND = 0.33;

/** Грузовая ракета: увозит заказы и сама возвращается на площадку. */
export class Rocket {
  /** @param {{ particles, onShake:(power:number)=>void, onSound:(name:string)=>void }} deps */
  constructor(deps) {
    Object.assign(this, deps);
    this.model = createRocket();
    this.group = this.model.group;
    this.group.position.set(MAP.launchPad.x, GROUND, MAP.launchPad.z);
    this.group.rotation.y = 0.5;
    this.state = 'landed';
    this.time = 0;
    /** Сила двигателя: World подсвечивает по ней площадку. */
    this.thrust = 0;
  }

  /** Если ракета ещё в пути, заказ всё равно считается отправленным — улетит следующим рейсом. */
  launch() {
    if (this.state !== 'landed') return;
    this.state = 'takeoff';
    this.time = 0;
    this.onSound('rocket');
  }

  /** Клубы из-под сопла расходятся по площадке кольцом. */
  #smoke(power) {
    const { x, z } = this.group.position;
    this.particles.burst({ x, y: 0.6, z }, {
      count: Math.ceil(3 * power), smoke: true, colors: ['#fff4e6', '#f7e2cf', '#eecbae'],
      size: [0.5, 1.2], speed: [3.5, 8.5], up: 0.9, life: [1.3, 2.4], gravity: -0.5, drag: 1.9, spread: 0.35,
    });
  }

  tick(dt) {
    this.time += dt;
    const { group, model } = this;
    const { flame } = model;
    let thrust = 0;

    if (this.state === 'takeoff') {
      const warmup = Math.min(1, this.time / 0.9);
      const t = Math.max(0, (this.time - 0.9) / (TAKEOFF - 0.9));
      group.position.y = GROUND + ease.inCubic(t) * TOP;
      thrust = warmup * (1 + t * 0.9);
      if (group.position.y < 9) {
        this.onShake(warmup * (1 - group.position.y / 12));
        if (Math.random() < dt * 30) this.#smoke(warmup);
      }
      if (this.time >= TAKEOFF) this.#enter('away');
    } else if (this.state === 'away') {
      group.visible = false;
      if (this.time >= AWAY) {
        group.visible = true;
        this.#enter('landing');
      }
    } else if (this.state === 'landing') {
      const t = Math.min(1, this.time / LANDING);
      group.position.y = GROUND + (1 - ease.outCubic(t)) * TOP;
      thrust = t < 0.97 ? 0.75 + (1 - t) * 0.6 : 0;
      if (group.position.y < 5 && t < 0.95 && Math.random() < dt * 22) this.#smoke(0.7);
      if (t >= 1) {
        this.#enter('landed');
        this.#smoke(1.4);
      }
    }
    this.thrust = thrust;
    group.rotation.z = Math.sin(this.time * 2.2) * 0.012 * Math.min(1, group.position.y / 8);

    flame.visible = thrust > 0.01;
    if (flame.visible) {
      const flicker = 0.88 + Math.random() * 0.24;
      flame.scale.set(thrust * flicker, thrust * (0.85 + Math.random() * 0.35), thrust * flicker);
    }
  }

  #enter(state) {
    this.state = state;
    this.time = 0;
  }
}
