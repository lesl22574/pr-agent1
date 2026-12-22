import * as THREE from 'three';
import { drum, hull, merge, paint } from '../scene/geometry.js';
import { ease } from '../scene/ticker.js';

/**
 * Видимые состояния робота: пока щит, отражение или нагрев действуют в бою,
 * их видно и в трёхмерной сцене. Достаточно передать снимок состояния в sync().
 */

const ACCENTS = {
  shield: '#59d8ff',
  boost: '#ffc93c',
  burn: '#ff7a3c',
  weak: '#c48bff',
};

// ─── Купол силового щита ────────────────────────────────────────────────────

/** Сфера из отдельных граней: каждая прилетает на место и умеет рассыпаться. */
function domeGeometry() {
  const geometry = new THREE.IcosahedronGeometry(1, 2);
  const { position } = geometry.attributes;
  const centers = [];
  const corners = [];
  const seeds = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    c.fromBufferAttribute(position, i + 2);
    const center = a.add(b).add(c).divideScalar(3);
    const seed = Math.random();
    for (let k = 0; k < 3; k++) {
      centers.push(center.x, center.y, center.z);
      corners.push(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0);
      seeds.push(seed);
    }
  }
  geometry.setAttribute('aCenter', new THREE.Float32BufferAttribute(centers, 3));
  geometry.setAttribute('aCorner', new THREE.Float32BufferAttribute(corners, 3));
  geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  return geometry;
}

const domeMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color(ACCENTS.shield) },
      uReveal: { value: 0 },
      uShatter: { value: 0 },
      uTime: { value: 0 },
      uHit: { value: new THREE.Vector3(0, 0, 1) },
      uHitAge: { value: 9 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCenter;
      attribute vec3 aCorner;
      attribute float aSeed;
      uniform float uReveal;
      uniform float uShatter;
      uniform float uTime;
      uniform vec3 uHit;
      uniform float uHitAge;
      varying vec3 vCorner;
      varying float vRim;
      varying float vRipple;
      varying float vTwinkle;
      varying float vHeight;

      void main() {
        vec3 outward = normalize(aCenter);
        // Грани собираются снизу вверх, каждая со своей задержкой.
        float order = (outward.y * 0.5 + 0.5) * 0.65 + aSeed * 0.35;
        float grown = clamp((uReveal * 1.7 - order) / 0.7, 0.0, 1.0);
        grown = 1.0 - pow(1.0 - grown, 3.0);
        float whole = 1.0 - uShatter;
        vec3 p = aCenter + (position - aCenter) * grown * whole * 0.955;
        p += outward * ((1.0 - grown) * 0.55 + uShatter * (0.35 + aSeed * 0.9));
        p.y -= uShatter * uShatter * aSeed * 0.8;

        float d = distance(outward, uHit);
        vRipple = exp(-pow((d - uHitAge * 3.2) * 3.4, 2.0)) * exp(-uHitAge * 2.6);
        p += outward * vRipple * 0.05;

        vec4 world = modelMatrix * vec4(p, 1.0);
        vHeight = world.y;
        vec4 view = viewMatrix * world;
        vec3 normal = normalize(mat3(viewMatrix) * mat3(modelMatrix) * outward);
        vRim = pow(1.0 - abs(dot(normal, normalize(-view.xyz))), 2.0);
        vTwinkle = 0.5 + 0.5 * sin(uTime * 1.7 + aSeed * 40.0);
        vCorner = aCorner;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uShatter;
      varying vec3 vCorner;
      varying float vRim;
      varying float vRipple;
      varying float vTwinkle;
      varying float vHeight;

      void main() {
        if (vHeight < 0.1) discard;
        float edge = min(min(vCorner.x, vCorner.y), vCorner.z);
        float line = 1.0 - smoothstep(0.015, 0.05, edge);
        float floorGlow = smoothstep(0.35, 0.1, vHeight);
        vec3 color = uColor * (0.8 + line * 0.7 + vRipple * 2.2 + floorGlow * 0.8);
        color = mix(color, vec3(1.6), clamp(vRipple * 0.8 + line * vRim * 0.25, 0.0, 1.0));
        float alpha = 0.05 + vTwinkle * 0.09 + vRim * 0.5 + line * (0.14 + vRim * 0.5)
          + vRipple * 0.7 + floorGlow * 0.25;
        gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.95) * (1.0 - uShatter));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

// ─── Пластины и зеркало ─────────────────────────────────────────────────────

const finish = { gradient: 0.15, jitter: 0.03 };
const hexagon = (radius, depth, z, color) =>
  paint(drum(radius, radius * 1.03, depth, 6, { chamfer: 0.03 }).rotateX(Math.PI / 2).translate(0, 0, z), color, finish);

function plateGeometry() {
  const parts = [hexagon(0.4, 0.09, 0, '#0c6b78'), hexagon(0.355, 0.08, 0.03, '#fff0d6'), hexagon(0.15, 0.06, 0.065, '#18a99f')];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    parts.push(paint(drum(0.03, 0.03, 0.05, 6, { chamfer: 0.01 }).rotateX(Math.PI / 2).translate(Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.07), '#ff9436', finish));
  }
  return merge(parts);
}

