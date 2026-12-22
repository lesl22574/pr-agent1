import * as THREE from 'three';
import { ball, block, drum, gear, hull, merge, paint } from '../scene/geometry.js';
import { ease } from '../scene/ticker.js';
import { glowMaterial, rocketGeometry } from './toolkit.js';

/**
 * Эффекты карт атаки. Каждый — async-функция с параметрами:
 *   fx      — набор кирпичиков (fx/toolkit.js);
 *   actor   — кто играет карту, foe — его соперник (robots/duelist.js);
 *   shots   — попадания: { missed, blocked, target(spread) };
 *   land()  — «снаряд долетел»: игра покажет число и реакцию соперника.
 *
 * land() нужно вызвать по разу на каждое попадание из shots.
 */

const solidMaterial = (options = {}) =>
  new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.4, metalness: 0.35, ...options });

/** Общее место удара: искры летят обратно к стрелявшему, расходится кольцо. */
function impact(fx, shot, point, actor, { colors, size = 1 }) {
  if (shot.missed) return;
  const back = actor.forward.clone().negate();
  fx.light(point, colors[0], 14 * size, 0.3);
  fx.burst('spark', { at: point, count: Math.round(16 * size), colors: ['#ffffff', ...colors], glow: 2.4, direction: back, spread: 0.85, speed: [3, 8 * size], size: [0.03, 0.07], life: [0.2, 0.5], gravity: 6 });
  fx.burst('ember', { at: point, count: Math.round(5 * size), colors, glow: 2, speed: [0.6, 2], size: [0.08 * size, 0.18 * size], life: [0.18, 0.35], drag: 4 });
  fx.ring(point, { color: colors[0], from: 0.12, to: 0.95 * size, seconds: 0.32, normal: actor.forward });
}

/** Лазер: короткая зарядка и ровный гранёный луч. */
async function laser({ fx, actor, shots, land }) {
  const { robot, glow } = actor;
  robot.pose('aim', { speed: 14 });
  fx.sound('charge');
  await fx.wait(0.14);
  await fx.charge((point) => robot.point('muzzle', point), { color: glow, seconds: 0.36, radius: 0.24 });

  for (const shot of shots) {
    const from = robot.point('muzzle');
    const to = shot.target();
    fx.sound('laser');
    fx.light(from, glow, 12, 0.3);
    fx.shake(0.22);
    robot.kick({ weaponPitch: 230, push: -1.3, torsoPitch: -70 });
    const beam = fx.beam(from, to, { color: glow, radius: 0.15, seconds: 0.38 });
    impact(fx, shot, to, actor, { colors: [glow] });
    land();
    await beam;
  }
  actor.rest();
}

/** Дисковая пила: блестящий диск летит по дуге и отскакивает. */
async function saw({ fx, actor, shots, land }) {
  const { robot, forward } = actor;
  robot.pose('windup', { speed: 14 });
  await fx.wait(0.24);

  for (const shot of shots) {
    robot.pose('strike', { speed: 20, damping: 0.7 });
    fx.sound('saw');
    await fx.wait(0.07);

    const blade = new THREE.Mesh(sawGeometry(), solidMaterial({ metalness: 0.7, roughness: 0.25 }));
    const holder = new THREE.Group().add(blade);
    blade.rotation.x = -0.95;
    const from = robot.point('fist');
    const to = shot.target();
    const via = from.clone().lerp(to, 0.45).add(new THREE.Vector3(0, 0.35, 1.9));

    await fx.spawn(holder, async () => {
      const spin = () => blade.rotateZ(-forward.x * 0.55);
      await fx.fly(holder, from, to, {
        seconds: shot.missed ? 0.55 : 0.36,
        via,
        face: false,
        onStep: (_, t) => {
          spin();
          if (t > 0.05) fx.burst('spark', { at: holder.position, count: 1, colors: ['#ffc93c', '#fff3c4'], glow: 2.2, direction: forward.clone().negate(), spread: 0.4, speed: [1, 3], size: [0.02, 0.045], life: [0.15, 0.3], gravity: 4 });
        },
      });
      land();
      if (shot.missed) return;
      fx.sound('clang');
      fx.shake(0.2);
      impact(fx, shot, to, actor, { colors: ['#ffc93c', '#ff9436'], size: 0.9 });
      const away = to.clone().addScaledVector(forward, -1.4).add(new THREE.Vector3(0, 2.6, 1.6));
      await fx.fly(holder, to, away, {
        seconds: 0.42,
        face: false,
        curve: ease.out,
        onStep: (_, t) => {
          spin();
          holder.scale.setScalar(Math.max(0.001, 1 - t ** 3));
        },
      });
    });
  }
  actor.rest();
}

