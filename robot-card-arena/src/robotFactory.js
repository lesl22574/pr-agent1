// ============================================================
// ROBOT FACTORY: собирает low-poly робота из примитивов Three.js.
// Робот строится "лицом" в +Z. Поворот группы задаёт направление
// взгляда; локальные оси используются анимациями в scene3d.js.
// rig.parts — точки, за которые цепляются анимации и эффекты.
// ============================================================
import * as THREE from 'three';

function std(color, { roughness = 0.5, metalness = 0.45, emissive = 0x000000, emissiveIntensity = 1 } = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness, metalness, flatShading: true, emissive, emissiveIntensity,
  });
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, seg, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function ball(r, mat, x = 0, y = 0, z = 0, detail = 0) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export function createRobot(def) {
  const c = def.colors;
  const bulk = def.bulk || 1;

  const primary = std(c.primary, { roughness: 0.42, metalness: 0.55 });
  const secondary = std(c.secondary, { roughness: 0.6, metalness: 0.4 });
  const joint = std(0x39415a, { roughness: 0.45, metalness: 0.6 });
  const accent = std(c.accent, { roughness: 0.35, metalness: 0.3 });
  const glowMat = std(c.glow, { emissive: c.glow, emissiveIntensity: 1.6, roughness: 0.3, metalness: 0.1 });
  const visorMat = std(0x0a0f1e, { emissive: c.visor, emissiveIntensity: 2.4, roughness: 0.2, metalness: 0.2 });

  const group = new THREE.Group();
  const parts = {};

  // --- Таз ---
  const pelvis = box(0.86 * bulk, 0.34, 0.56, secondary, 0, 1.08, 0);
  group.add(pelvis);
  group.add(box(0.5, 0.12, 0.1, glowMat, 0, 1.08, 0.3));

  // --- Торс (пивот внизу, удобно наклонять) ---
  const torso = new THREE.Group();
  torso.position.set(0, 1.22, 0);
  group.add(torso);
  parts.torso = torso;

  const chest = box(1.08 * bulk, 1.02, 0.68, primary, 0, 0.55, 0);
  torso.add(chest);
  torso.add(box(0.7 * bulk, 0.5, 0.08, secondary, 0, 0.62, 0.36));       // грудная пластина
  torso.add(box(0.34, 0.34, 0.06, glowMat, 0, 0.66, 0.42));              // ядро-светлячок
  torso.add(box(1.14 * bulk, 0.14, 0.72, accent, 0, 1.02, 0));           // верхняя планка
  torso.add(box(0.18, 0.7, 0.1, glowMat, -0.48 * bulk, 0.5, 0.36));       // боковые полоски
  torso.add(box(0.18, 0.7, 0.1, glowMat, 0.48 * bulk, 0.5, 0.36));
  // Рюкзак с баками
  torso.add(box(0.66 * bulk, 0.8, 0.22, secondary, 0, 0.55, -0.45));
  torso.add(cyl(0.11, 0.11, 0.7, 6, accent, -0.2 * bulk, 0.55, -0.62));
  torso.add(cyl(0.11, 0.11, 0.7, 6, accent, 0.2 * bulk, 0.55, -0.62));

  const chestTip = new THREE.Object3D();
  chestTip.position.set(0, 0.66, 0.55);
  torso.add(chestTip);
  parts.chestTip = chestTip;

  // --- Голова (пивот в шее) ---
  const head = new THREE.Group();
  head.position.set(0, 1.14, 0);
  torso.add(head);
  parts.head = head;
  head.add(box(0.64, 0.54, 0.58, primary, 0, 0.3, 0));
  head.add(box(0.52, 0.18, 0.5, secondary, 0, 0.02, 0.02));              // челюсть
  const visor = box(0.5, 0.16, 0.06, visorMat, 0, 0.36, 0.3);
  head.add(visor);
  head.add(box(0.1, 0.1, 0.08, glowMat, -0.4, 0.3, 0));                   // уши-сенсоры
  head.add(box(0.1, 0.1, 0.08, glowMat, 0.4, 0.3, 0));
  const antenna = cyl(0.03, 0.03, 0.42, 5, joint, 0.2, 0.72, -0.05);
  antenna.rotation.z = -0.25;
  head.add(antenna);
  head.add(ball(0.09, glowMat, 0.26, 0.94, -0.05));

  // --- Руки: пивот в плече, рука свисает вниз (-Y) ---
  function buildArm(sideSign, isWeaponArm) {
    const arm = new THREE.Group();
    arm.position.set(sideSign * 0.68 * bulk, 0.98, 0);
    torso.add(arm);
    arm.add(ball(0.24 * bulk, accent, 0, 0, 0));                          // плечевой модуль
    arm.add(box(0.26 * bulk, 0.55, 0.3, primary, sideSign * 0.06, -0.32, 0)); // плечо
    arm.add(ball(0.16, joint, sideSign * 0.06, -0.62, 0));                // локоть
    const fore = new THREE.Group();
    fore.position.set(sideSign * 0.06, -0.62, 0);
    arm.add(fore);
    fore.add(box(0.3 * bulk, 0.52, 0.34, secondary, 0, -0.26, 0));        // предплечье
    fore.add(box(0.32 * bulk, 0.12, 0.36, accent, 0, -0.5, 0));

    let tip = new THREE.Object3D();
    if (isWeaponArm) {
      if (def.weapon === 'shield') {
        // Большая энерго-плита на предплечье
        const plate = box(0.1, 0.95, 0.8, primary, sideSign * 0.22, -0.3, 0.12);
        fore.add(plate);
        fore.add(box(0.06, 0.7, 0.58, glowMat, sideSign * 0.3, -0.3, 0.12));
      } else if (def.weapon === 'tesla') {
        fore.add(box(0.2, 0.34, 0.22, joint, 0, -0.66, 0.05));           // коготь
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 10), glowMat);
        coil.position.set(0, -0.68, 0.1); coil.rotation.x = Math.PI / 2;
        coil.castShadow = true;
        fore.add(coil);
      } else if (def.weapon === 'blades') {
        // Клинок на предплечье: плоское лезвие со светящейся кромкой
        fore.add(box(0.34 * bulk, 0.3, 0.38, joint, 0, -0.55, 0.02));
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 4), accent);
        blade.position.set(0, -1.12, 0.16);
        blade.rotation.x = Math.PI;
        blade.scale.set(1, 1, 0.35);
        blade.castShadow = true;
        fore.add(blade);
        fore.add(box(0.05, 0.72, 0.05, glowMat, 0, -1.05, 0.24));
        tip.position.set(0, -1.45, 0.3);
      } else if (def.weapon === 'launcher') {
        // Две ракетные трубки вместо кисти
        fore.add(box(0.34, 0.34, 0.4, primary, 0, -0.58, 0.05));
        for (const dx of [-0.1, 0.1]) {
          const tube = cyl(0.075, 0.09, 0.58, 6, joint, dx, -0.66, 0.3);
          tube.rotation.x = Math.PI / 2;
          fore.add(tube);
          fore.add(ball(0.045, glowMat, dx, -0.66, 0.6));
        }
        tip.position.set(0, -0.66, 0.62);
      } else if (def.weapon === 'hammer') {
        // Тяжёлый молот: рукоять и большая голова со светящимися вставками
        const handle = cyl(0.055, 0.055, 0.85, 6, joint, 0, -0.85, 0.12);
        handle.rotation.x = 0.35;
        fore.add(handle);
        fore.add(box(0.52, 0.3, 0.34, accent, 0, -1.22, 0.3));
        fore.add(box(0.54, 0.1, 0.36, glowMat, 0, -1.22, 0.3));
        tip.position.set(0, -1.25, 0.45);
      } else if (def.weapon === 'repair') {
        // Ремонтный манипулятор: аптечка с крестом и тонкие инструменты
        fore.add(box(0.38, 0.32, 0.2, accent, 0, -0.62, 0.14));
        fore.add(box(0.2, 0.07, 0.03, glowMat, 0, -0.62, 0.26));
        fore.add(box(0.07, 0.2, 0.03, glowMat, 0, -0.62, 0.26));
        fore.add(box(0.05, 0.34, 0.05, joint, -0.1, -0.88, 0.18));
        fore.add(box(0.05, 0.34, 0.05, joint, 0.1, -0.88, 0.18));
        fore.add(ball(0.05, glowMat, -0.1, -1.06, 0.18));
        fore.add(ball(0.05, glowMat, 0.1, -1.06, 0.18));
        tip.position.set(0, -1.05, 0.25);
      } else {
        // Пушка вместо кисти
        const barrel = cyl(0.09, 0.13, 0.62, 6, joint, 0, -0.62, 0.18);
        barrel.rotation.x = Math.PI / 2.4;
        fore.add(barrel);
        fore.add(box(0.26, 0.3, 0.3, primary, 0, -0.55, 0));
        fore.add(ball(0.07, glowMat, 0, -0.5, 0.3));
      }
      if (tip.position.lengthSq() === 0) tip.position.set(sideSign * 0.05, -0.68, 0.42);
    } else {
      // Обычная кисть-коготь
      fore.add(box(0.2, 0.3, 0.22, joint, 0, -0.64, 0.02));
      fore.add(box(0.07, 0.2, 0.07, accent, -0.08, -0.85, 0.05));
      fore.add(box(0.07, 0.2, 0.07, accent, 0.08, -0.85, 0.05));
      tip.position.set(0, -0.7, 0.15);
    }
    fore.add(tip);
    return { arm, fore, tip };
  }

  const left = buildArm(-1, def.weapon === 'shield' || def.weapon === 'blades');
  const right = buildArm(1, def.weapon !== 'shield');
  parts.armL = left.arm; parts.armR = right.arm;
  parts.foreL = left.fore; parts.foreR = right.fore;
  parts.weaponTipR = right.tip;
  parts.weaponTipL = left.tip;

  // --- Ноги: пивот в бедре ---
  function buildLeg(sideSign) {
    const leg = new THREE.Group();
    leg.position.set(sideSign * 0.28 * bulk, 1.0, 0);
    group.add(leg);
    leg.add(box(0.3 * bulk, 0.52, 0.36, primary, 0, -0.28, 0));           // бедро
    leg.add(ball(0.17, joint, 0, -0.55, 0));                              // колено
    leg.add(box(0.26 * bulk, 0.46, 0.3, secondary, 0, -0.78, -0.02));     // голень
    leg.add(box(0.3 * bulk, 0.14, 0.52, accent, 0, -1.0, 0.08));          // стопа
    return leg;
  }
  if (def.hover) {
    // Парящий робот: ног нет, вместо них антиграв-диск, светящееся кольцо и сопло снизу
    parts.legL = new THREE.Group();
    parts.legL.position.set(-0.28 * bulk, 1.0, 0);
    group.add(parts.legL);
    parts.legR = new THREE.Group();
    parts.legR.position.set(0.28 * bulk, 1.0, 0);
    group.add(parts.legR);
    group.add(cyl(0.55, 0.68, 0.2, 8, secondary, 0, 0.8, 0));
    const hoverRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 24), glowMat);
    hoverRing.rotation.x = Math.PI / 2;
    hoverRing.position.y = 0.64;
    hoverRing.castShadow = true;
    group.add(hoverRing);
    const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.52, 6), glowMat);
    thruster.rotation.x = Math.PI;
    thruster.position.y = 0.42;
    thruster.castShadow = true;
    group.add(thruster);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const finMesh = box(0.08, 0.2, 0.42, accent, Math.sin(a) * 0.64, 0.78, Math.cos(a) * 0.64);
      finMesh.rotation.y = a;
      group.add(finMesh);
    }
  } else {
    parts.legL = buildLeg(-1);
    parts.legR = buildLeg(1);
  }

  // --- Отличительные детали силуэта (поле attachment в ROBOT_DEFS) ---
  switch (def.attachment) {
    case 'rails': {
      for (const s of [-1, 1]) {
        torso.add(box(0.18, 0.18, 1.05, accent, s * 0.62 * bulk, 1.16, -0.05));
        torso.add(box(0.1, 0.08, 0.3, glowMat, s * 0.62 * bulk, 1.28, 0.32));
      }
      break;
    }
    case 'satellites': {
      // Два парящих спутника-шара по бокам корпуса на коротких штангах
      for (const s of [-1, 1]) {
        const rod = cyl(0.035, 0.035, 0.42, 5, joint, s * 0.82 * bulk, 0.82, -0.12);
        rod.rotation.z = Math.PI / 2;
        torso.add(rod);
        torso.add(ball(0.17, secondary, s * 1.04 * bulk, 0.82, -0.12));
        torso.add(ball(0.08, glowMat, s * 1.04 * bulk, 0.82, 0.08));
        torso.add(ball(0.06, accent, s * 1.04 * bulk, 1.0, -0.12));
      }
      break;
    }
    case 'stacks': {
      for (const s of [-1, 1]) {
        torso.add(cyl(0.09, 0.12, 0.68, 6, joint, s * 0.24 * bulk, 1.18, -0.55));
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 5), glowMat);
        flame.position.set(s * 0.24 * bulk, 1.66, -0.55);
        flame.castShadow = true;
        torso.add(flame);
      }
      break;
    }
    case 'halo': {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 6, 24), glowMat);
      halo.position.set(0, 0.42, -0.42);
      halo.castShadow = true;
      head.add(halo);
      head.add(box(0.1, 0.16, 0.24, joint, 0, 0.32, -0.3));
      break;
    }
    case 'antennaArray': {
      const heights = [0.5, 0.78, 0.58];
      heights.forEach((h, i) => {
        const x = (i - 1) * 0.3;
        torso.add(cyl(0.025, 0.025, h, 5, joint, x, 1.1 + h / 2, -0.38));
        torso.add(ball(0.065, glowMat, x, 1.14 + h, -0.38));
      });
      break;
    }
    case 'crest': {
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.52, 5), accent);
        horn.position.set(s * 0.4, 0.66, -0.02);
        horn.rotation.z = -s * 0.72;
        horn.castShadow = true;
        head.add(horn);
      }
      head.add(ball(0.09, glowMat, 0, 0.64, 0.3));
      break;
    }
    default:
      break;
  }

  group.scale.setScalar(def.scale || 1);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  return {
    group, parts,
    def,
    flashMats: [primary, secondary, accent, joint],
    visorMat, glowMat,
    flash: 0,            // 0..1, затухает в updateRobot
    isActing: false,     // пока true — idle-анимация руку не трогает
    phase: Math.random() * Math.PI * 2,
    shieldGroup: null,
    baseY: 0,
  };
}

