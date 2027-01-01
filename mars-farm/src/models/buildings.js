import * as THREE from 'three';
import { C } from './palette.js';
import { Kit } from './kit.js';
import { uniforms } from './materials.js';
import { damp } from '../core/math.js';

/**
 * Модели малых построек. Каждая функция получает уровень и возвращает
 *   { group, tick?(ctx) }
 * где ctx = { dt, time, sun: Vector3, energy, water, powered } — энергия и вода в долях 0…1.
 *
 * Новая постройка: добавьте запись в config/buildings.js и функцию с тем же id сюда.
 */

/** Общая плита под каждую постройку. */
function foundation(k, size = 3) {
  k.bevel(size, 0.5, size, 0.09, C.cream, { y: -0.24, vary: 0.03 }); // край уходит под землю: она слегка неровная
  k.bevel(size - 0.36, 0.06, size - 0.36, 0.03, C.sand, { y: 0.26, vary: 0.03 });
  const half = size / 2 - 0.2;
  for (const x of [-half, half]) for (const z of [-half, half]) k.cyl(0.07, 0.07, 0.05, 6, C.steel, { x, z, y: 0.25 });
}

function solarPanel(k, w, h, cols, rows) {
  k.box(w, 0.07, h, C.white);
  const cw = (w - 0.12) / cols;
  const ch = (h - 0.12) / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      k.box(cw - 0.045, 0.03, ch - 0.045, '#24408c', {
        x: (i - (cols - 1) / 2) * cw,
        z: (j - (rows - 1) / 2) * ch,
        y: 0.065,
        vary: 0.22,
        gloss: 0.9,
      });
    }
  }
}

/**
 * Общие детали для переработанных построек: иллюминаторы, трубы, ящики,
 * заборы, рулоны сена и сами животные (куры, коровы, овцы).
 * Животное рисуется мордой к +x, ноги стоят на y = 0; голова — отдельным
 * куском от шеи, чтобы её можно было оживить в tick.
 */

/** Круглое окно с кремовой рамкой, как в жилом модуле. Смотрит в сторону ry. */
function porthole(k, x, y, z, r = 0.2, ry = 0, color = '#ffcf8a') {
  k.at({ x, y, z, ry }, () =>
    k.at({ rx: Math.PI / 2 }, () => {
      k.cyl(r + 0.07, r + 0.09, 0.12, 9, C.cream);
      k.cyl(r, r, 0.16, 9, color, { night: 2.1, gloss: 0.7, vary: 0.02 });
      k.box(0.045, 0.16, r * 1.7, C.cream);
    }));
}

/** Труба из отрезков между точками. */
function pipe(k, points, r = 0.045, color = C.steel) {
  for (let i = 0; i < points.length - 1; i++) k.beam(points[i], points[i + 1], r, color, { sides: 6 });
}

/** Ящик с планками; produce — цвет плодов сверху, count — сколько их видно. */
function crate(k, x, y, z, color, ry = 0, produce = null, count = 4) {
  k.at({ x, y, z, ry }, () => {
    k.bevel(0.62, 0.34, 0.62, 0.04, color, { vary: 0.04 });
    k.box(0.64, 0.07, 0.12, C.cream, { y: 0.2, z: 0.27 });
    k.box(0.64, 0.07, 0.12, C.cream, { y: 0.2, z: -0.27 });
    if (produce) {
      const spots = [[-0.16, -0.14], [0.15, -0.12], [-0.05, 0.08], [0.17, 0.16], [-0.18, 0.17]];
      for (let i = 0; i < Math.min(count, spots.length); i++) {
        const [px, pz] = spots[i];
        k.ico(0.115, 1, produce, { x: px, y: 0.38, z: pz, vary: 0.08 });
      }
    }
  });
}

/** Прямой отрезок забора: столбики с оранжевыми шляпками и две перекладины. */
function fenceRun(k, ax, az, bx, bz, baseY = 0.22, h = 0.6) {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  const posts = Math.max(2, Math.round(len / 0.8) + 1);
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1);
    const x = ax + dx * t;
    const z = az + dz * t;
    k.cyl(0.04, 0.05, h, 5, C.sand, { x, z, y: baseY });
    k.ico(0.055, 0, C.orange, { x, z, y: baseY + h + 0.02 });
  }
  k.at({ x: (ax + bx) / 2, z: (az + bz) / 2, ry: Math.atan2(dx, dz), y: baseY }, () => {
    k.box(0.045, 0.07, len, C.cream, { y: h * 0.52 });
    k.box(0.045, 0.07, len, C.cream, { y: h * 0.84 });
  });
}

/** Рулон сена, лежащий на боку. */
function hayBale(k, x, z, ry = 0) {
  k.at({ x, y: 0.52, z, ry }, () =>
    k.at({ x: 0.28, rz: Math.PI / 2 }, () => {
      k.cyl(0.22, 0.22, 0.56, 9, C.yellow, { vary: 0.06 });
      k.cyl(0.225, 0.225, 0.05, 9, C.orange, { y: 0.14 });
      k.cyl(0.225, 0.225, 0.05, 9, C.orange, { y: 0.37 });
    }));
}

/** Фонарь на белой стойке: светится вечером. */
function lampPost(k, x, z, baseY = 0.3) {
  k.cyl(0.05, 0.07, 1.0, 6, C.white, { x, z, y: baseY });
  k.ico(0.11, 1, C.lamp, { x, z, y: baseY + 1.08, glow: 0.3, night: 2.6 });
  k.cone(0.17, 0.13, 7, C.orange, { x, z, y: baseY + 1.16 });
}

/** Трёхлопастный вентилятор в плоскости xy: вращать его вокруг z. */
function fanGroup(seed) {
  const k = new Kit(seed);
  k.at({ rx: Math.PI / 2, z: -0.05 }, () => k.cyl(0.075, 0.075, 0.1, 7, C.dark));
  for (let i = 0; i < 3; i++) {
    k.at({ rz: (i * Math.PI * 2) / 3 }, () => k.box(0.1, 0.28, 0.03, '#cfdde2', { y: 0.07 }));
  }
  const group = new THREE.Group();
  group.add(k.mesh());
  return group;
}

/** Параболическая тарелка на ножке, как у антенны связи. */
function dishMesh(seed, r) {
  const d = new Kit(seed);
  d.lathe([[0, 0], [r * 0.45, r * 0.06], [r * 0.8, r * 0.22], [r, r * 0.42], [r * 0.95, r * 0.43], [r * 0.76, r * 0.26], [r * 0.4, r * 0.1], [0, r * 0.05]], 12, C.white, { vary: 0.04 });
  d.around(3, () => d.beam([0, r * 0.28, r * 0.78], [0, r * 0.82, 0.03], 0.018, C.grey));
  d.ico(0.075, 1, C.orange, { y: r * 0.84 });
  d.cyl(0.12, 0.16, 0.16, 7, C.steel, { y: -0.14 });
  return d.mesh();
}

/** Солома, разбросанная по подстилке. */
function scatterStraw(k, cx, cz, w, d, y, count) {
  for (let i = 0; i < count; i++) {
    k.box(0.17, 0.02, 0.045, '#e8c96a', {
      x: cx + k.rng.range(-w / 2, w / 2),
      y,
      z: cz + k.rng.range(-d / 2, d / 2),
      ry: k.rng.range(0, Math.PI),
    });
  }
}

/** Пучки травы на зелёной лужайке. */
function grassTufts(k, cx, cz, w, d, y, count) {
  for (let i = 0; i < count; i++) {
    const x = cx + k.rng.range(-w / 2, w / 2);
    const z = cz + k.rng.range(-d / 2, d / 2);
    for (let j = 0; j < 3; j++) {
      k.cone(0.045, 0.16, 4, j ? C.leaf : C.leafLight, { x, y, z, rz: k.rng.range(-0.25, 0.25), rx: k.rng.range(-0.25, 0.25) });
    }
  }
}

// ── Прозрачный купол для загонов ───────────────────────────────────────

const DOME_R = 2.05;
const DOME_BASE = 0.24;
const DOME_H = 2.42; // высота купола с учётом растяжения сферы по вертикали

let glassFront;
let glassBack;

