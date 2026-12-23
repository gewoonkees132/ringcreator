// The ruler under the thumb (design document, sections 3.3 and 11): a scale that is pulled
// past a fixed mark, with − and + beside the number and the number itself to type in. It is
// drawn by the app and behaves like the browser's range input: the slider role, arrow keys,
// Page Up and Page Down, Home and End. It takes the same state as the slider. A tap on a name
// brings that name under the mark.

import { el, icon, setAttribute, setText } from '../dom.js';
import { beyond, endsOf, nextMark, snap, valueForKey } from './marks.js';
import { createNumberField } from './number.js';
import { createHold } from './slider.js';

const BEYOND = 400; // pixels of the scale drawn past each end, striped: a ring cannot be made there
const TAP = { reach: 27, move: 8, ms: 350 }; // half the pixels between two names; and what is still a tap, not a pull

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
  let pull = null; // a finger on the scale: { x, from, since, far }

  function press(direction) {
    hold.input(nextMark(state.value, direction, { ...state, mark: state.step }));
    hold.end();
  }

  /** Slides the scale so that a value stands under the mark. */
  function slide(value) {
    const by = `${(state.min - value) * state.pixels}px`;
    strip.style.transform = `translateX(${by})`;
    if (state.names) strip.style.setProperty('--by', by);
  }

  window_.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || state.disabled) return;
    pull = { x: event.clientX, from: state.value, since: event.timeStamp, far: 0 };
    window_.setPointerCapture(event.pointerId);
    window_.classList.add('pulled');
    hold.start();
  });
  window_.addEventListener('pointermove', (event) => {
    if (!pull) return;
    const [low, high] = endsOf(state);
    const by = event.clientX - pull.x;
    const raw = Math.max(low, Math.min(high, pull.from - by / state.pixels));
    pull.far = Math.max(pull.far, Math.abs(by));
    if (pull.far >= 2) hold.input(snap(raw, state));
    slide(raw);
  });
  /** The name under a finger that only tapped, where it is in sight. One the band has no room for leads to the end. */
  function tapped({ clientX, timeStamp }) {
    if (!state.names || pull.far >= TAP.move || timeStamp - pull.since > TAP.ms) return undefined;
    const off = [...strip.querySelectorAll('.ruler-number')].map((name) => {
      const { left, width } = name.getBoundingClientRect();
      return Math.abs(left + width / 2 - clientX);
    });
    const least = Math.min(...off);
    return least <= TAP.reach ? state.names[off.indexOf(least)].at : undefined;
  }

  for (const name of ['pointerup', 'pointercancel']) {
    window_.addEventListener(name, (event) => {
      if (!pull) return;
      const at = name === 'pointerup' ? tapped(event) : undefined;
      pull = null;
      window_.classList.remove('pulled');
      if (at !== undefined) hold.input(snap(at, state));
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

  /** Draws the scale: its bands, its lines and the numbers or names. Only when it changes. */
  function draw(scale) {
    const { min, max, step, every = step, names = [], bands = [], ticks = names, ends, pixels, long } = scale;
    const at = (value) => (value - min) * pixels;
    const place = (node, left, width) => {
      node.style.left = `${left}px`;
      node.style.setProperty('--at', `${left}px`);
      if (width !== undefined) node.style.width = `${width}px`;
      return node;
    };
    const parts = [
      // A ring that is narrower or thinner cannot be made. A detail has sizes to choose from, and no more is said.
      ...(names.length ? [] : [place(el('span.band.blocked'), -BEYOND, BEYOND), place(el('span.band.blocked'), at(max), BEYOND)]),
      ...bands.map(({ kind, from, to }) => place(el(`span.band.${kind}`), at(from), at(to) - at(from))),
      ...bands.filter((band) => band.text).map(({ kind, from, to, text }) => place(el(`span.ruler-word.${kind}`, {}, text), at((from + to) / 2))),
    ];
    for (const { from, to } of beyond(scale)) parts.push(place(el('span.band.beyond'), at(from), at(to) - at(from)));
    const steps = Math.round((max - min) / every);
    for (let i = 0; i <= steps; i += 1) {
      const value = min + i * every;
      const isLong = Math.abs(value / long - Math.round(value / long)) < 1e-6;
      parts.push(place(el(isLong ? 'span.line.long' : 'span.line'), at(value)));
    }
    for (const mark of names) parts.push(place(el('span.line.long'), at(mark.at)));
    const numbers = ends ? [{ at: min, text: ends[0] }, { at: max, text: ends[1] }] : ticks;
    for (const tick of numbers) parts.push(place(el('span.ruler-number', {}, tick.text), at(tick.at)));
    strip.replaceChildren(...parts);
  }

  return {
    element,
    /**
     * @param {import('./slider.js').ScaleState & {pixels: number, every?: number, long?: number, lessName: string, moreName: string}} next
     *   `pixels` is how many go into 1 of the value; `every` is how often there is a line, without
     *   it every step; `long` is how often a line is a long one: with names, those are the long ones
     */
    update(next) {
      const key = JSON.stringify([next.min, next.max, next.step, next.low, next.cap, next.bands, next.ticks, next.ends, next.names, next.pixels, next.long]);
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
      const [low, high] = endsOf(next);
      less.disabled = next.value <= low;
      more.disabled = next.value >= high;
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
