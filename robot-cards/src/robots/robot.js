import * as THREE from 'three';
import { arms } from './parts/arms.js';
import { heads } from './parts/heads.js';
import { legs } from './parts/legs.js';
import { shoulders } from './parts/shoulders.js';
import { torsos } from './parts/torsos.js';
import { POSES } from './poses.js';
import { Sculptor } from './sculptor.js';

const DEG = Math.PI / 180;
const CHANNELS = Object.keys(POSES.stand);
/** Пружины считаются мелкими шагами: так движение устойчиво при любой частоте кадров. */
const SPRING_STEP = 1 / 120;

const up = new THREE.Vector3(0, 1, 0);
const scratch = {
  hip: new THREE.Vector3(),
  knee: new THREE.Vector3(),
  foot: new THREE.Vector3(),
  down: new THREE.Vector3(),
  forward: new THREE.Vector3(),
  x: new THREE.Vector3(),
  y: new THREE.Vector3(),
  z: new THREE.Vector3(),
  basis: new THREE.Matrix4(),
};

/** Поворачивает кость так, чтобы она шла от from к to, а перёд смотрел по forward. */
function orientBone(bone, from, to, forward) {
  const { x, y, z, basis } = scratch;
  y.subVectors(from, to).normalize();
  x.crossVectors(y, forward).normalize();
  z.crossVectors(x, y);
  bone.position.copy(from);
  bone.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
}

/**
 * Робот на арене: собирает модель из частей, оживляет её и умеет принимать позы.
 *
 * Поза — это набор целей для пружин. Робот сам плавно приходит в неё, а удары и
 * отдача добавляются толчками: robot.kick({ torsoPitch: -300 }).
 */
