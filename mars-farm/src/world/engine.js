/** Рендерер, камера и управление обзором. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const HOME_POSITION = new THREE.Vector3(15, 17.5, 21);
const HOME_TARGET = new THREE.Vector3(0, 0, 0);
/** Низкий ракурс для заставки: видно небо и горы. */
const INTRO_POSITION = new THREE.Vector3(19, 7.5, 23);
const INTRO_TARGET = new THREE.Vector3(-2, 2.6, -2);
const PAN_LIMIT = 11;

export function createEngine(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 900);
  camera.position.copy(INTRO_POSITION);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(INTRO_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.rotateSpeed = 0.6;
  controls.zoomSpeed = 0.8;
  controls.panSpeed = 0.8;
  controls.screenSpacePanning = false;
  controls.minDistance = 8;
  controls.maxDistance = 62;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = 1.42;
  controls.listenToKeyEvents(window);
  controls.keyPanSpeed = 18;

  let mode = 'intro';
  let flight = null;
  let distanceScale = 1;
  /** 1 — кадр заставки (сцена сдвинута из-под карточки), 0 — игровой кадр. */
  let introShift = 1;

  const homePosition = () => HOME_POSITION.clone().multiplyScalar(distanceScale);

  function resize() {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1 ? 50 : 38;
    // На узких экранах отодвигаем камеру, чтобы поле помещалось целиком,
    // но не слишком далеко — по грядкам должно быть удобно попадать пальцем
    distanceScale = camera.aspect < 1 ? Math.min(1.32, 0.85 / camera.aspect) : 1;
    applyViewOffset();
  }

  function applyViewOffset() {
    const { width, height } = renderer.domElement.getBoundingClientRect();
    if (!width || !height) return;
    const wide = width / height > 1.15;
    // На заставке сцена уходит вправо от карточки (на телефоне — вверх),
    // в игре чуть приподнята над нижней панелью.
    const x = wide ? -width * 0.14 * introShift : 0;
    const y = height * (0.045 * (1 - introShift) + (wide ? 0 : 0.2) * introShift);
    camera.setViewOffset(width, height, x, y, width, height);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    renderer,
    scene,
    camera,
    controls,

    /** Плавный перелёт из заставки в игровой ракурс. */
    startGame({ instant = false } = {}) {
      mode = 'play';
      controls.enabled = true;
      flight = {
        time: instant ? 1 : 0,
        fromShift: introShift,
        from: camera.position.clone(),
        fromTarget: controls.target.clone(),
        to: homePosition(),
        toTarget: HOME_TARGET.clone(),
      };
    },

    resetView() {
      this.startGame();
    },

    showIntro() {
      mode = 'intro';
      introShift = 1;
      controls.enabled = false;
      applyViewOffset();
    },

    update(dt, time) {
      if (mode === 'intro') {
        const sway = Math.sin(time * 0.12) * 0.32;
        camera.position.copy(INTRO_POSITION).applyAxisAngle(new THREE.Vector3(0, 1, 0), sway);
        controls.target.copy(INTRO_TARGET);
        camera.lookAt(controls.target);
        return;
      }
      if (flight) {
        flight.time = Math.min(1, flight.time + dt / 1.8);
        const k = THREE.MathUtils.smootherstep(flight.time, 0, 1);
        camera.position.lerpVectors(flight.from, flight.to, k);
        controls.target.lerpVectors(flight.fromTarget, flight.toTarget, k);
        if (flight.fromShift > 0) {
          introShift = flight.fromShift * (1 - k);
          applyViewOffset();
        }
        if (flight.time >= 1) flight = null;
      }
      controls.update();

      // Не даём увести камеру далеко от базы
      const { target } = controls;
      const distance = Math.hypot(target.x, target.z);
      const clampedX = distance > PAN_LIMIT ? (target.x * PAN_LIMIT) / distance : target.x;
      const clampedZ = distance > PAN_LIMIT ? (target.z * PAN_LIMIT) / distance : target.z;
      camera.position.x += clampedX - target.x;
      camera.position.z += clampedZ - target.z;
      camera.position.y -= target.y;
      target.set(clampedX, 0, clampedZ);
    },

    render() {
      renderer.render(scene, camera);
    },
  };
}