/** Стекло купола: почти прозрачное прямо к зрителю и ярче у краёв, как у главного купола теплицы. */
function domeGlassMaterial(backSide) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: backSide ? THREE.BackSide : THREE.FrontSide,
    uniforms: {
      uNight: uniforms.uNight,
      uSkyTop: uniforms.uSkyTop,
      uSkyLow: uniforms.uSkyLow,
      uInside: { value: backSide ? 0.55 : 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorld;
      void main() {
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSkyTop, uSkyLow;
      uniform float uNight, uInside;
      varying vec3 vNormalW;
      varying vec3 vWorld;
      void main() {
        vec3 normal = normalize(vNormalW);
        vec3 eye = normalize(cameraPosition - vWorld);
        float facing = abs(dot(normal, eye));
        float rim = pow(1.0 - facing, 2.2);
        vec3 bounce = reflect(-eye, normal);
        vec3 sky = mix(uSkyLow, uSkyTop, smoothstep(0.0, 0.9, bounce.y));
        vec3 tint = vec3(0.62, 0.9, 0.95);
        vec3 color = mix(tint * (0.55 + 0.45 * (1.0 - uNight)), sky, rim * 0.55);
        color += vec3(1.0, 0.75, 0.45) * uNight * 0.1;
        float alpha = (0.1 + rim * 0.4) * uInside;
        gl_FragColor = vec4(color, min(0.62, alpha));
      }`,
  });
}

/** Каркас купола в общий Kit: круглый подиум, кольца, меридианы, входной люк и маячок на макушке. */
function domeStruts(k) {
  k.cyl(2.18, 2.3, 0.55, 18, C.sand, { y: -0.3, vary: 0.02 });
  k.torus(DOME_R, 0.055, 7, 30, C.orange, { y: DOME_BASE + 0.06, rx: Math.PI / 2 });
  for (const u of [0.28, 0.52, 0.74, 0.92]) {
    k.torus(DOME_R * Math.sqrt(1 - u * u), 0.028, 6, 30, C.white, { y: DOME_BASE + DOME_H * u, rx: Math.PI / 2, vary: 0.02 });
  }
  for (let m = 0; m < 6; m++) {
    const a = (m / 6) * Math.PI * 2;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    let prev = null;
    for (let i = 0; i <= 8; i++) {
      const t = (i / 8) * Math.PI * 0.5;
      const pt = [dx * DOME_R * Math.cos(t), DOME_BASE + DOME_H * Math.sin(t), dz * DOME_R * Math.cos(t)];
      if (prev) k.beam(prev, pt, 0.026, C.white, { sides: 5 });
      prev = pt;
    }
  }
  // Входной люк в передней части купола стоит на подиуме и чуть наклонён по сфере.
  k.at({ y: 0.32, z: 1.98, rx: -0.38 }, () => {
    k.box(0.9, 0.14, 0.3, C.sand, { y: -0.12, z: 0.02 });
    k.bevel(0.86, 1.28, 0.16, 0.04, C.cream, { vary: 0.02 });
    k.box(0.64, 1.05, 0.06, C.tealDark, { y: 0.12, z: 0.1 });
    porthole(k, 0, 0.78, 0.12, 0.13);
    k.ico(0.045, 1, C.steel, { x: 0.22, y: 0.5, z: 0.16 });
  });
  k.cyl(0.09, 0.12, 0.14, 8, C.orange, { y: DOME_BASE + DOME_H - 0.06 });
  k.ico(0.09, 1, C.red, { y: DOME_BASE + DOME_H + 0.12, glow: 1.2, night: 1.6 });
}

/** Две стороны стеклянной сферы: дальняя рисуется раньше и бледнее, как в куполе теплицы. */
function domeGlass(group) {
  if (!glassFront) glassFront = domeGlassMaterial(false);
  if (!glassBack) glassBack = domeGlassMaterial(true);
  const geometry = new THREE.SphereGeometry(DOME_R, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  for (const [material, renderOrder] of [[glassBack, 1], [glassFront, 6]]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.set(1, DOME_H / DOME_R, 1);
    mesh.position.y = DOME_BASE;
    mesh.renderOrder = renderOrder;
    group.add(mesh);
  }
}

// ── Куры ───────────────────────────────────────────────────────────────

function drawHenBody(k, color = '#fdf3da') {
  for (const x of [-0.06, 0.06]) for (const z of [-0.055, 0.055]) k.cyl(0.016, 0.016, 0.2, 4, C.orange, { x, z });
  k.ico(0.21, 1, color, { y: 0.31, sx: 1.3, sy: 0.95, vary: 0.03 });
  for (const side of [-1, 1]) k.ico(0.13, 1, '#eec27f', { y: 0.3, z: side * 0.17, sx: 1.5, sy: 0.65, sz: 0.35 });
  for (const a of [-0.35, 0, 0.35]) {
    k.at({ x: -0.22, y: 0.32, ry: a, rz: 0.8 }, () => k.box(0.045, 0.26, 0.03, color, { y: 0.02 }));
  }
}

/** Голова от шеи: начало в точке крепления, клюв смотрит к +x. */
function drawHenHead(k) {
  k.ico(0.115, 1, '#fdf3da', { x: 0.08, y: 0.1, sx: 1.1, vary: 0.02 });
  k.cone(0.045, 0.12, 5, C.orange, { x: 0.2, y: 0.06, rz: -Math.PI / 2 });
  k.ico(0.05, 0, C.red, { x: 0.06, y: 0.22, sx: 1.4, sy: 0.9 });
  k.ico(0.04, 0, C.red, { x: 0.13, y: 0.21 });
  k.ico(0.04, 0, C.red, { x: 0.16, y: -0.01 });
  for (const side of [-1, 1]) k.ico(0.022, 0, C.black, { x: 0.13, y: 0.14, z: side * 0.09 });
}

// ── Коровы ─────────────────────────────────────────────────────────────

function drawCowBody(k, coat, spot) {
  for (const x of [-0.3, 0.3]) for (const z of [-0.15, 0.15]) k.cyl(0.05, 0.055, 0.44, 6, coat, { x, z, vary: 0.03 });
  k.bevel(0.98, 0.56, 0.54, 0.1, coat, { y: 0.42, vary: 0.03 });
  for (const side of [-1, 1]) {
    k.ico(0.17, 1, spot, { x: -0.12, y: 0.66, z: side * 0.26, sx: 1.5, sy: 0.75, sz: 0.3 });
    k.ico(0.11, 1, spot, { x: 0.24, y: 0.56, z: side * 0.27, sx: 1.2, sy: 0.7, sz: 0.3 });
  }
  k.beam([-0.5, 0.78, 0], [-0.62, 0.38, 0.04], 0.022, coat);
  k.ico(0.07, 1, '#6b4a33', { x: -0.62, y: 0.34, z: 0.04 });
}

/** Голова от шеи: начало в точке крепления, морда смотрит к +x. */
function drawCowHead(k, coat, tuft = '#f3e5cf') {
  k.bevel(0.36, 0.34, 0.34, 0.07, coat, { x: 0.1, y: -0.15, vary: 0.03 });
  k.bevel(0.22, 0.18, 0.25, 0.06, '#e8a58f', { x: 0.3, y: -0.22 });
  k.ico(0.1, 1, tuft, { x: 0.08, y: 0.19 });
  for (const side of [-1, 1]) {
    k.ico(0.032, 0, '#7a4a3a', { x: 0.4, y: -0.16, z: side * 0.06 });
    k.ico(0.048, 1, C.black, { x: 0.2, y: 0.04, z: side * 0.18 });
    k.ico(0.09, 1, coat, { x: -0.04, y: 0.04, z: side * 0.22, sx: 0.55, sy: 0.45, sz: 1.35 });
    k.cone(0.045, 0.17, 5, C.cream, { x: 0.0, y: 0.16, z: side * 0.15, rx: side * 0.5 });
  }
}

function drawCow(k, coat, spot) {
  drawCowBody(k, coat, spot);
  k.at({ x: 0.46, y: 0.78 }, () => drawCowHead(k, coat, spot));
}

// ── Овцы ───────────────────────────────────────────────────────────────

function drawSheepBody(k) {
  for (const x of [-0.2, 0.2]) for (const z of [-0.11, 0.11]) k.cyl(0.035, 0.04, 0.3, 5, '#4a4148', { x, z });
  k.ico(0.3, 1, '#fffaf0', { y: 0.52, sx: 1.35, sy: 0.9, vary: 0.04 });
  k.ico(0.2, 1, '#fffaf0', { x: -0.24, y: 0.6, z: 0.1, vary: 0.04 });
  k.ico(0.19, 1, '#fffaf0', { x: 0.16, y: 0.62, z: -0.12, vary: 0.04 });
  k.ico(0.17, 1, '#fffaf0', { x: 0.02, y: 0.7, z: 0.05, vary: 0.04 });
  k.ico(0.1, 1, '#fffaf0', { x: -0.42, y: 0.58 });
}

/** Голова от шеи: начало в точке крепления, морда смотрит к +x. */
function drawSheepHead(k) {
  k.ico(0.13, 1, '#453d4d', { x: 0.13, y: -0.02, sx: 1.35, sy: 0.9 });
  k.ico(0.075, 1, '#5a4f63', { x: 0.26, y: -0.06, sx: 1.1 });
  k.ico(0.09, 1, '#fffaf0', { x: 0.08, y: 0.1 });
  for (const side of [-1, 1]) k.ico(0.06, 1, '#453d4d', { x: 0.03, y: 0.03, z: side * 0.13, sx: 0.7, sy: 0.5, sz: 1.3 });
}

function drawSheep(k) {
  drawSheepBody(k);
  k.at({ x: 0.4, y: 0.62 }, () => drawSheepHead(k));
}

export const BUILDING_MODELS = {
  solar(level) {
    const group = new THREE.Group();
    const base = new Kit(11);
    foundation(base);
    base.cyl(0.13, 0.2, 1.25, 7, C.white, { y: 0.3 });
    base.cyl(0.24, 0.3, 0.16, 7, C.orange, { y: 0.3 });
    base.box(0.5, 0.42, 0.34, C.steel, { x: 0.95, z: 0.85, y: 0.3 });
    base.box(0.3, 0.06, 0.02, C.teal, { x: 0.95, z: 1.03, y: 0.52, glow: 0.7, night: 1 });
    group.add(base.mesh());

    const head = new Kit(12);
    head.cyl(0.1, 0.1, 0.5, 6, C.steel, { rz: Math.PI / 2, x: 0.25, y: -0.1 });
    const layout = [
      [[0, 0, 2.5, 1.55, 5, 3]],
      [[-0.92, 0, 1.75, 1.75, 4, 4], [0.92, 0, 1.75, 1.75, 4, 4]],
      [[-1.05, -0.8, 2, 1.5, 4, 3], [1.05, -0.8, 2, 1.5, 4, 3], [-1.05, 0.8, 2, 1.5, 4, 3], [1.05, 0.8, 2, 1.5, 4, 3]],
    ][level - 1];
    for (const [x, z, w, h, cols, rows] of layout) head.at({ x, z }, () => solarPanel(head, w, h, cols, rows));
    if (level > 1) head.box(level === 2 ? 3 : 3.4, 0.08, 0.1, C.steel, { y: -0.06 });

    const yaw = new THREE.Group();
    yaw.position.y = level === 3 ? 1.85 : 1.6;
    const tilt = head.mesh();
    yaw.add(tilt);
    group.add(yaw);
    if (level === 3) base.cyl(0.13, 0.13, 0.3, 7, C.white, { y: 1.5 });

    return {
      group,
      tick({ dt, sun }) {
        // Панель плавно следит за солнцем, а ночью ложится горизонтально
        const up = sun.y > 0.02;
        const targetYaw = up ? Math.atan2(sun.x, sun.z) : 0;
        const targetTilt = up ? Math.min(0.95, Math.acos(Math.min(1, sun.y))) : 0.12;
        const k = 1 - Math.exp(-dt * 1.2);
        yaw.rotation.y += Math.atan2(Math.sin(targetYaw - yaw.rotation.y), Math.cos(targetYaw - yaw.rotation.y)) * k;
        tilt.rotation.x += (targetTilt - tilt.rotation.x) * k;
      },
    };
  },

  drill(level) {
    const group = new THREE.Group();
    const k = new Kit(21);
    foundation(k);
    const foot = 0.82;
    const top = 0.24;
    const height = 3.3;
    k.at({ x: -0.35, z: -0.25, y: 0.3 }, () => {
      for (const x of [-1, 1]) {
        for (const z of [-1, 1]) k.beam([x * foot, 0, z * foot], [x * top, height, z * top], 0.055, C.white, { end: 0.045 });
      }
      for (const t of [0.24, 0.5, 0.74]) {
        const r = foot + (top - foot) * t;
        const next = foot + (top - foot) * (t + 0.24);
        for (let side = 0; side < 4; side++) {
          k.at({ ry: (side * Math.PI) / 2 }, () => {
            k.beam([-r, height * t, r], [r, height * t, r], 0.035, C.orange);
            k.beam([-r, height * t, r], [next, height * (t + 0.24), next], 0.022, C.grey);
          });
        }
      }
      k.bevel(0.72, 0.3, 0.72, 0.06, C.orange, { y: height - 0.05 });
      k.ico(0.1, 1, C.red, { y: height + 0.34, glow: 0.5, night: 1.8 });
      k.cyl(0.3, 0.36, 0.16, 8, C.dark);
    });
    // Баки для талой воды: по одному на уровень
    const spots = [[1, 0.75], [1, -0.55], [0.1, 1.05]];
    for (let i = 0; i < level; i++) {
      const [x, z] = spots[i];
      k.at({ x, z, y: 0.3 }, () => {
        k.cyl(0.4, 0.4, 1.05, 9, C.white);
        k.cyl(0.42, 0.42, 0.26, 9, C.blue, { y: 0.42, top: C.ice, gloss: 0.8, night: 0.5 });
        k.cap(0.4, 9, 2, C.cream, { y: 1.05, sy: 0.5 });
        k.cyl(0.07, 0.07, 0.14, 6, C.steel, { y: 1.22 });
      });
    }
    k.beam([0.1, 0.5, 0.2], [0.75, 0.62, 0.65], 0.055, C.steel);
    k.at({ x: -1.12, z: 1.08, y: 0.28 }, () => {
      k.ico(0.2, 0, C.ice, { y: 0.08, jitter: 0.03, gloss: 0.7 });
      k.ico(0.14, 0, '#dff6fb', { x: 0.24, y: 0.05, z: 0.08, jitter: 0.02, gloss: 0.7 });
      k.ico(0.12, 0, C.ice, { x: -0.04, y: 0.06, z: 0.24, jitter: 0.02, gloss: 0.7 });
    });
    group.add(k.mesh());

    const bit = new Kit(22);
    bit.cyl(0.055, 0.055, 2.6, 6, C.steel);
    for (let i = 0; i < 16; i++) bit.box(0.36, 0.035, 0.15, i % 2 ? '#c9c5cd' : C.grey, { y: 0.1 + i * 0.075, ry: i * 0.55, rz: 0.12 });
    bit.cone(0.16, 0.34, 6, C.dark, { rx: Math.PI, y: 0.1 });
    bit.cyl(0.2, 0.2, 0.2, 7, C.yellow, { y: 2.3 });
    const auger = bit.mesh();
    auger.position.set(-0.35, 0.55, -0.25);
    group.add(auger);

    let phase = 0;
    return {
      group,
      tick({ dt, powered }) {
        if (!powered) return;
        phase += dt;
        auger.rotation.y -= dt * 3.4;
        auger.position.y = 0.55 + Math.sin(phase * 0.9) * 0.28;
      },
    };
  },

  battery(level) {
    const group = new THREE.Group();
    const k = new Kit(31);
    foundation(k);
    const spots = level === 1 ? [0] : level === 2 ? [-0.62, 0.62] : [-0.9, 0, 0.9];
    const w = level === 3 ? 0.78 : 0.98;
    for (const x of spots) {
      k.at({ x, y: 0.3 }, () => {
        k.bevel(w, 1.75, 1.15, 0.08, C.white, { vary: 0.03 });
        k.box(w - 0.2, 1.32, 0.04, C.black, { y: 0.24, z: 0.575 });
        k.box(w - 0.1, 0.1, 1.24, C.orange, { y: 1.62 });
        k.cyl(0.08, 0.08, 0.12, 6, C.steel, { y: 1.75, z: -0.2 });
        for (const y of [0.5, 0.8, 1.1]) k.box(0.02, 0.1, 0.7, C.grey, { x: w / 2 + 0.005, y });
      });
    }
    k.beam([-1.2, 0.42, 1.2], [1.2, 0.42, 1.2], 0.045, C.dark);
    group.add(k.mesh());

    // Полоски заряда идут снизу вверх: видно столько, сколько накоплено
    const SEGMENTS = 6;
    const bars = new Kit(32);
    for (let i = 0; i < SEGMENTS; i++) {
      for (const x of spots) bars.box(w - 0.32, 0.15, 0.03, i === 0 ? C.yellow : '#6be08a', { x, y: 0.6 + i * 0.205, z: 0.6, glow: 1, night: 1 });
    }
    const gauge = bars.mesh({ castShadow: false });
    const total = gauge.geometry.attributes.position.count;
    group.add(gauge);
    return {
      group,
      tick({ energy }) {
        gauge.geometry.setDrawRange(0, (Math.ceil(energy * SEGMENTS) * total) / SEGMENTS);
      },
    };
  },

  tank(level) {
    const group = new THREE.Group();
    const k = new Kit(41);
    foundation(k);
    const spots = level === 1 ? [[0, 0, 0.92]] : level === 2 ? [[-0.68, 0, 0.64], [0.68, 0, 0.64]] : [[-0.68, 0.42, 0.62], [0.68, 0.42, 0.62], [0, -0.68, 0.66]];
    const gauge = new Kit(42);
    for (const [x, z, r] of spots) {
      k.at({ x, z, y: 0.3 }, () => {
        k.around(4, () => k.beam([0, 0, r * 0.86], [0, 0.45, r * 0.8], 0.06, C.steel), 0.78);
        k.cyl(r, r, 1.7, 11, C.white, { y: 0.42, vary: 0.03 });
        k.cap(r, 11, 3, C.cream, { y: 2.12, sy: 0.45 });
        k.cyl(r + 0.025, r + 0.025, 0.12, 11, C.teal, { y: 0.62 });
        k.cyl(r + 0.025, r + 0.025, 0.12, 11, C.teal, { y: 1.85 });
        k.cyl(0.14, 0.16, 0.12, 7, C.orange, { y: 2.12 + r * 0.42 });
        k.box(0.3, 1.02, 0.06, C.black, { y: 0.79, z: r - 0.01 });
      });
      gauge.box(0.2, 0.92, 0.05, C.blue, { x, z: z + r + 0.02, top: '#7fdcf0', glow: 0.5, night: 0.7, gloss: 0.6 });
    }
    group.add(k.mesh());
    const water = gauge.mesh({ castShadow: false });
    water.position.y = 1.14;
    group.add(water);
    return {
      group,
      tick: ({ water: ratio }) => {
        water.scale.y = Math.max(0.03, ratio);
      },
    };
  },

  antenna(level) {
    const group = new THREE.Group();
    const k = new Kit(51);
    foundation(k);
    const height = 2.2 + level * 0.35;
    k.around(3, () => {
      k.beam([0, 0.3, 0.85], [0, height, 0.16], 0.06, C.white);
      k.beam([0, 1, 0.65], [Math.sin(2.09) * 0.65, 1, Math.cos(2.09) * 0.65], 0.03, C.orange);
      k.beam([0, 1.75, 0.38], [Math.sin(2.09) * 0.38, 1.75, Math.cos(2.09) * 0.38], 0.03, C.orange);
    });
    k.cyl(0.26, 0.3, 0.18, 8, C.steel, { y: height - 0.05 });
    k.bevel(0.7, 0.62, 0.5, 0.06, C.teal, { x: 0.95, z: -0.85, y: 0.3 });
    k.box(0.4, 0.1, 0.02, C.lamp, { x: 0.95, z: -0.59, y: 0.6, glow: 0.4, night: 1.6 });
    group.add(k.mesh());

    const dish = (r, seed) => {
      const d = new Kit(seed);
      d.lathe([[0, 0], [r * 0.45, r * 0.06], [r * 0.8, r * 0.22], [r, r * 0.42], [r * 0.95, r * 0.43], [r * 0.76, r * 0.26], [r * 0.4, r * 0.1], [0, r * 0.05]], 12, C.white, { vary: 0.04 });
      d.around(3, () => d.beam([0, r * 0.28, r * 0.78], [0, r * 0.82, 0.03], 0.018, C.grey));
      d.ico(0.075, 1, C.orange, { y: r * 0.84 });
      d.cyl(0.12, 0.16, 0.16, 7, C.steel, { y: -0.14 });
      return d.mesh();
    };
    const main = dish(1.12, 52);
    const head = new THREE.Group();
    head.position.y = height + 0.24;
    main.rotation.x = 0.85;
    head.add(main);
    group.add(head);

    let second;
    if (level > 1) {
      second = new THREE.Group();
      second.position.set(-0.95, 1.05, 0.75);
      const small = dish(0.55, 53);
      small.rotation.x = 1;
      const post = new Kit(54);
      post.cyl(0.06, 0.08, 0.75, 6, C.white, { y: -0.75 });
      second.add(small);
      group.add(post.mesh().translateX(-0.95).translateY(1).translateZ(0.75), second);
    }
    const beacon = new Kit(55);
    beacon.cyl(0.025, 0.03, 0.7, 5, C.white);
    beacon.ico(0.085, 1, C.red, { y: 0.74, glow: 2.2 });
    const lamp = beacon.mesh({ castShadow: false });
    lamp.position.set(0.3, height, -0.3);
    group.add(lamp);
    return {
      group,
      tick({ time, dt, powered }) {
        if (!powered) return;
        head.rotation.y = Math.sin(time * 0.16) * 1.5;
        if (second) second.rotation.y -= dt * 0.35;
      },
    };
  },

  wind(level) {
    const group = new THREE.Group();
    const k = new Kit(61);
    foundation(k);

    // Ветрогенератор: белая мачта с растяжками, гондола с трёхлопастным ротором и шкафы у основания.
    const towerH = 1.9 + level * 0.35;
    const topY = 0.3 + towerH;
    k.cyl(0.26, 0.33, 0.18, 9, C.dark, { y: 0.3 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      k.ico(0.035, 0, C.steel, { x: Math.cos(a) * 0.24, y: 0.5, z: Math.sin(a) * 0.24 });
    }
    k.cyl(0.09, 0.19, towerH - 0.15, 9, C.white, { y: 0.45, vary: 0.03 });
    for (const f of [0.35, 0.68]) {
      const r = 0.19 + (0.09 - 0.19) * f;
      k.cyl(r + 0.012, r + 0.02, 0.09, 9, C.orange, { y: 0.45 + (towerH - 0.15) * f });
    }
    k.cyl(0.13, 0.11, 0.16, 9, C.steel, { y: topY - 0.05 });
    // Растяжки от мачты к трём якорям на плите.
    for (const a of [Math.PI / 2, Math.PI / 2 + 2.1, Math.PI / 2 + 4.2]) {
      const x = Math.sin(a) * 1.15;
      const z = Math.cos(a) * 1.15;
      k.bevel(0.24, 0.16, 0.24, 0.03, C.steel, { x, y: 0.3, z, ry: a });
      k.ico(0.05, 0, C.orange, { x, y: 0.48, z });
      k.beam([0, topY - 0.55, 0], [x, 0.48, z], 0.02, C.steel, { sides: 4 });
    }

    // Бирюзовый шкаф управления; со второго уровня рядом аккумуляторный блок с полосками заряда.
    const cabinet = level === 1 ? [0.62, 0.55, 0.45] : [0.72, 0.68, 0.5];
    k.at({ x: 0.9, y: 0.3, z: 0.7, ry: -0.4 }, () => {
      k.bevel(cabinet[0], cabinet[1], cabinet[2], 0.05, C.teal, { vary: 0.03 });
      k.box(cabinet[0] + 0.04, 0.08, cabinet[2] + 0.04, C.cream, { y: cabinet[1] });
      k.box(0.34, 0.08, 0.03, C.lamp, { y: cabinet[1] - 0.22, z: cabinet[2] / 2 + 0.01, glow: 0.5, night: 1.6 });
      k.ico(0.05, 1, C.red, { x: -cabinet[0] / 2 + 0.12, y: cabinet[1] - 0.22, z: cabinet[2] / 2 + 0.03, glow: 0.8, night: 1.2 });
    });
    if (level > 1) {
      k.at({ x: -0.88, y: 0.3, z: 0.52, ry: 0.5 }, () => {
        k.bevel(0.52, 0.72, 0.42, 0.05, C.white, { vary: 0.03 });
        k.box(0.56, 0.1, 0.46, C.orange, { y: 0.72 });
        k.box(0.36, 0.44, 0.04, C.black, { y: 0.2, z: 0.21 });
        for (let i = 0; i < 3; i++) k.box(0.28, 0.07, 0.03, i ? '#6be08a' : C.yellow, { y: 0.28 + i * 0.13, z: 0.24, glow: 0.8, night: 1 });
      });
    }
    pipe(k, [[0.18, 0.55, 0.12], [0.55, 0.42, 0.4], [0.78, 0.5, 0.6]], 0.04);
    if (level > 1) pipe(k, [[-0.18, 0.55, 0.12], [-0.55, 0.45, 0.35], [-0.8, 0.55, 0.48]], 0.035);
    group.add(k.mesh());

    // Гондола медленно разворачивается по ветру; ротор на её носу крутится с порывами.
    const yaw = new THREE.Group();
    yaw.position.set(0, topY + 0.08, 0);
    const nk = new Kit(62);
    nk.at({ z: -0.35, rx: Math.PI / 2 }, () => nk.cyl(0.17, 0.2, 0.95, 10, C.white, { vary: 0.03 }));
    nk.at({ z: -0.35, rx: -Math.PI / 2 }, () => nk.cone(0.17, 0.35, 10, C.orange));
    nk.at({ z: 0.55, rx: Math.PI / 2 }, () => nk.cyl(0.19, 0.19, 0.1, 10, C.teal));
    nk.ico(0.06, 1, C.red, { x: 0, y: 0.24, z: -0.25, glow: 1.4, night: 1.8 });
    for (const sx of [-1, 1]) nk.box(0.04, 0.14, 0.4, C.steel, { x: sx * 0.19, y: 0.02, z: -0.1 });
    if (level > 2) nk.beam([0.14, 0.15, -0.3], [0.3, 0.28, -0.3], 0.02, C.steel);
    yaw.add(nk.mesh());

    const bladeLen = 0.85 + level * 0.15;
    const rk = new Kit(63);
    rk.at({ rx: Math.PI / 2, z: -0.06 }, () => rk.cyl(0.11, 0.13, 0.14, 9, C.dark));
    rk.at({ rx: Math.PI / 2, z: 0.06 }, () => rk.cone(0.1, 0.24, 9, C.orange));
    for (let i = 0; i < 3; i++) {
      rk.at({ rz: (i * Math.PI * 2) / 3 + 0.5 }, () =>
        rk.at({ ry: 0.32 }, () => {
          rk.box(0.17, bladeLen, 0.035, C.white, { taper: 0.42, y: 0.16, vary: 0.02 });
          rk.box(0.1, 0.24, 0.045, C.orange, { taper: 0.45, y: 0.16 + bladeLen - 0.24 });
        }));
    }
    const rotor = new THREE.Group();
    rotor.position.set(0, 0, 0.68);
    rotor.add(rk.mesh());
    yaw.add(rotor);

    // Чашечный анемометр на гондоле — третий уровень, крутится быстрее ротора.
    let anemo;
    if (level > 2) {
      const ak = new Kit(64);
      for (let i = 0; i < 3; i++) {
        ak.at({ ry: (i * Math.PI * 2) / 3 }, () => {
          ak.box(0.24, 0.02, 0.02, C.steel, { x: 0.07 });
          ak.ico(0.05, 0, C.orange, { x: 0.19, y: 0.01 });
        });
      }
      ak.cyl(0.03, 0.03, 0.07, 6, C.dark, { y: -0.04 });
      anemo = new THREE.Group();
      anemo.position.set(0.3, 0.3, -0.3);
      anemo.add(ak.mesh());
      yaw.add(anemo);
    }
    group.add(yaw);

    let speed = 1.5;
    return {
      group,
      tick({ dt = 0, time = 0 } = {}) {
        // Ротор плавно набирает и сбрасывает обороты с порывами; в пылевую бурю крутится заметно бодрее.
        const gust = 0.8 + 0.2 * Math.sin(time * 0.7) + 0.12 * Math.sin(time * 1.9 + 1.3);
        const target = 3.4 * gust * Math.pow(uniforms.uWind.value, 0.6);
        speed = damp(speed, target, 1.1, dt);
        rotor.rotation.z -= speed * dt;
        yaw.rotation.y = Math.sin(time * 0.11) * 0.38 + Math.sin(time * 0.047 + 2) * 0.14;
        if (anemo) anemo.rotation.y += (2 + speed * 2.4) * dt;
      },
    };
  },

  kitchen(level) {
    const group = new THREE.Group();
    const k = new Kit(101);
    foundation(k);

    // Столовая: оранжевый корпус, кремовый свод и труба с паром — жилой модуль, только с кухней внутри.
    k.box(2.36, 0.2, 1.56, C.cream, { y: 0.3, vary: 0.02 });
    k.bevel(2.3, 1.5, 1.5, 0.07, C.orange, { y: 0.42, vary: 0.03 });
    k.at({ x: -1.15, y: 1.84, z: -0.35, rz: -Math.PI / 2 }, () => k.cyl(0.72, 0.72, 2.3, 10, C.cream, { vary: 0.03 }));
    for (const side of [-1, 1]) {
      k.at({ x: side < 0 ? -1.18 : 1.13, y: 1.84, z: -0.35, rz: -Math.PI / 2 }, () => k.cyl(0.5, 0.5, 0.05, 9, C.orange, { vary: 0.03 }));
    }
    for (const z of [0.4, -1.1]) k.box(2.34, 0.09, 0.09, C.teal, { y: 1.82, z });

    // Раздаточное окно с тёплым светом и стойкой: кастрюля и клош словно только что с плиты.
    k.bevel(1.35, 0.78, 0.08, 0.03, C.cream, { x: -0.3, y: 1.08, z: 0.4 });
    k.box(1.18, 0.6, 0.04, '#ffc978', { x: -0.3, y: 1.17, z: 0.47, night: 1.5, gloss: 0.4 });
    k.box(0.05, 0.6, 0.03, C.cream, { x: -0.3, y: 1.17, z: 0.5 });
    k.box(1.8, 0.09, 0.55, C.cream, { x: -0.3, y: 0.95, z: 0.62 });
    for (const x of [-1.05, 0.45]) k.beam([x, 0.55, 0.42], [x, 0.95, 0.82], 0.025, C.steel);
    k.cyl(0.13, 0.15, 0.16, 8, C.rust, { x: -0.75, y: 1.04, z: 0.62 });
    k.cyl(0.14, 0.14, 0.04, 8, C.steel, { x: -0.75, y: 1.2, z: 0.62 });
    k.ico(0.045, 1, C.dark, { x: -0.75, y: 1.27, z: 0.62 });
    k.cap(0.16, 8, 2, C.steel, { x: 0.05, y: 1.04, z: 0.62, sy: 0.65, gloss: 0.6 });
    k.ico(0.045, 1, C.orange, { x: 0.05, y: 1.16, z: 0.62 });
    k.cyl(0.055, 0.045, 0.09, 6, C.teal, { x: 0.28, y: 1.04, z: 0.66 });

    // Жёлтый навес над окном: стойки, лампочки и фестоны по переднему краю.
    k.at({ x: -0.3, y: 2.14, z: 0.72, rx: 0.32 }, () => {
      k.box(2.0, 0.06, 0.95, C.yellow, { vary: 0.02 });
      k.box(2.0, 0.07, 0.1, C.orange, { y: -0.01, z: 0.44 });
    });
    for (const x of [-1.05, 0.45]) k.beam([x, 1.55, 0.42], [x, 2.02, 1.08], 0.025, C.steel);
    for (let i = 0; i < 7; i++) k.ico(0.055, 0, C.cream, { x: -1.2 + i * 0.3, y: 1.98, z: 1.17 });
    for (const x of [-0.95, 0.35]) {
      k.cyl(0.015, 0.015, 0.2, 4, C.steel, { x, y: 1.86, z: 1.08 });
      k.ico(0.075, 1, C.lamp, { x, y: 1.8, z: 1.08, glow: 0.3, night: 2.4 });
    }

    // Бирюзовая дверь с иллюминатором и ступенька.
    k.box(0.52, 1.15, 0.06, C.tealDark, { x: 0.8, y: 0.5, z: 0.41 });
    porthole(k, 0.8, 1.25, 0.42, 0.12);
    k.ico(0.04, 1, C.steel, { x: 0.98, y: 0.95, z: 0.46 });
    k.box(0.72, 0.14, 0.42, C.sand, { x: 0.8, y: 0.3, z: 0.55 });

    // Терраса: настил, доска-меню, ящики с овощами, горшки с зеленью по одному на уровень.
    k.box(2.5, 0.08, 1.05, C.sand, { y: 0.3, z: 0.95, vary: 0.03 });
    crate(k, -0.35, 0.38, 1.22, '#b65a39', 0.15, '#e8513f', 5);
    crate(k, 0.5, 0.38, 1.24, C.teal, -0.1, '#ff9a3d', 4);
    k.at({ x: -1.05, y: 0.38, z: 1.24, ry: 0.4, rx: -0.15 }, () => {
      k.box(0.5, 0.05, 0.3, C.dark, { y: 0, z: 0.02 });
      k.bevel(0.56, 0.72, 0.05, 0.02, C.cream, { y: 0.16 });
      k.box(0.44, 0.56, 0.03, C.dark, { y: 0.24, z: 0.03 });
      for (let i = 0; i < 3; i++) k.box(0.3, 0.045, 0.02, C.teal, { x: -0.05, y: 0.62 - i * 0.14, z: 0.06, glow: 0.3, night: 0.8 });
      k.ico(0.09, 1, C.red, { x: 0.15, y: 0.74, z: 0.06 });
      k.cone(0.05, 0.1, 5, C.leaf, { x: 0.15, y: 0.8, z: 0.06 });
    });
    const herbSpots = [[-1.08, 0.62], [0.52, 1.34], [-0.18, 1.36]];
    for (let i = 0; i < level; i++) {
      const [x, z] = herbSpots[i];
      k.at({ x, y: 0.38, z }, () => {
        k.cyl(0.11, 0.08, 0.18, 7, C.rust, { top: C.orange });
        k.around(5, () => k.leaf(0.3, 0.1, C.leafDark, { y: 0.16, rx: 0.5, bend: 0.35, top: C.leafLight }));
      });
    }
    lampPost(k, 1.32, 1.32);

    // Труба с паром; вентилятор на крыше и солнечная полоса появляются на старших уровнях.
    k.cyl(0.12, 0.16, 0.95, 7, C.steel, { x: 0.7, y: 2.2, z: -0.8 });
    k.cyl(0.17, 0.17, 0.12, 7, C.orange, { x: 0.7, y: 3.03, z: -0.8 });
    k.cyl(0.11, 0.11, 0.04, 7, C.black, { x: 0.7, y: 3.13, z: -0.8 });
    if (level > 1) k.cyl(0.24, 0.27, 0.16, 9, C.dark, { x: -0.7, y: 2.48, z: -0.62 });
    if (level > 2) {
      k.at({ x: -0.45, y: 2.38, z: 0.09, rx: 0.66 }, () => {
        k.box(1.3, 0.08, 0.16, C.steel, { y: -0.08 });
        for (const x of [-0.6, 0.6]) for (const z of [-0.28, 0.28]) k.box(0.14, 0.18, 0.14, C.steel, { x, y: -0.17, z });
        solarPanel(k, 1.5, 0.8, 3, 2);
      });
    }
    // Баллоны с газом у боковой стены — со второго уровня, труба ведёт к корпусу.
    if (level > 1) {
      k.box(0.5, 0.08, 1.0, C.sand, { x: 1.28, y: 0.3, z: -0.4 });
      for (const z of [-0.65, -0.15]) {
        k.cyl(0.15, 0.17, 0.72, 8, C.yellow, { x: 1.28, y: 0.38, z, vary: 0.03 });
        k.ico(0.15, 1, C.yellow, { x: 1.28, y: 1.1, z, sy: 0.55 });
        k.cyl(0.05, 0.05, 0.1, 5, C.steel, { x: 1.28, y: 1.14, z });
      }
      pipe(k, [[1.2, 0.6, -0.4], [1.05, 0.55, -0.4], [1.12, 1.0, -0.55]], 0.04);
    }
    group.add(k.mesh());

    let fan;
    if (level > 1) {
      fan = fanGroup(102);
      const holder = new THREE.Group();
      holder.position.set(-0.7, 2.66, -0.62);
      holder.rotation.x = -Math.PI / 2;
      holder.add(fan);
      group.add(holder);
    }

    const puffKit = new Kit(103);
    puffKit.ico(0.16, 1, '#f6fcff', { sy: 0.75, vary: 0.03 });
    const puffTemplate = puffKit.mesh({ castShadow: false });
    const puffs = [0, 1, 2].map((_, i) => {
      const puff = puffTemplate.clone();
      puff.position.set(0.7 + i * 0.1, 3.3 + i * 0.28, -0.8);
      puff.scale.setScalar(0.5 + i * 0.25);
      group.add(puff);
      return puff;
    });

    return {
      group,
      tick({ dt = 0, time = 0, powered = true } = {}) {
        if (fan) fan.rotation.z += powered ? dt * 7 : 0;
        for (let i = 0; i < puffs.length; i++) {
          const puff = puffs[i];
          puff.visible = powered;
          const t = (time * 0.3 + i / puffs.length) % 1;
          puff.position.set(0.7 + t * 0.35, 3.3 + t * 0.9, -0.8 + Math.sin(t * 5 + i) * 0.06);
          const s = 0.45 + t * 0.85;
          puff.scale.set(s, s * 0.72, s);
        }
      },
    };
  },

  lab(level) {
    const group = new THREE.Group();
    const k = new Kit(111);
    foundation(k);

    // Лаборатория: круглый модуль с иллюминаторами и стеклянным куполом — маленький сосед жилого дома.
    k.lathe([[0.92, 0], [1.12, 0.22], [1.15, 1.1], [1.02, 1.6], [0.72, 1.88], [0, 2.0]], 12, C.white, { y: 0.3, vary: 0.035 });
    k.cyl(1.17, 1.17, 0.15, 12, C.orange, { y: 1.32 });
    k.cyl(1.16, 1.16, 0.09, 12, C.teal, { y: 0.85 });
    for (const a of [-0.85, 0.85]) porthole(k, Math.sin(a) * 1.12, 1.28, Math.cos(a) * 1.12, 0.2, a, '#8fe8dd');
    for (const a of [-1.8, 1.8]) porthole(k, Math.sin(a) * 1.13, 1.18, Math.cos(a) * 1.13, 0.17, a);
    if (level > 2) for (const a of [-0.45, 0.45]) porthole(k, Math.sin(a) * 1.05, 1.66, Math.cos(a) * 1.05, 0.15, a, '#8fe8dd');

    // Купол обсерватории и маячок на мачте.
    k.cyl(0.66, 0.68, 0.1, 10, C.teal, { y: 2.02 });
    k.cap(0.62, 10, 3, C.ice, { y: 2.08, sy: 0.85, gloss: 0.9, night: 0.7, vary: 0.02 });
    k.cyl(0.03, 0.045, 1.45, 5, C.white, { x: -0.85, y: 1.5, z: -0.75 });
    k.box(0.46, 0.04, 0.04, C.white, { x: -0.85, y: 2.68, z: -0.75 });
    k.ico(0.07, 1, C.red, { x: -0.85, y: 3.02, z: -0.75, glow: 1.8, night: 1.5 });

    // Шлюз с бирюзовой дверью, ступенькой на ножках и лампами над входом.
    k.bevel(0.95, 1.55, 0.4, 0.06, C.cream, { y: 0.3, z: 0.95 });
    k.bevel(0.66, 1.22, 0.08, 0.04, C.tealDark, { y: 0.38, z: 1.33 });
    porthole(k, 0, 1.18, 1.42, 0.13);
    k.ico(0.045, 1, C.steel, { x: 0.22, y: 0.85, z: 1.45 });
    for (const x of [-0.38, 0.38]) k.ico(0.06, 1, C.lamp, { x, y: 1.7, z: 1.38, glow: 0.3, night: 2.4 });
    k.box(0.95, 0.16, 0.45, C.sand, { y: 0.18, z: 1.42 });
    for (const x of [-0.38, 0.38]) k.cyl(0.05, 0.06, 0.2, 5, C.steel, { x, y: 0, z: 1.58 });

    // Баки с образцами у стены: по одному на уровень, труба ведёт внутрь модуля.
    const liquids = ['#8fe07a', '#ff9fd4', '#ffd76a'];
    for (let i = 0; i < level; i++) {
      const z = (i - (level - 1) / 2) * 0.48;
      k.box(0.46, 0.1, 0.4, C.steel, { x: 1.3, y: 0.3, z });
      k.cyl(0.19, 0.22, 0.5, 8, C.cream, { x: 1.3, y: 0.4, z });
      k.cyl(0.15, 0.15, 0.6, 9, liquids[i], { x: 1.3, y: 0.92, z, gloss: 0.55, glow: 0.45, night: 0.9 });
      k.cyl(0.15, 0.13, 0.13, 9, C.ice, { x: 1.3, y: 1.52, z, gloss: 0.7 });
      k.cyl(0.17, 0.17, 0.07, 8, C.steel, { x: 1.3, y: 1.65, z });
      pipe(k, [[1.24, 1.6, z], [1.02, 1.5, z * 0.55], [0.9, 1.35, z * 0.2]], 0.035);
    }

    // Ящик с банками образцов у противоположной стены.
    crate(k, -1.28, 0.3, 0.85, C.teal, -0.5, null);
    for (let i = 0; i < level; i++) {
      const x = -1.4 + i * 0.13;
      k.cyl(0.055, 0.055, 0.17, 6, C.ice, { x, y: 0.64, z: 0.85, gloss: 0.7 });
      k.cyl(0.06, 0.06, 0.04, 6, C.orange, { x, y: 0.81, z: 0.85 });
    }

    // Телескоп на треноге — со второго уровня; радарная тарелка сзади — с третьего.
    let telescope;
    let radar;
    if (level > 1) {
      const hub = [0.72, 2.3, -0.55];
      for (const foot of [[0.48, 2.02, -0.82], [0.94, 2.0, -0.78], [0.8, 2.04, -0.28]]) k.beam(hub, foot, 0.03, C.steel);
      k.ico(0.09, 1, C.steel, { x: hub[0], y: hub[1], z: hub[2] });
      const tk = new Kit(112);
      tk.at({ rz: -0.65 }, () => {
        tk.cyl(0.08, 0.1, 0.85, 8, C.white);
        tk.cyl(0.105, 0.105, 0.12, 8, C.orange, { y: 0.72 });
        tk.cyl(0.07, 0.07, 0.05, 8, '#7ff0e6', { y: 0.85, glow: 0.7, night: 1.2, gloss: 0.9 });
        tk.cyl(0.035, 0.045, 0.16, 6, C.steel, { y: -0.14 });
        tk.ico(0.07, 1, C.dark, { y: -0.28 });
      });
      telescope = new THREE.Group();
      telescope.position.set(hub[0], hub[1], hub[2]);
      telescope.add(tk.mesh());
      group.add(telescope);
    }
    if (level > 2) {
      k.bevel(0.5, 0.35, 0.5, 0.05, C.steel, { x: 1.08, y: 0.3, z: -1.12 });
      k.cyl(0.06, 0.08, 0.9, 6, C.white, { x: 1.08, y: 0.6, z: -1.12 });
    }
    group.add(k.mesh());

    if (level > 2) {
      radar = new THREE.Group();
      radar.position.set(1.08, 1.6, -1.12);
      const dish = dishMesh(113, 0.48);
      dish.rotation.x = 0.85;
      radar.add(dish);
      group.add(radar);
    }

    return {
      group,
      tick({ time = 0 } = {}) {
        if (telescope) telescope.rotation.y = Math.sin(time * 0.25) * 0.7;
        if (radar) radar.rotation.y = Math.sin(time * 0.5) * 1.1;
      },
    };
  },

  coop(level) {
    const group = new THREE.Group();
    const k = new Kit(121);
    foundation(k);

    // Курятник: яйцевидный герметичный домик на ножках, круглый люк и пандус в огороженный выгул.
    const hx = -0.5;
    const hz = -0.55;
    for (const dx of [-0.55, 0.55]) {
      for (const dz of [-0.55, 0.55]) {
        k.cyl(0.1, 0.11, 0.05, 7, C.steel, { x: hx + dx, y: 0.28, z: hz + dz });
        k.cyl(0.05, 0.05, 0.34, 6, C.steel, { x: hx + dx, y: 0.3, z: hz + dz });
      }
    }
    k.lathe([[0.78, 0], [0.95, 0.3], [0.95, 0.95], [0.78, 1.3], [0.4, 1.48], [0, 1.55]], 11, C.cream, { x: hx, y: 0.62, z: hz, vary: 0.03 });
    k.cyl(0.97, 0.97, 0.13, 11, C.yellow, { x: hx, y: 1.5, z: hz });
    k.cyl(0.97, 0.97, 0.08, 11, C.teal, { x: hx, y: 1.07, z: hz });
    k.torus(0.3, 0.055, 6, 14, C.orange, { x: hx, y: 1.18, z: hz + 0.97 });
    k.at({ x: hx, y: 1.18, z: hz + 0.93, rx: Math.PI / 2 }, () => k.cyl(0.29, 0.29, 0.08, 10, C.tealDark));
    porthole(k, hx, 1.18, hz + 0.92, 0.11);
    for (const a of [-1.15, 1.15]) porthole(k, hx + Math.sin(a) * 0.9, 1.38, hz + Math.cos(a) * 0.9, 0.15, a);
    k.cyl(0.09, 0.11, 0.25, 6, C.steel, { x: hx, y: 2.02, z: hz });
    k.cap(0.14, 7, 2, C.orange, { x: hx, y: 2.22, z: hz, sy: 0.7 });
    k.ico(0.05, 1, C.red, { x: hx, y: 2.36, z: hz, glow: 0.6, night: 1.2 });

    // Гнёзда с яйцами на боковой стене, каждое на своей подпорке.
    for (let i = 0; i < 3; i++) {
      const z = -1.02 + i * 0.47;
      k.beam([0.3, 0.62, z], [0.58, 0.98, z], 0.03, C.steel);
      k.bevel(0.44, 0.4, 0.44, 0.04, C.sand, { x: 0.45, y: 0.98, z, vary: 0.03 });
      k.box(0.54, 0.06, 0.54, C.rust, { x: 0.45, y: 1.38, z, rz: 0.1 });
      k.box(0.05, 0.22, 0.28, C.dark, { x: 0.66, y: 1.08, z });
      k.ico(0.07, 1, '#f7e3bc', { x: 0.68, y: 1.06, z, sy: 1.2 });
    }

    // Пандус с поперечными планками ведёт от люка в выгул.
    k.at({ x: hx, y: 0.64, z: 0.8, rx: 0.73 }, () => {
      k.box(0.52, 0.06, 1.08, C.sand, { vary: 0.03 });
      for (let i = 0; i < 4; i++) k.box(0.52, 0.035, 0.05, C.cream, { y: 0.06, z: -0.4 + i * 0.27 });
    });
    for (const dx of [-0.26, 0.26]) k.beam([hx + dx, 1.06, 0.44], [hx + dx, 0.42, 1.16], 0.025, C.orange);

    // Выгул: забор, кормушка с зеленью, солома и корзина яиц у входа.
    fenceRun(k, -1.38, 1.4, 1.38, 1.4);
    fenceRun(k, -1.38, 0.35, -1.38, 1.4);
    fenceRun(k, 1.38, -0.15, 1.38, 1.4);
    fenceRun(k, 0.55, 0.28, 1.38, -0.15);
    fenceRun(k, -1.38, 0.35, -1.05, 0.32);
    scatterStraw(k, 0.1, 1.0, 2.3, 0.8, 0.32, 10);
    k.at({ x: 0.72, y: 0.3, z: 1.08, ry: 0.06 }, () => {
      for (const x of [-0.42, 0.42]) k.box(0.08, 0.2, 0.24, C.dark, { x });
      k.bevel(1.05, 0.18, 0.32, 0.03, C.sand, { y: 0.2 });
      k.box(0.95, 0.07, 0.24, C.leaf, { y: 0.36 });
      for (let i = 0; i < 3; i++) k.ico(0.06, 0, C.orange, { x: -0.3 + i * 0.3, y: 0.45 });
    });
    // Поилка на треноге — со второго уровня.
    if (level > 1) {
      for (const [x1, z1] of [[1.0, 0.38], [1.32, 0.38], [1.16, 0.66]]) k.beam([x1, 0.3, z1], [1.16, 0.92, 0.5], 0.025, C.steel);
      k.cyl(0.17, 0.19, 0.38, 8, C.ice, { x: 1.16, y: 0.92, z: 0.5, gloss: 0.8 });
      k.cone(0.18, 0.12, 8, C.teal, { x: 1.16, y: 1.3, z: 0.5 });
      k.beam([1.16, 0.92, 0.5], [1.16, 0.6, 0.5], 0.025, C.steel);
      k.cyl(0.14, 0.11, 0.08, 8, C.steel, { x: 1.16, y: 0.34, z: 0.5 });
      k.cyl(0.12, 0.12, 0.03, 8, C.ice, { x: 1.16, y: 0.42, z: 0.5, gloss: 0.8 });
    }
    crate(k, -1.12, 0.3, 1.08, C.sand, 0.35, '#f7e3bc', level + 2);
    k.ico(0.24, 1, '#e9dcc8', { x: 1.14, y: 0.5, z: -0.55, sy: 0.85, vary: 0.04 });
    k.cone(0.09, 0.14, 6, C.sand, { x: 1.14, y: 0.68, z: -0.55 });
    // Лампочки у люка домика светят курам в выгул по вечерам.
    for (const x of [-0.85, -0.15]) k.ico(0.07, 1, C.lamp, { x, y: 1.45, z: 0.3, glow: 0.3, night: 2.4 });

    // Куры: их число растёт с уровнем, а та, что у пандуса, всё время клюёт корм.
    const henSpots = [[0.35, 0.72, 2.4], [0.8, 0.62, -0.7], [-0.95, 0.62, 0.9]];
    for (let i = 0; i < level; i++) {
      const [x, z, ry] = henSpots[i];
      k.at({ x, y: 0.3, z, ry }, () => {
        drawHenBody(k);
        k.at({ x: 0.2, y: 0.38 }, () => drawHenHead(k));
      });
    }
    // Весь загон накрыт прозрачным куполом на круглом подиуме.
    domeStruts(k);
    group.add(k.mesh());
    domeGlass(group);

    const henGroup = new THREE.Group();
    henGroup.position.set(-0.02, 0.3, 1.26);
    henGroup.rotation.y = -2.1;
    const henBodyKit = new Kit(122);
    drawHenBody(henBodyKit);
    henGroup.add(henBodyKit.mesh());
    const henHeadPivot = new THREE.Group();
    henHeadPivot.position.set(0.2, 0.38, 0);
    const henHeadKit = new Kit(123);
    drawHenHead(henHeadKit);
    henHeadPivot.add(henHeadKit.mesh());
    henGroup.add(henHeadPivot);
    group.add(henGroup);

    return {
      group,
      tick({ time = 0 } = {}) {
        const peck = Math.pow(Math.max(0, Math.sin(time * 2.2)), 3);
        henHeadPivot.rotation.z = -peck * 0.55;
        henGroup.rotation.y = -2.1 + Math.sin(time * 2.2) * 0.08;
      },
    };
  },

  cowPen(level) {
    const group = new THREE.Group();
    const k = new Kit(131);
    foundation(k);

    // Коровник: компактный белый модуль с красным сводом под куполом, ворота с крестами и вентилятор рядом.
    k.box(2.08, 0.18, 1.43, C.sand, { x: -0.15, y: 0.3, z: -0.55, vary: 0.02 });
    k.bevel(2.0, 1.15, 1.35, 0.07, C.cream, { x: -0.15, y: 0.42, z: -0.55, vary: 0.03 });
    k.at({ x: -1.1, y: 1.5, z: -0.55, rz: -Math.PI / 2 }, () => k.cyl(0.58, 0.58, 1.9, 11, C.rust, { vary: 0.03 }));
    for (const side of [-1, 1]) {
      k.at({ x: side < 0 ? -1.16 : 0.81, y: 1.5, z: -0.55, rz: -Math.PI / 2 }, () => k.cyl(0.42, 0.42, 0.05, 9, C.cream, { vary: 0.03 }));
    }
    for (const z of [0.14, -1.24]) k.box(2.04, 0.09, 0.09, C.steel, { x: -0.15, y: 1.52, z });
    porthole(k, 0.87, 1.5, -0.55, 0.17, Math.PI / 2);
    porthole(k, -1.17, 1.5, -0.55, 0.14, -Math.PI / 2);

    // Ворота: две створки, кресты, подвесная направляющая и лампа над входом.
    k.box(1.0, 0.98, 0.07, C.cream, { x: -0.35, y: 0.48, z: 0.13 });
    for (const x of [-0.59, -0.11]) {
      k.box(0.46, 0.92, 0.05, C.tealDark, { x, y: 0.48, z: 0.18 });
      for (const rz of [-0.46, 0.46]) {
        k.at({ x, y: 0.94, z: 0.23, rz }, () => k.box(0.07, 1.03, 0.03, C.cream, { y: -0.515 }));
      }
    }
    k.box(0.92, 0.08, 0.03, C.cream, { x: -0.35, y: 0.9, z: 0.24 });
    k.box(1.5, 0.07, 0.06, C.steel, { x: -0.35, y: 1.52, z: 0.24 });
    for (const x of [-0.62, -0.08]) k.box(0.06, 0.18, 0.05, C.steel, { x, y: 1.38, z: 0.24 });
    k.cyl(0.015, 0.015, 0.16, 4, C.steel, { x: -0.35, y: 1.4, z: 0.26 });
    k.ico(0.08, 1, C.lamp, { x: -0.35, y: 1.36, z: 0.26, glow: 0.3, night: 2.4 });
    // Маленькое окошко слева от ворот.
    k.box(0.36, 0.38, 0.04, C.cream, { x: -1.0, y: 1.02, z: 0.12 });
    k.box(0.28, 0.3, 0.06, '#ffcf8a', { x: -1.0, y: 1.06, z: 0.13, night: 1.8, gloss: 0.6 });

    // Вентилятор на передней стене: кольцо, тёмный круг и вращающиеся лопасти.
    k.torus(0.24, 0.05, 7, 14, C.steel, { x: 0.48, y: 1.28, z: 0.15 });
    k.at({ x: 0.48, y: 1.28, z: 0.09, rx: Math.PI / 2 }, () => k.cyl(0.23, 0.23, 0.08, 11, C.dark));
    const fan = fanGroup(134);
    fan.scale.setScalar(0.72);
    fan.position.set(0.48, 1.28, 0.2);
    group.add(fan);

    // Пристенный силос под куполом — с лесенкой и трубой на переднюю стену; выше с каждым уровнем.
    const siloTop = 1.15 + level * 0.15;
    const siloX = -1.35;
    const siloZ = -0.45;
    k.cyl(0.26, 0.28, siloTop - 0.05, 10, C.white, { x: siloX, y: 0.05, z: siloZ, vary: 0.03 });
    k.cyl(0.32, 0.34, 0.16, 10, C.sand, { x: siloX, y: 0.02, z: siloZ });
    k.cyl(0.275, 0.275, 0.1, 10, C.teal, { x: siloX, y: 0.65, z: siloZ });
    k.cyl(0.27, 0.27, 0.1, 10, C.teal, { x: siloX, y: siloTop - 0.3, z: siloZ });
    k.cone(0.3, 0.32, 10, C.steel, { x: siloX, y: siloTop, z: siloZ });
    for (const x of [siloX - 0.09, siloX + 0.09]) k.beam([x, 0.25, siloZ + 0.3], [x, siloTop - 0.1, siloZ + 0.3], 0.022, C.steel);
    for (let i = 0; i < 5; i++) k.box(0.2, 0.035, 0.035, C.steel, { x: siloX, y: 0.5 + i * ((siloTop - 0.75) / 4), z: siloZ + 0.3 });
    pipe(k, [[siloX + 0.1, siloTop - 0.18, siloZ + 0.22], [-1.05, 1.42, 0.1], [-0.95, 1.42, 0.14]], 0.045);

    // Фляги с молоком у ворот и рулоны сена на переднем дворе — по числу на уровень.
    const churnSpots = [[0.42, 0.48], [0.66, 0.52], [0.9, 0.48]];
    for (let i = 0; i < level; i++) {
      const [x, z] = churnSpots[i];
      k.cyl(0.12, 0.14, 0.4, 8, C.white, { x, y: 0.3, z, vary: 0.02 });
      k.cyl(0.13, 0.13, 0.06, 8, C.steel, { x, y: 0.7, z });
      k.ico(0.045, 1, C.dark, { x, y: 0.79, z });
    }
    const baleSpots = [[-1.15, 0.8, 0.4], [-0.95, 1.05, -0.3], [-1.22, 1.22, 1.0]];
    for (let i = 0; i < level; i++) {
      const [x, z, ry] = baleSpots[i];
      hayBale(k, x, z, ry);
    }

    // Загон с зелёной лужайкой и приоткрытой калиткой; коровы пасутся внутри.
    fenceRun(k, -0.1, 1.32, 1.32, 1.32);
    fenceRun(k, -0.1, 0.4, -0.1, 1.32);
    fenceRun(k, 1.32, 0.4, 1.32, 1.32);
    fenceRun(k, -0.1, 0.4, 0.3, 0.4);
    fenceRun(k, 1.05, 0.4, 1.32, 0.4);
    fenceRun(k, 0.3, 0.4, 0.75, 0.68);
    k.box(1.35, 0.06, 0.85, C.leaf, { x: 0.66, y: 0.3, z: 0.92, vary: 0.04 });
    grassTufts(k, 0.66, 0.92, 1.15, 0.65, 0.36, 7);
    k.box(0.7, 0.15, 0.26, C.sand, { x: 0.25, y: 0.36, z: 1.25 });
    k.box(0.62, 0.06, 0.18, C.yellow, { x: 0.25, y: 0.51, z: 1.25 });

    // Вторая корова пасётся у задней ограды; маленький телёнок гуляет перед загоном.
    if (level > 1) k.at({ x: 0.8, y: 0.36, z: 0.6, ry: 2.7 }, () => drawCow(k, '#9a6a44', '#f3e5cf'));
    if (level > 2) k.at({ x: -0.36, y: 0.3, z: 1.05, ry: -2.2, s: 0.55 }, () => drawCow(k, '#f3e2c2', '#b07a45'));
    // Весь коровник с загоном накрыт прозрачным куполом на круглом подиуме.
    domeStruts(k);
    group.add(k.mesh());
    domeGlass(group);

    // Главная корова всегда на месте: её голова то опускается к траве, то поднимается.
    const grazer = new THREE.Group();
    grazer.position.set(0.52, 0.36, 1.02);
    grazer.rotation.y = -0.35;
    const grazerBodyKit = new Kit(132);
    drawCowBody(grazerBodyKit, '#fbf3df', '#a8763e');
    grazer.add(grazerBodyKit.mesh());
    const headPivot = new THREE.Group();
    headPivot.position.set(0.46, 0.78, 0);
    const grazerHeadKit = new Kit(133);
    drawCowHead(grazerHeadKit, '#fbf3df', '#a8763e');
    headPivot.add(grazerHeadKit.mesh());
    grazer.add(headPivot);
    group.add(grazer);

    return {
      group,
      tick({ dt = 0, time = 0, powered = true } = {}) {
        if (fan) fan.rotation.z -= powered ? dt * 9 : 0;
        const graze = Math.pow(Math.max(0, Math.sin(time * 0.55)), 2);
        headPivot.rotation.z = -graze * 0.5;
        grazer.rotation.y = -0.35 + Math.sin(time * 0.22) * 0.12;
      },
    };
  },

  sheepPen(level) {
    const group = new THREE.Group();
    const k = new Kit(141);
    foundation(k);

    // Овчарня: компактный навес с двускатной крышей на белых стойках под общим куполом, задняя стенка-экран и загон спереди.
    k.box(2.2, 0.06, 1.5, C.sand, { y: 0.3, z: -0.35, vary: 0.03 });
    for (const x of [-1.0, 1.0]) {
      for (const z of [-1.05, -0.35, 0.35]) {
        k.cyl(0.055, 0.065, 1.25, 6, C.white, { x, z, y: 0.3, vary: 0.02 });
        k.ico(0.08, 1, C.orange, { x, y: 1.57, z });
        k.ico(0.07, 0, C.steel, { x, y: 0.36, z });
      }
    }
    for (const z of [0.35, -1.05]) k.box(2.14, 0.09, 0.09, C.cream, { y: 1.5, z });
    for (const x of [-1.0, 1.0]) k.box(0.09, 0.09, 1.54, C.cream, { x, y: 1.5, z: -0.35 });
    k.at({ x: 0, y: 1.93, z: 0.11, rx: 0.5 }, () => {
      k.box(2.2, 0.08, 1.05, C.cream, { vary: 0.02 });
      k.box(2.2, 0.1, 0.09, C.teal, { y: -0.01, z: 0.5 });
    });
    k.at({ x: 0, y: 1.93, z: -0.81, rx: -0.5 }, () => {
      k.box(2.2, 0.08, 1.05, C.cream, { vary: 0.02 });
      k.box(2.2, 0.1, 0.09, C.teal, { y: -0.01, z: -0.5 });
    });
    k.box(2.24, 0.1, 0.14, C.orange, { y: 2.15, z: -0.35 });
    for (const side of [-1, 1]) {
      k.at({ x: side * 1.04, y: 1.5, z: -0.35 }, () =>
        k.hull([[-0.035, 0, 0.72], [0.035, 0, 0.72], [-0.035, 0.55, 0], [0.035, 0.55, 0], [-0.035, 0, -0.72], [0.035, 0, -0.72]], C.cream, { vary: 0.02 }));
    }

    // Экран задней стенки и свет под крышей; на третьем уровне ламп три.
    k.box(2.0, 0.85, 0.05, '#8fd4c9', { y: 0.5, z: -1.02, gloss: 0.55, night: 0.3 });
    k.box(2.04, 0.07, 0.07, C.cream, { y: 0.95, z: -1.02 });
    k.box(2.04, 0.07, 0.07, C.cream, { y: 1.3, z: -1.02 });
    k.cyl(0.02, 0.02, 0.4, 4, C.steel, { x: 0, y: 1.7, z: -0.35 });
    k.ico(0.1, 1, C.lamp, { x: 0, y: 1.62, z: -0.35, glow: 0.3, night: 2.6 });
    if (level > 2) {
      for (const x of [-0.8, 0.8]) {
        k.cyl(0.015, 0.015, 0.25, 4, C.steel, { x, y: 1.82, z: -0.35 });
        k.ico(0.075, 1, C.lamp, { x, y: 1.78, z: -0.35, glow: 0.25, night: 2.2 });
      }
    }

    // Загон с калиткой, лужайка, кормушка и поилка.
    fenceRun(k, -1.4, 1.42, 1.4, 1.42);
    fenceRun(k, -1.4, -0.1, -1.4, 1.42);
    fenceRun(k, 1.4, -0.1, 1.4, 1.42);
    fenceRun(k, -1.4, -0.1, -0.3, -0.1);
    fenceRun(k, 0.3, -0.1, 1.4, -0.1);
    fenceRun(k, -0.3, -0.1, -0.08, 0.16);
    scatterStraw(k, 0, 1.0, 2.4, 0.7, 0.32, 8);
    scatterStraw(k, 0, -0.35, 1.9, 1.2, 0.37, 8);
    k.box(1.2, 0.06, 0.9, C.leaf, { x: 0.72, y: 0.3, z: 0.95, vary: 0.04 });
    grassTufts(k, 0.72, 0.95, 1.0, 0.7, 0.36, 7);
    k.at({ x: -1.05, y: 0.3, z: 0.92, ry: Math.PI / 2 }, () => {
      for (const x of [-0.4, 0.4]) k.box(0.08, 0.2, 0.24, C.dark, { x });
      k.bevel(1.0, 0.18, 0.3, 0.03, C.sand, { y: 0.2 });
      k.box(0.9, 0.07, 0.22, C.leaf, { y: 0.36 });
    });
    k.cyl(0.23, 0.18, 0.14, 8, C.steel, { x: -1.18, y: 0.3, z: 1.28 });
    k.cyl(0.2, 0.2, 0.04, 8, C.ice, { x: -1.18, y: 0.42, z: 1.28, gloss: 0.8 });
    if (level > 1) hayBale(k, 1.18, -0.15, 0.9);
    lampPost(k, 1.18, 1.22);

    // Мешки с шерстью под навесом — по одному на уровень.
    const sackSpots = [[-0.85, -0.78, 0.36], [-0.52, -0.85, 0.36], [-0.85, -0.78, 0.74]];
    for (let i = 0; i < level; i++) {
      const [x, z, y] = sackSpots[i];
      k.ico(0.26, 1, '#f1e7d2', { x, y: y + 0.18, z, sy: 0.82, vary: 0.04 });
      k.cone(0.08, 0.16, 6, C.sand, { x, y: y + 0.38, z });
    }

    // Овцы: одна пасётся у кормушки и качает головой, остальные стоят по загону.
    const sheepSpots = [
      [-0.55, -0.5, 0.36, 0.4],
      [0.55, -0.55, 0.36, -3.0],
      [0.85, 0.82, 0.36, 2.3],
      [0.45, 0.05, 0.3, 2.7],
    ];
    for (let i = 0; i < level + 1; i++) {
      const [x, z, y, ry] = sheepSpots[i];
      k.at({ x, y, z, ry }, () => drawSheep(k));
    }
    // Весь загон с навесом накрыт прозрачным куполом на круглом подиуме.
    domeStruts(k);
    group.add(k.mesh());
    domeGlass(group);

    const grazer = new THREE.Group();
    grazer.position.set(-0.42, 0.3, 0.92);
    grazer.rotation.y = Math.PI;
    const grazerBodyKit = new Kit(142);
    drawSheepBody(grazerBodyKit);
    grazer.add(grazerBodyKit.mesh());
    const sheepHeadPivot = new THREE.Group();
    sheepHeadPivot.position.set(0.4, 0.62, 0);
    const grazerHeadKit = new Kit(143);
    drawSheepHead(grazerHeadKit);
    sheepHeadPivot.add(grazerHeadKit.mesh());
    grazer.add(sheepHeadPivot);
    group.add(grazer);

    return {
      group,
      tick({ time = 0 } = {}) {
        const graze = Math.pow(Math.max(0, Math.sin(time * 0.8)), 3);
        sheepHeadPivot.rotation.z = -graze * 0.45;
      },
    };
  },
};

/**
 * Модели новых построек. Пока это простые формы в фирменных цветах: их можно заменить
 * на детальные модели, не меняя ни конфиги, ни логику.
 */
function plainBuilding(build) {
  return (level) => {
    const group = new THREE.Group();
    const k = new Kit(20 + level);
    foundation(k);
    build(k, level);
    group.add(k.mesh());
    return { group };
  };
}

Object.assign(BUILDING_MODELS, {
  condenser: plainBuilding((k, level) => {
    k.cyl(0.42, 0.5, 0.9 + level * 0.2, 8, C.white, { y: 0.7 });
    k.cone(0.46, 0.3, 8, C.teal, { y: 1.3 + level * 0.2 });
    k.cyl(0.05, 0.05, 0.9, 5, C.steel, { x: 0.5, y: 0.7, z: 0.2 });
  }),
  compost: plainBuilding((k, level) => {
    k.box(1.3, 0.5 + level * 0.12, 1.1, '#7a5a3a', { y: 0.45 });
    k.box(1.4, 0.12, 1.2, '#5fa84a', { y: 0.9 + level * 0.12 });
    k.cyl(0.14, 0.14, 0.4, 6, C.steel, { x: 0.5, y: 1.1, z: -0.3 });
  }),
  beehive: plainBuilding((k, level) => {
    for (let i = 0; i < level + 1; i++) k.cyl(0.36, 0.4, 0.3, 8, '#f2b632', { y: 0.45 + i * 0.32, top: '#ffd76a' });
    k.cone(0.4, 0.22, 8, C.orange, { y: 0.45 + (level + 1) * 0.32 });
  }),
  greenhouse: plainBuilding((k, level) => {
    k.box(1.2, 0.9 + level * 0.3, 1.2, '#bfe9e0', { y: 0.7 + level * 0.15 });
    k.cap(0.85, 6, 2, C.teal, { y: 1.2 + level * 0.3 });
    for (let i = 0; i < level; i++) k.box(1.22, 0.04, 1.22, '#5fb14a', { y: 0.5 + i * 0.4 });
  }),
});
