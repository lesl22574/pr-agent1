import * as THREE from 'three';
import { ball, drum, hull, merge, paint } from '../scene/geometry.js';
import { ease } from '../scene/ticker.js';
import { glowMaterial } from './toolkit.js';

/**
 * Эффекты карт защиты. Параметры те же, что у атак (см. fx/attacks.js).
 *
 * land() вызывается один раз: игра добавит щит, прочность или состояние.
 * Купол, зеркало и дым, которые остаются на время хода, рисует robots/auras.js.
 */

const UP = new THREE.Vector3(0, 1, 0);
const ICE = ['#ffffff', '#a9ecff', '#6fd6f2'];
const MINT = ['#8dffb0', '#d9fff0', '#59e0c0'];
const GOLD = ['#fff3c4', '#ffc93c', '#ff9436'];

/** Кольцо на полу под роботом. */
const floorRing = (fx, actor, options) => fx.ring(actor.floor.addScaledVector(UP, 0.05), options);

/** Искры, поднимающиеся вокруг робота. */
function rise(fx, actor, colors, { count = 20, radius = 1.1, speed = [1.6, 4] } = {}) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const at = actor.floor.add(new THREE.Vector3(Math.sin(a) * radius, 0.1, Math.cos(a) * radius));
    fx.burst('ember', { at, count: 1, color: colors[i % colors.length], glow: 2, direction: UP, spread: 0.08, speed, size: [0.03, 0.07], life: [0.45, 0.95], drag: 0.8 });
  }
}

/** Силовой щит: купол собирается из граней вокруг робота. */
async function shield({ fx, actor, land }) {
  const { robot } = actor;
  const color = '#59d8ff';
  robot.pose('project', { speed: 12 });
  fx.sound('shield');
  await fx.charge((point) => robot.point('fist', point), { color, seconds: 0.3, radius: 0.22 });
  robot.kick({ handPitch: 120, torsoPitch: -40 });
  fx.light(actor.middle, color, 14, 0.6);
  floorRing(fx, actor, { color, from: 0.4, to: 2.2, seconds: 0.6 });
  rise(fx, actor, ['#59d8ff', '#ffffff'], { radius: actor.auras.radius * 0.9 });
  land();
  await fx.wait(0.55);
  actor.rest();
}

/** Охлаждение: вокруг робота вырастают кристаллы льда. */
async function cooling({ fx, actor, land }) {
  const { robot } = actor;
  robot.pose('power', { speed: 9 });
  fx.sound('ice');
  fx.light(actor.middle, '#a9ecff', 12, 0.8);
  floorRing(fx, actor, { color: '#a9ecff', from: 2.4, to: 0.5, seconds: 0.45 });

  const crystals = new THREE.Group();
  crystals.position.copy(actor.floor);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.15, metalness: 0.1, emissive: '#3fb6dc', emissiveIntensity: 0.35 });
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + Math.random() * 0.25;
    const tall = 0.45 + Math.random() * 0.75;
    const crystal = new THREE.Mesh(crystalGeometry(tall, i), material);
    const radius = 1.15 + Math.random() * 0.4;
    crystal.position.set(Math.sin(a) * radius, -0.04, Math.cos(a) * radius);
    crystal.rotation.set(Math.cos(a) * 0.35, a, -Math.sin(a) * 0.35);
    crystal.userData.delay = Math.random() * 0.3;
    crystal.castShadow = true;
    crystals.add(crystal);
  }

  await fx.spawn(crystals, async () => {
    const blow = fx.tween(1, (t) => {
      if (t > 0.85) return;
      const a = t * 22;
      const at = actor.floor.add(new THREE.Vector3(Math.sin(a) * 1.05, 0.2 + t * 2.6, Math.cos(a) * 1.05));
      fx.burst('ember', { at, count: 2, colors: ICE, glow: 1.6, speed: [0.3, 1], size: [0.03, 0.08], life: [0.4, 0.9], around: 0.2 });
      fx.burst('puff', { at, count: 1, colors: ['#e9fbff', '#c4ecf7'], speed: [0.2, 0.6], size: [0.12, 0.26], life: [0.4, 0.8] });
    });
    await fx.tween(0.42, (t) => {
      for (const crystal of crystals.children) {
        const k = ease.outBack(Math.min(1, Math.max(0, (t - crystal.userData.delay) / 0.7)));
        crystal.scale.set(Math.max(0.001, k), Math.max(0.001, k), Math.max(0.001, k));
      }
    });
    land();
    await blow;
    actor.rest();
    await fx.tween(0.35, (t) => {
      for (const crystal of crystals.children) crystal.scale.set(1 - t * 0.6, Math.max(0.001, 1 - t), 1 - t * 0.6);
    }, ease.in);
  });
}

