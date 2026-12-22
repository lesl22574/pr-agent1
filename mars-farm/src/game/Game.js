import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CONFIG, COLORS } from '../config.js';
import { CROPS } from '../data/crops.js';
import { createTerrain, createFarmPad, createRocks } from '../world/terrain.js';
import { Sky } from '../world/sky.js';
import {
  createHabitat, createSolarPanels, createAntenna,
  createRover, createFlag, createLamps, createCrates, createDust, updateDust, createWaterExtractor,
} from '../world/props.js';
import { Farm } from '../world/farm.js';
import { HUD } from '../ui/HUD.js';

// Главный класс игры: сцена, свет, цикл времени, ввод, экономика.
export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    // HDR-буфер и bloom поддерживаются не всеми комбинациями Chrome/GPU.
    // Используем их только при наличии расширения для float render targets;
    // иначе остаёмся на стандартном буфере, чтобы сцена всё равно рендерилась.
    const gl = canvas.getContext('webgl2', {
      antialias: true, alpha: false, powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL 2 недоступен');
    this.hdrSupported = Boolean(gl.getExtension('EXT_color_buffer_float'));
    this.renderer = new THREE.WebGLRenderer({
      canvas, context: gl, antialias: true,
      ...(this.hdrSupported ? { outputBufferType: THREE.HalfFloatType } : {}),
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 900);
    this.camera.position.set(...CONFIG.cameraStart);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(...CONFIG.cameraTarget);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = CONFIG.cameraMinDistance;
    this.controls.maxDistance = CONFIG.cameraMaxDistance;
    this.controls.maxPolarAngle = CONFIG.cameraMaxPolarAngle;

    // Свет
    this.sunLight = new THREE.DirectionalLight(0xffe0b3, CONFIG.sunIntensity);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(CONFIG.shadowMapSize, CONFIG.shadowMapSize);
    const sc = 34;
    this.sunLight.shadow.camera.left = -sc; this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc; this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.camera.near = 1; this.sunLight.shadow.camera.far = 160;
    this.sunLight.shadow.bias = -0.0006;
    this.scene.add(this.sunLight, this.sunLight.target);

    this.hemi = new THREE.HemisphereLight(0xffd9b0, 0x5a2413, CONFIG.hemiIntensity);
    this.scene.add(this.hemi);
    this.ambient = new THREE.AmbientLight(0x604030, 0.35);
    this.scene.add(this.ambient);

    // Мир
    this.sky = new Sky(this.scene);
    this.scene.add(createTerrain());
    this.scene.add(createFarmPad());
    this.scene.add(createRocks());
    const habitat = createHabitat(); habitat.position.set(-19, 0, -8); habitat.rotation.y = 0.6; this.scene.add(habitat);
    this.solarUnits = [];
    this.extractorUnits = [];
    this.addSolarUnit();
    this.addExtractorUnit();
    const antenna = createAntenna(); antenna.position.set(14, 0, 10); this.scene.add(antenna);
    const rover = createRover(); rover.position.set(-11, 0, 13); rover.rotation.y = 1.2; this.scene.add(rover);
    this.rover = rover;
    const flag = createFlag(); flag.position.set(5.5, 0, -6.5); this.scene.add(flag);
    this.flag = flag.userData.flag;
    this.lamps = createLamps(); this.scene.add(this.lamps);
    this.scene.add(createCrates());
    this.dust = createDust(CONFIG.dustCount); this.scene.add(this.dust);
    this.farm = new Farm(this.scene);

    // Постобработка: лёгкий bloom для свечения
    this.bloom = this.hdrSupported
      ? new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.6, 0.82)
      : null;
    if (this.bloom) this.renderer.setEffects([this.bloom]);

    // Состояние игры
    this.credits = CONFIG.startCredits;
    this.water = CONFIG.startWater;
    this.energy = CONFIG.startEnergy;
    this.oxygen = 0;
    this.solarCount = 1;
    this.extractorCount = 1;
    this.buildMode = null;
    this.daylight = 0.5;
    this.day = 1;
    this.timeOfDay = 0.28; // 0..1, утро
    this.speed = 1;
    this.paused = false;
    this.selectedCrop = 'potato';
    this.harvested = 0;

    this.hud = new HUD(this);
    this.bindInput();
    this.resize();
    addEventListener('resize', () => this.resize());

    this.clock = new THREE.Timer();
    this.clock.connect(document);
    this.elapsed = 0;
    this.renderer.setAnimationLoop(() => this.tick());
  }

  addSolarUnit() {
    const unit = createSolarPanels();
    const i = this.solarUnits.length;
    const positions = [[13, -8], [19, -8], [20, -17], [10, -18], [25, -13]];
    const [x, z] = positions[i] || [16 + (i % 3) * 4, -14 - Math.floor(i / 3) * 4];
    unit.position.set(x, 0, z);
    unit.rotation.y = -0.4;
    this.solarUnits.push(unit);
    this.scene.add(unit);
  }

  addExtractorUnit() {
    const unit = createWaterExtractor();
    const i = this.extractorUnits.length;
    unit.position.set(-15 - (i % 3) * 2.2, 0, 10 + Math.floor(i / 3) * 2.4);
    unit.rotation.y = i * 0.45;
    this.extractorUnits.push(unit);
    this.scene.add(unit);
  }

  purchase(building, plot = null) {
    const base = CONFIG.buildingCosts[building];
    const count = building === 'solar' ? this.solarCount : building === 'extractor' ? this.extractorCount : 0;
    const cost = Math.round(base * (building === 'greenhouse' ? 1 : 1 + count * 0.45));
    if (building === 'greenhouse' && (!plot || plot.hasGreenhouse)) {
      this.hud.toast(plot?.hasGreenhouse ? 'На этой ячейке уже есть теплица' : 'Выберите свободную ячейку', 'bad');
      return false;
    }
    if (this.credits < cost) {
      this.hud.toast(`Нужно ещё ${cost - this.credits} 🪙`, 'bad');
      return false;
    }
    this.credits -= cost;
    if (building === 'greenhouse') {
      plot.buildGreenhouse();
      this.hud.toast(`Теплица построена · расход ${CONFIG.greenhouseEnergyUse.toFixed(2)} ⚡/с`, 'good');
      this.buildMode = null;
    } else if (building === 'solar') {
      this.solarCount++;
      this.addSolarUnit();
      this.hud.toast('Солнечная панель добавлена ☀️', 'good');
    } else {
      this.extractorCount++;
      this.addExtractorUnit();
      this.hud.toast('Добытчик воды установлен 💧', 'good');
    }
    this.hud.refresh();
    return true;
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.bloom) this.bloom.setSize(w, h);
  }

  bindInput() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.hovered = null;
    let downPos = null;

    this.canvas.addEventListener('pointermove', (e) => {
      this.pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      this.mouseClient = { x: e.clientX, y: e.clientY };
    });
    this.canvas.addEventListener('pointerdown', (e) => { downPos = { x: e.clientX, y: e.clientY }; });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!downPos) return;
      const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      downPos = null;
      if (moved > 6) return; // это был поворот камеры, не клик
      this.handleClick(e);
    });
  }

  pickPlot() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.farm.plots.map(p => p.soil), false);
    return hits.length ? hits[0].object.userData.plot : null;
  }

  handleClick(e) {
    this.pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    const plot = this.pickPlot();
    if (!plot) return;
    if (this.buildMode === 'greenhouse') {
      this.purchase('greenhouse', plot);
      return;
    }
    if (plot.state === 'ready') this.harvest(plot);
    else if (plot.state === 'empty') this.plant(plot);
    else this.hud.toast(`${CROPS[plot.cropId].emoji} Растёт… ${Math.round(plot.progress * 100)}%`);
  }

  plant(plot) {
    if (!plot.hasGreenhouse) {
      this.hud.toast('Сначала постройте теплицу на этой ячейке ◉', 'bad');
      return;
    }
    const crop = CROPS[this.selectedCrop];
    if (this.credits < crop.cost) { this.hud.toast('Не хватает кредитов 🪙', 'bad'); return; }
    if (this.water < crop.water) { this.hud.toast('Не хватает воды 💧', 'bad'); return; }
    this.credits -= crop.cost;
    this.water -= crop.water;
    plot.plant(this.selectedCrop);
    this.hud.toast(`${crop.emoji} Посажено: ${crop.name}`);
    this.hud.refresh();
  }

  harvest(plot) {
    const crop = plot.harvest();
    this.credits += crop.reward;
    this.oxygen += crop.oxygen;
    this.harvested++;
    this.hud.toast(`${crop.emoji} Урожай: +${crop.reward} 🪙, +${crop.oxygen} 🫧`, 'good');
    this.hud.bump('credits');
    this.hud.refresh();
  }

  tick() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    this.clock.update();
    if (!this.paused) {
      const sdt = dt * this.speed;
      this.elapsed += sdt;

      // Время суток
      const prev = this.timeOfDay;
      this.timeOfDay = (this.timeOfDay + sdt / CONFIG.dayLength) % 1;
      if (this.timeOfDay < prev) { this.day++; this.hud.toast(`☀️ Наступил день ${this.day}`); }

      // Солнце по дуге
      const ang = this.timeOfDay * Math.PI * 2 - Math.PI / 2;
      const sunDir = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0.35).normalize();
      const day = this.sky.update(this.timeOfDay, sunDir);
      this.daylight = day;

      this.sunLight.position.copy(sunDir).multiplyScalar(70);
      this.sunLight.intensity = CONFIG.sunIntensity * (0.12 + day * 0.95);
      this.sunLight.color.setHSL(0.09, 0.55, 0.55 + day * 0.2);
      this.hemi.intensity = CONFIG.hemiIntensity * (0.42 + day * 0.85);
      this.ambient.intensity = 0.3 + day * 0.22;
      this.lamps.userData.bulbMat.emissiveIntensity = (1 - day) * 2.4;

      // Энергия поступает от солнечных панелей; ночью выработка минимальна.
      // Аккумулятор сглаживает вечерний провал, а при нехватке мощности
      // добытчики и теплицы автоматически работают медленнее.
      const solarOutput = this.solarCount * (
        CONFIG.solarNightOutput + (CONFIG.solarDayOutput - CONFIG.solarNightOutput) * day
      );
      const greenhouseCount = this.farm.plots.filter((plot) => plot.hasGreenhouse).length;
      const energyDemand = this.extractorCount * CONFIG.extractorEnergyUse
        + greenhouseCount * CONFIG.greenhouseEnergyUse;
      const available = this.energy + solarOutput * sdt;
      const required = energyDemand * sdt;
      const powerFactor = required > 0 ? Math.min(1, available / required) : 1;
      const usedEnergy = energyDemand * powerFactor * sdt;
      this.energy = THREE.MathUtils.clamp(
        this.energy + solarOutput * sdt - usedEnergy, 0, CONFIG.energyCapacity
      );
      this.water = Math.min(100, this.water
        + this.extractorCount * CONFIG.extractorWaterRate * powerFactor * sdt);

      // Каждая культура растёт внутри собственной теплицы. Ночью солнечная
      // выработка падает — даже с запасом аккумулятора темп роста ниже.
      const nightGrowth = 0.32 + day * 0.68;
      this.farm.update(sdt, powerFactor * nightGrowth);
      updateDust(this.dust, this.elapsed);

      // Флаг развевается
      const fp = this.flag.geometry.attributes.position;
      for (let i = 0; i < fp.count; i++) {
        const x = fp.getX(i);
        fp.setZ(i, Math.sin(this.elapsed * 6 + x * 3) * 0.08 * (x + 0.75));
      }
      fp.needsUpdate = true;

      // Ровер медленно ездит по кругу
      const ra = this.elapsed * 0.05;
      this.rover.position.set(Math.cos(ra) * 20, 0, Math.sin(ra) * 20);
      this.rover.rotation.y = -ra;

      // Подсветка грядки под курсором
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
}
