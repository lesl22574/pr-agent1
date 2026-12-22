import * as THREE from 'three';
import { ball, block, paint, rock } from '../scene/geometry.js';
import { createRng } from '../core/rng.js';

/**
 * Виды частиц:
 *   spark — вытянутая яркая искра, летит остриём вперёд;
 *   ember — светящийся кусочек;
 *   puff  — клуб дыма, раздувается и тает;
 *   chunk — твёрдый осколок, падает и отскакивает от пола.
 */
const KINDS = {
  spark: { capacity: 420, glow: true, geometry: () => paint(new THREE.OctahedronGeometry(1, 0).scale(0.22, 0.22, 1), '#ffffff', { gradient: 0, jitter: 0 }) },
  ember: { capacity: 260, glow: true, geometry: () => paint(ball(1, 1), '#ffffff', { gradient: 0.2, jitter: 0.24 }) },
  puff: { capacity: 240, glow: false, geometry: () => rock(1, createRng(3), { rough: 0.2 }) },
  chunk: { capacity: 180, glow: false, geometry: () => block(1, 0.7, 1.3, { chamfer: 0.18 }) },
};

const FLOOR = 0.06;

const matrix = new THREE.Matrix4();
const rotation = new THREE.Quaternion();
const spin = new THREE.Quaternion();
const scale = new THREE.Vector3();
const heading = new THREE.Vector3();
const forward = new THREE.Vector3(0, 0, 1);

const between = ([min, max]) => min + Math.random() * (max - min);

/** Случайное направление: spread 0 — точно вдоль axis, 1 — во все стороны. */
function scatter(axis, spread, target) {
  target.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
  if (axis) target.multiplyScalar(spread).addScaledVector(axis, 1 - spread * 0.5);
  return target.normalize();
}

/** Все частицы одного вида рисуются за один вызов видеокарты. */
class ParticlePool {
  constructor(scene, { capacity, glow, geometry }) {
    const material = glow
      ? new THREE.MeshBasicMaterial({ vertexColors: true })
      : new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.75 });
    this.mesh = new THREE.InstancedMesh(geometry(), material, capacity);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = !glow;
    this.mesh.count = 0;
    this.capacity = capacity;
    this.items = [];
    // Цвета нужны с самого начала, иначе материал соберётся без их поддержки.
    this.mesh.setColorAt(0, new THREE.Color());
    scene.add(this.mesh);
  }

  add(item) {
    if (this.items.length >= this.capacity) this.items.shift();
    this.items.push(item);
  }

  update(dt) {
    this.items = this.items.filter((item) => (item.age += dt) < item.life);
    this.items.forEach((item, i) => {
      const { position, velocity } = item;
      velocity.y -= item.gravity * dt;
      velocity.multiplyScalar(Math.exp(-item.drag * dt));
      position.addScaledVector(velocity, dt);
      if (item.bounce && position.y < FLOOR && velocity.y < 0) {
        position.y = FLOOR;
        velocity.y *= -0.35;
        velocity.x *= 0.7;
        velocity.z *= 0.7;
        item.spin *= 0.6;
      }

      const t = item.age / item.life;
      const size = item.size * item.shape(t);
      if (item.stretch) {
        const speed = velocity.length();
        rotation.setFromUnitVectors(forward, heading.copy(velocity).normalize());
        scale.set(size, size, size * (1 + speed * item.stretch));
      } else {
        spin.setFromAxisAngle(item.axis, item.spin * dt);
        item.rotation.premultiply(spin);
        rotation.copy(item.rotation);
        scale.setScalar(size);
      }
      this.mesh.setMatrixAt(i, matrix.compose(position, rotation, scale));
      this.mesh.setColorAt(i, item.color);
    });
    this.mesh.count = this.items.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Как меняется размер частицы за её жизнь. */
const SHAPES = {
  fade: (t) => 1 - t * t,
  shrink: (t) => 1 - t,
  puff: (t) => (t < 0.25 ? 0.35 + t * 2.6 : 1) * (1 - Math.max(0, t - 0.35) / 0.65) ** 0.8,
  solid: (t) => (t < 0.75 ? 1 : (1 - t) * 4),
  /** Огненный клуб: мгновенно вспухает и плавно гаснет. */
  pop: (t) => (t < 0.18 ? t / 0.18 : 1 - ((t - 0.18) / 0.82) ** 2),
};

export class Particles {
  constructor(scene) {
    this.pools = Object.fromEntries(
      Object.entries(KINDS).map(([name, kind]) => [name, new ParticlePool(scene, kind)]),
    );
  }

  /**
   * Выпускает частицы:
   *   particles.burst('spark', { at, count: 12, color: '#ffd36b', speed: [4, 9] });
   *
   * at — точка; direction и spread — куда и насколько широко; around — разброс
   * начальных точек; glow — яркость (больше 1 — светится).
   */
  burst(kind, options) {
    const {
      at,
      count = 10,
      color = '#ffffff',
      colors = [color],
      glow = 1,
      speed = [2, 5],
      direction = null,
      spread = 1,
      around = 0,
      size = [0.05, 0.1],
      life = [0.4, 0.8],
      gravity = 0,
      drag = 1,
      spin: spinRate = 6,
      shape = kind === 'puff' ? 'puff' : kind === 'chunk' ? 'solid' : 'shrink',
    } = options;
    const pool = this.pools[kind];

    for (let i = 0; i < count; i++) {
      const velocity = scatter(direction, spread, new THREE.Vector3()).multiplyScalar(between(speed));
      const position = at.clone();
      if (around > 0) position.addScaledVector(scatter(null, 1, heading), Math.random() * around);
      pool.add({
        position,
        velocity,
        color: new THREE.Color(colors[i % colors.length]).multiplyScalar(glow),
        size: between(size),
        life: between(life),
        age: 0,
        gravity,
        drag,
        axis: scatter(null, 1, new THREE.Vector3()),
        spin: spinRate * (0.5 + Math.random()),
        rotation: new THREE.Quaternion().random(),
        stretch: kind === 'spark' ? 0.55 : 0,
        bounce: kind === 'chunk',
        shape: SHAPES[shape],
      });
    }
  }

  update(dt) {
    for (const pool of Object.values(this.pools)) pool.update(dt);
  }
}
