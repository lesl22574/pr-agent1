/** Астронавт-фермер с подвижными руками, ногами и инструментами. */
import * as THREE from 'three';
import { ModelBuilder } from '../ModelBuilder.js';

const SUIT = '#f3f0ea';
const SUIT_SHADE = '#dcd6cc';
const ACCENT = '#ff8a3d';

function pivot(parent, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

function createArm() {
  return new ModelBuilder({ seed: 4, jitter: 0.03 })
    .ico(0.13, SUIT, { p: [0, -0.02, 0], detail: 1 })
    .cylinder(0.1, 0.09, 0.4, SUIT, { p: [0, -0.22, 0] })
    .cylinder(0.11, 0.11, 0.07, ACCENT, { p: [0, -0.3, 0] })
    .ico(0.11, '#5d6773', { p: [0, -0.47, 0], detail: 1 })
    .toObject();
}

function createLeg() {
  return new ModelBuilder({ seed: 5, jitter: 0.03 })
    .cylinder(0.13, 0.11, 0.46, SUIT_SHADE, { p: [0, -0.24, 0] })
    .cylinder(0.125, 0.125, 0.08, ACCENT, { p: [0, -0.3, 0] })
    .box(0.25, 0.18, 0.36, '#59626e', { p: [0, -0.55, 0.05] })
    .box(0.27, 0.05, 0.38, '#3d444e', { p: [0, -0.64, 0.05] })
    .toObject();
}

function createTool(kind) {
  const b = new ModelBuilder({ seed: 6 });
  if (kind === 'water') {
    b.box(0.22, 0.2, 0.28, '#3fb6ff', { p: [0, -0.56, 0.1] })
      .box(0.14, 0.05, 0.18, '#2a86c4', { p: [0, -0.43, 0.08] })
      .beam([0, -0.58, 0.22], [0, -0.45, 0.46], 0.035, '#2a86c4')
      .cylinder(0.07, 0.04, 0.05, '#cfd8e0', { p: [0, -0.44, 0.48], r: [0.9, 0, 0] });
  } else if (kind === 'clear') {
    b.beam([0, -0.36, -0.05], [0, -0.86, 0.42], 0.028, '#b07a47')
      .box(0.26, 0.04, 0.24, '#aeb8c2', { p: [0, -0.9, 0.47], r: [0.75, 0, 0], layer: 'glossy' });
  } else {
    b.cylinder(0.2, 0.15, 0.17, '#c98b4a', { segments: 8, p: [0, -0.6, 0.08] })
      .torus(0.14, 0.018, '#a26b34', { p: [0, -0.5, 0.08] });
  }
  const tool = b.toObject();
  tool.visible = false;
  return tool;
}

export function createAstronaut() {
  const root = new THREE.Group();
  const body = pivot(root, 0, 0, 0);

  body.add(
    new ModelBuilder({ seed: 3, jitter: 0.03 })
      .box(0.62, 0.56, 0.42, SUIT, { p: [0, 1.0, 0] })
      .cylinder(0.33, 0.3, 0.12, SUIT, { segments: 8, p: [0, 1.29, 0], s: [1, 1, 0.66] })
      .box(0.64, 0.13, 0.45, ACCENT, { p: [0, 0.72, 0] })
      .box(0.34, 0.22, 0.06, '#3a4554', { p: [0, 1.04, 0.23] })
      .box(0.07, 0.05, 0.02, '#5ef2c0', { p: [-0.09, 1.08, 0.265], layer: 'glow' })
      .box(0.07, 0.05, 0.02, '#ff6b6b', { p: [0.02, 1.08, 0.265], layer: 'glow' })
      .box(0.18, 0.04, 0.02, '#ffd166', { p: [0, 0.99, 0.265], layer: 'glow' })
      .box(0.52, 0.62, 0.24, SUIT_SHADE, { p: [0, 1.04, -0.33] })
      .cylinder(0.095, 0.095, 0.55, ACCENT, { p: [-0.14, 1.03, -0.48] })
      .cylinder(0.095, 0.095, 0.55, ACCENT, { p: [0.14, 1.03, -0.48] })
      .cylinder(0.21, 0.23, 0.09, '#9aa4ae', { segments: 10, p: [0, 1.36, 0] })
      .toObject(),
  );

  const head = pivot(body, 0, 1.38, 0);
  head.add(
    new ModelBuilder({ seed: 8, jitter: 0.025 })
      .ico(0.33, SUIT, { p: [0, 0.25, 0], detail: 1 })
      .ico(0.26, '#1f3d5c', { p: [0, 0.25, 0.12], s: [1.06, 0.82, 0.82], detail: 1, layer: 'glossy', jitter: 0.12 })
      .box(0.1, 0.03, 0.02, '#bfe6ff', { p: [-0.09, 0.33, 0.325], r: [0, -0.3, 0.45], layer: 'glow' })
      .cylinder(0.07, 0.07, 0.1, ACCENT, { p: [-0.32, 0.25, 0], r: [0, 0, Math.PI / 2] })
      .cylinder(0.07, 0.07, 0.1, ACCENT, { p: [0.32, 0.25, 0], r: [0, 0, Math.PI / 2] })
      .beam([0.2, 0.48, -0.05], [0.27, 0.72, -0.08], 0.012, '#8b949e')
      .ico(0.035, '#ff5d5d', { p: [0.27, 0.74, -0.08], layer: 'glow' })
      .toObject(),
  );

  const armR = pivot(body, -0.4, 1.22, 0);
  const armL = pivot(body, 0.4, 1.22, 0);
  armR.add(createArm());
  armL.add(createArm());
  const legR = pivot(body, -0.17, 0.66, 0);
  const legL = pivot(body, 0.17, 0.66, 0);
  legR.add(createLeg());
  legL.add(createLeg());

  const tools = {
    water: createTool('water'),
    clear: createTool('clear'),
    harvest: createTool('harvest'),
  };
  Object.values(tools).forEach((tool) => armR.add(tool));

  root.scale.setScalar(0.86);
  return { root, parts: { body, head, armL, armR, legL, legR }, tools };
}
