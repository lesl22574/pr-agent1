import { damp } from '../core/math.js';
import { createDrone } from '../models/vehicles.js';

/** Дрон купола: висит под сводом и подлетает к грядкам, которым пора пить. */
export class Drone {
  constructor({ home, particles }) {
    this.particles = particles;
    this.home = home;
    this.model = createDrone();
    this.group = this.model.group;
    this.group.position.set(home.x, 2.3, home.z);
    this.jobs = [];
    this.spray = 0;
    this.time = Math.random() * 10;
  }

  water(spot) {
    this.jobs.push(spot);
  }

  tick(dt) {
    this.time += dt;
    const { position, rotation } = this.group;
    const [job] = this.jobs;
    const target = job ?? {
      x: this.home.x + Math.sin(this.time * 0.35) * 1.2,
      z: this.home.z + Math.cos(this.time * 0.28) * 1.2,
    };
    const height = job ? 1.75 : 2.35;
    const speed = job ? 7 : 1.6;
    const beforeX = position.x;
    const beforeZ = position.z;
    position.x = damp(position.x, target.x, speed, dt);
    position.z = damp(position.z, target.z, speed, dt);
    position.y = damp(position.y, height + Math.sin(this.time * 2.1) * 0.06, 4, dt);

    const vx = (position.x - beforeX) / Math.max(dt, 1e-3);
    const vz = (position.z - beforeZ) / Math.max(dt, 1e-3);
    rotation.x = damp(rotation.x, vz * 0.09, 8, dt);
    rotation.z = damp(rotation.z, -vx * 0.09, 8, dt);

    if (job && Math.hypot(position.x - job.x, position.z - job.z) < 0.3) {
      this.spray += dt;
      if (Math.random() < dt * 40) {
        this.particles.burst({ x: position.x, y: position.y - 0.25, z: position.z }, {
          count: 2, colors: ['#8fe0f5', '#5cc4ea'], size: [0.025, 0.05], speed: [0.1, 0.5], up: -0.4, gravity: 5, life: [0.35, 0.5], spread: 0.12,
        });
      }
      if (this.spray > 0.55) {
        this.spray = 0;
        this.jobs.shift();
      }
    }
    for (const rotor of this.model.rotors) rotor.rotation.y += dt * 34;
  }
}
