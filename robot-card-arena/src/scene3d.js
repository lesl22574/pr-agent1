// ============================================================
// SCENE3D: арена, камера, свет и постановка боевых анимаций.
// Игра (game.js) вызывает методы вида playAction(...) и ждёт
// завершения Promise — так боевые сцены выстраиваются в очередь.
// ============================================================
import * as THREE from 'three';
import { createRobot, updateRobot } from './robotFactory.js';
import { Effects, SoundFX } from './effects.js';

export const SIDES = { PLAYER: 'player', ENEMY: 'enemy' };
const POSITIONS = {
  player: new THREE.Vector3(-3.25, 0, 0),
  enemy:  new THREE.Vector3(3.25, 0, 0),
};
const FACING = { player: Math.PI / 2, enemy: -Math.PI / 2 };

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

export class RobotArenaScene {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.domElement.className = 'scene-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0f24);
    this.scene.fog = new THREE.Fog(0x0a0f24, 16, 42);

    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 120);
    this.cameraDistance = 10.2;
    this.cameraBase = new THREE.Vector3(0, 4.35, this.cameraDistance);
    this.cameraTarget = new THREE.Vector3(0, 1.35, 0);

    this.effects = new Effects(this.scene);
    this.sound = new SoundFX();
    this.tweens = [];
    this.rigs = {};
    this.shields = {};
    this.floaters = [];
    this.shake = 0;
    this.clock = new THREE.Clock();

    this.buildLights();
    this.buildEnvironment();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    new ResizeObserver(() => this.resize()).observe(container);
    this.loop();
  }

  // ---------------- Сцена и окружение ----------------
  buildLights() {
    this.scene.add(new THREE.HemisphereLight(0x8fb8ff, 0x1a1426, 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(6, 11, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -9; key.shadow.camera.right = 9;
    key.shadow.camera.top = 9; key.shadow.camera.bottom = -9;
    key.shadow.camera.far = 32;
    key.shadow.bias = -0.0004;
    this.scene.add(key);
    const cyan = new THREE.PointLight(0x38b6ff, 30, 22, 1.7);
    cyan.position.set(-7, 3.5, 4); this.scene.add(cyan);
    const magenta = new THREE.PointLight(0xff4d8d, 26, 22, 1.7);
    magenta.position.set(7, 3.5, 4); this.scene.add(magenta);
    const warm = new THREE.PointLight(0xffa03c, 14, 18, 1.8);
    warm.position.set(0, 2, 7); this.scene.add(warm);
  }

  buildEnvironment() {
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b2338, roughness: 0.85, metalness: 0.25, flatShading: true });
    const slate = new THREE.MeshStandardMaterial({ color: 0x2a3550, roughness: 0.7, metalness: 0.35, flatShading: true });

    // Градиентное небо: глубокий синий верх, фиолетовый горизонт и тёплое заревое свечение
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(58, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          varying vec3 vDir;
          void main() {
            float h = clamp(vDir.y, -0.15, 1.0);
            vec3 top = vec3(0.012, 0.025, 0.085);
            vec3 mid = vec3(0.10, 0.17, 0.40);
            vec3 hor = vec3(0.40, 0.20, 0.50);
            vec3 col = mix(hor, mid, smoothstep(0.0, 0.38, h));
            col = mix(col, top, smoothstep(0.32, 0.9, h));
            vec2 flatDir = normalize(vDir.xz + vec2(1e-5));
            float sunSide = pow(max(dot(flatDir, normalize(vec2(-0.55, -0.83))), 0.0), 3.0);
            float glow = sunSide * (1.0 - smoothstep(0.0, 0.5, h));
            col += vec3(0.90, 0.36, 0.16) * glow * 0.55;
            float cyanGlow = pow(max(dot(flatDir, normalize(vec2(0.7, -0.7))), 0.0), 5.0) * (1.0 - smoothstep(0.0, 0.7, h));
            col += vec3(0.10, 0.45, 0.65) * cyanGlow * 0.28;
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    );
    this.scene.add(sky);

    // Лёгкие световые ленты в небе (полярное сияние)
    this.auroras = [];
    const makeAurora = (color, y, z, phase, opacity) => {
      const pts = [];
      for (let x = -24; x <= 24; x += 4) {
        pts.push(new THREE.Vector3(x, Math.sin(x * 0.32 + phase) * 1.15, Math.sin(x * 0.16 + phase) * 1.6));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const m = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 64, 0.22, 6, false),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      m.position.set(0, y, z);
      m.scale.set(1, 1, 0.35);
      this.scene.add(m);
      this.auroras.push({ obj: m, baseY: y, phase });
    };
    makeAurora(0x38e1ff, 12.5, -26, 0.4, 0.34);
    makeAurora(0xb44cff, 14.2, -29, 2.1, 0.26);
    makeAurora(0x4dff88, 11.2, -23, 4.0, 0.20);

    // Дальняя земля
    const ground = new THREE.Mesh(new THREE.CircleGeometry(34, 8), new THREE.MeshStandardMaterial({ color: 0x111830, roughness: 1, flatShading: true }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.9;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Восьмиугольная платформа
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(6.1, 6.9, 0.6, 8), slate);
    platform.position.y = -0.3; platform.receiveShadow = true; platform.castShadow = true;
    this.scene.add(platform);
    const top = new THREE.Mesh(new THREE.CircleGeometry(6.05, 8), new THREE.MeshStandardMaterial({ color: 0x232f4d, roughness: 0.65, metalness: 0.3, flatShading: true }));
    top.rotation.x = -Math.PI / 2; top.rotation.z = Math.PI / 8; top.position.y = 0.012;
    top.receiveShadow = true;
    this.scene.add(top);

    const polar = new THREE.PolarGridHelper(5.9, 12, 5, 48, 0x38e1ff, 0x35507a);
    polar.position.y = 0.03;
    polar.material.transparent = true; polar.material.opacity = 0.22;
    this.scene.add(polar);

    const ring = (radius, tube, color, y = 0.05) => {
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(radius, tube, 8, 64),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5, roughness: 0.4 }),
      );
      m.rotation.x = Math.PI / 2; m.position.y = y;
      this.scene.add(m); return m;
    };
    ring(5.55, 0.045, 0x38e1ff);
    ring(1.55, 0.035, 0xb44cff, 0.04);
    this.centerRing = ring(1.55, 0.035, 0xb44cff, 0.04);

    // Площадки бойцов
    const pad = (x, color) => {
      const c = new THREE.Mesh(new THREE.CircleGeometry(1.45, 8), new THREE.MeshStandardMaterial({ color: 0x1a2440, emissive: color, emissiveIntensity: 0.22, roughness: 0.6, flatShading: true }));
      c.rotation.x = -Math.PI / 2; c.rotation.z = Math.PI / 8; c.position.set(x, 0.035, 0);
      c.receiveShadow = true; this.scene.add(c);
      ring(1.45, 0.03, color, 0.055).position.x = x;
    };
    pad(-3.25, 0xff7a3d); pad(3.25, 0x38b6ff);

    // Столбы по кругу
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const h = 1.6 + (i % 3) * 0.55;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, h, 0.42), dark);
      pillar.position.set(Math.cos(a) * 8.6, h / 2 - 0.8, Math.sin(a) * 8.6);
      pillar.castShadow = true;
      this.scene.add(pillar);
      const orb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.17, 0),
        new THREE.MeshStandardMaterial({ color: i % 2 ? 0xff7a3d : 0x38e1ff, emissive: i % 2 ? 0xff7a3d : 0x38e1ff, emissiveIntensity: 2 }),
      );
      orb.position.copy(pillar.position); orb.position.y += h / 2 + 0.2;
      this.scene.add(orb);
      this.floaters.push({ obj: orb, baseY: orb.position.y, speed: 1 + (i % 3) * 0.3, amp: 0.09, phase: i * 1.3 });
    }

    // Парящие кристаллы и скалы (low poly)
    const crystalCols = [0x38e1ff, 0xb44cff, 0xff7a3d, 0x4dff88];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (i % 5) * 0.17;
      const r = 7.6 + (i % 4) * 1.15;
      const size = 0.22 + ((i * 37) % 10) / 22;
      const col = crystalCols[i % crystalCols.length];
      const isCrystal = i % 2 === 0;
      const geo = isCrystal ? new THREE.ConeGeometry(size * 0.55, size * 2.2, 5) : new THREE.IcosahedronGeometry(size, 0);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: isCrystal ? col : 0x33405e, emissive: isCrystal ? col : 0x000000,
        emissiveIntensity: isCrystal ? 0.55 : 0, roughness: 0.5, metalness: 0.3, flatShading: true,
      }));
      m.position.set(Math.cos(a) * r, 0.7 + (i % 4) * 0.85, Math.sin(a) * r);
      m.rotation.set(i * 0.7, i * 1.1, i * 0.4);
      m.castShadow = true;
      this.scene.add(m);
      this.floaters.push({ obj: m, baseY: m.position.y, speed: 0.6 + (i % 3) * 0.25, amp: 0.16, phase: i * 0.9, spinY: 0.25 });
    }

    // Далёкие горы
    for (let i = 0; i < 7; i++) {
      const a = -2.4 + i * 0.8;
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(2.4 + (i % 3), 4.5 + (i % 3) * 1.4, 5),
        new THREE.MeshStandardMaterial({ color: 0x1a2340, roughness: 1, flatShading: true }),
      );
      cone.position.set(Math.sin(a) * 21, 1.1, -Math.cos(a) * 21 - 4);
      this.scene.add(cone);
    }

    // Зарево солнца у горизонта
    const sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.3, 32),
      new THREE.MeshBasicMaterial({ color: 0xffb03a, transparent: true, opacity: 0.95, fog: false }),
    );
    sunDisc.position.set(-13, 5.4, -34);
    this.scene.add(sunDisc);
    const sunHalo = new THREE.Mesh(
      new THREE.CircleGeometry(4.4, 32),
      new THREE.MeshBasicMaterial({ color: 0xff7a3d, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    sunHalo.position.copy(sunDisc.position);
    this.scene.add(sunHalo);

    // Далёкий город: тёмные башни со светящимися окнами
    const cityMat = new THREE.MeshStandardMaterial({ color: 0x141c33, roughness: 0.9, metalness: 0.2, flatShading: true });
    const windowMats = [0xffd9a0, 0x7ddcff, 0xb44cff].map((c) => new THREE.MeshBasicMaterial({ color: c }));
    for (let i = 0; i < 26; i++) {
      const t = i / 25;
      const ang = -1.15 + t * 2.3;
      const r = 19 + (i % 4) * 1.5;
      const x = Math.sin(ang) * r;
      const z = -Math.cos(ang) * r - 3;
      const h = 2.3 + ((i * 29) % 10) * 0.42;
      const w = 0.95 + (i % 3) * 0.28;
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      group.rotation.y = Math.atan2(-x, -z);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.8), cityMat);
      tower.position.y = h / 2 - 0.9;
      group.add(tower);
      const rows = Math.floor(h * 1.3);
      for (let row = 0; row < rows; row++) {
        for (let col = -1; col <= 1; col++) {
          if ((i * 13 + row * 7 + col * 3 + 20) % 5 >= 2) continue;
          const win = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.2), windowMats[(i + row + col + 3) % 3]);
          win.position.set(col * w * 0.3, 0.2 + row * 0.42, w * 0.41);
          group.add(win);
        }
      }
      this.scene.add(group);
    }

    // Парящие острова с кристаллами
    const islandCols = [0x38e1ff, 0xb44cff, 0xff7a3d, 0x4dff88, 0x38e1ff, 0xb44cff];
    for (let i = 0; i < 6; i++) {
      const a = -0.9 + i * 0.62;
      const r = 11.5 + (i % 3) * 2.2;
      const g = new THREE.Group();
      const baseY = 3.1 + (i % 3) * 1.15;
      g.position.set(Math.sin(a) * r, baseY, -Math.cos(a) * r - 2);
      const rock = new THREE.Mesh(
        new THREE.ConeGeometry(1.05 + (i % 3) * 0.22, 1.9, 6),
        new THREE.MeshStandardMaterial({ color: 0x2a3550, roughness: 0.85, flatShading: true }),
      );
      rock.rotation.x = Math.PI;
      rock.castShadow = true;
      g.add(rock);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(1.08 + (i % 3) * 0.22, 0.92 + (i % 3) * 0.22, 0.28, 6),
        new THREE.MeshStandardMaterial({ color: 0x35466a, roughness: 0.7, flatShading: true }),
      );
      cap.position.y = 0.95;
      g.add(cap);
      const gem = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 1.05, 5),
        new THREE.MeshStandardMaterial({ color: islandCols[i], emissive: islandCols[i], emissiveIntensity: 0.85, roughness: 0.35, flatShading: true }),
      );
      gem.position.y = 1.55;
      g.add(gem);
      this.scene.add(g);
      this.floaters.push({ obj: g, baseY, speed: 0.45 + (i % 3) * 0.18, amp: 0.24, phase: i * 1.7, spinY: 0.05 });
    }

    // Планета на небе
    const planet = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.1, 1),
      new THREE.MeshStandardMaterial({ color: 0x35507a, emissive: 0x2a4a7a, emissiveIntensity: 0.5, flatShading: true }),
    );
    planet.position.set(-11, 8.5, -20);
    this.scene.add(planet);
    const planetRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.1, 0.14, 6, 40),
      new THREE.MeshStandardMaterial({ color: 0x7ddcff, emissive: 0x38b6ff, emissiveIntensity: 0.7, roughness: 0.5, flatShading: true }),
    );
    planetRing.rotation.x = Math.PI / 2.35;
    planetRing.rotation.y = 0.35;
    planet.add(planetRing);
    this.floaters.push({ obj: planet, baseY: 8.5, speed: 0.15, amp: 0.2, phase: 0, spinY: 0.03 });

    // Звёзды
    const starGeo = new THREE.BufferGeometry();
    const pts = [];
    for (let i = 0; i < 500; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.55;
      const r = 38;
      pts.push(Math.sin(ph) * Math.cos(th) * r, Math.cos(ph) * r * 0.7 + 4, Math.sin(ph) * Math.sin(th) * r - 6);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xaac8ff, size: 0.09, transparent: true, opacity: 0.85 })));
  }

  // ---------------- Роботы ----------------
  setRobot(side, def) {
    const old = this.rigs[side];
    if (old) {
      this.scene.remove(old.group);
      this.scene.remove(old.shieldGroup);
    }
    const rig = createRobot(def);
    rig.group.position.copy(POSITIONS[side]);
    rig.group.rotation.y = FACING[side];
    rig.baseY = POSITIONS[side].y;
    this.scene.add(rig.group);
    this.rigs[side] = rig;

    // Щитовой пузырь
    const shieldGroup = new THREE.Group();
    const bubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.95, 18, 12),
      new THREE.MeshStandardMaterial({
        color: 0x38e1ff, emissive: 0x38b6ff, emissiveIntensity: 0.7,
        transparent: true, opacity: 0.16, roughness: 0.15, metalness: 0.1, depthWrite: false,
      }),
    );
    bubble.position.y = 1.55;
    const wire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.97, 1),
      new THREE.MeshBasicMaterial({ color: 0x7ddcff, wireframe: true, transparent: true, opacity: 0.16 }),
    );
    wire.position.y = 1.55;
    shieldGroup.add(bubble, wire);
    shieldGroup.visible = false;
    rig.group.add(shieldGroup);
    rig.shieldGroup = shieldGroup;
    rig.shieldBubble = bubble; rig.shieldWire = wire;
    this.shields[side] = shieldGroup;
    return rig;
  }

  setShield(side, on) {
    const rig = this.rigs[side];
    if (!rig?.shieldGroup) return;
    rig.shieldGroup.visible = on;
    if (on) {
      rig.shieldGroup.scale.setScalar(0.75);
      this.tween(0.35, (k) => rig.shieldGroup.scale.setScalar(0.75 + k * 0.25), easeOut);
    }
  }

  getShieldVisible(side) { return !!this.rigs[side]?.shieldGroup?.visible; }

  resetRobotTransform(side) {
    const rig = this.rigs[side];
    if (!rig) return;
    rig.group.position.copy(POSITIONS[side]);
    rig.group.rotation.set(0, FACING[side], 0);
    rig.flash = 0; rig.isActing = false;
    rig.visorMat.emissiveIntensity = 2.3;
    rig.parts.armL.rotation.set(0, 0, 0);
    rig.parts.armR.rotation.set(0, 0, 0);
    rig.parts.torso.rotation.set(0, 0, 0);
    this.setShield(side, false);
  }

  rigOf(side) { return this.rigs[side]; }
  otherSide(side) { return side === SIDES.PLAYER ? SIDES.ENEMY : SIDES.PLAYER; }

  chestWorld(side) {
    const rig = this.rigs[side];
    return rig ? rig.parts.chestTip.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
  }
  weaponWorld(side, arm = 'R') {
    const rig = this.rigs[side];
    const obj = (arm === 'L' ? rig?.parts.weaponTipL : rig?.parts.weaponTipR) || rig?.parts.chestTip;
    return obj ? obj.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
  }
  baseWorld(side) {
    const rig = this.rigs[side];
    const v = rig ? rig.group.position.clone() : POSITIONS[side].clone();
    v.y += 1.5;
    return v;
  }

  // Проекция 3D-точки в экранные координаты контейнера (для всплывающих цифр)
  projectToScreen(v3) {
    const v = v3.clone().project(this.camera);
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
  }

  // ---------------- Твины (мини-система анимаций) ----------------
  tween(duration, onUpdate, easing = easeInOut) {
    return new Promise((resolve) => {
      this.tweens.push({ t: 0, duration: Math.max(0.001, duration), onUpdate, easing, resolve });
    });
  }
  wait(sec) { return this.tween(sec, () => {}); }

  updateTweens(dt) {
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.duration);
      tw.onUpdate(tw.easing(k), k);
      if (k >= 1) { this.tweens.splice(i, 1); tw.resolve(); }
    }
  }

  addShake(amount) { this.shake = Math.min(0.55, this.shake + amount); }

  // ---------------- Боевые постановки ----------------
  async playAction({ attackerSide, card, onImpact, hitIndex = 0, totalHits = 1, targetWillEvade = false }) {
    const targetSide = this.otherSide(attackerSide);
    const atk = this.rigs[attackerSide];
    const tgt = this.rigs[targetSide];
    if (!atk || !tgt) return;
    const fx = card.fx || 'projectile';
    const color = card.color || 0xffa03c;
    atk.isActing = true;

    try {
      if (fx === 'projectile' || fx === 'cannon') {
        // У каждой атакующей карты своя постановка: луч, очередь, навес, пробитие и т.д.
        const id = card.id;
        const rapid = id === 'volley' || id === 'fan' || id === 'scatter';
        const useLeft = rapid && hitIndex % 2 === 1;
        const aimArm = useLeft ? atk.parts.armL : atk.parts.armR;
        const supportArm = useLeft ? atk.parts.armR : atk.parts.armL;
        const yaw = useLeft ? -0.16 : 0.16;
        const leanBack = id === 'cannon' || id === 'railgun' ? -0.12 : -0.04;
        const aimDur = id === 'laser' ? 0.12 : id === 'railgun' ? 0.34 : id === 'cannon' ? 0.26 : 0.18;
        await this.tween(aimDur, (k) => {
          aimArm.rotation.x = -1.3 * k;
          supportArm.rotation.x = -0.38 * k;
          atk.parts.torso.rotation.y = yaw * k;
          atk.parts.torso.rotation.x = leanBack * k;
        });
        const from = this.weaponWorld(attackerSide, useLeft ? 'L' : 'R');
        const to = this.chestWorld(targetSide);
        const muzzleCount = id === 'cannon' || id === 'railgun' ? 14 : 7;
        this.effects.burst(from, { color, count: muzzleCount, speed: 1.4, size: 0.07, life: 0.3, gravity: 0 });

        if (id === 'laser' || id === 'sniper') {
          // Лазер и снайперский выстрел: мгновенный луч, у снайпера толще и дольше
          this.sound.shot();
          const dodgePromise = targetWillEvade ? this.evadeReaction(targetSide, attackerSide) : null;
          this.effects.beam(from, to, color, id === 'sniper' ? 0.09 : 0.055, id === 'sniper' ? 0.24 : 0.16);
          const outcome = onImpact?.();
          this.hitOutcome(targetSide, attackerSide, color, 0.85, outcome, to);
          if (dodgePromise) await dodgePromise;
          await this.wait(0.1);
        } else if (id === 'railgun') {
          // Рельсотрон: широкий пробивающий луч с искрами вдоль линии огня
          this.sound.heavy();
          this.sound.shot();
          this.addShake(0.18);
          const dodgePromise = targetWillEvade ? this.evadeReaction(targetSide, attackerSide) : null;
          this.effects.beam(from, to, color, 0.13, 0.3);
          this.effects.beam(from, to, 0xffffff, 0.045, 0.38);
          for (const t of [0.3, 0.55, 0.8]) {
            const mid = from.clone().lerp(to, t);
            this.effects.burst(mid, { color, count: 5, speed: 0.9, size: 0.06, life: 0.35, gravity: 0 });
          }
          const outcome = onImpact?.();
          this.hitOutcome(targetSide, attackerSide, color, 1.45, outcome, to);
          if (dodgePromise) await dodgePromise;
          await this.wait(0.18);
        } else {
          // Снаряды: пушка летит навесом, крио-заряд — пологой дугой, очереди — быстро и попеременно
          const isHeavy = id === 'cannon' || id === 'mortar';
          if (isHeavy) { this.sound.heavy(); this.addShake(0.16); } else this.sound.shot();
          const speed = isHeavy ? 7.5 : id === 'cryo' ? 9 : id === 'fan' ? 16 : rapid ? 15 : 13;
          const size = isHeavy ? 0.24 : rapid ? 0.11 : 0.14;
          const arc = id === 'cannon' ? 1.25 : id === 'mortar' ? 1.0 : id === 'cryo' ? 0.4 : 0;
          const flight = this.effects.projectile(from, to, { color, speed, size, arc });
          const dodgePromise = targetWillEvade ? this.evadeReaction(targetSide, attackerSide) : null;
          await flight;
          const outcome = onImpact?.();
          if (id === 'cryo' && !outcome?.evaded) {
            this.effects.burst(to, { color: 0xbdf3ff, count: 26, speed: 2.2, size: 0.09, life: 0.85, gravity: 1.6 });
            this.effects.ring(this.baseWorld(targetSide), 0x7ddcff, 1.8, 0.5);
          }
          this.hitOutcome(targetSide, attackerSide, color, isHeavy ? 1.6 : id === 'cryo' ? 1.05 : 1, outcome, to);
          if (dodgePromise) await dodgePromise;
        }

        await this.tween(0.24, (k) => {
          aimArm.rotation.x = -1.3 * (1 - k);
          supportArm.rotation.x = -0.38 * (1 - k);
          atk.parts.torso.rotation.y = yaw * (1 - k);
          atk.parts.torso.rotation.x = leanBack * (1 - k);
        });
      } else if (fx === 'melee') {
        this.sound.melee();
        const start = atk.group.position.clone();
        const targetPos = tgt.group.position.clone();
        const originalHitPos = this.chestWorld(targetSide);
        const dodgePromise = targetWillEvade ? this.evadeReaction(targetSide, attackerSide) : null;
        const dir = new THREE.Vector3().subVectors(targetPos, start).normalize();
        const near = targetPos.clone().addScaledVector(dir, -1.9);
        near.y = start.y;
        let trailSpawned = false;
        await Promise.all([
          this.tween(0.24, (k) => {
            atk.group.position.lerpVectors(start, near, k);
            atk.group.position.y = start.y + Math.sin(k * Math.PI) * 0.28;
            atk.parts.armR.rotation.x = -1.7 * k;
            if (!trailSpawned && k > 0.55) {
              trailSpawned = true;
              this.effects.burst(this.weaponWorld(attackerSide), { color: 0xffb03a, count: 10, speed: 1.1, size: 0.07, life: 0.35, gravity: 0 });
            }
          }),
          this.wait(0.05),
        ]);
        const outcome = onImpact?.();
        if (!outcome?.evaded && !(outcome && outcome.hpLoss === 0 && outcome.blocked > 0)) {
          this.effects.impact(originalHitPos, color, 1.25);
          this.sound.hit();
        }
        this.hitOutcome(targetSide, attackerSide, color, 1.3, outcome, originalHitPos);
        if (dodgePromise) await dodgePromise;
        await Promise.all([
          this.tween(0.34, (k) => {
            atk.group.position.lerpVectors(near, start, k);
            atk.group.position.y = start.y + Math.sin(k * Math.PI) * 0.18;
            atk.parts.armR.rotation.x = -1.7 * (1 - k);
          }),
        ]);
        atk.group.position.copy(start);
        if (card.id === 'comboRocket') {
          this.effects.risingSparkles(this.baseWorld(attackerSide), 0x4dff88, 14);
          this.sound.heal();
        } else if (card.id === 'plasma') {
          this.effects.burst(this.chestWorld(attackerSide), { color: 0xffe14d, count: 12, speed: 1.6, size: 0.07, life: 0.5, gravity: 0.4 });
          this.sound.buff();
        }
      } else if (fx === 'shield') {
        this.sound.shieldUp();
        await this.tween(0.25, (k) => {
          atk.parts.armL.rotation.x = -0.9 * k;
          atk.parts.armR.rotation.x = -0.55 * k;
        });
        this.effects.ring(this.baseWorld(attackerSide), color, 2.2, 0.55);
        this.effects.burst(this.chestWorld(attackerSide), { color, count: 14, speed: 1.6, size: 0.07, life: 0.5, gravity: -0.5 });
        onImpact?.();
        await this.tween(0.3, (k) => {
          atk.parts.armL.rotation.x = -0.9 * (1 - k);
          atk.parts.armR.rotation.x = -0.55 * (1 - k);
        });
      } else if (fx === 'heal') {
        this.sound.heal();
        this.effects.risingSparkles(this.baseWorld(attackerSide), color, 20);
        atk.parts.armR.rotation.x = -0.5;
        onImpact?.();
        await this.wait(0.45);
        atk.parts.armR.rotation.x = 0;
      } else if (fx === 'dodge') {
        this.sound.buff();
        const start = atk.group.position.clone();
        // Заметный рывок в сторону от соперника и к зрителю, с наклоном корпуса и следом из искр
        const hopDir = new THREE.Vector3(attackerSide === 'player' ? -1.15 : 1.15, 0, 0.95);
        const dest = start.clone().add(hopDir);
        const lean = attackerSide === 'player' ? 0.3 : -0.3;
        await this.tween(0.3, (k) => {
          atk.group.position.lerpVectors(start, dest, k);
          atk.group.position.y = start.y + Math.sin(k * Math.PI) * 0.38;
          atk.parts.torso.rotation.z = lean * Math.sin(k * Math.PI);
        });
        for (const t of [0.25, 0.5, 0.75]) {
          const ghostPos = start.clone().lerp(dest, t);
          ghostPos.y += 1.1;
          this.effects.burst(ghostPos, { color, count: 5, speed: 0.7, size: 0.06, life: 0.4, gravity: 0 });
        }
        this.effects.burst(this.baseWorld(attackerSide), { color, count: 12, speed: 1.5, size: 0.06, life: 0.45, gravity: 0 });
        onImpact?.();
        await this.tween(0.34, (k) => {
          atk.group.position.lerpVectors(dest, start, k);
          atk.group.position.y = start.y + Math.sin((1 - k) * Math.PI) * 0.14;
          atk.parts.torso.rotation.z = lean * (1 - k) * 0.5;
        });
        atk.group.position.copy(start);
        atk.parts.torso.rotation.z = 0;
      } else {
        // buff и прочие поддерживающие эффекты
        this.sound.buff();
        this.effects.burst(this.chestWorld(attackerSide), { color, count: 16, speed: 1.8, size: 0.075, life: 0.55, gravity: 1.2 });
        this.effects.ring(this.baseWorld(attackerSide), color, 1.7, 0.5);
        onImpact?.();
        await this.wait(0.35);
      }
    } finally {
      atk.isActing = false;
      atk.parts.armR.rotation.x = 0;
      atk.parts.armL.rotation.x = 0;
      atk.parts.torso.rotation.set(0, 0, 0);
      atk.group.position.y = atk.baseY;
    }
    await this.wait(0.12);
  }

  // Цель с зарядом уклонения уходит с линии удара в сторону и к зрителю:
  // снаряд/луч проходит по прежней точке, робот остаётся невредимым.
  async evadeReaction(targetSide, attackerSide) {
    const tgt = this.rigs[targetSide];
    if (!tgt) return;
    tgt.isActing = true;
    tgt.flash = Math.max(tgt.flash, 0.25);
    const start = tgt.group.position.clone();
    const away = start.clone().sub(POSITIONS[attackerSide]).setY(0).normalize();
    const dest = start.clone().addScaledVector(away, 0.5).add(new THREE.Vector3(0, 0, 1.05));
    const lean = targetSide === 'player' ? 0.24 : -0.24;
    try {
      await this.tween(0.18, (k) => {
        tgt.group.position.lerpVectors(start, dest, k);
        tgt.group.position.y = start.y + Math.sin(k * Math.PI) * 0.32;
        tgt.parts.torso.rotation.z = lean * k;
      });
      this.effects.burst(this.baseWorld(targetSide), { color: 0x7dffce, count: 10, speed: 1.3, size: 0.06, life: 0.45, gravity: 0 });
      await this.tween(0.34, (k) => {
        tgt.group.position.lerpVectors(dest, start, k);
        tgt.group.position.y = start.y + Math.sin(k * Math.PI) * 0.12;
        tgt.parts.torso.rotation.z = lean * (1 - k);
      });
    } finally {
      tgt.group.position.copy(start);
      tgt.parts.torso.rotation.z = 0;
      tgt.isActing = false;
    }
    await this.wait(0.08);
  }

  // Итог удара из правил игры определяет реакцию цели:
  // промах — свист по воздуху, полный блок щитом — вспышка барьера, попадание — отброс.
  hitOutcome(targetSide, attackerSide, color, power, outcome, hitPos) {
    if (outcome?.evaded) {
      this.effects.burst(hitPos, { color: 0xaac8ff, count: 7, speed: 1.2, size: 0.06, life: 0.35, gravity: 0 });
      return;
    }
    if (outcome && outcome.hpLoss === 0 && outcome.blocked > 0) {
      if (outcome.shieldLeft <= 0) this.shieldBlockFx(targetSide, color);
      this.addShake(0.05 * power);
      return;
    }
    this.reaction(targetSide, attackerSide, color, power);
  }

  // Реакция цели: вспышка, отброс, тряска камеры. Не ждём полного возврата.
  reaction(targetSide, attackerSide, color, power = 1) {
    const tgt = this.rigs[targetSide];
    if (!tgt) return;
    tgt.flash = 1;
    tgt.isActing = true; // idle-анимация не перебивает отброс
    this.sound.hit();
    this.addShake(0.1 * power);
    const hitPos = this.chestWorld(targetSide);
    this.effects.impact(hitPos, color, power);
    const start = tgt.group.position.clone();
    const awayDir = new THREE.Vector3().subVectors(start, POSITIONS[attackerSide]).setY(0).normalize();
    const pushed = start.clone().addScaledVector(awayDir, 0.35 * power);
    this.tween(0.16, (k) => {
      tgt.group.position.lerpVectors(start, pushed, k);
      tgt.group.position.y = start.y + Math.sin(k * Math.PI) * 0.12 * power;
      tgt.parts.torso.rotation.x = 0.22 * k * power;
      tgt.parts.head.rotation.x = -0.28 * k * power;
    }).then(() => this.tween(0.3, (k) => {
      tgt.group.position.lerpVectors(pushed, start, k);
      tgt.parts.torso.rotation.x = 0.22 * power * (1 - k);
      tgt.parts.head.rotation.x = -0.28 * power * (1 - k);
    }));
  }

  // Эффект полностью поглощённого удара (щит выдержал)
  shieldBlockFx(side, color = 0x38e1ff) {
    this.effects.burst(this.chestWorld(side), { color, count: 12, speed: 2, size: 0.07, life: 0.45, gravity: -1 });
    this.effects.ring(this.baseWorld(side), color, 2.1, 0.45);
    this.sound.shieldUp();
  }

  async playDefeat(side) {
    const rig = this.rigs[side];
    if (!rig) return;
    const pos = this.baseWorld(side);
    this.sound.explosion();
    this.addShake(0.5);
    this.effects.impact(pos, 0xffa03c, 2.2);
    this.effects.burst(pos, { color: 0xff5a3c, count: 46, speed: 5, size: 0.13, life: 1.1 });
    this.effects.burst(pos, { color: 0xffd23f, count: 30, speed: 3.4, size: 0.09, life: 0.9 });
    this.effects.ring(pos, 0xffa03c, 4, 0.8);
    rig.flash = 1;
    const sideSign = side === 'player' ? -1 : 1;
    await this.tween(0.85, (k) => {
      rig.group.rotation.z = sideSign * 1.35 * k;
      rig.group.position.y = rig.baseY + Math.sin(k * Math.PI) * 0.25 - k * 0.15;
      rig.visorMat.emissiveIntensity = 2.3 * (1 - k) + 0.08;
    }, easeInOut);
    await this.wait(0.5);
  }

  // ---------------- Цикл ----------------
  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.cameraDistance = this.camera.aspect < 0.85 ? 14.5 : this.camera.aspect < 1.25 ? 12 : 10.2;
    this.camera.updateProjectionMatrix();
  }

  loop = () => {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;

    this.updateTweens(dt);
    for (const side of ['player', 'enemy']) {
      const rig = this.rigs[side];
      if (!rig) continue;
      updateRobot(rig, t, dt);
      if (rig.shieldGroup?.visible) {
        const pulse = 1 + Math.sin(t * 3.2) * 0.025;
        rig.shieldBubble.scale.setScalar(pulse);
        rig.shieldWire.rotation.y += dt * 0.6;
        rig.shieldWire.rotation.x += dt * 0.22;
        rig.shieldBubble.material.opacity = 0.14 + Math.sin(t * 2.4) * 0.035;
      }
    }

    for (const f of this.floaters) {
      f.obj.position.y = f.baseY + Math.sin(t * f.speed + f.phase) * f.amp;
      if (f.spinY) f.obj.rotation.y += dt * f.spinY;
    }
    if (this.auroras) {
      for (const a of this.auroras) {
        a.obj.position.y = a.baseY + Math.sin(t * 0.35 + a.phase) * 0.35;
        a.obj.material.opacity = 0.22 + Math.sin(t * 0.6 + a.phase) * 0.07;
      }
    }
    if (this.centerRing) {
      const s = 1 + Math.sin(t * 1.8) * 0.03;
      this.centerRing.scale.set(s, s, 1);
    }

    this.effects.update(dt);

    // Камера: лёгкое покачивание + тряска после ударов
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const shX = (Math.random() - 0.5) * this.shake * 0.5;
    const shY = (Math.random() - 0.5) * this.shake * 0.4;
    this.camera.position.set(
      Math.sin(t * 0.25) * 0.45 + shX,
      4.35 + Math.sin(t * 0.4) * 0.12 + shY,
      this.cameraDistance,
    );
    this.camera.lookAt(this.cameraTarget.x + shX * 0.5, this.cameraTarget.y + shY * 0.5, 0);

    this.renderer.render(this.scene, this.camera);
  };
}
