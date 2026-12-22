import * as THREE from 'three';
import { ease, tween, wait } from '../tween.js';
import { box, cone, cyl, mat, rbox } from '../geometry.js';
import { GEO } from './particles.js';

/**
 * 3D-эффекты карт. Ключ совпадает с полем `fx` карты.
 *
 * Атакующий эффект получает { fx, source, target, hits, dodged, impact(i), sound }
 * и обязан вызвать impact(i) для каждого элемента hits.
 * Защитный эффект получает { fx, source, apply(), sound } и вызывает apply() один раз.
 */

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rand = (a, b) => a + Math.random() * (b - a);

/** Точка на поверхности купола щита по пути от стрелка к цели. */
function domePoint(from, target, goal) {
  const center = target.root.position.clone().add(v3(0, 1.75, 0));
  const dir = goal.clone().sub(from).normalize();
  const oc = from.clone().sub(center);
  const b = oc.dot(dir);
  const c = oc.lengthSq() - 2.02 ** 2;
  const d = b * b - c;
  if (d < 0) return goal;
  return from.clone().addScaledVector(dir, Math.max(0, -b - Math.sqrt(d)));
}

/**
 * Куда лететь выстрелу: щит останавливает его на куполе,
 * а при уклонении он проносится мимо.
 */
function aimAt(ctx, from, hit, chest, jitter = 0.18) {
  const goal = chest.clone().add(v3(rand(-jitter, jitter), rand(-jitter, jitter), rand(-jitter, jitter)));
  if (ctx.dodged) return from.clone().lerp(goal, 1.5);
  if (hit && hit.hpLoss === 0 && hit.absorbed > 0) return domePoint(from, ctx.target, goal);
  return goal;
}

function beginAttack(ctx) {
  const chest = ctx.target.chest();
  if (ctx.dodged) {
    ctx.sound.play('dodge');
    ctx.target.sidestep();
  }
  return chest;
}

function strike(ctx, i, point, color, size) {
  if (!ctx.dodged) {
    const hit = ctx.hits[i];
    if (hit.absorbed > 0) {
      ctx.target.shieldHit();
      ctx.sound.play('block');
    }
    ctx.fx.explosion(point, color, size);
  }
  ctx.impact(i);
}

function projectileMesh(fx, color, length = 0.6, radius = 0.09) {
  const bolt = new THREE.Group();
  const core = new THREE.Mesh(GEO.chunk, fx.glow(0xffffff, 2.2));
  core.scale.set(radius * 0.6, length * 0.45, radius * 0.6);
  const halo = new THREE.Mesh(GEO.chunk, fx.sharedAdditive(color, 0.75, 2.4));
  halo.scale.set(radius, length * 0.55, radius);
  bolt.add(halo, core);
  return bolt;
}

// Детали ракет и бура создаются один раз и переиспользуются.
const ROCKET = {
  body: cyl(0.09, 0.09, 0.42, 7),
  nose: cone(0.09, 0.18, 7),
  fin: box(0.02, 0.16, 0.13),
  flame: cone(0.08, 0.36, 6),
  bodyMat: mat(0xdfe6f5, { metalness: 0.4 }),
  redMat: mat(0xff4a3a),
};
const DRILL = {
  bit: cone(0.2, 0.75, 6),
  rings: [0, 1, 2].map((i) => new THREE.TorusGeometry(0.19 - i * 0.05, 0.028, 4, 6)),
  metal: mat(0xc9d2e8, { metalness: 0.8, roughness: 0.25 }),
};

function rocketMesh(fx) {
  const rocket = new THREE.Group();
  const body = new THREE.Mesh(ROCKET.body, ROCKET.bodyMat);
  const nose = new THREE.Mesh(ROCKET.nose, ROCKET.redMat);
  nose.position.y = 0.3;
  rocket.add(body, nose);
  for (let i = 0; i < 3; i += 1) {
    const fin = new THREE.Mesh(ROCKET.fin, ROCKET.redMat);
    const a = (i / 3) * Math.PI * 2;
    fin.position.set(Math.sin(a) * 0.11, -0.16, Math.cos(a) * 0.11);
    fin.rotation.y = a;
    rocket.add(fin);
  }
  const flame = new THREE.Mesh(ROCKET.flame, fx.glow(0xffa033, 3));
  flame.position.y = -0.38;
  flame.rotation.x = Math.PI;
  rocket.add(flame);
  return rocket;
}

