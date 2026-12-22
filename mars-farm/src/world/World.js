/** Собирает 3D-мир и подписывает его на события игры. */
import * as THREE from 'three';
import { plotPosition } from '../config/layout.js';
import { createAstronautActor } from './actors/astronautActor.js';
import { createDroneSquad } from './actors/drones.js';
import { createBase } from './base.js';
import { createEffects } from './effects.js';
import { createFields } from './fields.js';
import { createFarmFloor, createGreenhouse } from './greenhouse.js';
import { MATERIALS } from './materials.js';
import { createFarmProps } from './models/structures.js';
import { createScenery } from './scenery.js';
import { createSky } from './sky.js';
import { createTerrain } from './terrain.js';

export function createWorld(engine, game, { onTaskResult }) {
  const { scene, camera } = engine;
  const sky = createSky(scene);
  const effects = createEffects();
  const scenery = createScenery();
  const greenhouse = createGreenhouse();
  const fields = createFields(game);
  const base = createBase(game, effects);
  const astronaut = createAstronautActor(game, effects, { onResult: onTaskResult });
  const drones = createDroneSquad(game, effects);

  scene.add(
    createTerrain(),
    scenery.group,
    createFarmFloor(),
    createFarmProps().toObject(),
    greenhouse.group,
    fields.group,
    base.group,
    astronaut.root,
    drones.group,
    effects.group,
  );
  base.sync();

  const nightGlows = [...scenery.nightGlows, ...greenhouse.nightGlows, ...base.nightGlows];
  const anchor = new THREE.Vector3();

  game.bus.on('upgrade:bought', () => base.sync());
  game.bus.on('crop:ripe', ({ index }) => {
    const { x, z } = plotPosition(index);
    effects.burst(new THREE.Vector3(x, 0.9, z), {
      colors: ['#fff1b8', '#ffd166'],
      count: 16,
      speed: 1.4,
      spread: 1.1,
      gravity: -1.5,
    });
  });
  game.bus.on('level:up', () => {
    effects.burst(new THREE.Vector3(0, 3, 0), {
      colors: ['#ffd166', '#5ef2c0', '#ff8a3d', '#c9a8ff'],
      count: 220,
      speed: 7,
      spread: 2,
      gravity: -4,
      size: 1.8,
      life: 1.8,
    });
  });

  return {
    astronaut,
    pickables: [...fields.hitBoxes, ...base.hitBoxes],
    setHighlight: (index) => fields.setHighlight(index),

    /** Экранные координаты точки над грядкой — для всплывающих надписей. */
    plotToScreen(index, height = 1.2) {
      const { x, z } = plotPosition(index);
      anchor.set(x, height, z).project(camera);
      const canvas = engine.renderer.domElement;
      return {
        x: ((anchor.x + 1) / 2) * canvas.clientWidth,
        y: ((1 - anchor.y) / 2) * canvas.clientHeight,
      };
    },

    update(dt, time) {
      const stormActive = game.state.weather.stormLeft > 0;
      const night = sky.update(dt, game.state.clock.t, stormActive, camera);
      MATERIALS.lamps.color.setScalar(0.42 + night * 0.58);
      for (const { sprite, strength } of nightGlows) sprite.material.opacity = night * strength;
      astronaut.update(dt, time);
      drones.update(dt, time);
      fields.update(dt, time, night, astronaut.queued);
      base.update(dt, time, night);
      effects.update(dt, stormActive);
    },
  };
}
