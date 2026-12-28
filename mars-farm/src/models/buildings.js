import * as THREE from 'three';
import { C } from './palette.js';
import { Kit } from './kit.js';

/**
 * Модели малых построек. Каждая функция получает уровень и возвращает
 *   { group, tick?(ctx) }
 * где ctx = { dt, time, sun: Vector3, energy, water, powered } — энергия и вода в долях 0…1.
 *
 * Новая постройка: добавьте запись в config/buildings.js и функцию с тем же id сюда.
 */

/** Общая плита под каждую постройку. */
function foundation(k, size = 3) {
  k.bevel(size, 0.5, size, 0.09, C.cream, { y: -0.24, vary: 0.03 }); // край уходит под землю: она слегка неровная
  k.bevel(size - 0.36, 0.06, size - 0.36, 0.03, C.sand, { y: 0.26, vary: 0.03 });
  const half = size / 2 - 0.2;
  for (const x of [-half, half]) for (const z of [-half, half]) k.cyl(0.07, 0.07, 0.05, 6, C.steel, { x, z, y: 0.25 });
}

function solarPanel(k, w, h, cols, rows) {
  k.box(w, 0.07, h, C.white);
  const cw = (w - 0.12) / cols;
  const ch = (h - 0.12) / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      k.box(cw - 0.045, 0.03, ch - 0.045, '#24408c', {
        x: (i - (cols - 1) / 2) * cw,
        z: (j - (rows - 1) / 2) * ch,
        y: 0.065,
        vary: 0.22,
        gloss: 0.9,
      });
    }
  }
}