function mirrorGeometry() {
  const frame = [];
  const glass = [];
  const at = (i, r, z) => {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r * 1.12, z];
  };
  for (let i = 0; i < 6; i++) {
    frame.push(paint(hull([at(i, 0.86, 0.05), at(i, 0.98, 0), at(i + 1, 0.86, 0.05), at(i + 1, 0.98, 0), at(i, 0.86, -0.07), at(i, 0.98, -0.04), at(i + 1, 0.86, -0.07), at(i + 1, 0.98, -0.04)]), '#fff0d6', finish));
    // Две грани на сектор: зеркало играет бликами.
    const middle = [(at(i, 0.86, 0)[0] + at(i + 1, 0.86, 0)[0]) / 2, (at(i, 0.86, 0)[1] + at(i + 1, 0.86, 0)[1]) / 2, 0.0];
    const facet = (a, b, tone) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.1, ...a, ...b], 3));
      geometry.computeVertexNormals();
      glass.push(paint(geometry, tone, { gradient: 0, jitter: 0 }));
    };
    facet(at(i, 0.86, 0), middle, i % 2 ? '#8ff0e4' : '#c9fff4');
    facet(middle, at(i + 1, 0.86, 0), i % 2 ? '#b8f7ec' : '#7fe3da');
  }
  return { frame: merge(frame), glass: merge(glass) };
}

/** Маленький зигзаг: кружит над головой, пока действуют помехи. */
function zigzagGeometry() {
  const outline = [[-0.02, 0.16], [0.08, 0.16], [0.02, 0.03], [0.09, 0.03], [-0.05, -0.17], [-0.01, -0.03], [-0.08, -0.03]];
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015);
}

// ─── Собираем вместе ────────────────────────────────────────────────────────

const PLATE_SLOTS = [
  [-0.36, 0.78], [0.36, 0.78], [-0.72, 1.41], [0, 1.41], [0.72, 1.41], [-0.36, 2.04], [0.36, 2.04],
];

