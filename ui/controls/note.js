// A line that says what is unusual, what cannot be made, or what is worth knowing, with a
// button where there is something to do about it (design document, sections 3.3 and 11). Never
// colour alone: every kind has its own icon, and the words say it.

import { el, icon, setText } from '../dom.js';

const ICONS = { warning: 'warning', blocked: 'blocked', info: 'info' };

/** @returns a note that is hidden until `update` gives it something to say */
export function createNote() {
  const sign = el('span.note-sign');
  const title = el('b');
  const text = el('span');
  const button = el('button.link', {
    on: {
      click() {
        act?.();
        // A button that did its work goes, and would take the focus with it.
        if (!button.offsetParent && [button, document.body].includes(document.activeElement)) element.closest('[role="tabpanel"]')?.focus({ preventScroll: true });
      },
    },
  });
  // The status role reads a warning out politely, once it appears.
  const element = el('div.note', { role: 'status' }, sign, el('p', {}, title, text, button));
  let act = null;
  let kind = null;
  element.hidden = true;
  return {
    element,
    /**
     * @param {{kind: 'warning'|'blocked'|'info', title?: string, text: string, action?: string,
     *   onAction?: () => void} | null} state null hides the note
     */
    update(state) {
      element.hidden = state === null;
      if (state === null) {
        setText(title, '');
        setText(text, '');
        return;
      }
      if (kind !== state.kind) {
        kind = state.kind;
        element.className = `note ${kind}`;
        sign.replaceChildren(icon(ICONS[kind]));
      }
      setText(title, state.title ? `${state.title}. ` : '');
      setText(text, state.action ? `${state.text} ` : state.text);
      setText(button, state.action ?? '');
      button.hidden = !state.action;
      act = state.onAction ?? null;
    },
  };
}