/** Зеркальный щит: перед роботом раскрывается гранёное зеркало. */
async function mirror({ fx, actor, land }) {
  const { robot, forward } = actor;
  robot.pose('project', { speed: 12 });
  fx.sound('mirror');
  await fx.charge((point) => robot.point('fist', point), { color: '#a9ffe9', seconds: 0.28, radius: 0.2 });
  land();
  const front = actor.auras.surface();
  fx.light(front, '#a9ffe9', 12, 0.6);
  fx.ring(front, { color: '#a9ffe9', from: 0.2, to: 1.7, seconds: 0.5, normal: forward });
  await fx.wait(0.16);
  fx.ring(front, { color: '#ffffff', from: 0.2, to: 1.3, seconds: 0.4, normal: forward, width: 0.08 });
  fx.burst('spark', { at: front, count: 18, colors: ['#ffffff', '#a9ffe9'], glow: 2.4, speed: [2, 5], size: [0.03, 0.06], life: [0.25, 0.5] });
  await fx.wait(0.42);
  actor.rest();
}

/** Дымовая завеса: шашка падает к ногам, робот скрывается в клубах. */
async function smoke({ fx, actor, land }) {
  const { robot, forward } = actor;
  robot.pose('strike', { speed: 13 });
  fx.sound('whoosh');
  await fx.wait(0.12);

  const canister = new THREE.Mesh(
    merge([
      paint(drum(0.09, 0.09, 0.26, 8, { chamfer: 0.02 }), '#fff0d6'),
      paint(drum(0.1, 0.1, 0.07, 8, { chamfer: 0.01 }), '#18a99f'),
      paint(drum(0.05, 0.07, 0.07, 8, { chamfer: 0.01 }).translate(0, 0.16, 0), '#ff9436'),
    ]),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.5 }),
  );
  canister.castShadow = true;
  const from = robot.point('fist');
  const to = actor.floor.addScaledVector(forward, 1).add(new THREE.Vector3(0, 0.12, 0.55));
  await fx.spawn(canister, () =>
    fx.fly(canister, from, to, {
      seconds: 0.26,
      via: from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, 0.6, 0)),
      face: false,
      onStep: () => canister.rotateX(0.4),
    }),
  );

  fx.sound('smoke');
  robot.pose('guard', { speed: 8 });
  floorRing(fx, actor, { color: '#efe6f5', from: 0.3, to: 2.4, seconds: 0.5, power: 1 });
  const cloud = (count, radius, height, size) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random();
      const at = actor.floor.add(new THREE.Vector3(Math.sin(a) * radius, height, Math.cos(a) * radius));
      fx.burst('puff', { at, count: 1, colors: ['#efe6f5', '#cfc2e2', '#a99bc6'], direction: UP, spread: 0.9, speed: [0.3, 1], size, life: [1, 1.8], gravity: -0.25, drag: 1.6 });
    }
  };
  cloud(14, 0.75, 0.3, [0.4, 0.7]);
  land();
  await fx.wait(0.14);
  cloud(12, 1.1, 0.9, [0.4, 0.75]);
  await fx.wait(0.14);
  cloud(9, 0.9, 1.7, [0.35, 0.6]);
  await fx.wait(0.45);
  actor.rest();
}

/** Наноремонт: три крошечных помощника облетают робота и чинят корпус. */
async function repair({ fx, actor, land }) {
  const { robot } = actor;
  robot.pose('inspect', { speed: 8 });
  fx.sound('repair');

  const helpers = Array.from({ length: 3 }, () => helperRobot());
  const group = new THREE.Group().add(...helpers);
  const center = actor.middle;
  const eye = fx.stage.camera.position;

  await fx.spawn(group, async () => {
    let healed = false;
    let step = 0;
    await fx.tween(1.35, (t) => {
      const near = Math.min(1, t * 4) * Math.min(1, (1 - t) * 5);
      helpers.forEach((helper, i) => {
        const a = (i / 3) * Math.PI * 2 + t * 6.5;
        const radius = 1.25 + (1 - near) * 2.2;
        helper.position.set(
          center.x + Math.sin(a) * radius,
          center.y + 0.15 + Math.sin(t * 7 + i * 2.1) * 0.75 + (1 - near) * 1.4,
          center.z + Math.cos(a) * radius,
        );
        helper.lookAt(near > 0.9 ? center : eye);
        helper.scale.setScalar(Math.max(0.001, near * 1.5));
      });
      // Помощники по очереди касаются корпуса сварочной искрой.
      if (near > 0.9 && t * 16 > step) {
        step = Math.ceil(t * 16);
        const from = helpers[step % 3].position;
        const at = from.clone().lerp(center, 0.55);
        fx.beam(from.clone(), at, { color: '#8dffb0', radius: 0.03, seconds: 0.1 });
        fx.light(at, '#8dffb0', 9, 0.2);
        fx.burst('spark', { at, count: 5, colors: MINT, glow: 2.2, speed: [1, 3], size: [0.02, 0.045], life: [0.2, 0.4], gravity: 5 });
      }
      if (!healed && t > 0.5) {
        healed = true;
        land();
        floorRing(fx, actor, { color: '#8dffb0', from: 0.4, to: 2.1, seconds: 0.6 });
        rise(fx, actor, MINT, { count: 22, radius: 0.95 });
      }
    });
  });
  actor.rest();
}

