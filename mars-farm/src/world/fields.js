/** Грядки: рамки, почва, растения, значки «пора поливать / собирать». */
import * as THREE from 'three';
import { CROP_BY_ID } from '../config/crops.js';
import { GRID, plotPosition } from '../config/layout.js';
import { isNight } from '../game/clock.js';
import { createGlow, MATERIALS } from './materials.js';
import { createModel, ModelBuilder } from './ModelBuilder.js';
import { buildPlant, plantLayout } from './models/crops.js';
import { createRng } from './random.js';

const SOIL_TOP = 0.2;
const plantCache = new Map();

function plantGeometries(cropId, stage) {
  const key = `${cropId}:${stage}`;
  if (!plantCache.has(key)) plantCache.set(key, buildPlant(cropId, stage));
  return plantCache.get(key);
}

export function stageOf(crop) {
  if (crop.progress >= 1) return 'ripe';
  if (crop.progress >= 0.4) return 'young';
  if (crop.progress > 0.04) return 'sprout';
  return 'seed';
}

function stageScale(crop, stage) {
  if (stage === 'sprout') return 0.75 + crop.progress * 0.9;
  if (stage === 'young') return 0.72 + (crop.progress - 0.4) * 0.6;
  return 1;
}

function bedFrame() {
  const b = new ModelBuilder({ seed: 2 });
  const half = GRID.size / 2 - 0.06;
  b.box(GRID.size, 0.26, 0.12, '#b4bdc7', { p: [0, 0.14, half] })
    .box(GRID.size, 0.26, 0.12, '#b4bdc7', { p: [0, 0.14, -half] })
    .box(0.12, 0.26, GRID.size - 0.24, '#a3adb8', { p: [half, 0.14, 0] })
    .box(0.12, 0.26, GRID.size - 0.24, '#a3adb8', { p: [-half, 0.14, 0] });
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    b.box(0.2, 0.32, 0.2, '#6b7683', { p: [x * half, 0.17, z * half] });
    if (z > 0) b.ico(0.055, '#5ef2c0', { p: [x * half, 0.37, z * half], layer: 'glow' });
  }
  return b.build();
}

function soil(wet) {
  const base = wet ? '#452015' : '#6e3822';
  const ridge = wet ? '#54291b' : '#824428';
  const b = new ModelBuilder({ seed: wet ? 9 : 8, jitter: 0.12 });
  b.box(GRID.size - 0.24, 0.18, GRID.size - 0.24, base, { p: [0, 0.1, 0] });
  for (const z of [-0.45, 0, 0.45]) {
    b.cylinder(0.11, 0.11, 1.55, ridge, { segments: 5, p: [0, 0.165, z], r: [0, 0, Math.PI / 2] });
  }
  const rng = createRng(4);
  for (let i = 0; i < 26; i += 1) {
    b.ico(0.028 + rng() * 0.035, ridge, { p: [(rng() - 0.5) * 1.5, 0.2, (rng() - 0.5) * 1.5] });
  }
  return b.build();
}

function lockedPatch(seed) {
  const rng = createRng(seed);
  const b = new ModelBuilder({ seed, jitter: 0.1 });
  const half = GRID.size / 2 - 0.08;
  for (let t = -half + 0.14; t < half; t += 0.42) {
    for (const [x, z, w, d] of [[t, half, 0.22, 0.06], [t, -half, 0.22, 0.06], [half, t, 0.06, 0.22], [-half, t, 0.06, 0.22]]) {
      b.box(w, 0.04, d, '#e0a860', { p: [x, 0.06, z] });
    }
  }
  for (let i = 0; i < 7; i += 1) {
    const size = 0.1 + rng() * 0.24;
    b.ico(size, i % 2 ? '#8c4030' : '#9e4c36', {
      p: [(rng() - 0.5) * 1.3, size * 0.45, (rng() - 0.5) * 1.3],
      r: [rng() * 3, rng() * 3, 0],
      s: [1.2, 0.75, 1],
    });
  }
  b.cylinder(0.03, 0.03, 0.6, '#c9d0d8', { segments: 5, p: [0.55, 0.3, 0.55] })
    .box(0.34, 0.24, 0.05, '#ffc94a', { p: [0.55, 0.66, 0.55], r: [0, 0.7, 0] })
    .box(0.18, 0.05, 0.02, '#5a3418', { p: [0.573, 0.66, 0.577], r: [0, 0.7, 0] })
    .box(0.05, 0.18, 0.02, '#5a3418', { p: [0.573, 0.66, 0.577], r: [0, 0.7, 0] });
  return b.build();
}