/** Реактивный кулак: предплечье улетает на реактивной тяге и возвращается. */
async function punch({ fx, actor, shots, land }) {
  const { robot, forward } = actor;
  const back = forward.clone().negate();
  robot.pose('windup', { speed: 12 });
  fx.sound('charge');
  await fx.wait(0.34);
  robot.pose('strike', { speed: 22, damping: 0.75 });
  await fx.wait(0.12);

  const elbowPoint = robot.joints.hand.elbow;
  const flying = robot.detachForearm();
  const from = flying.position.clone();
  const knuckles = robot.point('fist').sub(from);
  const flame = (power) => {
    fx.burst('ember', { at: flying.position, count: 2, colors: ['#fff3c4', '#ffc93c', '#ff7a3c'], glow: 2.2, direction: back, spread: 0.22, speed: [2, 4.5], size: [0.08 * power, 0.19 * power], life: [0.12, 0.28], around: 0.06 });
    fx.burst('puff', { at: flying.position, count: 1, colors: ['#efe6f5', '#cdbfe0'], direction: back, spread: 0.3, speed: [0.5, 1.4], size: [0.1, 0.2], life: [0.35, 0.7], drag: 2 });
  };

  try {
    await fx.spawn(flying, async () => {
      for (const shot of shots) {
        const to = shot.target();
        fx.sound('launch');
        fx.light(from, '#ffb04a', 14, 0.3);
        await fx.fly(flying, flying.position.clone(), to.clone().sub(knuckles), {
          seconds: shot.missed ? 0.42 : 0.3,
          face: false,
          curve: ease.in,
          onStep: () => flame(1),
        });
        land();
        if (!shot.missed) {
          fx.sound('thud');
          fx.shake(0.42);
          impact(fx, shot, to, actor, { colors: ['#ffc93c', '#ff7a3c'], size: 1.25 });
          await fx.wait(0.12);
        }
      }
      // Обратный путь — по дуге прямо в плечо.
      const start = flying.position.clone();
      const home = new THREE.Vector3();
      const via = start.clone().lerp(from, 0.5).add(new THREE.Vector3(0, 1.5, 0));
      const path = new THREE.QuadraticBezierCurve3(start, via, home);
      robot.pose('project', { speed: 7 });
      await fx.tween(0.52, (t) => {
        elbowPoint.getWorldPosition(home);
        path.getPoint(t, flying.position);
        if (t < 0.8) flame(0.6);
      }, ease.inOut);
    });
  } finally {
    robot.attachForearm();
  }
  robot.kick({ handPitch: -120, torsoYaw: 40 });
  fx.sound('clang');
  fx.burst('spark', { at: elbowPoint.getWorldPosition(new THREE.Vector3()), count: 6, colors: ['#ffc93c'], glow: 2, speed: [1, 3], size: [0.02, 0.04], life: [0.15, 0.3], gravity: 5 });
  actor.rest();
}

/** Электродуга: молнии с обеих рук проходят сквозь щит. */
async function lightning({ fx, actor, foe, shots, land }) {
  const { robot } = actor;
  const color = '#ffe95c';
  robot.pose('cast', { speed: 12 });
  fx.sound('charge');
  await Promise.all([
    fx.charge((point) => robot.point('muzzle', point), { color, seconds: 0.42, radius: 0.2 }),
    fx.charge((point) => robot.point('fist', point), { color, seconds: 0.42, radius: 0.16 }),
  ]);

  for (const shot of shots) {
    const to = shot.target();
    fx.sound('zap');
    fx.light(robot.point('muzzle'), color, 10, 0.35);
    fx.shake(0.3);
    robot.kick({ weaponPitch: 120, handPitch: 120, torsoPitch: -60 });
    const arcs = [
      fx.bolt(robot.point('muzzle'), to, { color, width: 0.055, seconds: 0.42, forks: 3 }),
      fx.bolt(robot.point('fist'), to, { color, width: 0.035, seconds: 0.36, forks: 1 }),
    ];
    impact(fx, shot, to, actor, { colors: [color, '#ffffff'], size: 1.1 });
    land();
    await Promise.all(arcs);

    if (!shot.missed) {
      // Разряд ещё немного бегает по корпусу.
      const crawl = async (delay) => {
        await fx.wait(delay);
        const a = foe.robot.point('chest').add(new THREE.Vector3().randomDirection().multiplyScalar(0.7));
        const b = foe.robot.point('head').add(new THREE.Vector3().randomDirection().multiplyScalar(0.5));
        a.z += 0.35;
        b.z += 0.35;
        await fx.bolt(a, b, { color, width: 0.022, seconds: 0.14, jag: 0.22, forks: 0 });
      };
      await Promise.all([crawl(0), crawl(0.08), crawl(0.18)]);
    }
  }
  actor.rest();
}

