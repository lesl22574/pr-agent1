// ============================================================
// EFFECTS: частицы, снаряды, лучи, кольца и синтезированный звук.
// Всё процедурно, без внешних файлов.
// ============================================================
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];   // {mesh, vel, spin, life, maxLife, gravity}
    this.transient = [];   // лучи/кольца с временем жизни
    this.projectiles = []; // {group, from, to, t, duration, resolve, trailAcc}
    this.flashLight = new THREE.PointLight(0xffffff, 0, 12, 1.6);
    scene.add(this.flashLight);
  }

  burst(pos, { color = 0xffaa33, count = 22, speed = 3.2, size = 0.09, life = 0.65, gravity = -4.5, up = 1 } = {}) {
    const geo = new THREE.TetrahedronGeometry(size);
    const mat = new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: 1.8, flatShading: true, transparent: true,
    });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(pos);
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const sp = speed * (0.35 + Math.random() * 0.9);
      const vel = new THREE.Vector3(
        Math.sin(ph) * Math.cos(th) * sp,
        Math.abs(Math.cos(ph)) * sp * up + 0.6,
        Math.sin(ph) * Math.sin(th) * sp,
      );
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.scene.add(m);
      this.particles.push({
        mesh: m, vel, life: life * (0.6 + Math.random() * 0.7),
        maxLife: life, gravity,
        spin: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9),
      });
    }
  }

  risingSparkles(pos, color = 0x4dff88, count = 18) {
    const geo = new THREE.TetrahedronGeometry(0.07);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.7;
      m.position.set(pos.x + Math.cos(a) * r, pos.y - 1 + Math.random() * 0.4, pos.z + Math.sin(a) * r);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(0, 1.4 + Math.random(), 0),
        life: 0.9 + Math.random() * 0.5, maxLife: 1.4, gravity: 0.4,
        spin: new THREE.Vector3(2, 3, 1),
      });
    }
  }

  ring(pos, color = 0xffaa33, maxRadius = 2.3, life = 0.5) {
    const geo = new THREE.RingGeometry(0.86, 1, 40);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(pos.x, Math.max(0.06, pos.y - 1.15), pos.z);
    this.scene.add(m);
    this.transient.push({ mesh: m, t: 0, life, kind: 'ring', maxRadius });
  }

  beam(from, to, color = 0x66e0ff, thickness = 0.07, life = 0.16) {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(thickness, thickness * 0.4, len, 6, 1, true);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(from).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
    this.scene.add(m);
    this.transient.push({ mesh: m, t: 0, life, kind: 'beam' });
    this.flashLight.position.copy(to);
    this.flashLight.color.setHex(color);
    this.flashLight.intensity = 50;
  }

  flash(pos, color) {
    this.flashLight.position.copy(pos);
    this.flashLight.color.setHex(color);
    this.flashLight.intensity = 60;
  }

  // Снаряд долетает от from до to и вызывает resolve по прибытии.
  projectile(from, to, { color = 0xffa03c, speed = 11, size = 0.14, arc = 0 } = {}) {
    return new Promise((resolve) => {
      const group = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(size, 0),
        new THREE.MeshBasicMaterial({ color }),
      );
      const halo = new THREE.Mesh(
        new THREE.IcosahedronGeometry(size * 2.1, 0),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28 }),
      );
      const light = new THREE.PointLight(color, 18, 7, 1.8);
      group.add(core, halo, light);
      group.position.copy(from);
      this.scene.add(group);
      const dist = from.distanceTo(to);
      this.projectiles.push({
        group, from: from.clone(), to: to.clone(),
        t: 0, duration: Math.max(0.12, dist / speed), resolve, trailAcc: 0, color, arc,
      });
    });
  }

  impact(pos, color, power = 1) {
    this.burst(pos, { color, count: Math.round(22 * power), speed: 3.4 * power, size: 0.09 * (0.7 + power * 0.4), life: 0.7 });
    this.ring(pos, color, 1.6 * power, 0.5);
    this.flashLight.position.copy(pos);
    this.flashLight.color.setHex(color);
    this.flashLight.intensity = 70 * power;
  }

  update(dt) {
    // Частицы
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        if (i === 0 || this.particles[i - 1]?.mesh?.material !== p.mesh.material) {
          // материал/геометрию удаляем только когда у шутки не осталось владельцев ниже
        }
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.06) { p.mesh.position.y = 0.06; p.vel.y *= -0.35; }
      p.mesh.rotation.x += p.spin.x * dt;
      p.mesh.rotation.y += p.spin.y * dt;
      p.mesh.rotation.z += p.spin.z * dt;
      const k = Math.min(1, p.life / (p.maxLife * 0.45));
      p.mesh.scale.setScalar(Math.max(0.05, k));
      if (p.mesh.material.transparent) p.mesh.material.opacity = Math.min(1, k * 1.4);
    }
    // Кольца и лучи
    for (let i = this.transient.length - 1; i >= 0; i--) {
      const it = this.transient[i];
      it.t += dt;
      const k = it.t / it.life;
      if (k >= 1) {
        this.scene.remove(it.mesh);
        it.mesh.geometry.dispose(); it.mesh.material.dispose();
        this.transient.splice(i, 1);
        continue;
      }
      if (it.kind === 'ring') {
        const e = 1 - Math.pow(1 - k, 3);
        it.mesh.scale.setScalar(0.2 + e * it.maxRadius);
        it.mesh.material.opacity = 0.9 * (1 - k);
      } else {
        it.mesh.material.opacity = 0.95 * (1 - k);
      }
    }

    // Снаряды
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.t += dt / pr.duration;
      const k = Math.min(1, pr.t);
      const e = k; // линейно — честнее для снаряда
      pr.group.position.lerpVectors(pr.from, pr.to, e);
      if (pr.arc) pr.group.position.y += Math.sin(Math.PI * k) * pr.arc;
      pr.group.rotation.x += dt * 14; pr.group.rotation.y += dt * 10;
      pr.trailAcc += dt;
      if (pr.trailAcc > 0.03 && k < 1) {
        pr.trailAcc = 0;
        this.burst(pr.group.position, { color: pr.color, count: 1, speed: 0.25, size: 0.055, life: 0.3, gravity: 0, up: 0.2 });
      }
      if (k >= 1) {
        this.scene.remove(pr.group);
        this.projectiles.splice(i, 1);
        pr.resolve();
      }
    }

    this.flashLight.intensity = Math.max(0, this.flashLight.intensity - dt * 260);
  }
}