/** Значок-пузырёк над грядкой. */
function indicatorTexture(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d');
  const color = kind === 'water' ? '#2fa8ff' : '#ffb62e';
  g.shadowColor = 'rgba(40,10,0,0.45)';
  g.shadowBlur = 8;
  g.shadowOffsetY = 4;
  g.fillStyle = '#fff8f0';
  g.beginPath();
  g.arc(64, 58, 46, 0, Math.PI * 2);
  g.moveTo(48, 98);
  g.lineTo(64, 118);
  g.lineTo(80, 98);
  g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = color;
  g.beginPath();
  g.arc(64, 58, 38, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  if (kind === 'water') {
    g.moveTo(64, 30);
    g.bezierCurveTo(74, 46, 84, 55, 84, 66);
    g.arc(64, 66, 20, 0, Math.PI);
    g.bezierCurveTo(44, 55, 54, 46, 64, 30);
  } else {
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 11 : 26;
      g.lineTo(64 + Math.cos(a) * r, 59 + Math.sin(a) * r);
    }
  }
  g.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createFields(game) {
  const group = new THREE.Group();
  const frame = bedFrame();
  const drySoil = soil(false);
  const wetSoil = soil(true);
  const indicators = {
    water: new THREE.SpriteMaterial({ map: indicatorTexture('water'), depthWrite: false, depthTest: false, toneMapped: false, fog: false }),
    harvest: new THREE.SpriteMaterial({ map: indicatorTexture('harvest'), depthWrite: false, depthTest: false, toneMapped: false, fog: false }),
  };

  const outline = new ModelBuilder({ jitter: 0 });
  const edge = GRID.size / 2 + 0.09;
  for (const [x, z, w, d] of [[0, edge, 2 * edge + 0.09, 0.09], [0, -edge, 2 * edge + 0.09, 0.09], [edge, 0, 0.09, 2 * edge], [-edge, 0, 0.09, 2 * edge]]) {
    outline.box(w, 0.06, d, '#8fffe3', { p: [x, 0.3, z], layer: 'glow' });
  }
  const highlight = createModel(outline.build());
  highlight.visible = false;
  group.add(highlight);

  const markerGeometry = new THREE.OctahedronGeometry(0.16, 0);
  const markerMaterial = new THREE.MeshBasicMaterial({ color: '#7dffd9', toneMapped: false });

  const hitGeometry = new THREE.BoxGeometry(GRID.spacing - 0.15, 0.9, GRID.spacing - 0.15);
  const hitMaterial = new THREE.MeshBasicMaterial();
  const hitBoxes = [];

  const plots = game.state.plots.map((_, index) => {
    const { x, z } = plotPosition(index);
    const root = new THREE.Group();
    root.position.set(x, 0.04, z);
    group.add(root);

    const bed = new THREE.Group();
    bed.add(createModel(frame));
    const soilMesh = new THREE.Mesh(drySoil.solid, MATERIALS.solid);
    soilMesh.receiveShadow = true;
    bed.add(soilMesh);
    const locked = createModel(lockedPatch(index + 100));
    const plants = new THREE.Group();
    root.add(bed, locked, plants);

    const indicator = new THREE.Sprite(indicators.water);
    indicator.scale.setScalar(0.54);
    indicator.visible = false;
    indicator.renderOrder = 10;
    root.add(indicator);

    const marker = new THREE.Mesh(markerGeometry, markerMaterial);
    marker.visible = false;
    root.add(marker);

    const glow = createGlow('#6ff3ff', 3, 0);
    glow.position.y = 0.6;
    root.add(glow);

    const hit = new THREE.Mesh(hitGeometry, hitMaterial);
    hit.position.set(x, 0.45, z);
    hit.visible = false;
    hit.userData.plot = index;
    hit.updateMatrixWorld();
    hitBoxes.push(hit);

    return { root, bed, soilMesh, locked, plants, indicator, marker, glow, key: '', pop: 1, wet: false };
  });

  function rebuildPlants(view, crop, stage) {
    view.plants.clear();
    if (!crop) return;
    const geometries = plantGeometries(crop.id, stage);
    const rng = createRng(crop.id.length * 7 + view.root.id);
    for (const [x, z] of plantLayout(crop.id)) {
      const plant = createModel(geometries);
      plant.position.set(x + (rng() - 0.5) * 0.08, SOIL_TOP, z + (rng() - 0.5) * 0.08);
      plant.rotation.y = rng() * Math.PI * 2;
      plant.userData = { phase: rng() * 6, size: 0.9 + rng() * 0.2 };
      view.plants.add(plant);
    }
  }

  return {
    group,
    hitBoxes,

    setHighlight(index) {
      highlight.visible = index !== null && index !== undefined;
      if (highlight.visible) {
        const { x, z } = plotPosition(index);
        highlight.position.set(x, 0.04, z);
      }
    },

    update(dt, time, night, queued) {
      const darkness = isNight(game.state.clock.t) ? 1 : night;
      game.state.plots.forEach((plot, index) => {
        const view = plots[index];
        const { crop } = plot;
        view.bed.visible = plot.unlocked;
        view.locked.visible = !plot.unlocked;

        const wet = !!crop && crop.moisture > 0;
        if (wet !== view.wet) {
          view.wet = wet;
          view.soilMesh.geometry = wet ? wetSoil.solid : drySoil.solid;
        }

        const stage = crop ? stageOf(crop) : null;
        const key = crop ? `${crop.id}:${stage}` : '';
        if (key !== view.key) {
          view.key = key;
          view.pop = 0;
          rebuildPlants(view, crop, stage);
        }

        view.pop = Math.min(1, view.pop + dt * 2.6);
        // Упругое «выпрыгивание» при смене стадии
        const bounce = 1 + Math.sin(view.pop * Math.PI * 2.2) * (1 - view.pop) * 0.3;
        const scale = crop ? stageScale(crop, stage) * (0.55 + 0.45 * Math.min(1, view.pop * 2)) * bounce : 1;
        for (const plant of view.plants.children) {
          const { phase, size } = plant.userData;
          plant.scale.setScalar(scale * size);
          plant.rotation.z = Math.sin(time * 1.6 + phase) * 0.035;
          plant.rotation.x = Math.cos(time * 1.2 + phase) * 0.025;
        }

        const status = !crop ? null : crop.progress >= 1 ? 'harvest' : crop.moisture <= 0 ? 'water' : null;
        view.indicator.visible = !!status && !queued.has(index);
        if (status) {
          view.indicator.material = indicators[status];
          const tall = status === 'harvest' && CROP_BY_ID[crop.id].look.shape === 'stalk' ? 0.55 : 0;
          view.indicator.position.y = 1.35 + tall + Math.sin(time * 3 + index) * 0.08;
        }

        view.marker.visible = queued.has(index);
        view.marker.position.y = 1.5 + Math.sin(time * 5) * 0.1;
        view.marker.rotation.y = time * 3;

        const shines = crop && CROP_BY_ID[crop.id].look.shape === 'mushroom' && crop.progress > 0.04;
        view.glow.material.opacity = shines ? darkness * (0.2 + crop.progress * 0.45) : 0;
      });
    },
  };
}