/** Ракетный залп: ракеты стартуют с плеча и падают на цель дугой. */
async function rockets({ fx, actor, shots, land }) {
  const { robot, forward } = actor;
  robot.pose('launch', { speed: 12 });
  await fx.wait(0.3);

  const rocket = merge(rocketGeometry().map(([geometry, color]) => paint(geometry, color, { gradient: 0.1 })));
  const material = solidMaterial({ metalness: 0.1 });
  const flights = shots.map(async (shot, i) => {
    await fx.wait(i * 0.17);
    const from = robot.point('launch').add(new THREE.Vector3(0, (i % 2) * 0.16, (i % 2) * 0.14 - 0.07));
    const to = shot.target(0.55);
    const side = i % 2 ? 1.5 : -1.1;
    const via = from.clone().lerp(to, 0.42).add(new THREE.Vector3(0, 3.1 + i * 0.35, side));

    robot.kick({ torsoPitch: -60, push: -0.5, lift: -0.5 });
    fx.sound('launch');
    fx.light(from, '#ffb04a', 16, 0.2);
    fx.burst('puff', { at: from, count: 5, colors: ['#fff3dc', '#d8c8e4'], direction: forward.clone().negate(), spread: 0.6, speed: [1, 2.6], size: [0.12, 0.24], life: [0.4, 0.8], drag: 3 });

    const mesh = new THREE.Mesh(rocket, material);
    mesh.castShadow = true;
    mesh.scale.setScalar(1.35);
    const tail = new THREE.Vector3();
    await fx.spawn(mesh, () =>
      fx.fly(mesh, from, to, {
        seconds: 0.62,
        via,
        curve: (t) => 0.55 * t + 0.45 * t * t,
        onStep: (_, t) => {
          mesh.rotateZ(t * 7);
          tail.set(0, 0, -0.3).applyMatrix4(mesh.matrixWorld);
          if (t < 0.03) return;
          fx.burst('ember', { at: tail, count: 1, colors: ['#fff3c4', '#ffc93c', '#ff7a3c'], glow: 2.2, speed: [0.1, 0.6], size: [0.07, 0.13], life: [0.12, 0.26] });
          fx.burst('puff', { at: tail, count: 1, colors: ['#fff3dc', '#d8c8e4', '#b9a8cc'], speed: [0.05, 0.35], size: [0.1, 0.19], life: [0.4, 0.85], gravity: -0.2 });
        },
      }),
    );
    land();
    if (shot.missed) return;
    fx.sound('explosion');
    fx.shake(0.32);
    await fx.explosion(to, { size: 0.85 });
  });
  await fx.wait(0.17 * shots.length + 0.15);
  robot.pose('guard', { speed: 6 });
  await Promise.all(flights);
  rocket.dispose();
  material.dispose();
  actor.rest();
}

