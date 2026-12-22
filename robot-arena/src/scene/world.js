/** Всё, что видно в 3D: арена, роботы, эффекты. Интерфейс общается только с этим классом. */
import * as THREE from 'three';
import { createArena } from './arena.js';
import { Fx } from './vfx/fx.js';
import { StatusVisuals } from './vfx/status.js';
import { RobotActor } from './robots/actor.js';
import { ease } from './tween.js';

const SIDES = ['player', 'enemy'];
const FACING = { player: Math.PI / 2 - 0.5, enemy: -Math.PI / 2 + 0.5 };
const WEAPON_SIDE = { player: -1, enemy: 1 }; // орудие всегда ближе к камере

export class World {
  constructor(stage) {
    this.stage = stage;
    this.arena = createArena(stage);
    this.fx = new Fx(stage);
    this.actors = {};
    this.statuses = {};
    this.showcaseActor = null;
    stage.onResize = () => this.layout();
    stage.updaters.add((dt, t) => {
      if (this.showcaseActor) this.showcaseActor.root.rotation.y = Math.sin(t * 0.45) * 0.7;
    });
    this.layout();
  }

  home(side) {
    const x = this.stage.portrait ? 2.4 : 4.3;
    return new THREE.Vector3(side === 'player' ? -x : x, 0.1, 0.2);
  }

  layout() {
    for (const side of SIDES) {
      const position = this.home(side);
      this.arena.pads[side].position.set(position.x, 0, position.z);
      if (this.actors[side]) this.actors[side].root.position.x = position.x;
    }
  }

  clear() {
    for (const status of Object.values(this.statuses)) status.dispose();
    for (const actor of Object.values(this.actors)) actor.dispose();
    this.showcaseActor?.dispose();
    this.statuses = {};
    this.actors = {};
    this.showcaseActor = null;
  }

  /** Меню: выбранный робот крупно в центре. */
  showcase(robot) {
    this.clear();
    this.stage.view = 'menu';
    for (const side of SIDES) this.arena.pads[side].visible = false;
    const actor = new RobotActor(this.stage, robot, { weaponSide: -1 });
    actor.root.position.set(0, 0, 0);
    this.showcaseActor = actor;
    this.stage.tweens.run(0.45, (k) => actor.root.scale.setScalar(0.6 + 0.4 * k), ease.outBack);
    this.fx.shockwave(new THREE.Vector3(0, 0.1, 0), robot.palette.glow, { radius: 3, hex: true });
    this.fx.particles.emit({ position: new THREE.Vector3(0, 0.2, 0), color: robot.palette.glow, count: 24, speed: 6, spread: 1, gravity: 4, size: 0.09 });
  }

  /** Эффектное появление бойцов. */
  async enterBattle(robots, sfx) {
    this.clear();
    this.stage.view = 'battle';
    for (const side of SIDES) {
      this.arena.pads[side].visible = true;
      const actor = new RobotActor(this.stage, robots[side], { weaponSide: WEAPON_SIDE[side] });
      actor.root.position.copy(this.home(side)).setY(14);
      actor.root.rotation.y = FACING[side];
      actor.root.visible = false;
      this.actors[side] = actor;
      this.statuses[side] = new StatusVisuals(this.stage, this.fx, actor);
    }

    const drop = async (side, delay) => {
      const actor = this.actors[side];
      await this.stage.tweens.wait(delay);
      actor.root.visible = true;
      actor.setPose({ weapon: -0.9, off: -0.9, splay: 0.5 }, 20);
      await this.stage.tweens.run(0.6, (k) => {
        actor.root.position.y = 14 - (14 - 0.1) * k;
      }, ease.in);
      const ground = this.home(side).setY(0.2);
      this.fx.shockwave(ground, side === 'player' ? '#35e0ff' : '#ff4d6d', { radius: 3.4, hex: true });
      this.fx.particles.smoke({ position: ground, count: 12, size: 0.45, rise: 0.7, spread: 1.6 });
      this.stage.shake(0.3);
      sfx.boom(0.6);
      actor.relax();
    };
    await Promise.all([drop('player', 0.25), drop('enemy', 0.55)]);
  }

  syncStatus(state) {
    for (const side of SIDES) this.statuses[side]?.sync(state[side]);
  }

  async destroy(side, sfx) {
    const actor = this.actors[side];
    this.statuses[side].sync({ shield: 0, reflect: 0, evade: 0 });
    for (let i = 0; i < 4; i++) {
      const point = actor.center().add(new THREE.Vector3((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 0.6));
      this.fx.explosion(point, '#ff9a3c', 0.55);
      sfx.boom(0.45);
      actor.hit(0.7);
      await this.stage.tweens.wait(0.2);
    }
    const center = actor.center();
    this.fx.explosion(center, '#ffb040', 1.6);
    this.fx.shockwave(actor.root.position.clone().setY(0.2), '#ffd27a', { radius: 6, duration: 0.8 });
    sfx.boom(1.4);
    actor.destroy();
    for (let i = 0; i < 6; i++) {
      await this.stage.tweens.wait(0.2);
      this.fx.particles.smoke({ position: center.clone().setY(0.4), count: 3, size: 0.4, spread: 1.4 });
    }
  }
}
