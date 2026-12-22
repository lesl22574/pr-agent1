/**
 * Небо, солнце, луны и освещение. Марсианское небо днём — персиковое,
 * а закат вокруг солнца — голубой, как на настоящем Марсе.
 */
import * as THREE from 'three';
import { BALANCE } from '../config/balance.js';
import { sunElevation } from '../game/clock.js';
import { ModelBuilder } from './ModelBuilder.js';
import { createRng } from './random.js';

const { smoothstep, lerp } = THREE.MathUtils;

/** Ключевые состояния неба по высоте солнца; между ними — плавные переходы. */
const KEYS = [
  {
    e: -0.3,
    top: '#0a0b22',
    horizon: '#3a2038',
    halo: '#2a3a72',
    haloK: 0.25,
    sun: '#b4c6ff',
    sunI: 0.95,
    sky: '#7582c8',
    ground: '#5e3233',
    hemiI: 1.25,
  },
  {
    e: -0.02,
    top: '#24214a',
    horizon: '#a65c58',
    halo: '#4f8dff',
    haloK: 0.95,
    sun: '#ff9d72',
    sunI: 0.08,
    sky: '#d6a6bc',
    ground: '#8a4330',
    hemiI: 1.85,
  },
  {
    e: 0.2,
    top: '#725a70',
    horizon: '#e49d70',
    halo: '#8fbcff',
    haloK: 0.7,
    sun: '#ffbe88',
    sunI: 1.95,
    sky: '#fac7ab',
    ground: '#96452c',
    hemiI: 1.6,
  },
  {
    e: 0.6,
    top: '#b0776a',
    horizon: '#e9b78b',
    halo: '#fff3da',
    haloK: 0.35,
    sun: '#fff0de',
    sunI: 2.45,
    sky: '#ffdcc6',
    ground: '#8d422b',
    hemiI: 1.15,
  },
].map((key) => ({
  ...key,
  top: new THREE.Color(key.top),
  horizon: new THREE.Color(key.horizon),
  halo: new THREE.Color(key.halo),
  sun: new THREE.Color(key.sun),
  sky: new THREE.Color(key.sky),
  ground: new THREE.Color(key.ground),
}));

const COLOR_FIELDS = ['top', 'horizon', 'halo', 'sun', 'sky', 'ground'];
const NUMBER_FIELDS = ['haloK', 'sunI', 'hemiI'];
const STORM_TOP = new THREE.Color('#9a5a40');
const STORM_HORIZON = new THREE.Color('#d18b5d');

function sampleSky(elevation, out) {
  let i = 0;
  while (i < KEYS.length - 2 && elevation > KEYS[i + 1].e) i += 1;
  const a = KEYS[i];
  const b = KEYS[i + 1];
  const k = smoothstep(elevation, a.e, b.e);
  for (const field of COLOR_FIELDS) out[field].copy(a[field]).lerp(b[field], k);
  for (const field of NUMBER_FIELDS) out[field] = lerp(a[field], b[field], k);
  return out;
}

export function sunDirection(t, out) {
  const { sunrise, sunset } = BALANCE;
  const daytime = t >= sunrise && t <= sunset;
  const azimuth = daytime
    ? (Math.PI * (t - sunrise)) / (sunset - sunrise)
    : Math.PI + (Math.PI * ((t - sunset + 1) % 1)) / (1 - (sunset - sunrise));
  return out
    .set(Math.cos(azimuth) * 0.95, sunElevation(t) * 0.9, Math.sin(azimuth) * 0.75 - 0.3)
    .normalize();
}

