import * as THREE from 'three';
import { COLORS } from '../config.js';

// Небо: большой градиентный купол + звёзды + солнце/луна (Фобос).
export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.topColor = new THREE.Color(COLORS.skyDay);
    this.bottomColor = new THREE.Color(0xffe3b3);
    this.nightTop = new THREE.Color(COLORS.skyNight);
    this.nightBottom = new THREE.Color(0x4a2a3a);

    const geo = new THREE.SphereGeometry(400, 24, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: this.topColor.clone() },
        bottom: { value: this.bottomColor.clone() },
      },
      vertexShader: `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 top; uniform vec3 bottom;
        varying vec3 vPos;
        void main() {
          float h = normalize(vPos).y * 0.5 + 0.5;
          gl_FragColor = vec4(mix(bottom, top, smoothstep(0.42, 0.85, h)), 1.0);
        }`,
    });
    this.dome = new THREE.Mesh(geo, mat);
    this.dome.name = 'skyDome';
    scene.add(this.dome);

    // Звёзды
    const starCount = 900;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    const rand = mulberry(42);
    for (let i = 0; i < starCount; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(1 - rand() * 0.95);
      const r = 380;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 5;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false,
    }));
    scene.add(this.stars);

    // Солнце
    this.sun = new THREE.Mesh(
      new THREE.SphereGeometry(9, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff2c4, fog: false })
    );
    scene.add(this.sun);

    // Фобос — маленькая «луна» Марса
    this.moon = new THREE.Mesh(
      new THREE.IcosahedronGeometry(4, 1),
      new THREE.MeshStandardMaterial({ color: 0xb8a89a, roughness: 1, flatShading: true })
    );
    scene.add(this.moon);

    scene.fog = new THREE.Fog(COLORS.fog, 60, 220);
  }

  // t: 0..1 — время суток (0 = рассвет). sunDir — направление на солнце.
  update(t, sunDir) {
    const day = THREE.MathUtils.clamp(Math.sin(t * Math.PI * 2) * 1.6 + 0.35, 0, 1);
    const top = this.nightTop.clone().lerp(this.topColor, day);
    const bottom = this.nightBottom.clone().lerp(this.bottomColor, day);
    this.dome.material.uniforms.top.value.copy(top);
    this.dome.material.uniforms.bottom.value.copy(bottom);
    this.stars.material.opacity = (1 - day) * 0.95;
    this.scene.fog.color.copy(bottom).lerp(top, 0.35);

    this.sun.position.copy(sunDir).multiplyScalar(360);
    this.sun.material.color.setHSL(0.11, 0.7, 0.55 + day * 0.3);
    this.moon.position.set(-sunDir.x * 300, 140 + sunDir.y * 60, -sunDir.z * 300);
    this.moon.rotation.y += 0.0006;
    return day;
  }
}

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
