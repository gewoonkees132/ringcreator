// A button that opens a small panel under it: the "more" menu of the top bar (design
// document, section 2). It closes on Escape, on a press outside it and when the focus leaves.

import { el, icon, setAttribute } from '../dom.js';

/** @param {{iconName: string, content: Node[]}} options */
export function createMenu({ iconName, content }) {
  const button = el('button.icon-button', { 'aria-expanded': 'false', on: { click: () => toggle(panel.hidden) } }, icon(iconName));
  const panel = el('div.menu-panel', {}, ...content);
  panel.hidden = true;
  const element = el('div.menu', {}, button, panel);

  function toggle(open) {
    panel.hidden = !open;
    setAttribute(button, 'aria-expanded', String(open));
  }

  element.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || panel.hidden) return;
    event.stopPropagation();
    toggle(false);
    button.focus();
  });
  element.addEventListener('focusout', (event) => {
    // No new focus: a press on something that takes none, which the listener below handles.
    if (event.relatedTarget && !element.contains(event.relatedTarget)) toggle(false);
  });
  document.addEventListener('pointerdown', (event) => {
    if (!panel.hidden && !element.contains(event.target)) toggle(false);
  });

  return {
    element,
    button,
    /** Closes after a choice. The focus goes to the button: what had it is hidden now. */
    close() {
      if (panel.contains(document.activeElement)) button.focus();
      toggle(false);
    },
    /** @param {{name: string}} state */
    update({ name }) {
      setAttribute(button, 'aria-label', name);
      setAttribute(button, 'title', name);
    },
  };
}
