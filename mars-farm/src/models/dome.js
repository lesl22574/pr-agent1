import * as THREE from 'three';
import { MAP } from '../config/map.js';
import { createRng } from '../core/rng.js';
import { C } from './palette.js';
import { Kit } from './kit.js';
import { createLowPolyMaterial, CUTAWAY, uniforms } from './materials.js';

const R = MAP.domeRadius;
/** Купол чуть приплюснут — так он уютнее. */
const SQUASH = 0.86;

/** Верхняя половина геодезического купола: икосаэдр, каждая грань поделена на четыре. */
function geodesic() {
  const ring = (y, r, offset) =>
    Array.from({ length: 5 }, (_, i) => {
      const a = ((i * 72 + offset) * Math.PI) / 180;
      return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
    });
  const h = 1 / Math.sqrt(5);
  const r = 2 * h;
  const top = new THREE.Vector3(0, 1, 0);
  const upper = ring(h, r, 0);
  const lower = ring(-h, r, 36);

  const faces = [];
  for (let i = 0; i < 5; i++) {
    const j = (i + 1) % 5;
    faces.push([top, upper[i], upper[j]], [upper[i], lower[i], upper[j]], [upper[j], lower[i], lower[j]]);
  }

  const middle = (a, b) => a.clone().add(b).normalize();
  const panels = [];
  for (const [a, b, c] of faces) {
    const ab = middle(a, b);
    const bc = middle(b, c);
    const ca = middle(c, a);
    panels.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
  }
  return panels
    .filter((panel) => panel.every((p) => p.y > -1e-3))
    .map((panel) => panel.map((p) => new THREE.Vector3(p.x * R, Math.max(0, p.y) * R * SQUASH, p.z * R)));
}

const isDoorPanel = (panel) => {
  const x = (panel[0].x + panel[1].x + panel[2].x) / 3;
  const y = (panel[0].y + panel[1].y + panel[2].y) / 3;
  const z = (panel[0].z + panel[1].z + panel[2].z) / 3;
  return Math.abs(x) < 0.6 && y < 1.6 && z > 3;
};

/** Белый каркас и кольцевая лампа. Тень не отбрасывают, чтобы на грядках было светло. */
function strutsMesh(material) {
  const k = new Kit(3);
  const edges = new Map();
  const nodes = new Map();
  const id = (p) => `${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`;
  for (const [a, b, c] of geodesic()) {
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      edges.set([id(from), id(to)].sort().join('|'), [from, to]);
      nodes.set(id(from), from);
    }
  }
  for (const [a, b] of edges.values()) {
    if (a.y < 0.01 && b.y < 0.01) continue; // нижний пояс закрывает фундамент
    k.beam(a.toArray(), b.toArray(), 0.05, C.white, { sides: 6, vary: 0.03, glow: 0.06 });
  }
  for (const p of nodes.values()) k.ico(p.y < 0.01 ? 0.15 : 0.11, 1, C.orange, { ...p, vary: 0.04 });
  k.torus(0.85, 0.07, 6, 14, '#fff1d6', { y: 3.35, rx: Math.PI / 2, glow: 0.3, night: 2.2 });
  k.around(3, () => k.beam([0, 3.4, 0.85], [0, 4.2, 0.12], 0.018, C.grey));
  return k.mesh({ material, castShadow: false });
}

/** Фундамент из десяти секций; на месте двери — проём с порогом. */
function baseMesh(material) {
  const k = new Kit(4);
  for (let i = 1; i < 10; i++) {
    k.at({ ry: (i * Math.PI) / 5 }, () => {
      k.bevel(3.16, 0.66, 0.44, 0.05, C.cream, { y: -0.24, z: R * 0.951 + 0.02 });
      k.box(2.7, 0.07, 0.05, C.orange, { y: 0.25, z: R * 0.951 + 0.23 });
    });
  }
  k.box(2.76, 0.3, 1.5, C.cream, { z: 4.75, y: -0.29 });
  k.box(1.6, 0.06, 1.9, C.grey, { z: 4.85, y: 0.08 });
  return k.mesh({ material });
}