export const BUILDING_MODELS = {
  solar(level) {
    const group = new THREE.Group();
    const base = new Kit(11);
    foundation(base);
    base.cyl(0.13, 0.2, 1.25, 7, C.white, { y: 0.3 });
    base.cyl(0.24, 0.3, 0.16, 7, C.orange, { y: 0.3 });
    base.box(0.5, 0.42, 0.34, C.steel, { x: 0.95, z: 0.85, y: 0.3 });
    base.box(0.3, 0.06, 0.02, C.teal, { x: 0.95, z: 1.03, y: 0.52, glow: 0.7, night: 1 });
    group.add(base.mesh());

    const head = new Kit(12);
    head.cyl(0.1, 0.1, 0.5, 6, C.steel, { rz: Math.PI / 2, x: 0.25, y: -0.1 });
    const layout = [
      [[0, 0, 2.5, 1.55, 5, 3]],
      [[-0.92, 0, 1.75, 1.75, 4, 4], [0.92, 0, 1.75, 1.75, 4, 4]],
      [[-1.05, -0.8, 2, 1.5, 4, 3], [1.05, -0.8, 2, 1.5, 4, 3], [-1.05, 0.8, 2, 1.5, 4, 3], [1.05, 0.8, 2, 1.5, 4, 3]],
    ][level - 1];
    for (const [x, z, w, h, cols, rows] of layout) head.at({ x, z }, () => solarPanel(head, w, h, cols, rows));
    if (level > 1) head.box(level === 2 ? 3 : 3.4, 0.08, 0.1, C.steel, { y: -0.06 });

    const yaw = new THREE.Group();
    yaw.position.y = level === 3 ? 1.85 : 1.6;
    const tilt = head.mesh();
    yaw.add(tilt);
    group.add(yaw);
    if (level === 3) base.cyl(0.13, 0.13, 0.3, 7, C.white, { y: 1.5 });

    return {
      group,
      tick({ dt, sun }) {
        // Панель плавно следит за солнцем, а ночью ложится горизонтально
        const up = sun.y > 0.02;
        const targetYaw = up ? Math.atan2(sun.x, sun.z) : 0;
        const targetTilt = up ? Math.min(0.95, Math.acos(Math.min(1, sun.y))) : 0.12;
        const k = 1 - Math.exp(-dt * 1.2);
        yaw.rotation.y += Math.atan2(Math.sin(targetYaw - yaw.rotation.y), Math.cos(targetYaw - yaw.rotation.y)) * k;
        tilt.rotation.x += (targetTilt - tilt.rotation.x) * k;
      },
    };
  },

  drill(level) {
    const group = new THREE.Group();
    const k = new Kit(21);
    foundation(k);
    const foot = 0.82;
    const top = 0.24;
    const height = 3.3;
    k.at({ x: -0.35, z: -0.25, y: 0.3 }, () => {
      for (const x of [-1, 1]) {
        for (const z of [-1, 1]) k.beam([x * foot, 0, z * foot], [x * top, height, z * top], 0.055, C.white, { end: 0.045 });
      }
      for (const t of [0.24, 0.5, 0.74]) {
        const r = foot + (top - foot) * t;
        const next = foot + (top - foot) * (t + 0.24);
        for (let side = 0; side < 4; side++) {
          k.at({ ry: (side * Math.PI) / 2 }, () => {
            k.beam([-r, height * t, r], [r, height * t, r], 0.035, C.orange);
            k.beam([-r, height * t, r], [next, height * (t + 0.24), next], 0.022, C.grey);
          });
        }
      }
      k.bevel(0.72, 0.3, 0.72, 0.06, C.orange, { y: height - 0.05 });
      k.ico(0.1, 1, C.red, { y: height + 0.34, glow: 0.5, night: 1.8 });
      k.cyl(0.3, 0.36, 0.16, 8, C.dark);
    });
    // Баки для талой воды: по одному на уровень
    const spots = [[1, 0.75], [1, -0.55], [0.1, 1.05]];
    for (let i = 0; i < level; i++) {
      const [x, z] = spots[i];
      k.at({ x, z, y: 0.3 }, () => {
        k.cyl(0.4, 0.4, 1.05, 9, C.white);
        k.cyl(0.42, 0.42, 0.26, 9, C.blue, { y: 0.42, top: C.ice, gloss: 0.8, night: 0.5 });
        k.cap(0.4, 9, 2, C.cream, { y: 1.05, sy: 0.5 });
        k.cyl(0.07, 0.07, 0.14, 6, C.steel, { y: 1.22 });
      });
    }
    k.beam([0.1, 0.5, 0.2], [0.75, 0.62, 0.65], 0.055, C.steel);
    k.at({ x: -1.12, z: 1.08, y: 0.28 }, () => {
      k.ico(0.2, 0, C.ice, { y: 0.08, jitter: 0.03, gloss: 0.7 });
      k.ico(0.14, 0, '#dff6fb', { x: 0.24, y: 0.05, z: 0.08, jitter: 0.02, gloss: 0.7 });
      k.ico(0.12, 0, C.ice, { x: -0.04, y: 0.06, z: 0.24, jitter: 0.02, gloss: 0.7 });
    });
    group.add(k.mesh());

    const bit = new Kit(22);
    bit.cyl(0.055, 0.055, 2.6, 6, C.steel);
    for (let i = 0; i < 16; i++) bit.box(0.36, 0.035, 0.15, i % 2 ? '#c9c5cd' : C.grey, { y: 0.1 + i * 0.075, ry: i * 0.55, rz: 0.12 });
    bit.cone(0.16, 0.34, 6, C.dark, { rx: Math.PI, y: 0.1 });
    bit.cyl(0.2, 0.2, 0.2, 7, C.yellow, { y: 2.3 });
    const auger = bit.mesh();
    auger.position.set(-0.35, 0.55, -0.25);
    group.add(auger);

    let phase = 0;
    return {
      group,
      tick({ dt, powered }) {
        if (!powered) return;
        phase += dt;
        auger.rotation.y -= dt * 3.4;
        auger.position.y = 0.55 + Math.sin(phase * 0.9) * 0.28;
      },
    };
  },

  battery(level) {
    const group = new THREE.Group();
    const k = new Kit(31);
    foundation(k);
    const spots = level === 1 ? [0] : level === 2 ? [-0.62, 0.62] : [-0.9, 0, 0.9];
    const w = level === 3 ? 0.78 : 0.98;
    for (const x of spots) {
      k.at({ x, y: 0.3 }, () => {
        k.bevel(w, 1.75, 1.15, 0.08, C.white, { vary: 0.03 });
        k.box(w - 0.2, 1.32, 0.04, C.black, { y: 0.24, z: 0.575 });
        k.box(w - 0.1, 0.1, 1.24, C.orange, { y: 1.62 });
        k.cyl(0.08, 0.08, 0.12, 6, C.steel, { y: 1.75, z: -0.2 });
        for (const y of [0.5, 0.8, 1.1]) k.box(0.02, 0.1, 0.7, C.grey, { x: w / 2 + 0.005, y });
      });
    }
    k.beam([-1.2, 0.42, 1.2], [1.2, 0.42, 1.2], 0.045, C.dark);
    group.add(k.mesh());

    // Полоски заряда идут снизу вверх: видно столько, сколько накоплено
    const SEGMENTS = 6;
    const bars = new Kit(32);
    for (let i = 0; i < SEGMENTS; i++) {
      for (const x of spots) bars.box(w - 0.32, 0.15, 0.03, i === 0 ? C.yellow : '#6be08a', { x, y: 0.6 + i * 0.205, z: 0.6, glow: 1, night: 1 });
    }
    const gauge = bars.mesh({ castShadow: false });
    const total = gauge.geometry.attributes.position.count;
    group.add(gauge);
    return {
      group,
      tick({ energy }) {
        gauge.geometry.setDrawRange(0, (Math.ceil(energy * SEGMENTS) * total) / SEGMENTS);
      },
    };
  },

  tank(level) {
    const group = new THREE.Group();
    const k = new Kit(41);
    foundation(k);
    const spots = level === 1 ? [[0, 0, 0.92]] : level === 2 ? [[-0.68, 0, 0.64], [0.68, 0, 0.64]] : [[-0.68, 0.42, 0.62], [0.68, 0.42, 0.62], [0, -0.68, 0.66]];
    const gauge = new Kit(42);
    for (const [x, z, r] of spots) {
      k.at({ x, z, y: 0.3 }, () => {
        k.around(4, () => k.beam([0, 0, r * 0.86], [0, 0.45, r * 0.8], 0.06, C.steel), 0.78);
        k.cyl(r, r, 1.7, 11, C.white, { y: 0.42, vary: 0.03 });
        k.cap(r, 11, 3, C.cream, { y: 2.12, sy: 0.45 });
        k.cyl(r + 0.025, r + 0.025, 0.12, 11, C.teal, { y: 0.62 });
        k.cyl(r + 0.025, r + 0.025, 0.12, 11, C.teal, { y: 1.85 });
        k.cyl(0.14, 0.16, 0.12, 7, C.orange, { y: 2.12 + r * 0.42 });
        k.box(0.3, 1.02, 0.06, C.black, { y: 0.79, z: r - 0.01 });
      });
      gauge.box(0.2, 0.92, 0.05, C.blue, { x, z: z + r + 0.02, top: '#7fdcf0', glow: 0.5, night: 0.7, gloss: 0.6 });
    }
    group.add(k.mesh());
    const water = gauge.mesh({ castShadow: false });
    water.position.y = 1.14;
    group.add(water);
    return {
      group,
      tick: ({ water: ratio }) => {
        water.scale.y = Math.max(0.03, ratio);
      },
    };
  },

  antenna(level) {
    const group = new THREE.Group();
    const k = new Kit(51);
    foundation(k);
    const height = 2.2 + level * 0.35;
    k.around(3, () => {
      k.beam([0, 0.3, 0.85], [0, height, 0.16], 0.06, C.white);
      k.beam([0, 1, 0.65], [Math.sin(2.09) * 0.65, 1, Math.cos(2.09) * 0.65], 0.03, C.orange);
      k.beam([0, 1.75, 0.38], [Math.sin(2.09) * 0.38, 1.75, Math.cos(2.09) * 0.38], 0.03, C.orange);
    });
    k.cyl(0.26, 0.3, 0.18, 8, C.steel, { y: height - 0.05 });
    k.bevel(0.7, 0.62, 0.5, 0.06, C.teal, { x: 0.95, z: -0.85, y: 0.3 });
    k.box(0.4, 0.1, 0.02, C.lamp, { x: 0.95, z: -0.59, y: 0.6, glow: 0.4, night: 1.6 });
    group.add(k.mesh());

    const dish = (r, seed) => {
      const d = new Kit(seed);
      d.lathe([[0, 0], [r * 0.45, r * 0.06], [r * 0.8, r * 0.22], [r, r * 0.42], [r * 0.95, r * 0.43], [r * 0.76, r * 0.26], [r * 0.4, r * 0.1], [0, r * 0.05]], 12, C.white, { vary: 0.04 });
      d.around(3, () => d.beam([0, r * 0.28, r * 0.78], [0, r * 0.82, 0.03], 0.018, C.grey));
      d.ico(0.075, 1, C.orange, { y: r * 0.84 });
      d.cyl(0.12, 0.16, 0.16, 7, C.steel, { y: -0.14 });
      return d.mesh();
    };
    const main = dish(1.12, 52);
    const head = new THREE.Group();
    head.position.y = height + 0.24;
    main.rotation.x = 0.85;
    head.add(main);
    group.add(head);

    let second;
    if (level > 1) {
      second = new THREE.Group();
      second.position.set(-0.95, 1.05, 0.75);
      const small = dish(0.55, 53);
      small.rotation.x = 1;
      const post = new Kit(54);
      post.cyl(0.06, 0.08, 0.75, 6, C.white, { y: -0.75 });
      second.add(small);
      group.add(post.mesh().translateX(-0.95).translateY(1).translateZ(0.75), second);
    }
    const beacon = new Kit(55);
    beacon.cyl(0.025, 0.03, 0.7, 5, C.white);
    beacon.ico(0.085, 1, C.red, { y: 0.74, glow: 2.2 });
    const lamp = beacon.mesh({ castShadow: false });
    lamp.position.set(0.3, height, -0.3);
    group.add(lamp);
    return {
      group,
      tick({ time, dt, powered }) {
        if (!powered) return;
        head.rotation.y = Math.sin(time * 0.16) * 1.5;
        if (second) second.rotation.y -= dt * 0.35;
      },
    };
  },
};

