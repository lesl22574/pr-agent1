import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ease, tween, updateTweens } from './tween.js';

/**
 * Ракурсы камеры. shift — насколько поднять картинку (внизу лежат карты),
 * zoom — приближение. compact — поправки для низких горизонтальных экранов.
 */
const VIEWS = {
  battle: { position: [0, 4.4, 14.2], target: [0, 1.85, 0], shift: 0.07, zoom: 1, compact: { shift: 0.08, zoom: 1.08 } },
  menu: { position: [0, 3.7, 11.4], target: [0, 1.75, 0], shift: 0.095, zoom: 1, compact: { shift: 0.13, zoom: 0.92 } },
};

/** Уровни качества: если кадры идут медленно, игра переходит на следующий. */
const QUALITY = [
  { maxPixelRatio: 1.75, bloom: true },
  { maxPixelRatio: 1.0, bloom: true },
  { maxPixelRatio: 0.75, bloom: false },
];

/** Отрисовка: рендерер, камера, свет, постобработка и игровой цикл. */
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.quality = 0;
    this.frameStats = { time: 0, frames: 0 };
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x140f33, 24, 70);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.3;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 220);
    this.view = {
      name: 'menu',
      position: new THREE.Vector3(...VIEWS.menu.position),
      target: new THREE.Vector3(...VIEWS.menu.target),
      shift: VIEWS.menu.shift,
      zoom: VIEWS.menu.zoom,
      halfWidth: 2.6,
    };
    this.separation = 3.3;
    this.shakeAmount = 0;
    this.time = 0;
    this.updaters = new Set();
    this.resizeListeners = new Set();
    this.timer = new THREE.Timer();
    this.timer.connect(document);

    this.#addLights();
    this.#createComposer();
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  #addLights() {
    this.scene.add(new THREE.HemisphereLight(0x9db8ff, 0x2a1440, 0.65));

    const key = new THREE.DirectionalLight(0xfff0dd, 1.9);
    key.position.set(-5, 11, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1536, 1536);
    key.shadow.camera.left = -9;
    key.shadow.camera.right = 9;
    key.shadow.camera.top = 9;
    key.shadow.camera.bottom = -9;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.03;
    this.scene.add(key);

    const rimBlue = new THREE.DirectionalLight(0x3fa9ff, 0.9);
    rimBlue.position.set(-9, 4, -7);
    this.scene.add(rimBlue);

    const rimRed = new THREE.DirectionalLight(0xff3f8e, 0.9);
    rimRed.position.set(9, 4, -7);
    this.scene.add(rimRed);
  }

  #createComposer() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.35, 1.38);
    // Свечение берём по самому яркому каналу: тогда горят и синий, и красный неон,
    // а освещённые белые детали корпуса не «пересвечиваются».
    const highPass = this.bloom.materialHighPassFilter;
    highPass.fragmentShader = highPass.fragmentShader.replace('luminance( texel.xyz )', 'max( texel.r, max( texel.g, texel.b ) )');
    this.bloom.highPassUniforms.smoothWidth.value = 0.35;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  onResize(listener) {
    this.resizeListeners.add(listener);
    listener(this);
  }

  resize() {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    this.width = width;
    this.height = height;
    const pixelRatio = Math.min(window.devicePixelRatio, QUALITY[this.quality].maxPixelRatio);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    // На узких (вертикальных) экранах роботы встают ближе друг к другу.
    this.separation = THREE.MathUtils.clamp(1.2 + this.camera.aspect * 1.6, 2.1, 3.3);
    this.compact = height <= 560 && width > height;
    if (this.view) {
      const { shift, zoom } = this.#viewSettings(this.view.name);
      this.view.shift = shift;
      this.view.zoom = zoom;
    }
    for (const listener of this.resizeListeners) listener(this);
  }

  #viewSettings(name) {
    const view = VIEWS[name];
    return this.compact ? { ...view, ...view.compact } : view;
  }

  setView(name, { duration = 1.3 } = {}) {
    const next = this.#viewSettings(name);
    const from = {
      position: this.view.position.clone(),
      target: this.view.target.clone(),
      shift: this.view.shift,
      zoom: this.view.zoom,
    };
    const toPosition = new THREE.Vector3(...next.position);
    const toTarget = new THREE.Vector3(...next.target);
    this.view.name = name;
    if (duration <= 0) {
      this.view.position.copy(toPosition);
      this.view.target.copy(toTarget);
      this.view.shift = next.shift;
      this.view.zoom = next.zoom;
      return Promise.resolve();
    }
    return tween(
      duration,
      (k) => {
        this.view.position.lerpVectors(from.position, toPosition, k);
        this.view.target.lerpVectors(from.target, toTarget, k);
        this.view.shift = from.shift + (next.shift - from.shift) * k;
        this.view.zoom = from.zoom + (next.zoom - from.zoom) * k;
      },
      ease.inOutSine,
    );
  }

  shake(amount) {
    this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  add(updater) {
    this.updaters.add(updater);
    return () => this.updaters.delete(updater);
  }

  /** Переводит точку сцены в координаты экрана (CSS-пиксели). */
  project(point) {
    const v = point.clone().project(this.camera);
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height };
  }

  start() {
    this.renderer.setAnimationLoop((timestamp) => {
      this.timer.update(timestamp);
      const delta = this.timer.getDelta();
      this.step(Math.min(delta, 0.1));
      this.composer.render();
      this.#watchPerformance(delta);
    });
  }

  #watchPerformance(delta) {
    // Первые секунды (компиляция шейдеров) и паузы вкладки не считаем.
    if (this.time < 4 || delta <= 0 || delta > 0.5 || this.quality >= QUALITY.length - 1) return;
    const stats = this.frameStats;
    stats.time += delta;
    stats.frames += 1;
    if (stats.time < 3) return;
    const average = stats.time / stats.frames;
    stats.time = 0;
    stats.frames = 0;
    if (average > 1 / 40) this.setQuality(this.quality + 1);
  }

  setQuality(level) {
    this.quality = Math.min(QUALITY.length - 1, Math.max(0, level));
    this.bloom.enabled = QUALITY[this.quality].bloom;
    this.resize();
  }

  step(dt) {
    this.time += dt;
    updateTweens(dt);
    for (const updater of this.updaters) updater(this.time, dt);
    this.#updateCamera(dt);
  }

  #updateCamera(dt) {
    const { position, target, shift, zoom, name } = this.view;
    const offset = position.clone().sub(target);
    // Отодвигаем камеру, если оба робота не помещаются по ширине.
    const halfWidth = name === 'battle' ? this.separation + 2.1 : 2.4;
    const needed = (halfWidth * zoom) / (Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect);
    if (needed > offset.length()) offset.setLength(needed);

    if (name === 'menu') offset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, Math.sin(this.time * 0.25) * 0.22);

    this.camera.position.copy(target).add(offset);
    if (this.shakeAmount > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmount;
      this.shakeAmount *= Math.exp(-dt * 7);
    }
    this.camera.lookAt(target);
    this.camera.zoom = zoom;
    // setViewOffset заодно пересчитывает матрицу проекции.
    this.camera.setViewOffset(this.width, this.height, 0, this.height * shift, this.width, this.height);
    this.camera.updateMatrixWorld();
  }
}
