import * as THREE from 'three';
import { ball, drum, hull } from '../scene/geometry.js';
import { ease } from '../scene/ticker.js';
import { Particles } from './particles.js';

const Y = new THREE.Vector3(0, 1, 0);

/** Светящийся материал: яркость выше 1 даёт ореол. */
export const glowMaterial = (color, power = 2, options = {}) =>
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(power),
    ...options,
  });

/** Полупрозрачное свечение, которое складывается с фоном. */
const haloMaterial = (color, power, opacity = 1) =>
  glowMaterial(color, power, {
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

/**
 * Набор кирпичиков для эффектов. Каждый метод сам добавляет объекты в сцену,
 * сам убирает их и возвращает промис, который завершается вместе с эффектом.
 */
export class Toolkit {
  /** sound(name) — проигрыватель звуков; без него эффекты работают молча. */
  constructor(stage, sound = () => {}) {
    this.stage = stage;
    this.sound = sound;
    this.ticker = stage.ticker;
    this.particles = new Particles(stage.scene);

    // Лампы создаются заранее: добавление света на лету вызывает заметную паузу.
    this.lamps = Array.from({ length: 4 }, () => {
      const lamp = new THREE.PointLight('#ffffff', 0, 12, 1.6);
      stage.scene.add(lamp);
      return { lamp, power: 0, decay: 1 };
    });
    this.nextLamp = 0;
    stage.onUpdate((dt) => this.#update(dt));
  }

  wait(seconds) {
    return this.ticker.wait(seconds);
  }

  tween(seconds, onUpdate, curve) {
    return this.ticker.tween(seconds, onUpdate, curve);
  }

  burst(kind, options) {
    this.particles.burst(kind, options);
  }

  shake(amount) {
    this.stage.rig.shake(amount);
  }

  /** Вспышка света в точке. */
  light(at, color, power = 40, seconds = 0.35) {
    const slot = this.lamps[this.nextLamp];
    this.nextLamp = (this.nextLamp + 1) % this.lamps.length;
    slot.lamp.position.copy(at);
    slot.lamp.color.set(color);
    slot.power = power;
    slot.decay = 1 / seconds;
  }

  /** Добавляет объект в сцену, пока выполняется action, затем убирает и чистит. */
  async spawn(object, action) {
    this.stage.scene.add(object);
    try {
      return await action(object);
    } finally {
      this.remove(object);
    }
  }

  remove(object) {
    object.removeFromParent();
    object.traverse((node) => {
      // Общие формы и материалы помечены и переживают отдельный эффект.
      if (node.geometry && !node.geometry.userData.shared) node.geometry.dispose();
      if (node.material && !node.material.userData.shared) node.material.dispose();
    });
  }

  // ─── Готовые эффекты ──────────────────────────────────────────────────────

  /** Накопление заряда: искры стягиваются к точке, в центре растёт ядро. */
  charge(getPoint, { color = '#7ff6ff', seconds = 0.4, radius = 0.2 } = {}) {
    const core = new THREE.Mesh(ball(1, 1), glowMaterial('#ffffff', 2.2));
    const halo = new THREE.Mesh(ball(1, 1), haloMaterial(color, 1.4, 0.7));
    const group = new THREE.Group().add(core, halo);
    const point = new THREE.Vector3();
    const start = new THREE.Vector3();
    let emitted = 0;

    return this.spawn(group, () =>
      this.tween(seconds, (t) => {
        getPoint(point);
        group.position.copy(point);
        core.scale.setScalar(Math.max(0.001, radius * t * 0.6));
        halo.scale.setScalar(Math.max(0.001, radius * (t * 1.3 + Math.sin(t * 60) * 0.08 * t)));
        halo.rotation.set(t * 5, t * 7, 0);
        while (emitted < t * 18) {
          emitted += 1;
          start.randomDirection().multiplyScalar(0.7 + Math.random() * 0.5);
          this.burst('spark', {
            at: start.clone().add(point),
            count: 1,
            color,
            glow: 2.2,
            direction: start.clone().negate().normalize(),
            spread: 0,
            speed: [3.4, 4.6],
            size: [0.03, 0.05],
            life: [0.2, 0.28],
            drag: 0,
          });
        }
      }, ease.in),
    );
  }

  /** Гранёный луч из точки в точку. */
  beam(from, to, { color = '#5ff0ff', radius = 0.12, seconds = 0.35 } = {}) {
    const length = from.distanceTo(to);
    const core = new THREE.Mesh(drum(1, 1, 1, 6, { chamfer: 0 }), glowMaterial('#ffffff', 2.4));
    const shell = new THREE.Mesh(drum(1, 1, 1, 6, { chamfer: 0 }), haloMaterial(color, 1.6, 0.75));
    const outer = new THREE.Mesh(drum(1, 1, 1, 8, { chamfer: 0 }), haloMaterial(color, 0.45, 0.3));
    const group = new THREE.Group().add(core, shell, outer);
    group.position.lerpVectors(from, to, 0.5);
    group.quaternion.setFromUnitVectors(Y, to.clone().sub(from).normalize());

    return this.spawn(group, () =>
      this.tween(seconds, (t) => {
        const width = radius * (t < 0.15 ? t / 0.15 : (1 - (t - 0.15) / 0.85) ** 0.7);
        const flicker = 1 + Math.sin(t * 90) * 0.1;
        const set = (mesh, k) => mesh.scale.set(Math.max(0.001, width * k), length, Math.max(0.001, width * k));
        set(core, 0.5 * flicker);
        set(shell, 1.1);
        set(outer, 1.7 * flicker);
        group.rotateY(0.15);
      }),
    );
  }

  /** Изломанная молния, которая дрожит, пока горит. */
  bolt(from, to, { color = '#ffe95c', width = 0.05, seconds = 0.3, jag = 0.35, forks = 2 } = {}) {
    const group = new THREE.Group();
    const core = glowMaterial('#ffffff', 1.7);
    const halo = haloMaterial(color, 1.1, 0.6);
    const axis = to.clone().sub(from);
    const length = axis.length();
    axis.normalize();

    const strand = (start, end, thickness, steps) => {
      const points = [];
      const span = end.clone().sub(start);
      for (let i = 0; i <= steps; i++) {
        const point = start.clone().addScaledVector(span, i / steps);
        if (i > 0 && i < steps) {
          const side = new THREE.Vector3().randomDirection();
          side.addScaledVector(axis, -side.dot(axis));
          point.addScaledVector(side, jag * (0.5 + Math.random() * 0.7));
        }
        points.push(point);
      }
      for (let i = 0; i < steps; i++) {
        const [a, b] = [points[i], points[i + 1]];
        const rod = new THREE.Mesh(boltRod, core);
        rod.position.lerpVectors(a, b, 0.5);
        rod.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize());
        rod.scale.set(thickness, a.distanceTo(b) * 1.04, thickness);
        const glow = new THREE.Mesh(boltRod, halo);
        glow.position.copy(rod.position);
        glow.quaternion.copy(rod.quaternion);
        glow.scale.set(thickness * 2.6, a.distanceTo(b) * 1.04, thickness * 2.6);
        group.add(rod, glow);
      }
      return points;
    };
    const rebuild = () => {
      group.clear();
      const points = strand(from, to, width, Math.max(4, Math.round(length * 1.6)));
      for (let i = 0; i < forks; i++) {
        const start = points[1 + Math.floor(Math.random() * (points.length - 2))];
        const end = start.clone().addScaledVector(axis, 0.6 + Math.random() * 0.8);
        end.add(new THREE.Vector3().randomDirection().multiplyScalar(0.8));
        strand(start, end, width * 0.5, 3);
      }
    };

    let frame = -1;
    return this.spawn(group, () =>
      this.tween(seconds, (t) => {
        const next = Math.floor(t * seconds * 22);
        if (next !== frame) {
          frame = next;
          rebuild();
        }
        group.visible = t < 0.85 || Math.floor(t * 60) % 2 === 0;
      }),
    );
  }

  /** Расходящееся кольцо. По умолчанию лежит на полу. */
  ring(at, { color = '#ffffff', from = 0.2, to = 2, seconds = 0.5, power = 1.8, width = 0.18, normal = Y } = {}) {
    const mesh = new THREE.Mesh(ringShape(width), haloMaterial(color, power));
    mesh.position.copy(at);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    return this.spawn(mesh, () =>
      this.tween(seconds, (t) => {
        mesh.scale.setScalar(from + (to - from) * ease.out(t));
        mesh.material.opacity = (1 - t) ** 1.4;
      }),
    );
  }

  /** Взрыв: гранёные клубы огня, искры, дым и осколки. colors — от горячей середины к краям. */
  explosion(at, { size = 1, colors = ['#fff3c4', '#ffc93c', '#ff7a3c'], smoke = '#6b5c86', chunks = 6 } = {}) {
    const [hot, warm, deep] = colors;
    this.light(at, warm, 22 * size, 0.35);
    this.burst('ember', { at, count: Math.round(5 * size), color: hot, glow: 1.5, speed: [0.3, 1.2 * size], size: [0.22 * size, 0.36 * size], life: [0.14, 0.26], drag: 4, shape: 'pop' });
    this.burst('ember', { at, count: Math.round(13 * size), colors: [warm, deep, deep], glow: 1.15, speed: [1.4 * size, 4.6 * size], size: [0.2 * size, 0.44 * size], life: [0.26, 0.5], drag: 5.5, shape: 'pop', around: 0.15 * size });
    this.burst('spark', { at, count: Math.round(16 * size), colors, glow: 2.2, speed: [5, 11 * size], size: [0.04, 0.08], life: [0.25, 0.55], gravity: 6, drag: 2 });
    if (chunks) this.burst('chunk', { at, count: Math.round(chunks * size), colors: ['#9a96c4', '#4a4574', '#ffc53d'], speed: [2.5, 6.5], size: [0.04, 0.1], life: [0.8, 1.4], gravity: 13, drag: 0.4, spin: 14 });
    return this.wait(0.12).then(() => {
      this.burst('puff', { at, count: Math.round(9 * size), colors: [smoke, '#8f7fa6', '#4f4570'], speed: [0.8, 2.4 * size], size: [0.2 * size, 0.42 * size], life: [0.7, 1.3], gravity: -1.2, drag: 2.6, around: 0.25 * size });
      return this.wait(0.15);
    });
  }

  /** Пыль от удара о пол. */
  dust(at, { size = 1, color = '#cdb3c4' } = {}) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const direction = new THREE.Vector3(Math.cos(a), 0.12, Math.sin(a));
      this.burst('puff', { at: at.clone().addScaledVector(direction, 0.4 * size), count: 1, color, direction, spread: 0.1, speed: [2.4 * size, 4 * size], size: [0.18 * size, 0.34 * size], life: [0.5, 0.95], gravity: -0.6, drag: 3.6 });
    }
  }

  /**
   * Полёт объекта по дуге. Путь изгибается через точку via; onStep получает
   * объект и долю пути — удобно оставлять след.
   */
  fly(object, from, to, { seconds = 0.5, via = null, curve = ease.linear, face = true, onStep } = {}) {
    const middle = via ?? from.clone().lerp(to, 0.5);
    const path = new THREE.QuadraticBezierCurve3(from.clone(), middle, to.clone());
    const direction = new THREE.Vector3();
    const target = new THREE.Vector3();
    return this.tween(seconds, (t) => {
      path.getPoint(t, object.position);
      if (face) {
        path.getTangent(Math.min(t, 0.999), direction);
        object.lookAt(target.copy(object.position).add(direction));
      }
      onStep?.(object, t);
    }, curve);
  }

  #update(dt) {
    this.particles.update(dt);
    for (const slot of this.lamps) {
      slot.power = Math.max(0, slot.power - slot.power * slot.decay * 3 * dt - dt * 2);
      slot.lamp.intensity = slot.power;
    }
  }
}

