/** Визуальные дроны: летят к грядке, пока в логике тикает таймер задачи. */
import * as THREE from 'three';
import { BALANCE } from '../../config/balance.js';
import { plotPosition, SITES } from '../../config/layout.js';
import { createDrone, DRONE_COLORS } from '../models/drone.js';

const PAD_SLOTS = [[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7], [0, 0]];

export function createDroneSquad(game, effects) {
  const group = new THREE.Group();
  const views = new Map();
  const home = new THREE.Vector3();
  const destination = new THREE.Vector3();

  function viewFor(drone, index) {
    let view = views.get(drone.id);
    if (view) return view;
    const model = createDrone(drone.kind);
    const [x, z] = PAD_SLOTS[index % PAD_SLOTS.length];
    model.root.position.set(SITES.dronePad.x + x, 0.55, SITES.dronePad.z + z);
    group.add(model.root);
    view = { ...model, from: new THREE.Vector3(), target: null, slot: [x, z] };
    views.set(drone.id, view);
    return view;
  }

  return {
    group,
    update(dt, time) {
      game.drones.forEach((drone, index) => {
        const view = viewFor(drone, index);
        const { position } = view.root;

        if (drone.target !== null) {
          if (view.target !== drone.target) {
            view.target = drone.target;
            view.from.copy(position);
          }
          const { x, z } = plotPosition(drone.target);
          destination.set(x, 1.75, z);
          const progress = THREE.MathUtils.clamp(1 - drone.timer / BALANCE.drone.travelTime, 0, 1);
          const eased = THREE.MathUtils.smoothstep(progress, 0, 0.85);
          position.lerpVectors(view.from, destination, eased);
          position.y += Math.sin(eased * Math.PI) * 1.4;
          view.root.rotation.y = Math.atan2(destination.x - view.from.x, destination.z - view.from.z);
          if (progress > 0.7 && Math.random() < dt * 30) {
            effects.burst(destination.clone().setY(1.4), {
              colors: [DRONE_COLORS[drone.kind].light, '#ffffff'],
              count: 2,
              speed: 0.5,
              spread: 0.8,
              gravity: -7,
              size: 0.9,
              life: 0.5,
            });
          }
        } else {
          view.target = null;
          const resting = drone.rest < -1.5;
          home.set(SITES.dronePad.x + view.slot[0], resting ? 0.55 : 2.2, SITES.dronePad.z + view.slot[1]);
          position.lerp(home, 1 - Math.exp(-dt * 2));
        }

        const flying = position.y > 0.7;
        if (flying) position.y += Math.sin(time * 4 + index * 2) * 0.004;
        view.rotors.forEach((rotor, i) => {
          rotor.rotation.y += dt * (flying ? 38 : 4) * (i % 2 ? 1 : -1);
        });
      });
    },
  };
}