// ─── Атака ────────────────────────────────────────────────────

async function laser(ctx) {
  const { fx, source, hits, sound } = ctx;
  const color = 0xff2d55;
  await source.aim();
  const from = source.muzzle();
  fx.glowBall(from, color, { size: 0.35, duration: 0.3 });
  await wait(0.18);
  const to = aimAt(ctx, from, hits[0], beginAttack(ctx), 0.08);
  sound.play('laser');
  source.recoil(0.6);
  await fx.beam(from, to, color, {
    onReach: () => {
      if (!ctx.dodged) fx.sparks(to, 0xffb0c0, { count: 18, speed: 3.5 });
      strike(ctx, 0, to, color, 0.75);
    },
  });
  await source.relax();
}

async function blaster(ctx) {
  const { fx, source, hits, sound } = ctx;
  const color = 0x3ff2ff;
  await source.aim();
  const chest = beginAttack(ctx);
  const flights = [];
  for (let i = 0; i < hits.length; i += 1) {
    const from = source.muzzle();
    const to = aimAt(ctx, from, hits[i], chest, 0.3);
    sound.play('blaster');
    source.recoil(0.5);
    fx.flash(from, color, 10, 0.15);
    flights.push(fx.fly(projectileMesh(fx, color, 0.7, 0.11), from, to, 0.24).then(() => strike(ctx, i, to, color, 0.55)));
    await wait(0.19);
  }
  await Promise.all(flights);
  await source.relax();
}

async function rockets(ctx) {
  const { fx, source, hits, sound } = ctx;
  await source.to({ torsoX: -0.14, primaryX: -0.6, offX: -0.6 }, 0.22);
  const chest = beginAttack(ctx);
  const flights = [];
  for (let i = 0; i < hits.length; i += 1) {
    const shoulder = i % 2 === 0 ? source.parts.primaryArm.shoulder : source.parts.offArm.shoulder;
    const from = source.worldPoint(shoulder).add(v3(0, 0.45, 0));
    const to = aimAt(ctx, from, hits[i], chest, 0.35);
    const rocket = rocketMesh(fx);
    let puff = 0;
    sound.play('rocket');
    fx.smoke(from, { count: 3, size: 0.14, life: 0.6 });
    flights.push(
      fx
        .fly(rocket, from, to, 0.72, {
          arc: 3.2 - i * 0.5,
          side: (i - 1) * 2.2,
          easing: ease.inQuad,
          onStep: (k, position) => {
            if (k > puff) {
              puff += 0.07;
              fx.smoke(position, { count: 1, size: 0.09, life: 0.55, rise: 0.2, spread: 0.02, color: 0x9a94b8 });
            }
          },
        })
        .then(() => {
          sound.play('explosion');
          strike(ctx, i, to, 0xff9a30, 0.8);
        }),
    );
    await wait(0.2);
  }
  await source.relax(0.25);
  await Promise.all(flights);
}

async function plasma(ctx) {
  const { fx, source, hits, sound, stage } = ctx;
  const color = 0x7a5cff;
  await source.aim(0.35);
  await source.to({ offX: -1.2, offElbow: -0.6 }, 0.2);
  sound.play('plasma');
  const from = source.muzzle().addScaledVector(source.forward(), 0.3);
  const orb = new THREE.Group();
  const inner = new THREE.Mesh(GEO.chunk, fx.glow(0xf0e6ff, 2.4));
  inner.scale.setScalar(0.6);
  const outer = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), fx.additive(color, 0.55, 2.6));
  const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 0), fx.additive(0xff6ff0, 0.8, 2));
  wire.material.wireframe = true;
  orb.add(inner, outer, wire);
  orb.position.copy(from);
  fx.root.add(orb);
  await tween(0.7, (k) => {
    orb.scale.setScalar(0.05 + 0.42 * k + Math.sin(k * 30) * 0.02);
    wire.rotation.set(k * 6, k * 9, 0);
    if (Math.random() < 0.5) {
      const p = from.clone().add(v3(rand(-1, 1), rand(-1, 1), rand(-1, 1)));
      const mesh = fx.mesh(GEO.shard, fx.glow(color), p, 0.05);
      fx.particle(mesh, { life: 0.22, velocity: from.clone().sub(p).multiplyScalar(4.2) });
    }
  });
  const to = aimAt(ctx, from, hits[0], beginAttack(ctx), 0.05);
  source.recoil(1.6);
  await fx.fly(orb, from, to, 0.36, {
    easing: ease.inQuad,
    onStep: (k, position) => {
      orb.rotateY(0.3);
      fx.sparks(position, color, { count: 2, speed: 1, size: 0.06, gravity: 0, life: 0.3 });
    },
  });
  outer.geometry.dispose();
  outer.material.dispose();
  wire.geometry.dispose();
  wire.material.dispose();
  if (!ctx.dodged) {
    sound.play('explosion');
    fx.explosion(to, color, 1.8);
    fx.glowBall(to, 0xff6ff0, { size: 1.6, duration: 0.5 });
    fx.ring(ctx.target.root.position.clone().add(v3(0, 0.08, 0)), color, { radius: 3.4, duration: 0.7, ground: true });
    stage.shake(0.55);
  }
  strike(ctx, 0, to, color, 0.6);
  await wait(0.2);
  await source.relax();
}

