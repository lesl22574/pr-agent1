import * as THREE from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { createRng } from '../core/rng.js';
import { ball, block, drum, gear, hull, merge, paint, rock } from './geometry.js';

/** Радиус платформы, на которой стоят роботы. */
const ARENA_RADIUS = 6.6;
/** Насколько каждый робот отстоит от центра арены. */
export const ROBOT_DISTANCE = 3.1;

/** Высота площадки, на которой стоят роботы. */
export const PAD_HEIGHT = 0.1;

export const SIDE_COLORS = {
  player: new THREE.Color('#35e0d0'),
  opponent: new THREE.Color('#ff5b45'),
};

const DEG = Math.PI / 180;
const NEUTRAL = '#ffffff';

/** Направление на точку неба: угол вбок от оси взгляда и высота над горизонтом. */
function skyDirection(azimuth, elevation, target = new THREE.Vector3()) {
  const a = azimuth * DEG;
  const e = elevation * DEG;
  return target.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
}

/**
 * Мир вокруг боя: небо, свет, рельеф, платформа и всё, что движется на фоне.
 * Цвета берутся из палитры арены (data/arenas.js) и плавно сменяются.
 */
export class Environment {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.rng = createRng(20);
    this.group = new THREE.Group();
    scene.add(this.group);

    /** Материалы, чей цвет задаёт палитра. */
    this.tinted = {};
    this.activeSide = null;

