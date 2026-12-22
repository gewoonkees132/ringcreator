// The info button (design document, section 26): one short fact about a choice, for who wants to
// know more. It stands behind the last word of the sentence of that choice. A press opens a small
// note; a second press, Escape, a press elsewhere, the focus that moves on and another choice
// close it. The focus stays on the button, and a screen reader is told the fact.

import { el, icon, isStacked, setAttribute, setText, whole } from '../dom.js';

const GAP = 6; // pixels between the note and what it is about
const EDGE = 14; // pixels the note keeps from the sides of the panel

/** @param {{model: object, say: (text: string) => void}} options `say` tells a screen reader */
export function createInfo({ model, say }) {
  const button = el('button.info-button', { 'aria-expanded': 'false', on: { click: () => (note.hidden ? open() : close()) } }, icon('info'));
  // A press on the note closes it once it is done: a finger would press what lies under it otherwise.
  const note = el('span.info-note', { on: { click: () => close() } });
  const element = el('span.info', {}, button, note);
  let fact = null; // what the note says; null where the choice has none, and no button
  let words = null; // the sentence it stands behind
  let cards = null; // or what holds the cards it lies on, each with a sentence of its own
  note.hidden = true;

  function open() {
    setText(note, fact);
    note.hidden = false;
    setAttribute(button, 'aria-expanded', 'true');
    button.focus({ preventScroll: true }); // Safari gives a pressed button no focus
    place();
    say(fact);
  }

  function close() {
    if (note.hidden) return;
    note.hidden = true;
    setText(note, '');
    setAttribute(button, 'aria-expanded', 'false');
  }

  /** The words it is about. They keep room for it behind the last one (app.css). */
  const about = () => words ?? cards?.querySelector('[aria-checked="true"] .info-room');

  /** Under the button, clear of the foot of the panel. Where there is no room for that over the words; stacked always, on the stage. */
  function place() {
    const at = button.getBoundingClientRect();
    const panel = button.closest('.panel').getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = note;
    const stacked = isStacked();
    const left = Math.max(panel.left + EDGE, Math.min(panel.right - EDGE - width, at.left + (at.width - width) / 2));
    const over = stacked || at.bottom + GAP + height > button.closest('.panel-body').getBoundingClientRect().bottom;
    note.style.left = stacked ? '' : `${Math.round(left)}px`; // app.css has its place on the stage
    note.style.top = `${Math.round(over ? about().getBoundingClientRect().top - GAP - height : at.bottom + GAP)}px`;
  }

  /** A card is a button, and a button cannot hold another one: so this one is laid on the chosen card. */
  function lay() {
    const last = cards && [...(about()?.getClientRects() ?? [])].pop();
    if (!last) return;
    const from = cards.getBoundingClientRect();
    element.style.left = `${last.right - from.left}px`;
    element.style.top = `${last.top + last.height / 2 - from.top}px`;
  }
  const watch = new ResizeObserver(lay);
  document.fonts.addEventListener('loadingdone', lay);

  element.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || note.hidden) return;
    event.stopPropagation();
    close();
  });
  button.addEventListener('blur', ({ relatedTarget }) => {
    // Safari hands the focus to the panel when the button is pressed: that is not moving on.
    if (relatedTarget && !relatedTarget.contains(button)) close();
  });
  document.addEventListener('pointerdown', ({ target }) => { if (!element.contains(target)) close(); });
  document.addEventListener('scroll', ({ target }) => { if (target.contains(button)) close(); }, true);
  window.addEventListener('resize', close);
  model.on((kind) => { if (kind === 'step') close(); });

  return {
    /** Puts it in a text, behind these words. */
    behind(sentence) {
      [words, cards] = [sentence, null];
      element.style.left = '';
      element.style.top = '';
      words.after(element);
    },

    /** Lays it on the chosen one of the cards in this holder. */
    over(holder) {
      [words, cards] = [null, holder];
      holder.append(element);
      watch.observe(holder);
    },

    /** @param {string | null} next the fact about the choice, or null */
    update(next) {
      const text = next && whole(next);
      if (text !== fact) close();
      fact = text;
      // Undo can take the button away while it has the focus.
      if (fact === null && document.activeElement === button) button.closest('[role="tabpanel"]').focus({ preventScroll: true });
      element.hidden = fact === null;
      words?.classList.toggle('info-room', fact !== null);
      for (const name of ['aria-label', 'title']) setAttribute(button, name, model.words.t('info.name'));
      lay();
    },
  };
}
