import * as THREE from 'three';
import { glowMat, group, ico, part, torus } from '../geometry.js';

/** Купол щита: гранёная сфера с френелевым свечением и светящимися рёбрами. */
export function createShieldDome(color) {
  const root = new THREE.Group();
  root.position.y = 1.75;
  root.visible = false;

  const geometry = new THREE.IcosahedronGeometry(2.05, 1);
  const uniforms = {
    color: { value: new THREE.Color(color) },
    opacity: { value: 0 },
    hit: { value: 0 },
    time: { value: 0 },
  };
  const faces = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec3 vView;
        varying vec3 vPos;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = -mv.xyz;
          vPos = position;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        uniform float opacity, hit, time;
        varying vec3 vView;
        varying vec3 vPos;
        void main() {
          vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));
          float rim = pow(1.0 - abs(dot(n, normalize(vView))), 2.0);
          float sweep = smoothstep(0.95, 1.0, sin(vPos.y * 3.0 - time * 2.4));
          float a = (0.012 + rim * 0.2 + sweep * 0.06 + hit * 0.35) * opacity;
          gl_FragColor = vec4(color * (0.8 + hit * 1.6 + sweep * 0.5), a);
          #include <colorspace_fragment>
        }`,
    }),
  );
  faces.renderOrder = 2;
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geometry, 1),
    new THREE.LineBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0, depthWrite: false }),
  );
  root.add(faces, edges);

  return {
    root,
    uniforms,
    edges,
    update(t) {
      uniforms.time.value = t;
      uniforms.hit.value *= 0.9;
      edges.material.opacity = uniforms.opacity.value * (0.22 + uniforms.hit.value * 0.7);
      faces.rotation.y = edges.rotation.y = t * 0.18;
    },
  };
}

/** Три зеркальные пластины перед роботом. */
export function createReflectors(color) {
  const root = new THREE.Group();
  root.visible = false;
  const mirror = new THREE.MeshStandardMaterial({
    color: 0xdffaff,
    metalness: 0.9,
    roughness: 0.12,
    emissive: color,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.75,
    flatShading: true,
  });
  const frame = glowMat(color, 1.8);
  const panels = [
    [-1.05, 2.35, 1.0],
    [1.05, 2.35, 1.0],
    [0, 1.05, 1.45],
  ].map(([x, y, z]) => {
    const panel = group(root, { p: [x, y, z] });
    part(panel, new THREE.CylinderGeometry(0.46, 0.46, 0.05, 6), mirror, { r: [Math.PI / 2, 0, 0], shadow: false });
    part(panel, torus(0.48, 0.025, 4, 6), frame, { r: [0, 0, Math.PI / 6], shadow: false });
    return panel;
  });
  return {
    root,
    update(t) {
      panels.forEach((panel, i) => {
        panel.rotation.y = Math.sin(t * 1.6 + i * 2) * 0.35;
        panel.position.z = (i === 2 ? 1.45 : 1.0) + Math.sin(t * 2.4 + i) * 0.06;
      });
    },
  };
}

/** Кольцо под ногами, пока готово уклонение. */
export function createDodgeRing(color) {
  const root = new THREE.Group();
  root.visible = false;
  const material = glowMat(color, 2, { transparent: true, opacity: 0.8 });
  const rings = [0, 1].map((i) => part(root, torus(1.0 - i * 0.18, 0.03, 4, 5), material, { p: [0, 0.12, 0], r: [Math.PI / 2, 0, 0], shadow: false }));
  return {
    root,
    update(t) {
      rings.forEach((ring, i) => {
        const k = (t * 0.9 + i * 0.5) % 1;
        ring.position.y = 0.1 + k * 1.1;
        ring.rotation.z = t * (i ? -2 : 2);
        ring.scale.setScalar(1 - k * 0.3);
      });
    },
  };
}

/** Электрические «помехи» после ЭМИ. */
export function createStatic(color = 0x9fd8ff) {
  const root = new THREE.Group();
  root.visible = false;
  const sparks = Array.from({ length: 5 }, () => part(root, ico(0.07), glowMat(color, 2.5), { shadow: false }));
  let next = 0;
  return {
    root,
    update(t) {
      if (t < next) return;
      next = t + 0.09;
      for (const spark of sparks) {
        const a = Math.random() * Math.PI * 2;
        spark.position.set(Math.cos(a) * 0.9, 0.6 + Math.random() * 2.4, Math.sin(a) * 0.7);
        spark.scale.set(Math.random() * 0.8 + 0.4, Math.random() * 2.4 + 0.5, 0.4);
        spark.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        spark.visible = Math.random() > 0.35;
      }
    },
  };
}
