import { clamp } from '../core/math.js';

/** Сдвиг, после которого нажатие считается перетаскиванием, в пикселях. */
const DRAG_FROM = { mouse: 5, touch: 9, pen: 7 };

const KEYS = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [1, 0], ArrowLeft: [1, 0], KeyD: [-1, 0], ArrowRight: [-1, 0],
};

/**
 * Мышь, касания и клавиатура превращаются в понятные намерения:
 *   onTap(target)      нажали на предмет
 *   onPaint(target)    провели по грядке, не отпуская
 *   onHover(target)    курсор над предметом
 * Камерой класс управляет сам.
 */
export class Input {
  constructor({ canvas, rig, pick, onTap, onPaint, onHover }) {
    Object.assign(this, { canvas, rig, pick, onTap, onPaint, onHover });
    this.enabled = false;
    this.pointers = new Map();
    this.keys = new Set();
    this.mode = null;

    canvas.addEventListener('pointerdown', (e) => this.#down(e));
    canvas.addEventListener('pointermove', (e) => this.#move(e));
    canvas.addEventListener('pointerup', (e) => this.#up(e));
    canvas.addEventListener('pointercancel', (e) => this.#up(e, true));
    canvas.addEventListener('pointerleave', () => this.onHover(null));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => this.#wheel(e), { passive: false });
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea')) return;
      if (e.code in KEYS && this.enabled) e.preventDefault();
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }

  #target(e) {
    const rect = this.canvas.getBoundingClientRect();
    return this.pick(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2);
  }

  #down(e) {
    if (!this.enabled) return;
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY });
    if (this.pointers.size > 1) {
      // Второй палец: это жест камеры, а не нажатие
      this.mode = 'pinch';
      this.pinch = this.#pinchState();
      return;
    }
    this.start = this.#target(e);
    this.mode = e.button === 0 ? 'press' : 'rotate';
  }

  #pinchState() {
    const [a, b] = [...this.pointers.values()];
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      distance: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)),
      angle: Math.atan2(b.y - a.y, b.x - a.x),
    };
  }

  #move(e) {
    if (!this.enabled) return;
    const pointer = this.pointers.get(e.pointerId);
    if (!pointer) {
      if (e.pointerType !== 'touch') this.onHover(this.#target(e));
      return;
    }
    const dx = e.clientX - pointer.x;
    const dy = e.clientY - pointer.y;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    const { rig } = this;
    const height = this.canvas.clientHeight;

    if (this.mode === 'pinch') {
      if (this.pointers.size < 2) return;
      const before = this.pinch;
      const now = this.#pinchState();
      rig.zoom(before.distance / now.distance);
      rig.rotate(clamp(Math.atan2(Math.sin(now.angle - before.angle), Math.cos(now.angle - before.angle)), -0.3, 0.3));
      rig.pan(now.x - before.x, now.y - before.y, height);
      this.pinch = now;
      return;
    }
    if (this.mode === 'press') {
      const travel = Math.hypot(e.clientX - pointer.startX, e.clientY - pointer.startY);
      if (travel < (DRAG_FROM[e.pointerType] ?? 6)) return;
      // Начали с грядки — «рисуем» по грядкам, с любого другого места — двигаем карту
      this.mode = this.start?.kind === 'bed' ? 'paint' : 'pan';
      if (this.mode === 'paint') this.onPaint(this.start);
      else this.onHover(null);
    }
    if (this.mode === 'pan') rig.pan(dx, dy, height);
    else if (this.mode === 'rotate') rig.rotate(-dx * 0.0052, dy * 0.0042);
    else if (this.mode === 'paint') {
      const target = this.#target(e);
      if (target?.kind === 'bed') this.onPaint(target);
      this.onHover(target);
    }
  }

  #up(e, cancelled = false) {
    if (!this.pointers.delete(e.pointerId)) return;
    if (this.mode === 'press' && !cancelled && this.enabled && this.start) this.onTap(this.start);
    if (this.pointers.size === 0) this.mode = null;
  }

  #wheel(e) {
    e.preventDefault();
    if (!this.enabled) return;
    const amount = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
    this.rig.zoom(Math.exp(clamp(amount, -120, 120) * (e.ctrlKey ? 0.009 : 0.0014)));
  }

  /** Клавиши работают, пока их держат. */
  tick(dt) {
    if (!this.enabled || !this.keys.size) return;
    const speed = 620 * dt;
    for (const code of this.keys) {
      if (KEYS[code]) this.rig.pan(KEYS[code][0] * speed, KEYS[code][1] * speed, 720);
      else if (code === 'KeyQ') this.rig.rotate(-dt * 1.5);
      else if (code === 'KeyE') this.rig.rotate(dt * 1.5);
      else if (code === 'Equal' || code === 'NumpadAdd') this.rig.zoom(1 - dt * 1.4);
      else if (code === 'Minus' || code === 'NumpadSubtract') this.rig.zoom(1 + dt * 1.4);
    }
  }
}
