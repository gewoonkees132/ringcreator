// The Look and Feel chips (design document, sections 3.1 and 3.2, D103): toggle buttons in
// two groups. Side by side each group is a row with its name; stacked they share one row
// that scrolls sideways. Start and Shape each have a set of their own, on the same choice.

import { el, setAttribute, setText } from '../dom.js';

/** @param {{library: object, onToggle: (tag: string) => void}} options */
export function createChips({ library, onToggle }) {
  const chips = new Map();
  const groups = library.tags.map((group) => {
    const label = el('span.chips-name');
    const buttons = group.tags.map((tag) => {
      const button = el('button.chip', { on: { click: () => onToggle(tag) } });
      chips.set(tag, button);
      return button;
    });
    return { id: group.id, label, element: el('div.chips-group', { role: 'group' }, label, ...buttons) };
  });
  const element = el('div.chips', {}, ...groups.map((group) => group.element));
  // Chrome leaves a chip that stands half past the side of its row where it is.
  element.addEventListener('focusin', ({ target }) => { if (target.matches(':focus-visible')) target.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
  return {
    element,
    /** @param {{words: object, chosen: string[]}} state `chosen` holds the ids of the chips that are on */
    update({ words, chosen }) {
      for (const { id, label, element } of groups) {
        setText(label, words.t(`tag.group.${id}`));
        setAttribute(element, 'aria-label', words.t(`tag.group.${id}`));
      }
      for (const [tag, button] of chips) {
        setText(button, words.t(`tag.${tag}`));
        setAttribute(button, 'aria-pressed', String(chosen.includes(tag)));
      }
    },
  };
}
