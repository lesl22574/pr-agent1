import * as THREE from 'three';
import { BALANCE } from '../config/balance.js';
import { DAY_KEYS, LIVING_SKY, MOONLIGHT, SUN_PATH } from '../config/daycycle.js';
import { clamp, lerp, smoothstep } from '../core/math.js';
import { createRng } from '../core/rng.js';
import { uniforms } from '../models/materials.js';

const COLOR_FIELDS = ['top', 'mid', 'low', 'sun', 'sky', 'ground', 'halo'];
const NUMBER_FIELDS = ['sunPower', 'ambient'];

const KEYS = DAY_KEYS.map((key) => ({
  ...key,
  ...Object.fromEntries(COLOR_FIELDS.map((name) => [name, new THREE.Color(key[name])])),
}));
KEYS.push({ ...KEYS[0], t: 1 });

const LIVING = Object.fromEntries(
  Object.entries(LIVING_SKY).map(([name, value]) => [name, new THREE.Color(value)]),
);

/** Небо, солнце, луны, звёзды и всё освещение, зависящее от времени суток. */
export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    /** Палитра текущего момента: ею пользуются и другие части мира. */
    this.now = {
      ...Object.fromEntries(COLOR_FIELDS.map((name) => [name, new THREE.Color()])),
      ...Object.fromEntries(NUMBER_FIELDS.map((name) => [name, 0])),
    };
    this.night = 0;
    this.sunDir = new THREE.Vector3(0, 1, 0);
    this.lightDir = new THREE.Vector3(0, 1, 0);

    scene.fog = new THREE.FogExp2('#ffffff', 0.0078);
    this.#createDome();
    this.#createStars();
    this.#createMoons();
    this.#createLights();
  }

  #createDome() {
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(420, 32, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uTop: { value: this.now.top },
          uMid: { value: this.now.mid },
          uLow: { value: this.now.low },
          uHalo: { value: this.now.halo },
          uSunColor: { value: this.now.sun },
          uSunDir: { value: this.sunDir },
          uSunDisc: { value: 1 },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uTop, uMid, uLow, uHalo, uSunColor, uSunDir;
          uniform float uSunDisc;
          varying vec3 vDir;
          void main() {
            vec3 dir = normalize(vDir);
            float h = max(dir.y, 0.0);
            vec3 color = mix(uLow, uMid, smoothstep(0.0, 0.2, h));
            color = mix(color, uTop, smoothstep(0.12, 0.75, h));
            float d = max(dot(dir, uSunDir), 0.0);
            color += uHalo * (pow(d, 6.0) * 0.22 + pow(d, 48.0) * 0.5) * uSunDisc;
            // Солнце на Марсе в полтора раза меньше земного
            color += (uSunColor + 0.6) * smoothstep(0.9988, 0.9992, d) * 6.0 * uSunDisc;
            gl_FragColor = vec4(color, 1.0);
          }`,
      }),
    );
    this.dome.renderOrder = -10;
    this.group.add(this.dome);
  }

  #createStars() {
    const rng = createRng(77);
    const position = [];
    const look = [];
    const tint = [];
    const color = new THREE.Color();
    for (let i = 0; i < 850; i++) {
      const u = rng.range(-0.05, 1);
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(1 - Math.min(1, u * u));
      position.push(Math.cos(a) * r * 400, u * 400, Math.sin(a) * r * 400);
      look.push(rng.range(1.2, 3) * (rng.next() < 0.06 ? 1.9 : 1), rng.range(0, 6.28));
      color.set(rng.pick(['#ffffff', '#cfe0ff', '#ffe3c4', '#dcd2ff']));
      tint.push(color.r, color.g, color.b);
    }
    // Земля: яркая голубая «звезда» над горизонтом
    const earth = new THREE.Vector3(-0.42, 0.24, -0.88).normalize().multiplyScalar(398);
    position.push(earth.x, earth.y, earth.z);
    look.push(8.5, 0);
    color.set('#8fd0ff');
    tint.push(color.r, color.g, color.b);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('look', new THREE.Float32BufferAttribute(look, 2));
    geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
    this.starsPower = { value: 0 };
    this.stars = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: uniforms.uTime, uPower: this.starsPower },
        vertexShader: /* glsl */ `
          attribute vec2 look;
          attribute vec3 tint;
          uniform float uTime, uPower;
          varying vec3 vTint;
          void main() {
            float twinkle = 0.72 + 0.28 * sin(uTime * 1.7 + look.y * 9.0);
            float rise = smoothstep(-10.0, 90.0, position.y);
            vTint = tint * twinkle * uPower * rise;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = look.x * 1.6;
          }`,
        fragmentShader: /* glsl */ `
          varying vec3 vTint;
          void main() {
            vec2 p = abs(gl_PointCoord - 0.5);
            float glow = max(0.0, 0.5 - (p.x + p.y)) * 2.0;
            gl_FragColor = vec4(vTint * glow * 1.8, 1.0);
          }`,
      }),
    );
    this.stars.renderOrder = -9;
    this.group.add(this.stars);
  }

  #createMoons() {
    const rng = createRng(5);
    const createMoon = (radius, squash) => {
      const geometry = new THREE.IcosahedronGeometry(radius, 2);
      const { position } = geometry.attributes;
      const shifts = new Map();
      for (let i = 0; i < position.count; i++) {
        const key = [0, 1, 2].map((c) => position.getComponent(i, c).toFixed(2)).join();
        if (!shifts.has(key)) shifts.set(key, 1 + rng.range(-0.13, 0.1));
        const k = shifts.get(key);
        position.setXYZ(i, position.getX(i) * k * squash, position.getY(i) * k, position.getZ(i) * k);
      }
      geometry.computeVertexNormals();
      const moon = new THREE.Mesh(
        geometry,
        new THREE.MeshLambertMaterial({ color: '#cdbfd6', fog: false, transparent: true, depthWrite: false }),
      );
      moon.renderOrder = -8;
      this.group.add(moon);
      return moon;
    };
    this.phobos = createMoon(11, 1.35);
    this.deimos = createMoon(5, 1.15);
  }

  #createLights() {
    this.hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1);
    this.key = new THREE.DirectionalLight('#ffffff', 1);
    this.key.castShadow = true;
    const { shadow } = this.key;
    shadow.mapSize.set(2048, 2048);
    shadow.radius = 2.2;
    shadow.bias = -0.0006;
    shadow.normalBias = 0.05;
    this.shadowRange = 34;
    Object.assign(shadow.camera, {
      left: -this.shadowRange, right: this.shadowRange,
      top: this.shadowRange, bottom: -this.shadowRange,
      near: 1, far: 190,
    });
    this.scene.add(this.hemi, this.key, this.key.target);
  }

  setShadowSize(size) {
    const { shadow } = this.key;
    if (shadow.mapSize.x === size) return;
    shadow.mapSize.set(size, size);
    // three.js создаст карту нужного размера в следующем кадре
    shadow.map?.depthTexture?.dispose();
    shadow.map?.dispose();
    shadow.map = null;
  }

  #blendPalette(time, life, dust) {
    const index = KEYS.findIndex((key) => key.t > time);
    const a = KEYS[index - 1];
    const b = KEYS[index];
    const k = smoothstep(a.t, b.t, time);
    for (const name of COLOR_FIELDS) this.now[name].lerpColors(a[name], b[name], k);
    for (const name of NUMBER_FIELDS) this.now[name] = lerp(a[name], b[name], k);

    // Днём небо постепенно голубеет вместе с озеленением, а рассветы и закаты остаются марсианскими
    const day = 1 - this.night;
    const living = smoothstep(0.22, 0.85, life) * smoothstep(0.35, 0.85, this.sunHeight) * 0.88;
    for (const name of ['top', 'mid', 'low']) this.now[name].lerp(LIVING[name], living);
    this.now.ground.lerp(GREEN_BOUNCE, living * 0.6);

    if (dust > 0) {
      const shade = 0.35 + day * 0.65;
      for (const name of ['top', 'mid', 'low']) {
        this.now[name].lerp(DUST[name].clone().multiplyScalar(shade), dust * 0.8);
      }
      this.now.sunPower *= 1 - dust * 0.6;
    }
  }

  /**
   * @param {{ time:number, life:number, dust:number, rain:number, focus:THREE.Vector3 }} state
   *   dust и rain — сила погоды 0…1, focus — точка, вокруг которой нужны тени
   */
  update({ time, life, dust, rain, focus, cameraPosition }) {
    const { sunrise, sunset } = BALANCE;
    this.group.position.copy(cameraPosition);

    const k = (time - sunrise) / (sunset - sunrise); // 0 — восход, 1 — закат
    const height = Math.sin(Math.PI * clamp(k, -0.12, 1.12));
    // В полдень солнце стоит со стороны камеры, поэтому постройки хорошо освещены
    const azimuth = lerp(SUN_PATH.sunrise, SUN_PATH.sunset, Math.max(0, k) ** 1.5);
    const elevation = height * SUN_PATH.height;
    this.sunDir.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));

    this.sunHeight = height;
    this.night = 1 - smoothstep(-0.02, 0.3, height);
    uniforms.uNight.value = smoothstep(0.25, 0.85, this.night);
    this.#blendPalette(time, life, dust);

    const { now } = this;
    if (rain > 0) {
      now.top.lerp(RAIN, rain * 0.5);
      now.mid.lerp(RAIN, rain * 0.45);
      now.low.lerp(RAIN, rain * 0.35);
      now.sunPower *= 1 - rain * 0.45;
    }

    // Один направленный свет: днём это солнце, ночью — луна
    const moonlit = smoothstep(0.8, 1, this.night);
    if (now.sunPower > 0.05 && moonlit === 0) {
      this.lightDir.copy(this.sunDir);
      this.lightDir.y = Math.max(this.lightDir.y, 0.13);
      this.lightDir.normalize();
      this.key.color.copy(now.sun);
      this.key.intensity = now.sunPower;
    } else {
      this.lightDir.copy(MOON_DIR);
      this.key.color.copy(MOON_COLOR);
      this.key.intensity = MOONLIGHT.power * moonlit;
    }
    this.hemi.color.copy(now.sky);
    this.hemi.groundColor.copy(now.ground);
    this.hemi.intensity = now.ambient;

    this.scene.fog.color.copy(now.low).lerp(now.mid, 0.25);
    this.scene.fog.density = 0.0078 + dust * 0.014 + rain * 0.004;
    this.dome.material.uniforms.uSunDisc.value = smoothstep(-0.1, 0.02, height) * (1 - dust * 0.7) * (1 - rain * 0.8);
    this.starsPower.value = smoothstep(0.45, 1, this.night) * (1 - dust) * (1 - rain);

    this.#moveMoons(time);
    this.#aimShadows(focus);
  }

  #moveMoons(time) {
    // Фобос обгоняет вращение планеты и пересекает небо навстречу Деймосу
    const place = (moon, angle, tilt, distance) => {
      moon.position.set(Math.cos(angle) * distance, Math.sin(angle) * distance * 0.62, -distance * tilt);
      moon.rotation.set(angle * 0.6, angle, 0.3);
      moon.material.opacity = smoothstep(-10, 45, moon.position.y) * lerp(0.28, 1, this.night);
      moon.visible = moon.material.opacity > 0.01;
    };
    place(this.phobos, 0.55 + time * Math.PI * 4, 0.95, 270);
    place(this.deimos, 2.4 - time * Math.PI * 2, 0.8, 300);
  }

  /** Тени считаем вокруг точки обзора, сдвигая карту целыми текселями — так они не дрожат. */
  #aimShadows(focus) {
    const texel = (this.shadowRange * 2) / this.key.shadow.mapSize.x;
    const right = new THREE.Vector3().crossVectors(UP, this.lightDir).normalize();
    const up = new THREE.Vector3().crossVectors(this.lightDir, right);
    const target = this.key.target.position.copy(focus).setY(0);
    const x = Math.round(target.dot(right) / texel) * texel;
    const y = Math.round(target.dot(up) / texel) * texel;
    const depth = target.dot(this.lightDir);
    target.set(0, 0, 0).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(this.lightDir, depth);
    this.key.position.copy(target).addScaledVector(this.lightDir, 95);
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const MOON_DIR = new THREE.Vector3(-0.5, 0.72, 0.35).normalize();
const MOON_COLOR = new THREE.Color(MOONLIGHT.color);
const GREEN_BOUNCE = new THREE.Color('#6f9a4a');
const RAIN = new THREE.Color('#8ea0b4');
const DUST = {
  top: new THREE.Color('#b0603f'),
  mid: new THREE.Color('#d5854f'),
  low: new THREE.Color('#e9a767'),
};
