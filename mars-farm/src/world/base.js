/**
 * База вокруг оранжереи. Постройки растут вместе с уровнями улучшений,
 * бур крутится, ракета летает, ровер патрулирует окрестности.
 */
import * as THREE from 'three';
import { BALANCE } from '../config/balance.js';
import { ROVER_PATH_RADIUS, SITES } from '../config/layout.js';
import { sunDirection } from './sky.js';
import { createGlow } from './materials.js';
import { disposeModel, ModelBuilder } from './ModelBuilder.js';
import * as Structures from './models/structures.js';
import { heightAt } from './terrain.js';

const ROCKET_HOME_Y = 0;

function place(object, site, rotation = 0) {
  object.position.set(site.x, 0, site.z);
  object.rotation.y = rotation;
  return object;
}

/** Невидимая коробка для клика по постройке. */
function hitBox(info, position, size) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial());
  mesh.position.copy(position);
  mesh.visible = false;
  mesh.userData.site = info;
  mesh.updateMatrixWorld();
  return mesh;
}

function createFlag() {
  const group = new THREE.Group();
  group.add(
    new ModelBuilder({ seed: 97 })
      .cylinder(0.3, 0.4, 0.2, '#6d7580', { p: [0, 0.1, 0] })
      .cylinder(0.05, 0.06, 3.6, '#c9d0d8', { segments: 6, p: [0, 1.9, 0] })
      .ico(0.11, '#ffc94a', { p: [0, 3.76, 0] })
      .toObject(),
  );
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const g = canvas.getContext('2d');
  g.fillStyle = '#ff7a35';
  g.fillRect(0, 0, 256, 160);
  g.fillStyle = '#fff4e8';
  g.beginPath();
  g.arc(128, 80, 52, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3f9c46';
  g.beginPath();
  g.ellipse(106, 70, 30, 16, 0.55, 0, Math.PI * 2);
  g.ellipse(150, 70, 30, 16, -0.55, 0, Math.PI * 2);
  g.fill();
  g.fillRect(124, 74, 8, 44);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.PlaneGeometry(1.5, 0.95, 10, 3);
  geometry.translate(0.75, 0, 0);
  const cloth = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ map: texture, side: THREE.DoubleSide, roughness: 0.9, flatShading: true }),
  );
  cloth.position.set(0.05, 3.15, 0);
  cloth.castShadow = true;
  group.add(cloth);
  const rest = geometry.attributes.position.array.slice();
  return {
    group,
    wave(time) {
      const position = geometry.attributes.position;
      for (let i = 0; i < position.count; i += 1) {
        const x = rest[i * 3];
        position.setZ(i, Math.sin(x * 3.6 - time * 3.2) * 0.12 * (x / 1.5));
      }
      position.needsUpdate = true;
    },
  };
}

