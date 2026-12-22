// The controls of the size screens (design document, section 5): a value between − and +, with
// a slider where it is made to match something on the screen, with a number to type elsewhere,
// and with nothing but the number where there are only a few sizes to choose from.

import { createNumberField } from '../controls/number.js';
import { el, icon, setAttribute, setText } from '../dom.js';

/** − and + with something between them. `onStep` gets -1 or 1. */
function createStepper({ onStep, middle }) {
  const less = el('button.round', { on: { click: () => onStep(-1) } }, icon('minus'));
  const more = el('button.round', { on: { click: () => onStep(1) } }, icon('plus'));
  return {
    element: el('div.stepper', {}, less, middle, more),
    update({ words, name, atMin = false, atMax = false }) {
      setAttribute(less, 'aria-label', words.t('control.less', { name }));
      setAttribute(more, 'aria-label', words.t('control.more', { name }));
      // Not `disabled`: a button that goes dead under a finger or a key loses the focus.
      setAttribute(less, 'aria-disabled', atMin ? 'true' : null);
      setAttribute(more, 'aria-disabled', atMax ? 'true' : null);
    },
  };
}

/** @param {{onInput: (value: number) => void}} listeners */
export function createSlide({ onInput }) {
  let state = null;
  const within = (value) => Math.max(state.min, Math.min(state.max, value));
  const range = el('input.range', { type: 'range', on: { input: () => onInput(Number(range.value)) } });
  const stepper = createStepper({
    onStep: (by) => onInput(within(state.value + by * state.step)),
    middle: el('div.track', {}, range),
  });
  return {
    element: stepper.element,
    /** @param {{words: object, name: string, value: number, min: number, max: number, step: number, spoken: string}} next */
    update(next) {
      state = next;
      for (const key of ['min', 'max', 'step']) setAttribute(range, key, next[key]);
      if (Number(range.value) !== next.value) range.value = next.value;
      setAttribute(range, 'aria-label', next.name);
      setAttribute(range, 'aria-valuetext', next.spoken);
      stepper.update({ words: next.words, name: next.name, atMin: next.value <= next.min, atMax: next.value >= next.max });
    },
  };
}

/**
 * A size to type, between − and +. What is typed counts at once; a size beyond an end stays in
 * the field, in red, until the field is left.
 * @param {{
 *   read: (text: string) => {diameter: number, note: string | null} | null,
 *   step: (diameter: number, by: number) => number,
 *   onInput: (diameter: number, note: string | null) => void,
 * }} options
 */
export function createSizeField({ read, step, onInput }) {
  let state = null;
  let before = null;
  let wrong = false;
  const field = createNumberField({
    read,
    onStart: () => { before = state.diameter; },
    onInput({ diameter, note }) {
      wrong = note !== null;
      onInput(diameter, note);
    },
    onEnd(last) {
      wrong = false;
      // The note stays: a line that goes would move the button away from under a press.
      if (last) onInput(last.diameter, last.note);
      else onInput(before, null);
    },
  });
  const stepper = createStepper({ onStep: (by) => onInput(step(state.diameter, by), null), middle: field.element });
  return {
    element: stepper.element,
    /** @param {{words: object, name: string, diameter: number, text: string, unit: string, letters?: boolean}} next */
    update(next) {
      state = next;
      field.update({ name: next.name, text: next.text, unit: next.unit, letters: next.letters, wrong });
      stepper.update({
        words: next.words, name: next.name,
        atMin: step(next.diameter, -1) === next.diameter, atMax: step(next.diameter, 1) === next.diameter,
      });
    },
  };
}

/** One of a few sizes, between − and +. A press is answered by the number itself, for a screen reader too. */
export function createSizeChoice({ onStep }) {
  const number = el('b');
  const stepper = createStepper({ onStep, middle: el('output.found-size', {}, number, el('small', {}, 'mm')) });
  return {
    element: stepper.element,
    /** @param {{words: object, name: string, text: string, atMin: boolean, atMax: boolean}} next */
    update(next) {
      setText(number, next.text);
      stepper.update(next);
    },
  };
}

/** "Sizes run from 14 to 24 mm. The ring stays at 24.0 mm.", as the state of a note; or null. */
export function rangeNote(code, { library, words }, format) {
  if (!code) return null;
  const { min, max } = library.sizes.diameter;
  return {
    kind: 'blocked',
    text: words.t(`rule.${code}.text`, { from: min, to: max, limit: format(code === 'size-min' ? min : max) }),
  };
}
