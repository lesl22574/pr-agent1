/** Базовые визуальные эффекты, из которых собираются анимации карт. */
import * as THREE from 'three';
import { Particles } from './particles.js';
import { additiveMaterial, glowMaterial } from '../materials.js';
import { ease } from '../tween.js';

const UP = new THREE.Vector3(0, 1, 0);

export class Fx {
  constructor(stage) {
    this.stage = stage;
    this.scene = stage.scene;
    this.particles = new Particles(stage.scene);
    stage.updaters.add((dt) => this.particles.update(dt));

    // Фиксированный набор источников света: добавление на лету вызывало бы подтормаживания.
    this.lights = Array.from({ length: 3 }, () => {
      const light = new THREE.PointLight('#ffffff', 0, 16, 1.6);
      this.scene.add(light);
      return light;
    });
    this.nextLight = 0;

    this.unit = {
      ico: new THREE.IcosahedronGeometry(1, 1),
      beam: new THREE.CylinderGeometry(1, 1, 1, 7, 1, true).translate(0, 0.5, 0),
      segment: new THREE.CylinderGeometry(1, 1, 1, 4, 1).translate(0, 0.5, 0),
      ring: new THREE.TorusGeometry(1, 0.05, 4, 24),
      hexRing: new THREE.TorusGeometry(1, 0.06, 4, 6),
    };
  }

  run(duration, update, easing) {
    return this.stage.tweens.run(duration, update, easing);
  }

  wait(duration) {
    return this.stage.tweens.wait(duration);
  }

  mesh(geometry, material, position) {
    const mesh = new THREE.Mesh(geometry, material);
    if (position) mesh.position.copy(position);
    this.scene.add(mesh);
    return mesh;
  }

  remove(object) {
    this.scene.remove(object);
    object.traverse?.((child) => child.material?.dispose?.());
  }

  lightFlash(position, color, intensity = 40, duration = 0.45) {
    const light = this.lights[this.nextLight++ % this.lights.length];
    light.position.copy(position);
    light.color.set(color);
    this.run(duration, (k) => {
      light.intensity = intensity * (1 - k);
    });
  }

  flash(position, color, size = 0.8, duration = 0.25) {
    const mesh = this.mesh(this.unit.ico, additiveMaterial(color, 1.3, 0.8), position);
    mesh.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    this.run(duration, (k) => {
      mesh.scale.setScalar(size * (0.35 + 0.65 * k));
      mesh.material.opacity = 0.8 * (1 - k) ** 1.4;
    }, ease.out).then(() => this.remove(mesh));
  }

  /** Расширяющееся кольцо. normal — в какую сторону «смотрит» плоскость кольца. */
  shockwave(position, color, { radius = 2.5, duration = 0.5, normal = UP, hex = false } = {}) {
    const mesh = this.mesh(hex ? this.unit.hexRing : this.unit.ring, additiveMaterial(color, 2, 0.9), position);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize());
    this.run(duration, (k) => {
      mesh.scale.setScalar(0.2 + radius * k);
      mesh.material.opacity = 0.9 * (1 - k);
    }, ease.out).then(() => this.remove(mesh));
  }

  sparks(position, color, count = 14, speed = 5, direction) {
    this.particles.emit({ position, color, count, speed, direction, shape: 'streak', size: 0.09, life: 0.55 });
  }

  explosion(position, color = '#ffa040', scale = 1) {
    this.flash(position, '#fff1c4', 0.55 * scale, 0.18);
    this.flash(position, color, 1.35 * scale, 0.35);
    this.shockwave(position, color, { radius: 1.9 * scale, normal: new THREE.Vector3(0.2, 0.3, 1) });
    this.particles.emit({ position, color, count: Math.round(22 * scale), speed: 7 * scale, size: 0.14 * scale, life: 0.8 });
    this.particles.emit({ position, color: '#ffe38a', count: Math.round(12 * scale), speed: 9 * scale, shape: 'streak', size: 0.1, life: 0.45 });
    this.particles.emit({ position, color: '#3d3f63', lit: true, shape: 'box', count: Math.round(8 * scale), speed: 6, size: 0.12 * scale, life: 1.2 });
    this.particles.smoke({ position, count: Math.round(6 * scale), size: 0.4 * scale });
    this.lightFlash(position, color, 26 * scale);
    this.stage.shake(0.22 * scale);
  }

  orient(mesh, from, to, width) {
    const direction = to.clone().sub(from);
    mesh.position.copy(from);
    mesh.quaternion.setFromUnitVectors(UP, direction.clone().normalize());
    mesh.scale.set(width, direction.length(), width);
  }

  /** Луч: яркая сердцевина и мягкий ореол. */
  async beam(from, to, { color, width = 0.08, duration = 0.45 }) {
    const core = this.mesh(this.unit.beam, glowMaterial('#ffffff', 1.5, { transparent: true }));
    const halo = this.mesh(this.unit.beam, additiveMaterial(color, 1.5, 0.6));
    await this.run(duration, (_, k) => {
      const grow = Math.min(1, k * 7);
      const end = from.clone().lerp(to, grow);
      const fade = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
      const flicker = 1 + Math.sin(k * 90) * 0.18;
      this.orient(core, from, end, width * 0.45 * fade * flicker);
      this.orient(halo, from, end, width * 1.45 * fade * flicker);
      halo.material.opacity = 0.6 * fade;
      core.material.opacity = fade;
    });
    this.remove(core);
    this.remove(halo);
  }

  /** Летящий по траектории объект; хвост — через trail(position). */
  async fly(object, path, duration, { trail, easing = ease.linear, spin = 0 } = {}) {
    this.scene.add(object);
    let trailTimer = 0;
    let previous = path(0);
    await this.run(duration, (k) => {
      const position = path(k);
      const velocity = position.clone().sub(previous);
      object.position.copy(position);
      if (velocity.lengthSq() > 1e-6) {
        object.quaternion.setFromUnitVectors(UP, velocity.normalize());
        if (spin) object.rotateY(spin * k);
      }
      previous = position;
      trailTimer += 1;
      if (trail && trailTimer % 2 === 0) trail(position);
    }, easing);
    this.scene.remove(object);
  }

  /** Квадратичная кривая Безье с «подъёмом» и боковым отклонением. */
  arc(from, to, lift = 1.5, side = 0) {
    const control = from.clone().lerp(to, 0.45).add(new THREE.Vector3(0, lift, side));
    return (t) => {
      const a = from.clone().lerp(control, t);
      const b = control.clone().lerp(to, t);
      return a.lerp(b, t);
    };
  }

  line(from, to) {
    return (t) => from.clone().lerp(to, t);
  }

  /** Ломаная молния, перестраивающаяся несколько раз в секунду. */
  async lightning(from, to, { color, duration = 0.45, segments = 10, jitter = 0.45, width = 0.035 }) {
    const material = glowMaterial(color, 2);
    const pieces = Array.from({ length: segments }, () => this.mesh(this.unit.segment, material));
    let last = -1;
    await this.run(duration, (_, k) => {
      const step = Math.floor(k * duration * 30);
      if (step === last) return;
      last = step;
      let previous = from;
      pieces.forEach((piece, i) => {
        const t = (i + 1) / segments;
        const next = from.clone().lerp(to, t);
        if (i < segments - 1) {
          next.add(new THREE.Vector3().randomDirection().multiplyScalar(jitter * (0.4 + Math.random())));
        }
        this.orient(piece, previous, next, width * (1 - k * 0.6));
        previous = next;
      });
    });
    pieces.forEach((piece) => this.scene.remove(piece));
    material.dispose();
  }
}
