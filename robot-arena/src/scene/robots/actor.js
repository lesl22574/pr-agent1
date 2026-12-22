/**
 * «Актёр» — робот на сцене: модель + плавные позы + анимации действий.
 * Новая модель: добавьте builder в BUILDERS и укажите его в robots.js (design).
 */
import * as THREE from 'three';
import { createRobotMaterials, additiveMaterial } from '../materials.js';
import { ease } from '../tween.js';
import { buildTitan } from './titan.js';
import { buildVector } from './vector.js';
import { buildVolt } from './volt.js';

const BUILDERS = { titan: buildTitan, vector: buildVector, volt: buildVolt };

const REST = { weapon: -0.06, off: -0.06, splay: 0.1, lean: 0, twist: 0, headTilt: 0 };

export class RobotActor {
  constructor(stage, robot, { weaponSide = -1 } = {}) {
    this.stage = stage;
    this.robot = robot;
    this.weaponSide = weaponSide;
    this.root = new THREE.Group(); // место и поворот на арене
    this.body = new THREE.Group(); // смещения при действиях
    this.root.add(this.body);
    this.materials = createRobotMaterials(robot.palette);
    this.model = BUILDERS[robot.design](this.materials, weaponSide, robot.palette);
    this.body.add(this.model.group);

    this.pose = { ...REST };
    this.target = { ...REST };
    this.poseSpeed = 9;
    this.flashColor = new THREE.Color();
    this.flashPower = 0;
    this.seed = Math.random() * 10;
    this.dead = false;
    this.debris = [];

    this.update = this.update.bind(this);
    stage.scene.add(this.root);
    stage.updaters.add(this.update);
  }

  get radius() {
    return this.model.radius;
  }

  get height() {
    return this.model.height;
  }

  center() {
    this.root.updateWorldMatrix(true, true);
    return this.body.localToWorld(new THREE.Vector3(0, this.height * 0.62, 0));
  }

  top() {
    this.root.updateWorldMatrix(true, false);
    return this.root.localToWorld(new THREE.Vector3(0, this.height + 0.45, 0));
  }

  muzzle() {
    this.root.updateWorldMatrix(true, true);
    return this.model.muzzle.getWorldPosition(new THREE.Vector3());
  }

  core() {
    this.root.updateWorldMatrix(true, true);
    return this.model.core.getWorldPosition(new THREE.Vector3());
  }

  update(dt, t) {
    const time = t + this.seed;
    if (!this.dead) {
      this.model.idle?.(time);
      const k = 1 - Math.exp(-dt * this.poseSpeed);
      for (const key of Object.keys(REST)) this.pose[key] += (this.target[key] - this.pose[key]) * k;

      const { weaponArm, offArm, torso, head } = this.model;
      const breathe = Math.sin(time * 2) * 0.012;
      torso.position.y += (breathe - (torso.userData.breathe ?? 0));
      torso.userData.breathe = breathe;
      head.position.y += (breathe * 1.4 - (head.userData.breathe ?? 0));
      head.userData.breathe = breathe * 1.4;

      const sway = Math.sin(time * 1.7) * 0.05;
      weaponArm.rotation.x = this.pose.weapon + sway * (1 - Math.min(1, -this.pose.weapon));
      offArm.rotation.x = this.pose.off - sway * (1 - Math.min(1, -this.pose.off));
      weaponArm.rotation.z = this.weaponSide * this.pose.splay;
      offArm.rotation.z = -this.weaponSide * this.pose.splay;
      torso.rotation.y = this.pose.twist * this.weaponSide + Math.sin(time * 0.7) * 0.04;
      head.rotation.y = Math.sin(time * 0.53) * 0.18;
      head.rotation.x = this.pose.headTilt;
      this.model.group.rotation.x = this.pose.lean;
    }

    if (this.flashPower > 0) {
      this.flashPower *= Math.exp(-dt * 8);
      if (this.flashPower < 0.01) this.flashPower = 0;
      for (const name of ['primary', 'secondary', 'dark', 'metal']) {
        this.materials[name].emissive.copy(this.flashColor).multiplyScalar(this.flashPower);
      }
    }
  }

  setPose(changes, speed = 9) {
    this.poseSpeed = speed;
    Object.assign(this.target, changes);
  }

  relax() {
    if (!this.dead) this.setPose(REST, 6);
  }

  /** Поднять орудие в сторону соперника. */
  async aim() {
    this.setPose({ weapon: -Math.PI / 2, off: -0.45, twist: 0.12, lean: 0.04 }, 14);
    await this.stage.tweens.wait(0.26);
  }

  async raise(amount = 1.9) {
    this.setPose({ weapon: -amount, off: -amount, splay: 0.45, headTilt: -0.15 }, 11);
    await this.stage.tweens.wait(0.22);
  }

  flash(color = '#ffffff', power = 1) {
    this.flashColor.set(color);
    this.flashPower = Math.max(this.flashPower, power);
  }

  recoil(strength = 0.25) {
    if (this.dead) return;
    this.pose.weapon += 0.18;
    this.stage.tweens.run(0.22, (_, k) => {
      this.body.position.z = -strength * Math.sin(Math.PI * k);
    });
  }

  hit(power = 1) {
    if (this.dead) return;
    this.flash('#ff5a45', Math.min(0.65, 0.2 + power * 0.3));
    this.pose.lean -= 0.12 * power;
    this.pose.headTilt -= 0.2 * power;
    this.stage.tweens.run(0.34, (_, k) => {
      this.body.position.x = Math.sin(k * 38) * 0.14 * power * (1 - k);
      this.body.position.z = -0.3 * power * Math.sin(Math.PI * k);
    });
  }