const shared = (geometry) => {
  geometry.userData.shared = true;
  return geometry;
};

const boltRod = shared(drum(1, 1, 1, 5, { chamfer: 0 }));

const rings = new Map();
/** Кольцо из 28 граней; одинаковые формы создаются один раз. */
function ringShape(width) {
  if (!rings.has(width)) rings.set(width, shared(new THREE.RingGeometry(1 - width, 1, 28)));
  return rings.get(width);
}

/** Ракета: корпус, нос и стабилизаторы. Летит вдоль +Z. */
export function rocketGeometry() {
  const parts = [];
  parts.push([drum(0.075, 0.085, 0.34, 7, { chamfer: 0.015 }), '#fff0d6']);
  parts.push([drum(0.004, 0.078, 0.17, 7, { chamfer: 0.002 }).translate(0, 0.25, 0), '#ff6f3c']);
  parts.push([drum(0.088, 0.088, 0.05, 7, { chamfer: 0.01 }).translate(0, 0.1, 0), '#2f2a55']);
  for (let i = 0; i < 4; i++) {
    const fin = hull([[0.06, -0.02, 0.012], [0.06, -0.02, -0.012], [0.06, -0.17, 0.012], [0.06, -0.17, -0.012], [0.2, -0.22, 0], [0.19, -0.14, 0]]);
    parts.push([fin.rotateY((i / 4) * Math.PI * 2 + 0.4), '#12a89f']);
  }
  return parts.map(([geometry, color]) => [geometry.rotateX(Math.PI / 2), color]);
}
