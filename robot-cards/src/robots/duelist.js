import * as THREE from 'three';
import { PAD_HEIGHT, ROBOT_DISTANCE } from '../scene/environment.js';
import { ease } from '../scene/ticker.js';
import { Auras } from './auras.js';
import { Robot } from './robot.js';

const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Участник поединка: робот, его место на арене, видимая защита и реакции
 * на попадания. Эффекты карт обращаются к роботам через этот класс.
 */
export class Duelist {
  constructor(side, spec, fx) {
    this.side = side;
    this.fx = fx;
    const direction = side === 'player' ? 1 : -1;
    /** Направление на соперника. */
    this.forward = new THREE.Vector3(direction, 0, 0);

    this.robot = new Robot(spec, { mirrored: side === 'opponent' });
    const { root } = this.robot;
    root.position.set(-direction * ROBOT_DISTANCE, PAD_HEIGHT, 0);
    root.rotation.y = direction * (90 - this.robot.aimAngle) * DEG;
    fx.stage.scene.add(root);

    this.auras = new Auras(this.robot, fx, this.forward);
    this.stopUpdates = fx.stage.onUpdate((dt, time) => {
      this.robot.update(dt, time);
      this.auras.update(dt, time);
    });
  }

  get glow() {
    return this.robot.spec.colors.glow;
  }

  /** Точка на полу под роботом. */
  get floor() {
    return this.robot.root.position.clone();
  }

  /** Середина корпуса — отсюда расходятся защитные эффекты. */
  get middle() {
    return this.floor.addScaledVector(UP, this.robot.height * 0.48);
  }

  /** Спокойная стойка между действиями. */
  rest() {
    if (!this.asleep) this.robot.pose('stand', { speed: 7, damping: 0.75 });
  }

  /**
   * Куда прилетит попадание: в щит, в корпус или мимо.
   * spread — случайный разброс, чтобы ракеты не ложились в одну точку.
   */
  targetPoint({ missed = false, blocked = false, spread = 0 } = {}) {
    const point = new THREE.Vector3();
    if (missed) {
      // Мимо: снаряд проходит над пригнувшимся роботом и летит дальше.
      const overhead = this.robot.height + 0.5;
      const climb = (overhead - 2.2) / 5.2;
      point.copy(this.floor).addScaledVector(this.forward, -6);
      point.y += overhead + 6 * climb;
    } else if (blocked) {
      this.auras.surface(point);
    } else {
      this.robot.point('chest', point).addScaledVector(this.forward, 0.38 * this.robot.spec.scale);
    }
    if (spread) point.add(new THREE.Vector3(0, Math.random() - 0.4, Math.random() - 0.5).multiplyScalar(spread));
    return point;
  }

  /** Попадание: щит идёт рябью, корпус откидывается тем сильнее, чем больше урон. */
  takeHit({ blocked, dealt }, point) {
    const { robot, auras, fx } = this;
    if (blocked > 0) {
      auras.ripple(point);
      fx.burst('spark', { at: point, count: 12, colors: ['#59d8ff', '#ffffff'], glow: 2.2, direction: this.forward, spread: 0.7, speed: [3, 7], size: [0.03, 0.06], life: [0.2, 0.45], gravity: 5 });
    }
    if (dealt > 0) {
      const force = Math.min(1.6, 0.45 + dealt * 0.07);
      robot.flash('#ffe9c9', 0.14 + force * 0.16);
      robot.kick({ push: -2.4 * force, torsoPitch: -230 * force, headPitch: -190 * force, weaponPitch: 120 * force, handPitch: 150 * force, lift: -0.9 * force });
      fx.burst('chunk', { at: point, count: Math.round(3 + dealt * 0.5), colors: [robot.spec.colors.main, robot.spec.colors.light, robot.spec.colors.metal], direction: this.forward, spread: 0.8, speed: [2, 5], size: [0.03, 0.08], life: [0.8, 1.3], gravity: 12, drag: 0.3, spin: 12 });
    } else {
      robot.kick({ push: -0.8, torsoPitch: -40 });
    }
  }

  /** Уклонение: робот быстро пригибается, снаряд проходит над головой. */
  async dodge() {
    const { robot, fx } = this;
    robot.pose('duck', { speed: 20, damping: 0.85 });
    fx.burst('puff', { at: this.floor.addScaledVector(UP, 0.3), count: 7, colors: ['#d9cfe8', '#efe6f5'], speed: [1, 2.4], size: [0.2, 0.36], life: [0.4, 0.8], drag: 3 });
    await fx.wait(0.5);
    this.rest();
  }

