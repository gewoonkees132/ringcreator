// A slider with its recommended range or its named marks, for a mouse and a keyboard (design
// document, sections 3.2, 3.3, 10, 11 and 27): the browser's own range input, with a number field
// beside it. The ruler (ruler.js) is the same control under a thumb, and takes the same state.

import { el, setAttribute, setText } from '../dom.js';
import { beyond, onScale, snap, valueForKey } from './marks.js';
import { createNumberField } from './number.js';

/**
 * One use of a control, from the first touch to the release. Between them the design is
 * only shown (`onInput`); the release makes it one undo step (`onCommit`).
 */
export function createHold({ onHold, onInput, onCommit }) {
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
  };
}

/** Puts the bands of a scale in place: recommended, warning, what is out of reach, and a line at each name. */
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
 * }} ScaleState what both the slider and the ruler show. `text` is the value as written,
 *   which may be in another unit than `value` (fine-tuning: a share, shown in millimetres;
 *   then the control gets `typed: false`); `spoken` is the value for a screen reader; under the
 *   scale stand `ticks`, its two `ends` in words, or `names`: marks that can be tapped and where
 *   a drag catches; `disabled` is a slider that has nowhere to go; `legend` says that the hint
 *   names the recommended band, which then stands before it as in a legend
 */

/**
 * @param {{
 *   onHold: (on: boolean) => void, onInput: (value: number) => void,
 *   onCommit: (value: number | null) => void, typed?: boolean,
 * }} listeners `onCommit` gets the last value, or null when what was shown must be taken
 *   back; `typed: false` leaves the number field out
 */
export function createSlider({ onHold, onInput, onCommit, typed = true }) {
  const hold = createHold({ onHold, onInput, onCommit });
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
  let pulled = false; // by a mouse or a finger. Then the browser rounds nothing, so that a drag catches where it should.
  const pull = (on) => {
    pulled = on;
    setAttribute(range, 'step', on && state.names ? 'any' : state.step);
  };

  let reach; // of a mark with a name: half a finger, for a finger that has not moved yet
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
  // The browser tells `change` when the thumb is let go; a touch that moved nothing has none.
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

  /** Goes to a name, or as near as the band has room for. */
  function tap(at) {
    hold.input(snap(at, state));
    hold.end();
  }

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
          const mark = el('span', next.names ? { on: { click: () => tap(at) } } : {}, text);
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