const skyVertexShader = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragmentShader = /* glsl */ `
  uniform vec3 topColor;
  uniform vec3 horizonColor;
  uniform vec3 haloColor;
  uniform vec3 sunColor;
  uniform vec3 sunDir;
  uniform float haloStrength;
  varying vec3 vDirection;

  void main() {
    vec3 dir = normalize(vDirection);
    float h = max(dir.y, 0.0);
    vec3 color = mix(horizonColor, topColor, pow(smoothstep(0.0, 0.6, h), 0.75));
    float s = max(dot(dir, sunDir), 0.0);
    color = mix(color, haloColor, clamp((pow(s, 10.0) * 0.55 + pow(s, 90.0) * 0.6) * haloStrength, 0.0, 1.0));
    float disk = smoothstep(0.99945, 0.99965, s) * step(-0.03, sunDir.y);
    color = mix(color, vec3(1.0, 0.97, 0.92), disk);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

function createStars() {
  const rng = createRng(99);
  const count = 1400;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const u = rng() * Math.PI * 2;
    const y = rng() * 0.95 + 0.02;
    const r = Math.sqrt(1 - y * y);
    positions.set([Math.cos(u) * r * 340, y * 340, Math.sin(u) * r * 340], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: '#fff4ec',
    size: 1.6,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
  });
  return new THREE.Points(geometry, material);
}

/** Фобос и Деймос: неровные камешки с «нарисованным» освещением. */
function createMoon(radius, color, seed) {
  const geometry = new THREE.IcosahedronGeometry(radius, 1);
  const rng = createRng(seed);
  const offsets = new Map();
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const v = new THREE.Vector3().fromBufferAttribute(position, i);
    const key = v.toArray().map((n) => n.toFixed(2)).join();
    if (!offsets.has(key)) offsets.set(key, 0.78 + rng() * 0.4);
    v.multiplyScalar(offsets.get(key));
    position.setXYZ(i, v.x, v.y * 0.85, v.z);
  }
  const moon = new ModelBuilder({ seed, jitter: 0.18 }).add(geometry, color, { layer: 'glow' }).toObject();
  moon.traverse((child) => {
    if (!child.isMesh) return;
    child.material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true });
    const colors = child.geometry.attributes.color;
    const normals = child.geometry.attributes.normal;
    const light = new THREE.Vector3(0.6, 0.5, 0.4).normalize();
    const n = new THREE.Vector3();
    for (let i = 0; i < colors.count; i += 1) {
      const shade = 0.35 + Math.max(0, n.fromBufferAttribute(normals, i).dot(light)) * 0.75;
      colors.setXYZ(i, colors.getX(i) * shade, colors.getY(i) * shade, colors.getZ(i) * shade);
    }
  });
  return moon;
}

export function createSky(scene) {
  const uniforms = {
    topColor: { value: new THREE.Color() },
    horizonColor: { value: new THREE.Color() },
    haloColor: { value: new THREE.Color() },
    sunColor: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    haloStrength: { value: 0.4 },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(380, 32, 20),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: skyVertexShader,
      fragmentShader: skyFragmentShader,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  dome.renderOrder = -2;

  const stars = createStars();
  const phobos = createMoon(7, '#c9b3a6', 3);
  phobos.position.set(-190, 95, -170);
  const deimos = createMoon(3.5, '#e3d6cc', 4);
  deimos.position.set(-60, 160, -240);

  const sun = new THREE.DirectionalLight('#fff0de', 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 100 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;

  const hemisphere = new THREE.HemisphereLight('#ffdcc6', '#8d422b', 1.15);
  const fog = new THREE.Fog('#e9b78b', 34, 135);
  scene.fog = fog;
  scene.add(dome, stars, phobos, deimos, sun, sun.target, hemisphere);

  const current = {
    top: new THREE.Color(),
    horizon: new THREE.Color(),
    halo: new THREE.Color(),
    sun: new THREE.Color(),
    sky: new THREE.Color(),
    ground: new THREE.Color(),
  };
  const direction = new THREE.Vector3();
  const moonDirection = new THREE.Vector3(-0.35, 0.75, 0.45).normalize();
  let storm = 0;

  return {
    /** Возвращает «насколько сейчас ночь» (0..1) для ламп и свечений. */
    update(dt, t, stormActive, camera) {
      const elevation = sunElevation(t);
      sampleSky(elevation, current);
      storm += ((stormActive ? 1 : 0) - storm) * Math.min(1, dt * 0.8);

      current.top.lerp(STORM_TOP, storm * 0.7);
      current.horizon.lerp(STORM_HORIZON, storm * 0.75);
      uniforms.topColor.value.copy(current.top);
      uniforms.horizonColor.value.copy(current.horizon);
      uniforms.haloColor.value.copy(current.halo);
      sunDirection(t, direction);
      uniforms.sunDir.value.copy(direction);
      uniforms.haloStrength.value = current.haloK * (1 - storm * 0.8);

      const lightDirection = elevation > -0.02 ? direction : moonDirection;
      sun.position.copy(lightDirection).multiplyScalar(45);
      sun.position.y = Math.max(sun.position.y, 11);
      sun.color.copy(current.sun);
      sun.intensity = current.sunI * (1 - storm * 0.45);

      hemisphere.color.copy(current.sky);
      hemisphere.groundColor.copy(current.ground);
      hemisphere.intensity = current.hemiI;

      fog.color.copy(current.horizon);
      fog.near = lerp(34, 12, storm);
      fog.far = lerp(135, 66, storm);

      const night = 1 - smoothstep(elevation, -0.12, 0.22);
      stars.material.opacity = smoothstep(-elevation, -0.02, 0.3) * (1 - storm);
      for (const moon of [phobos, deimos]) {
        moon.rotation.y += dt * 0.01;
        moon.traverse((child) => {
          if (child.isMesh) child.material.opacity = 0.25 + night * 0.75;
        });
      }
      if (camera) {
        dome.position.copy(camera.position);
        stars.position.copy(camera.position);
      }
      return night;
    },
  };
}
