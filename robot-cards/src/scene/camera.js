import * as THREE from 'three';
import { ROBOT_DISTANCE } from './environment.js';
import { ease } from './ticker.js';

const DEG = Math.PI / 180;
const FOV = 34;
const HALF_VIEW = Math.tan((FOV / 2) * DEG);

const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;

/**
 * Оператор: держит план, плавно меняет ракурс, приближает действие и трясёт
 * камеру при сильных попаданиях.
 *
 * Ракурс описан точкой взгляда (x, y, z), углами azimuth/elevation, дистанцией
 * и сдвигом кадра (shiftX, shiftY — в долях экрана).
 */
export class CameraRig {
  constructor() {
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 500);
    this.viewport = { width: 1, height: 1 };
    /** Полосы экрана, занятые интерфейсом: робот не должен прятаться под ними. */
    this.safeArea = { top: 0, bottom: 0 };
    this.shot = 'title';
    this.focusGoal = { x: 0, zoom: 1 };
    this.focusNow = { x: 0, zoom: 1 };
    this.trauma = 0;
    this.calm = false;
  }

  resize(width, height, safeArea = this.safeArea) {
    this.viewport = { width, height };
    this.safeArea = safeArea;
    this.camera.aspect = width / height;
    this.view = this.#compose(this.shot);
    this.move = null;
  }

  /** Переезд к другому ракурсу. */
  moveTo(shot, seconds = 1.4) {
    this.shot = shot;
    this.focus(null);
    this.move = { from: { ...this.view }, to: this.#compose(shot), time: 0, seconds };
  }

  /** Небольшой наезд на робота: 'player', 'opponent' или null — общий план. */
  focus(side, strength = 1) {
    const direction = { player: -1, opponent: 1 }[side] ?? 0;
    this.focusGoal = { x: direction * 0.6 * strength, zoom: side ? 1 - 0.07 * strength : 1 };
  }

  shake(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(dt, time) {
    if (this.move) {
      const { move } = this;
      move.time += dt;
      const t = ease.inOut(Math.min(move.time / move.seconds, 1));
      for (const key of Object.keys(move.to)) this.view[key] = lerp(move.from[key], move.to[key], t);
      if (move.time >= move.seconds) this.move = null;
    }

    const follow = 1 - Math.exp(-dt * 4.5);
    this.focusNow.x = lerp(this.focusNow.x, this.focusGoal.x, follow);
    this.focusNow.zoom = lerp(this.focusNow.zoom, this.focusGoal.zoom, follow);
    this.trauma = Math.max(0, this.trauma - dt * 1.5);

    this.#place(time);
  }

  #place(time) {
    const { camera, view } = this;
    const { width, height } = this.viewport;
    const drift = this.calm ? 0 : 1;
    const azimuth = (view.azimuth + Math.sin(time * 0.16) * 1.6 * drift) * DEG;
    const elevation = (view.elevation + Math.sin(time * 0.23) * 0.45 * drift) * DEG;
    const distance = view.distance * this.focusNow.zoom;
    const x = view.x + this.focusNow.x;

    camera.position.set(
      x + Math.sin(azimuth) * Math.cos(elevation) * distance,
      view.y + Math.sin(elevation) * distance,
      view.z + Math.cos(azimuth) * Math.cos(elevation) * distance,
    );
    camera.lookAt(x, view.y, view.z);

    const shake = this.calm ? 0 : this.trauma ** 2;
    if (shake > 0) {
      camera.rotateX(Math.sin(time * 71) * 0.014 * shake);
      camera.rotateY(Math.sin(time * 83 + 1) * 0.014 * shake);
      camera.rotateZ(Math.sin(time * 59 + 2) * 0.02 * shake);
    }
    camera.setViewOffset(width, height, -view.shiftX * width, view.shiftY * height, width, height);
  }

  /** Ракурс под текущий размер экрана. */
  #compose(shot) {
    const { width, height } = this.viewport;
    const aspect = width / height;
    // 0 — широкий экран, 1 — вертикальный телефон.
    const tall = clamp((1.25 - aspect) / 0.7, 0, 1);

    if (shot === 'title') {
      return {
        x: -ROBOT_DISTANCE + 0.2,
        y: 1.75,
        z: 0,
        azimuth: lerp(24, 30, tall),
        elevation: 3,
        distance: lerp(9.4, 13.5, tall),
        shiftX: lerp(0.2, 0, tall),
        shiftY: lerp(0, 0.17, tall),
      };
    }

    // Итог боя: победитель стоит со своей стороны, рядом остаётся место для текста.
    if (shot === 'victory' || shot === 'defeat') {
      const side = shot === 'victory' ? -1 : 1;
      return {
        x: side * ROBOT_DISTANCE,
        y: 2,
        z: 0,
        azimuth: -side * 16,
        elevation: 3,
        distance: lerp(10.2, 15.5, tall),
        shiftX: lerp(side * 0.27, 0, tall),
        shiftY: lerp(0, 0.21, tall),
      };
    }

    // Бой: на широком экране роботы стоят друг напротив друга, на узком камера
    // заходит за плечо игрока, и пара помещается по диагонали.
    const azimuth = lerp(-11, -48, tall);
    const elevation = lerp(4.2, 13, tall);
    const top = this.safeArea.top / height;
    const bottom = this.safeArea.bottom / height;
    const free = clamp(1 - top - bottom, 0.3, 1);
    const pairWidth = 2 * ROBOT_DISTANCE * Math.cos(azimuth * DEG) + 3.9;
    const pairHeight = lerp(4.1, 5.4, tall);
    const distance = Math.max(
      pairHeight / (2 * HALF_VIEW * free),
      pairWidth / (2 * HALF_VIEW * aspect),
    );
    return {
      x: 0,
      y: 1.6,
      z: 0,
      azimuth,
      elevation,
      distance: distance + 1.2,
      shiftX: 0,
      shiftY: (bottom - top) / 2,
    };
  }
}
