/**
 * Витрина моделей: http://localhost:5173/gallery.html
 * Удобно, когда рисуешь новую культуру или постройку: всё видно рядом и со всех сторон.
 * Параметр ?only=crops | buildings | base | nature | actors показывает один раздел,
 * ?t=0.02 меняет время суток (0 — полночь), ?life=1 — озеленение.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CROP_IDS } from './config/crops.js';
import { BUILDINGS } from './config/buildings.js';
import { createAstronaut } from './models/astronaut.js';
import { createHabitat, createLaunchPad, createPlotMarker, lampGeometry } from './models/base.js';
import { BUILDING_MODELS } from './models/buildings.js';
import { cropGeometry, fruitGeometry } from './models/crops.js';
import { createDome } from './models/dome.js';
import { material, uniforms } from './models/materials.js';
import * as nature from './models/nature.js';
import { createDrone, createRocket, createRover } from './models/vehicles.js';
import { Sky } from './world/Sky.js';
import { Stage } from './world/Stage.js';
import './ui/style.css';

const params = new URLSearchParams(location.search);
const only = params.get('only');
const stage = new Stage(document.querySelector('#game'));
stage.setQuality('high');
const sky = new Sky(stage.scene);
const { scene, camera } = stage;
const ticks = [];

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(160, 48).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#c9693f', roughness: 1 }),
);
ground.receiveShadow = true;
scene.add(ground);

const put = (object, x, z, scale = 1) => {
  object.position.x += x;
  object.position.z += z;
  object.scale.multiplyScalar(scale);
  scene.add(object);
  return object;
};
const putGeometry = (geometry, x, z, scale = 1, mat = material.solid) => {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return put(mesh, x, z, scale);
};
const show = (name) => !only || only === name;

if (show('crops')) {
  CROP_IDS.forEach((id, col) => {
    for (let s = 0; s < 4; s++) putGeometry(cropGeometry(id, s), (col - 3.5) * 1.9, (s - 1) * 1.9, 1, material.foliage);
    putGeometry(fruitGeometry(id), (col - 3.5) * 1.9, 5.9);
  });
}
if (show('buildings')) {
  const z0 = show('crops') ? 12 : 0;
  Object.keys(BUILDINGS).filter((id) => BUILDING_MODELS[id]).forEach((id, row) => {
    for (let level = 1; level <= 3; level++) {
      const model = BUILDING_MODELS[id](level);
      put(model.group, (row - 2) * 4.6, z0 + (level - 1) * 4.6);
      ticks.push(model);
    }
  });
}
const sun = { direction: sky.lightDir, color: sky.key.color, power: { value: 1 } };
if (show('base')) {
  const x0 = only ? 0 : 34;
  put(createDome({ turn: 0, sun }).group, x0 - 8, 0);
  put(createHabitat(), x0 + 1.5, 0);
  put(createLaunchPad(), x0 + 10, 0);
  put(createRocket().group, x0 + 10, 0).position.y = 0.33;
  putGeometry(lampGeometry(), x0 + 4.4, 4);
  put(createPlotMarker('module').group, x0 + 1, 7);
}
if (show('nature')) {
  const x0 = only ? 0 : -34;
  let i = 0;
  for (const g of [...nature.rockGeometries(), ...nature.spireGeometries(), nature.iceGeometry(), ...nature.grassGeometries(), ...nature.flowerGeometries(), nature.bushGeometry(), ...nature.treeGeometries(), nature.lilyGeometry()]) {
    putGeometry(g, x0 + ((i % 6) - 2.5) * 3, Math.floor(i / 6) * 3.4 - 4, 1, material.solid);
    i++;
  }
  putGeometry(nature.cloudGeometry(), x0, -14).position.y = 5;
}
if (show('actors')) {
  const z0 = only ? 0 : -14;
  put(createAstronaut().group, 0, z0);
  const back = put(createAstronaut().group, 1.6, z0);
  back.rotation.y = 2.4;
  put(createRover().group, 4, z0).rotation.y = 0.5;
  put(createDrone().group, -1.8, z0).position.y = 1;
}

const controls = new OrbitControls(camera, stage.canvas);
const num = (key, value) => (params.has(key) ? Number(params.get(key)) : value);
camera.position.set(num('x', 0), num('y', 9), num('z', 17));
controls.target.set(num('tx', 0), num('ty', 0.6), num('tz', 1));
controls.enableDamping = true;

let last = performance.now();
const loop = (now) => {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  uniforms.uTime.value += dt;
  controls.update();
  sky.update({ time: num('t', 0.36), life: num('life', 0), dust: 0, rain: 0, focus: controls.target, cameraPosition: camera.position });
  uniforms.uSkyTop.value.copy(sky.now.top);
  uniforms.uSkyLow.value.copy(sky.now.low);
  for (const model of ticks) model.tick?.({ dt, time: uniforms.uTime.value, sun: sky.sunDir, energy: 0.7, water: 0.6, powered: true });
  stage.render(dt);
  window.ready = true;
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
