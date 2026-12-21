// A number that can be typed (design document, section 3.3). While someone types, the text is
// theirs: a value beyond an end stays in the field, in red, while the ring takes the nearest
// possible value; on leaving the field it becomes that value.

import { el, setAttribute, setText } from '../dom.js';
import { readNumber } from './marks.js';

/**
 * @param {{
 *   onStart: () => void, onInput: (value: number) => void, onEnd: (value: number | null) => void,
 *   read?: (text: string) => * | null,
 * }} listeners `onInput` gets the number as typed, also beyond an end; `onEnd` the last one
 *   typed, or null when nothing was; `read` makes something else of the text than a number
 *   (a ring size), and gives null for what it cannot read
 */
export function createNumberField({ onStart, onInput, onEnd, read = readNumber }) {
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
    const value = read(input.value);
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
      event.preventDefault(); // or a dialog round the field would close as well
      end(false);
      input.select();
    }
  });

  return {
    element: el('label.number-box', {}, input, unit),
    /** @param {{name: string, text: string, unit: string, wrong?: boolean, disabled?: boolean, letters?: boolean}} state
     *   `letters` gives a phone its whole keyboard instead of the one with numbers */
    update({ name, text: next, unit: unitText, wrong = false, disabled = false, letters = false }) {
      text = next;
      if (!typing && input.value !== next) input.value = next;
      setAttribute(input, 'aria-label', unitText ? `${name}, ${unitText}` : name);
      setAttribute(input, 'aria-invalid', wrong ? 'true' : null);
      // The field is as wide as what stands in it, so the unit follows the number.
      setAttribute(input, 'size', Math.max(2, (typing ? input.value : next).length));
      input.disabled = disabled;
      setAttribute(input, 'inputmode', letters ? 'text' : 'decimal');
      setText(unit, unitText);
    },
  };
}