  /** Полупрозрачная копия — след при уклонении. */
  ghost(color = this.robot.palette.glow, duration = 0.55) {
    this.root.updateWorldMatrix(true, true);
    const clone = this.model.group.clone(true);
    const material = additiveMaterial(color, 0.9, 0.22);
    clone.traverse((object) => {
      if (object.isMesh) {
        object.material = material;
        object.castShadow = false;
        object.receiveShadow = false;
      }
    });
    this.body.getWorldPosition(clone.position);
    this.body.getWorldQuaternion(clone.quaternion);
    this.stage.scene.add(clone);
    this.stage.tweens
      .run(duration, (k) => {
        material.opacity = 0.22 * (1 - k);
        clone.scale.setScalar(1 + k * 0.08);
      })
      .then(() => {
        this.stage.scene.remove(clone);
        material.dispose();
      });
  }

  dodge() {
    if (this.dead) return;
    this.ghost();
    const direction = this.weaponSide; // шаг в сторону камеры или от неё
    this.stage.tweens.run(0.7, (_, k) => {
      const s = Math.sin(Math.PI * Math.min(1, k * 1.15));
      this.body.position.x = direction * 1.7 * s;
      this.body.position.y = 0.35 * s;
    });
  }

  /**
   * Рывок к точке goal (мировые координаты), не доходя до неё gap.
   * onContact вызывается в момент удара.
   */
  async dash(goal, gap, onContact) {
    const { tweens } = this.stage;
    this.root.updateWorldMatrix(true, false);
    const destination = goal.clone().setY(this.root.position.y);
    destination.addScaledVector(destination.clone().sub(this.root.position).normalize(), -gap);
    const step = this.root.worldToLocal(destination); // смещение корпуса в осях робота
    const heading = Math.atan2(step.x, step.z); // разворот лицом к цели
    const place = (k, hop) => this.body.position.set(step.x * k, Math.sin(Math.PI * k) * hop, step.z * k);

    this.setPose({ weapon: 0.5, off: 0.7, lean: 0.12 }, 12);
    await tweens.run(0.18, (k) => (this.body.rotation.y = heading * k));
    await tweens.run(0.26, (k) => place(k, 0.5), ease.in);
    this.setPose({ weapon: -1.7, off: -1.2, lean: 0.18 }, 30);
    this.ghost();
    onContact?.();
    await tweens.wait(0.16);
    this.relax();
    await tweens.run(0.42, (k) => {
      place(1 - k, 0.8);
      this.body.rotation.y = heading * (1 - k);
    }, ease.inOut);
  }

  async victory() {
    this.setPose({ weapon: -2.85, off: -2.6, splay: 0.35, headTilt: -0.25, lean: -0.04 }, 6);
    for (let i = 0; i < 3; i++) {
      await this.stage.tweens.run(0.45, (_, k) => {
        this.body.position.y = Math.sin(Math.PI * k) * 0.55;
      });
    }
  }

  /** Робот разваливается на детали. */
  destroy() {
    if (this.dead) return;
    this.dead = true;
    const scene = this.stage.scene;
    this.root.updateWorldMatrix(true, true);
    const center = this.center();
    const meshes = [];
    this.model.group.traverse((object) => object.isMesh && meshes.push(object));
    for (const mesh of meshes) {
      scene.attach(mesh);
      const away = mesh.position.clone().sub(center);
      away.y = 0;
      away.normalize().multiplyScalar(0.8 + Math.random() * 2.6);
      mesh.userData.velocity = away.setY(1.5 + Math.random() * 5);
      mesh.userData.spin = new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
      mesh.geometry.computeBoundingSphere();
      mesh.userData.floor = Math.min(0.45, mesh.geometry.boundingSphere.radius * 0.55);
      this.debris.push(mesh);
    }
    this.materials.glow.emissiveIntensity = 0.4;

    let age = 0;
    const fall = (dt) => {
      age += dt;
      for (const mesh of this.debris) {
        const v = mesh.userData.velocity;
        v.y -= 12 * dt;
        mesh.position.addScaledVector(v, dt);
        const floor = mesh.userData.floor;
        if (mesh.position.y < floor) {
          mesh.position.y = floor;
          v.y = Math.abs(v.y) * 0.3;
          v.x *= 0.6;
          v.z *= 0.6;
          mesh.userData.spin.multiplyScalar(0.55);
        }
        const spin = mesh.userData.spin;
        mesh.rotation.x += spin.x * dt;
        mesh.rotation.y += spin.y * dt;
        mesh.rotation.z += spin.z * dt;
      }
      if (age > 4) this.stage.updaters.delete(fall);
    };
    this.fall = fall;
    this.stage.updaters.add(fall);
  }

  dispose() {
    this.stage.updaters.delete(this.update);
    if (this.fall) this.stage.updaters.delete(this.fall);
    const geometries = new Set();
    this.root.traverse((object) => object.geometry && geometries.add(object.geometry));
    this.debris.forEach((mesh) => {
      geometries.add(mesh.geometry);
      this.stage.scene.remove(mesh);
    });
    this.debris = [];
    this.stage.scene.remove(this.root);
    geometries.forEach((g) => g.dispose());
    Object.values(this.materials).forEach((m) => m.dispose());
  }
}
