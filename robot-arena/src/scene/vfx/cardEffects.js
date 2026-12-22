/**
 * Анимации карт. Ключ — поле `vfx` из cards.js.
 *
 * Функция получает ctx:
 *   attacker, target — роботы (RobotActor)
 *   results          — что произошло (из движка)
 *   reveal(result, point) — «показать» результат в момент попадания
 *                           (цифры урона, реакция робота, полоски прочности)
 */
import * as THREE from 'three';
import { ease } from '../tween.js';
import { glowMaterial, additiveMaterial, flat } from '../materials.js';
import { chamferBox } from '../geometry.js';

const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const jitter = (s) => vec((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s);

const hitsOf = (ctx) => ctx.results.filter((r) => r.kind === 'hit');

/** Куда целиться: в корпус, в купол щита или мимо (при уклонении). */
function aimAt(ctx, hit) {
  const { attacker, target } = ctx;
  const center = target.center();
  const back = attacker.center().sub(center).normalize();
  if (hit.evaded) {
    const end = center.clone().addScaledVector(back, -4.5).add(vec(0, 0.6, 0));
    return { point: center, end };
  }
  const point = hit.damage === 0 && hit.blocked > 0
    ? center.clone().addScaledVector(back, target.radius * 0.95).add(jitter(0.7))
    : center.clone().add(jitter(0.6));
  return { point, end: point };
}

function impact(ctx, hit, point, color, size = 1) {
  if (!hit.evaded) {
    ctx.fx.flash(point, color, 0.55 * size, 0.2);
    ctx.fx.sparks(point, color, Math.round(9 * size), 5);
    ctx.fx.lightFlash(point, color, 9 * size, 0.3);
  }
  ctx.reveal(hit, point);
}

function tracerMesh(color, length = 0.5, width = 0.06) {
  const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), glowMaterial(color, 2.8));
  mesh.scale.set(width, length, width);
  return mesh;
}

function missileMesh(color) {
  const group = new THREE.Group();
  const body = flat('#d9ddf0', { metalness: 0.5 });
  const red = flat('#e2504c');
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 6), red);
  nose.position.y = 0.3;
  group.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.38, 6), body), nose);
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.14), red);
    const a = (i / 3) * Math.PI * 2;
    fin.position.set(Math.sin(a) * 0.12, -0.14, Math.cos(a) * 0.12);
    fin.rotation.y = a;
    group.add(fin);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 6), additiveMaterial(color, 2.4, 0.9));
  flame.rotation.x = Math.PI;
  flame.position.y = -0.36;
  group.add(flame);
  return group;
}

/** Искры, стягивающиеся в точку, — зарядка орудия. */
function gather(ctx, getCenter, color, duration, count = 22) {
  const { fx } = ctx;
  const material = glowMaterial(color, 2.4);
  const bits = Array.from({ length: count }, () => {
    const mesh = fx.mesh(fx.particles.geometries.tetra, material);
    mesh.userData.offset = vec(0, 0, 0).randomDirection().multiplyScalar(0.7 + Math.random() * 1.1);
    mesh.userData.delay = Math.random() * 0.4;
    return mesh;
  });
  return fx
    .run(duration, (_, k) => {
      const center = getCenter();
      for (const mesh of bits) {
        const local = THREE.MathUtils.clamp((k - mesh.userData.delay) / 0.6, 0, 1);
        mesh.position.copy(center).addScaledVector(mesh.userData.offset, 1 - ease.in(local));
        mesh.scale.setScalar(0.07 * Math.sin(Math.PI * local));
        mesh.rotation.x += 0.2;
      }
    })
    .then(() => {
      bits.forEach((mesh) => fx.scene.remove(mesh));
      material.dispose();
    });
}

/** Кольцо, поднимающееся вдоль робота. */
function risingRing(ctx, actor, color, { delay = 0, duration = 0.6, radius = 1.6, hex = false } = {}) {
  const { fx } = ctx;
  const mesh = fx.mesh(hex ? fx.unit.hexRing : fx.unit.ring, additiveMaterial(color, 2, 0));
  mesh.rotation.x = Math.PI / 2;
  const base = actor.root.position.clone();
  return fx.wait(delay).then(() =>
    fx
      .run(duration, (k) => {
        mesh.position.copy(base).add(vec(actor.body.position.x, 0.15 + k * actor.height, actor.body.position.z));
        mesh.scale.setScalar(radius * (1 - k * 0.35));
        mesh.material.opacity = Math.sin(Math.PI * k) * 0.9;
      }, ease.inOut)
      .then(() => fx.remove(mesh)),
  );
}

