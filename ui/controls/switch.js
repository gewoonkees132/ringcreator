// A switch between a few choices that are all in sight: A pair | One ring, EN | NL, Polished
// | Matte. For the keyboard and for screen readers it is a radio group (section 11).

import { listenToArrows, setTabStop } from '../a11y.js';
import { el, setAttribute, setText } from '../dom.js';

/**
 * @param {{options: string[], onChoose: (option: string) => void, small?: boolean, notes?: HTMLElement[]}} settings
 *   `notes` has an element with a text about each option, which a screen reader reads with it
 */
export function createSwitch({ options, onChoose, small = false, notes = [] }) {
  const buttons = options.map((option, index) => el('button.segment', { role: 'radio', 'aria-describedby': notes[index]?.id, on: { click: () => onChoose(option) } }));
  const element = el(small ? 'div.switch.small' : 'div.switch', { role: 'radiogroup' }, ...buttons);
  const inSight = () => buttons.filter((button) => !button.hidden);
  listenToArrows(element, inSight, (button) => onChoose(options[buttons.indexOf(button)]));
  return {
    element,
    /**
     * @param {{name: string, labels: string[], names?: string[], chosen: string | null, shown?: string[], barred?: string | null}} state
     *   `name` is what the switch is about; `names` are fuller names where a label is short; `shown`
     *   are the options there are now, where that changes; `barred` is one that can be reached and pressed, and
     *   `onChoose` says why it does not fit
     */
    update({ name, labels, names, chosen, shown = options, barred = null }) {
      setAttribute(element, 'aria-label', name);
      buttons.forEach((button, index) => {
        button.hidden = !shown.includes(options[index]);
        setText(button, labels[index]);
        setAttribute(button, 'aria-label', names?.[index]);
        setAttribute(button, 'aria-checked', String(options[index] === chosen));
        setAttribute(button, 'aria-disabled', options[index] === barred ? 'true' : null);
      });
      setTabStop(inSight(), buttons[options.indexOf(chosen)]);
    },
  };
}