export class Robot {
  /**
   * mirrored — зеркальная модель для правой стороны арены;
   * aimAngle — на сколько градусов робот отвёрнут от соперника к зрителю.
   */
  constructor(spec, { mirrored = false, aimAngle = 30 } = {}) {
    this.spec = spec;
    this.aimAngle = aimAngle;
    this.random = Math.random() * 10;

    this.solid = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.52,
      metalness: 0.18,
      emissive: '#ffffff',
      emissiveIntensity: 0,
    });
    this.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.eyes = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.glowColor = new THREE.Color(spec.colors.glow);

    this.root = new THREE.Group();
    this.model = new THREE.Group();
    this.model.scale.set(mirrored ? -spec.scale : spec.scale, spec.scale, spec.scale);
    this.root.add(this.model);

    this.anchors = {};
    this.#assemble();

    this.now = Float32Array.from(CHANNELS, (name) => POSES.stand[name]);
    this.goal = Float32Array.from(this.now);
    this.velocity = new Float32Array(CHANNELS.length);
    this.speed = 9;
    this.damping = 0.8;
    this.values = { ...POSES.stand };

    this.offset = new THREE.Vector3();
    this.hop = 0;
    this.flashPower = 0;
    this.spin = 0;
    this.blink = 0;
    this.update(0, 0);
  }

  // ─── Управление ───────────────────────────────────────────────────────────

  /**
   * Перейти в позу. speed — резкость: 6 плавно, 20 мгновенно;
   * damping меньше 1 даёт лёгкую отдачу в конце движения.
   */
  pose(name, { speed = 9, damping = 0.8 } = {}) {
    const pose = { ...POSES.stand, ...POSES[name] };
    CHANNELS.forEach((channel, i) => {
      this.goal[i] = pose[channel];
    });
    this.speed = speed;
    this.damping = damping;
    this.poseName = name;
  }

  /** Толчок: прибавляет скорость суставам, пружины сами вернут их на место. */
  kick(impulse) {
    for (const [channel, value] of Object.entries(impulse)) {
      this.velocity[CHANNELS.indexOf(channel)] += value;
    }
  }

  /** Короткая вспышка на корпусе. */
  flash(color = '#ffffff', power = 1) {
    this.solid.emissive.set(color);
    this.flashPower = power;
  }

  /** Мировые координаты точки: core, head, muzzle, fist, launch, feet. */
  point(name, target = new THREE.Vector3()) {
    const anchor = this.anchors[name] ?? this.anchors.core;
    return anchor.getWorldPosition(target);
  }

  /** Копия предплечья, которая летит сама по себе («Реактивный кулак»). */
  detachForearm() {
    const { forearm } = this;
    this.model.updateWorldMatrix(true, true);
    const flying = forearm.clone();
    forearm.matrixWorld.decompose(flying.position, flying.quaternion, flying.scale);
    forearm.visible = false;
    return flying;
  }

  attachForearm() {
    this.forearm.visible = true;
  }

  dispose() {
    this.root.removeFromParent();
    this.model.traverse((object) => object.geometry?.dispose());
    for (const material of [this.solid, this.glow, this.eyes]) material.dispose();
  }

  // ─── Каждый кадр ──────────────────────────────────────────────────────────

  update(dt, time) {
    this.#stepSprings(dt);
    this.#readChannels(time);
    this.#placeBody();
    this.#placeLegs();

    this.flashPower *= Math.exp(-dt * 9);
    this.solid.emissiveIntensity = this.flashPower;

    this.blink -= dt;
    if (this.blink < -2.5 - Math.sin(this.random + time) * 1.5) this.blink = 0.1;
    const light = this.values.glow;
    this.glow.color.copy(this.glowColor).multiplyScalar(light * (1.3 + Math.sin(time * 2.4 + this.random) * 0.15));
    this.eyes.color.copy(this.glowColor).multiplyScalar(light * (this.blink > 0 ? 0.15 : 1.35));

    if (this.key) {
      this.spin += dt * 1.4 * Math.min(light, 1.6);
      this.key.rotation.z = this.spin;
    }
  }

  #stepSprings(dt) {
    const { now, goal, velocity, speed, damping } = this;
    for (let left = dt; left > 0; left -= SPRING_STEP) {
      const step = Math.min(left, SPRING_STEP);
      for (let i = 0; i < now.length; i++) {
        const pull = speed * speed * (goal[i] - now[i]) - 2 * damping * speed * velocity[i];
        velocity[i] += pull * step;
        now[i] += velocity[i] * step;
      }
    }
  }

  /** Текущие значения суставов плюс дыхание, которое добавляется поверх позы. */
  #readChannels(time) {
    const { values, now } = this;
    CHANNELS.forEach((channel, i) => {
      values[channel] = now[i];
    });
    const t = time + this.random;
    const life = Math.min(1, Math.max(0, values.glow));
    values.lift += Math.sin(t * 2.1) * 0.02 * life;
    values.sway += Math.sin(t * 0.95) * 0.018 * life;
    values.torsoPitch += Math.sin(t * 2.1 + 0.6) * 1.1 * life;
    values.torsoYaw += Math.sin(t * 0.7) * 1.6 * life;
    values.headYaw += Math.sin(t * 0.53) * Math.sin(t * 0.31) * 9 * life;
    values.headPitch += Math.sin(t * 0.83) * 2 * life;
    values.weaponPitch += Math.sin(t * 1.4) * 2 * life;
    values.handPitch += Math.sin(t * 1.4 + 1.2) * 2.4 * life;
    values.handElbow += Math.sin(t * 2.1 + 2) * 1.8 * life;
  }

  #placeBody() {
    const v = this.values;
    const { body, torso, head, weapon, hand } = this.joints;

    this.model.position.copy(this.offset);
    this.model.position.y += this.hop;
    body.position.set(v.sway, this.standHeight + v.lift, v.push);
    body.rotation.set(v.pitch * DEG, v.yaw * this.aimAngle * DEG, v.roll * DEG, 'YXZ');
    torso.rotation.set(v.torsoPitch * DEG, v.torsoYaw * DEG, v.torsoRoll * DEG, 'YXZ');
    head.rotation.set(v.headPitch * DEG, v.headYaw * DEG, 0, 'YXZ');

    // Оружие — справа (−X), поэтому отведение и поворот для него с обратным знаком.
    weapon.shoulder.rotation.set(-v.weaponPitch * DEG, -v.weaponTwist * DEG, -v.weaponSpread * DEG);
    weapon.elbow.rotation.x = -v.weaponElbow * DEG;
    hand.shoulder.rotation.set(-v.handPitch * DEG, v.handTwist * DEG, v.handSpread * DEG);
    hand.elbow.rotation.x = -v.handElbow * DEG;
  }

  /** Стопы стоят на полу, колени сгибаются сами (обратная кинематика двух костей). */
  #placeLegs() {
    const { hip, knee, foot, down, forward } = scratch;
    const { body } = this.joints;
    const v = this.values;
    const leg = this.legSpec;
    body.updateMatrix();

    // Стопы доворачиваются вслед за корпусом и на быстром повороте чуть приподнимаются.
    const turn = v.yaw * this.aimAngle * DEG * 0.75;
    const shuffle = Math.min(0.1, Math.abs(this.velocity[CHANNELS.indexOf('yaw')]) * 0.03);

    for (const [side, bones] of [[1, this.joints.leftLeg], [-1, this.joints.rightLeg]]) {
      hip.set(side * leg.hip, -0.02, 0).applyMatrix4(body.matrix);
      foot.set(side * leg.stance, leg.ankle + (side > 0 ? shuffle : shuffle * 0.3), side * v.stride);
      foot.applyAxisAngle(up, turn);

      down.subVectors(foot, hip);
      const reach = leg.thigh + leg.shin;
      const length = Math.min(down.length(), reach * 0.999);
      down.normalize();

      forward.set(side * 0.22, 0, 1).applyAxisAngle(up, turn);
      forward.addScaledVector(down, -forward.dot(down)).normalize();
      const along = (leg.thigh ** 2 + length ** 2 - leg.shin ** 2) / (2 * length);
      const bend = Math.sqrt(Math.max(0, leg.thigh ** 2 - along ** 2));
      knee.copy(hip).addScaledVector(down, along).addScaledVector(forward, bend);

      orientBone(bones.thigh, hip, knee, forward);
      orientBone(bones.shin, knee, foot, forward);
      bones.foot.position.copy(foot);
      bones.foot.rotation.y = turn + side * 0.2;
    }
  }

  // ─── Сборка ───────────────────────────────────────────────────────────────

  #assemble() {
    const { parts, colors } = this.spec;
    const materials = { solid: this.solid, glow: this.glow };

    const make = (build, { mirror = false, glow = this.glow } = {}) => {
      const sculptor = new Sculptor(colors);
      build(sculptor);
      return sculptor.build({ ...materials, glow, mirror });
    };
    const anchor = (name, parent, [x, y, z]) => {
      const point = new THREE.Object3D();
      point.position.set(x, y, z);
      parent.add(point);
      this.anchors[name] = point;
    };

    const leg = legs[parts.legs];
    const torsoSpec = torsos[parts.torso];
    this.legSpec = leg;
    this.standHeight = (leg.thigh + leg.shin) * 0.965 + leg.ankle;

    // Таз → корпус → голова.
    const body = new THREE.Group();
    body.add(make((s) => leg.buildPelvis(s)));
    const torso = new THREE.Group();
    torso.position.y = 0.14;
    torso.add(make((s) => torsoSpec.build(s)));
    const head = new THREE.Group();
    head.position.set(...torsoSpec.neck);
    head.add(make((s) => heads[parts.head](s), { glow: this.eyes }));
    torso.add(head);
    body.add(torso);
    this.model.add(body);

    if (torsoSpec.key) {
      this.key = make((s) => torsoSpec.buildKey(s));
      this.key.position.set(...torsoSpec.key);
      torso.add(this.key);
    }

    // Руки: оружие справа (−X), свободная рука слева (+X).
    const buildArm = (armName, shoulderName, side) => {
      const arm = arms[armName];
      const pad = shoulders[shoulderName];
      const mirror = side < 0;
      const [x, y, z] = torsoSpec.shoulder;

      const base = new THREE.Group();
      base.position.set(side * x, y, z);
      base.add(make((s) => pad.build(s), { mirror }));
      torso.add(base);

      const shoulder = new THREE.Group();
      shoulder.position.set(side * (x + 0.06), y - 0.05, z);
      shoulder.add(make((s) => arm.buildUpper(s), { mirror }));
      const elbow = new THREE.Group();
      elbow.position.y = -arm.upper;
      const forearm = make((s) => arm.buildLower(s), { mirror });
      elbow.add(forearm);
      shoulder.add(elbow);
      torso.add(shoulder);

      if (arm.muzzle) anchor('muzzle', elbow, arm.muzzle);
      if (arm.fist) anchor('fist', elbow, arm.fist);
      if (pad.launch) anchor('launch', base, [side * pad.launch[0], pad.launch[1], pad.launch[2]]);
      return { shoulder, elbow, forearm };
    };
    const weapon = buildArm(parts.weapon, parts.weaponShoulder, -1);
    const hand = buildArm(parts.hand, parts.handShoulder, 1);
    this.forearm = hand.forearm;

    // Ноги висят не на тазе, а рядом: их положение каждый кадр считает #placeLegs.
    const buildLeg = (side) => {
      const mirror = side < 0;
      const thigh = make((s) => leg.buildThigh(s), { mirror });
      const shin = make((s) => leg.buildShin(s), { mirror });
      const foot = make((s) => leg.buildFoot(s), { mirror });
      this.model.add(thigh, shin, foot);
      return { thigh, shin, foot };
    };

    anchor('core', torso, torsoSpec.core);
    anchor('chest', torso, [0, 0.6, 0]);
    anchor('head', head, [0, 0.35, 0]);
    anchor('feet', this.model, [0, 0.05, 0]);
    // Запасные точки, если у выбранных частей нет своих.
    if (!this.anchors.launch) anchor('launch', torso, [0, torsoSpec.neck[1] + 0.2, -0.3]);
    this.anchors.muzzle ??= this.anchors.fist;
    this.anchors.fist ??= this.anchors.muzzle;
    this.vents = (torsoSpec.vents ?? []).map((position, i) => {
      anchor(`vent${i}`, torso, position);
      return `vent${i}`;
    });

    this.joints = { body, torso, head, weapon, hand, leftLeg: buildLeg(1), rightLeg: buildLeg(-1) };
    /** Общая высота: по ней подбираются щит и надписи над роботом. */
    this.height =
      (this.standHeight + 0.14 + torsoSpec.neck[1] + 0.6) * this.spec.scale;
  }
}
