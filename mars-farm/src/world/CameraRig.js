import * as THREE from 'three';
import { clamp, damp } from '../core/math.js';

const LIMITS = { dist: [9, 60], el: [0.16, 1.3], radius: 30 };

/** Рабочий вид: первый купол крупно и чуть выше середины — внизу экрана лежит полоса семян. */
export const HOME_VIEW = { x: 2.8, z: 1.7, az: 0.36, el: 0.47, dist: 28, narrow: { x: 0.6, z: 1.6, dist: 30 } };
/** Открытка: вся ферма и небо. С неё начинается игра, она же — режим любования. */
export const SCENIC_VIEW = { x: 1.5, z: 0, az: 0.42, el: 0.25, dist: 35, narrow: { x: 1.8, dist: 41 } };
/** Взгляд на посадочную площадку во время первого старта. */
export const LAUNCH_VIEW = { x: 14, z: -1, az: 0.3, el: 0.2, dist: 27, narrow: { x: 17.4, z: -3, dist: 30 } };

/**
 * Камера вращается вокруг точки на земле. Меняем цель (goal),
 * а камера плавно к ней подтягивается.
 */
export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.goal = { ...HOME_VIEW };
    this.now = { ...HOME_VIEW };
    this.target = new THREE.Vector3();
    this.cinematic = false;
    this.speed = 7;
    this.shakePower = 0;
    this.time = 0;
    /** Сколько раз игрок сам двигал камеру. */
    this.touches = 0;
  }

  /** Сдвиг взгляда на dx, dy пикселей экрана. */
  pan(dx, dy, screenHeight) {
    const { goal, camera } = this;
    const scale = (2 * goal.dist * Math.tan((camera.fov * Math.PI) / 360)) / screenHeight;
    const right = dx * scale;
    const forward = (dy * scale) / Math.max(0.35, Math.sin(goal.el));
    const sin = Math.sin(goal.az);
    const cos = Math.cos(goal.az);
    goal.x -= cos * right + sin * forward;
    goal.z -= -sin * right + cos * forward;
    const r = Math.hypot(goal.x, goal.z);
    if (r > LIMITS.radius) {
      goal.x *= LIMITS.radius / r;
      goal.z *= LIMITS.radius / r;
    }
    this.speed = 14;
    this.touches++;
  }

  rotate(az, el = 0) {
    this.goal.az += az;
    this.goal.el = clamp(this.goal.el + el, ...LIMITS.el);
    this.speed = 10;
    this.touches++;
  }

  zoom(factor) {
    this.goal.dist = clamp(this.goal.dist * factor, ...LIMITS.dist);
    this.speed = 9;
    this.touches++;
  }

  /** Плавно перелететь к точке; speed — насколько быстро. */
  flyTo(view, speed = 2.4) {
    Object.assign(this.goal, view);
    this.speed = speed;
  }

  jumpTo(view) {
    Object.assign(this.goal, view);
    Object.assign(this.now, view);
  }

  shake(power) {
    this.shakePower = Math.max(this.shakePower, power);
  }

  tick(dt) {
    this.time += dt;
    if (this.cinematic) this.goal.az += dt * 0.035;
    const { now, goal, camera } = this;
    for (const key of ['x', 'z', 'az', 'el', 'dist']) now[key] = damp(now[key], goal[key], this.speed, dt);

    const flat = Math.cos(now.el) * now.dist;
    camera.position.set(
      now.x + Math.sin(now.az) * flat,
      Math.max(1.6, Math.sin(now.el) * now.dist),
      now.z + Math.cos(now.az) * flat,
    );
    // Смотрим чуть выше земли: так в кадр попадают горы и небо
    this.target.set(now.x, 0, now.z);
    const lift = now.dist * 0.1;
    camera.lookAt(now.x, lift, now.z);

    this.shakePower = damp(this.shakePower, 0, 2.2, dt);
    if (this.shakePower > 0.002) {
      camera.rotateZ(Math.sin(this.time * 41) * this.shakePower * 0.006);
      camera.rotateX(Math.sin(this.time * 53) * this.shakePower * 0.006);
    }
    camera.updateMatrixWorld();
  }
}
