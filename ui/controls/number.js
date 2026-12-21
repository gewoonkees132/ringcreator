// A number that can be typed (design document, section 3.3). While someone types, the text is
// theirs: a value beyond an end stays in the field, in red, while the ring takes the nearest
// possible value; on leaving the field it becomes that value.

import { el, setAttribute, setText } from '../dom.js';
import { readNumber } from './marks.js';

/**
 * @param {{
 *   onStart: () => void, onInput: (value: number) => void, onEnd: (value: number | null) => void,
 * }} listeners `onInput` gets the number as typed, also beyond an end; `onEnd` the last one
 *   typed, or null when nothing was
 */
export function createNumberField({ onStart, onInput, onEnd }) {
  const input = el('input.number', { type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false' });
  const unit = el('small');
  let text = ''; // the text of the value as it is
  let typing = false;
  let last = null;

  function end(keep) {
    if (!typing) return;
    typing = false;
    const value = last;
    last = null;
    onEnd(keep ? value : null);
    input.value = text;
  }

  input.addEventListener('focus', () => input.select());
  input.addEventListener('input', () => {
    if (!typing) {
      typing = true;
      onStart();
    }
    const value = readNumber(input.value);
    if (value === null) return;
    last = value;
    onInput(value);
  });
  input.addEventListener('blur', () => end(true));
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      end(true);
      input.select();
    } else if (event.key === 'Escape' && typing) {
      event.stopPropagation();
      end(false);
      input.select();
    }
  });

  return {
    element: el('label.number-box', {}, input, unit),
    /** @param {{name: string, text: string, unit: string, wrong?: boolean, disabled?: boolean}} state */
    update({ name, text: next, unit: unitText, wrong = false, disabled = false }) {
      text = next;
      if (!typing && input.value !== next) input.value = next;
      setAttribute(input, 'aria-label', unitText ? `${name}, ${unitText}` : name);
      setAttribute(input, 'aria-invalid', wrong ? 'true' : null);
      // The field is as wide as what stands in it, so the unit follows the number.
      setAttribute(input, 'size', Math.max(2, (typing ? input.value : next).length));
      input.disabled = disabled;
      setText(unit, unitText);
    },
  };
}