async function hammer(ctx) {
  const { fx, source, target, sound, stage, hits } = ctx;
  await source.to({ crouch: 0.2, torsoX: 0.15 }, 0.15);
  const goal = target.root.position.clone();
  if (ctx.dodged) target.sidestep();
  sound.play('dodge');
  await source.dashTo(goal);
  await source.to({ primaryX: -3.0, primaryElbow: -0.5, crouch: 0, torsoX: -0.2 }, 0.22, ease.outCubic);
  await source.to({ primaryX: -0.9, primaryElbow: -0.2, torsoX: 0.35, crouch: 0.15 }, 0.1, ease.inCubic);
  sound.play('hammer');
  const blocked = hits[0] && hits[0].hpLoss === 0;
  const point = ctx.dodged
    ? goal.clone().add(v3(0, 0.3, 0))
    : blocked
      ? domePoint(source.chest(), target, target.chest())
      : target.chest();
  if (ctx.dodged) {
    fx.ring(point, 0xffa040, { radius: 1.6, ground: true });
    fx.smoke(point, { count: 8, size: 0.25, spread: 0.6 });
  } else {
    fx.ring(goal.clone().add(v3(0, 0.08, 0)), 0xffc060, { radius: 2.6, duration: 0.5, ground: true, geometry: GEO.hexRing });
    stage.shake(0.4);
  }
  strike(ctx, 0, point, 0xffa030, 1.0);
  await wait(0.22);
  await Promise.all([source.dashHome(), source.relax(0.4)]);
}

async function drill(ctx) {
  const { fx, source, target, hits, sound } = ctx;
  const color = 0xffd23f;
  await source.aim();
  const from = source.muzzle();
  const chest = beginAttack(ctx);
  const to = ctx.dodged ? from.clone().lerp(chest, 1.5) : chest;
  const bit = new THREE.Group();
  const spinner = new THREE.Group();
  spinner.add(new THREE.Mesh(DRILL.bit, DRILL.metal));
  for (let i = 0; i < 3; i += 1) {
    const ring = new THREE.Mesh(DRILL.rings[i], fx.glow(color, 2));
    ring.position.y = -0.22 + i * 0.2;
    ring.rotation.x = Math.PI / 2 + 0.2;
    spinner.add(ring);
  }
  bit.add(spinner);
  sound.play('drill');
  source.recoil(1);
  let pierced = false;
  await fx.fly(bit, from, to, 0.55, {
    easing: ease.inQuad,
    onStep: (k, position) => {
      spinner.rotation.y += 0.9;
      if (Math.random() < 0.6) fx.sparks(position, color, { count: 1, speed: 1.5, size: 0.05, life: 0.3 });
      const center = target.root.position.clone().add(v3(0, 1.75, 0));
      if (!pierced && !ctx.dodged && target.shieldValue > 0 && position.distanceTo(center) < 2.05) {
        pierced = true;
        target.shieldHit();
        fx.ring(position.clone(), color, { radius: 0.9, duration: 0.3, geometry: GEO.hexRing });
      }
    },
  });
  if (!ctx.dodged) fx.sparks(to, color, { count: 30, speed: 6 });
  if (hits.length) strike(ctx, 0, to, color, 0.8);
  await source.relax();
}