export function createBase(game, effects) {
  const group = new THREE.Group();
  const nightGlows = [];
  const hitBoxes = [];

  const addGlow = (parent, color, size, position, strength = 0.7) => {
    const glow = createGlow(color, size, 0);
    glow.position.copy(position);
    parent.add(glow);
    nightGlows.push({ sprite: glow, strength });
    return glow;
  };
  const v = (x, y, z) => new THREE.Vector3(x, y, z);

  // --- жилой модуль ---
  const habitatAngle = Math.atan2(SITES.habitat.z, -SITES.habitat.x);
  const habitat = place(Structures.createHabitat().toObject(), SITES.habitat, habitatAngle);
  group.add(habitat);
  addGlow(habitat, '#ffcf7a', 2.6, v(4.3, 1.5, 0));
  addGlow(habitat, '#ffcf7a', 1.8, v(1.0, 1.7, -3.9), 0.55);
  addGlow(habitat, '#ffcf7a', 1.8, v(0.6, 1.7, 3.0), 0.55);
  const habitatBeacon = createGlow('#ff5a5a', 1.2, 0.8);
  habitatBeacon.position.set(SITES.habitat.x, 5.0, SITES.habitat.z);
  group.add(habitatBeacon);
  const habitatLight = new THREE.PointLight('#ffb766', 0, 12, 1.6);
  habitatLight.position.set(SITES.habitat.x * 0.66, 2.2, SITES.habitat.z * 0.66);
  group.add(habitatLight);
  // Фитолампы оранжереи включаются ночью
  const farmLight = new THREE.PointLight('#e3a8ff', 0, 18, 1.3);
  farmLight.position.set(0, 4.5, 0);
  group.add(farmLight);
  hitBoxes.push(hitBox(
    { id: 'habitat', title: 'Жилой модуль', hint: 'Дом колонистов. Клик — справка об игре', panel: 'help' },
    v(SITES.habitat.x, 2, SITES.habitat.z),
    [6, 4, 6],
  ));

  // --- антенна и флаг ---
  const dish = Structures.createSatelliteDish();
  place(dish.root, SITES.dish);
  group.add(dish.root);
  const flag = createFlag();
  place(flag.group, SITES.flag, 0.5);
  group.add(flag.group);

  // --- площадка дронов ---
  const dronePad = place(Structures.createDronePad().toObject(), SITES.dronePad);
  group.add(dronePad);
  hitBoxes.push(hitBox(
    { id: 'dronePad', title: 'Площадка дронов', hint: 'Дроны помогают на ферме. Клик — стройка', panel: 'shop' },
    v(SITES.dronePad.x, 0.6, SITES.dronePad.z),
    [3.2, 1.2, 3.2],
  ));

  // --- космодром ---
  const pad = place(Structures.createLaunchPad().toObject(), SITES.rocket, 0);
  group.add(pad);
  const rocket = place(Structures.createRocket().toObject(), SITES.rocket, 0);
  group.add(rocket);
  addGlow(pad, '#5ef2c0', 1.3, v(2.0, 0.6, 1.9), 0.8);
  addGlow(pad, '#ffb347', 1.3, v(-0.8, 0.6, 2.65), 0.8);
  const flame = createGlow('#ffb14a', 3, 0);
  group.add(flame);
  hitBoxes.push(hitBox(
    { id: 'rocket', title: 'Грузовая ракета', hint: 'Возит урожай на Землю. Клик — склад и заказы', panel: 'storage' },
    v(SITES.rocket.x, 2.6, SITES.rocket.z),
    [4.6, 5.2, 4.6],
  ));

  // --- ровер ---
  const rover = Structures.createRover();
  group.add(rover.root);
  const headlight = createGlow('#fff0b0', 1.8, 0);
  headlight.position.set(1.05, 0.8, 0);
  rover.root.add(headlight);
  nightGlows.push({ sprite: headlight, strength: 0.6 });

  // --- улучшаемые постройки ---
  const sites = {
    solar: { group: new THREE.Group(), level: -1, parts: [] },
    extractor: { group: new THREE.Group(), level: -1, parts: [] },
    tank: { group: new THREE.Group(), level: -1, parts: [] },
    battery: { group: new THREE.Group(), level: -1, parts: [] },
  };
  place(sites.solar.group, SITES.solar);
  place(sites.extractor.group, SITES.extractor);
  place(sites.tank.group, SITES.tanks);
  place(sites.battery.group, SITES.battery, -0.55);
  Object.values(sites).forEach((site) => group.add(site.group));

  hitBoxes.push(
    hitBox(
      { id: 'solar', title: 'Солнечные панели', hint: 'Дают энергию днём. Клик — стройка', panel: 'shop' },
      v(SITES.solar.x, 1, SITES.solar.z),
      [12, 2.2, 4.4],
    ),
    hitBox(
      { id: 'extractor', title: 'Ледяной бур', hint: 'Добывает воду из марсианского льда. Клик — стройка', panel: 'shop' },
      v(SITES.extractor.x, 1.6, SITES.extractor.z + 0.6),
      [3, 3.4, 4.4],
    ),
    hitBox(
      { id: 'tank', title: 'Водяные баки', hint: 'Запас воды колонии. Клик — стройка', panel: 'shop' },
      v(SITES.tanks.x + 0.7, 1, SITES.tanks.z + 1.4),
      [3, 2, 4.2],
    ),
    hitBox(
      { id: 'battery', title: 'Аккумуляторы', hint: 'Хранят энергию на ночь. Клик — стройка', panel: 'shop' },
      v(SITES.battery.x, 0.9, SITES.battery.z),
      [5, 1.8, 2],
    ),
  );

  // Шкала воды на первом баке
  const gauge = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 1, 0.14),
    new THREE.MeshBasicMaterial({ color: '#5ec8ff', toneMapped: false }),
  );
  gauge.geometry.translate(0, 0.5, 0);
  gauge.position.set(0.55, 0.45, 0.55);

  function builders(id, level) {
    const parts = [];
    const objects = [];
    if (id === 'solar') {
      const count = level * 2;
      const perRow = Math.min(5, Math.max(2, Math.ceil(count / 2)));
      for (let i = 0; i < count; i += 1) {
        const panel = Structures.createSolarPanel();
        const row = Math.floor(i / perRow);
        const inRow = Math.min(perRow, count - row * perRow);
        panel.root.position.set(((i % perRow) - (inRow - 1) / 2) * 2.35, 0, row * -2 + 0.4);
        objects.push(panel.root);
        parts.push(panel);
      }
    } else if (id === 'extractor') {
      const count = 1 + Math.floor((level - 1) / 2);
      for (let i = 0; i < count; i += 1) {
        const drill = Structures.createDrill();
        drill.root.position.set(i === 2 ? 2.3 : 0, 0, i === 2 ? 1.2 : i * 2.5 - (count > 1 ? 1 : 0));
        objects.push(drill.root);
        parts.push(drill);
      }
    } else if (id === 'tank') {
      const slots = [[0, 0], [0, 1.4], [1.35, 0.7], [1.35, 2.1], [0, 2.8]];
      for (let i = 0; i < level + 1; i += 1) {
        const tank = Structures.createTank().toObject();
        tank.scale.setScalar(0.8);
        tank.position.set(slots[i][0], 0, slots[i][1]);
        objects.push(tank);
      }
      objects[0].add(gauge);
    } else {
      for (let i = 0; i < level + 1; i += 1) {
        const battery = Structures.createBattery().toObject();
        battery.position.set((i - level / 2) * 1.15, 0, 0);
        objects.push(battery);
      }
    }
    return { parts, objects };
  }

  function sync() {
    for (const [id, site] of Object.entries(sites)) {
      const level = game.state.upgrades[id];
      if (level === site.level) continue;
      const upgraded = site.level >= 0;
      site.level = level;
      if (id === 'tank') gauge.removeFromParent();
      site.group.children.slice().forEach((child) => {
        site.group.remove(child);
        disposeModel(child);
      });
      const { parts, objects } = builders(id, level);
      site.parts = parts;
      objects.forEach((object) => site.group.add(object));
      if (upgraded) {
        const at = site.group.position;
        effects.burst(v(at.x, 2, at.z), { colors: ['#ffd166', '#5ef2c0', '#ffffff'], count: 60, speed: 4, spread: 1.6 });
      }
    }
  }

  let drillSpeed = 0;
  let drillAngle = 0;
  let launched = false;

  return {
    group,
    nightGlows,
    hitBoxes,
    sync,
    update(dt, time, night) {
      const { state, flows } = game;
      habitatBeacon.material.opacity = Math.sin(time * 3) > 0.6 ? 0.95 : 0.05;
      habitatLight.intensity = night * 14;
      farmLight.intensity = night * 34;
      dish.head.rotation.y = time * 0.18;
      flag.wave(time);

      // Панели поворачиваются вслед за солнцем
      const direction = sunDirection(state.clock.t, new THREE.Vector3());
      const track = direction.y > 0 ? -direction.x * 0.5 : 0;
      for (const panel of sites.solar.parts) {
        panel.head.rotation.z += (track - panel.head.rotation.z) * Math.min(1, dt * 2);
      }

      // Бур
      const producing = flows.water > 0.001;
      drillSpeed += ((producing ? 5 + state.upgrades.extractor : 0) - drillSpeed) * Math.min(1, dt * 2);
      drillAngle += drillSpeed * dt;
      sites.extractor.parts.forEach((drill, i) => {
        drill.shaft.rotation.y = drillAngle + i;
        drill.shaft.position.y = Math.sin(drillAngle * 0.45 + i * 2) * 0.12;
      });
      if (producing && Math.random() < dt * 5 && sites.extractor.parts.length) {
        const drill = sites.extractor.parts[Math.floor(Math.random() * sites.extractor.parts.length)];
        const at = drill.root.getWorldPosition(new THREE.Vector3());
        effects.burst(at.setY(0.35), { colors: ['#cdf3ff', '#d98a62'], count: 2, speed: 1.4, spread: 0.5, gravity: -6, size: 0.8 });
      }

      gauge.scale.y = Math.max(0.02, (state.water / game.stats.waterCapacity) * 1.15);

      // Ракета: взлёт → полёт → посадка
      const away = state.rocketAway;
      let height = ROCKET_HOME_Y;
      let visible = true;
      let thrust = 0;
      if (away > 0) {
        const elapsed = BALANCE.rocket.awayTime - away;
        if (elapsed < 3.5) {
          height = (elapsed / 3.5) ** 2.2 * 45;
          thrust = 1;
        } else if (away < 4.5) {
          height = (away / 4.5) ** 2 * 45;
          thrust = 0.8;
        } else {
          visible = false;
        }
      }
      if (thrust > 0 && !launched) {
        effects.burst(v(SITES.rocket.x, 0.5, SITES.rocket.z), { colors: ['#e7b291', '#cf8b67', '#f6d3b8'], count: 80, speed: 6, spread: 1.5, gravity: -1, size: 2.4, flat: true });
      }
      launched = thrust > 0;
      rocket.visible = visible;
      rocket.position.y = height;
      flame.position.set(SITES.rocket.x, height + 0.25, SITES.rocket.z);
      flame.material.opacity = visible && thrust > 0 ? 0.75 + Math.random() * 0.25 : 0;
      flame.scale.setScalar(2.4 + Math.random() * 0.8);
      if (visible && thrust > 0) {
        effects.burst(v(SITES.rocket.x, height + 0.45, SITES.rocket.z), { colors: ['#ffd166', '#ff8a3d', '#fff1c1'], count: 5, speed: 1.5, spread: 0.3, gravity: -14, size: 1.9, life: 0.55 });
      }

      // Ровер
      const angle = time * 0.055 + 1.2;
      const x = Math.cos(angle) * ROVER_PATH_RADIUS;
      const z = Math.sin(angle) * ROVER_PATH_RADIUS;
      rover.root.position.set(x, heightAt(x, z) + 0.02 + Math.abs(Math.sin(time * 6)) * 0.015, z);
      rover.root.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
      rover.wheels.forEach((wheel) => {
        wheel.rotation.z = -time * 3.5;
      });
      if (Math.random() < dt * 8) {
        const back = v(x + Math.sin(angle) * 1.1, 0.15, z - Math.cos(angle) * 1.1);
        effects.burst(back, { colors: ['#d08a65', '#b86a4a'], count: 1, speed: 0.6, spread: 0.3, gravity: -0.5, size: 1.8, life: 1.4 });
      }
    },
  };
}
