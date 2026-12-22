import * as THREE from 'three';
import { ease, tween, tweenTo, wait } from '../tween.js';
import { buildRobot } from './buildRobot.js';
import { createDodgeRing, createReflectors, createShieldDome, createStatic } from './statusVisuals.js';

const REST = Object.freeze({
  primaryX: -0.12,
  primaryElbow: -0.35,
  offX: -0.1,
  offElbow: -0.3,
  spread: 0.1,
  torsoX: 0,
  torsoY: 0,
  headX: 0,
  hop: 0,
  recoil: 0,
  crouch: 0,
  power: 1,
});

/**
 * Робот на арене: модель, поза (анимируется твинами поверх «дыхания»)
 * и защитные эффекты.
 */
export class RobotView {
  constructor(robot, { side, mirrored = false }) {
    this.side = side;
    this.robot = robot;
    this.model = buildRobot(robot, { mirrored });
    this.parts = this.model.parts;
    this.pose = { ...REST };
    this.phase = side === 'player' ? 0 : 2.1;
    this.flashLevel = 0;

    this.root = new THREE.Group();
    this.root.add(this.model.root);
    this.home = new THREE.Vector3();
    this.facing = 0;

    this.dome = createShieldDome(robot.palette.glow);
    this.reflectors = createReflectors(robot.palette.glow);
    this.dodgeRing = createDodgeRing(robot.palette.glow);
    this.static = createStatic();
    this.root.add(this.dome.root, this.reflectors.root, this.dodgeRing.root, this.static.root);
    this.shieldValue = 0;
  }

  setHome(x, facing) {
    this.home.set(x, 0, 0);
    this.facing = facing;
    this.root.position.copy(this.home);
    this.root.rotation.y = facing;
  }

  update(t) {
    const { pose, parts } = this;
    const alive = pose.power;
    const breathe = Math.sin(t * 2.2 + this.phase);
    parts.body.position.y = 1.3 + breathe * 0.03 * alive - pose.crouch;
    parts.torso.rotation.set(pose.torsoX, pose.torsoY + Math.sin(t * 0.8 + this.phase) * 0.05 * alive, 0);
    parts.head.rotation.set(pose.headX, Math.sin(t * 0.9 + this.phase) * 0.2 * alive, 0);
    const sway = breathe * 0.04 * alive;
    const { primaryArm, offArm, primarySide } = parts;
    primaryArm.shoulder.rotation.set(pose.primaryX + sway, 0, primarySide * pose.spread);
    primaryArm.elbow.rotation.x = pose.primaryElbow;
    offArm.shoulder.rotation.set(pose.offX - sway, 0, -primarySide * pose.spread);
    offArm.elbow.rotation.x = pose.offElbow;
    this.model.root.position.set(0, pose.hop, -pose.recoil);
    parts.core.scale.setScalar(1 + Math.sin(t * 5 + this.phase) * 0.12 * alive);
    parts.core.rotation.y = t * 1.5;

    const { materials } = this.model;
    materials.glow.emissiveIntensity = 0.1 + 1.35 * alive;
    if (this.flashLevel > 0.001) this.flashLevel *= 0.86;
    else this.flashLevel = 0;
    for (const m of [materials.primary, materials.secondary, materials.dark]) {
      m.emissive.setScalar(this.flashLevel);
    }
    for (const flame of parts.flames) {
      if (flame.visible) flame.scale.y = 0.75 + Math.random() * 0.5;
    }

    this.dome.update(t);
    this.reflectors.update(t);
    this.dodgeRing.update(t);
    this.static.update(t);
  }

  // ─── Точки в мировых координатах ────────────────────────────
  worldPoint(object) {
    this.root.updateWorldMatrix(true, true);
    return object.getWorldPosition(new THREE.Vector3());
  }

  muzzle() {
    return this.worldPoint(this.parts.primaryArm.muzzle);
  }

  chest() {
    return this.worldPoint(this.parts.hitPoint);
  }

  above(height = 3.6) {
    return new THREE.Vector3(this.root.position.x, this.root.position.y + height, this.root.position.z);
  }

  forward() {
    return new THREE.Vector3(0, 0, 1).applyQuaternion(this.root.quaternion);
  }

  // ─── Анимации ───────────────────────────────────────────────
  to(values, duration = 0.25, easing = ease.inOut) {
    return tweenTo(this.pose, values, duration, easing);
  }

  relax(duration = 0.35) {
    const { power, ...rest } = REST;
    return this.to(rest, duration);
  }

  /** Поднять оружие в сторону соперника. */
  aim(duration = 0.3) {
    return this.to({ primaryX: -1.45, primaryElbow: -0.12, torsoY: this.parts.primarySide * -0.22 }, duration, ease.outCubic);
  }

  recoil(strength = 1) {
    this.to({ recoil: 0.22 * strength, primaryX: -1.45 - 0.3 * strength }, 0.06).then(() =>
      this.to({ recoil: 0, primaryX: -1.45 }, 0.16, ease.outQuad),
    );
  }

  guard(duration = 0.25) {
    return this.to({ primaryX: -1.1, primaryElbow: -1.5, offX: -1.1, offElbow: -1.5, spread: -0.12, torsoX: 0.08, crouch: 0.1 }, duration, ease.outCubic);
  }