async function emp(ctx) {
  const { fx, source, target, sound, stage } = ctx;
  const color = 0x45c8ff;
  await source.guard();
  await source.raiseArms(0.3);
  sound.play('emp');
  const chest = beginAttack(ctx);
  const start = source.chest();
  const end = ctx.dodged ? start.clone().lerp(chest, 1.5) : chest;
  const direction = end.clone().sub(start).normalize();
  // Кольца летят к цели, слегка развёрнутые к камере, чтобы читаться объёмно.
  const facing = direction.clone().add(v3(0, 0.25, 1.1)).normalize();
  fx.ring(source.root.position.clone().add(v3(0, 0.1, 0)), color, { radius: 7.5, duration: 0.7, ground: true });
  const rings = [0, 1, 2].map((i) => {
    const mesh = fx.mesh(new THREE.TorusGeometry(1, 0.06, 4, 8), fx.additive(color, 0.9, 2.4), start, 0.1);
    mesh.quaternion.setFromUnitVectors(v3(0, 0, 1), facing);
    return wait(i * 0.12)
      .then(() =>
        tween(0.45, (k) => {
          mesh.position.lerpVectors(start, end, k);
          mesh.scale.setScalar(0.2 + 1.2 * k);
          mesh.rotateZ(0.15);
          mesh.material.opacity = 0.9 * (1 - k * 0.6);
        }, ease.inQuad),
      )
      .then(() => {
        mesh.removeFromParent();
        mesh.material.dispose();
        mesh.geometry.dispose();
      });
  });
  await Promise.all(rings);
  if (!ctx.dodged) {
    for (let i = 0; i < 5; i += 1) {
      const a = chest.clone().add(v3(rand(-1, 1), rand(-1.6, 1.2), rand(-0.6, 0.6)));
      const b = chest.clone().add(v3(rand(-1, 1), rand(-1.6, 1.2), rand(-0.6, 0.6)));
      fx.lightning(a, b, color, { duration: 0.6 });
    }
    fx.lightning(source.chest(), chest, 0xbfefff, { duration: 0.3, jag: 0.5 });
    target.flash(0.5);
    stage.shake(0.2);
  }
  strike(ctx, 0, chest, color, 0.6);
  await wait(0.25);
  await source.relax();
}

// ─── Защита ───────────────────────────────────────────────────

async function shield(ctx) {
  const { fx, source, sound } = ctx;
  const color = source.robot.palette.glow;
  sound.play('shield');
  source.guard();
  const center = source.root.position.clone().add(v3(0, 1.75, 0));
  const pieces = Array.from({ length: 18 }, () => {
    const dir = v3(rand(-1, 1), rand(-0.7, 1), rand(-1, 1)).normalize();
    const material = fx.additive(color, 0.8, 2);
    const hex = fx.mesh(GEO.hex, material, center.clone().addScaledVector(dir, 4), 0.22);
    hex.lookAt(center);
    hex.rotateX(Math.PI / 2);
    return tween(rand(0.3, 0.5), (k) => {
      hex.position.copy(center).addScaledVector(dir, 4 - 2 * k);
      material.opacity = 0.25 + 0.6 * k;
    }, ease.outCubic).then(() => {
      hex.removeFromParent();
      material.dispose();
    });
  });
  await Promise.all(pieces);
  ctx.apply();
  fx.ring(source.root.position.clone().add(v3(0, 0.08, 0)), color, { radius: 2.3, ground: true });
  fx.flash(center, color, 12, 0.4);
  await wait(0.2);
  await source.relax();
}

async function armor(ctx) {
  const { fx, source, sound } = ctx;
  sound.play('armor');
  source.guard();
  const center = source.chest();
  const plateMat = mat(source.robot.palette.secondary, { metalness: 0.6, roughness: 0.35, emissive: source.robot.palette.glow, emissiveIntensity: 0.25 });
  const plates = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    const height = (i % 3) * 0.55 - 0.7;
    const start = center.clone().add(v3(Math.cos(a) * 3.2, height + 1.2, Math.sin(a) * 3.2));
    const end = center.clone().add(v3(Math.cos(a) * 1.0, height, Math.sin(a) * 0.85));
    const plate = fx.mesh(rbox(0.56, 0.62, 0.1, 0.03), plateMat, start);
    return wait(i * 0.03)
      .then(() =>
        tween(0.38, (k) => {
          plate.position.lerpVectors(start, end, k);
          plate.lookAt(center);
          plate.rotateZ((1 - k) * 5);
        }, ease.outBack),
      )
      .then(() => plate);
  });
  const placed = await Promise.all(plates);
  ctx.apply();
  sound.play('block');
  fx.sparks(center, 0xffe2a0, { count: 24, speed: 4 });
  fx.stage.shake(0.12);
  await wait(0.3);
  await tween(0.25, (k) => placed.forEach((plate) => plate.scale.setScalar(1 - k)));
  placed.forEach((plate) => {
    plate.removeFromParent();
    plate.geometry.dispose();
  });
  plateMat.dispose();
  await source.relax();
}