  heal() {
    this.robot.flash('#7dffb8', 0.25);
    this.robot.kick({ lift: 0.7, torsoPitch: -60 });
  }

  /** Нагрев сработал: огонь пробегает по корпусу. */
  burn() {
    const at = this.robot.point('chest');
    this.robot.flash('#ff8a3c', 0.32);
    this.robot.kick({ torsoPitch: 90, torsoRoll: 60, headPitch: 120 });
    this.fx.light(at, '#ff8a3c', 14, 0.4);
    this.fx.burst('ember', { at, count: 18, colors: ['#ffc93c', '#ff7a3c', '#fff3c4'], glow: 2, direction: UP, spread: 0.55, speed: [1.2, 3.6], size: [0.07, 0.18], life: [0.35, 0.8], around: 0.5 });
  }

  /** Робот устал и ушёл на подзарядку. */
  async powerDown() {
    const { robot, fx } = this;
    this.asleep = true;
    this.auras.sync({ shield: 0, status: {} });
    for (let i = 0; i < 3; i++) {
      const at = robot.point(i % 2 ? 'chest' : 'head');
      fx.burst('spark', { at, count: 10, colors: ['#ffffff', this.glow], glow: 2.4, speed: [2, 5], size: [0.03, 0.05], life: [0.2, 0.4], gravity: 7 });
      fx.light(at, this.glow, 9, 0.2);
      robot.kick({ torsoRoll: i % 2 ? 120 : -120, headYaw: 160 });
      await fx.wait(0.17);
    }
    robot.pose('sleep', { speed: 4.2, damping: 0.72 });
    fx.dust(this.floor, { size: 0.9 });
    for (let i = 0; i < 5; i++) {
      await fx.wait(0.14);
      fx.burst('puff', { at: robot.point('chest'), count: 3, colors: ['#efe6f5', '#b7a9cf'], direction: UP, spread: 0.4, speed: [0.6, 1.4], size: [0.16, 0.3], life: [0.8, 1.4], gravity: -0.5 });
    }
  }

  /** Радость победителя: поднятая рука, небольшой прыжок и конфетти. */
  async celebrate({ confetti = false } = {}) {
    const { robot, fx } = this;
    this.auras.sync({ shield: 0, status: {} });
    if (confetti) this.#confetti();
    robot.pose('victory', { speed: 8, damping: 0.55 });
    await fx.tween(0.5, (t) => {
      robot.hop = Math.sin(Math.PI * t) * 0.42;
    });
    robot.hop = 0;
    robot.kick({ lift: -1.6 });
    fx.dust(this.floor, { size: 0.8 });
  }

  /** Разноцветные гранёные кусочки кружатся над победителем. */
  async #confetti() {
    const { fx } = this;
    const at = this.floor.addScaledVector(UP, this.robot.height + 2.6);
    for (let i = 0; i < 16; i++) {
      fx.burst('chunk', { at, count: 9, colors: ['#ff5c45', '#ffc93c', '#1ec8b6', '#fff3dc', '#b48cff'], around: 3.4, direction: UP, spread: 1, speed: [0.4, 1.6], size: [0.045, 0.1], life: [2.4, 3.6], gravity: 2.6, drag: 1.5, spin: 9 });
      await fx.wait(0.16);
    }
  }

  /** Появление на арене: робот приземляется на площадку. */
  async arrive({ delay = 0 } = {}) {
    const { robot, fx } = this;
    robot.root.visible = false;
    await fx.wait(delay);
    robot.root.visible = true;
    robot.pose('launch', { speed: 20, damping: 1 });
    fx.sound('drop');
    await fx.tween(0.42, (t) => {
      robot.hop = (1 - t) * 9;
    }, ease.in);
    robot.hop = 0;
    robot.kick({ lift: -3.2, torsoPitch: 160 });
    fx.shake(0.45);
    fx.sound('land');
    fx.dust(this.floor, { size: 1.25 });
    fx.ring(this.floor.addScaledVector(UP, 0.04), { color: this.glow, from: 0.6, to: 3, seconds: 0.55 });
    await fx.wait(0.32);
    this.rest();
  }

  dispose() {
    this.stopUpdates();
    this.auras.dispose();
    this.robot.dispose();
  }
}
