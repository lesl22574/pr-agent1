/** Простая система частиц из гранёных осколков и клубов дыма. */
import * as THREE from 'three';
import { glowMaterial, flat } from '../materials.js';

export class Particles {
  constructor(scene) {
    this.scene = scene;
    this.items = new Set();
    this.geometries = {
      tetra: new THREE.TetrahedronGeometry(1),
      box: new THREE.BoxGeometry(1, 1, 1),
      ico: new THREE.IcosahedronGeometry(1, 0),
      streak: new THREE.OctahedronGeometry(1, 0).scale(0.35, 1.8, 0.35),
    };
    this.materials = new Map();
  }

  material(color, intensity, lit) {
    const key = `${color}|${intensity}|${lit}`;
    if (!this.materials.has(key)) {
      this.materials.set(key, lit ? flat(color) : glowMaterial(color, intensity));
    }
    return this.materials.get(key);
  }

  /** Всплеск осколков. */
  emit({
    position, color, intensity = 2.2, shape = 'tetra', lit = false, count = 14, speed = 4,
    direction, spread = 1, gravity = 9, drag = 1.6, life = 0.7, size = 0.12, floor = 0.05,
  }) {
    const material = this.material(color, intensity, lit);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.geometries[shape], material);
      mesh.position.copy(position);
      const velocity = new THREE.Vector3().randomDirection().multiplyScalar(spread);
      if (direction) velocity.add(direction);
      velocity.normalize().multiplyScalar(speed * (0.35 + Math.random() * 0.75));
      mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      this.add(mesh, {
        velocity, gravity, drag, floor,
        life: life * (0.6 + Math.random() * 0.6),
        size: size * (0.6 + Math.random() * 0.8),
        spin: (Math.random() - 0.5) * 14,
        align: shape === 'streak',
      });
    }
  }

  /** Клубы low-poly дыма. */
  smoke({ position, color = '#4a4470', count = 4, size = 0.35, life = 1.1, rise = 1.1, spread = 0.45 }) {
    for (let i = 0; i < count; i++) {
      const material = new THREE.MeshStandardMaterial({ color, flatShading: true, transparent: true, opacity: 0.75, depthWrite: false });
      const mesh = new THREE.Mesh(this.geometries.ico, material);
      mesh.position.copy(position).add(new THREE.Vector3().randomDirection().multiplyScalar(spread * Math.random()));
      const velocity = new THREE.Vector3((Math.random() - 0.5) * 0.8, rise * (0.4 + Math.random() * 0.8), (Math.random() - 0.5) * 0.8);
      this.add(mesh, {
        velocity, gravity: 0, drag: 1.2, floor: -Infinity, grow: true,
        life: life * (0.7 + Math.random() * 0.6),
        size: size * (0.6 + Math.random() * 0.8),
        spin: (Math.random() - 0.5) * 2,
        ownMaterial: true,
      });
    }
  }

  add(mesh, data) {
    data.age = 0;
    data.mesh = mesh;
    mesh.scale.setScalar(data.size);
    this.scene.add(mesh);
    this.items.add(data);
  }

  update(dt) {
    const up = new THREE.Vector3(0, 1, 0);
    for (const p of this.items) {
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        this.scene.remove(p.mesh);
        if (p.ownMaterial) p.mesh.material.dispose();
        this.items.delete(p);
        continue;
      }
      p.velocity.y -= p.gravity * dt;
      p.velocity.multiplyScalar(Math.exp(-p.drag * dt));
      p.mesh.position.addScaledVector(p.velocity, dt);
      if (p.mesh.position.y < p.floor) {
        p.mesh.position.y = p.floor;
        p.velocity.y *= -0.4;
      }
      if (p.align) {
        p.mesh.quaternion.setFromUnitVectors(up, p.velocity.clone().normalize());
      } else {
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.y += p.spin * dt * 0.7;
      }
      if (p.grow) {
        p.mesh.scale.setScalar(p.size * (0.5 + 1.3 * Math.sqrt(k)));
        p.mesh.material.opacity = 0.75 * (1 - k) ** 1.5;
      } else {
        p.mesh.scale.setScalar(p.size * Math.max(0, 1 - k * k));
      }
    }
  }
}
