import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Tweens } from './tween.js';

/**
 * Ракурсы камеры. halfWidth — сколько места по ширине должно помещаться,
 * lift — насколько приподнять картинку, чтобы карты не закрывали роботов.
 */
const VIEWS = {
  menu: { position: [0, 4.6, 15], target: [0, 1.75, 0], fov: 36, halfWidth: 2.6, lift: 0.1, portraitLift: 0.1 },
  battle: { position: [0, 5.3, 15.2], target: [0, 1.7, 0], fov: 36, halfWidth: 6.6, lift: 0.09, portraitLift: 0.02, portraitHalfWidth: 4.3 },
};

export class Stage {
  constructor(canvas) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.3;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 600);
    this.view = 'menu';
    this.cameraPosition = new THREE.Vector3();
    this.cameraTarget = new THREE.Vector3();

    this.tweens = new Tweens();
    this.updaters = new Set();
    this.timeScale = 1;
    this.time = 0;
    this.shakePower = 0;

    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.35, 1.0);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.resize();
    window.addEventListener('resize', () => this.resize());
    const view = this.desiredView();
    this.cameraPosition.copy(view.position);
    this.cameraTarget.copy(view.target);
  }

  get portrait() {
    return this.width / this.height < 0.85;
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.renderer.setSize(this.width, this.height, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(this.width, this.height);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.onResize?.();
  }

  desiredView() {
    const view = VIEWS[this.view];
    const target = new THREE.Vector3(...view.target);
    const offset = new THREE.Vector3(...view.position).sub(target);
    const halfWidth = (this.portrait && view.portraitHalfWidth) || view.halfWidth;
    const tan = Math.tan(THREE.MathUtils.degToRad(view.fov / 2));
    const neededDistance = halfWidth / ((this.width / this.height) * tan);
    offset.setLength(Math.max(offset.length(), neededDistance));
    return {
      target,
      position: target.clone().add(offset),
      lift: this.portrait ? view.portraitLift : view.lift,
    };
  }

  updateCamera(dt) {
    const view = this.desiredView();
    const k = 1 - Math.exp(-dt * 2.8);
    this.cameraPosition.lerp(view.position, k);
    this.cameraTarget.lerp(view.target, k);
    this.lift = this.lift === undefined ? view.lift : this.lift + (view.lift - this.lift) * k;

    const camera = this.camera;
    camera.position.copy(this.cameraPosition);
    camera.position.x += Math.sin(this.time * 0.17) * 0.35;
    camera.position.y += Math.sin(this.time * 0.23) * 0.1;
    if (this.shakePower > 0.002) {
      camera.position.x += (Math.random() - 0.5) * this.shakePower;
      camera.position.y += (Math.random() - 0.5) * this.shakePower;
      this.shakePower *= Math.exp(-dt * 7);
    }
    camera.lookAt(this.cameraTarget);
    camera.setViewOffset(this.width, this.height, 0, this.lift * this.height, this.width, this.height);
  }

  shake(power) {
    this.shakePower = Math.max(this.shakePower, power);
  }

  /** Экранные координаты точки сцены (для подписей поверх 3D). */
  project(point) {
    const p = point.clone().project(this.camera);
    return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height };
  }

  /** Один шаг логики сцены (без отрисовки) — удобно для отладки. */
  update(realDt) {
    const dt = realDt * this.timeScale;
    this.time += dt;
    this.tweens.update(dt);
    for (const update of this.updaters) update(dt, this.time);
    this.updateCamera(realDt);
  }

  render() {
    this.composer.render();
  }

  start() {
    let last = performance.now();
    this.renderer.setAnimationLoop(() => {
      const now = performance.now();
      this.update(Math.min((now - last) / 1000, 0.05));
      last = now;
      this.render();
    });
  }
}