/** Шлюз: массивная рамка с проёмом. */
function gateMesh(material) {
  const k = new Kit(6);
  const outer = new THREE.Shape([[-1.38, 0], [1.38, 0], [1.38, 1.65], [0.86, 2.36], [-0.86, 2.36], [-1.38, 1.65]].map(([x, y]) => new THREE.Vector2(x, y)));
  outer.holes.push(new THREE.Path([[-0.82, 0.02], [-0.82, 1.35], [-0.48, 1.86], [0.48, 1.86], [0.82, 1.35], [0.82, 0.02]].map(([x, y]) => new THREE.Vector2(x, y))));
  k.add(new THREE.ExtrudeGeometry(outer, { depth: 1.5, bevelEnabled: false }), C.white, { z: 4, vary: 0.03 });
  k.box(1.5, 0.1, 0.14, C.orange, { y: 2.02, z: 5.52 });
  for (const side of [-1, 1]) {
    k.box(0.1, 1.2, 0.1, C.orange, { x: side * 1.1, y: 0.16, z: 5.52 });
    k.ico(0.11, 1, C.lamp, { x: side * 1.1, y: 1.62, z: 5.56, glow: 0.25, night: 2.4 });
  }
  return k.mesh({ material });
}

/** Пол, бортики девяти грядок и немного зелени по краям. */
function floorMesh() {
  const k = new Kit(8);
  k.cyl(R * 0.985, R * 1.0, 0.12, 10, '#c9a585', { ry: Math.PI / 10, vary: 0.03 });
  k.cyl(R * 0.9, R * 0.9, 0.03, 10, '#dcc0a0', { y: 0.12, ry: Math.PI / 10, vary: 0.03 });

  const step = MAP.bedStep;
  for (let row = -1; row <= 1; row++) {
    for (let col = -1; col <= 1; col++) {
      k.at({ x: col * step, z: row * step, y: 0.14 }, () => {
        for (let side = 0; side < 4; side++) {
          k.at({ ry: (side * Math.PI) / 2 }, () => {
            k.bevel(1.56, 0.4, 0.13, 0.025, C.white, { z: 0.715, vary: 0.03 });
            k.box(0.5, 0.06, 0.02, C.teal, { z: 0.785, y: 0.17 });
          });
        }
      });
    }
  }
  // Горшки у стен
  for (const angle of [0.95, 2.2, 3.15, 4.1, 5.35]) {
    k.at({ ry: angle }, () =>
      k.at({ z: 4.15, y: 0.14 }, () => {
        k.cyl(0.2, 0.15, 0.28, 7, C.rust, { top: C.orange });
        k.around(7, () => k.leaf(k.rng.range(0.4, 0.62), 0.17, C.leafDark, { y: 0.24, rx: k.rng.range(0.3, 0.8), bend: 0.4, top: C.leafLight, vary: 0.12 }));
      }));
  }
  return k.mesh();
}

/** Лампы роста — появляются на третьем уровне купола. */
function growLampsMesh() {
  const k = new Kit(5);
  for (const x of [-1.075, 1.075]) {
    k.box(0.12, 0.09, 5.4, C.white, { x, y: 2.62 });
    k.box(0.09, 0.04, 5.2, '#ff8fd0', { x, y: 2.58, glow: 0.8, night: 1.6 });
    for (const z of [-2, 2]) k.beam([x, 2.7, z], [x * 0.95, 3.55, z * 0.86], 0.016, C.grey);
  }
  return k.mesh({ castShadow: false });
}

