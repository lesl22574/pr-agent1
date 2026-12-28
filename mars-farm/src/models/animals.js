import * as THREE from 'three';
import { C } from './palette.js';
import { Kit } from './kit.js';

/** Картинки продукции животных для склада: яйца, молоко, шерсть. */
const ANIMAL_MODELS = {
  eggs(k) {
    k.ico(0.16, 1, '#fff3d6', { x: -0.14, y: 0.18, sy: 1.25, top: '#ffffff', vary: 0.03 });
    k.ico(0.16, 1, '#e8c49a', { x: 0.16, y: 0.16, z: 0.06, sy: 1.25, top: '#f5dcb8', vary: 0.03 });
  },
  milk(k) {
    k.cyl(0.3, 0.26, 0.5, 8, '#f7f9fb', { y: 0, top: '#ffffff', vary: 0.03 });
    k.cyl(0.27, 0.27, 0.04, 8, '#fffdf6', { y: 0.5 });
    k.box(0.04, 0.4, 0.04, C.steel, { x: 0.3, y: 0.2 });
  },
  wool(k) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.ico(0.15, 1, '#fbf8f1', { x: Math.cos(a) * 0.2, z: Math.sin(a) * 0.2, y: 0.16 + (i % 2) * 0.06, top: '#ffffff', vary: 0.03 });
    }
    k.ico(0.16, 1, '#f1ebdf', { y: 0.2, top: '#ffffff' });
  },
};

/** Группа с картинкой продукции по id. */
export function createAnimalModel(id) {
  const group = new THREE.Group();
  const k = new Kit(id.length * 17 + 3);
  ANIMAL_MODELS[id](k);
  group.add(k.mesh());
  return group;
}