/** Плазменный шар: растёт между руками, медленно летит и лопается огнём. */
async function plasma({ fx, actor, shots, land }) {
  const { robot, forward } = actor;
  const colors = ['#ffe08a', '#ff5fa2', '#ff7a3c'];
  robot.pose('cast', { speed: 9 });
  fx.sound('plasma');

  const core = new THREE.Mesh(ball(0.55, 1), glowMaterial('#fff3c4', 1.6));
  const shell = new THREE.Mesh(facets(ball(1, 1), ['#ff3f86', '#ff5fa2', '#ff7a3c', '#ffb04a', '#ffe08a']), glowMaterial('#ffffff', 1.12, { vertexColors: true, transparent: true, opacity: 0.86 }));
  const cage = new THREE.Mesh(ball(1.16, 1), glowMaterial('#ffd27a', 1.5, { wireframe: true, transparent: true, opacity: 0.5 }));
  const orb = new THREE.Group().add(core, shell, cage);
  const hands = new THREE.Vector3();
  const hold = () => {
    robot.point('muzzle', hands).lerp(robot.point('fist'), 0.5).addScaledVector(forward, 0.45);
    orb.position.copy(hands);
  };
  const churn = (t) => {
    core.rotation.set(t * 3, t * 4, 0);
    shell.rotation.set(-t * 5, t * 3, t * 2);
    cage.rotation.set(t * 2, -t * 4, 0);
    shell.scale.setScalar(1 + Math.sin(t * 40) * 0.05);
  };

  await fx.spawn(orb, async () => {
    await fx.tween(0.62, (t) => {
      hold();
      churn(t * 2);
      orb.scale.setScalar(Math.max(0.001, 0.52 * ease.outBack(t)));
      if (Math.random() < 0.7) {
        const start = new THREE.Vector3().randomDirection().multiplyScalar(1.1);
        fx.burst('ember', { at: start.clone().add(orb.position), count: 1, colors, glow: 2, direction: start.negate().normalize(), spread: 0, speed: [2.6, 3.4], size: [0.04, 0.08], life: [0.25, 0.32], drag: 0 });
      }
    });
    for (const shot of shots) {
      const to = shot.target();
      robot.kick({ weaponPitch: 90, handPitch: 90, push: 1.2 });
      fx.sound('whoosh');
      await fx.fly(orb, orb.position.clone(), to, {
        seconds: shot.missed ? 0.8 : 0.5,
        face: false,
        curve: ease.in,
        onStep: (_, t) => {
          churn(1 + t * 2);
          fx.burst('ember', { at: orb.position, count: 2, colors, glow: 1.9, direction: forward.clone().negate(), spread: 0.6, speed: [0.4, 1.6], size: [0.06, 0.16], life: [0.2, 0.5], around: 0.35 });
        },
      });
      orb.visible = false;
      land();
      if (shot.missed) continue;
      fx.sound('explosion');
      fx.shake(0.5);
      fx.ring(to, { color: '#ff5fa2', from: 0.3, to: 2.3, seconds: 0.5, normal: forward });
      fx.ring(actorFloor(to), { color: '#ffb04a', from: 0.3, to: 2.6, seconds: 0.55 });
      await fx.explosion(to, { size: 1.3, colors: ['#fff0b8', '#ff5fa2', '#ff8a3c'], smoke: '#6b3f74' });
    }
  });
  actor.rest();
}