async function reflector(ctx) {
  const { fx, source, sound } = ctx;
  const color = source.robot.palette.glow;
  sound.play('reflect');
  await source.guard();
  ctx.apply();
  const front = source.chest().addScaledVector(source.forward(), 0.9);
  fx.ring(front, color, { radius: 1.6, duration: 0.5, geometry: GEO.hexRing });
  fx.sparks(front, 0xffffff, { count: 16, speed: 2.5, gravity: 1, size: 0.05 });
  await wait(0.45);
  await source.relax();
}

async function dodge(ctx) {
  const { fx, source, sound } = ctx;
  const color = source.robot.palette.glow;
  sound.play('dodge');
  source.setFlames(true);
  const base = source.root.position.clone().add(v3(0, 0.1, 0));
  fx.ring(base, color, { radius: 1.8, ground: true });
  fx.smoke(base, { count: 8, size: 0.2, spread: 0.7, rise: 0.5 });
  await source.to({ hop: 0.7, primaryX: 0.4, offX: 0.4, torsoX: 0.25 }, 0.3, ease.outCubic);
  ctx.apply();
  fx.ring(base, color, { radius: 1.4, ground: true });
  await source.to({ hop: 0 }, 0.28, ease.inQuad);
  source.setFlames(false);
  await source.relax(0.2);
}

async function repair(ctx) {
  const { fx, source, sound } = ctx;
  const color = 0x4dff9a;
  sound.play('repair');
  source.to({ primaryX: -0.7, primaryElbow: -1.2, offX: -0.7, offElbow: -1.2, spread: 0.3 }, 0.3);
  const origin = source.root.position.clone();
  const material = fx.glow(color, 1.8);
  for (let i = 0; i < 26; i += 1) {
    const a = i * 0.9;
    const start = origin.clone().add(v3(Math.cos(a) * 1.2, 0.2 + (i % 5) * 0.3, Math.sin(a) * 1.0));
    const plus = new THREE.Group();
    const h = new THREE.Mesh(GEO.cube, material);
    h.scale.set(0.2, 0.065, 0.065);
    const w = new THREE.Mesh(GEO.cube, material);
    w.scale.set(0.065, 0.2, 0.065);
    plus.add(h, w);
    plus.position.copy(start);
    fx.root.add(plus);
    wait(i * 0.028).then(() =>
      tween(0.85, (k) => {
        const angle = a + k * 2.6;
        const radius = 1.2 * (1 - k * 0.55);
        plus.position.set(origin.x + Math.cos(angle) * radius, start.y + k * 2, origin.z + Math.sin(angle) * radius * 0.8);
        plus.scale.setScalar(Math.sin(k * Math.PI) * 1.1 + 0.05);
      }).then(() => plus.removeFromParent()),
    );
  }
  await wait(0.55);
  ctx.apply();
  source.flash(0.25);
  fx.ring(origin.clone().add(v3(0, 0.08, 0)), color, { radius: 2, ground: true });
  fx.flash(source.chest(), color, 14, 0.6);
  await wait(0.6);
  await source.relax();
}

/** Ответный луч зеркального щита: owner отражает урон в attacker. */
export async function reflectBack({ fx, owner, attacker, event, apply, sound }) {
  const color = owner.robot.palette.glow;
  const from = owner.chest().addScaledVector(owner.forward(), 1.1);
  let to = attacker.chest();
  if (event.hpLoss === 0 && event.absorbed > 0) to = domePoint(from, attacker, to);
  sound.play('reflect');
  fx.glowBall(from, color, { size: 0.6, duration: 0.3 });
  fx.ring(from, color, { radius: 1.1, duration: 0.35, geometry: GEO.hexRing });
  await fx.beam(from, to, color, {
    width: 0.11,
    hold: 0.18,
    onReach: () => {
      fx.explosion(to, color, 0.7);
      if (event.absorbed > 0) attacker.shieldHit();
      apply();
    },
  });
}

export const CARD_FX = { laser, blaster, rockets, plasma, hammer, drill, emp, shield, armor, reflector, dodge, repair };
