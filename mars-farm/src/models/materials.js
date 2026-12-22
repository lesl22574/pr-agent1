import * as THREE from 'three';

/** Сколько тёплых огней помещается на карту: фонари, купола, дверь дома, фары ровера. */
export const GLOW_COUNT = 16;

/** Общие переменные шейдеров. Обновляются один раз за кадр в World. */
export const uniforms = {
  uTime: { value: 0 },
  /** 0 днём, 1 ночью: включает окна и фонари. */
  uNight: { value: 0 },
  /** Сила ветра: качает листву. */
  uWind: { value: 1 },
  /** Доля озеленения 0…1. */
  uLife: { value: 0 },
  /** Цвета неба — для отражений в стекле и металле. */
  uSkyTop: { value: new THREE.Color() },
  uSkyLow: { value: new THREE.Color() },
  /** Огни фермы: xyz — место, w — сила. Ими управляет World. */
  uGlows: { value: Array.from({ length: GLOW_COUNT }, () => new THREE.Vector4()) },
  /** Пламя ракеты: xyz — место, w — сила. Светит и днём. */
  uBlast: { value: new THREE.Vector4(0, -99, 0, 0) },
};

/**
 * Тёплый свет фонарей, куполов и окон. Считается прямо в шейдере по списку точек:
 * это заметно легче настоящих источников света, и новые огни не требуют пересборки материалов.
 */
export const LAMP_LIGHT = {
  vertexHead: 'varying vec3 vSpot;',
  vertexMain: `
    vec4 spot = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      spot = instanceMatrix * spot;
    #endif
    vSpot = (modelMatrix * spot).xyz;`,
  fragmentHead: `
    varying vec3 vSpot;
    uniform float uNight;
    uniform vec4 uGlows[${GLOW_COUNT}];
    uniform vec4 uBlast;
    float lampPower(vec4 lamp, vec3 normalWorld, float fade) {
      vec3 ray = lamp.xyz - vSpot;
      float d2 = dot(ray, ray);
      float facing = 0.4 + 0.6 * max(0.0, dot(normalWorld, ray) * inversesqrt(d2 + 0.01));
      return lamp.w * facing * smoothstep(70.0, 6.0, d2 * fade) / (1.0 + d2 * 0.22 * fade);
    }
    vec3 lampLight(vec3 normalWorld) {
      vec3 light = vec3(1.0, 0.5, 0.2) * lampPower(uBlast, normalWorld, 0.35);
      if (uNight > 0.01) {
        float sum = 0.0;
        for (int i = 0; i < ${GLOW_COUNT}; i++) sum += lampPower(uGlows[i], normalWorld, 1.0);
        light += vec3(1.0, 0.7, 0.42) * sum * uNight;
      }
      return light;
    }`,
  fragmentMain: `
    if (uNight > 0.01 || uBlast.w > 0.01) {
      totalEmissiveRadiance += diffuseColor.rgb * lampLight(transformDirectionByInverseViewMatrix(normal, viewMatrix));
    }`,
};

/**
 * Разрез купола: когда камера близко, ближняя к ней половина растворяется и видны грядки.
 * Возвращает долю растворения в точке p. uOpen — насколько купол раскрыт, uCenter — его середина.
 */
export const CUTAWAY = `
  uniform float uOpen;
  uniform vec3 uCenter;
  float cutaway(vec3 p) {
    float front = dot(p - uCenter, normalize(cameraPosition - uCenter));
    return uOpen * smoothstep(0.0, 0.7, front) * smoothstep(0.54, 0.6, p.y);
  }`;

/**
 * Единый материал low poly моделей. Цвет берётся из вершин, а атрибут glow
 * хранит (свечение всегда, свечение ночью, глянец), см. models/kit.js.
 *
 * sway    — качать на ветру
 * cutaway — { uOpen, uCenter }: растворять ближнюю половину, см. CUTAWAY
 */
export function createLowPolyMaterial({ sway = false, cutaway = null, ...params } = {}) {
  const result = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, ...params });

  result.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, cutaway);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 glow;
        varying vec3 vGlow;
        uniform float uTime;
        uniform float uWind;
        ${LAMP_LIGHT.vertexHead}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vGlow = glow;
        ${sway ? SWAY : ''}
        ${LAMP_LIGHT.vertexMain}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vGlow;
        uniform vec3 uSkyTop, uSkyLow;
        ${LAMP_LIGHT.fragmentHead}
        ${cutaway ? CUTAWAY : ''}`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        ${cutaway ? DISSOLVE : ''}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.24, vGlow.z);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * (vGlow.x + vGlow.y * uNight);
        ${LAMP_LIGHT.fragmentMain}
        if (vGlow.z > 0.0) {
          // Простое отражение неба вместо дорогой карты окружения
          vec3 eye = normalize(vViewPosition);
          vec3 bounce = transformDirectionByInverseViewMatrix(reflect(-eye, normal), viewMatrix);
          float rim = 0.08 + 0.92 * pow(1.0 - abs(dot(normal, eye)), 4.0);
          totalEmissiveRadiance += mix(uSkyLow, uSkyTop, smoothstep(-0.1, 0.8, bounce.y)) * rim * vGlow.z;
        }`,
      );
  };
  result.customProgramCacheKey = () => `lowpoly-${sway}-${Boolean(cutaway)}`;
  return result;
}

const DISSOLVE = `
  float hole = cutaway(vSpot);
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (hole > 0.0 && hole >= grain) discard;`;

const SWAY = `
  #ifdef USE_INSTANCING
    vec2 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
  #else
    vec2 root = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz + position.xz;
  #endif
  float reach = max(position.y, 0.0);
  float gust = sin(uTime * 1.6 + root.x * 0.55 + root.y * 0.4) + 0.5 * sin(uTime * 3.7 + root.x * 1.3);
  transformed.x += gust * reach * reach * 0.045 * uWind;
  transformed.z += gust * reach * reach * 0.025 * uWind;`;

export const material = {
  solid: createLowPolyMaterial(),
  foliage: createLowPolyMaterial({ sway: true }),
};
