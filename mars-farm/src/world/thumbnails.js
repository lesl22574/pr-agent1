/** Рендерит 3D-модели в картинки для панели семян и магазина. */
import * as THREE from 'three';
import { CROPS } from '../config/crops.js';
import { UPGRADES } from '../config/upgrades.js';
import { createModel, disposeModel, ModelBuilder } from './ModelBuilder.js';
import { buildPlant } from './models/crops.js';
import { createDrone } from './models/drone.js';
import * as Structures from './models/structures.js';

function cropModel(id) {
  const group = new THREE.Group();
  const soil = new ModelBuilder({ seed: 1, jitter: 0.12 })
    .cylinder(0.34, 0.28, 0.1, '#7a3c26', { segments: 9, p: [0, -0.05, 0] })
    .toObject();
  group.add(soil, createModel(buildPlant(id, 'ripe')));
  return group;
}

const UPGRADE_MODELS = {
  solar: () => Structures.createSolarPanel().root,
  extractor: () => Structures.createDrill().root,
  tank: () => Structures.createTank().toObject(),
  battery: () => Structures.createBattery().toObject(),
  waterDrone: () => createDrone('water').root,
  harvestDrone: () => createDrone('harvest').root,
  seederDrone: () => createDrone('plant').root,
};

export function renderThumbnails(size = 160) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(size, size);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff2ea', '#8a4a36', 1.7));
  const sun = new THREE.DirectionalLight('#ffffff', 2.1);
  sun.position.set(3, 5, 4);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  const view = new THREE.Vector3(0.65, 0.55, 1).normalize();

  const snapshot = (object) => {
    scene.add(object);
    // Свечения не участвуют в кадрировании
    const box = new THREE.Box3();
    object.updateMatrixWorld(true);
    object.traverse((child) => {
      if (child.isMesh) box.expandByObject(child);
    });
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const distance = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(12))) * 0.76;
    camera.position.copy(sphere.center).addScaledVector(view, distance);
    camera.lookAt(sphere.center);
    renderer.render(scene, camera);
    const url = renderer.domElement.toDataURL('image/png');
    scene.remove(object);
    disposeModel(object);
    return url;
  };

  const images = { crops: {}, upgrades: {} };
  for (const crop of CROPS) images.crops[crop.id] = snapshot(cropModel(crop.id));
  for (const upgrade of UPGRADES) {
    const factory = UPGRADE_MODELS[upgrade.id];
    if (factory) images.upgrades[upgrade.id] = snapshot(factory());
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return images;
}
