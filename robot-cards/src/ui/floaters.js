import * as THREE from 'three';
import { h, reducedMotion } from './dom.js';

/** Сдвиги надписей, которые появляются подряд, и пауза (мс), после которой серия закончена. */
const SLOTS = [[0, 0], [40, 34], [-44, 46], [16, 66]];
const SERIES_GAP = 700;
/** Во сколько раз надпись увеличивается в момент появления. */
const PEAK_SCALE = 1.18;

/**
 * Числа и слова, всплывающие над роботами. Виды: damage, block, shield, heal,
 * burn, good, bad, info — вид задаёт только цвет (styles/hud.css).
 */
export function createFloaters(stage) {
  const element = h('div', { class: 'floaters', 'aria-hidden': 'true' });
  const point = new THREE.Vector3();
  const series = { player: { slot: 0, time: 0 }, opponent: { slot: 0, time: 0 } };

  function float(side, kind, text, { size = 1 } = {}, duelist) {
    duelist.robot.point('chest', point);
    point.y += 0.35;
    point.project(stage.camera);

    // Надписи одной серии встают под предыдущей и чуть сбоку: первая успевает подняться.
    const now = performance.now();
    const last = series[side];
    last.slot = now - last.time < SERIES_GAP ? (last.slot + 1) % SLOTS.length : 0;
    last.time = now;
    const [shiftX, shiftY] = SLOTS[last.slot];
    const x = ((point.x + 1) / 2) * element.clientWidth + shiftX;
    // Надпись всплывает ещё немного вверх, но не должна заходить под панели.
    const highest = stage.rig.safeArea.top + 78;
    const y = Math.max(highest, ((1 - point.y) / 2) * element.clientHeight) + shiftY;

    const label = h('span', { class: `floater floater--${kind}`, style: { '--size': size, top: `${y}px` } }, text);
    element.append(label);
    // На узком экране длинное слово сдвигается внутрь, чтобы его было видно целиком.
    const half = (label.offsetWidth / 2) * PEAK_SCALE + 6;
    label.style.left = `${Math.max(half, Math.min(element.clientWidth - half, x))}px`;
    const rise = reducedMotion() ? 0 : 1;
    label
      .animate(
        [
          { transform: `translate(-50%, ${20 * rise}px) scale(${rise ? 0.4 : 1})`, opacity: 0 },
          { transform: `translate(-50%, -14px) scale(${PEAK_SCALE})`, opacity: 1, offset: 0.14 },
          { transform: 'translate(-50%, -18px) scale(1)', opacity: 1, offset: 0.26 },
          { transform: `translate(-50%, ${-18 - 34 * rise}px) scale(1)`, opacity: 1, offset: 0.76 },
          { transform: `translate(-50%, ${-18 - 60 * rise}px) scale(.92)`, opacity: 0 },
        ],
        { duration: 1250, easing: 'ease-out' },
      )
      .finished.then(() => label.remove(), () => label.remove());
  }

  return { element, float };
}
