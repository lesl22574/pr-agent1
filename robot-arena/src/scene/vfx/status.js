/** Постоянные индикаторы вокруг робота: купол щита, зеркала, кольцо уклонения. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { additiveMaterial, glowMaterial } from '../materials.js';
import { segment } from '../geometry.js';
import { ease } from '../tween.js';

const SHIELD_COLOR = '#41c8ff';
const MIRROR_COLOR = '#c9b2ff';
const EVADE_COLOR = '#6dffd0';

/** Рёбра многогранника в виде тонких трубок — выглядят толще обычных линий. */
function edgeTubes(geometry, radius) {
  const edges = new THREE.EdgesGeometry(geometry, 1).attributes.position;
  const tubes = [];
  for (let i = 0; i < edges.count; i += 2) {
    const a = [edges.getX(i), edges.getY(i), edges.getZ(i)];
    const b = [edges.getX(i + 1), edges.getY(i + 1), edges.getZ(i + 1)];
    tubes.push(segment(a, b, radius, radius, 3));
  }
  return mergeGeometries(tubes);
}

export class StatusVisuals {
  constructor(stage, fx, actor) {
    this.stage = stage;
    this.fx = fx;
    this.actor = actor;
    this.shield = 0;
    this.reflect = 0;
    this.evade = 0;
    this.pulsePower = 0;

    const radius = actor.radius * 0.98;
    const centerY = actor.height * 0.52;

    const dome = new THREE.Group();
    const shape = new THREE.IcosahedronGeometry(radius, 1);
    this.faces = new THREE.Mesh(shape, additiveMaterial(SHIELD_COLOR, 1, 0.05));
    this.edges = new THREE.Mesh(edgeTubes(shape, 0.01), additiveMaterial(SHIELD_COLOR, 1.5, 0.3));
    dome.add(this.faces, this.edges);
    dome.position.y = centerY;
    dome.visible = false;
    this.dome = dome;

    this.mirrors = new THREE.Group();
    const hex = new THREE.CylinderGeometry(0.36, 0.36, 0.04, 6).rotateX(Math.PI / 2);
    const rim = new THREE.TorusGeometry(0.36, 0.025, 4, 6).rotateZ(Math.PI / 6);
    for (let i = 0; i < 5; i++) {
      const panel = new THREE.Group();
      panel.add(
        new THREE.Mesh(hex, additiveMaterial(MIRROR_COLOR, 0.9, 0.3)),
        new THREE.Mesh(rim, glowMaterial(MIRROR_COLOR, 1.8)),
      );
      const a = (i / 5) * Math.PI * 2;
      panel.position.set(Math.cos(a) * radius * 0.86, Math.sin(i * 1.7) * 0.5, Math.sin(a) * radius * 0.86);
      panel.lookAt(0, panel.position.y, 0);
      this.mirrors.add(panel);
    }
    this.mirrors.position.y = centerY;
    this.mirrors.visible = false;

    this.evadeRing = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.82, 0.035, 4, 6, Math.PI / 5), glowMaterial(EVADE_COLOR, 1.8));
      arc.rotation.set(Math.PI / 2, 0, (i / 6) * Math.PI * 2);
      this.evadeRing.add(arc);
    }
    this.evadeRing.position.y = 0.3;
    this.evadeRing.visible = false;

    actor.body.add(dome, this.mirrors, this.evadeRing);
    this.update = this.update.bind(this);
    stage.updaters.add(this.update);
  }

  sync({ shield, reflect, evade }) {
    if (shield > 0 && this.shield <= 0) this.appear(this.dome);
    if (shield <= 0 && this.shield > 0) this.disappear(this.dome);
    if (reflect > 0 && this.reflect <= 0) this.appear(this.mirrors);
    if (reflect <= 0 && this.reflect > 0) this.disappear(this.mirrors);
    if (evade > 0 && this.evade <= 0) this.appear(this.evadeRing);
    if (evade <= 0 && this.evade > 0) this.disappear(this.evadeRing);
    this.shield = shield;
    this.reflect = reflect;
    this.evade = evade;
  }

  appear(object) {
    object.visible = true;
    object.userData.token = (object.userData.token ?? 0) + 1;
    this.stage.tweens.run(0.4, (k) => object.scale.setScalar(Math.max(0.01, k)), ease.outBack);
  }

  disappear(object) {
    const token = (object.userData.token = (object.userData.token ?? 0) + 1);
    this.stage.tweens
      .run(0.3, (k) => object.scale.setScalar(1 + k * 0.25))
      .then(() => {
        if (object.userData.token === token) object.visible = false;
      });
  }

  /** Вспышка купола при попадании. */
  pulse(point) {
    this.pulsePower = 1;
    if (point) {
      const normal = point.clone().sub(this.actor.center());
      this.fx.shockwave(point, SHIELD_COLOR, { radius: 0.9, hex: true, normal, duration: 0.4 });
      this.fx.sparks(point, '#9fe6ff', 10, 4, normal.normalize());
    }
  }

  shatter() {
    const center = this.actor.center();
    this.fx.particles.emit({ position: center, color: SHIELD_COLOR, count: 34, speed: 8, size: 0.2, life: 0.8, spread: 1 });
    this.fx.shockwave(center, SHIELD_COLOR, { radius: this.actor.radius * 1.6, hex: true, normal: new THREE.Vector3(0, 0, 1) });
  }

  update(dt, t) {
    this.pulsePower *= Math.exp(-dt * 6);
    if (this.dome.visible) {
      this.dome.rotation.y = t * 0.35;
      this.faces.material.opacity = 0.04 + this.pulsePower * 0.2 + Math.sin(t * 3) * 0.01;
      this.edges.material.opacity = 0.2 + this.pulsePower * 0.6 + Math.sin(t * 2.2) * 0.05;
    }
    if (this.mirrors.visible) this.mirrors.rotation.y = -t * 1.1;
    if (this.evadeRing.visible) {
      this.evadeRing.rotation.y = t * 2.5;
      this.evadeRing.position.y = 0.3 + Math.sin(t * 4) * 0.12;
    }
  }

  dispose() {
    this.stage.updaters.delete(this.update);
    for (const group of [this.dome, this.mirrors, this.evadeRing]) {
      group.parent?.remove(group);
      group.traverse((object) => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
    }
  }
}