export const CARD_VFX = {
  async laser(ctx) {
    const { attacker, target, fx, sfx } = ctx;
    const color = attacker.robot.palette.glow;
    await attacker.aim();
    for (const hit of hitsOf(ctx)) {
      const { point, end } = aimAt(ctx, hit);
      const from = attacker.muzzle();
      if (hit.evaded) target.dodge();
      sfx.laser();
      fx.flash(from, color, 0.45);
      attacker.recoil(0.18);
      const beam = fx.beam(from, end, { color, width: 0.09, duration: 0.5 });
      await fx.wait(0.1);
      impact(ctx, hit, point, color, 1.3);
      await beam;
    }
    attacker.relax();
  },

  async gatling(ctx) {
    const { attacker, target, fx, sfx } = ctx;
    const color = '#ffd25a';
    await attacker.aim();
    const flights = [];
    for (const hit of hitsOf(ctx)) {
      const { point, end } = aimAt(ctx, hit);
      if (hit.evaded) target.dodge();
      for (let i = 0; i < 3; i++) {
        const from = attacker.muzzle().add(jitter(0.15));
        sfx.shot();
        fx.flash(from, color, 0.28, 0.1);
        attacker.recoil(0.08);
        const to = end.clone().add(jitter(0.35));
        const flight = fx.fly(tracerMesh(color), fx.line(from, to), 0.18);
        flights.push(flight);
        if (i === 2) flights.push(flight.then(() => impact(ctx, hit, point, color, 0.8)));
        await fx.wait(0.07);
      }
      await fx.wait(0.08);
    }
    await Promise.all(flights);
    attacker.relax();
  },

  async rockets(ctx) {
    const { attacker, target, fx, sfx } = ctx;
    await attacker.raise(0.9);
    const flights = [];
    const hits = hitsOf(ctx);
    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i];
      const { point, end } = aimAt(ctx, hit);
      const side = i % 2 ? 1 : -1;
      const from = attacker.center().add(vec(0, 0.9, side * 0.7));
      fx.particles.smoke({ position: from, count: 3, size: 0.22, life: 0.8 });
      sfx.rocket();
      attacker.recoil(0.2);
      if (hit.evaded) fx.wait(0.35).then(() => target.dodge());
      const missile = missileMesh('#ffb040');
      const path = fx.arc(from, end, 2.6 + i * 0.35, side * 2.2);
      flights.push(
        fx
          .fly(missile, path, hit.evaded ? 0.85 : 0.68, {
            easing: ease.linear,
            spin: 6,
            trail: (p) => fx.particles.smoke({ position: p, count: 1, size: 0.13, life: 0.55, rise: 0.2, spread: 0.05, color: '#6a648f' }),
          })
          .then(() => {
            missile.traverse((o) => o.material?.dispose());
            if (hit.evaded) fx.explosion(end, '#ffa040', 0.4);
            else fx.explosion(point, '#ff8a3c', 0.65);
            sfx.boom(0.5);
            ctx.reveal(hit, point);
          }),
      );
      await fx.wait(0.18);
    }
    attacker.relax();
    await Promise.all(flights);
  },

  async plasma(ctx) {
    const { attacker, target, fx, sfx } = ctx;
    const color = attacker.robot.palette.glow;
    await attacker.aim();
    const [hit] = hitsOf(ctx);
    const orb = new THREE.Group();
    const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), glowMaterial(color, 3));
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), additiveMaterial(color, 2, 0.35));
    const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), additiveMaterial('#ffffff', 1.2, 0.5));
    wire.material.wireframe = true;
    orb.add(inner, shell, wire);
    fx.scene.add(orb);
    sfx.charge(0.75);
    const front = () => attacker.muzzle().lerp(target.center(), 0.08);
    gather(ctx, front, color, 0.75, 30);
    await fx.run(0.75, (k) => {
      orb.position.copy(front());
      orb.scale.setScalar(0.1 + k * 1.1 + Math.sin(k * 40) * 0.05);
      wire.rotation.set(k * 7, k * 9, 0);
    }, ease.in);
    const { point, end } = aimAt(ctx, hit);
    const from = orb.position.clone();
    if (hit.evaded) fx.wait(0.2).then(() => target.dodge());
    sfx.plasma();
    attacker.recoil(0.6);
    fx.shockwave(from, color, { radius: 1.6, normal: end.clone().sub(from) });
    let t = 0;
    await fx.fly(orb, fx.line(from, end), hit.evaded ? 0.7 : 0.46, {
      easing: ease.in,
      trail: (p) => {
        t += 1;
        orb.scale.setScalar(1.2 + Math.sin(t) * 0.1);
        fx.particles.emit({ position: p, color, count: 3, speed: 1.6, gravity: 0, size: 0.16, life: 0.4 });
      },
    });
    orb.traverse((o) => o.material?.dispose());
    sfx.boom(1.2);
    if (hit.evaded) {
      fx.explosion(end, color, 0.8);
    } else {
      fx.explosion(point, color, 1.35);
      fx.shockwave(target.root.position.clone().add(vec(0, 0.15, 0)), color, { radius: 4.5, duration: 0.7 });
    }
    ctx.reveal(hit, point);
    await fx.wait(0.35);
    attacker.relax();
  },

  async emp(ctx) {
    const { attacker, target, fx, sfx } = ctx;
    const color = '#7df3ff';
    await attacker.aim();
    const [hit] = hitsOf(ctx);
    const { point, end } = aimAt(ctx, hit);
    const from = attacker.muzzle();
    if (hit.evaded) target.dodge();
    sfx.emp();
    fx.flash(from, color, 0.8);
    const bolts = [
      fx.lightning(from, end, { color, duration: 0.55, jitter: 0.5 }),
      fx.lightning(from, end.clone().add(jitter(0.8)), { color: '#b98bff', duration: 0.45, jitter: 0.7, width: 0.022 }),
    ];
    await fx.wait(0.16);
    impact(ctx, hit, point, color, 1.2);
    if (!hit.evaded) {
      for (let i = 0; i < 3; i++) risingRing(ctx, target, color, { delay: i * 0.12, radius: 1.7 });
      for (let i = 0; i < 4; i++) {
        const c = target.center();
        fx.lightning(c.clone().add(jitter(2.2)), c.clone().add(jitter(2.2)), { color, duration: 0.4, segments: 6, jitter: 0.25, width: 0.018 });
      }
    }
    await Promise.all(bolts);
    attacker.relax();
  },

  async rail(ctx) {
    const { attacker, target, fx, sfx } = ctx;
    const color = '#ff5fd2';
    await attacker.aim();
    const [hit] = hitsOf(ctx);
    sfx.charge(0.5);
    await gather(ctx, () => attacker.muzzle(), color, 0.55);
    const { point, end } = aimAt(ctx, hit);
    const from = attacker.muzzle();
    const direction = end.clone().sub(from);
    const through = end.clone().addScaledVector(direction.clone().normalize(), 2.5);
    if (hit.evaded) target.dodge();
    sfx.rail();
    attacker.recoil(0.55);
    fx.stage.shake(0.18);
    for (let i = 1; i <= 4; i++) {
      const at = from.clone().lerp(end, i / 5);
      fx.wait(i * 0.035).then(() => fx.shockwave(at, color, { radius: 0.55, hex: true, normal: direction, duration: 0.45 }));
    }
    const beam = fx.beam(from, through, { color, width: 0.14, duration: 0.55 });
    await fx.wait(0.08);
    impact(ctx, hit, point, color, 1.8);
    await beam;
    attacker.relax();
  },

  async ram(ctx) {
    const { attacker, target, fx, sfx } = ctx;
    const color = attacker.robot.palette.glow;
    const [hit] = hitsOf(ctx);
    const goal = target.root.position.clone();
    const gap = hit.damage === 0 && hit.blocked > 0 ? target.radius + 0.9 : 1.9;
    sfx.dash();
    if (hit.evaded) fx.wait(0.3).then(() => target.dodge());
    await attacker.dash(goal, gap, () => {
      const point = target.center().addScaledVector(attacker.center().sub(target.center()).normalize(), 0.8);
      sfx.clang();
      if (!hit.evaded) {
        fx.explosion(point, color, 0.75);
        fx.shockwave(point, '#ffffff', { radius: 2.2, normal: attacker.center().sub(target.center()) });
        fx.stage.shake(0.35);
      }
      ctx.reveal(hit, point);
    });
  },

  async overload(ctx) {
    const { attacker, target, fx, sfx } = ctx;
    const color = '#ff6b4a';
    await attacker.raise(1.1);
    sfx.charge(0.6);
    for (let i = 0; i < 7; i++) {
      const c = attacker.center();
      fx.lightning(c.clone().add(jitter(2.6)), c.clone().add(jitter(1)), { color, duration: 0.28, segments: 6, jitter: 0.28, width: 0.025 });
      attacker.flash('#ff5533', 0.6);
      attacker.body.position.x = (i % 2 ? 1 : -1) * 0.07;
      await fx.wait(0.08);
    }
    attacker.body.position.x = 0;
    await attacker.aim();
    const [hit] = hitsOf(ctx);
    const { point, end } = aimAt(ctx, hit);
    const from = attacker.muzzle();
    if (hit.evaded) target.dodge();
    sfx.plasma();
    attacker.recoil(0.6);
    const beam = fx.beam(from, end, { color, width: 0.24, duration: 0.6 });
    fx.beam(from, end, { color: '#ffd25a', width: 0.1, duration: 0.5 });
    await fx.wait(0.1);
    if (!hit.evaded) fx.explosion(point, color, 0.9);
    sfx.boom(0.8);
    ctx.reveal(hit, point);
    await beam;
    attacker.relax();
  },

  async shield(ctx) {
    const { attacker, fx, sfx } = ctx;
    const color = '#41c8ff';
    await attacker.raise(1.3);
    sfx.shield();
    fx.shockwave(attacker.root.position.clone().add(vec(0, 0.15, 0)), color, { radius: 2.8, hex: true });
    risingRing(ctx, attacker, color, { hex: true, radius: 2.1 });
    await fx.wait(0.22);
    ctx.results.forEach((r) => ctx.reveal(r));
    fx.lightFlash(attacker.center(), color, 30);
    await fx.wait(0.4);
    attacker.relax();
  },

  async armor(ctx) {
    const { attacker, fx, sfx } = ctx;
    const palette = attacker.robot.palette;
    const material = flat(palette.secondary, { metalness: 0.6, emissive: new THREE.Color(palette.glow), emissiveIntensity: 0.25 });
    const plate = chamferBox(0.75, 0.9, 0.14, 0.05);
    const center = attacker.center();
    const plates = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2;
      const mesh = fx.mesh(plate, material);
      mesh.userData.from = center.clone().add(vec(Math.cos(a) * 4, 1.5 + Math.sin(i * 2.3) * 1.5, Math.sin(a) * 4));
      mesh.userData.to = center.clone().add(vec(Math.cos(a) * 1.25, Math.sin(i * 2.3) * 0.7, Math.sin(a) * 1.1));
      mesh.userData.angle = a;
      return mesh;
    });
    sfx.armor();
    attacker.raise(0.8);
    await fx.run(0.55, (k) => {
      plates.forEach((mesh) => {
        mesh.position.lerpVectors(mesh.userData.from, mesh.userData.to, k);
        mesh.rotation.set((1 - k) * 5, Math.PI / 2 - mesh.userData.angle + (1 - k) * 4, 0);
      });
    }, ease.outBack);
    sfx.clang();
    fx.stage.shake(0.12);
    attacker.flash('#66d8ff', 0.8);
    ctx.results.forEach((r) => ctx.reveal(r));
    await fx.wait(0.22);
    await fx.run(0.3, (k) => {
      plates.forEach((mesh) => {
        mesh.position.lerpVectors(mesh.userData.to, center, k);
        mesh.scale.setScalar(1 - k);
      });
    }, ease.in);
    plates.forEach((mesh) => fx.scene.remove(mesh));
    plate.dispose();
    material.dispose();
    attacker.relax();
  },

  async repair(ctx) {
    const { attacker, fx, sfx } = ctx;
    const color = '#5dff8f';
    const material = glowMaterial(color, 2.2);
    const bar = new THREE.BoxGeometry(0.3, 0.09, 0.09);
    const crosses = Array.from({ length: 12 }, (_, i) => {
      const group = new THREE.Group();
      const vertical = new THREE.Mesh(bar, material);
      vertical.rotation.z = Math.PI / 2;
      group.add(new THREE.Mesh(bar, material), vertical);
      group.userData = { phase: (i / 12) * Math.PI * 2, delay: (i % 6) * 0.07 };
      group.scale.setScalar(0);
      fx.scene.add(group);
      return group;
    });
    sfx.repair();
    await attacker.raise(0.7);
    const base = attacker.root.position.clone();
    risingRing(ctx, attacker, color, { radius: 1.8 });
    risingRing(ctx, attacker, color, { radius: 1.5, delay: 0.3 });
    let revealed = false;
    await fx.run(1.1, (_, k) => {
      for (const cross of crosses) {
        const local = THREE.MathUtils.clamp((k - cross.userData.delay) / 0.6, 0, 1);
        const a = cross.userData.phase + local * 4;
        cross.position.set(base.x + Math.cos(a) * 1.5, 0.4 + local * 3.6, base.z + Math.sin(a) * 1.5);
        cross.rotation.y = -a;
        cross.scale.setScalar(Math.sin(Math.PI * local));
      }
      if (k > 0.35 && !revealed) {
        revealed = true;
        attacker.flash(color, 0.5);
        ctx.results.forEach((r) => ctx.reveal(r));
      }
    });
    crosses.forEach((cross) => fx.scene.remove(cross));
    bar.dispose();
    material.dispose();
    attacker.relax();
  },

  async mirror(ctx) {
    const { attacker, fx, sfx } = ctx;
    const color = '#c9b2ff';
    await attacker.raise(1.5);
    sfx.mirror();
    const center = attacker.center();
    fx.shockwave(center, color, { radius: 2.6, hex: true, normal: vec(0, 0, 1) });
    fx.shockwave(center, color, { radius: 2.6, hex: true, normal: vec(1, 0, 0.3) });
    await fx.wait(0.18);
    ctx.results.forEach((r) => ctx.reveal(r));
    fx.particles.emit({ position: center, color, count: 26, speed: 5, gravity: 0, size: 0.11, life: 0.7 });
    await fx.wait(0.45);
    attacker.relax();
  },

  async phase(ctx) {
    const { attacker, fx, sfx } = ctx;
    const color = '#6dffd0';
    sfx.phase();
    for (let i = 0; i < 4; i++) {
      attacker.body.position.x = (i % 2 ? -1 : 1) * 0.9;
      attacker.ghost(color, 0.5);
      await fx.wait(0.09);
    }
    attacker.body.position.x = 0;
    risingRing(ctx, attacker, color, { radius: 1.8 });
    ctx.results.forEach((r) => ctx.reveal(r));
    await fx.wait(0.35);
  },

  async recharge(ctx) {
    const { attacker, fx, sfx } = ctx;
    const color = '#8fd8ff';
    sfx.recharge();
    attacker.raise(0.6);
    for (let i = 0; i < 3; i++) risingRing(ctx, attacker, color, { delay: i * 0.13, radius: 1.5, duration: 0.45 });
    const back = attacker.center().add(vec(0, 0.5, -0.4));
    fx.particles.smoke({ position: back, color: '#aab4d8', count: 8, size: 0.25, rise: 1.8 });
    await fx.wait(0.32);
    attacker.flash(color, 0.6);
    ctx.results.forEach((r) => ctx.reveal(r));
    await fx.wait(0.25);
    attacker.relax();
  },
};

