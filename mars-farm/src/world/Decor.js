import * as THREE from 'three';
import { MAP } from '../config/map.js';
import { createDecorModel } from '../models/decor.js';
import { uniforms } from '../models/materials.js';

/** Во сколько раз крупнее становится каждый предмет декора. */
const DECOR_SCALE = 2;
/** Радиус мягкого свечения на земле под предметом. */
const HALO_RADIUS = 1.5;
const HALO_COLOR = new THREE.Color('#ffd79a');

/**
 * Мягкое свечение: диск с градиентом от центра к краю. Цвет к краю падает до нуля,
 * а аддитивное смешивание делает чёрный прозрачным, поэтому фон не перекрывается.
 */
function createHalo() {
  const geometry = new THREE.CircleGeometry(HALO_RADIUS, 24);
  const colors = [];
  const center = new THREE.Vector3(0, 0, 0);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const t = Math.min(1, center.distanceTo(new THREE.Vector3().fromBufferAttribute(position, i)) / HALO_RADIUS);
    const fade = (1 - t) * (1 - t) * 0.6;
    colors.push(HALO_COLOR.r * fade, HALO_COLOR.g * fade, HALO_COLOR.b * fade);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2; // лежит на земле
  mesh.renderOrder = 2;
  return mesh;
}

/** Декор на свободных местах фермы. Места и порядок берутся из MAP.decorSpots. */
export class Decor {
  constructor({ sim }) {
    this.group = new THREE.Group();
    this.count = 0;
    /** Крутящиеся части декора (колёса ветряков): { rotor, phase, speed }. */
    this.spinners = [];
    for (const id of sim.state.decor) this.add(id);
  }

  /** Ставит следующий предмет на следующее свободное место, с подсветкой. */
  add(decorId) {
    const spot = MAP.decorSpots[this.count];
    if (!spot) return;
    const model = createDecorModel(decorId);
    model.scale.setScalar(DECOR_SCALE);
    model.position.set(spot[0], 0, spot[1]);
    model.rotation.y = (this.count * 2.3) % (Math.PI * 2); // каждый предмет повёрнут по-своему
    if (model.userData.rotor) {
      this.spinners.push({ rotor: model.userData.rotor, phase: this.count * 1.7, speed: 0.85 + (this.count % 3) * 0.15 });
    }

    const halo = createHalo();
    halo.position.set(spot[0], 0.03, spot[1]);

    this.group.add(model, halo);
    this.count++;
  }

  /** Колесо ветряка крутится от ветра: быстрее в пылевую бурю и с лёгкими порывами между ними. */
  tick(dt = 0) {
    if (!dt || !this.spinners.length) return;
    const { uWind, uTime } = uniforms;
    for (const { rotor, phase, speed } of this.spinners) {
      const w = 2.6 * speed * uWind.value * (0.8 + 0.2 * Math.sin(uTime.value * 0.9 + phase));
      rotor.rotation.z -= w * dt;
    }
  }
}
