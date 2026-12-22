import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GRAPHICS } from '../config.js';
import { CameraRig } from './camera.js';
import { QUALITY, QualityWatch } from './quality.js';
import { Ticker } from './ticker.js';

/** Самый длинный шаг времени: после паузы анимации не перескакивают вперёд. */
const MAX_STEP = 1 / 20;

/** Отрисовка: камера, свечение, игровые часы и цикл кадров. */
export class Stage {
  #updaters = new Set();
  #qualityListeners = new Set();
  #watch = null;

  /** quality — закрепить ступень графики; без неё она подбирается по скорости кадров. */
  constructor(canvas, { quality } = {}) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.rig = new CameraRig();
    this.ticker = new Ticker();
    this.time = 0;
    this.timeScale = 1;

    this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    if (quality === undefined) this.#watch = new QualityWatch();
    this.quality = Math.min(QUALITY.length - 1, Math.max(0, Math.trunc(quality) || 0));
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
  }

  get camera() {
    return this.rig.camera;
  }

  /** Регистрирует функцию, которая вызывается каждый кадр: fn(dt, time). */
  onUpdate(fn) {
    this.#updaters.add(fn);
    return () => this.#updaters.delete(fn);
  }

  /** Сообщает ступень графики сейчас и при каждой смене: fn({ shadows, … }). */
  onQuality(fn) {
    this.#qualityListeners.add(fn);
    fn(QUALITY[this.quality]);
  }

  setSafeArea(safeArea) {
    this.rig.resize(this.rig.viewport.width, this.rig.viewport.height, safeArea);
  }

  resize() {
    const { clientWidth, clientHeight } = this.canvas.parentElement;
    const width = Math.max(1, clientWidth);
    const height = Math.max(1, clientHeight);
    const level = QUALITY[this.quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, level.pixelRatio));
    this.renderer.setSize(width, height, false);
    this.rig.resize(width, height);
    this.#buildComposer(width, height, level);
  }

  #buildComposer(width, height, level) {
    this.composer?.dispose();
    this.bloom?.dispose();

    const ratio = this.renderer.getPixelRatio();
    const target = new THREE.WebGLRenderTarget(width * ratio, height * ratio, {
      type: THREE.HalfFloatType,
      samples: level.samples,
    });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = null;
    if (level.bloom) {
      const { strength, radius, threshold } = GRAPHICS.bloom;
      this.bloom = new UnrealBloomPass(new THREE.Vector2(width, height), strength, radius, threshold);
      this.composer.addPass(this.bloom);
    }
    this.composer.addPass(new OutputPass());
  }

  /** Замедление на миг удара. */
  async hitStop(seconds = 0.08, scale = 0.08) {
    this.timeScale = scale;
    await this.ticker.wait(seconds * scale);
    this.timeScale = 1;
  }

  /** Один шаг мира без отрисовки. */
  tick(seconds) {
    const dt = Math.min(seconds, MAX_STEP) * this.timeScale;
    this.time += dt;
    this.ticker.update(dt);
    for (const update of this.#updaters) update(dt, this.time);
    this.rig.update(dt, this.time);
  }

  render() {
    this.composer.render();
  }

  start() {
    let previous = performance.now();
    this.renderer.setAnimationLoop((now) => {
      const elapsed = now - previous;
      previous = now;
      this.tick(elapsed / 1000);
      this.render();
      if (this.#watch?.frame(elapsed)) this.#changeQuality(this.#watch.level);
    });
  }

  stop() {
    this.renderer.setAnimationLoop(null);
  }

  #changeQuality(quality) {
    this.quality = quality;
    this.resize();
    for (const listener of this.#qualityListeners) listener(QUALITY[quality]);
  }
}
