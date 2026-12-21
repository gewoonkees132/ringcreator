// The chips that choose which control stands under the thumb (design document, sections 3.2,
// 3.3 and 3.5): Width | Thickness, or Dome | Inside curve | Edges. The one on show is dark. A
// pick may show the value it leads to, and a blue dot where the two rings differ in it. For
// the keyboard it is a radio group.

import { listenToArrows, setTabStop } from '../a11y.js';
import { el, setAttribute, setText } from '../dom.js';

/** @param {{options: string[], onChoose: (option: string) => void}} settings */
export function createPicks({ options, onChoose }) {
  const picks = options.map((option) => {
    const name = el('span.pick-name');
    const value = el('b.pick-value');
    return { option, name, value, button: el('button.pick', { role: 'radio', on: { click: () => onChoose(option) } }, name, value) };
  });
  const element = el('div.picks', { role: 'radiogroup' }, ...picks.map((pick) => pick.button));
  const shown = () => picks.filter((pick) => !pick.button.hidden);
  listenToArrows(element, () => shown().map((pick) => pick.button), (button) => onChoose(picks.find((pick) => pick.button === button).option));
  return {
    element,
    /** Scrolls the row so that a pick is in sight, where there are more than fit. */
    reveal: (option) => picks.find((pick) => pick.option === option).button.scrollIntoView({ block: 'nearest', inline: 'nearest' }),
    /**
     * @param {{name: string, items: {[option: string]: {name: string, value?: string, dot?: string | null}}, chosen: string}} state
     *   an option without an item is not on show; `dot` is what its blue dot means, in words
     */
    update({ name, items, chosen }) {
      setAttribute(element, 'aria-label', name);
      for (const pick of picks) {
        const item = items[pick.option];
        pick.button.hidden = !item;
        setText(pick.name, item?.name ?? '');
        setText(pick.value, item?.value ?? '');
        pick.value.hidden = !item?.value;
        pick.button.classList.toggle('dot', Boolean(item?.dot));
        setAttribute(pick.button, 'aria-label', item?.dot ? `${item.name}, ${item.value ?? ''}, ${item.dot}` : null);
        setAttribute(pick.button, 'aria-checked', String(pick.option === chosen));
      }
      setTabStop(shown().map((pick) => pick.button), picks.find((pick) => pick.option === chosen)?.button);
    },
  };
}
