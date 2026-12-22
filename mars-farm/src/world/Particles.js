import * as THREE from 'three';
import { createLowPolyMaterial, uniforms } from '../models/materials.js';

const LIMIT = 420;
const matrix = new THREE.Matrix4();
const quaternion = new THREE.Quaternion();
const euler = new THREE.Euler();
const position = new THREE.Vector3();
const scale = new THREE.Vector3();
const color = new THREE.Color();

/** Гранёные частицы: пыль, брызги, листочки, искры. Исчезая, они уменьшаются. */
const shrink = (t) => Math.min(1, t * 9 + 0.35) * (1 - t ** 3);
/** Клубы дыма сначала разрастаются и только потом тают. */
const swell = (t) => Math.sin(Math.PI * t ** 0.55);

class Chips {
  constructor(material, { detail = 0, sizeAt = shrink } = {}) {
    this.items = [];
    this.sizeAt = sizeAt;
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, detail), material, LIMIT);
    this.mesh.setColorAt(0, color.set('#fff'));
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }

  add(item) {
    if (this.items.length >= LIMIT) this.items.shift();
    this.items.push(item);
  }

  tick(dt) {
    let alive = 0;
    for (const item of this.items) {
      item.age += dt;
      if (item.age >= item.life) continue;
      this.items[alive] = item;
      item.vy -= item.gravity * dt;
      const drag = Math.exp(-item.drag * dt);
      item.vx *= drag;
      item.vy *= drag;
      item.vz *= drag;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.z += item.vz * dt;
      if (item.floor !== undefined && item.y < item.floor) {
        item.y = item.floor;
        item.vy *= -0.25;
        item.vx *= 0.6;
        item.vz *= 0.6;
      }
      const t = item.age / item.life;
      const size = item.size * this.sizeAt(t);
      quaternion.setFromEuler(euler.set(item.spin * item.age, item.spin * item.age * 0.7, 0));
      matrix.compose(position.set(item.x, item.y, item.z), quaternion, scale.set(size, size * item.squash, size));
      this.mesh.setMatrixAt(alive, matrix);
      this.mesh.setColorAt(alive, item.color);
      alive++;
    }
    this.items.length = alive;
    this.mesh.count = alive;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Пылинки и капли дождя: их двигает видеокарта, они всегда окружают точку обзора. */
function createWeatherPoints({ count, box, declare = '', vertex, fragment, blending = THREE.NormalBlending, extra = {} }) {
  const seeds = new Float32Array(count * 3).map(() => Math.random());
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const points = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending,
      uniforms: {
        uTime: uniforms.uTime,
        uCenter: { value: new THREE.Vector3() },
        uBox: { value: new THREE.Vector3(...box) },
        uPower: { value: 0 },
        uColor: { value: new THREE.Color() },
        uScale: { value: 1 },
        ...extra,
      },
      vertexShader: `
        uniform float uTime, uPower, uScale;
        uniform vec3 uCenter, uBox;
        ${declare}
        varying float vAlpha;
        // Повторяем облако точек бесконечно вокруг центра
        vec3 wrap(vec3 p) { return mod(p - uCenter + uBox * 0.5, uBox) - uBox * 0.5 + uCenter; }
        void main() { ${vertex} }`,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vAlpha;
        void main() { ${fragment} }`,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 8;
  return points;
}

export class Particles {
  constructor(scene) {
    this.matte = new Chips(new THREE.MeshLambertMaterial());
    this.bright = new Chips(new THREE.MeshBasicMaterial());
    this.smoke = new Chips(createLowPolyMaterial({ flatShading: true }), { detail: 1, sizeAt: swell });
    const { geometry } = this.smoke.mesh;
    const { count } = geometry.attributes.position;
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    geometry.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => (i % 3 ? 0 : 0.22)), 3));
    this.dust = createWeatherPoints({
      count: 900,
      box: [90, 22, 90],
      extra: { uGust: { value: 0 }, uDrift: { value: 0 } },
      declare: 'uniform float uGust, uDrift;',
      vertex: `
        vec3 seed = position;
        float drift = uDrift * (0.6 + seed.y);
        vec3 p = seed * uBox;
        p.x += drift;
        p.z += drift * 0.28 + sin(uTime * 0.3 + seed.z * 30.0) * 0.8;
        p = wrap(p);
        p.y = seed.y * seed.y * uBox.y + 0.3 + sin(uTime * 0.5 + seed.x * 40.0) * 0.4;
        vec4 view = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = uScale * (0.05 + seed.z * 0.09) * (1.0 + uGust * 1.5) / -view.z;
        vAlpha = seed.x < uPower ? 0.55 : 0.0;`,
      fragment: `
        vec2 d = abs(gl_PointCoord - 0.5);
        if (vAlpha <= 0.0 || d.x + d.y > 0.5) discard;
        gl_FragColor = vec4(uColor, vAlpha);`,
    });
    this.rain = createWeatherPoints({
      count: 1500,
      box: [70, 26, 70],
      vertex: `
        vec3 seed = position;
        vec3 p = seed * uBox;
        p.x += uTime * 2.5;
        p = wrap(p);
        p.y = mod(seed.y * uBox.y - uTime * (22.0 + seed.x * 6.0), uBox.y);
        vec4 view = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = uScale * 0.75 / -view.z;
        vAlpha = seed.z < uPower ? 0.5 : 0.0;`,
      fragment: `
        if (vAlpha <= 0.0 || abs(gl_PointCoord.x - 0.5) > 0.045) discard;
        gl_FragColor = vec4(uColor, vAlpha * (1.0 - abs(gl_PointCoord.y - 0.5) * 2.0));`,
    });
    this.fireflies = createWeatherPoints({
      count: 130,
      box: [56, 3, 56],
      blending: THREE.AdditiveBlending,
      vertex: `
        vec3 seed = position;
        vec3 p = seed * uBox;
        p.x += sin(uTime * 0.31 + seed.y * 50.0) * 2.0;
        p.z += cos(uTime * 0.27 + seed.x * 50.0) * 2.0;
        p = wrap(p);
        p.y = 0.45 + seed.y * 1.9 + sin(uTime * 0.8 + seed.z * 20.0) * 0.3;
        vec4 view = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = uScale * 0.34 / -view.z;
        float blink = smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(uTime * (0.8 + seed.x) + seed.z * 60.0));
        vAlpha = seed.z < uPower ? blink : 0.0;`,
      fragment: `
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float glow = pow(max(0.0, 1.0 - d), 2.5) + smoothstep(0.26, 0.12, d);
        gl_FragColor = vec4(uColor * glow * vAlpha * 1.6, 1.0);`,
    });
    this.fireflies.material.uniforms.uColor.value.set('#ffe37a');
    scene.add(this.matte.mesh, this.bright.mesh, this.smoke.mesh, this.dust, this.rain, this.fireflies);
  }

  /**
   * Всплеск частиц. bright — светящиеся искры, smoke — мягкие клубы, иначе обычные осколки.
   * @param {{x:number,y:number,z:number}} at
   */
  burst(at, {
    count = 8, colors = ['#e2a273'], size = [0.05, 0.12], speed = [0.6, 1.6], up = 1.4, life = [0.5, 0.9],
    gravity = 2.2, drag = 1.4, spread = 0.2, bright = false, smoke = false, squash = 1, floor,
  } = {}) {
    const pool = smoke ? this.smoke : bright ? this.bright : this.matte;
    const range = ([a, b]) => a + (b - a) * Math.random();
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const force = range(speed);
      pool.add({
        x: at.x + (Math.random() - 0.5) * spread * 2,
        y: at.y + (Math.random() - 0.5) * spread,
        z: at.z + (Math.random() - 0.5) * spread * 2,
        vx: Math.cos(angle) * force,
        vy: up * (0.5 + Math.random() * 0.8),
        vz: Math.sin(angle) * force,
        gravity, drag, squash, floor,
        size: range(size),
        life: range(life),
        age: 0,
        spin: (Math.random() - 0.5) * (smoke ? 1.6 : 9),
        color: new THREE.Color(colors[i % colors.length]).multiplyScalar(bright ? 1.7 : 1),
      });
    }
  }

  tick(dt, { focus, sky, dust, rain, life, viewportHeight, fov }) {
    this.matte.tick(dt);
    this.bright.tick(dt);
    this.smoke.tick(dt);

    // Размер точек в пикселях одинаков на любом экране
    const pixels = viewportHeight / (2 * Math.tan((fov * Math.PI) / 360));
    for (const points of [this.dust, this.rain, this.fireflies]) {
      points.material.uniforms.uCenter.value.set(focus.x, 0, focus.z);
      points.material.uniforms.uScale.value = pixels;
    }
    const air = this.dust.material.uniforms;
    air.uPower.value = 0.16 * (1 - life * 0.7) + dust * 0.84;
    air.uGust.value = dust;
    air.uDrift.value += dt * (0.7 + dust * 9);
    air.uColor.value.copy(sky.now.low).lerp(sky.now.sun, 0.25).multiplyScalar(0.95 - sky.night * 0.35);

    this.rain.visible = rain > 0.01;
    this.rain.material.uniforms.uPower.value = rain;
    this.rain.material.uniforms.uColor.value.set('#dcecf7').multiplyScalar(1 - sky.night * 0.5);

    const swarm = sky.night * Math.min(1, life * 2.2) * (1 - rain);
    this.fireflies.visible = swarm > 0.02;
    this.fireflies.material.uniforms.uPower.value = swarm;
  }
}
