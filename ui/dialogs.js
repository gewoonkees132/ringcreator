// The dialogs (design document, sections 2 and 8): the browser's own <dialog>, which keeps
// the focus inside, closes on Escape and gives the focus back. In M1: About; the dialog for
// a link over an own design joins it in build step 7a.

import { el, icon, setAttribute, setText } from './dom.js';

const SOURCE = 'https://github.com/gewoonkees132/ringcreator';

/** The one small panel that says what the app is. */
export function createAbout({ words }) {
  const title = el('h2', { id: 'about-title' });
  const text = el('p');
  const licence = el('span');
  const source = el('a.link', { href: SOURCE, target: '_blank', rel: 'noopener' });
  const privacy = el('p');
  const credits = el('p');
  const close = el('button.icon-button.dialog-close', { on: { click: () => element.close() } }, icon('close'));
  const element = el('dialog.dialog', { 'aria-labelledby': 'about-title' },
    el('div.dialog-body', {}, title, close, text, el('p', {}, licence, ' ', source), privacy, credits));
  // A press on the dim part round the panel closes it.
  element.addEventListener('click', (event) => { if (event.target === element) element.close(); });
  return {
    element,
    open: () => element.showModal(),
    update() {
      setText(title, words.t('about.title'));
      setText(text, words.t('about.text'));
      setText(licence, words.t('about.licence'));
      setText(source, words.t('about.source'));
      setText(privacy, words.t('about.privacy'));
      setText(credits, words.t('about.credits'));
      setAttribute(close, 'aria-label', words.t('frame.close'));
    },
  };
}
