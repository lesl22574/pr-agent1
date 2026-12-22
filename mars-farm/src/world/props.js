import * as THREE from 'three';
import { COLORS } from '../config.js';

// Декор и постройки: купол-теплица, жилой модуль, солнечные панели,
// антенна, ровер, флаг, фонари. Всё low-poly, на примитивах.

const metal = () => new THREE.MeshStandardMaterial({ color: COLORS.metal, roughness: 0.45, metalness: 0.35, flatShading: true });
const metalDark = () => new THREE.MeshStandardMaterial({ color: COLORS.metalDark, roughness: 0.6, metalness: 0.3, flatShading: true });
const white = () => new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.7, flatShading: true });
const orange = () => new THREE.MeshStandardMaterial({ color: COLORS.accent, roughness: 0.6, flatShading: true });

function shadowed(mesh) { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; }

export function createGreenhouse() {
  const g = new THREE.Group();
  const R = 13.5;
  // Прозрачный купол
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(R, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({
      color: COLORS.dome, transparent: true, opacity: 0.12,
      roughness: 0.18, metalness: 0, side: THREE.FrontSide, depthWrite: false,
    })
  );
  dome.position.y = 0.1;
  g.add(dome);

  // Рёбра купола
  const ribMat = metalDark();
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(R, 0.09, 6, 24, Math.PI / 2), ribMat);
    rib.rotation.y = a;
    rib.rotation.z = 0;
    rib.position.y = 0.1;
    // повёрнутая дуга: торус лежит в плоскости XY после поворота
    rib.rotation.set(0, a, Math.PI / 2);
    g.add(rib);
  }
  // Кольцо-ободок по основанию купола (не сплошной диск — грядки должны быть видны)
  const base = shadowed(new THREE.Mesh(new THREE.TorusGeometry(R, 0.28, 8, 40), metalDark()));
  base.rotation.x = Math.PI / 2;
  base.position.y = 0.18;
  g.add(base);
  const skirt = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(R + 0.15, R + 0.35, 0.35, 40, 1, true), metalDark()));
  skirt.position.y = 0.17;
  g.add(skirt);

  // Маяк на вершине
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xff5533, emissive: 0xff2200, emissiveIntensity: 2 }));
  beacon.position.y = R + 0.5;
  beacon.name = 'beacon';
  g.add(beacon);
  const mast = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6), metalDark()));
  mast.position.y = R - 0.2;
  g.add(mast);

  g.name = 'greenhouse';
  return g;
}

export function createHabitat() {
  const g = new THREE.Group();
  // Горизонтальный цилиндр-модуль
  const body = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 5.2, 12), white()));
  body.rotation.z = Math.PI / 2;
  body.position.y = 1.7;
  g.add(body);
  // Торцы
  for (const s of [-1, 1]) {
    const cap = shadowed(new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), orange()));
    cap.rotation.z = s * Math.PI / 2;
    cap.position.set(s * 2.6, 1.7, 0);
    g.add(cap);
  }
  // Опоры
  for (const x of [-1.8, 1.8]) {
    const leg = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, 2.2), metalDark()));
    leg.position.set(x, 0.55, 0);
    g.add(leg);
  }
  // Иллюминаторы
  const glow = new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffc95e, emissiveIntensity: 1.6 });
  for (let i = -1; i <= 1; i++) {
    const win = new THREE.Mesh(new THREE.CircleGeometry(0.32, 12), glow);
    win.position.set(i * 1.4, 1.9, 1.61);
    g.add(win);
  }
  // Труба
  const pipe = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.6, 8), metal()));
  pipe.position.set(-1.6, 3.4, 0);
  g.add(pipe);
  g.name = 'habitat';
  return g;
}

export function createSolarPanels() {
  const g = new THREE.Group();
  const panelMat = new THREE.MeshStandardMaterial({ color: COLORS.solar, roughness: 0.25, metalness: 0.6, flatShading: true });
  const panel = shadowed(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 2), panelMat));
  panel.rotation.x = -0.5;
  panel.position.y = 1.1;
  g.add(panel);
  const pole = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), metalDark()));
  pole.position.y = 0.55;
  g.add(pole);
  const leg = shadowed(new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.1, 0.12), metalDark()));
  leg.position.y = 0.1;
  g.add(leg);
  g.name = 'solar-panel';
  return g;
}

