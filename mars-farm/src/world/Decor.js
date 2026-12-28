import * as THREE from 'three';
import { MAP } from '../config/map.js';
import { createDecorModel } from '../models/decor.js';

/** Декор на свободных местах фермы. Места и порядок берутся из MAP.decorSpots. */
export class Decor {
  constructor({ sim }) {
    this.group = new THREE.Group();
    this.count = 0;
    for (const id of sim.state.decor) this.add(id);
  }

  /** Ставит следующий предмет на следующее свободное место. */
  add(decorId) {
    const spot = MAP.decorSpots[this.count];
    if (!spot) return;
    const model = createDecorModel(decorId);
    model.position.set(spot[0], 0, spot[1]);
    model.rotation.y = (this.count * 2.3) % (Math.PI * 2); // каждый предмет повёрнут по-своему
    this.group.add(model);
    this.count++;
  }
}