/** Эффекты для результатов, которые не показала основная анимация. */
export const RESULT_VFX = {
  async reflect(ctx, result) {
    const { attacker, target, fx, sfx } = ctx;
    const color = '#c9b2ff';
    const from = target.center().addScaledVector(attacker.center().sub(target.center()).normalize(), target.radius * 0.8);
    const to = attacker.center().add(jitter(0.4));
    sfx.mirror();
    fx.flash(from, color, 0.5);
    const beam = fx.beam(from, to, { color, width: 0.05, duration: 0.3 });
    await fx.wait(0.08);
    fx.sparks(to, color, 8);
    ctx.reveal(result, to);
    await beam;
  },

  async selfDamage(ctx, result) {
    const { attacker, fx, sfx } = ctx;
    const point = attacker.center();
    sfx.zap();
    fx.sparks(point, '#ff8a3c', 18, 6);
    fx.particles.smoke({ position: point, count: 5, size: 0.3 });
    ctx.reveal(result, point);
    await fx.wait(0.3);
  },

  async drain(ctx, result) {
    const { target, fx, sfx } = ctx;
    const top = target.top();
    sfx.zap();
    for (let i = 0; i < 3; i++) {
      fx.lightning(top.clone().add(jitter(0.3)), target.center().add(jitter(1)), { color: '#ffe066', duration: 0.35, segments: 7, jitter: 0.3, width: 0.022 });
    }
    ctx.reveal(result, top);
    await fx.wait(0.35);
  },
};
