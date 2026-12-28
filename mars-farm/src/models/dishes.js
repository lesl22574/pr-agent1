import * as THREE from 'three';
import { DISHES } from '../config/dishes.js';
import { C } from './palette.js';
import { Kit } from './kit.js';

/** Миска с блюдом: для миниатюр на складе. Цвет берётся из рецепта. */
export function createDishModel(id) {
  const dish = DISHES[id];
  const group = new THREE.Group();
  const k = new Kit(id.length * 13 + 5);
  k.cyl(0.56, 0.36, 0.3, 10, C.cream, { y: 0 });
  k.cyl(0.5, 0.5, 0.05, 10, C.sand, { y: 0.28 });
  k.cyl(0.42, 0.42, 0.05, 10, dish.color, { y: 0.31 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.ico(0.12, 0, i % 2 ? C.white : '#ffd166', { x: Math.cos(a) * 0.22, y: 0.42, z: Math.sin(a) * 0.22 });
  }
  group.add(k.mesh());
  return group;
}