export function createWaterExtractor() {
  const g = new THREE.Group();
  const tank = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 1.45, 8), white()));
  tank.position.y = 0.85;
  g.add(tank);
  const top = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 0.2, 8), orange()));
  top.position.y = 1.67;
  g.add(top);
  const pipe = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.1, 6), metalDark()));
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(0.8, 0.55, 0);
  g.add(pipe);
  const indicator = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshStandardMaterial({ color: 0x5ee7d1, emissive: 0x22bba0, emissiveIntensity: 1.3 }));
  indicator.position.set(0, 1.1, 0.72);
  g.add(indicator);
  g.name = 'water-extractor';
  return g;
}

export function createAntenna() {
  const g = new THREE.Group();
  const mast = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 6, 8), metal()));
  mast.position.y = 3;
  g.add(mast);
  const dish = shadowed(new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 3), white()));
  dish.rotation.x = Math.PI * 0.75;
  dish.position.y = 6.2;
  g.add(dish);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x66ffcc, emissive: 0x22ffaa, emissiveIntensity: 2 }));
  tip.position.y = 6.4;
  tip.name = 'antennaTip';
  g.add(tip);
  g.name = 'antenna';
  return g;
}

export function createRover() {
  const g = new THREE.Group();
  const body = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 1.1), orange()));
  body.position.y = 0.75;
  g.add(body);
  const deck = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 0.9), metalDark()));
  deck.position.y = 1.15;
  g.add(deck);
  const mast = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), metal()));
  mast.position.set(0.6, 1.6, 0);
  g.add(mast);
  const cam = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.2), metalDark()));
  cam.position.set(0.6, 2.05, 0);
  g.add(cam);
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.22, 10);
  const wheelMat = metalDark();
  for (const [x, z] of [[-0.65, 0.55], [0, 0.55], [0.65, 0.55], [-0.65, -0.55], [0, -0.55], [0.65, -0.55]]) {
    const w = shadowed(new THREE.Mesh(wheelGeo, wheelMat));
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.34, z);
    g.add(w);
  }
  g.name = 'rover';
  return g;
}

export function createFlag() {
  const g = new THREE.Group();
  const pole = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 6), metal()));
  pole.position.y = 1.7;
  g.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9, 6, 1),
    new THREE.MeshStandardMaterial({ color: 0xff5533, side: THREE.DoubleSide, flatShading: true }));
  flag.position.set(0.78, 3.0, 0);
  flag.name = 'flag';
  g.add(flag);
  g.userData.flag = flag;
  g.name = 'flag';
  return g;
}

export function createLamps() {
  const g = new THREE.Group();
  const poleMat = metalDark();
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffdf8a, emissiveIntensity: 0 });
  g.userData.bulbMat = bulbMat;
  const positions = [[-9, -9], [9, -9], [-9, 9], [9, 9], [0, -12], [0, 12]];
  for (const [x, z] of positions) {
    const pole = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.6, 6), poleMat));
    pole.position.set(x, 1.3, z);
    g.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), bulbMat);
    bulb.position.set(x, 2.7, z);
    g.add(bulb);
  }
  g.name = 'lamps';
  return g;
}

export function createCrates() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xb07a3f, roughness: 0.9, flatShading: true });
  const mat2 = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.9, flatShading: true });
  const spots = [[-6.5, 5.5, 0.4], [-5.6, 6.2, 0.9], [-6.1, 5.4, 1.5], [7.2, -4.5, 0.2], [7.9, -5.2, 0.7]];
  for (const [x, z, r] of spots) {
    const c = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), Math.random() > 0.5 ? mat : mat2));
    c.position.set(x, 0.45, z);
    c.rotation.y = r;
    g.add(c);
  }
  g.name = 'crates';
  return g;
}

// Пыль, дрейфующая в воздухе.
export function createDust(count) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 90;
    pos[i * 3 + 1] = Math.random() * 9 + 0.3;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    seed[i] = Math.random() * Math.PI * 2;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xffc9a0, size: 0.14, transparent: true, opacity: 0.55, depthWrite: false });
  const points = new THREE.Points(geo, mat);
  points.name = 'dust';
  points.userData = { seed, base: pos.slice() };
  return points;
}

export function updateDust(points, t) {
  const pos = points.geometry.attributes.position;
  const { seed, base } = points.userData;
  for (let i = 0; i < seed.length; i++) {
    pos.array[i * 3] = base[i * 3] + Math.sin(t * 0.12 + seed[i]) * 3 + t * 0.35 % 90 - 45;
    pos.array[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.4 + seed[i] * 2) * 0.5;
    pos.array[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.1 + seed[i]) * 3;
  }
  pos.needsUpdate = true;
}
