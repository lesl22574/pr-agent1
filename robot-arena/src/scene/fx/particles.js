import * as THREE from 'three';
import { ease, tween } from '../tween.js';
import { glowMat, mat } from '../geometry.js';

export const GEO = {
  shard: new THREE.TetrahedronGeometry(1),
  chunk: new THREE.IcosahedronGeometry(1, 0),
  cube: new THREE.BoxGeometry(1, 1, 1),
  beam: new THREE.CylinderGeometry(1, 1, 1, 7, 1, true),
  hex: new THREE.CylinderGeometry(1, 1, 0.12, 6),
  ring: new THREE.RingGeometry(0.86, 1, 28),
  hexRing: new THREE.RingGeometry(0.84, 1, 6),
};

const UP = new THREE.Vector3(0, 1, 0);
const rand = (a, b) => a + Math.random() * (b - a);

/** Частицы, вспышки, взрывы и лучи — общий набор для всех эффектов. */
export class Fx {
  constructor(stage) {
    this.stage = stage;
    this.root = new THREE.Group();
    stage.scene.add(this.root);
    this.particles = [];
    this.tasks = new Set();
    this.cache = new Map();
    // Фиксированный пул ламп: добавление ламп на лету пересобирает шейдеры.
    this.lights = Array.from({ length: 3 }, () => {
      const light = new THREE.PointLight(0xffffff, 0, 14, 1.4);
      stage.scene.add(light);
      return light;
    });
    this.lightIndex = 0;
    stage.add((t, dt) => this.update(t, dt));
  }

  glow(color, intensity = 2.4) {
    const key = `${color}:${intensity}`;
    if (!this.cache.has(key)) this.cache.set(key, glowMat(color, intensity));
    return this.cache.get(key);
  }

  additive(color, opacity = 0.6, intensity = 2) {
    return glowMat(color, intensity, { transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  }

  /** Общий (кэшированный) полупрозрачный материал — его не нужно освобождать. */
  sharedAdditive(color, opacity = 0.6, intensity = 2) {
    const key = `add:${color}:${opacity}:${intensity}`;
    if (!this.cache.has(key)) this.cache.set(key, this.additive(color, opacity, intensity));
    return this.cache.get(key);
  }

  mesh(geometry, material, position, scale = 1) {
    const mesh = new THREE.Mesh(geometry, material);
    if (position) mesh.position.copy(position);
    mesh.scale.setScalar(scale);
    this.root.add(mesh);
    return mesh;
  }

  particle(mesh, { life = 0.6, velocity, gravity = 0, spin = 0, drag = 0, grow = null, fade = false, ownMaterial = false } = {}) {
    this.particles.push({
      mesh,
      life,
      age: 0,
      velocity: velocity ?? new THREE.Vector3(),
      gravity,
      spin,
      drag,
      grow,
      fade,
      ownMaterial,
      scale: mesh.scale.clone(),
      opacity: mesh.material.opacity,
    });
  }

  /** Фоновая задача на несколько секунд: вернёт false — завершится. */
  task(fn) {
    this.tasks.add(fn);
  }

  update(t, dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        this.#remove(p);
        this.particles.splice(i, 1);
        continue;
      }
      p.velocity.y -= p.gravity * dt;
      if (p.drag) p.velocity.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.mesh.position.addScaledVector(p.velocity, dt);
      if (p.gravity > 0 && p.mesh.position.y < 0.04) {
        p.mesh.position.y = 0.04;
        p.velocity.y *= -0.35;
        p.velocity.multiplyScalar(0.7);
      }
      p.mesh.rotation.x += p.spin * dt;
      p.mesh.rotation.y += p.spin * 0.7 * dt;
      const factor = p.grow === null ? 1 - k * k : 1 + p.grow * ease.outCubic(k);
      p.mesh.scale.copy(p.scale).multiplyScalar(factor);
      if (p.fade) p.mesh.material.opacity = p.opacity * (1 - k);
    }
    for (const task of [...this.tasks]) {
      if (task(t, dt) === false) this.tasks.delete(task);
    }
  }