/** Стекло: прозрачное прямо и заметное под углом, каждая панель ловит солнце отдельно. */
function glassMaterial(side, sun, cutaway) {
  return new THREE.ShaderMaterial({
    side,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uNight: uniforms.uNight,
      uSkyTop: uniforms.uSkyTop,
      uSkyLow: uniforms.uSkyLow,
      uSunDir: { value: sun.direction },
      uSunColor: { value: sun.color },
      uPower: sun.power,
      uInside: { value: side === THREE.BackSide ? 0.55 : 1 },
      ...cutaway,
    },
    vertexShader: /* glsl */ `
      attribute float tone;
      varying vec3 vNormalW, vWorld;
      varying float vTone;
      void main() {
        vTone = tone;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSkyTop, uSkyLow, uSunDir, uSunColor;
      uniform float uNight, uPower, uInside;
      varying vec3 vNormalW, vWorld;
      varying float vTone;
      ${CUTAWAY}
      void main() {
        vec3 normal = normalize(vNormalW);
        vec3 eye = normalize(cameraPosition - vWorld);
        float facing = abs(dot(normal, eye));
        float rim = pow(1.0 - facing, 2.6);
        vec3 bounce = reflect(-eye, normal);
        vec3 sky = mix(uSkyLow, uSkyTop, smoothstep(0.0, 0.9, bounce.y));
        float glint = pow(max(dot(normalize(uSunDir + eye), normal), 0.0), 160.0) * uPower;

        vec3 tint = mix(vec3(0.62, 0.93, 0.98), vec3(0.8, 0.98, 0.92), vTone);
        vec3 color = mix(tint * (0.35 + 0.65 * (1.0 - uNight)), sky, rim * 0.6);
        color += vec3(1.0, 0.72, 0.42) * uNight * 0.28;
        float alpha = (0.085 + vTone * 0.06 + rim * 0.5) * uInside;
        color += uSunColor * glint * 0.7;
        gl_FragColor = vec4(color, min(0.9, alpha + glint * 0.3) * (1.0 - cutaway(vWorld)));
      }`,
  });
}

let glassGeometry;
function getGlassGeometry() {
  if (glassGeometry) return glassGeometry;
  const rng = createRng(21);
  const position = [];
  const tone = [];
  for (const panel of geodesic()) {
    if (isDoorPanel(panel)) continue;
    const t = rng.next();
    for (const p of panel) {
      position.push(p.x, p.y, p.z);
      tone.push(t);
    }
  }
  glassGeometry = new THREE.BufferGeometry();
  glassGeometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  glassGeometry.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 1));
  glassGeometry.computeVertexNormals();
  return glassGeometry;
}

/** Мембрана в шлюзе: пропускает фермера и вспыхивает, когда он проходит. */
function membraneMesh() {
  const shape = new THREE.Shape([[-0.82, 0.08], [0.82, 0.08], [0.82, 1.35], [0.48, 1.86], [-0.48, 1.86], [-0.82, 1.35]].map(([x, y]) => new THREE.Vector2(x, y)));
  const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshBasicMaterial({ color: '#7ff0e6', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }),
  );
  mesh.position.z = 5.05;
  mesh.renderOrder = 4;
  return mesh;
}

/**
 * Купол целиком. sun — ссылки на направление, цвет и силу солнца для бликов.
 * cutaway.uOpen — насколько раскрыт купол (0…1), cutaway.uCenter — его место на карте.
 * @returns {{ group, gate, membrane, growLamps, cutaway }}
 */
export function createDome({ turn, sun }) {
  const group = new THREE.Group();
  const shell = new THREE.Group();
  shell.rotation.y = turn;

  const cutaway = { uOpen: { value: 0 }, uCenter: { value: new THREE.Vector3() } };
  const material = createLowPolyMaterial({ cutaway });
  const back = new THREE.Mesh(getGlassGeometry(), glassMaterial(THREE.BackSide, sun, cutaway));
  const front = new THREE.Mesh(getGlassGeometry(), glassMaterial(THREE.FrontSide, sun, cutaway));
  back.renderOrder = 1;
  front.renderOrder = 6;

  const membrane = membraneMesh();
  const gate = gateMesh(material);
  shell.add(strutsMesh(material), baseMesh(material), gate, back, front, membrane);

  const growLamps = growLampsMesh();
  group.add(shell, floorMesh(), growLamps);
  return { group, gate, membrane, growLamps, cutaway };
}
