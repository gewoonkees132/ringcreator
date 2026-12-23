// Cards with a picture, of which one is chosen: the starting designs and the shapes (design
// document, sections 3.1 and 3.2). Side by side they stand in two columns, with a divider
// before the ones that do not match the chips; stacked they are a film strip.

import { listenToArrows, setTabStop } from '../a11y.js';
import { el, icon, setAttribute, setText } from '../dom.js';

/**
 * @param {{ids: string[], onChoose: (id: string) => void}} options
 */
export function createCards({ ids, onChoose }) {
  const divider = el('p.cards-divider');
  const none = el('p.cards-none');
  const cards = new Map(ids.map((id) => {
    const picture = el('span.card-picture');
    const title = el('b.card-title');
    const text = el('span.card-text');
    const button = el('button.card', { role: 'radio', on: { click: () => onChoose(id) } },
      picture, el('span.card-words', {}, title, text), el('span.card-check', {}, icon('check')));
    return [id, { id, button, picture, title, text }];
  }));
  const element = el('div.cards', { role: 'radiogroup' });
  let order = ''; // the order on show, so cards change places only when it changes
  let shown = [];

  const buttons = () => shown.map((id) => cards.get(id).button);
  listenToArrows(element, buttons, (button) => onChoose(shown[buttons().indexOf(button)]));

  return {
    element,

    /**
     * @param {{
     *   name: string,
     *   sorted: {matching: {id: string}[], others: {id: string}[], none: boolean},
     *   words: (id: string) => {title: string, lines: (string | Node)[]},
     *   divider?: string, none?: string, chosen: string | null, barred?: (id: string) => boolean,
     * }} state `sorted` is what core/tags.js gives; `words` are the words on a card; `divider`
     *   and `none` belong to cards that chips can sort; `barred` are the ones the ring has no room
     *   for: these can be reached and pressed, and `onChoose` says why
     */
    update({ name, sorted, words, divider: dividerText = '', none: noneText = '', chosen, barred = () => false }) {
      setAttribute(element, 'aria-label', name);
      setText(divider, dividerText);
      setText(none, noneText);
      const next = [sorted.none, ...sorted.matching.map((card) => card.id), '|', ...sorted.others.map((card) => card.id)].join(' ');
      if (next !== order) {
        const focused = document.activeElement;
        order = next;
        shown = [...sorted.matching, ...sorted.others].map((card) => card.id);
        element.replaceChildren(
          ...(sorted.none ? [none] : []),
          ...sorted.matching.map((card) => cards.get(card.id).button),
          ...(sorted.others.length ? [divider, ...sorted.others.map((card) => cards.get(card.id).button)] : []),
        );
        if (element.contains(focused)) focused.focus();
        element.scrollLeft = 0;
      }
      for (const { id, button, title, text } of cards.values()) {
        const { title: heading, lines } = words(id);
        setText(title, heading);
        // Lines are text, or a node where part of a line is set in italics.
        if (text.dataset.lines !== lines.map((line) => line.textContent ?? line).join('\n')) {
          text.replaceChildren(...lines.map((line) => el('span.card-line', {}, line)));
          text.dataset.lines = lines.map((line) => line.textContent ?? line).join('\n');
        }
        // Stacked the lines are not on show; the name still says all of it.
        setAttribute(button, 'aria-label', [heading, ...lines.map((line) => line.textContent ?? line)].join('. '));
        setAttribute(button, 'aria-checked', String(id === chosen));
        setAttribute(button, 'aria-disabled', barred(id) ? 'true' : null);
        button.classList.toggle('dim', barred(id) || (id !== chosen && sorted.others.some((card) => card.id === id)));
      }
      setTabStop(buttons(), cards.get(chosen)?.button);
    },

    /** Gives the focus to the chosen card, when what had it is gone. */
    focus: () => element.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true }),

    /** Puts a picture on a card: a canvas the stage made, or an image kept from the last visit. */
    setPicture(id, picture) {
      cards.get(id).picture.replaceChildren(picture);
    },

    /** The size of the pictures' slot in CSS pixels, or null while the cards are not on show. */
    slot() {
      const { clientWidth: width, clientHeight: height } = cards.get(ids[0]).picture;
      return width > 0 && height > 0 ? { width, height } : null;
    },

    /**
     * Brings a card to the middle of a film strip, as far as it goes: at once, or `following` a
     * choice, when it moves only for a card of which a part is out of sight.
     */
    reveal(id, following = false) {
      const button = cards.get(id)?.button;
      if (!button || element.scrollWidth <= element.clientWidth) return;
      const room = element.clientWidth - button.offsetWidth;
      const left = button.offsetLeft - element.offsetLeft;
      const inSight = left >= element.scrollLeft && left <= element.scrollLeft + room;
      if (following && inSight) return;
      element.scrollTo({ left: Math.max(0, left - room / 2), behavior: following ? 'auto' : 'instant' });
    },
  };
}
