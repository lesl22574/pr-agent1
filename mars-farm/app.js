(() => {
  // src/config.js
  var CONFIG = {
    // Поле
    gridSize: 6,
    // грядок по стороне
    plotSize: 2.2,
    // размер одной грядки
    plotGap: 0.55,
    // промежуток между грядками
    farmRadius: 11,
    // радиус ровной площадки фермы
    // Время
    dayLength: 90,
    // секунд на один марсианский день (полный цикл солнца)
    startCredits: 120,
    startWater: 35,
    startEnergy: 42,
    energyCapacity: 100,
    solarDayOutput: 1.35,
    solarNightOutput: 0.08,
    extractorWaterRate: 0.28,
    extractorEnergyUse: 0.12,
    greenhouseEnergyUse: 0.11,
    buildingCosts: { greenhouse: 24, solar: 48, extractor: 38 },
    // Камера
    cameraStart: [19, 15, 19],
    cameraTarget: [0, 1, 0],
    cameraMinDistance: 8,
    cameraMaxDistance: 55,
    cameraMaxPolarAngle: Math.PI * 0.49,
    // Свет
    sunIntensity: 2.6,
    hemiIntensity: 0.55,
    shadowMapSize: 2048,
    // Пыль
    dustCount: 700
  };
  var COLORS = {
    skyDay: 15902059,
    skyNight: 1773616,
    fog: 14256730,
    terrainA: 11883054,
    terrainB: 9386528,
    terrainC: 14252613,
    soil: 5910040,
    soilWet: 4005391,
    path: 13208158,
    dome: 12577023,
    metal: 14212838,
    metalDark: 5990002,
    solar: 1915502,
    accent: 16747069
  };

  // src/data/crops.js
  var CROPS = {
    potato: {
      id: "potato",
      name: "\u041A\u0430\u0440\u0442\u043E\u0444\u0435\u043B\u044C",
      cost: 8,
      water: 4,
      growTime: 10,
      reward: 22,
      oxygen: 3,
      color: 15258234,
      leaf: 6270538,
      desc: "\u0411\u044B\u0441\u0442\u0440\u044B\u0439 \u0438 \u0434\u0435\u0448\u0451\u0432\u044B\u0439"
    },
    tomato: {
      id: "tomato",
      name: "\u0422\u043E\u043C\u0430\u0442",
      cost: 14,
      water: 7,
      growTime: 18,
      reward: 42,
      oxygen: 6,
      color: 14826286,
      leaf: 4169286,
      desc: "\u0421\u0440\u0435\u0434\u043D\u0438\u0439 \u0434\u043E\u0445\u043E\u0434"
    },
    pumpkin: {
      id: "pumpkin",
      name: "\u0422\u044B\u043A\u0432\u0430",
      cost: 24,
      water: 12,
      growTime: 30,
      reward: 85,
      oxygen: 12,
      color: 15760666,
      leaf: 3115582,
      desc: "\u041C\u0435\u0434\u043B\u0435\u043D\u043D\u043E, \u043D\u043E \u0432\u044B\u0433\u043E\u0434\u043D\u043E"
    },
    carrot: {
      id: "carrot",
      name: "\u041C\u043E\u0440\u043A\u043E\u0432\u044C",
      cost: 10,
      water: 5,
      growTime: 14,
      reward: 31,
      oxygen: 4,
      color: 15895336,
      leaf: 5613647,
      desc: "\u041D\u0430\u0434\u0451\u0436\u043D\u044B\u0439 \u0443\u0440\u043E\u0436\u0430\u0439"
    },
    radish: {
      id: "radish",
      name: "\u0420\u0435\u0434\u0438\u0441",
      cost: 9,
      water: 4,
      growTime: 12,
      reward: 27,
      oxygen: 4,
      color: 14896241,
      leaf: 5416282,
      desc: "\u0420\u0430\u0441\u0442\u0451\u0442 \u043E\u0447\u0435\u043D\u044C \u0431\u044B\u0441\u0442\u0440\u043E"
    },
    pepper: {
      id: "pepper",
      name: "\u041F\u0435\u0440\u0435\u0446",
      cost: 19,
      water: 8,
      growTime: 22,
      reward: 54,
      oxygen: 7,
      color: 14234677,
      leaf: 4102221,
      desc: "\u042F\u0440\u043A\u0438\u0439 \u0438 \u043F\u0438\u0442\u0430\u0442\u0435\u043B\u044C\u043D\u044B\u0439"
    },
    corn: {
      id: "corn",
      name: "\u041A\u0443\u043A\u0443\u0440\u0443\u0437\u0430",
      cost: 22,
      water: 10,
      growTime: 26,
      reward: 68,
      oxygen: 9,
      color: 16104760,
      leaf: 5085773,
      desc: "\u0412\u044B\u0441\u043E\u043A\u0438\u0439 \u0443\u0440\u043E\u0436\u0430\u0439"
    }
  };
  var CROP_LIST = Object.values(CROPS);

  // src/world/terrain.js
  var THREE = window.THREE;
  function hash(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return hash(xi, yi) * (1 - u) * (1 - v) + hash(xi + 1, yi) * u * (1 - v) + hash(xi, yi + 1) * (1 - u) * v + hash(xi + 1, yi + 1) * u * v;
  }
  function fbm(x, y) {
    return noise(x, y) * 0.6 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.12;
  }
  function createTerrain() {
    const size = 260;
    const seg = 110;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cA = new THREE.Color(COLORS.terrainA);
    const cB = new THREE.Color(COLORS.terrainB);
    const cC = new THREE.Color(COLORS.terrainC);
    const tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const d = Math.hypot(x, z);
      const flat = THREE.MathUtils.smoothstep(d, CONFIG.farmRadius * 0.9, CONFIG.farmRadius * 2.4);
      let h = (fbm(x * 0.03 + 10, z * 0.03 + 10) - 0.45) * 9 * flat;
      h += Math.max(0, fbm(x * 0.012, z * 0.012) - 0.55) * 16 * flat;
      const crater = Math.exp(-Math.pow((d - 62) / 9, 2)) * 3.2;
      h += crater;
      pos.setY(i, h);
      const n = fbm(x * 0.08 + 40, z * 0.08 + 40);
      tmp.copy(cB).lerp(cA, n).lerp(cC, Math.max(0, n - 0.62) * 1.4);
      tmp.offsetHSL(0, 0, h * 6e-3);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.name = "terrain";
    return mesh;
  }
  function createFarmPad() {
    const geo = new THREE.CircleGeometry(CONFIG.farmRadius, 48);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: COLORS.path, roughness: 1, flatShading: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.02;
    mesh.receiveShadow = true;
    mesh.name = "farmPad";
    return mesh;
  }
  function createRocks(count = 90) {
    const group = new THREE.Group();
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 10242604, roughness: 1, flatShading: true });
    const mat2 = new THREE.MeshStandardMaterial({ color: 8140834, roughness: 1, flatShading: true });
    const dummy = new THREE.Object3D();
    const rand = mulberry(1337);
    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = CONFIG.farmRadius + 4 + rand() * 70;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const s = 0.3 + rand() * 1.8;
      dummy.position.set(x, s * 0.25, z);
      dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      dummy.scale.set(s, s * (0.6 + rand() * 0.6), s);
      dummy.updateMatrix();
      const m = new THREE.Mesh(geo, rand() > 0.5 ? mat : mat2);
      m.matrix.copy(dummy.matrix);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }
    group.name = "rocks";
    return group;
  }
  function mulberry(seed) {
    let a = seed >>> 0;
    return function() {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // src/world/sky.js
  var THREE2 = window.THREE;
  var Sky = class {
    constructor(scene) {
      this.scene = scene;
      this.topColor = new THREE2.Color(COLORS.skyDay);
      this.bottomColor = new THREE2.Color(16769971);
      this.nightTop = new THREE2.Color(COLORS.skyNight);
      this.nightBottom = new THREE2.Color(4860474);
      const geo = new THREE2.SphereGeometry(400, 24, 16);
      const mat = new THREE2.ShaderMaterial({
        side: THREE2.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: this.topColor.clone() },
          bottom: { value: this.bottomColor.clone() }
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
        }`
      });
      this.dome = new THREE2.Mesh(geo, mat);
      this.dome.name = "skyDome";
      scene.add(this.dome);
      const starCount = 900;
      const starGeo = new THREE2.BufferGeometry();
      const starPos = new Float32Array(starCount * 3);
      const rand = mulberry2(42);
      for (let i = 0; i < starCount; i++) {
        const theta = rand() * Math.PI * 2;
        const phi = Math.acos(1 - rand() * 0.95);
        const r = 380;
        starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = r * Math.cos(phi) + 5;
        starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }
      starGeo.setAttribute("position", new THREE2.BufferAttribute(starPos, 3));
      this.stars = new THREE2.Points(starGeo, new THREE2.PointsMaterial({
        color: 16777215,
        size: 1.6,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0,
        fog: false
      }));
      scene.add(this.stars);
      this.sun = new THREE2.Mesh(
        new THREE2.SphereGeometry(9, 16, 16),
        new THREE2.MeshBasicMaterial({ color: 16773828, fog: false })
      );
      scene.add(this.sun);
      this.moon = new THREE2.Mesh(
        new THREE2.IcosahedronGeometry(4, 1),
        new THREE2.MeshStandardMaterial({ color: 12101786, roughness: 1, flatShading: true })
      );
      scene.add(this.moon);
      scene.fog = new THREE2.Fog(COLORS.fog, 60, 220);
    }
    // t: 0..1 — время суток (0 = рассвет). sunDir — направление на солнце.
    update(t, sunDir) {
      const day = THREE2.MathUtils.clamp(Math.sin(t * Math.PI * 2) * 1.6 + 0.35, 0, 1);
      const top = this.nightTop.clone().lerp(this.topColor, day);
      const bottom = this.nightBottom.clone().lerp(this.bottomColor, day);
      this.dome.material.uniforms.top.value.copy(top);
      this.dome.material.uniforms.bottom.value.copy(bottom);
      this.stars.material.opacity = (1 - day) * 0.95;
      this.scene.fog.color.copy(bottom).lerp(top, 0.35);
      this.sun.position.copy(sunDir).multiplyScalar(360);
      this.sun.material.color.setHSL(0.11, 0.7, 0.55 + day * 0.3);
      this.moon.position.set(-sunDir.x * 300, 140 + sunDir.y * 60, -sunDir.z * 300);
      this.moon.rotation.y += 6e-4;
      return day;
    }
  };
  function mulberry2(seed) {
    let a = seed >>> 0;
    return function() {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // src/world/props.js
  var THREE3 = window.THREE;
  var metal = () => new THREE3.MeshStandardMaterial({ color: COLORS.metal, roughness: 0.45, metalness: 0.35, flatShading: true });
  var metalDark = () => new THREE3.MeshStandardMaterial({ color: COLORS.metalDark, roughness: 0.6, metalness: 0.3, flatShading: true });
  var white = () => new THREE3.MeshStandardMaterial({ color: 15921386, roughness: 0.7, flatShading: true });
  var orange = () => new THREE3.MeshStandardMaterial({ color: COLORS.accent, roughness: 0.6, flatShading: true });
  function shadowed(mesh) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
  function createHabitat() {
    const g = new THREE3.Group();
    const body = shadowed(new THREE3.Mesh(new THREE3.CylinderGeometry(1.6, 1.6, 5.2, 12), white()));
    body.rotation.z = Math.PI / 2;
    body.position.y = 1.7;
    g.add(body);
    for (const s of [-1, 1]) {
      const cap = shadowed(new THREE3.Mesh(new THREE3.SphereGeometry(1.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), orange()));
      cap.rotation.z = s * Math.PI / 2;
      cap.position.set(s * 2.6, 1.7, 0);
      g.add(cap);
    }
    for (const x of [-1.8, 1.8]) {
      const leg = shadowed(new THREE3.Mesh(new THREE3.BoxGeometry(0.35, 1.1, 2.2), metalDark()));
      leg.position.set(x, 0.55, 0);
      g.add(leg);
    }
    const glow = new THREE3.MeshStandardMaterial({ color: 16771496, emissive: 16763230, emissiveIntensity: 1.6 });
    for (let i = -1; i <= 1; i++) {
      const win = new THREE3.Mesh(new THREE3.CircleGeometry(0.32, 12), glow);
      win.position.set(i * 1.4, 1.9, 1.61);
      g.add(win);
    }
    const pipe = shadowed(new THREE3.Mesh(new THREE3.CylinderGeometry(0.22, 0.22, 1.6, 8), metal()));
    pipe.position.set(-1.6, 3.4, 0);
    g.add(pipe);
    g.name = "habitat";
    return g;
  }
  function createSolarPanels() {
    const g = new THREE3.Group();
    const panelMat = new THREE3.MeshStandardMaterial({ color: COLORS.solar, roughness: 0.25, metalness: 0.6, flatShading: true });
    const panel = shadowed(new THREE3.Mesh(new THREE3.BoxGeometry(3.4, 0.12, 2), panelMat));
    panel.rotation.x = -0.5;
    panel.position.y = 1.1;
    g.add(panel);
    const pole = shadowed(new THREE3.Mesh(new THREE3.CylinderGeometry(0.09, 0.09, 1.1, 6), metalDark()));
    pole.position.y = 0.55;
    g.add(pole);
    const leg = shadowed(new THREE3.Mesh(new THREE3.BoxGeometry(2.7, 0.1, 0.12), metalDark()));
    leg.position.y = 0.1;
    g.add(leg);
    g.name = "solar-panel";
    return g;
  }
  function createWaterExtractor() {
    const g = new THREE3.Group();
    const tank = shadowed(new THREE3.Mesh(new THREE3.CylinderGeometry(0.65, 0.8, 1.45, 8), white()));
    tank.position.y = 0.85;
    g.add(tank);
    const top = shadowed(new THREE3.Mesh(new THREE3.CylinderGeometry(0.5, 0.65, 0.2, 8), orange()));
    top.position.y = 1.67;
    g.add(top);
    const pipe = shadowed(new THREE3.Mesh(new THREE3.CylinderGeometry(0.12, 0.12, 1.1, 6), metalDark()));
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0.8, 0.55, 0);
    g.add(pipe);
    const indicator = new THREE3.Mesh(new THREE3.SphereGeometry(0.13, 8, 6), new THREE3.MeshStandardMaterial({ color: 6219729, emissive: 2276256, emissiveIntensity: 1.3 }));
    indicator.position.set(0, 1.1, 0.72);
    g.add(indicator);
    g.name = "water-extractor";
    return g;
  }
  function createAntenna() {
    const g = new THREE3.Group();
    const mast = shadowed(new THREE3.Mesh(new THREE3.CylinderGeometry(0.12, 0.2, 6, 8), metal()));
    mast.position.y = 3;
    g.add(mast);
    const dish = shadowed(new THREE3.Mesh(new THREE3.SphereGeometry(1.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 3), white()));
    dish.rotation.x = Math.PI * 0.75;
    dish.position.y = 6.2;
    g.add(dish);
    const tip = new THREE3.Mesh(
      new THREE3.SphereGeometry(0.18, 8, 8),
      new THREE3.MeshStandardMaterial({ color: 6750156, emissive: 2293674, emissiveIntensity: 2 })
    );
    tip.position.y = 6.4;
    tip.name = "antennaTip";
    g.add(tip);
    g.name = "antenna";
    return g;
  }
  function createRover() {
    const g = new THREE3.Group();
    const body = shadowed(new THREE3.Mesh(new THREE3.BoxGeometry(1.7, 0.55, 1.1), orange()));
    body.position.y = 0.75;
    g.add(body);
    const deck = shadowed(new THREE3.Mesh(new THREE3.BoxGeometry(1.2, 0.3, 0.9), metalDark()));
    deck.position.y = 1.15;
    g.add(deck);
    const mast = shadowed(new THREE3.Mesh(new THREE3.CylinderGeometry(0.05, 0.05, 0.9, 6), metal()));
    mast.position.set(0.6, 1.6, 0);
    g.add(mast);
    const cam = shadowed(new THREE3.Mesh(new THREE3.BoxGeometry(0.34, 0.2, 0.2), metalDark()));
    cam.position.set(0.6, 2.05, 0);
    g.add(cam);
    const wheelGeo = new THREE3.CylinderGeometry(0.34, 0.34, 0.22, 10);
    const wheelMat = metalDark();
    for (const [x, z] of [[-0.65, 0.55], [0, 0.55], [0.65, 0.55], [-0.65, -0.55], [0, -0.55], [0.65, -0.55]]) {
      const w = shadowed(new THREE3.Mesh(wheelGeo, wheelMat));
      w.rotation.x = Math.PI / 2;
      w.position.set(x, 0.34, z);
      g.add(w);
    }
    g.name = "rover";
    return g;
  }
  function createFlag() {
    const g = new THREE3.Group();
    const pole = shadowed(new THREE3.Mesh(new THREE3.CylinderGeometry(0.05, 0.05, 3.4, 6), metal()));
    pole.position.y = 1.7;
    g.add(pole);
    const flag = new THREE3.Mesh(
      new THREE3.PlaneGeometry(1.5, 0.9, 6, 1),
      new THREE3.MeshStandardMaterial({ color: 16733491, side: THREE3.DoubleSide, flatShading: true })
    );
    flag.position.set(0.78, 3, 0);
    flag.name = "flag";
    g.add(flag);
    g.userData.flag = flag;
    g.name = "flag";
    return g;
  }
  function createLamps() {
    const g = new THREE3.Group();
    const poleMat = metalDark();
    const bulbMat = new THREE3.MeshStandardMaterial({ color: 16774084, emissive: 16768906, emissiveIntensity: 0 });
    g.userData.bulbMat = bulbMat;
    const positions = [[-9, -9], [9, -9], [-9, 9], [9, 9], [0, -12], [0, 12]];
    for (const [x, z] of positions) {
      const pole = shadowed(new THREE3.Mesh(new THREE3.CylinderGeometry(0.07, 0.09, 2.6, 6), poleMat));
      pole.position.set(x, 1.3, z);
      g.add(pole);
      const bulb = new THREE3.Mesh(new THREE3.SphereGeometry(0.22, 10, 10), bulbMat);
      bulb.position.set(x, 2.7, z);
      g.add(bulb);
    }
    g.name = "lamps";
    return g;
  }
  function createCrates() {
    const g = new THREE3.Group();
    const mat = new THREE3.MeshStandardMaterial({ color: 11565631, roughness: 0.9, flatShading: true });
    const mat2 = new THREE3.MeshStandardMaterial({ color: 9067051, roughness: 0.9, flatShading: true });
    const spots = [[-6.5, 5.5, 0.4], [-5.6, 6.2, 0.9], [-6.1, 5.4, 1.5], [7.2, -4.5, 0.2], [7.9, -5.2, 0.7]];
    for (const [x, z, r] of spots) {
      const c = shadowed(new THREE3.Mesh(new THREE3.BoxGeometry(0.9, 0.9, 0.9), Math.random() > 0.5 ? mat : mat2));
      c.position.set(x, 0.45, z);
      c.rotation.y = r;
      g.add(c);
    }
    g.name = "crates";
    return g;
  }
  function createDust(count) {
    const geo = new THREE3.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 90;
      pos[i * 3 + 1] = Math.random() * 9 + 0.3;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 90;
      seed[i] = Math.random() * Math.PI * 2;
    }
    geo.setAttribute("position", new THREE3.BufferAttribute(pos, 3));
    const mat = new THREE3.PointsMaterial({ color: 16763296, size: 0.14, transparent: true, opacity: 0.55, depthWrite: false });
    const points = new THREE3.Points(geo, mat);
    points.name = "dust";
    points.userData = { seed, base: pos.slice() };
    return points;
  }
  function updateDust(points, t) {
    const pos = points.geometry.attributes.position;
    const { seed, base } = points.userData;
    for (let i = 0; i < seed.length; i++) {
      pos.array[i * 3] = base[i * 3] + Math.sin(t * 0.12 + seed[i]) * 3 + t * 0.35 % 90 - 45;
      pos.array[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.4 + seed[i] * 2) * 0.5;
      pos.array[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.1 + seed[i]) * 3;
    }
    pos.needsUpdate = true;
  }

  // src/world/farm.js
  var THREE4 = window.THREE;
  var soilMat = new THREE4.MeshStandardMaterial({ color: COLORS.soil, roughness: 1, flatShading: true });
  var soilWetMat = new THREE4.MeshStandardMaterial({ color: COLORS.soilWet, roughness: 1, flatShading: true });
  var stemMat = new THREE4.MeshStandardMaterial({ color: 5016122, roughness: 0.9, flatShading: true });
  var Plot = class {
    constructor(index, x, z, size) {
      this.index = index;
      this.x = x;
      this.z = z;
      this.size = size;
      this.state = "empty";
      this.cropId = null;
      this.progress = 0;
      this.hasGreenhouse = false;
      this.greenhouseGroup = null;
      this.group = new THREE4.Group();
      this.group.position.set(x, 0, z);
      this.soil = new THREE4.Mesh(new THREE4.BoxGeometry(size, 0.32, size), soilMat);
      this.soil.position.y = 0.16;
      this.soil.receiveShadow = true;
      this.soil.castShadow = true;
      this.soil.userData.plot = this;
      this.group.add(this.soil);
      const edgeMat = new THREE4.MeshStandardMaterial({ color: 9067060, roughness: 1, flatShading: true });
      const t = 0.12, h = 0.42;
      const mk = (w, d, px, pz) => {
        const m = new THREE4.Mesh(new THREE4.BoxGeometry(w, h, d), edgeMat);
        m.position.set(px, h / 2, pz);
        m.castShadow = true;
        m.receiveShadow = true;
        this.group.add(m);
      };
      mk(size + t, t, 0, -size / 2);
      mk(size + t, t, 0, size / 2);
      mk(t, size, -size / 2, 0);
      mk(t, size, size / 2, 0);
      this.highlight = new THREE4.Mesh(
        new THREE4.BoxGeometry(size + 0.25, 0.06, size + 0.25),
        new THREE4.MeshBasicMaterial({ color: 16761707, transparent: true, opacity: 0, depthWrite: false })
      );
      this.highlight.position.y = 0.36;
      this.group.add(this.highlight);
      this.readyMark = new THREE4.Mesh(
        new THREE4.OctahedronGeometry(0.22, 0),
        new THREE4.MeshStandardMaterial({ color: 16769126, emissive: 16755200, emissiveIntensity: 1.4, flatShading: true })
      );
      this.readyMark.position.y = 1.6;
      this.readyMark.visible = false;
      this.group.add(this.readyMark);
      this.cropGroup = null;
    }
    buildGreenhouse() {
      if (this.hasGreenhouse) return false;
      this.hasGreenhouse = true;
      const shell = new THREE4.Group();
      const domeMat = new THREE4.MeshPhysicalMaterial({
        color: 11135231,
        transparent: true,
        opacity: 0.18,
        roughness: 0.2,
        metalness: 0,
        side: THREE4.DoubleSide,
        depthWrite: false
      });
      const radius = this.size * 0.66;
      const dome = new THREE4.Mesh(new THREE4.SphereGeometry(radius, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
      dome.position.y = 0.3;
      shell.add(dome);
      const ring = new THREE4.Mesh(
        new THREE4.TorusGeometry(radius, 0.045, 5, 20),
        new THREE4.MeshStandardMaterial({ color: 10279658, metalness: 0.35, roughness: 0.35 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.34;
      shell.add(ring);
      const ribMat = new THREE4.MeshStandardMaterial({ color: 10279658, metalness: 0.25, roughness: 0.4 });
      for (let i = 0; i < 4; i++) {
        const rib = new THREE4.Mesh(new THREE4.TorusGeometry(radius, 0.025, 4, 16, Math.PI), ribMat);
        rib.rotation.set(0, i * Math.PI / 4, 0);
        rib.position.y = 0.3;
        shell.add(rib);
      }
      shell.name = `greenhouse-${this.index}`;
      this.greenhouseGroup = shell;
      this.group.add(shell);
      return true;
    }
    plant(cropId) {
      this.cropId = cropId;
      this.state = "growing";
      this.progress = 0;
      this.soil.material = soilWetMat;
      this.buildCrop();
    }
    buildCrop() {
      if (this.cropGroup) this.group.remove(this.cropGroup);
      const crop = CROPS[this.cropId];
      const g = new THREE4.Group();
      const fruitMat = new THREE4.MeshStandardMaterial({ color: crop.color, roughness: 0.55, flatShading: true });
      const leafMat = new THREE4.MeshStandardMaterial({ color: crop.leaf, roughness: 0.9, flatShading: true });
      const add = (mesh, x, y, z, s = 1) => {
        mesh.position.set(x, y, z);
        mesh.scale.setScalar(s);
        mesh.castShadow = true;
        g.add(mesh);
        return mesh;
      };
      if (this.cropId === "potato") {
        add(new THREE4.Mesh(new THREE4.ConeGeometry(0.55, 0.7, 7), leafMat), 0, 0.55, 0);
        add(new THREE4.Mesh(new THREE4.SphereGeometry(0.2, 8, 6), fruitMat), 0.35, 0.4, 0.2, 0.9);
        add(new THREE4.Mesh(new THREE4.SphereGeometry(0.17, 8, 6), fruitMat), -0.3, 0.38, -0.15, 0.8);
        add(new THREE4.Mesh(new THREE4.SphereGeometry(0.15, 8, 6), fruitMat), 0.1, 0.36, -0.35, 0.75);
      } else if (this.cropId === "tomato") {
        add(new THREE4.Mesh(new THREE4.CylinderGeometry(0.06, 0.09, 1, 6), stemMat), 0, 0.8, 0);
        add(new THREE4.Mesh(new THREE4.ConeGeometry(0.5, 0.55, 7), leafMat), 0, 1.25, 0);
        add(new THREE4.Mesh(new THREE4.SphereGeometry(0.24, 10, 8), fruitMat), 0.4, 0.85, 0.15);
        add(new THREE4.Mesh(new THREE4.SphereGeometry(0.22, 10, 8), fruitMat), -0.38, 0.7, 0.2);
        add(new THREE4.Mesh(new THREE4.SphereGeometry(0.2, 10, 8), fruitMat), 0.05, 0.6, -0.4);
      } else if (this.cropId === "pumpkin") {
        const pumpkin = add(new THREE4.Mesh(new THREE4.SphereGeometry(0.56, 10, 8), fruitMat), 0, 0.58, 0);
        pumpkin.scale.set(1, 0.82, 1);
        add(new THREE4.Mesh(new THREE4.CylinderGeometry(0.08, 0.12, 0.32, 6), stemMat), 0, 1.08, 0);
        add(new THREE4.Mesh(new THREE4.TorusGeometry(0.52, 0.055, 6, 12), leafMat), 0.48, 0.32, 0.34);
      } else if (this.cropId === "carrot") {
        const root = add(new THREE4.Mesh(new THREE4.ConeGeometry(0.43, 1.35, 7), fruitMat), 0, 0.96, 0);
        root.rotation.z = Math.PI;
        for (const [x, z, rz] of [[-0.2, 0, -0.35], [0, -0.08, 0], [0.2, 0.02, 0.35], [-0.08, 0.12, -0.15]]) {
          const leaf = add(new THREE4.Mesh(new THREE4.ConeGeometry(0.16, 0.85, 5), leafMat), x, 1.72, z, 0.8);
          leaf.rotation.z = rz;
        }
      } else if (this.cropId === "radish") {
        const bulb = add(new THREE4.Mesh(new THREE4.SphereGeometry(0.48, 9, 7), fruitMat), 0, 0.61, 0);
        bulb.scale.set(0.95, 0.82, 0.9);
        const tip = add(new THREE4.Mesh(new THREE4.ConeGeometry(0.19, 0.42, 7), new THREE4.MeshStandardMaterial({ color: 16770515, roughness: 0.7 })), 0, 0.22, 0);
        tip.rotation.z = Math.PI;
        for (const [x, z, rz] of [[-0.25, 0, -0.55], [-0.08, -0.1, -0.12], [0.16, 0.08, 0.42], [0.28, -0.02, 0.68]]) {
          const leaf = add(new THREE4.Mesh(new THREE4.ConeGeometry(0.19, 0.82, 5), leafMat), x, 1.45, z, 0.85);
          leaf.rotation.z = rz;
        }
      } else if (this.cropId === "pepper") {
        const body = add(new THREE4.Mesh(new THREE4.SphereGeometry(0.42, 9, 8), fruitMat), 0, 0.82, 0);
        body.scale.set(1.05, 1.35, 0.92);
        for (const x of [-0.22, 0.22]) {
          const lobe = add(new THREE4.Mesh(new THREE4.SphereGeometry(0.28, 8, 7), fruitMat), x, 0.72, 0.02, 1);
          lobe.scale.set(0.8, 1.2, 0.8);
        }
        add(new THREE4.Mesh(new THREE4.CylinderGeometry(0.055, 0.09, 0.32, 6), stemMat), 0, 1.42, 0);
        add(new THREE4.Mesh(new THREE4.ConeGeometry(0.28, 0.18, 6), leafMat), 0, 1.42, 0);
      } else if (this.cropId === "corn") {
        add(new THREE4.Mesh(new THREE4.CylinderGeometry(0.055, 0.075, 1.75, 6), stemMat), 0, 1.05, 0);
        const cob = add(new THREE4.Mesh(new THREE4.CylinderGeometry(0.25, 0.2, 1.05, 8), fruitMat), 0.22, 0.98, 0.12);
        cob.rotation.z = -0.28;
        for (let row = 0; row < 3; row++) {
          for (let k = 0; k < 4; k++) {
            const bead = new THREE4.Mesh(new THREE4.SphereGeometry(0.07, 6, 5), new THREE4.MeshStandardMaterial({ color: 16768104, roughness: 0.48 }));
            const a = row / 3 * Math.PI * 2;
            bead.position.set(0.22 + Math.cos(a) * 0.22, 0.62 + k * 0.23, 0.12 + Math.sin(a) * 0.18);
            g.add(bead);
          }
        }
        for (const [x, z, rz] of [[-0.34, 0, -0.8], [0.28, 0.12, 0.8], [-0.1, -0.25, -0.3]]) {
          const leaf = add(new THREE4.Mesh(new THREE4.ConeGeometry(0.2, 1.3, 5), leafMat), x, 0.9, z, 0.75);
          leaf.rotation.z = rz;
        }
      }
      this.cropGroup = g;
      this.group.add(g);
      this.updateVisual(0);
    }
    update(dt, growSpeed = 1) {
      if (this.state === "growing") {
        const crop = CROPS[this.cropId];
        this.progress = Math.min(1, this.progress + dt * growSpeed / crop.growTime);
        if (this.progress >= 1) {
          this.state = "ready";
          this.readyMark.visible = true;
        }
        this.updateVisual(this.progress);
      }
      if (this.readyMark.visible) {
        this.readyMark.rotation.y += dt * 3;
        this.readyMark.position.y = 1.6 + Math.sin(performance.now() * 4e-3 + this.index) * 0.12;
      }
    }
    updateVisual(p) {
      if (!this.cropGroup) return;
      const s = 0.15 + p * 0.85;
      this.cropGroup.scale.setScalar(s);
      this.cropGroup.visible = p > 0.02;
    }
    harvest() {
      const crop = CROPS[this.cropId];
      this.state = "empty";
      this.cropId = null;
      this.progress = 0;
      this.soil.material = soilMat;
      this.readyMark.visible = false;
      if (this.cropGroup) {
        this.group.remove(this.cropGroup);
        this.cropGroup = null;
      }
      return crop;
    }
    setHighlight(on) {
      this.highlight.material.opacity = on ? 0.45 : 0;
    }
    describe() {
      if (this.state === "empty") return this.hasGreenhouse ? "\u0422\u0435\u043F\u043B\u0438\u0446\u0430 \u0433\u043E\u0442\u043E\u0432\u0430 \u2014 \u0432\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043A\u0443\u043B\u044C\u0442\u0443\u0440\u0443 \u0438 \u043A\u043B\u0438\u043A\u043D\u0438\u0442\u0435, \u0447\u0442\u043E\u0431\u044B \u043F\u043E\u0441\u0430\u0434\u0438\u0442\u044C" : "\u041D\u0430 \u044F\u0447\u0435\u0439\u043A\u0435 \u043D\u0435\u0442 \u0442\u0435\u043F\u043B\u0438\u0446\u044B \u2014 \u0432\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \xAB\u0422\u0435\u043F\u043B\u0438\u0446\u0430\xBB \u0438 \u043A\u043B\u0438\u043A\u043D\u0438\u0442\u0435 \u0441\u044E\u0434\u0430";
      const crop = CROPS[this.cropId];
      if (this.state === "growing") {
        const pct = Math.round(this.progress * 100);
        return `<strong><img class="tooltip-crop-icon" src="./assets/crops/${crop.id}.svg" alt="">${crop.name}</strong> \xB7 \u0440\u0430\u0441\u0442\u0451\u0442\u2026 ${pct}%`;
      }
      return `<strong><img class="tooltip-crop-icon" src="./assets/crops/${crop.id}.svg" alt="">${crop.name}</strong> \u0433\u043E\u0442\u043E\u0432 \u043A \u0441\u0431\u043E\u0440\u0443! \u041A\u043B\u0438\u043A\u043D\u0438\u0442\u0435`;
    }
  };
  var Farm = class {
    constructor(scene) {
      this.plots = [];
      const n = CONFIG.gridSize;
      const step = CONFIG.plotSize + CONFIG.plotGap;
      const half = (n - 1) * step / 2;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const plot = new Plot(i * n + j, i * step - half, j * step - half, CONFIG.plotSize);
          this.plots.push(plot);
          scene.add(plot.group);
        }
      }
      this.group = new THREE4.Group();
    }
    update(dt, growSpeed) {
      for (const p of this.plots) p.update(dt, growSpeed);
    }
    plotAt(object) {
      let o = object;
      while (o) {
        if (o.userData && o.userData.plot) return o.userData.plot;
        o = o.parent;
      }
      return null;
    }
  };

  // src/ui/HUD.js
  var HUD = class {
    constructor(game) {
      this.game = game;
      this.el = {
        credits: document.getElementById("res-credits"),
        water: document.getElementById("res-water"),
        energy: document.getElementById("res-energy"),
        oxygen: document.getElementById("res-oxygen"),
        day: document.getElementById("res-day"),
        tooltip: document.getElementById("tooltip"),
        cards: document.getElementById("crop-cards"),
        toasts: document.getElementById("toasts"),
        help: document.getElementById("help"),
        pauseBtn: document.getElementById("btn-pause"),
        speedBtn: document.getElementById("btn-speed")
      };
      this.buildCards();
      this.bindButtons();
      this.refresh();
    }
    buildCards() {
      this.el.cards.innerHTML = "";
      for (const crop of CROP_LIST) {
        const btn = document.createElement("button");
        btn.className = "crop-card" + (crop.id === this.game.selectedCrop ? " selected" : "");
        btn.dataset.crop = crop.id;
        btn.innerHTML = `
        <img class="crop-art" src="./assets/crops/${crop.id}.svg" alt="${crop.name}" />
        <span class="crop-info">
          <span class="name">${crop.name}</span>
          <span class="meta">${crop.desc}</span>
          <span class="meta crop-cost"><img src="./assets/icons/coin.svg" alt="">${crop.cost}<img src="./assets/icons/water.svg" alt="">${crop.water} \u2192 +${crop.reward}<img src="./assets/icons/coin.svg" alt=""></span>
          <span class="stock-label">\u0421\u043A\u043B\u0430\u0434: <b data-stock="${crop.id}">0</b></span>
        </span>`;
        btn.addEventListener("click", () => {
          this.game.selectedCrop = crop.id;
          this.el.cards.querySelectorAll(".crop-card").forEach((c) => c.classList.toggle("selected", c.dataset.crop === crop.id));
        });
        this.el.cards.appendChild(btn);
      }
    }
    bindButtons() {
      this.el.pauseBtn.addEventListener("click", () => {
        this.game.paused = !this.game.paused;
        this.el.pauseBtn.classList.toggle("is-paused", this.game.paused);
        this.toast(this.game.paused ? "\u041F\u0430\u0443\u0437\u0430" : "\u041F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0435\u043C");
      });
      this.el.speedBtn.addEventListener("click", () => {
        this.game.speed = this.game.speed === 1 ? 2 : this.game.speed === 2 ? 4 : 1;
        this.el.speedBtn.textContent = this.game.speed + "\xD7";
      });
      document.getElementById("btn-help").addEventListener("click", () => this.el.help.classList.remove("hidden"));
      document.getElementById("btn-close-help").addEventListener("click", () => this.el.help.classList.add("hidden"));
      this.el.help.addEventListener("click", (e) => {
        if (e.target === this.el.help) this.el.help.classList.add("hidden");
      });
      document.querySelectorAll(".build-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const building = btn.dataset.build;
          if (building === "greenhouse") {
            this.game.buildMode = this.game.buildMode === building ? null : building;
            this.toast(this.game.buildMode ? "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u044F\u0447\u0435\u0439\u043A\u0443 \u0434\u043B\u044F \u043D\u043E\u0432\u043E\u0439 \u0442\u0435\u043F\u043B\u0438\u0446\u044B" : "\u0421\u0442\u0440\u043E\u0438\u0442\u0435\u043B\u044C\u0441\u0442\u0432\u043E \u043E\u0442\u043C\u0435\u043D\u0435\u043D\u043E");
            this.refresh();
          } else {
            this.game.purchase(building);
          }
        });
      });
    }
    refresh() {
      const g = this.game;
      this.el.credits.textContent = Math.floor(g.credits);
      this.el.water.textContent = Math.floor(g.water);
      this.el.energy.textContent = `${Math.floor(g.energy)}/${CONFIG.energyCapacity}`;
      this.el.oxygen.textContent = Math.floor(g.oxygen);
      this.el.day.textContent = `\u0414\u0435\u043D\u044C ${g.day}`;
      document.querySelectorAll("[data-stock]").forEach((stock) => {
        stock.textContent = g.inventory[stock.dataset.stock] ?? 0;
      });
      const costs = CONFIG.buildingCosts;
      const solarCost = Math.round(costs.solar * (1 + g.solarCount * 0.45));
      const extractorCost = Math.round(costs.extractor * (1 + g.extractorCount * 0.45));
      document.querySelectorAll(".build-btn").forEach((btn) => {
        const kind = btn.dataset.build;
        const cost = kind === "greenhouse" ? costs.greenhouse : kind === "solar" ? solarCost : extractorCost;
        const label = btn.querySelector("b");
        if (label) label.innerHTML = `<img src="./assets/icons/coin.svg" alt="">${cost}`;
        btn.classList.toggle("selected", g.buildMode === kind);
        btn.classList.toggle("disabled", g.credits < cost);
      });
      const sunlight = CONFIG.solarNightOutput + (CONFIG.solarDayOutput - CONFIG.solarNightOutput) * g.daylight;
      const greenhouses = g.farm.plots.filter((plot) => plot.hasGreenhouse).length;
      const hint = document.getElementById("economy-hint");
      hint.innerHTML = `<img class="hint-icon" src="./assets/icons/sun.svg" alt=""> ${g.solarCount} \u043F\u0430\u043D. \xB7 <img class="hint-icon" src="./assets/icons/energy.svg" alt=""> ${sunlight.toFixed(1)}/\u0441<br><img class="hint-icon" src="./assets/icons/water.svg" alt=""> ${g.extractorCount} \u0434\u043E\u0431\u044B\u0442. \xB7 ${greenhouses} \u0442\u0435\u043F\u043B\u0438\u0446 \xB7 \u043D\u043E\u0447\u044C\u044E \u0440\u043E\u0441\u0442 \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u0435\u0435`;
      this.el.cards.querySelectorAll(".crop-card").forEach((card) => {
        const crop = CROPS[card.dataset.crop];
        card.classList.toggle("disabled", g.credits < crop.cost || g.water < crop.water);
      });
    }
    refreshThrottled() {
      const now = performance.now();
      if (!this._lastRefresh || now - this._lastRefresh > 200) {
        this._lastRefresh = now;
        this.refresh();
      }
    }
    updateTooltip(plot, mouse) {
      if (!plot || !mouse) {
        this.el.tooltip.classList.add("hidden");
        return;
      }
      this.el.tooltip.innerHTML = plot.describe();
      this.el.tooltip.style.left = mouse.x + "px";
      this.el.tooltip.style.top = mouse.y + "px";
      this.el.tooltip.classList.remove("hidden");
    }
    toast(text, kind = "") {
      const t = document.createElement("div");
      t.className = "toast " + kind;
      t.textContent = text;
      this.el.toasts.appendChild(t);
      setTimeout(() => {
        t.style.opacity = "0";
        t.style.transition = "opacity .4s";
      }, 2200);
      setTimeout(() => t.remove(), 2700);
    }
    bump(id) {
      const map = { credits: this.el.credits, water: this.el.water, oxygen: this.el.oxygen };
      const el = map[id];
      if (!el) return;
      el.closest(".res").classList.remove("bump");
      void el.offsetWidth;
      el.closest(".res").classList.add("bump");
    }
  };

  // src/game/Game.js
  var THREE5 = window.THREE;
  var { OrbitControls } = window;
  var Game = class {
    constructor(canvas2) {
      this.canvas = canvas2;
      const gl = canvas2.getContext("webgl", {
        antialias: true,
        alpha: false,
        powerPreference: "high-performance"
      }) || canvas2.getContext("experimental-webgl");
      if (!gl) throw new Error("WebGL 1 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D");
      this.renderer = new THREE5.WebGL1Renderer({ canvas: canvas2, context: gl, antialias: true });
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE5.PCFShadowMap;
      this.renderer.toneMapping = THREE5.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.05;
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      this.scene = new THREE5.Scene();
      this.camera = new THREE5.PerspectiveCamera(50, 1, 0.1, 900);
      this.camera.position.set(...CONFIG.cameraStart);
      this.controls = new OrbitControls(this.camera, canvas2);
      this.controls.target.set(...CONFIG.cameraTarget);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.06;
      this.controls.minDistance = CONFIG.cameraMinDistance;
      this.controls.maxDistance = CONFIG.cameraMaxDistance;
      this.controls.maxPolarAngle = CONFIG.cameraMaxPolarAngle;
      this.sunLight = new THREE5.DirectionalLight(16769203, CONFIG.sunIntensity);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(CONFIG.shadowMapSize, CONFIG.shadowMapSize);
      const sc = 34;
      this.sunLight.shadow.camera.left = -sc;
      this.sunLight.shadow.camera.right = sc;
      this.sunLight.shadow.camera.top = sc;
      this.sunLight.shadow.camera.bottom = -sc;
      this.sunLight.shadow.camera.near = 1;
      this.sunLight.shadow.camera.far = 160;
      this.sunLight.shadow.bias = -6e-4;
      this.scene.add(this.sunLight, this.sunLight.target);
      this.hemi = new THREE5.HemisphereLight(16767408, 5907475, CONFIG.hemiIntensity);
      this.scene.add(this.hemi);
      this.ambient = new THREE5.AmbientLight(6307888, 0.35);
      this.scene.add(this.ambient);
      this.sky = new Sky(this.scene);
      this.scene.add(createTerrain());
      this.scene.add(createFarmPad());
      this.scene.add(createRocks());
      const habitat = createHabitat();
      habitat.position.set(-19, 0, -8);
      habitat.rotation.y = 0.6;
      this.scene.add(habitat);
      this.solarUnits = [];
      this.extractorUnits = [];
      this.addSolarUnit();
      this.addExtractorUnit();
      const antenna = createAntenna();
      antenna.position.set(14, 0, 10);
      this.scene.add(antenna);
      const rover = createRover();
      rover.position.set(-11, 0, 13);
      rover.rotation.y = 1.2;
      this.scene.add(rover);
      this.rover = rover;
      const flag = createFlag();
      flag.position.set(5.5, 0, -6.5);
      this.scene.add(flag);
      this.flag = flag.userData.flag;
      this.lamps = createLamps();
      this.scene.add(this.lamps);
      this.scene.add(createCrates());
      this.dust = createDust(CONFIG.dustCount);
      this.scene.add(this.dust);
      this.farm = new Farm(this.scene);
      this.credits = CONFIG.startCredits;
      this.water = CONFIG.startWater;
      this.energy = CONFIG.startEnergy;
      this.oxygen = 0;
      this.inventory = Object.fromEntries(CROP_LIST.map((crop) => [crop.id, 0]));
      this.solarCount = 1;
      this.extractorCount = 1;
      this.buildMode = null;
      this.daylight = 0.5;
      this.day = 1;
      this.timeOfDay = 0.28;
      this.speed = 1;
      this.paused = false;
      this.selectedCrop = "potato";
      this.harvested = 0;
      this.hud = new HUD(this);
      this.bindInput();
      this.resize();
      addEventListener("resize", () => this.resize());
      this.clock = new THREE5.Clock();
      this.elapsed = 0;
      this.renderer.setAnimationLoop(() => this.tick());
    }
    addSolarUnit() {
      const unit = createSolarPanels();
      const i = this.solarUnits.length;
      const positions = [[13, -8], [19, -8], [20, -17], [10, -18], [25, -13]];
      const [x, z] = positions[i] || [16 + i % 3 * 4, -14 - Math.floor(i / 3) * 4];
      unit.position.set(x, 0, z);
      unit.rotation.y = -0.4;
      this.solarUnits.push(unit);
      this.scene.add(unit);
    }
    addExtractorUnit() {
      const unit = createWaterExtractor();
      const i = this.extractorUnits.length;
      unit.position.set(-15 - i % 3 * 2.2, 0, 10 + Math.floor(i / 3) * 2.4);
      unit.rotation.y = i * 0.45;
      this.extractorUnits.push(unit);
      this.scene.add(unit);
    }
    purchase(building, plot = null) {
      const base = CONFIG.buildingCosts[building];
      const count = building === "solar" ? this.solarCount : building === "extractor" ? this.extractorCount : 0;
      const cost = Math.round(base * (building === "greenhouse" ? 1 : 1 + count * 0.45));
      if (building === "greenhouse" && (!plot || plot.hasGreenhouse)) {
        this.hud.toast(plot?.hasGreenhouse ? "\u041D\u0430 \u044D\u0442\u043E\u0439 \u044F\u0447\u0435\u0439\u043A\u0435 \u0443\u0436\u0435 \u0435\u0441\u0442\u044C \u0442\u0435\u043F\u043B\u0438\u0446\u0430" : "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0441\u0432\u043E\u0431\u043E\u0434\u043D\u0443\u044E \u044F\u0447\u0435\u0439\u043A\u0443", "bad");
        return false;
      }
      if (this.credits < cost) {
        this.hud.toast(`\u041D\u0443\u0436\u043D\u043E \u0435\u0449\u0451 ${cost - this.credits} \u043A\u0440\u0435\u0434\u0438\u0442\u043E\u0432`, "bad");
        return false;
      }
      this.credits -= cost;
      if (building === "greenhouse") {
        plot.buildGreenhouse();
        this.hud.toast(`\u0422\u0435\u043F\u043B\u0438\u0446\u0430 \u043F\u043E\u0441\u0442\u0440\u043E\u0435\u043D\u0430 \xB7 \u0440\u0430\u0441\u0445\u043E\u0434 ${CONFIG.greenhouseEnergyUse.toFixed(2)} \u044D\u043D\u0435\u0440\u0433\u0438\u0438/\u0441`, "good");
        this.buildMode = null;
      } else if (building === "solar") {
        this.solarCount++;
        this.addSolarUnit();
        this.hud.toast("\u0421\u043E\u043B\u043D\u0435\u0447\u043D\u0430\u044F \u043F\u0430\u043D\u0435\u043B\u044C \u0434\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u0430", "good");
      } else {
        this.extractorCount++;
        this.addExtractorUnit();
        this.hud.toast("\u0414\u043E\u0431\u044B\u0442\u0447\u0438\u043A \u0432\u043E\u0434\u044B \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D", "good");
      }
      this.hud.refresh();
      return true;
    }
    resize() {
      const w = innerWidth, h = innerHeight;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    bindInput() {
      this.raycaster = new THREE5.Raycaster();
      this.pointer = new THREE5.Vector2();
      this.hovered = null;
      let downPos = null;
      this.canvas.addEventListener("pointermove", (e) => {
        this.pointer.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
        this.mouseClient = { x: e.clientX, y: e.clientY };
      });
      this.canvas.addEventListener("pointerdown", (e) => {
        downPos = { x: e.clientX, y: e.clientY };
      });
      this.canvas.addEventListener("pointerup", (e) => {
        if (!downPos) return;
        const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
        downPos = null;
        if (moved > 6) return;
        this.handleClick(e);
      });
    }
    pickPlot() {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.farm.plots.map((p) => p.soil), false);
      return hits.length ? hits[0].object.userData.plot : null;
    }
    handleClick(e) {
      this.pointer.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      const plot = this.pickPlot();
      if (!plot) return;
      if (this.buildMode === "greenhouse") {
        this.purchase("greenhouse", plot);
        return;
      }
      if (plot.state === "ready") this.harvest(plot);
      else if (plot.state === "empty") this.plant(plot);
      else this.hud.toast(`${CROPS[plot.cropId].name} \u0440\u0430\u0441\u0442\u0451\u0442\u2026 ${Math.round(plot.progress * 100)}%`);
    }
    plant(plot) {
      if (!plot.hasGreenhouse) {
        this.hud.toast("\u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u043F\u043E\u0441\u0442\u0440\u043E\u0439\u0442\u0435 \u0442\u0435\u043F\u043B\u0438\u0446\u0443 \u043D\u0430 \u044D\u0442\u043E\u0439 \u044F\u0447\u0435\u0439\u043A\u0435 \u25C9", "bad");
        return;
      }
      const crop = CROPS[this.selectedCrop];
      if (this.credits < crop.cost) {
        this.hud.toast("\u041D\u0435 \u0445\u0432\u0430\u0442\u0430\u0435\u0442 \u043A\u0440\u0435\u0434\u0438\u0442\u043E\u0432", "bad");
        return;
      }
      if (this.water < crop.water) {
        this.hud.toast("\u041D\u0435 \u0445\u0432\u0430\u0442\u0430\u0435\u0442 \u0432\u043E\u0434\u044B", "bad");
        return;
      }
      this.credits -= crop.cost;
      this.water -= crop.water;
      plot.plant(this.selectedCrop);
      this.hud.toast(`\u041F\u043E\u0441\u0430\u0436\u0435\u043D\u043E: ${crop.name}`);
      this.hud.refresh();
    }
    harvest(plot) {
      const crop = plot.harvest();
      this.inventory[crop.id]++;
      this.credits += crop.reward;
      this.oxygen += crop.oxygen;
      this.harvested++;
      this.hud.toast(`\u0423\u0440\u043E\u0436\u0430\u0439 ${crop.name}: +${crop.reward} \u043A\u0440\u0435\u0434\u0438\u0442\u043E\u0432, +${crop.oxygen} \u043A\u0438\u0441\u043B\u043E\u0440\u043E\u0434\u0430`, "good");
      this.hud.bump("credits");
      this.hud.refresh();
    }
    tick() {
      const dt = Math.min(this.clock.getDelta(), 0.1);
      if (!this.paused) {
        const sdt = dt * this.speed;
        this.elapsed += sdt;
        const prev = this.timeOfDay;
        this.timeOfDay = (this.timeOfDay + sdt / CONFIG.dayLength) % 1;
        if (this.timeOfDay < prev) {
          this.day++;
          this.hud.toast(`\u041D\u0430\u0441\u0442\u0443\u043F\u0438\u043B \u0434\u0435\u043D\u044C ${this.day}`);
        }
        const ang = this.timeOfDay * Math.PI * 2 - Math.PI / 2;
        const sunDir = new THREE5.Vector3(Math.cos(ang), Math.sin(ang), 0.35).normalize();
        const day = this.sky.update(this.timeOfDay, sunDir);
        this.daylight = day;
        this.sunLight.position.copy(sunDir).multiplyScalar(70);
        this.sunLight.intensity = CONFIG.sunIntensity * (0.08 + day * 0.95);
        this.sunLight.color.setHSL(0.09, 0.55, 0.55 + day * 0.2);
        this.hemi.intensity = CONFIG.hemiIntensity * (1.45 - day * 0.15);
        this.ambient.intensity = 0.85 + (1 - day) * 0.8;
        this.lamps.userData.bulbMat.emissiveIntensity = (1 - day) * 2.4;
        const solarOutput = this.solarCount * (CONFIG.solarNightOutput + (CONFIG.solarDayOutput - CONFIG.solarNightOutput) * day);
        const greenhouseCount = this.farm.plots.filter((plot) => plot.hasGreenhouse).length;
        const energyDemand = this.extractorCount * CONFIG.extractorEnergyUse + greenhouseCount * CONFIG.greenhouseEnergyUse;
        const available = this.energy + solarOutput * sdt;
        const required = energyDemand * sdt;
        const powerFactor = required > 0 ? Math.min(1, available / required) : 1;
        const usedEnergy = energyDemand * powerFactor * sdt;
        this.energy = THREE5.MathUtils.clamp(
          this.energy + solarOutput * sdt - usedEnergy,
          0,
          CONFIG.energyCapacity
        );
        this.water = Math.min(100, this.water + this.extractorCount * CONFIG.extractorWaterRate * powerFactor * sdt);
        const nightGrowth = 0.32 + day * 0.68;
        this.farm.update(sdt, powerFactor * nightGrowth);
        updateDust(this.dust, this.elapsed);
        const fp = this.flag.geometry.attributes.position;
        for (let i = 0; i < fp.count; i++) {
          const x = fp.getX(i);
          fp.setZ(i, Math.sin(this.elapsed * 6 + x * 3) * 0.08 * (x + 0.75));
        }
        fp.needsUpdate = true;
        const ra = this.elapsed * 0.05;
        this.rover.position.set(Math.cos(ra) * 20, 0, Math.sin(ra) * 20);
        this.rover.rotation.y = -ra;
        const hovered = this.pickPlot();
        if (hovered !== this.hovered) {
          if (this.hovered) this.hovered.setHighlight(false);
          this.hovered = hovered;
          if (this.hovered) this.hovered.setHighlight(true);
        }
        this.hud.updateTooltip(this.hovered, this.mouseClient);
        this.hud.refreshThrottled();
      }
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    }
  };

  // src/main.js
  var canvas = document.getElementById("scene");
  try {
    const game = new Game(canvas);
    window.__game = game;
  } catch (error) {
    console.error("\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u044C 3D-\u0441\u0446\u0435\u043D\u0443:", error);
    const notice = document.createElement("div");
    notice.className = "render-error";
    const title = document.createElement("strong");
    title.textContent = "3D-\u0441\u0446\u0435\u043D\u0430 \u043D\u0435 \u0437\u0430\u043F\u0443\u0441\u0442\u0438\u043B\u0430\u0441\u044C";
    const detail = document.createElement("span");
    detail.textContent = `\u041F\u0440\u0438\u0447\u0438\u043D\u0430: ${error.message}. \u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0432\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435 \u0430\u043F\u043F\u0430\u0440\u0430\u0442\u043D\u043E\u0433\u043E \u0443\u0441\u043A\u043E\u0440\u0435\u043D\u0438\u044F \u0432 Chrome (chrome://settings/system), \u0437\u0430\u0442\u0435\u043C \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u0435 \u0431\u0440\u0430\u0443\u0437\u0435\u0440.`;
    notice.append(title, detail);
    document.body.appendChild(notice);
  }
})();
