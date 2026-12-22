import * as THREE from 'three';
import { MAP } from '../config/map.js';
import { damp, dampAngle } from '../core/math.js';
import { createRover } from '../models/vehicles.js';

/** Ровер объезжает ферму по кругу, иногда останавливаясь осмотреться. */
export class Rover {
  constructor({ terrain, particles }) {
    this.terrain = terrain;
    this.particles = particles;
    this.model = createRover();
    this.group = this.model.group;
    this.curve = new THREE.CatmullRomCurve3(
      MAP.roverRoute.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
    );
    this.length = this.curve.getLength();
    this.way = this.length * 0.42;
    this.speed = 0;
    this.pause = 0;
    this.joy = 0;
    this.nextStop = 40;
    this.group.rotation.order = 'YXZ';
    this.point = new THREE.Vector3();
    this.ahead = new THREE.Vector3();
    this.tick(0, true);
  }

  /** Остановиться и подпрыгнуть от радости: на ровер нажали. */
  greet() {
    this.pause = 2.6;
    this.joy = 1;
    this.particles.burst({ x: this.group.position.x, y: this.group.position.y + 1.8, z: this.group.position.z }, {
      count: 12, colors: ['#7ff0e6', '#ffd257', '#ffffff'], size: [0.04, 0.08], speed: [0.5, 1.6], up: 1.8, life: [0.6, 1.1], gravity: 2, spread: 0.3, bright: true,
    });
  }

  tick(dt, snap = false) {
    this.joy = Math.max(0, this.joy - dt * 0.8);
    this.nextStop -= dt;
    if (this.nextStop <= 0) {
      this.pause = 5;
      this.nextStop = 35 + Math.random() * 30;
    }
    this.pause -= dt;
    this.speed = damp(this.speed, this.pause > 0 ? 0 : 1.9, 1.6, dt);
    this.way = (this.way + this.speed * dt) % this.length;

    this.curve.getPointAt(this.way / this.length, this.point);
    this.curve.getPointAt(((this.way + 0.8) % this.length) / this.length, this.ahead);
    const { x, z } = this.point;
    const turn = Math.atan2(this.ahead.x - x, this.ahead.z - z);
    const y = this.terrain.heightAt(x, z);
    const front = this.terrain.heightAt(this.ahead.x, this.ahead.z);
    const side = this.terrain.heightAt(x + Math.cos(turn) * 0.7, z - Math.sin(turn) * 0.7);
    const { position, rotation } = this.group;
    const k = snap ? 1000 : 1;
    const hop = Math.abs(Math.sin(this.joy * Math.PI * 3)) * this.joy * 0.45;
    position.set(x, damp(position.y, y + hop, (hop ? 26 : 10) * k, dt || 1), z);
    rotation.y = dampAngle(rotation.y, turn, 6 * k, dt || 1);
    rotation.x = damp(rotation.x, -Math.atan2(front - y, 0.8), 6 * k, dt || 1);
    rotation.z = damp(rotation.z, -Math.atan2(side - y, 0.7), 6 * k, dt || 1);
    for (const wheel of this.model.wheels) wheel.rotation.x += (this.speed * dt) / 0.27;

    if (this.speed > 1 && Math.random() < dt * 9) {
      this.particles.burst({ x: x - Math.sin(turn) * 0.8, y: y + 0.1, z: z - Math.cos(turn) * 0.8 }, {
        count: 2, colors: this.dustColors?.() ?? ['#d98a5c', '#e7a878'], size: [0.07, 0.17], speed: [0.2, 0.7], up: 0.6, life: [0.6, 1.1], gravity: 0.4, spread: 0.35,
      });
    }
  }
}