export class Auras {
  constructor(robot, toolkit, forward) {
    this.robot = robot;
    this.fx = toolkit;
    this.state = { shield: 0, status: {} };
    this.armored = false;
    this.clock = 0;

    // Локальная ось +Z смотрит на соперника.
    this.group = new THREE.Group();
    this.group.position.copy(robot.root.position);
    this.group.rotation.y = Math.atan2(forward.x, forward.z);
    toolkit.stage.scene.add(this.group);

    this.radius = robot.height * 0.56;
    this.center = robot.height * 0.46;

    this.dome = new THREE.Mesh(domeGeometry(), domeMaterial());
    this.dome.position.y = this.center;
    this.dome.scale.setScalar(this.radius);
    this.dome.visible = false;
    this.dome.renderOrder = 5;

    const plateMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45, metalness: 0.25, emissive: '#7fe9ff', emissiveIntensity: 0 });
    const plate = plateGeometry();
    this.plates = PLATE_SLOTS.map(([x, y], i) => {
      const mesh = new THREE.Mesh(plate, plateMaterial);
      const angle = x / 1.55;
      mesh.userData.home = new THREE.Vector3(Math.sin(angle) * (this.radius + 0.1), y * (robot.height / 3.1), Math.cos(angle) * (this.radius + 0.1));
      mesh.userData.angle = angle;
      mesh.userData.phase = i * 1.3;
      mesh.userData.shown = 0;
      mesh.castShadow = true;
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    });
    this.plateMaterial = plateMaterial;

    const { frame, glass } = mirrorGeometry();
    this.mirror = new THREE.Group().add(
      new THREE.Mesh(frame, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.5 })),
      new THREE.Mesh(glass, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.06, metalness: 0.85, side: THREE.DoubleSide, emissive: '#4fd6cc', emissiveIntensity: 0.28, envMapIntensity: 1.8 })),
    );
    // Зеркало чуть развёрнуто к зрителю, иначе его видно только с ребра.
    this.mirrorTurn = -Math.sign(forward.x) * 0.72;
    this.mirror.position.set(this.mirrorTurn * 0.35, this.center + 0.1, this.radius + 0.3);
    this.mirror.visible = false;
    this.mirrorShown = 0;

    this.orbit = new THREE.Group();
    const ringParts = [];
    for (let i = 0; i < 9; i++) {
      const a0 = (i / 9) * Math.PI * 2;
      const a1 = a0 + 0.46;
      const at = (r, a, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
      ringParts.push(hull([at(0.98, a0, 0.03), at(1.06, a0, 0), at(0.98, a1, 0.03), at(1.06, a1, 0), at(0.98, a0, -0.03), at(0.98, a1, -0.03)]));
    }
    this.boostRing = new THREE.Mesh(merge(ringParts), new THREE.MeshBasicMaterial({ color: new THREE.Color(ACCENTS.boost).multiplyScalar(1.8) }));
    this.boostRing.position.y = this.center * 0.95;
    this.boostRing.visible = false;

    const zigzag = zigzagGeometry();
    const zigzagMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(ACCENTS.weak).multiplyScalar(1.7), side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const mesh = new THREE.Mesh(zigzag, zigzagMaterial);
      const a = (i / 3) * Math.PI * 2;
      mesh.position.set(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5);
      mesh.rotation.y = a;
      this.orbit.add(mesh);
    }
    this.orbit.visible = false;
    toolkit.stage.scene.add(this.orbit);

    this.group.add(this.dome, this.mirror, this.boostRing);
  }

  /** Приводит вид в соответствие с состоянием бойца. */
  sync({ shield, status }) {
    const before = this.state;
    this.state = { shield, status };

    if (shield > 0 && !(before.shield > 0)) this.#raiseDome();
    if (shield <= 0 && before.shield > 0) this.#dropDome();
    if (shield <= 0) this.armored = false;
  }

  /** Показать броневые плиты: их вызывает карта «Броневые плиты». */
  armor() {
    this.armored = true;
  }

  /** Рябь по куполу от попадания. */
  ripple(worldPoint) {
    const point = this.dome.worldToLocal(worldPoint.clone()).normalize();
    this.dome.material.uniforms.uHit.value.copy(point);
    this.dome.material.uniforms.uHitAge.value = 0;
  }

  /** Точка на поверхности защиты со стороны соперника. */
  surface(target = new THREE.Vector3()) {
    const reach = this.state.status.reflect > 0 ? this.radius + 0.35 : this.radius;
    return this.group.localToWorld(target.set(0, this.center + 0.12, reach));
  }

  update(dt, time) {
    this.clock += dt;
    const { status } = this.state;
    const { uniforms } = this.dome.material;
    uniforms.uTime.value = time;
    uniforms.uHitAge.value += dt;

    this.#updatePlates(dt, time);

    const mirrorGoal = status.reflect > 0 ? 1 : 0;
    this.mirrorShown += (mirrorGoal - this.mirrorShown) * Math.min(1, dt * 9);
    this.mirror.visible = this.mirrorShown > 0.02;
    this.mirror.scale.setScalar(Math.max(0.001, this.mirrorShown));
    this.mirror.rotation.set(Math.sin(time * 1.1) * 0.06 - 0.05, this.mirrorTurn + Math.sin(time * 0.8) * 0.12, (1 - this.mirrorShown) * 3);
    this.mirror.position.y = this.center + 0.1 + Math.sin(time * 1.6) * 0.05;

    this.boostRing.visible = status.boost > 0;
    this.boostRing.rotation.y = time * 2.2;
    this.boostRing.scale.setScalar(1.05 + Math.sin(time * 5) * 0.03);

    this.orbit.visible = status.weak > 0;
    this.robot.point('head', this.orbit.position);
    this.orbit.position.y += 0.42 * this.robot.spec.scale;
    this.orbit.rotation.y = time * 3;

    this.#emitParticles(status);
  }

  dispose() {
    this.fx.remove(this.group);
    this.fx.remove(this.orbit);
  }

  #raiseDome() {
    const { uniforms } = this.dome.material;
    this.dome.visible = true;
    uniforms.uShatter.value = 0;
    const token = (this.domeToken = {});
    this.fx.tween(0.55, (t) => {
      if (this.domeToken === token) uniforms.uReveal.value = t;
    }, ease.out);
  }

  #dropDome() {
    const { uniforms } = this.dome.material;
    const token = (this.domeToken = {});
    this.fx
      .tween(0.55, (t) => {
        if (this.domeToken === token) uniforms.uShatter.value = t;
      }, ease.out)
      .then(() => {
        if (this.domeToken !== token) return;
        this.dome.visible = false;
        uniforms.uReveal.value = 0;
      });
  }

  /** Плиты слетаются по одной, а когда щит закончился — падают на пол. */
  #updatePlates(dt, time) {
    this.plateMaterial.emissiveIntensity *= Math.exp(-dt * 5);
    this.plates.forEach((plate, i) => {
      const { home, angle, phase } = plate.userData;
      const goal = this.armored ? 1 : 0;
      const speed = this.armored ? 7 - i * 0.55 : 5;
      plate.userData.shown += (goal - plate.userData.shown) * Math.min(1, dt * speed);
      const k = plate.userData.shown;
      plate.visible = k > 0.02;
      if (!plate.visible) return;

      const loose = 1 - k;
      plate.position.copy(home);
      plate.position.y += this.armored ? loose * 2.2 : -loose * home.y;
      plate.position.x += loose * Math.sin(phase * 3) * 2;
      plate.position.z += loose * 1.2 + Math.sin(time * 1.7 + phase) * 0.025;
      plate.rotation.set(loose * 4 * Math.cos(phase), angle + loose * 5, Math.PI / 6 + loose * 3);
      plate.scale.setScalar(Math.min(1, k * 1.6) * (this.robot.height / 3.1));
    });
  }

  #emitParticles(status) {
    if (this.clock < 0.06) return;
    this.clock = 0;
    const { robot, fx } = this;

    if (status.evade > 0) {
      const a = Math.random() * Math.PI * 2;
      const at = robot.root.position.clone().add(new THREE.Vector3(Math.sin(a) * 1.15, 0.2 + Math.random() * 1.3, Math.cos(a) * 1.15));
      fx.burst('puff', { at, count: 1, colors: ['#d9cfe8', '#b7a9cf', '#efe6f5'], speed: [0.2, 0.6], direction: new THREE.Vector3(0, 1, 0), spread: 0.5, size: [0.3, 0.52], life: [0.9, 1.5], gravity: -0.3 });
    }
    if (status.burn > 0) {
      const at = robot.point('chest').add(new THREE.Vector3().randomDirection().multiplyScalar(0.55));
      fx.burst('ember', { at, count: 1, colors: ['#ffc93c', '#ff7a3c'], glow: 1.8, direction: new THREE.Vector3(0, 1, 0), spread: 0.3, speed: [0.9, 1.7], size: [0.05, 0.13], life: [0.4, 0.8] });
      if (Math.random() < 0.3) fx.burst('puff', { at, count: 1, color: '#5a4a6e', direction: new THREE.Vector3(0, 1, 0), spread: 0.2, speed: [0.6, 1], size: [0.1, 0.2], life: [0.7, 1.1] });
    }
    if (status.boost > 0) {
      const a = Math.random() * Math.PI * 2;
      const at = robot.root.position.clone().add(new THREE.Vector3(Math.sin(a) * 0.95, 0.15, Math.cos(a) * 0.95));
      fx.burst('ember', { at, count: 1, color: ACCENTS.boost, glow: 2, direction: new THREE.Vector3(0, 1, 0), spread: 0.05, speed: [2, 3.4], size: [0.03, 0.06], life: [0.5, 0.9], drag: 0.6 });
    }
    if (status.weak > 0 && Math.random() < 0.25) {
      robot.kick({ headYaw: (Math.random() - 0.5) * 120, torsoRoll: (Math.random() - 0.5) * 50 });
      fx.burst('spark', { at: robot.point('head'), count: 3, color: ACCENTS.weak, glow: 2, speed: [1.5, 3.5], size: [0.02, 0.04], life: [0.15, 0.3], gravity: 5 });
    }
  }
}
