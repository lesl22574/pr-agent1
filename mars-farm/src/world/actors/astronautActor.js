/**
 * Фермер выполняет задачи по очереди: идёт по дорожкам к грядке,
 * делает действие с анимацией и только потом применяет его в игре.
 */
import * as THREE from 'three';
import { GRID, plotPosition } from '../../config/layout.js';
import { createAstronaut } from '../models/astronaut.js';

const SPEED = 5.6;
const DURATIONS = { clear: 1.25, plant: 0.7, water: 0.85, harvest: 0.7 };
const AISLES = [-2, -1, 0, 1, 2].map((i) => i * GRID.spacing);
const PARTICLES = {
  clear: { colors: ['#a65238', '#7d3b28', '#d98a62'], count: 40, speed: 3, spread: 1.2, size: 1.6 },
  plant: { colors: ['#8ee05a', '#c4f08e', '#d98a62'], count: 18, speed: 1.8, spread: 0.9 },
  water: { colors: ['#5ec8ff', '#a8e4ff', '#2f9be8'], count: 4, speed: 0.6, spread: 0.9, gravity: -7 },
  harvest: { colors: ['#ffd166', '#fff1b8', '#ff9f4a'], count: 30, speed: 2.8, spread: 0.9, gravity: -4 },
};

/** Маршрут по дорожкам, чтобы не топтать грядки. */
function findPath(from, to) {
  if (Math.abs(from.z - to.z) < 0.05) return [to];
  const aisle = AISLES.reduce((best, x) =>
    Math.abs(from.x - x) + Math.abs(x - to.x) < Math.abs(from.x - best) + Math.abs(best - to.x) ? x : best,
  );
  return [new THREE.Vector3(aisle, 0, from.z), new THREE.Vector3(aisle, 0, to.z), to];
}

export function createAstronautActor(game, effects, { onResult }) {
  const astronaut = createAstronaut();
  const { root, parts, tools } = astronaut;
  root.position.set(0, 0.06, GRID.spacing * 2);
  root.rotation.y = 0.5;

  const queue = [];
  let task = null;
  let path = [];
  let elapsed = 0;
  let stride = 0;
  let idleTime = 0;

  const turnTo = (angle, dt) => {
    const delta = Math.atan2(Math.sin(angle - root.rotation.y), Math.cos(angle - root.rotation.y));
    root.rotation.y += delta * Math.min(1, dt * 12);
  };

  function setTool(type) {
    for (const [name, tool] of Object.entries(tools)) tool.visible = name === type;
  }

  function resetPose(dt) {
    const k = Math.min(1, dt * 10);
    for (const part of [parts.armL, parts.armR, parts.legL, parts.legR, parts.body, parts.head]) {
      part.rotation.x += (0 - part.rotation.x) * k;
    }
    parts.body.position.y += (0 - parts.body.position.y) * k;
  }

  function start(next) {
    // Пока задача ждала, грядку мог обработать дрон
    if (game.plotAction(next.plot, next.cropId).type !== next.type) return false;
    task = next;
    elapsed = 0;
    const { x, z } = plotPosition(next.plot);
    const spot = new THREE.Vector3(x, 0.06, z + GRID.spacing / 2);
    const from = root.position.clone();
    path = findPath(from, spot).filter((p, i, list) => p.distanceTo(i ? list[i - 1] : from) > 0.05);
    return true;
  }

  function walk(dt) {
    let step = SPEED * dt;
    while (path.length && step > 0) {
      const target = path[0];
      const dx = target.x - root.position.x;
      const dz = target.z - root.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance <= step) {
        root.position.set(target.x, root.position.y, target.z);
        path.shift();
        step -= distance;
      } else {
        root.position.x += (dx / distance) * step;
        root.position.z += (dz / distance) * step;
        turnTo(Math.atan2(dx, dz), dt);
        step = 0;
      }
    }
    stride += dt * 13;
    const swing = Math.sin(stride) * 0.75;
    parts.legL.rotation.x = swing;
    parts.legR.rotation.x = -swing;
    parts.armL.rotation.x = -swing * 0.7;
    parts.armR.rotation.x = swing * 0.7;
    parts.body.position.y = Math.abs(Math.sin(stride)) * 0.08;
    parts.body.rotation.x = 0.08;
    setTool(null);
  }

  function work(dt, time) {
    const { x, z } = plotPosition(task.plot);
    turnTo(Math.atan2(x - root.position.x, z - root.position.z), dt);
    const duration = DURATIONS[task.type] ?? 0.7;
    const previous = elapsed / duration;
    elapsed += dt;
    const progress = elapsed / duration;
    const k = Math.min(1, dt * 14);
    parts.legL.rotation.x *= 1 - k;
    parts.legR.rotation.x *= 1 - k;
    setTool(task.type === 'plant' ? null : task.type);

    const crouch = Math.sin(Math.min(1, progress) * Math.PI);
    if (task.type === 'clear') {
      parts.armR.rotation.x = -0.9 + Math.sin(time * 16) * 0.5;
      parts.armL.rotation.x = -0.9 + Math.sin(time * 16) * 0.5;
      parts.body.rotation.x = 0.22 + Math.sin(time * 16) * 0.08;
    } else if (task.type === 'water') {
      parts.armR.rotation.x = -0.75;
      parts.armL.rotation.x = -0.2;
      parts.body.rotation.x = 0.12;
    } else {
      parts.armR.rotation.x = -1.25 * crouch;
      parts.armL.rotation.x = -1.25 * crouch;
      parts.body.rotation.x = 0.55 * crouch;
      parts.body.position.y = -0.14 * crouch;
    }

    const center = new THREE.Vector3(x, 0.45, z);
    if (task.type === 'water' && progress < 1) {
      if (Math.random() < dt * 40) effects.burst(center.clone().setY(1.1), PARTICLES.water);
    } else if (task.type === 'clear') {
      if (Math.floor(previous * 4) !== Math.floor(progress * 4)) {
        effects.burst(center, { ...PARTICLES.clear, count: 12 });
      }
    } else if (previous < 0.55 && progress >= 0.55) {
      effects.burst(center, PARTICLES[task.type]);
    }

    if (progress >= 1) {
      const done = task;
      task = null;
      const result = game.perform(done.plot, done.type, done.cropId);
      onResult(done, result);
    }
  }

  return {
    root,

    get queued() {
      const set = new Set(queue.map((item) => item.plot));
      if (task) set.add(task.plot);
      return set;
    },

    get queuedTasks() {
      return task ? [task, ...queue] : [...queue];
    },

    enqueue(next) {
      if (task?.plot === next.plot || queue.some((item) => item.plot === next.plot)) return false;
      queue.push(next);
      return true;
    },

    clearQueue() {
      queue.length = 0;
    },

    update(dt, time) {
      while (!task && queue.length) start(queue.shift());

      if (!task) {
        idleTime += dt;
        resetPose(dt);
        setTool(null);
        parts.body.position.y = Math.sin(time * 2) * 0.012;
        parts.head.rotation.y = Math.sin(time * 0.55) * 0.55;
        parts.armL.rotation.z = 0.08 + Math.sin(time * 2) * 0.025;
        parts.armR.rotation.z = -0.08 - Math.sin(time * 2) * 0.025;
        // Немного постояв, поворачивается лицом к камере
        if (idleTime > 2.5) turnTo(0.65, dt * 0.25);
        return;
      }

      idleTime = 0;
      parts.head.rotation.y *= 0.9;
      parts.armL.rotation.z = 0.05;
      parts.armR.rotation.z = -0.05;
      if (path.length) walk(dt);
      else work(dt, time);
    },
  };
}
