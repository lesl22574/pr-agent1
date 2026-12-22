import { damp, dampAngle, ease } from '../core/math.js';
import { createAstronaut } from '../models/astronaut.js';

const SPEED = 5.8;
/** С какого расстояния фермер дотягивается до грядки. */
const REACH = 1.62;
const WORK_TIME = 0.44;
const WORK_HIT = 0.17;

/**
 * Фермер. Выполняет задания по очереди: идёт к грядке, работает, переходит к следующей.
 * Задание: { kind: 'bed', bedId, x, z, seed } или { kind: 'walk', x, z }.
 */
export class Farmer {
  /**
   * @param {{ nav, groundAt:(x:number,z:number)=>number, isIndoors:(x:number,z:number)=>boolean,
   *   particles, onWork:(task)=>('plant'|'water'|'harvest'|null) }} deps
   */
  constructor(deps) {
    Object.assign(this, deps);
    this.parts = createAstronaut();
    this.group = this.parts.group;
    this.queue = [];
    this.path = [];
    this.task = null;
    this.state = 'idle';
    this.phase = 0;
    this.pace = 0;
    this.time = 0;
    this.idleTime = 0;
    this.waveLeft = 2.6;
    this.turn = 0.5;
    this.group.position.set(1.7, 0, 9.6);
  }

  get position() {
    return this.group.position;
  }

  /** Добавляет задание; одну и ту же грядку дважды в очередь не ставим. */
  add(task) {
    if (task.kind === 'walk') {
      this.queue = this.queue.filter((item) => item.kind !== 'walk');
      if (this.task?.kind === 'walk') this.#finish();
    } else if (this.isQueued(task.bedId)) {
      return false;
    }
    this.queue.push(task);
    return true;
  }

  isQueued(bedId) {
    return (this.state !== 'work' && this.task?.bedId === bedId) || this.queue.some((item) => item.bedId === bedId);
  }

  wave() {
    this.waveLeft = 1.8;
  }

  #next() {
    this.task = this.queue.shift() ?? null;
    if (!this.task) {
      this.state = 'idle';
      return;
    }
    const reach = this.task.kind === 'bed' ? REACH : 0.45;
    const here = Math.hypot(this.task.x - this.position.x, this.task.z - this.position.z);
    if (here <= reach && this.task.kind === 'bed') {
      this.#arrive();
      return;
    }
    const path = this.nav.findPath(this.position, this.task, reach);
    if (!path) {
      this.#finish();
      return;
    }
    this.path = path;
    this.state = 'walk';
  }

  #arrive() {
    if (this.task.kind !== 'bed') {
      this.#finish();
      return;
    }
    this.state = 'work';
    this.workTime = 0;
    this.pose = null;
  }

  #finish() {
    this.task = null;
    this.path = [];
    this.state = 'idle';
  }

  tick(dt) {
    this.time += dt;
    if (!this.task && this.queue.length) this.#next();

    let speed = 0;
    if (this.state === 'walk') speed = this.#walk(dt);
    else if (this.state === 'work') this.#work(dt);
    else this.idleTime += dt;
    if (this.state !== 'idle') this.idleTime = 0;

    this.pace = damp(this.pace, speed / SPEED, 12, dt);
    const ground = this.groundAt(this.position.x, this.position.z);
    this.position.y = damp(this.position.y, ground, 14, dt);
    this.group.rotation.y = this.turn;
    this.#animate(dt);
  }

  #walk(dt) {
    let left = SPEED * dt;
    while (left > 0 && this.path.length) {
      const [point] = this.path;
      const dx = point.x - this.position.x;
      const dz = point.z - this.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance > 0.01) this.turn = dampAngle(this.turn, Math.atan2(dx, dz), 13, dt);
      if (distance <= left) {
        this.position.x = point.x;
        this.position.z = point.z;
        this.path.shift();
        left -= distance;
      } else {
        this.position.x += (dx / distance) * left;
        this.position.z += (dz / distance) * left;
        left = 0;
      }
    }
    if (!this.path.length) this.#arrive();
    return SPEED;
  }

  #work(dt) {
    const before = this.workTime;
    this.workTime += dt;
    this.turn = dampAngle(this.turn, Math.atan2(this.task.x - this.position.x, this.task.z - this.position.z), 16, dt);
    if (before < WORK_HIT && this.workTime >= WORK_HIT) this.pose = this.onWork(this.task);
    if (this.workTime >= WORK_TIME) this.#finish();
  }

  #animate(dt) {
    const { body, head, armL, armR, legL, legR } = this.parts;
    const { pace } = this;
    const before = Math.sin(this.phase);
    this.phase += dt * 11.5 * pace;
    const swing = Math.sin(this.phase);

    // Каждый шаг поднимает облачко пыли — но только снаружи
    if (pace > 0.5 && Math.sign(before) !== Math.sign(swing) && !this.isIndoors(this.position.x, this.position.z)) {
      this.particles.burst(this.position, {
        count: 3, colors: ['#d98a5c', '#e7a878'], size: [0.05, 0.11], speed: [0.2, 0.6], up: 0.55, life: [0.4, 0.7], gravity: 0.6, spread: 0.1,
      });
    }

    const working = this.state === 'work' ? Math.sin(Math.min(1, this.workTime / WORK_TIME) * Math.PI) : 0;
    const breath = Math.sin(this.time * 1.8) * 0.012;
    legL.rotation.x = swing * 0.85 * pace;
    legR.rotation.x = -swing * 0.85 * pace;
    body.position.y = Math.abs(Math.cos(this.phase)) * 0.11 * pace + breath - working * 0.1;
    legL.position.y = legR.position.y = 0.42 + Math.abs(Math.cos(this.phase)) * 0.07 * pace;
    body.rotation.x = damp(body.rotation.x, 0.13 * pace + working * (this.pose === 'harvest' ? 0.12 : 0.42), 14, dt);
    body.rotation.z = swing * 0.05 * pace;

    let left = -swing * 0.8 * pace;
    let right = swing * 0.8 * pace;
    let side = 0.1 + pace * 0.06;
    let raise = 0;
    if (working > 0) {
      const reach = this.pose === 'harvest' ? -2.5 : -1.35;
      left = reach * ease.outCubic(working);
      right = left;
      side = 0.02;
    } else if (this.waveLeft > 0) {
      this.waveLeft -= dt;
      const k = Math.min(1, this.waveLeft * 4, (1.8 - Math.min(1.8, this.waveLeft)) * 5 + 0.2);
      raise = k * (2.45 + Math.sin(this.time * 11) * 0.3);
    } else if (this.idleTime > 14) {
      this.idleTime = 0;
      this.wave();
    }
    armL.rotation.x = damp(armL.rotation.x, left, 20, dt);
    armR.rotation.x = damp(armR.rotation.x, right, 20, dt);
    armL.rotation.z = side;
    armR.rotation.z = -side - raise;

    // В покое фермер осматривает хозяйство
    const gaze = pace < 0.1 && !working ? Math.sin(this.time * 0.5) * 0.55 * Math.sin(this.time * 0.23) : 0;
    head.rotation.y = damp(head.rotation.y, gaze, 5, dt);
    head.rotation.x = damp(head.rotation.x, working * 0.25, 10, dt);
  }
}