// ------------------------------------------------------------
// Синтез звука через WebAudio: без файлов, тихо и просто.
// Контекст создаётся по первому жесту пользователя (кнопка старта).
// ------------------------------------------------------------
export class SoundFX {
  constructor() { this.ctx = null; this.enabled = true; }

  unlock() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    } catch { this.ctx = null; }
  }

  tone(freq, dur = 0.12, { type = 'square', gain = 0.05, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur = 0.18, gain = 0.09, delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const g = this.ctx.createGain(); g.gain.value = gain;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }

  click() { this.tone(880, 0.07, { type: 'sine', gain: 0.04 }); }
  select() { this.tone(660, 0.09, { type: 'sine', gain: 0.05, slideTo: 990 }); }
  shot() { this.tone(920, 0.16, { type: 'sawtooth', gain: 0.045, slideTo: 220 }); }
  heavy() { this.tone(300, 0.3, { type: 'sawtooth', gain: 0.07, slideTo: 60 }); this.noise(0.25, 0.06); }
  melee() { this.noise(0.14, 0.07); this.tone(180, 0.18, { type: 'triangle', gain: 0.07, slideTo: 70 }); }
  hit() { this.noise(0.15, 0.08); this.tone(220, 0.12, { type: 'square', gain: 0.05, slideTo: 80 }); }
  shieldUp() { this.tone(520, 0.22, { type: 'sine', gain: 0.06, slideTo: 780 }); this.tone(780, 0.18, { type: 'sine', gain: 0.04, delay: 0.08 }); }
  heal() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.16, { type: 'sine', gain: 0.045, delay: i * 0.08 })); }
  buff() { this.tone(440, 0.12, { type: 'triangle', gain: 0.05, slideTo: 880 }); }
  explosion() { this.noise(0.7, 0.16); this.tone(120, 0.6, { type: 'sine', gain: 0.12, slideTo: 35 }); }
  victory() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', gain: 0.06, delay: i * 0.11 })); }
}