  raiseArms(duration = 0.3) {
    return this.to({ primaryX: -2.7, primaryElbow: -0.3, offX: -2.7, offElbow: -0.3, spread: 0.35, headX: -0.25 }, duration, ease.outBack);
  }

  flash(level = 0.9) {
    this.flashLevel = Math.max(this.flashLevel, level);
  }

  /** Реакция на попадание. */
  hit(strength = 1) {
    this.flash(Math.min(1, 0.55 * strength));
    this.to({ recoil: 0.28 * strength, torsoX: -0.22 * strength, headX: -0.25 * strength }, 0.07).then(() =>
      this.to({ recoil: 0, torsoX: 0, headX: 0 }, 0.3, ease.outBack),
    );
  }

  /** Прыжок в сторону на реактивной тяге. */
  async sidestep() {
    const side = new THREE.Vector3(1, 0, 0).applyQuaternion(this.root.quaternion);
    const offset = side.multiplyScalar(side.z > 0 ? -1.35 : 1.35);
    this.setFlames(true);
    await tween(
      0.22,
      (k) => {
        this.root.position.copy(this.home).addScaledVector(offset, k);
        this.pose.hop = Math.sin((k * Math.PI) / 2) * 0.9;
      },
      ease.outCubic,
    );
    wait(0.45).then(async () => {
      await tween(0.35, (k) => {
        this.root.position.copy(this.home).addScaledVector(offset, 1 - k);
        this.pose.hop = 0.9 * (1 - k);
      });
      this.setFlames(false);
    });
  }

  setFlames(visible) {
    for (const flame of this.parts.flames) flame.visible = visible;
  }

  /** Рывок к сопернику для удара в ближнем бою. */
  async dashTo(point, duration = 0.34) {
    const from = this.root.position.clone();
    const fromY = this.root.rotation.y;
    const dir = point.clone().sub(from).setY(0);
    const destination = point.clone().sub(dir.normalize().multiplyScalar(1.75)).setY(0);
    const angle = Math.atan2(dir.x, dir.z);
    this.setFlames(true);
    await tween(duration, (k) => {
      this.root.position.lerpVectors(from, destination, k);
      this.root.rotation.y = fromY + (angle - fromY) * k;
      this.pose.hop = Math.sin(k * Math.PI) * 0.45;
    });
    this.setFlames(false);
  }

  async dashHome(duration = 0.4) {
    const from = this.root.position.clone();
    const fromY = this.root.rotation.y;
    this.setFlames(true);
    await tween(duration, (k) => {
      this.root.position.lerpVectors(from, this.home, k);
      this.root.rotation.y = fromY + (this.facing - fromY) * k;
      this.pose.hop = Math.sin(k * Math.PI) * 0.6;
    });
    this.setFlames(false);
  }

  async victory() {
    await this.raiseArms(0.4);
    for (let i = 0; i < 3; i += 1) {
      await this.to({ hop: 0.55 }, 0.22, ease.outQuad);
      await this.to({ hop: 0 }, 0.22, ease.inQuad);
    }
  }

  /** Отключение: огни гаснут, робот опускается на колено. */
  powerDown() {
    this.setShield(0);
    this.setReflect(false);
    this.setDodge(false);
    return this.to(
      { power: 0, crouch: 0.55, torsoX: 0.55, headX: 0.55, primaryX: 0.15, primaryElbow: -0.1, offX: 0.15, offElbow: -0.1, spread: 0.22 },
      1.4,
      ease.inOutSine,
    );
  }

  // ─── Защитные эффекты ───────────────────────────────────────
  setShield(value, { broken = false } = {}) {
    const previous = this.shieldValue;
    this.shieldValue = value;
    const { dome } = this;
    const strength = value > 0 ? Math.min(1, 0.55 + value / 40) : 0;
    if (value > 0 && previous <= 0) {
      dome.root.visible = true;
      dome.uniforms.hit.value = 0.6;
      tween(0.35, (k) => dome.root.scale.setScalar(0.4 + 0.6 * k), ease.outBack);
    }
    if (value > 0) {
      const from = dome.uniforms.opacity.value;
      tween(0.25, (k) => (dome.uniforms.opacity.value = from + (strength - from) * k));
    } else if (previous > 0) {
      const from = dome.uniforms.opacity.value;
      const duration = broken ? 0.12 : 0.4;
      tween(duration, (k) => {
        dome.uniforms.opacity.value = from * (1 - k);
        dome.root.scale.setScalar(1 + (broken ? 0.18 : -0.1) * k);
      }).then(() => {
        if (this.shieldValue <= 0) dome.root.visible = false;
      });
    }
  }

  shieldHit() {
    this.dome.uniforms.hit.value = 1;
  }

  setReflect(active) {
    if (active && !this.reflectors.root.visible) {
      this.reflectors.root.visible = true;
      tween(0.3, (k) => this.reflectors.root.scale.set(k, 0.6 + 0.4 * k, k), ease.outBack);
    } else if (!active) {
      this.reflectors.root.visible = false;
    }
  }

  setDodge(active) {
    this.dodgeRing.root.visible = active;
  }

  setStatic(active) {
    this.static.root.visible = active;
  }

  dispose() {
    this.root.traverse((object) => {
      object.geometry?.dispose();
      if (Array.isArray(object.material)) object.material.forEach((m) => m.dispose());
      else object.material?.dispose();
    });
    this.root.removeFromParent();
  }
}
