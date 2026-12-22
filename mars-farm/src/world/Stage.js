import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/** Мягкое затемнение по краям кадра и чуть более сочные цвета. */
const GradeShader = {
  name: 'GradeShader',
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.2 },
    uSaturation: { value: 1.05 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uSaturation;
    varying vec2 vUv;
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float grey = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
      color.rgb = max(mix(vec3(grey), color.rgb, uSaturation), 0.0);
      vec2 p = vUv - 0.5;
      color.rgb *= 1.0 - uVignette * smoothstep(0.18, 0.75, dot(p, p) * 1.6);
      gl_FragColor = color;
    }`,
};

/** Угол обзора камеры по вертикали, в градусах. */
const FOV = 45;

/** Настройки графики. pixelRatio — верхняя граница плотности пикселей. */
const QUALITY = {
  high: { pixelRatio: 2, shadowSize: 2048, bloom: true },
  medium: { pixelRatio: 1.4, shadowSize: 1536, bloom: true },
  low: { pixelRatio: 1, shadowSize: 1024, bloom: false },
};
const LEVELS = ['low', 'medium', 'high'];

/** Рендерер, камера, постобработка и подстройка качества под устройство. */
export class Stage {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 900);

    // WebGL 2 — полноценный режим; если его нет, three.js сам откатывается на WebGL 1
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.canvas = this.renderer.domElement;
    this.canvas.className = 'scene';
    container.prepend(this.canvas);

    // Кадр рисуется в промежуточный буфер; на WebGL 1 без half-float — обычный буфер
    const hdr = this.renderer.capabilities.isWebGL2 || this.renderer.extensions.has('EXT_color_buffer_half_float');
    const target = new THREE.WebGLRenderTarget(1, 1, {
      type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
      samples: this.renderer.capabilities.isWebGL2 ? 4 : 0,
    });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.55, 0.95);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());

    this.#frames = { time: 0, count: 0, calm: 0 };
    this.setQuality('auto');
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
  }

  #frames;
  #auto = true;

  /** @param {'auto'|'high'|'medium'|'low'} mode */
  setQuality(mode) {
    this.#auto = mode === 'auto';
    const touch = matchMedia('(pointer: coarse)').matches;
    this.#apply(this.#auto ? (touch ? 'medium' : 'high') : mode);
  }

  #apply(level) {
    this.level = level;
    this.quality = QUALITY[level];
    this.bloom.enabled = this.quality.bloom;
    this.onQuality?.(this.quality);
    this.resize();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, this.quality.pixelRatio);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    // На узком экране раскрываем угол обзора, чтобы ферма помещалась целиком
    this.camera.fov = this.camera.aspect < 1 ? FOV + (1 - this.camera.aspect) * 24 : FOV;
    this.camera.updateProjectionMatrix();
  }

  render(realDt) {
    this.composer.render(realDt);
    if (this.#auto) this.#adapt(realDt);
  }

  /** В режиме «авто» снижает качество, если устройству тяжело держать плавность. */
  #adapt(dt) {
    const frames = this.#frames;
    if (dt > 0.5) return; // вкладка просыпается — не считаем
    frames.time += dt;
    frames.count++;
    if (frames.time < 2.5) return;
    const average = frames.time / frames.count;
    this.#frames = { time: 0, count: 0, calm: 0 };
    const index = LEVELS.indexOf(this.level);
    if (average > 1 / 38 && index > 0) this.#apply(LEVELS[index - 1]);
  }
}
