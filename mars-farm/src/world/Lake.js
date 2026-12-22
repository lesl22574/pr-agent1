import * as THREE from 'three';
import { MAP } from '../config/map.js';
import { lerp, smoothstep } from '../core/math.js';
import { createRng } from '../core/rng.js';
import { uniforms } from '../models/materials.js';

/** Кратер со льдом, который на этапе «Талая вода» превращается в озеро. */
export class Lake {
  /** @param sun ссылки на направление, цвет и силу солнца — для бликов */
  constructor(sun) {
    this.sun = sun;
    this.melt = { value: 0 };
    this.mesh = new THREE.Mesh(this.#geometry(), this.#material());
    this.mesh.position.set(MAP.lake.x, -0.62, MAP.lake.z);
    this.mesh.receiveShadow = true;
  }

  #geometry() {
    const rng = createRng(33);
    const radius = MAP.lake.radius * 1.02;
    const rings = 6;
    const points = [[new THREE.Vector3()]];
    for (let ring = 1; ring <= rings; ring++) {
      const count = ring * 6;
      points.push(
        Array.from({ length: count }, (_, i) => {
          const a = ((i + rng.range(-0.22, 0.22)) / count) * Math.PI * 2;
          const r = (ring / rings) * radius + (ring < rings ? rng.range(-0.22, 0.22) : 0);
          return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
        }),
      );
    }

    const position = [];
    const ice = [];
    const water = [];
    const iceA = new THREE.Color('#a9dcec');
    const iceB = new THREE.Color('#eefbff');
    const shallow = new THREE.Color('#6fd6d2');
    const deep = new THREE.Color('#2b8fb3');
    const c = new THREE.Color();
    const push = (a, b, d) => {
      const tone = rng.next();
      for (const p of [a, b, d]) {
        position.push(p.x, p.y, p.z);
        c.lerpColors(iceA, iceB, tone);
        ice.push(c.r, c.g, c.b);
        c.lerpColors(deep, shallow, smoothstep(0.35, 1, p.length() / radius)).multiplyScalar(0.94 + tone * 0.12);
        water.push(c.r, c.g, c.b);
      }
    };
    for (let ring = 1; ring <= rings; ring++) {
      const inner = points[ring - 1];
      const outer = points[ring];
      let j = 0;
      for (let i = 0; i < outer.length; i++) {
        const next = (i + 1) % outer.length;
        push(outer[i], inner[j % inner.length], outer[next]);
        // На каждом кольце шесть точек больше, поэтому иногда внутренний край стоит на месте
        if (inner.length > 1 && (i + 1) % ring !== 0) {
          push(inner[j % inner.length], inner[(j + 1) % inner.length], outer[next]);
          j++;
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(ice, 3));
    geometry.setAttribute('water', new THREE.Float32BufferAttribute(water, 3));
    geometry.computeVertexNormals();
    return geometry;
  }

  #material() {
    // Блики считаем сами: у низкого солнца стандартные были бы слишком яркими
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uMelt: this.melt, uTime: uniforms.uTime, uSkyTop: uniforms.uSkyTop, uSkyLow: uniforms.uSkyLow,
        uSunDir: { value: this.sun.direction }, uSunColor: { value: this.sun.color }, uSunPower: this.sun.power,
      });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 water;\nuniform float uMelt, uTime;')
        .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(vColor.rgb, water, uMelt);')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed.y += uMelt * 0.045 * (sin(uTime * 1.3 + position.x * 1.7) + sin(uTime * 1.7 + position.z * 1.9 + position.x));`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uSkyTop, uSkyLow, uSunDir, uSunColor;\nuniform float uSunPower;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec3 eye = normalize(vViewPosition);
          vec3 bounce = transformDirectionByInverseViewMatrix(reflect(-eye, normal), viewMatrix);
          float rim = 0.06 + 0.94 * pow(1.0 - abs(dot(normal, eye)), 4.0);
          totalEmissiveRadiance += mix(uSkyLow, uSkyTop, smoothstep(0.0, 0.8, bounce.y)) * rim * 0.7;
          totalEmissiveRadiance += uSunColor * pow(max(dot(bounce, uSunDir), 0.0), 90.0) * 0.8 * uSunPower;`,
        );
    };
    return material;
  }

  /** thaw — насколько растаял лёд, 0…1. */
  tick(thaw) {
    this.melt.value = thaw;
    this.mesh.position.y = lerp(-0.62, -0.34, this.melt.value);
  }
}