/** Форсаж: реактор выходит на полную мощность, вокруг кружит кольцо энергии. */
async function overdrive({ fx, actor, land }) {
  const { robot } = actor;
  robot.pose('power', { speed: 9, damping: 0.6 });
  fx.sound('power');
  const color = '#ffc93c';
  for (let i = 0; i < 3; i++) {
    floorRing(fx, actor, { color, from: 2.6 - i * 0.3, to: 0.45, seconds: 0.36, width: 0.12 });
    rise(fx, actor, GOLD, { count: 9, radius: 1.3 - i * 0.2, speed: [2, 4.4] });
    await fx.wait(0.13);
  }
  await fx.charge((point) => robot.point('core', point), { color, seconds: 0.24, radius: 0.34 });
  land();
  const core = robot.point('core');
  robot.flash('#ffd98a', 0.22);
  robot.kick({ lift: 1.3, torsoPitch: -120, weaponSpread: 120, handSpread: 120 });
  fx.shake(0.3);
  fx.light(core, color, 22, 0.6);
  floorRing(fx, actor, { color, from: 0.4, to: 3, seconds: 0.6 });
  fx.burst('spark', { at: core, count: 26, colors: GOLD, glow: 2.6, speed: [4, 9], size: [0.03, 0.07], life: [0.25, 0.55], gravity: 3 });
  await fx.wait(0.5);
  actor.rest();
}

/** Броневые плиты: тяжёлые пластины встают перед роботом одна за другой. */
async function armor({ fx, actor, land }) {
  const { robot } = actor;
  robot.pose('guard', { speed: 10 });
  fx.sound('whoosh');
  actor.auras.armor();
  await fx.wait(0.3);
  land();
  for (let i = 0; i < 4; i++) {
    const at = actor.auras.surface().add(new THREE.Vector3(0, (i % 2 ? 0.6 : -0.6), (i < 2 ? 0.5 : -0.5)));
    fx.sound('plate');
    fx.shake(0.12);
    robot.kick({ push: -0.5, torsoPitch: -20 });
    actor.auras.plateMaterial.emissiveIntensity = 0.6;
    fx.burst('spark', { at, count: 7, colors: ['#ffffff', '#ffc93c'], glow: 2.2, speed: [1.5, 4], size: [0.02, 0.05], life: [0.2, 0.4], gravity: 6 });
    await fx.wait(0.11);
  }
  floorRing(fx, actor, { color: '#a9ecd6', from: 0.5, to: 2.3, seconds: 0.55 });
  await fx.wait(0.3);
  actor.rest();
}

// ─── Формы ──────────────────────────────────────────────────────────────────

function crystalGeometry(tall, seed) {
  const r = 0.1 + tall * 0.13;
  const points = [[0, tall, 0]];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + seed;
    points.push([Math.cos(a) * r, tall * 0.62, Math.sin(a) * r], [Math.cos(a) * r * 0.75, 0, Math.sin(a) * r * 0.75]);
  }
  return paint(hull(points), ['#d6f6ff', '#a9e6fa', '#86d4ee'][seed % 3], { gradient: 0.5, jitter: 0.12 });
}

/** Помощник-ремонтник: круглый корпус, большой глаз и два двигателя. Смотрит вдоль +Z. */
function helperRobot() {
  const body = new THREE.Mesh(
    merge([
      paint(ball(0.16, 1), '#fff0d6'),
      paint(drum(0.07, 0.14, 0.07, 9, { chamfer: 0.015 }).translate(0, 0.115, 0), '#18a99f'),
      paint(drum(0.1, 0.1, 0.05, 10, { chamfer: 0.012 }).rotateX(Math.PI / 2).translate(0, 0, 0.13), '#2f2a55'),
      paint(drum(0.035, 0.045, 0.09, 7, { chamfer: 0.01 }).translate(0.19, -0.02, 0), '#18a99f'),
      paint(drum(0.035, 0.045, 0.09, 7, { chamfer: 0.01 }).translate(-0.19, -0.02, 0), '#18a99f'),
    ]),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.5 }),
  );
  const eye = new THREE.Mesh(drum(0.07, 0.07, 0.03, 10, { chamfer: 0.008 }).rotateX(Math.PI / 2).translate(0, 0, 0.16), glowMaterial('#8dffb0', 1.8));
  const flames = new THREE.Mesh(
    merge([1, -1].map((side) => paint(hull([[-0.03, 0, 0], [0.03, 0, 0], [0, 0, 0.03], [0, 0, -0.03], [0, -0.16, 0]]).translate(side * 0.19, -0.07, 0), '#ffffff', { gradient: 0 }))),
    glowMaterial('#ffc93c', 2),
  );
  return new THREE.Group().add(body, eye, flames);
}

export const DEFENSES = { shield, cooling, mirror, smoke, repair, overdrive, armor };
