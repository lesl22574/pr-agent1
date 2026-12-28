import * as THREE from 'three';
import { BUILDING_IDS } from '../config/buildings.js';
import { CROP_IDS } from '../config/crops.js';
import { BUILDING_MODELS } from '../models/buildings.js';
import { createDecorModel } from '../models/decor.js';
import { createDishModel } from '../models/dishes.js';
import { createAnimalModel } from '../models/animals.js';
import { ANIMAL_IDS } from '../config/animals.js';
import { DISH_IDS } from '../config/dishes.js';
import { DECOR_IDS } from '../config/decor.js';
import { fruitGeometry } from '../models/crops.js';
import { createDome } from '../models/dome.js';
import { material, uniforms } from '../models/materials.js';

const SIZE = 176;

/**
 * Рисует картинки для интерфейса прямо из 3D-моделей. Поэтому новая культура или постройка
 * получает иконку сама, без отдельного рисунка.
 * @returns {{ crops: Record<string,string>, buildings: Record<string,string> }} адреса картинок
 */
export function renderThumbnails() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff6ea', '#d8a48c', 2.1));
  const key = new THREE.DirectionalLight('#fff3e0', 3.2);
  key.position.set(-2, 4, 3.5);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);

  // Картинки всегда дневные, даже если игра загрузилась ночью. Мир обновит эти значения в первом же кадре
  uniforms.uNight.value = 0;
  uniforms.uSkyTop.value.set('#bcd3e8');
  uniforms.uSkyLow.value.set('#ffe9d2');
  const sphere = new THREE.Sphere();
  const box = new THREE.Box3();

  const shoot = (object, { height, turn = 0.6, zoom = 1 }) => {
    scene.add(object);
    box.setFromObject(object).getBoundingSphere(sphere);
    const distance = (sphere.radius / Math.sin((camera.fov * Math.PI) / 360)) * zoom;
    camera.position.set(Math.sin(turn) * Math.cos(height), Math.sin(height), Math.cos(turn) * Math.cos(height));
    camera.position.multiplyScalar(distance).add(sphere.center);
    camera.lookAt(sphere.center);
    renderer.render(scene, camera);
    scene.remove(object);
    return renderer.domElement.toDataURL('image/png');
  };

  const crops = Object.fromEntries(
    CROP_IDS.map((id) => [id, shoot(new THREE.Mesh(fruitGeometry(id), material.solid), { height: 0.5, turn: 0.25, zoom: 0.84 })]),
  );
  const sun = { direction: new THREE.Vector3(0, 1, 0), color: new THREE.Color('#fff'), power: { value: 0 } };
  const buildings = Object.fromEntries(
    BUILDING_IDS.map((id) => {
      const { group } = id === 'dome' ? createDome({ turn: 0, sun }) : BUILDING_MODELS[id](1);
      const image = shoot(group, { height: 0.42, zoom: 0.8 });
      group.traverse((child) => child.geometry?.dispose());
      return [id, image];
    }),
  );

  // Блюда лежат в той же таблице, что и культуры: склад берёт картинку по id
  const dishes = Object.fromEntries(
    DISH_IDS.map((id) => {
      const group = createDishModel(id);
      const image = shoot(group, { height: 0.5, turn: 0.25, zoom: 0.9 });
      group.traverse((child) => child.geometry?.dispose());
      return [id, image];
    }),
  );

  const decor = Object.fromEntries(
    DECOR_IDS.map((id) => {
      const group = createDecorModel(id);
      const image = shoot(group, { height: 0.42, zoom: 0.8 });
      group.traverse((child) => child.geometry?.dispose());
      return [id, image];
    }),
  );

  renderer.dispose();
  renderer.forceContextLoss();
  const animals = Object.fromEntries(
    ANIMAL_IDS.map((id) => {
      const group = createAnimalModel(id);
      const image = shoot(group, { height: 0.5, turn: 0.25, zoom: 0.9 });
      group.traverse((child) => child.geometry?.dispose());
      return [id, image];
    }),
  );

  return { crops: { ...crops, ...dishes, ...animals }, buildings, decor };
}
