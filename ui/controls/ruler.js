// The ruler under the thumb (design document, sections 3.3 and 11): a scale that is pulled
// past a fixed mark, with − and + beside the number and the number itself to type in. It is
// drawn by the app and behaves like the browser's range input: the slider role, arrow keys,
// Page Up and Page Down, Home and End. It takes the same state as the slider.

import { el, icon, setAttribute, setText } from '../dom.js';
import { nextMark, snap } from './marks.js';
import { createNumberField } from './number.js';
import { createHold, valueForKey } from './slider.js';

const BEYOND = 400; // pixels of the scale drawn past each end, striped: a ring cannot be made there

/**
 * @param {{
 *   onHold: (on: boolean) => void, onInput: (value: number) => void,
 *   onCommit: (value: number | null) => void, typed?: boolean,
 * }} listeners as those of the slider
 */
export function createRuler({ onHold, onInput, onCommit, typed = true }) {
  const hold = createHold({ onHold, onInput, onCommit });
  const less = el('button.round', { on: { click: () => press(-1) } }, icon('minus'));
  const more = el('button.round', { on: { click: () => press(1) } }, icon('plus'));
  const field = typed ? createNumberField({
    onStart: () => hold.start(),
    onInput: (value) => hold.input(value),
    onEnd: (value) => hold.end(value !== null),
  }) : null;
  const [plainText, plainUnit] = [el('span'), el('small')];
  const plain = el('span.number-plain', {}, plainText, plainUnit);
  const tag = el('span.tag');
  const strip = el('div.ruler-strip');
  const window_ = el('div.ruler', { role: 'slider', tabindex: 0 }, strip, el('span.ruler-mark'));
  const hint = el('p.hint');
  const element = el('div.dial', {},
    el('div.dial-head', {}, less, el('div.dial-value', {}, field ? field.element : plain, tag), more), window_, hint);
  let state = null;
  let pull = null; // a finger on the scale: { x, from }

  function press(direction) {
    hold.input(nextMark(state.value, direction, { ...state, mark: state.step }));
    hold.end();
  }

  /** Slides the scale so that a value stands under the mark. */
  const slide = (value) => { strip.style.transform = `translateX(${(state.min - value) * state.pixels}px)`; };

  window_.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || state.disabled) return;
    pull = { x: event.clientX, from: state.value };
    window_.setPointerCapture(event.pointerId);
    window_.classList.add('pulled');
    hold.start();
  });
  window_.addEventListener('pointermove', (event) => {
    if (!pull) return;
    const top = Math.min(state.max, state.cap ?? state.max);
    const raw = Math.max(state.min, Math.min(top, pull.from - (event.clientX - pull.x) / state.pixels));
    pull.raw = raw;
    if (Math.abs(event.clientX - pull.x) >= 2) hold.input(snap(raw, state));
    slide(raw);
  });
  for (const name of ['pointerup', 'pointercancel']) {
    window_.addEventListener(name, () => {
      if (!pull) return;
      pull = null;
      window_.classList.remove('pulled');
      hold.end(name === 'pointerup');
      slide(state.value);
    });
  }
  window_.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const value = valueForKey(event.key, state.value, state);
    if (value === null) return;
    event.preventDefault();
    hold.input(value);
  });
  window_.addEventListener('keyup', () => hold.end());
  window_.addEventListener('blur', () => hold.end());

  /** Draws the scale: its bands, a line for every step and the numbers. Only when it changes. */
  function draw({ min, max, step, cap, bands = [], ticks = [], ends, pixels, long }) {
    const at = (value) => (value - min) * pixels;
    const place = (node, left, width) => {
      node.style.left = `${left}px`;
      if (width !== undefined) node.style.width = `${width}px`;
      return node;
    };
    const parts = [
      place(el('span.band.blocked'), -BEYOND, BEYOND),
      place(el('span.band.blocked'), at(max), BEYOND),
      ...bands.map(({ kind, from, to }) => place(el(`span.band.${kind}`), at(from), at(to) - at(from))),
      ...bands.filter((band) => band.text).map(({ kind, from, to, text }) => place(el(`span.ruler-word.${kind}`, {}, text), at((from + to) / 2))),
    ];
    if (cap !== undefined && cap < max) parts.push(place(el('span.band.beyond'), at(cap), at(max) - at(cap)));
    const steps = Math.round((max - min) / step);
    for (let i = 0; i <= steps; i += 1) {
      const value = min + i * step;
      const isLong = Math.abs(value / long - Math.round(value / long)) < 1e-6;
      parts.push(place(el(isLong ? 'span.line.long' : 'span.line'), at(value)));
    }
    const numbers = ends ? [{ at: min, text: ends[0] }, { at: max, text: ends[1] }] : ticks;
    for (const tick of numbers) parts.push(place(el('span.ruler-number', {}, tick.text), at(tick.at)));
    strip.replaceChildren(...parts);
  }

  return {
    element,
    /**
     * @param {import('./slider.js').ScaleState & {pixels: number, long: number, lessName: string, moreName: string}} next
     *   `pixels` is how many go into 1 of the value; `long` is how often a line is a long one
     */
    update(next) {
      const key = JSON.stringify([next.min, next.max, next.step, next.cap, next.bands, next.ticks, next.ends, next.pixels, next.long]);
      if (strip.dataset.key !== key) {
        strip.dataset.key = key;
        draw(next);
      }
      state = next;
      if (!pull) slide(next.value);
      if (field) field.update({ name: next.name, text: next.text, unit: next.unit, wrong: next.wrong });
      else {
        setText(plainText, next.text);
        setText(plainUnit, next.unit);
      }
      setText(tag, next.tag ?? '');
      tag.hidden = !next.tag;
      setAttribute(less, 'aria-label', next.lessName);
      setAttribute(more, 'aria-label', next.moreName);
      less.disabled = next.value <= next.min;
      more.disabled = next.value >= Math.min(next.max, next.cap ?? next.max);
      setAttribute(window_, 'aria-disabled', next.disabled ? 'true' : null);
      setAttribute(window_, 'aria-label', next.name);
      setAttribute(window_, 'aria-valuemin', next.min);
      setAttribute(window_, 'aria-valuemax', next.max);
      setAttribute(window_, 'aria-valuenow', next.value);
      setAttribute(window_, 'aria-valuetext', next.spoken ?? `${next.text} ${next.unit}`);
      setText(hint, next.hint ?? '');
      hint.hidden = !next.hint;
      hint.classList.toggle('why', next.cap !== undefined);
    },
  };
}
