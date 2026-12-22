import * as THREE from 'three';
import { CONFIG, COLORS } from '../config.js';
import { CROPS } from '../data/crops.js';

// Грядки: сетка plots, состояния empty → growing → ready.
// Визуал культуры строится из примитивов и растёт по мере прогресса.

const soilMat = new THREE.MeshStandardMaterial({ color: COLORS.soil, roughness: 1, flatShading: true });
const soilWetMat = new THREE.MeshStandardMaterial({ color: COLORS.soilWet, roughness: 1, flatShading: true });
const stemMat = new THREE.MeshStandardMaterial({ color: 0x4c8a3a, roughness: 0.9, flatShading: true });

export class Plot {
  constructor(index, x, z, size) {
    this.index = index;
    this.x = x; this.z = z; this.size = size;
    this.state = 'empty'; // empty | growing | ready
    this.cropId = null;
    this.progress = 0;    // 0..1
    this.hasGreenhouse = false;
    this.greenhouseGroup = null;
    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);

    // Почва
    this.soil = new THREE.Mesh(new THREE.BoxGeometry(size, 0.32, size), soilMat);
    this.soil.position.y = 0.16;
    this.soil.receiveShadow = true;
    this.soil.castShadow = true;
    this.soil.userData.plot = this;
    this.group.add(this.soil);

