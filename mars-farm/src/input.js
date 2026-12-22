/** Клики и наведение по грядкам и постройкам (мышь и касания). */
import * as THREE from 'three';

export function createInput({ engine, world, onClick, onHover }) {
  const canvas = engine.renderer.domElement;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let press = null;
  let hovered = null;
  let lastEvent = null;

  function pick(x, y) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, engine.camera);
    return raycaster.intersectObjects(world.pickables, false)[0]?.object.userData ?? null;
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) {
      press = null;
      return;
    }
    if (event.button !== 0) return;
    press = { x: event.clientX, y: event.clientY, time: performance.now(), id: event.pointerId };
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!press || event.pointerId !== press.id) return;
    const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);
    const held = performance.now() - press.time;
    press = null;
    if (moved > 8 || held > 700) return;
    const target = pick(event.clientX, event.clientY);
    if (target) onClick(target, event);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    lastEvent = { x: event.clientX, y: event.clientY };
  });

  canvas.addEventListener('pointerleave', () => {
    lastEvent = null;
  });

  return {
    /** Наведение проверяется раз в кадр: камера могла сдвинуться и без мыши. */
    update() {
      const target = lastEvent && !press ? pick(lastEvent.x, lastEvent.y) : null;
      if (target !== hovered) {
        hovered = target;
        canvas.style.cursor = target ? 'pointer' : 'grab';
      }
      onHover(hovered, lastEvent);
    },
  };
}