// Плавное покачивание в покое + затухание вспышки урона.
// Вызывается каждый кадр из сцены.
export function updateRobot(rig, t, dt) {
  const p = rig.parts;
  const bob = Math.sin(t * 2.1 + rig.phase) * 0.045;

  if (!rig.isActing) {
    rig.group.position.y = rig.baseY + bob;
    p.torso.rotation.z = Math.sin(t * 1.6 + rig.phase) * 0.03;
    p.torso.rotation.x = Math.sin(t * 1.3 + rig.phase) * 0.02;
    p.armL.rotation.x = Math.sin(t * 2.1 + rig.phase) * 0.08;
    p.armR.rotation.x = Math.sin(t * 2.1 + rig.phase + Math.PI) * 0.08;
    p.head.rotation.y = Math.sin(t * 0.7 + rig.phase) * 0.14;
    p.head.rotation.z = Math.sin(t * 1.1 + rig.phase) * 0.04;
  }

  // Вспышка при попадании
  if (rig.flash > 0.001) {
    rig.flash = Math.max(0, rig.flash - dt * 2.2);
    for (const m of rig.flashMats) m.emissive.setRGB(rig.flash * 0.85, rig.flash * 0.14, rig.flash * 0.08);
  } else {
    for (const m of rig.flashMats) m.emissive.setRGB(0, 0, 0);
  }
  rig.visorMat.emissiveIntensity = 2.1 + Math.sin(t * 3 + rig.phase) * 0.35;
}
