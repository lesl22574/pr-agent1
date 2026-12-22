import * as THREE from 'three';
import { MAP } from '../config/map.js';

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const box = new THREE.Box3();
const sphere = new THREE.Sphere();
const center = new THREE.Vector3();
const size = new THREE.Vector3();
const hit = new THREE.Vector3();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.05);

/**
 * Определяет, что находится под курсором. Проверяем простые объёмы вместо моделей:
 * это быстро, и по предметам легко попасть даже пальцем.
 */
export class Picker {
  constructor({ camera, beds, buildings, rover, rocket }) {
    Object.assign(this, { camera, beds, buildings, rover, rocket });
  }

  /**
   * @param {number} x,y  координаты экрана от −1 до 1
   * @returns {{ kind:'bed'|'building'|'plot'|'habitat'|'rocket'|'rover'|'lake'|'ground', id?:string, x:number, z:number } | null}
   */
  pick(x, y) {
    raycaster.setFromCamera(pointer.set(x, y), this.camera);
    const { ray } = raycaster;
    let best = null;
    let bestDistance = Infinity;
    const consider = (point, target) => {
      if (!point) return;
      const distance = point.distanceTo(ray.origin);
      if (distance >= bestDistance) return;
      bestDistance = distance;
      best = { ...target, x: target.x ?? point.x, z: target.z ?? point.z };
    };
    const testBox = (cx, cz, w, h, target, y = 0) =>
      consider(ray.intersectBox(box.setFromCenterAndSize(center.set(cx, y + h / 2, cz), size.set(w, h, w)), hit), target);

    for (const bed of this.beds.list) {
      if (!this.buildings.views[bed.plotId]) continue;
      testBox(bed.x, bed.z, 1.7, 0.1 + this.beds.topOf(bed), { kind: 'bed', id: bed.id, x: bed.x, z: bed.z });
    }
    const domes = [];
    for (const plot of MAP.plots) {
      const view = this.buildings.views[plot.id];
      const target = { kind: view ? 'building' : 'plot', id: plot.id, x: plot.x, z: plot.z };
      if (view?.dome) domes.push(target);
      else if (view) testBox(plot.x, plot.z, 3, 2.6, target);
      else if (this.buildings.isMarked(plot.id)) testBox(plot.x, plot.z, plot.kind === 'dome' ? 8 : 3, plot.kind === 'dome' ? 1.2 : 1.5, target);
    }
    const { habitat, launchPad, lake } = MAP;
    consider(ray.intersectSphere(sphere.set(center.set(habitat.x, 0.6, habitat.z), 2.9), hit), { kind: 'habitat' });
    if (this.rocket.state === 'landed') testBox(launchPad.x, launchPad.z, 2.2, 5.6, { kind: 'rocket' });
    const { x: rx, z: rz } = this.rover.group.position;
    testBox(rx, rz, 2, 1.8, { kind: 'rover' }, this.rover.group.position.y);

    // Стекло прозрачное: предмет внутри купола важнее самого купола, а то, что за куполом, — нет
    for (const target of domes) {
      const point = ray.intersectSphere(sphere.set(center.set(target.x, -0.5, target.z), MAP.domeRadius), hit);
      if (!point || point.y < 0) continue;
      const inside = best && Math.hypot(best.x - target.x, best.z - target.z) < MAP.domeRadius;
      if (!inside) consider(point, target);
    }
    if (best) return best;

    const point = ray.intersectPlane(ground, hit);
    if (!point) return null;
    const kind = Math.hypot(point.x - lake.x, point.z - lake.z) < lake.radius * 0.95 ? 'lake' : 'ground';
    return { kind, x: point.x, z: point.z };
  }
}
