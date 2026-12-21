// Helpers for the keyboard and for screen readers (design document, section 11).

import { el } from './dom.js';

/** The keys that move through a group, and how far. */
const MOVES = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/**
 * Makes a group one stop of the Tab key, with the arrow keys, Home and End inside it: a
 * tab list, a radio group. The group's items may change places; they are read at each key.
 * @param {HTMLElement} group
 * @param {() => HTMLElement[]} items in the order they show, those that can be reached only
 * @param {(item: HTMLElement) => void} go the item the keys moved to; it has the focus already
 */
export function listenToArrows(group, items, go) {
  group.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const list = items();
    const at = list.indexOf(event.target.closest('[role="tab"], [role="radio"]'));
    if (at < 0) return;
    let next;
    if (event.key in MOVES) next = (at + MOVES[event.key] + list.length) % list.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = list.length - 1;
    else return;
    event.preventDefault();
    list[next].focus();
    if (next !== at) go(list[next]);
  });
}

/** Gives the Tab key one item of a group to stop at: the chosen one, or else the first. */
export function setTabStop(items, chosen) {
  const stop = chosen ?? items[0];
  for (const item of items) item.tabIndex = item === stop ? 0 : -1;
}

/**
 * A line that only a screen reader hears, politely. Saying the same thing twice in a row
 * is heard twice.
 */
export function createAnnouncer() {
  const lines = [0, 1].map(() => el('div.unseen', { role: 'status' }));
  let turn = 0;
  return {
    elements: lines,
    say(text) {
      lines[turn].textContent = '';
      turn = 1 - turn;
      lines[turn].textContent = text;
    },
  };
}