    this.#buildLights();
    this.#buildSky();
    this.#buildTerrain();
    this.#buildCliffs();
    this.#buildPlants();
    this.#buildRelic();
    this.#buildPlatform();
    this.#buildWindmills();
    this.#buildClouds();
    this.#buildDust();
    this.#buildDrones();
  }

  /** Включает палитру арены. seconds — длительность перехода. */
  apply(arena, seconds = 0) {
    const next = this.#readPalette(arena);
    this.transition = { from: this.colors ?? next, to: next, time: 0, seconds };
    this.colors = next;
    if (seconds === 0) this.#mixPalette(1);
  }

  /** Подсвечивает половину арены того, чей сейчас ход. */
  setActiveSide(side) {
    this.activeSide = side;
  }

  update(dt, time) {
    if (this.transition) {
      const { transition } = this;
      transition.time += dt;
      const t = Math.min(transition.time / Math.max(transition.seconds, 0.0001), 1);
      this.#mixPalette(t * t * (3 - 2 * t));
    }

    this.#animateLights(dt, time);
    for (const cloud of this.clouds) {
      cloud.position.x += cloud.userData.speed * dt;
      if (cloud.position.x > 150) cloud.position.x = -150;
    }
    for (const rotor of this.rotors) rotor.rotation.z += rotor.userData.speed * dt;
    this.#animateDust(time);
    this.#animateDrones(time);
  }

  // ─── Палитра ──────────────────────────────────────────────────────────────

  #readPalette(arena) {
    const color = (value) => new THREE.Color(value);
    return {
      sky: arena.sky.map(color),
      sunColor: color(arena.sun.color),
      sunGlow: color(arena.sun.glow),
      sunSize: arena.sun.size,
      sunDirection: skyDirection(arena.sun.azimuth, arena.sun.elevation),
      stars: arena.stars,
      storm: arena.storm,
      fogColor: color(arena.fog.color),
      fogNear: arena.fog.near,
      fogFar: arena.fog.far,
      ambientSky: color(arena.ambient.sky),
      ambientGround: color(arena.ambient.ground),
      ambientPower: arena.ambient.intensity,
      keyColor: color(arena.key.color),
      keyPower: arena.key.intensity,
      rimColor: color(arena.rim.color),
      rimPower: arena.rim.intensity,
      ground: color(arena.ground),
      rock: color(arena.rock),
      cliff: color(arena.cliff),
      cloud: color(arena.cloud),
      plant: color(arena.plant),
      crystal: color(arena.crystal),
      embers: color(arena.embers),
    };
  }

  #mixPalette(t) {
    const { from, to } = this.transition;
    const mix = (key) => THREE.MathUtils.lerp(from[key], to[key], t);
    const blend = (target, key) => target.lerpColors(from[key], to[key], t);

    const { uniforms } = this.sky.material;
    from.sky.forEach((stop, i) => uniforms.uStops.value[i].lerpColors(stop, to.sky[i], t));
    blend(uniforms.uGlow.value, 'sunGlow');
    const direction = uniforms.uSun.value
      .lerpVectors(from.sunDirection, to.sunDirection, t)
      .normalize();

    blend(this.sun.material.color, 'sunColor').multiplyScalar(1.5);
    this.sun.position.copy(direction).multiplyScalar(210);
    this.sun.scale.setScalar(mix('sunSize'));
    this.sun.lookAt(0, 0, 0);
    this.stars.material.opacity = mix('stars');
    this.storm = mix('storm');

    const { fog } = this.scene;
    blend(fog.color, 'fogColor');
    fog.near = mix('fogNear');
    fog.far = mix('fogFar');

    blend(this.ambient.color, 'ambientSky');
    blend(this.ambient.groundColor, 'ambientGround');
    this.ambient.intensity = mix('ambientPower');
    blend(this.key.color, 'keyColor');
    this.key.intensity = mix('keyPower');
    blend(this.rim.color, 'rimColor');
    this.rim.intensity = mix('rimPower');
    this.rim.position.copy(direction).multiplyScalar(20).setY(7);

    for (const key of ['ground', 'rock', 'cliff', 'cloud', 'plant', 'crystal']) {
      blend(this.tinted[key].color, key);
    }
    blend(this.tinted.crystal.emissive, 'crystal');
    blend(this.tinted.cloud.emissive, 'cloud');
    blend(this.dust.material.color, 'embers').multiplyScalar(1.25);

    if (t >= 1) {
      this.transition = null;
      this.#updateReflections();
    }
  }

  /** Отражения на металле берутся из самого неба, поэтому подходят к любой арене. */
  #updateReflections() {
    this.pmrem ??= new THREE.PMREMGenerator(this.renderer);
    const scene = new THREE.Scene();
    const sky = this.sky.clone();
    sky.scale.setScalar(0.2);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(40, 16).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: this.colors.ground.clone().multiplyScalar(0.45) }),
    );
    floor.position.y = -2;
    scene.add(sky, floor);

    const previous = this.reflections;
    this.reflections = this.pmrem.fromScene(scene, 0.03, 0.1, 100);
    this.scene.environment = this.reflections.texture;
    this.scene.environmentIntensity = 0.55;
    previous?.dispose();
    floor.geometry.dispose();
    floor.material.dispose();
  }

  // ─── Свет ─────────────────────────────────────────────────────────────────

  #buildLights() {
    this.ambient = new THREE.HemisphereLight(NEUTRAL, NEUTRAL, 1);

    this.key = new THREE.DirectionalLight(NEUTRAL, 2);
    this.key.position.set(-5, 13, 9);
    this.key.castShadow = true;
    this.key.shadow.radius = 2.5;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.03;
    Object.assign(this.key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 34 });

    // Контровой свет со стороны солнца рисует яркий контур вокруг роботов.
    this.rim = new THREE.DirectionalLight(NEUTRAL, 2);

    this.scene.fog = new THREE.Fog(NEUTRAL, 20, 150);
    this.group.add(this.ambient, this.key, this.rim);
  }

  /** Размер карты теней: больше — чётче, 0 — без теней. */
  setShadows(size) {
    const { shadow } = this.key;
    this.key.castShadow = size > 0;
    if (size === 0 || shadow.mapSize.x === size) return;
    shadow.mapSize.set(size, size);
    shadow.map?.dispose();
    shadow.map = null;
  }

  #animateLights(dt, time) {
    for (const side of ['player', 'opponent']) {
      const active = this.activeSide === side;
      const goal = active ? 2.3 + Math.sin(time * 3.2) * 0.5 : 0.7;
      const strip = this.strips[side];
      strip.userData.power += (goal - strip.userData.power) * Math.min(1, dt * 5);
      strip.material.color.copy(SIDE_COLORS[side]).multiplyScalar(strip.userData.power);
    }

    // Зарницы: редкие вспышки далеко за горами.
    if (this.storm > 0.5) {
      this.flash = Math.max(0, (this.flash ?? 0) - dt * 3.5);
      if (this.rng() < dt * 0.22) this.flash = 0.6 + this.rng() * 0.6;
      this.sky.material.uniforms.uFlash.value = this.flash * (0.6 + 0.4 * Math.sin(time * 60));
    } else {
      this.sky.material.uniforms.uFlash.value = 0;
    }
  }

  // ─── Небо ─────────────────────────────────────────────────────────────────

  #buildSky() {
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uStops: { value: [0, 1, 2, 3].map(() => new THREE.Color()) },
        uGlow: { value: new THREE.Color() },
        uSun: { value: new THREE.Vector3(0, 0, -1) },
        uFlash: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDirection;
        void main() {
          vDirection = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uStops[4];
        uniform vec3 uGlow;
        uniform vec3 uSun;
        uniform float uFlash;
        varying vec3 vDirection;

        void main() {
          vec3 direction = normalize(vDirection);
          float h = max(direction.y, 0.0);
          vec3 color = mix(uStops[0], uStops[1], smoothstep(0.0, 0.085, h));
          color = mix(color, uStops[2], smoothstep(0.05, 0.2, h));
          color = mix(color, uStops[3], smoothstep(0.15, 0.5, h));

          float sun = max(dot(direction, uSun), 0.0);
          color += uGlow * (pow(sun, 40.0) * 0.28 + pow(sun, 420.0) * 0.5);
          color += vec3(0.55, 0.65, 1.0) * uFlash * smoothstep(0.35, 0.0, h)
            * (0.35 + 0.65 * smoothstep(0.2, 0.9, dot(direction, normalize(vec3(-0.5, 0.05, -1.0)))));

          // Лёгкий шум убирает полосы на плавном градиенте.
          float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          color += (noise - 0.5) / 160.0;
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(230, 32, 20), material);
    this.sky.renderOrder = -10;

    this.sun = new THREE.Mesh(
      new THREE.CircleGeometry(1, 20),
      new THREE.MeshBasicMaterial({ fog: false }),
    );
    this.sun.renderOrder = -9;

    const points = [];
    for (let i = 0; i < 420; i++) {
      const direction = skyDirection(this.rng() * 360, 4 + this.rng() ** 1.4 * 70);
      points.push(...direction.multiplyScalar(220).toArray());
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    this.stars = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({ color: '#fff6e0', size: 1.7, sizeAttenuation: false, transparent: true, fog: false }),
    );
    this.stars.renderOrder = -9;
    this.group.add(this.sky, this.stars, this.sun);
  }

  #buildClouds() {
    const material = new THREE.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true,
      fog: false,
      emissiveIntensity: 0.45,
    });
    this.tinted.cloud = material;
    this.clouds = [];
    for (let i = 0; i < 11; i++) {
      const puffs = [];
      const count = 4 + Math.floor(this.rng() * 4);
      for (let k = 0; k < count; k++) {
        const size = 3 + this.rng() * 4.5;
        const puff = rock(size, this.rng, { rough: 0.2 });
        puff.scale(1.7, 0.5, 1).translate((k - count / 2) * 4.6, this.rng() * 1.6, this.rng() * 5);
        puffs.push(paint(puff, NEUTRAL, { gradient: 0.35, jitter: 0.03, rng: this.rng }));
      }
      const cloud = new THREE.Mesh(merge(puffs), material);
      const distance = 120 + this.rng() * 60;
      cloud.position.set(-150 + i * 28 + this.rng() * 14, 15 + this.rng() * 26, -distance);
      cloud.userData.speed = 0.35 + this.rng() * 0.5;
      this.clouds.push(cloud);
      this.group.add(cloud);
    }
  }

  // ─── Земля ────────────────────────────────────────────────────────────────

  #buildTerrain() {
    const noise = new SimplexNoise({ random: this.rng });
    const hills = (x, z) =>
      noise.noise(x * 0.028, z * 0.028) * 2.6 + noise.noise(x * 0.09, z * 0.09) * 0.7;
    this.groundHeight = (x, z) => {
      const r = Math.hypot(x, z);
      const far = THREE.MathUtils.smoothstep(r, 9, 34);
      return -1.05 + hills(x, z) * far + noise.noise(x * 0.3, z * 0.3) * 0.12;
    };

    // Кольца сетки сгущаются к центру: вблизи граней больше, вдали — меньше.
    const rings = 34;
    const spokes = 60;
    const grid = [];
    for (let i = 0; i <= rings; i++) {
      const r = 4 + 146 * (i / rings) ** 2.1;
      for (let k = 0; k < spokes; k++) {
        const shift = (i % 2) * 0.5 + (this.rng() - 0.5) * 0.5;
        const a = ((k + shift) / spokes) * Math.PI * 2;
        const wide = r * (1 + (this.rng() - 0.5) * 0.05);
        const x = Math.sin(a) * wide;
        const z = Math.cos(a) * wide;
        grid.push([x, this.groundHeight(x, z), z]);
      }
    }
    const positions = [];
    for (let i = 0; i < rings; i++) {
      for (let k = 0; k < spokes; k++) {
        const next = (k + 1) % spokes;
        const [a, b, c, d] = [grid[i * spokes + k], grid[i * spokes + next], grid[(i + 1) * spokes + k], grid[(i + 1) * spokes + next]];
        positions.push(...a, ...c, ...b, ...b, ...c, ...d);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    this.tinted.ground = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const ground = new THREE.Mesh(
      paint(geometry, NEUTRAL, { gradient: 0.3, jitter: 0.045, rng: this.rng }),
      this.tinted.ground,
    );
    ground.receiveShadow = true;
    this.group.add(ground);

    this.tinted.rock = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
    this.#buildStones();
  }

  /** Камни и наполовину занесённые песком шестерни. */
  #buildStones() {
    const pieces = [];
    const put = (geometry, x, z, { sink = 0.2, turn = [0, 0, 0], brightness = 1 } = {}) => {
      geometry.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]);
      geometry.translate(x, this.groundHeight(x, z) - sink, z);
      const color = new THREE.Color(brightness, brightness, brightness);
      pieces.push(paint(geometry, color, { gradient: 0.35, jitter: 0.06, rng: this.rng }));
    };

    for (let i = 0; i < 64; i++) {
      const a = this.rng() * Math.PI * 2;
      const r = 8.6 + this.rng() ** 1.6 * 40;
      const size = 0.18 + this.rng() ** 2.4 * (0.6 + r * 0.05);
      const stone = rock(size, this.rng, { detail: size > 0.8 ? 1 : 0, rough: 0.45 });
      stone.scale(1, 0.7 + this.rng() * 0.5, 1);
      put(stone, Math.sin(a) * r, Math.cos(a) * r, { sink: size * 0.25, turn: [0, this.rng() * 6, 0] });
    }

    put(gear(3.2, 0.7, 12), 12.5, -13, { sink: 0.4, turn: [0.12, -0.5, 0.1], brightness: 1.25 });
    put(gear(2.1, 0.5, 10), -13.5, -9.5, { sink: 0.2, turn: [-0.35, 0.7, 0], brightness: 1.3 });
    put(gear(1.2, 0.35, 9), 9.4, -8.6, { sink: -0.1, turn: [-1.35, 0.2, 0], brightness: 1.35 });
    put(gear(1.5, 0.4, 9), -8.8, 6.4, { sink: 0.2, turn: [-0.9, 0.9, 0.2], brightness: 1.25 });

    const stones = new THREE.Mesh(merge(pieces), this.tinted.rock);
    stones.castShadow = true;
    stones.receiveShadow = true;
    this.group.add(stones);
  }

  /** Столовые горы: слоистые, с плоским верхом. */
  #buildCliffs() {
    this.tinted.cliff = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const pieces = [];

    const mesa = (radius, height) => {
      const sides = 9;
      const outline = Array.from({ length: sides }, () => 0.8 + this.rng() * 0.4);
      const levels = [
        [0, 1.35, 0.8],
        [0.3, 1.12, 0.95],
        [0.36, 1.0, 1.12],
        [0.66, 0.93, 0.9],
        [0.72, 0.84, 1.12],
        [1, 0.78, 1],
      ];
      const positions = [];
      const colors = [];
      const at = (level, side) => {
        const [y, scale] = levels[level];
        const a = (side / sides) * Math.PI * 2;
        const r = radius * scale * outline[side % sides];
        return [Math.sin(a) * r, y * height, Math.cos(a) * r];
      };
      const push = (brightness, ...points) => {
        for (const point of points) {
          positions.push(...point);
          colors.push(brightness, brightness, brightness);
        }
      };
      for (let level = 0; level < levels.length - 1; level++) {
        for (let side = 0; side < sides; side++) {
          const brightness = levels[level + 1][2] * (0.94 + this.rng() * 0.12);
          push(brightness, at(level, side), at(level, side + 1), at(level + 1, side));
          push(brightness, at(level + 1, side), at(level, side + 1), at(level + 1, side + 1));
        }
      }
      for (let side = 0; side < sides; side++) {
        const top = levels.length - 1;
        push(1.3, [0, height, 0], at(top, side), at(top, side + 1));
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      return geometry;
    };

    // [угол, расстояние, радиус, высота]. Между 8° и 26° просвет: там светило.
    const layout = [
      [-46, 66, 10, 11], [-35, 82, 9, 14], [-25, 62, 4.5, 6], [-17, 96, 10, 14], [-6, 116, 12, 11],
      [-1, 92, 4, 9], [6, 128, 11, 6], [15, 134, 16, 3.4], [24, 126, 12, 5], [28, 88, 5, 10.5],
      [35, 104, 13, 15], [44, 76, 9, 10], [55, 70, 11, 14], [-62, 62, 12, 13], [-28, 124, 15, 17],
      [70, 70, 13, 15], [-80, 74, 14, 12], [92, 78, 13, 12], [-104, 84, 15, 15], [122, 86, 14, 13],
      [-130, 82, 14, 12], [150, 90, 15, 12], [178, 88, 14, 14], [-156, 92, 15, 15],
    ];
    for (const [azimuth, distance, radius, height] of layout) {
      const { x, z } = skyDirection(azimuth, 0).multiplyScalar(distance);
      const geometry = mesa(radius, height + 3);
      geometry.rotateY(this.rng() * 6).translate(x, -4, z);
      pieces.push(geometry);
    }
    this.group.add(new THREE.Mesh(merge(pieces), this.tinted.cliff));
  }

  /** Кактусы и кристаллы: цветные акценты среди песка. */
  #buildPlants() {
    this.tinted.plant = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.tinted.crystal = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.25,
      emissiveIntensity: 0.55,
    });
    const finish = { gradient: 0.4, jitter: 0.07, rng: this.rng };

    const plants = [];
    const cactus = (x, z, size) => {
      const base = this.groundHeight(x, z) - 0.15;
      const turn = this.rng() * 6;
      const add = (geometry) =>
        plants.push(paint(geometry.scale(size, size, size).rotateY(turn).translate(x, base, z), NEUTRAL, finish));
      add(drum(0.26, 0.34, 2.3, 7, { chamfer: 0.14 }).translate(0, 1.1, 0));
      for (const [side, height, length] of [[1, 0.9, 0.95], [-1, 1.25, 0.6]]) {
        add(drum(0.15, 0.15, 0.55, 6, { chamfer: 0.05 }).rotateZ(Math.PI / 2).translate(side * 0.42, height, 0));
        add(drum(0.15, 0.18, length, 6, { chamfer: 0.08 }).translate(side * 0.66, height + length / 2 - 0.08, 0));
      }
    };
    for (const [x, z, size] of [
      [-11.5, -5, 1.25], [-15, -15, 1.5], [10.6, -5.2, 1.1], [15.5, -9, 1.5], [-7.4, -13, 1.15],
      [19, -20, 1.7], [-21, -9, 1.6], [6.5, -17, 1.2], [-12.5, 4, 1.2], [13.5, 5, 1.3], [-28, -24, 1.8],
    ]) cactus(x, z, size);

    const bush = (x, z, size) => {
      const base = this.groundHeight(x, z) - 0.05;
      for (let i = 0; i < 7; i++) {
        const leaf = hull([[-0.12, 0, 0], [0.12, 0, 0], [0, 0, 0.1], [-0.08, 0.5, 0.16], [0.08, 0.5, 0.16], [0, 1, 0.42]]);
        const a = (i / 7) * Math.PI * 2 + this.rng() * 0.4;
        plants.push(paint(leaf.scale(size, size * (0.8 + this.rng() * 0.4), size).rotateY(a).translate(x, base, z), NEUTRAL, finish));
      }
    };
    for (const [x, z, size] of [
      [-8.6, -4.4, 0.7], [8.4, -6.4, 0.8], [-9.8, -8.4, 0.9], [11.6, -10, 0.9], [2.6, -10.5, 0.7],
      [-3.4, -11.8, 0.8], [8.8, 3.4, 0.7], [-9.4, 1.8, 0.7], [14.2, -2.4, 0.9], [-16.5, -6.5, 1],
    ]) bush(x, z, size);
    const greenery = new THREE.Mesh(merge(plants), this.tinted.plant);
    greenery.castShadow = true;
    this.group.add(greenery);

    const crystals = [];
    for (const [x, z, size] of [[-6.4, -9.6, 1], [12.8, -7.2, 1.25], [-18, -19, 2.2], [8.2, -22, 2], [22, -13, 1.8], [-12, 8, 1]]) {
      const base = this.groundHeight(x, z) - 0.2;
      for (let i = 0; i < 5; i++) {
        const tall = size * (0.6 + this.rng() * 0.9);
        const wide = size * (0.12 + this.rng() * 0.1);
        const spike = drum(wide * 0.7, wide, tall, 5, { chamfer: wide * 0.6 }).translate(0, tall / 2, 0);
        spike.rotateX((this.rng() - 0.5) * 0.9).rotateZ((this.rng() - 0.5) * 0.9);
        crystals.push(paint(spike.translate(x + (this.rng() - 0.5) * size * 0.6, base, z), NEUTRAL, finish));
      }
    }
    this.group.add(new THREE.Mesh(merge(crystals), this.tinted.crystal));
  }

  /** Голова древнего великана, которую почти занесло песком. */
  #buildRelic() {
    const solid = [];
    const add = (geometry, brightness) => {
      const color = new THREE.Color(brightness, brightness, brightness);
      solid.push(paint(geometry, color, { gradient: 0.3, jitter: 0.05, rng: this.rng }));
    };
    add(block(9, 7.4, 8, { chamfer: 1.1, top: [0.82, 0.86] }), 1.25);
    add(block(9.6, 1.5, 8.6, { chamfer: 0.4, top: 0.92 }).translate(0, 1.5, 0.1), 1.45);
    add(block(5.4, 2.4, 1.4, { chamfer: 0.35, bottom: 0.75 }).translate(0, -2.5, 4), 1.05);
    for (const x of [-2.1, 2.1]) {
      add(drum(1.35, 1.35, 0.7, 10, { chamfer: 0.15 }).rotateX(Math.PI / 2).translate(x, -0.25, 4), 0.62);
    }
    for (const x of [-4.8, 4.8]) {
      add(drum(1.7, 1.7, 1, 9, { chamfer: 0.2 }).rotateZ(Math.PI / 2).translate(x, 0, 0.2), 1.1);
    }
    add(drum(0.16, 0.3, 4.2, 6).rotateZ(-0.3).translate(4.9, 4.2, 0), 1.2);
    add(ball(0.5, 0).translate(5.55, 6.3, 0), 1.4);

    const relic = new THREE.Group();
    relic.add(new THREE.Mesh(merge(solid), this.tinted.rock));

    this.relicEye = new THREE.Mesh(
      drum(0.62, 0.62, 0.3, 8).rotateX(Math.PI / 2).translate(2.1, -0.25, 4.28),
      new THREE.MeshBasicMaterial({ color: '#9ff5ff' }),
    );
    relic.add(this.relicEye);
    relic.position.set(1.2, 1.9, -37);
    relic.rotation.set(-0.1, -0.12, 0.17);
    this.group.add(relic);
  }

  #buildWindmills() {
    this.rotors = [];
    const material = this.tinted.rock;
    const tint = new THREE.Color(1.5, 1.5, 1.5);
    const finish = { gradient: 0.2, jitter: 0.03, rng: this.rng };
    for (const [x, z, height] of [[-17, -36, 6.5], [-24, -46, 8.5], [27, -42, 8], [35, -33, 6.5], [-37, -30, 7.5], [19.5, -58, 7]]) {
      const base = this.groundHeight(x, z) - 0.5;
      const mast = new THREE.Mesh(
        paint(drum(0.16, 0.42, height, 6).translate(0, height / 2, 0), tint, finish),
        material,
      );
      mast.position.set(x, base, z);

      const blades = [paint(drum(0.38, 0.38, 0.5, 8).rotateX(Math.PI / 2), tint, finish)];
      for (let i = 0; i < 3; i++) {
        const blade = hull([[-0.12, 0.2, 0], [0.3, 0.5, 0.06], [0.24, 1.6, 0], [-0.05, 4.4, 0], [0, 0.4, 0.12], [0.02, 4.3, 0.05]]);
        blades.push(paint(blade.rotateZ((i / 3) * Math.PI * 2), tint, finish));
      }
      const rotor = new THREE.Mesh(merge(blades), material);
      rotor.position.set(x, base + height, z + 0.5);
      rotor.userData.speed = 0.35 + this.rng() * 0.35;
      this.rotors.push(rotor);
      this.group.add(mast, rotor);
    }
  }

  // ─── Платформа ────────────────────────────────────────────────────────────

  #buildPlatform() {
    const solid = [];
    const finish = { gradient: 0.1, jitter: 0.035, rng: this.rng };
    const steel = ['#5a5688', '#524e7e', '#625e92'];
    const pick = () => steel[Math.floor(this.rng() * steel.length)];

    /** Плитка-сектор кольца: верх чуть уже низа, поэтому кромки ловят свет. */
    const tile = (r0, r1, a0, a1, top, gap = 0.035) => {
      const points = [];
      for (const [y, inset] of [[-0.2, 0], [top - 0.035, 0], [top, 0.035]]) {
        for (const [r, sr] of [[r0, 1], [r1, -1]]) {
          for (const [a, sa] of [[a0, 1], [a1, -1]]) {
            const radius = r + sr * (gap + inset);
            const angle = a + (sa * (gap + inset)) / Math.max(radius, 0.3);
            points.push([Math.sin(angle) * radius, y, Math.cos(angle) * radius]);
          }
        }
      }
      return hull(points);
    };
    const ring = (r0, r1, count, color, { top = 0, wobble = 0 } = {}) => {
      for (let i = 0; i < count; i++) {
        const a0 = (i / count) * Math.PI * 2;
        const a1 = ((i + 1) / count) * Math.PI * 2;
        solid.push(paint(tile(r0, r1, a0, a1, top - this.rng() * wobble), color(i), finish));
      }
    };

    solid.push(paint(drum(6.7, 7.5, 1, 24, { chamfer: 0.12 }).translate(0, -0.62, 0), '#3b365f', finish));
    ring(0, 1.35, 6, () => '#6d699f');
    ring(1.35, 2.9, 12, pick, { wobble: 0.02 });
    ring(3.12, 4.6, 24, pick, { wobble: 0.025 });
    ring(4.6, 5.85, 24, pick, { wobble: 0.025 });
    ring(5.9, ARENA_RADIUS, 48, (i) => (i % 2 ? '#ffc53d' : '#2a2547'), { top: 0.05 });

    // Эмблема в центре.
    solid.push(paint(gear(0.86, 0.1, 10, { hole: 0.5 }).rotateX(Math.PI / 2), '#f3e6cd', finish));

    // Площадки под роботами.
    for (const x of [-ROBOT_DISTANCE, ROBOT_DISTANCE]) {
      const pad = drum(1.34, 1.42, 0.12, 12, { chamfer: 0.03 }).translate(x, 0.03, 0);
      solid.push(paint(pad, '#7672a8', finish));
    }

    // Столбики по дальнему краю: спереди они заслоняли бы бой.
    const tall = 1.1;
    this.postLamps = [];
    for (const azimuth of [-112, -76, -45, -15, 15, 45, 76, 112]) {
      const a = Math.PI - azimuth * DEG;
      const x = Math.sin(a) * 7;
      const z = Math.cos(a) * 7;
      solid.push(
        paint(block(0.44, tall, 0.44, { chamfer: 0.07, top: 0.72 }).rotateY(a).translate(x, -0.15 + tall / 2, z), '#4a4574', finish),
      );
      this.postLamps.push({ x, y: -0.15 + tall + 0.08, z });
    }

    const platform = new THREE.Mesh(
      merge(solid),
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.82, metalness: 0.1 }),
    );
    platform.receiveShadow = true;
    platform.castShadow = true;
    this.group.add(platform);
    this.#buildStrips();
  }

  /** Светящиеся линии: половина арены игрока и половина соперника. */
  #buildStrips() {
    this.strips = {};
    for (const side of ['player', 'opponent']) {
      const sign = side === 'player' ? -1 : 1;
      const pieces = [];
      const arc = (r0, r1, y, cx, from, to, steps) => {
        for (let i = 0; i < steps; i++) {
          const a0 = from + ((to - from) * i) / steps;
          const a1 = from + ((to - from) * (i + 1)) / steps;
          const at = (r, a, h) => [cx + Math.sin(a) * r, h, Math.cos(a) * r];
          pieces.push(hull([at(r0, a0, y), at(r1, a0, y), at(r0, a1, y), at(r1, a1, y), at(r0, a0, y - 0.06), at(r1, a1, y - 0.06)]));
        }
      };
      const gap = 0.07;
      arc(2.96, 3.06, 0.0, 0, sign > 0 ? gap : Math.PI + gap, sign > 0 ? Math.PI - gap : Math.PI * 2 - gap, 18);
      arc(1.1, 1.18, 0.1, sign * ROBOT_DISTANCE, 0, Math.PI * 2, 24);
      for (const lamp of this.postLamps) {
        if (Math.sign(lamp.x) === sign) pieces.push(ball(0.13, 0).translate(lamp.x, lamp.y, lamp.z));
      }

      const strip = new THREE.Mesh(merge(pieces), new THREE.MeshBasicMaterial());
      strip.userData.power = 0.7;
      this.strips[side] = strip;
      this.group.add(strip);
    }
  }

  // ─── Мелкая жизнь ─────────────────────────────────────────────────────────

  #buildDust() {
    const count = 130;
    this.dust = new THREE.InstancedMesh(
      new THREE.TetrahedronGeometry(0.035),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8 }),
      count,
    );
    this.dust.frustumCulled = false;
    this.motes = Array.from({ length: count }, () => ({
      x: (this.rng() - 0.5) * 30,
      y: this.rng() * 8,
      z: 7 - this.rng() * 24,
      phase: this.rng() * 10,
      speed: 0.12 + this.rng() * 0.3,
      size: 0.5 + this.rng() * 1.2,
    }));
    this.group.add(this.dust);
  }

  #animateDust(time) {
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scale = new THREE.Vector3();
    this.motes.forEach((mote, i) => {
      const drift = time * mote.speed;
      position.set(
        THREE.MathUtils.euclideanModulo(mote.x + drift * 1.4 + 15, 30) - 15,
        THREE.MathUtils.euclideanModulo(mote.y + drift * 0.6, 8) - 0.4 + Math.sin(time + mote.phase) * 0.2,
        mote.z + Math.sin(time * 0.4 + mote.phase) * 0.7,
      );
      rotation.setFromEuler(euler.set(drift * 2 + mote.phase, drift * 3, 0));
      matrix.compose(position, rotation, scale.setScalar(mote.size));
      this.dust.setMatrixAt(i, matrix);
    });
    this.dust.instanceMatrix.needsUpdate = true;
  }

  /** Летающие операторы: снимают бой и подмигивают огоньками. */
  #buildDrones() {
    const finish = { gradient: 0.2, jitter: 0.03, rng: this.rng };
    const body = merge([
      paint(block(0.5, 0.2, 0.36, { chamfer: 0.06, top: 0.8 }), '#f3e6cd', finish),
      paint(drum(0.09, 0.11, 0.12, 8).rotateX(Math.PI / 2).translate(0, -0.03, 0.2), '#2a2547', finish),
      paint(block(1.05, 0.05, 0.08, { chamfer: 0.015 }).translate(0, 0.05, 0), '#4a4574', finish),
      paint(drum(0.24, 0.24, 0.03, 8).translate(-0.52, 0.1, 0), '#8f8bbd', finish),
      paint(drum(0.24, 0.24, 0.03, 8).translate(0.52, 0.1, 0), '#8f8bbd', finish),
    ]);
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.5 });
    this.drones = [
      { radius: 8.5, height: 4.4, speed: 0.16, phase: 0.4 },
      { radius: 9.5, height: 3.3, speed: -0.12, phase: 2.6 },
      { radius: 10.5, height: 5.2, speed: 0.1, phase: 4.4 },
    ].map((path) => {
      const drone = new THREE.Group();
      const light = new THREE.Mesh(ball(0.045, 0).translate(0, 0.14, 0), new THREE.MeshBasicMaterial());
      drone.add(new THREE.Mesh(body, material), light);
      this.group.add(drone);
      return { ...path, drone, light };
    });
  }

  #animateDrones(time) {
    for (const { drone, light, radius, height, speed, phase } of this.drones) {
      // Дуга только за ареной, чтобы не заслонять бой.
      const a = Math.PI + Math.sin(time * speed + phase) * 1.15;
      drone.position.set(
        Math.sin(a) * radius,
        height + Math.sin(time * 1.3 + phase) * 0.18,
        Math.cos(a) * radius * 0.8,
      );
      drone.lookAt(0, 1.6, 0);
      drone.rotateZ(Math.cos(time * speed + phase) * speed * 1.6);
      light.material.color.set('#ff4a5e').multiplyScalar(Math.sin(time * 4 + phase * 3) > 0.4 ? 3.2 : 0.4);
    }
    const breath = 0.75 + Math.sin(time * 0.7) * 0.35;
    this.relicEye.material.color.set('#7fe9ff').multiplyScalar(breath * 1.5);
  }
}
