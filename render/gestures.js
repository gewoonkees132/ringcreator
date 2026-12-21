// What a hand does to the picture (design document, section 9, "Turning"): a drag turns
// and raises, a pinch or the wheel zooms, a double tap or double click resets, a tap
// picks a ring, and the arrow keys do the same as a drag when the picture has focus.
// This file reads the browser's events and says what they mean; the stage does the rest.

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{tap: {move: number, time: number, double: number}, zoomPerNotch: number, keyStep: number}} motion
 *   the `motion` part of library/scene.json
 * @param {{
 *   start: () => void, end: () => void,
 *   drag: (dx: number, dy: number) => void,
 *   zoom: (factor: number) => void,
 *   step: (turn: number, raise: number) => void,
 *   tap: (x: number, y: number) => void,
 *   reset: () => void,
 * }} on `start` and `end` bracket a move of the hand; `drag` gets CSS pixels, `step` degrees,
 *   `tap` a place in CSS pixels from the canvas's top left
 * @returns {() => void} stops listening
 */
export function listenToGestures(canvas, motion, on) {
  const pointers = new Map(); // pointer id → its last place
  let moved = 0; // how far the first pointer went, in pixels
  let began = 0;
  let pinch = 0; // the distance between two fingers, or 0
  let lastTap = { time: -Infinity, x: 0, y: 0 };
  let active = false;

  const placeOf = (event) => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const begin = () => {
    if (!active) {
      active = true;
      on.start();
    }
  };
  const finish = () => {
    if (active) {
      active = false;
      on.end();
    }
  };

  function down(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    // The canvas keeps the pointer while it is down, also outside the stage. A pointer that
    // is gone already cannot be kept: that is no reason to drop the move.
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch { /* gone already */ }
    pointers.set(event.pointerId, placeOf(event));
    if (pointers.size === 1) {
      moved = 0;
      began = event.timeStamp;
    } else if (pointers.size === 2) {
      pinch = spread();
      moved = Infinity; // two fingers are never a tap
      begin();
    }
  }

  function move(event) {
    const before = pointers.get(event.pointerId);
    if (!before) return;
    const now = placeOf(event);
    pointers.set(event.pointerId, now);
    if (pointers.size === 1) {
      const dx = now.x - before.x;
      const dy = now.y - before.y;
      moved += Math.hypot(dx, dy);
      // A hand that trembles on a tap does not turn the rings.
      if (moved <= motion.tap.move) return;
      begin();
      on.drag(dx, dy);
    } else if (pointers.size === 2 && pinch > 0) {
      const next = spread();
      if (next > 0) on.zoom(next / pinch);
      pinch = next;
    }
  }

  function up(event) {
    if (!pointers.has(event.pointerId)) return;
    const at = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (pointers.size > 0) {
      pinch = 0;
      return;
    }
    finish();
    const quick = (event.timeStamp - began) / 1000 <= motion.tap.time;
    if (event.type !== 'pointerup' || moved > motion.tap.move || !quick) return;
    const again = (event.timeStamp - lastTap.time) / 1000 <= motion.tap.double
      && Math.hypot(at.x - lastTap.x, at.y - lastTap.y) <= 4 * motion.tap.move;
    if (again) {
      lastTap = { time: -Infinity, x: 0, y: 0 };
      on.reset();
    } else {
      lastTap = { time: event.timeStamp, x: at.x, y: at.y };
      on.tap(at.x, at.y);
    }
  }

  function wheel(event) {
    event.preventDefault();
    begin();
    // Away from the hand zooms in. A pinch on a trackpad comes as a wheel with small steps.
    const notches = Math.max(-3, Math.min(3, -event.deltaY / 100));
    on.zoom(motion.zoomPerNotch ** notches);
    finish();
  }

  function key(event) {
    const steps = {
      ArrowLeft: [-motion.keyStep, 0], ArrowRight: [motion.keyStep, 0], ArrowUp: [0, motion.keyStep], ArrowDown: [0, -motion.keyStep],
    };
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (steps[event.key]) {
      begin();
      on.step(...steps[event.key]);
      finish();
    } else if (event.key === '+' || event.key === '=' || event.key === '-') {
      begin();
      on.zoom(event.key === '-' ? 1 / motion.zoomPerNotch : motion.zoomPerNotch);
      finish();
    } else if (event.key === 'Home' || event.key === '0') {
      on.reset();
    } else {
      return;
    }
    event.preventDefault();
  }

  const listeners = [
    ['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['keydown', key],
  ];
  for (const [name, listener] of listeners) canvas.addEventListener(name, listener);
  canvas.addEventListener('wheel', wheel, { passive: false });
  return () => {
    for (const [name, listener] of listeners) canvas.removeEventListener(name, listener);
    canvas.removeEventListener('wheel', wheel);
  };
}