/** Рельсотрон: долгая зарядка, рельсы из света и один сокрушительный выстрел. */
async function railgun({ fx, actor, shots, land }) {
  const { robot, forward, glow } = actor;
  robot.pose('aim', { speed: 10 });
  fx.sound('railcharge');
  await fx.wait(0.24);

  // Рельсы и катушки собираются перед стволом.
  const gun = new THREE.Group();
  const steel = solidMaterial({ metalness: 0.4 });
  const rails = [];
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(paint(block(0.12, 0.13, 1.9, { chamfer: 0.03 }), '#fff0d6'), steel);
    const strip = new THREE.Mesh(block(0.03, 0.05, 1.7, { chamfer: 0.01 }), glowMaterial(glow, 1.6));
    strip.position.x = -side * 0.07;
    const half = new THREE.Group().add(rail, strip);
    half.userData.side = side;
    rails.push(half);
    gun.add(half);
  }
  const coils = Array.from({ length: 5 }, (_, i) => {
    const coil = new THREE.Mesh(gear(0.34, 0.08, 6, { hole: 0.74, tooth: 0.12 }), glowMaterial('#4a4380', 1));
    coil.position.z = -0.75 + i * 0.38;
    gun.add(coil);
    return coil;
  });
  const [shot] = shots;
  const to = shot.target();
  const muzzle = new THREE.Vector3();
  const aim = () => {
    robot.point('muzzle', muzzle);
    const direction = to.clone().sub(muzzle).normalize();
    gun.position.copy(muzzle).addScaledVector(direction, 1);
    gun.lookAt(to);
  };

  await fx.spawn(gun, async () => {
    const charging = fx.charge((point) => robot.point('muzzle', point), { color: glow, seconds: 0.95, radius: 0.34 });
    await fx.tween(0.95, (t) => {
      aim();
      const open = ease.outBack(Math.min(1, t * 2.6));
      for (const half of rails) {
        half.position.x = half.userData.side * (0.62 - 0.42 * open);
        half.scale.setScalar(Math.max(0.001, open));
      }
      coils.forEach((coil, i) => {
        coil.scale.setScalar(Math.max(0.001, ease.outBack(Math.min(1, Math.max(0, t * 3 - i * 0.22)))));
        coil.rotation.z = t * (6 + i);
        if (t > 0.35 + i * 0.12) coil.material.color.set('#ffc93c').multiplyScalar(1.8);
      });
      gun.position.y += Math.sin(t * 160) * 0.008 * t;
    });
    await charging;

    fx.sound('rail');
    fx.shake(0.95);
    fx.light(muzzle, glow, 26, 0.45);
    robot.kick({ weaponPitch: 420, push: -4.5, torsoPitch: -230, headPitch: -120 });
    const direction = to.clone().sub(muzzle).normalize();
    const beam = fx.beam(muzzle.clone(), to, { color: glow, radius: 0.27, seconds: 0.6 });
    const length = muzzle.distanceTo(to);
    for (let i = 1; i < 6; i++) {
      fx.ring(muzzle.clone().addScaledVector(direction, (length * i) / 6), { color: i % 2 ? '#ffc93c' : glow, from: 0.2, to: 0.7 + i * 0.22, seconds: 0.5 + i * 0.04, normal: direction });
    }
    fx.stage.hitStop(0.12, 0.12);
    land();
    if (!shot.missed) {
      fx.sound('explosion');
      fx.explosion(to, { size: 1.6 });
      fx.dust(actorFloor(to), { size: 1.3 });
    }
    await fx.tween(0.5, (t) => {
      for (const half of rails) half.position.x = half.userData.side * (0.2 + t * 0.7);
      gun.scale.setScalar(Math.max(0.001, 1 - ease.in(t)));
    });
    await beam;
  });
  actor.rest();
}

/** Точка на полу прямо под местом удара. */
const actorFloor = (point) => new THREE.Vector3(point.x, 0.16, point.z);

/** Каждая грань получает свой цвет из списка. */
function facets(geometry, colors) {
  const shade = new THREE.Color();
  const values = [];
  for (let i = 0; i < geometry.attributes.position.count; i += 3) {
    shade.set(colors[Math.floor(Math.random() * colors.length)]);
    for (let k = 0; k < 3; k++) values.push(shade.r, shade.g, shade.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(values, 3));
  return geometry;
}

/** Диск пилы: зубья наклонены по ходу вращения. */
function sawGeometry() {
  const teeth = 16;
  const shape = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const b = ((i + 0.82) / teeth) * Math.PI * 2;
    if (i === 0) shape.moveTo(Math.cos(a) * 0.4, Math.sin(a) * 0.4);
    else shape.lineTo(Math.cos(a) * 0.4, Math.sin(a) * 0.4);
    shape.lineTo(Math.cos(b) * 0.52, Math.sin(b) * 0.52);
  }
  shape.closePath();
  const disc = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelSegments: 1, bevelSize: 0.012, bevelThickness: 0.012 }).translate(0, 0, -0.015);
  return merge([
    paint(disc, '#dcd8ee', { gradient: 0, jitter: 0.12 }),
    paint(drum(0.19, 0.19, 0.1, 10, { chamfer: 0.02 }).rotateX(Math.PI / 2), '#12a89f', { gradient: 0 }),
    paint(drum(0.08, 0.08, 0.16, 6, { chamfer: 0.02 }).rotateX(Math.PI / 2), '#ff9436', { gradient: 0 }),
    paint(hull([[-0.3, 0.05, 0.03], [-0.26, 0.12, 0.03], [-0.2, 0.05, 0.03], [-0.25, 0.06, 0.05]]), '#ff9436', { gradient: 0 }),
  ]);
}

export const ATTACKS = { laser, saw, punch, lightning, rockets, plasma, railgun };