  #remove(p) {
    p.mesh.removeFromParent();
    if (p.ownMaterial) p.mesh.material.dispose();
  }

  clear() {
    for (const p of this.particles) this.#remove(p);
    this.particles = [];
    this.tasks.clear();
    this.root.clear();
    for (const light of this.lights) light.intensity = 0;
  }

  sparks(position, color, { count = 16, speed = 4.5, size = 0.07, gravity = 9, life = 0.6, geometry = GEO.shard } = {}) {
    for (let i = 0; i < count; i += 1) {
      const velocity = new THREE.Vector3(rand(-1, 1), rand(-0.4, 1.2), rand(-1, 1)).normalize().multiplyScalar(rand(0.4, 1) * speed);
      const mesh = this.mesh(geometry, this.glow(color), position, size * rand(0.6, 1.5));
      this.particle(mesh, { life: life * rand(0.6, 1.3), velocity, gravity, spin: rand(-12, 12) });
    }
  }

  smoke(position, { count = 1, size = 0.22, color = 0x6a6488, life = 0.9, rise = 0.7, spread = 0.2 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const material = mat(color, { transparent: true, opacity: 0.55, depthWrite: false, roughness: 1 });
      const start = position.clone().add(new THREE.Vector3(rand(-spread, spread), rand(-spread, spread), rand(-spread, spread)));
      const mesh = this.mesh(GEO.chunk, material, start, size * rand(0.7, 1.3));
      const velocity = new THREE.Vector3(rand(-0.3, 0.3), rand(0.2, 1) * rise, rand(-0.3, 0.3));
      this.particle(mesh, { life: life * rand(0.8, 1.2), velocity, drag: 0.8, grow: 1.6, fade: true, ownMaterial: true, spin: rand(-1, 1) });
    }
  }

  flash(position, color, intensity = 40, duration = 0.4) {
    const light = this.lights[this.lightIndex];
    this.lightIndex = (this.lightIndex + 1) % this.lights.length;
    light.position.copy(position);
    light.color.set(color);
    tween(duration, (k) => (light.intensity = intensity * (1 - k)), ease.outQuad);
  }

  /** Расширяющееся кольцо: на земле или лицом к камере. */
  ring(position, color, { radius = 2, duration = 0.45, ground = false, geometry = GEO.ring } = {}) {
    const material = this.additive(color, 0.9, 2);
    material.side = THREE.DoubleSide;
    const mesh = this.mesh(geometry, material, position, 0.1);
    if (ground) mesh.rotation.x = -Math.PI / 2;
    else mesh.quaternion.copy(this.stage.camera.quaternion);
    return tween(
      duration,
      (k) => {
        mesh.scale.setScalar(0.15 + radius * k);
        material.opacity = 0.9 * (1 - k);
      },
      ease.outCubic,
    ).then(() => {
      mesh.removeFromParent();
      material.dispose();
    });
  }

  glowBall(position, color, { size = 0.8, duration = 0.35, intensity = 2 } = {}) {
    const material = this.additive(color, 0.85, intensity);
    const mesh = this.mesh(GEO.chunk, material, position, 0.1);
    return tween(
      duration,
      (k) => {
        mesh.scale.setScalar(0.15 + size * k);
        mesh.rotation.y += 0.2;
        material.opacity = 0.85 * (1 - k * k);
      },
      ease.outCubic,
    ).then(() => {
      mesh.removeFromParent();
      material.dispose();
    });
  }

  explosion(position, color = 0xffa040, size = 1) {
    this.glowBall(position, color, { size: 0.62 * size, duration: 0.4, intensity: 1.7 });
    this.glowBall(position, 0xfff2c0, { size: 0.28 * size, duration: 0.2, intensity: 1.4 });
    this.sparks(position, color, { count: Math.round(16 * size), speed: 4 + size * 1.5, size: 0.08 * Math.sqrt(size) });
    this.sparks(position, 0xffe38a, { count: Math.round(8 * size), speed: 6, size: 0.05, life: 0.4 });
    this.smoke(position, { count: Math.round(4 * size), size: 0.2 * size, spread: 0.3 * size });
    this.ring(position, color, { radius: 1.2 * size, duration: 0.35 });
    this.flash(position, color, 26 * size, 0.45);
    this.stage.shake(0.12 * size);
  }

  /** Осколки разбитого щита. */
  shatter(center, color) {
    for (let i = 0; i < 34; i += 1) {
      const dir = new THREE.Vector3(rand(-1, 1), rand(-0.6, 1), rand(-1, 1)).normalize();
      const start = center.clone().addScaledVector(dir, 2);
      const mesh = this.mesh(GEO.shard, this.additive(color, 0.9), start, rand(0.1, 0.22));
      mesh.scale.z *= 0.2;
      this.particle(mesh, { life: rand(0.5, 0.95), velocity: dir.multiplyScalar(rand(1.5, 3.5)), gravity: 6, spin: rand(-8, 8), ownMaterial: true });
    }
    this.flash(center, color, 20, 0.3);
  }

  confetti(center) {
    const colors = [0x3ff2ff, 0xff4fe0, 0xffd54a, 0x7dff8a, 0xff7a3d];
    for (let i = 0; i < 140; i += 1) {
      const mesh = this.mesh(GEO.cube, this.glow(colors[i % colors.length], 1.5), center.clone().add(new THREE.Vector3(rand(-3, 3), rand(1.5, 4), rand(-1.5, 1.5))));
      mesh.scale.set(0.09, 0.02, 0.15);
      this.particle(mesh, { life: rand(2, 3.6), velocity: new THREE.Vector3(rand(-0.6, 0.6), rand(-0.4, 1.4), rand(-0.6, 0.6)), gravity: 0.9, spin: rand(-6, 6), drag: 0.6, grow: 0 });
    }
  }

  /** Тлеющие искры и дым над отключившимся роботом. */
  smolder(getPosition, duration = 4) {
    let age = 0;
    let next = 0;
    this.task((t, dt) => {
      age += dt;
      next -= dt;
      if (next <= 0) {
        next = 0.16;
        const p = getPosition().add(new THREE.Vector3(rand(-0.5, 0.5), rand(-0.6, 0.6), rand(-0.3, 0.3)));
        this.smoke(p, { count: 1, size: 0.16, life: 1.3, rise: 1.2 });
        if (Math.random() > 0.6) this.sparks(p, 0x9fe8ff, { count: 5, speed: 2.2, size: 0.04 });
      }
      return age < duration;
    });
  }

  /** Полёт снаряда по дуге. Объект смоделирован «носом» вверх (+Y). */
  async fly(object, from, to, duration, { arc = 0, side = 0, onStep, easing = ease.linear } = {}) {
    const control = from.clone().lerp(to, 0.5);
    control.y += arc;
    control.z += side;
    const curve = new THREE.QuadraticBezierCurve3(from.clone(), control, to.clone());
    this.root.add(object);
    object.position.copy(from);
    const tangent = new THREE.Vector3();
    await tween(
      duration,
      (k) => {
        curve.getPoint(k, object.position);
        curve.getTangent(k, tangent);
        object.quaternion.setFromUnitVectors(UP, tangent.normalize());
        onStep?.(k, object.position);
      },
      easing,
    );
    object.removeFromParent();
  }

  /** Растягивает цилиндр между двумя точками. */
  stretch(mesh, a, b, radius) {
    const dir = b.clone().sub(a);
    const length = dir.length() || 0.001;
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
    mesh.scale.set(radius, length, radius);
  }

  async beam(from, to, color, { width = 0.14, hold = 0.25, onReach } = {}) {
    const halo = this.mesh(GEO.beam, this.additive(color, 0.55, 2.2));
    const core = this.mesh(GEO.beam, this.glow(0xffffff, 2.4));
    const place = (k, w) => {
      const end = from.clone().lerp(to, k);
      this.stretch(halo, from, end, width * w);
      this.stretch(core, from, end, width * 0.34 * w);
    };
    place(0.01, 1);
    await tween(0.09, (k) => place(Math.max(0.01, k), 1), ease.linear);
    onReach?.();
    await tween(hold, (k) => place(1, 1 + Math.sin(k * 38) * 0.22), ease.linear);
    await tween(0.14, (k) => place(1, 1 - k), ease.linear);
    halo.removeFromParent();
    core.removeFromParent();
    halo.material.dispose();
  }

  /** Ломаная электрическая дуга между точками (обновляется каждые 50 мс). */
  lightning(from, to, color, { duration = 0.5, jag = 0.35, width = 0.028 } = {}) {
    const segments = 7;
    const meshes = Array.from({ length: segments }, () => this.mesh(GEO.beam, this.glow(color, 2.6)));
    let age = 0;
    let next = 0;
    this.task((t, dt) => {
      age += dt;
      next -= dt;
      if (next <= 0) {
        next = 0.05;
        let previous = from;
        for (let i = 0; i < segments; i += 1) {
          const point = from.clone().lerp(to, (i + 1) / segments);
          if (i < segments - 1) point.add(new THREE.Vector3(rand(-jag, jag), rand(-jag, jag), rand(-jag, jag)));
          this.stretch(meshes[i], previous, point, width);
          previous = point;
        }
      }
      if (age >= duration) {
        for (const mesh of meshes) mesh.removeFromParent();
        return false;
      }
      return true;
    });
  }
}