/**
 * Модели новых построек. Пока это простые формы в фирменных цветах: их можно заменить
 * на детальные модели, не меняя ни конфиги, ни логику.
 */
function plainBuilding(build) {
  return (level) => {
    const group = new THREE.Group();
    const k = new Kit(20 + level);
    foundation(k);
    build(k, level);
    group.add(k.mesh());
    return { group };
  };
}

Object.assign(BUILDING_MODELS, {
  condenser: plainBuilding((k, level) => {
    k.cyl(0.42, 0.5, 0.9 + level * 0.2, 8, C.white, { y: 0.7 });
    k.cone(0.46, 0.3, 8, C.teal, { y: 1.3 + level * 0.2 });
    k.cyl(0.05, 0.05, 0.9, 5, C.steel, { x: 0.5, y: 0.7, z: 0.2 });
  }),
  compost: plainBuilding((k, level) => {
    k.box(1.3, 0.5 + level * 0.12, 1.1, '#7a5a3a', { y: 0.45 });
    k.box(1.4, 0.12, 1.2, '#5fa84a', { y: 0.9 + level * 0.12 });
    k.cyl(0.14, 0.14, 0.4, 6, C.steel, { x: 0.5, y: 1.1, z: -0.3 });
  }),
  wind(level) {
    return plainBuilding((k) => {
      k.cyl(0.07, 0.1, 2.4 + level * 0.3, 6, C.white, { y: 1.3 + level * 0.15 });
      for (let i = 0; i < 3; i++) {
        k.at({ rz: (i * 2 * Math.PI) / 3 + 0.2, y: 2.6 + level * 0.3, z: 0.1 }, () => k.box(0.12, 0.9, 0.04, C.white, { y: 0.45 }));
      }
      k.cyl(0.14, 0.14, 0.2, 6, C.orange, { y: 2.6 + level * 0.3, z: 0.1 });
    })(level);
  },
  coop: plainBuilding((k, level) => {
    k.box(1.4, 0.9, 1.2, '#f2e3c6', { y: 0.7 });
    k.cone(1.0, 0.6, 4, '#c94b2e', { y: 1.4, ry: Math.PI / 4 });
    k.box(0.4, 0.5, 0.05, C.dark, { y: 0.55, z: 0.62 });
    for (let i = 0; i < level; i++) k.ico(0.12, 0, '#fff6e0', { x: -0.5 + i * 0.5, y: 0.2, z: 0.9 });
  }),
  beehive: plainBuilding((k, level) => {
    for (let i = 0; i < level + 1; i++) k.cyl(0.36, 0.4, 0.3, 8, '#f2b632', { y: 0.45 + i * 0.32, top: '#ffd76a' });
    k.cone(0.4, 0.22, 8, C.orange, { y: 0.45 + (level + 1) * 0.32 });
  }),
  lab: plainBuilding((k, level) => {
    // Лаборатория: белый корпус с бирюзовой полосой, купол-обсерватория и антенна.
    k.bevel(2.2, 1.9, 2.0, 0.06, C.white, { y: 1.45 });
    k.box(2.24, 0.14, 2.04, C.teal, { y: 0.62 });
    k.bevel(2.4, 0.16, 2.2, 0.04, C.teal, { y: 2.45 });
    k.cap(0.72, 10, 4, C.cream, { y: 2.6, sy: 0.75, vary: 0.03 });
    for (const x of [-0.65, 0, 0.65]) {
      k.box(0.42, 0.55, 0.04, '#9fe6e0', { x, y: 1.5, z: 1.02, night: 1.6, gloss: 0.7 });
    }
    k.box(0.42, 0.55, 0.04, '#9fe6e0', { x: -0.65, y: 2.0, z: 1.02, night: 1.6, gloss: 0.7 });
    k.box(0.42, 0.55, 0.04, '#9fe6e0', { x: 0.65, y: 2.0, z: 1.02, night: 1.6, gloss: 0.7 });
    k.box(0.44, 0.7, 0.05, C.dark, { x: 0, y: 0.7, z: 1.02 });
    k.box(0.5, 0.06, 0.1, C.teal, { y: 1.0, z: 1.1, glow: 0.8, night: 1 });
    k.cyl(0.03, 0.04, 0.9 + level * 0.15, 5, C.steel, { x: -0.8, y: 3.0, z: -0.6 });
    k.ico(0.07, 1, C.red, { x: -0.8, y: 3.5 + level * 0.15, z: -0.6, glow: 1.6, night: 2 });
    for (let i = 0; i < level; i++) k.box(0.34, 0.05, 0.34, C.teal, { x: 0.85 - i * 0.4, y: 2.6, z: -0.8, glow: 0.4, night: 0.9 });
  }),
  cowPen: plainBuilding((k, level) => {
    // Коровник: высокий красный амбар с белой отделкой, сеновал и силос; коровы у загона.
    k.bevel(1.9, 2.0, 1.7, 0.05, C.rust, { y: 1.15 });
    k.cone(1.45, 1.1, 4, C.cream, { y: 2.9, ry: Math.PI / 4 });
    k.box(0.9, 0.06, 0.06, C.white, { y: 2.2, z: 0.87 });
    for (const x of [-0.85, 0.85]) k.box(0.05, 2.0, 0.05, C.white, { x, y: 1.15, z: 0.88 });
    k.box(0.62, 1.05, 0.05, C.dark, { y: 0.7, z: 0.88 });
    k.ico(0.1, 1, C.lamp, { y: 1.5, z: 0.92, glow: 0.4, night: 1.6 });
    for (const x of [-0.6, 0.6]) k.box(0.4, 0.36, 0.05, '#ffcf8a', { x, y: 1.55, z: 0.88, night: 1.8, gloss: 0.6 });
    k.box(1.0, 0.4, 0.9, C.yellow, { x: 1.55, y: 0.2, z: 0.2, ry: 0.2 });
    k.box(0.9, 0.36, 0.9, C.orange, { x: 1.55, y: 0.58, z: 0.2, ry: 0.2 });
    k.cyl(0.26, 0.26, 1.8 + level * 0.25, 8, C.steel, { x: -1.45, y: 1.1, z: -0.5 });
    k.cone(0.3, 0.4, 8, C.steel, { x: -1.45, y: 2.2 + level * 0.25, z: -0.5 });
    // Коровы: белая с пятнами и коричневая, у ограды.
    k.at({ x: -0.2, z: 1.9 }, () => {
      k.bevel(0.8, 0.5, 0.4, 0.06, '#fff6e6', { y: 0.45 });
      k.box(0.3, 0.2, 0.42, '#8a5a3a', { x: 0.1, y: 0.5, z: 0 });
      k.bevel(0.36, 0.34, 0.34, 0.05, '#fff6e6', { x: 0.5, y: 0.6, z: 0 });
      for (const [x, z] of [[-0.25, -0.12], [0.25, -0.12], [-0.25, 0.12], [0.25, 0.12]]) k.cyl(0.05, 0.05, 0.35, 4, '#8a5a3a', { x, y: 0.0, z });
    });
    k.at({ x: 0.9, z: 2.0, ry: -0.3 }, () => {
      k.bevel(0.7, 0.45, 0.36, 0.06, '#8a5a3a', { y: 0.42 });
      k.bevel(0.3, 0.3, 0.3, 0.05, '#fff6e6', { x: 0.45, y: 0.55 });
    });
    for (let i = 0; i < level; i++) k.box(0.1, 0.3, 0.1, C.steel, { x: 0.8 - i * 0.22, y: 0.2, z: 1.0 });
  }),
  sheepPen: plainBuilding((k, level) => {
    // Овчарня: высокий деревянный навес на сваях, загон с белыми овцами и кормушка.
    for (const [x, z] of [[-1.05, -0.9], [1.05, -0.9], [-1.05, 0.7], [1.05, 0.7]]) k.cyl(0.07, 0.08, 2.0, 5, C.sand, { x, z, y: 0.9 });
    k.bevel(2.4, 0.12, 2.0, 0.04, C.sand, { y: 2.0 });
    k.cone(1.55, 0.9, 4, '#e9d9bd', { y: 2.5, ry: Math.PI / 4 });
    for (const x of [-1.0, -0.45, 0.1, 0.65, 1.2]) k.box(0.1, 0.1, 1.6, C.sand, { x: x * 0.95, y: 0.6, z: -0.1 });
    for (const z of [-0.9, 0.7]) k.box(2.1, 0.06, 0.06, C.white, { y: 1.0, z });
    // Овцы: пушистые облака с тёмной головой.
    const flock = [[-0.5, 0.2], [0.2, 0.3], [0.7, -0.2], [-0.2, -0.4]];
    for (const [i, [x, z]] of flock.slice(0, 3 + Math.min(level, 1)).entries()) {
      k.ico(0.34, 1, '#fffaf0', { x, y: 0.42, z, sx: 1.3, vary: 0.03 });
      k.ico(0.14, 0, '#3a3440', { x: x + 0.3, y: 0.46, z: z + (i % 2 ? 0.08 : -0.08) });
    }
    k.cyl(0.32, 0.26, 0.2, 8, C.steel, { x: -0.1, y: 0.1, z: 1.2 });
    k.bevel(0.7, 0.22, 0.34, 0.05, C.sand, { x: 1.4, y: 0.1, z: 1.2, ry: 0.2 });
    for (let i = 0; i < level; i++) k.ico(0.12, 1, C.white, { x: 1.5 - i * 0.25, y: 2.8, z: -0.9, glow: 0.2 });
  }),
  greenhouse: plainBuilding((k, level) => {
    k.box(1.2, 0.9 + level * 0.3, 1.2, '#bfe9e0', { y: 0.7 + level * 0.15 });
    k.cap(0.85, 6, 2, C.teal, { y: 1.2 + level * 0.3 });
    for (let i = 0; i < level; i++) k.box(1.22, 0.04, 1.22, '#5fb14a', { y: 0.5 + i * 0.4 });
  }),
  kitchen: plainBuilding((k, level) => {
    // Кухня: оранжевый корпус, навес над входом, труба с дымом и вывеска.
    k.bevel(2.3, 1.7, 2.0, 0.06, C.orange, { y: 1.35 });
    k.bevel(2.5, 0.18, 2.2, 0.05, C.cream, { y: 2.3 });
    k.box(2.0, 0.1, 0.5, C.yellow, { y: 1.28, z: 1.25, rx: 0.2 });
    for (const x of [-0.7, 0.7]) {
      k.box(0.46, 0.46, 0.05, '#ffcf8a', { x, y: 1.5, z: 1.02, night: 2, gloss: 0.7 });
    }
    k.box(0.46, 0.7, 0.05, C.dark, { x: 0, y: 0.75, z: 1.02 });
    k.box(1.6, 0.3, 0.06, C.cream, { y: 2.0, z: 1.02 });
    k.box(1.3, 0.1, 0.06, C.orange, { y: 2.0, z: 1.06, glow: 0.6, night: 1.2 });
    k.cyl(0.14, 0.18, 1.0 + level * 0.2, 6, C.steel, { x: 0.7, y: 2.8, z: -0.5 });
    k.ico(0.16, 1, C.white, { x: 0.7, y: 3.9 + level * 0.2, z: -0.5, sy: 0.7, glow: 0.2 });
    for (let i = 0; i < level; i++) k.box(0.4, 0.06, 0.4, C.red, { x: -0.7 + i * 0.5, y: 2.42, z: -0.6 });
  }),
});
