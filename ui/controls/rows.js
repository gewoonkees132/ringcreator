// The five metals (design document, section 3.4): rows with a picture, a sentence, and what
// the rings would weigh and be worth. Stacked they are five small cards in one row, with a
// short name each. A radio group (section 11).

import { listenToArrows, setTabStop } from '../a11y.js';
import { el, icon, setAttribute, setText } from '../dom.js';

/** @param {{ids: string[], onChoose: (id: string) => void}} options */
export function createRows({ ids, onChoose }) {
  const rows = ids.map((id) => {
    const parts = {
      picture: el('span.row-picture'), title: el('b.row-title'), text: el('span'),
      short: el('span.row-short', { 'aria-hidden': 'true' }), value: el('b.row-value'), weight: el('span.row-weight'),
    };
    const button = el('button.row', { role: 'radio', on: { click: () => onChoose(id) } },
      parts.picture, el('span.row-words', {}, parts.title, el('span.row-text', {}, parts.text)), parts.short,
      el('span.row-figures', {}, parts.value, parts.weight), el('span.row-check', {}, icon('check')));
    return { id, button, ...parts };
  });
  const buttons = rows.map((row) => row.button);
  const element = el('div.rows', { role: 'radiogroup' }, ...buttons);
  listenToArrows(element, () => buttons, (button) => onChoose(ids[buttons.indexOf(button)]));
  return {
    element,
    /**
     * @param {{name: string, chosen: string, words: (id: string) =>
     *   {title: string, text: string, short: string, value: string, weight: string, room: boolean}}} state
     *   `room` keeps room for the info button behind the text
     */
    update({ name, chosen, words }) {
      setAttribute(element, 'aria-label', name);
      for (const { id, button, ...parts } of rows) {
        const { room, ...texts } = words(id);
        parts.text.classList.toggle('info-room', room);
        for (const [key, text] of Object.entries(texts)) setText(parts[key], text);
        // Stacked the long words are not on show; the name still says all of it.
        setAttribute(button, 'aria-label', `${texts.title}. ${texts.text} ${texts.value}, ${texts.weight}`);
        setAttribute(button, 'aria-checked', String(id === chosen));
      }
      setTabStop(buttons, buttons[ids.indexOf(chosen)]);
    },
    setPicture(id, picture) {
      rows[ids.indexOf(id)].picture.replaceChildren(picture);
    },
    /** The size of the pictures' slot in CSS pixels, or null while the rows are not on show. */
    slot() {
      const { clientWidth: width, clientHeight: height } = rows[0].picture;
      return width > 0 && height > 0 ? { width, height } : null;
    },
  };
}