    // Бортики
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: 1, flatShading: true });
    const t = 0.12, h = 0.42;
    const mk = (w, d, px, pz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), edgeMat);
      m.position.set(px, h / 2, pz); m.castShadow = true; m.receiveShadow = true;
      this.group.add(m);
    };
    mk(size + t, t, 0, -size / 2); mk(size + t, t, 0, size / 2);
    mk(t, size, -size / 2, 0); mk(t, size, size / 2, 0);

    // Подсветка при наведении
    this.highlight = new THREE.Mesh(
      new THREE.BoxGeometry(size + 0.25, 0.06, size + 0.25),
      new THREE.MeshBasicMaterial({ color: 0xffc36b, transparent: true, opacity: 0, depthWrite: false })
    );
    this.highlight.position.y = 0.36;
    this.group.add(this.highlight);

    // Индикатор готовности (звёздочка над урожаем)
    this.readyMark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffaa00, emissiveIntensity: 1.4, flatShading: true })
    );
    this.readyMark.position.y = 1.6;
    this.readyMark.visible = false;
    this.group.add(this.readyMark);

    this.cropGroup = null;
  }

  buildGreenhouse() {
    if (this.hasGreenhouse) return false;
    this.hasGreenhouse = true;
    const shell = new THREE.Group();
    const domeMat = new THREE.MeshPhysicalMaterial({
      color: 0xa9e8ff, transparent: true, opacity: 0.18, roughness: 0.2,
      metalness: 0, side: THREE.DoubleSide, depthWrite: false,
    });
    const radius = this.size * 0.66;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    dome.position.y = 0.3;
    shell.add(dome);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.045, 5, 20),
      new THREE.MeshStandardMaterial({ color: 0x9cdaea, metalness: 0.35, roughness: 0.35 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.34;
    shell.add(ring);
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x9cdaea, metalness: 0.25, roughness: 0.4 });
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.025, 4, 16, Math.PI), ribMat);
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
    this.state = 'growing';
    this.progress = 0;
    this.soil.material = soilWetMat;
    this.buildCrop();
  }

  buildCrop() {
    if (this.cropGroup) this.group.remove(this.cropGroup);
    const crop = CROPS[this.cropId];
    const g = new THREE.Group();
    const fruitMat = new THREE.MeshStandardMaterial({ color: crop.color, roughness: 0.55, flatShading: true });
    const leafMat = new THREE.MeshStandardMaterial({ color: crop.leaf, roughness: 0.9, flatShading: true });

    const add = (mesh, x, y, z, s = 1) => {
      mesh.position.set(x, y, z); mesh.scale.setScalar(s);
      mesh.castShadow = true;
      g.add(mesh); return mesh;
    };

    if (this.cropId === 'potato') {
      // Куст + клубни
      add(new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.7, 7), leafMat), 0, 0.55, 0);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), fruitMat), 0.35, 0.4, 0.2, 0.9);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), fruitMat), -0.3, 0.38, -0.15, 0.8);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), fruitMat), 0.1, 0.36, -0.35, 0.75);
    } else if (this.cropId === 'tomato') {
      // Стебель + плоды
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.0, 6), stemMat), 0, 0.8, 0);
      add(new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.55, 7), leafMat), 0, 1.25, 0);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), fruitMat), 0.4, 0.85, 0.15);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), fruitMat), -0.38, 0.7, 0.2);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), fruitMat), 0.05, 0.6, -0.4);
    } else if (this.cropId === 'pumpkin') {
      // Ребристая тыква с лианой и черешком.
      const pumpkin = add(new THREE.Mesh(new THREE.SphereGeometry(0.56, 10, 8), fruitMat), 0, 0.58, 0);
      pumpkin.scale.set(1, 0.82, 1);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.32, 6), stemMat), 0, 1.08, 0);
      add(new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.055, 6, 12), leafMat), 0.48, 0.32, 0.34);
    } else if (this.cropId === 'carrot') {
      // Оранжевый корнеплод, направленный остриём вниз, и резная ботва.
      const root = add(new THREE.Mesh(new THREE.ConeGeometry(0.43, 1.35, 7), fruitMat), 0, 0.96, 0);
      root.rotation.z = Math.PI;
      for (const [x, z, rz] of [[-0.2, 0, -0.35], [0, -0.08, 0], [0.2, 0.02, 0.35], [-0.08, 0.12, -0.15]]) {
        const leaf = add(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.85, 5), leafMat), x, 1.72, z, 0.8);
        leaf.rotation.z = rz;
      }
    } else if (this.cropId === 'radish') {
      const bulb = add(new THREE.Mesh(new THREE.SphereGeometry(0.48, 9, 7), fruitMat), 0, 0.61, 0);
      bulb.scale.set(0.95, 0.82, 0.9);
      const tip = add(new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.42, 7), new THREE.MeshStandardMaterial({ color: 0xffe5d3, roughness: 0.7 })), 0, 0.22, 0);
      tip.rotation.z = Math.PI;
      for (const [x, z, rz] of [[-0.25, 0, -0.55], [-0.08, -0.1, -0.12], [0.16, 0.08, 0.42], [0.28, -0.02, 0.68]]) {
        const leaf = add(new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.82, 5), leafMat), x, 1.45, z, 0.85);
        leaf.rotation.z = rz;
      }
    } else if (this.cropId === 'pepper') {
      const body = add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 9, 8), fruitMat), 0, 0.82, 0);
      body.scale.set(1.05, 1.35, 0.92);
      for (const x of [-0.22, 0.22]) {
        const lobe = add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 7), fruitMat), x, 0.72, 0.02, 1);
        lobe.scale.set(0.8, 1.2, 0.8);
      }
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 0.32, 6), stemMat), 0, 1.42, 0);
      add(new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.18, 6), leafMat), 0, 1.42, 0);
    } else if (this.cropId === 'corn') {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.75, 6), stemMat), 0, 1.05, 0);
      const cob = add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 1.05, 8), fruitMat), 0.22, 0.98, 0.12);
      cob.rotation.z = -0.28;
      for (let row = 0; row < 3; row++) {
        for (let k = 0; k < 4; k++) {
          const bead = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshStandardMaterial({ color: 0xffdc68, roughness: 0.48 }));
          const a = (row / 3) * Math.PI * 2;
          bead.position.set(0.22 + Math.cos(a) * 0.22, 0.62 + k * 0.23, 0.12 + Math.sin(a) * 0.18);
          g.add(bead);
        }
      }
      for (const [x, z, rz] of [[-0.34, 0, -0.8], [0.28, 0.12, 0.8], [-0.1, -0.25, -0.3]]) {
        const leaf = add(new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.3, 5), leafMat), x, 0.9, z, 0.75);
        leaf.rotation.z = rz;
      }
    }

    this.cropGroup = g;
    this.group.add(g);
    this.updateVisual(0);
  }

  update(dt, growSpeed = 1) {
    if (this.state === 'growing') {
      const crop = CROPS[this.cropId];
      this.progress = Math.min(1, this.progress + (dt * growSpeed) / crop.growTime);
      if (this.progress >= 1) {
        this.state = 'ready';
        this.readyMark.visible = true;
      }
      this.updateVisual(this.progress);
    }
    if (this.readyMark.visible) {
      this.readyMark.rotation.y += dt * 3;
      this.readyMark.position.y = 1.6 + Math.sin(performance.now() * 0.004 + this.index) * 0.12;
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
    this.state = 'empty';
    this.cropId = null;
    this.progress = 0;
    this.soil.material = soilMat;
    this.readyMark.visible = false;
    if (this.cropGroup) { this.group.remove(this.cropGroup); this.cropGroup = null; }
    return crop;
  }

  setHighlight(on) {
    this.highlight.material.opacity = on ? 0.45 : 0;
  }

  describe() {
    if (this.state === 'empty') return this.hasGreenhouse
      ? 'Теплица готова — выберите культуру и кликните, чтобы посадить'
      : 'На ячейке нет теплицы — выберите «Теплица» и кликните сюда';
    const crop = CROPS[this.cropId];
    if (this.state === 'growing') {
      const pct = Math.round(this.progress * 100);
      return `<strong><img class="tooltip-crop-icon" src="./assets/crops/${crop.id}.svg" alt="">${crop.name}</strong> · растёт… ${pct}%`;
    }
    return `<strong><img class="tooltip-crop-icon" src="./assets/crops/${crop.id}.svg" alt="">${crop.name}</strong> готов к сбору! Кликните`;
  }
}

export class Farm {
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
    this.group = new THREE.Group();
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
}
