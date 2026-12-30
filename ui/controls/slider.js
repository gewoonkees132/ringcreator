// A slider with its recommended range or its named marks (design document, sections 3.2, 3.3, 10,
// 11 and 27): the browser's own range input, with a number field beside it.

import { el, setAttribute, setText } from '../dom.js';
import { beyond, onScale, snap, valueForKey } from './marks.js';
import { createNumberField } from './number.js';

/** One use of a control: until the release the design is only shown (`onInput`), then it is one undo step (`onCommit`). */
export function createHold({ onHold, onInput, onCommit, atOnce = (work) => work() }) {
  let held = false;
  let value = null;
  return {
    start() {
      if (held) return;
      held = true;
      value = null;
      onHold(true);
    },
    input(next) {
      if (!held) this.start();
      if (next === value) return;
      value = next;
      onInput(next);
    },
    /** @param {boolean} [keep] false takes back what was shown */
    end(keep = true) {
      if (!held) return;
      held = false;
      const last = value;
      value = null;
      // Nothing was moved: there is nothing to keep, and nothing to take back.
      if (last !== null) onCommit(keep ? last : null);
      onHold(false);
    },
    /** A use that is over at once: a tap on a name. */
    tap(next) {
      atOnce(() => {
        this.input(next);
        this.end();
      });
    },
  };
}

/** Puts the bands of a scale in place, what is out of reach, and a line at each name. */
function drawBands(box, { bands = [], names = [], ...scale }) {
  const all = [...bands, ...beyond(scale), ...names.map(({ at }) => ({ kind: 'at', from: at, to: at }))];
  while (box.children.length > all.length) box.lastChild.remove();
  all.forEach(({ kind, from, to }, index) => {
    const band = box.children[index] ?? box.appendChild(el('span'));
    band.className = `band ${kind}`;
    band.style.left = `${100 * onScale(from, scale)}%`;
    band.style.width = `${100 * (onScale(to, scale) - onScale(from, scale))}%`;
  });
}

/**
 * @typedef {{
 *   name: string, value: number, text: string, unit: string, spoken?: string,
 *   min: number, max: number, step: number, mark: number, low?: number, cap?: number,
 *   bands?: {kind: 'recommended'|'warning', from: number, to: number}[],
 *   ticks?: {at: number, text: string}[], ends?: [string, string], names?: {at: number, text: string}[],
 *   tag?: string | null, hint?: string | null, legend?: boolean, wrong?: boolean, disabled?: boolean,
 * }} ScaleState what both the slider and the ruler show. `text` is the value as written; in another
 *   unit than `value` the control needs `typed: false`; `spoken` is for a screen reader. Under the
 *   scale stand `ticks`, its two `ends` in words, or `names`: marks that can be tapped and where a
 *   drag catches. With `legend` the hint names the recommended band
 */

/**
 * @param {{
 *   onHold: (on: boolean) => void, onInput: (value: number) => void,
 *   onCommit: (value: number | null) => void, atOnce?: (work: () => void) => void, typed?: boolean,
 * }} listeners `onCommit` gets the last value, or null when what was shown must be taken back;
 *   `atOnce` holds what a tap does
 */
export function createSlider({ typed = true, ...listeners }) {
  const hold = createHold(listeners);
  const label = el('b.field-name');
  const tag = el('span.tag');
  const field = typed ? createNumberField({
    onStart: () => hold.start(),
    onInput: (value) => hold.input(value),
    onEnd: (value) => hold.end(value !== null),
  }) : null;
  const [plainText, plainUnit] = [el('span'), el('small')];
  const plain = el('span.number-plain', {}, plainText, plainUnit);
  const range = el('input.range', { type: 'range' });
  const bands = el('span.bands');
  const ticks = el('div.ticks', { 'aria-hidden': 'true' });
  const hint = el('p.hint');
  const element = el('div.field', {},
    el('div.field-head', {}, label, tag, field ? field.element : plain),
    el('div.track', {}, bands, range), ticks, hint);
  let state = null;
  let pulled = false; // by a mouse or a finger: the browser rounds nothing then, so that a drag catches where it should
  const pull = (on) => {
    pulled = on;
    // Nor where the thumb stands between two steps, at the end of what the band has room for.
    const isBetween = Math.abs(state.value / state.step - Math.round(state.value / state.step)) > 1e-6;
    setAttribute(range, 'step', (on && state.names) || isBetween ? 'any' : state.step);
  };

  let reach; // of a name: half a finger, for one that has not moved yet
  range.addEventListener('pointerdown', ({ pointerType }) => {
    reach = pointerType === 'mouse' ? undefined : 22 / range.clientWidth;
    pull(true);
    hold.start();
  });
  range.addEventListener('pointermove', () => { reach = undefined; });
  range.addEventListener('input', () => {
    const value = snap(Number(range.value), state, reach);
    range.value = value;
    hold.input(value);
  });
  // `change` comes when the thumb is let go, but not after a touch that moved nothing.
  range.addEventListener('change', () => hold.end());
  for (const name of ['pointerup', 'pointercancel']) {
    range.addEventListener(name, () => setTimeout(() => {
      pull(false);
      hold.end();
    }));
  }
  range.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const value = valueForKey(event.key, state.value, state);
    if (value === null) return;
    event.preventDefault();
    hold.input(value);
  });
  // A key that is held down is one use, and one undo step.
  range.addEventListener('keyup', () => hold.end());
  range.addEventListener('blur', () => hold.end());

  return {
    element,
    /** @param {ScaleState} next */
    update(next) {
      state = next;
      setText(label, next.name);
      setText(tag, next.tag ?? '');
      tag.hidden = !next.tag;
      if (field) field.update({ name: next.name, text: next.text, unit: next.unit, wrong: next.wrong });
      else {
        setText(plainText, next.text);
        setText(plainUnit, next.unit);
      }
      setAttribute(range, 'min', next.min);
      setAttribute(range, 'max', next.max);
      pull(pulled);
      if (Number(range.value) !== next.value) range.value = next.value;
      range.disabled = Boolean(next.disabled);
      setAttribute(range, 'aria-label', next.name);
      setAttribute(range, 'aria-valuetext', next.spoken ?? `${next.text} ${next.unit}`);
      drawBands(bands, next);
      const marks = next.ends ? [{ at: next.min, text: next.ends[0] }, { at: next.max, text: next.ends[1] }] : next.names ?? next.ticks ?? [];
      const key = JSON.stringify([next.min, next.max, marks]);
      if (ticks.dataset.key !== key) {
        ticks.dataset.key = key;
        ticks.className = next.ends ? 'ticks ends' : next.names ? 'ticks named' : 'ticks';
        ticks.replaceChildren(...marks.map(({ at, text }) => {
          // To a name, or as near as the band has room for.
          const mark = el('span', next.names ? { on: { click: () => hold.tap(snap(at, state)) } } : {}, text);
          if (!next.ends) mark.style.left = `${100 * onScale(at, next)}%`;
          return mark;
        }));
      }
      setText(hint, next.hint ?? '');
      hint.hidden = !next.hint;
      hint.classList.toggle('legend', Boolean(next.legend));
    },
  };
}
