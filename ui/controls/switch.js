// A switch between a few choices that are all in sight: A pair | One ring, EN | NL, Polished
// | Matte. For the keyboard and for screen readers it is a radio group (section 11).

import { listenToArrows, setTabStop } from '../a11y.js';
import { el, setAttribute, setText } from '../dom.js';

/**
 * @param {{options: string[], onChoose: (option: string) => void, small?: boolean}} settings
 */
export function createSwitch({ options, onChoose, small = false }) {
  const buttons = options.map((option) => el('button.segment', { role: 'radio', on: { click: () => onChoose(option) } }));
  const element = el(small ? 'div.switch.small' : 'div.switch', { role: 'radiogroup' }, ...buttons);
  listenToArrows(element, () => buttons, (button) => onChoose(options[buttons.indexOf(button)]));
  return {
    element,
    /**
     * @param {{name: string, labels: string[], names?: string[], chosen: string | null}} state
     *   `name` is what the switch is about; `names` are fuller names where a label is short
     */
    update({ name, labels, names, chosen }) {
      setAttribute(element, 'aria-label', name);
      buttons.forEach((button, index) => {
        setText(button, labels[index]);
        setAttribute(button, 'aria-label', names?.[index]);
        setAttribute(button, 'aria-checked', String(options[index] === chosen));
      });
      setTabStop(buttons, buttons[options.indexOf(chosen)]);
    },
  };
}
