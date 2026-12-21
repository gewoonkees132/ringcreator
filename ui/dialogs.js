// The dialogs (design document, sections 2 and 8): the browser's own <dialog>, which keeps
// the focus inside, closes on Escape and gives the focus back: About, the dialog for a link
// over an own design, and the link to copy by hand.

import { alsoLine, linkCardLines } from '../core/describe.js';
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

/**
 * A link over an own design (section 8): both as cards, with the lines that differ in blue.
 * Closing it any other way than by "Open the link" keeps the visitor's own design.
 * @param {{model: object}} options ui/model.js
 */
export function createLinkDialog({ model }) {
  const { library, words } = model;
  const title = el('h2', { id: 'link-title' });
  const text = el('p.lede', { id: 'link-text' });
  const cards = ['from', 'yours'].map((side) => {
    const picture = el('span.card-picture');
    const name = el('b.card-title');
    const lines = Array.from({ length: 4 }, () => el('span.card-line'));
    return { side, picture, name, lines, element: el('div.card.link-card', {}, picture, el('div.card-words', {}, name, ...lines)) };
  });
  const keep = el('button.button', { autofocus: true, on: { click: () => element.close() } });
  const open = el('button.button.primary', {
    on: {
      click() {
        const { onOpen } = asked;
        element.close();
        onOpen();
      },
    },
  });
  const element = el('dialog.dialog.link-dialog', { 'aria-labelledby': 'link-title', 'aria-describedby': 'link-text', on: { close: closed } },
    el('div.dialog-body', {}, title, text, el('div.link-cards', {}, ...cards.map((card) => card.element)), el('div.dialog-actions', {}, keep, open)));
  let asked = null;

  // The event comes a moment later: by then another link may have opened the dialog again.
  function closed() {
    if (!element.open) asked = null;
  }

  /** The rings as they are, once the 3D is there. */
  function draw(picture, design, now) {
    picture.replaceChildren();
    const { width, height } = picture.getBoundingClientRect();
    model.stage.picture({ view: 'designCard', design, width: Math.round(width), height: Math.round(height) }).then((shared) => {
      if (asked !== now) return;
      // The same picture may be wanted twice, and a canvas stands in the page once: a copy.
      const canvas = el('canvas', { width: shared.width, height: shared.height });
      canvas.getContext('2d').drawImage(shared, 0, 0);
      picture.replaceChildren(canvas);
    }, () => {});
  }

  return {
    element,
    /**
     * @param {{theirs: object, compared: object, onOpen: () => void}} question `theirs` is the
     *   design of the link, `compared` what compareDesigns gave for it and the visitor's own
     */
    ask(question) {
      asked = question;
      const { theirs, compared } = question;
      const designs = [theirs, model.design()];
      const differs = [compared.lines.metal, compared.lines.width, compared.lines.profile, true];
      const also = compared.also.length ? alsoLine(compared.also, words.all) : '';
      setText(title, words.t('message.link.title'));
      setText(text, words.t('message.link.text'));
      setText(keep, words.t('message.link.keep'));
      setText(open, words.t('message.link.open'));
      if (!element.open) element.showModal();
      cards.forEach(({ side, picture, name, lines }, index) => {
        setText(name, words.t(`message.link.${side}`));
        [...linkCardLines(designs[index], library, words.all), also].forEach((line, at) => {
          setText(lines[at], line);
          lines[at].classList.toggle('differs', differs[at]);
        });
        draw(picture, designs[index], question);
      });
    },
  };
}

/** The link in a field, for a browser that does not let the app copy it (section 8). */
export function createLinkField({ words }) {
  const title = el('h2', { id: 'copy-title' });
  const label = el('label', { for: 'copy-link' });
  const field = el('input.link-field', { id: 'copy-link', type: 'text', readonly: true, on: { focus: () => field.select() } });
  const close = el('button.icon-button.dialog-close', { on: { click: () => element.close() } }, icon('close'));
  const element = el('dialog.dialog', { 'aria-labelledby': 'copy-title' }, el('div.dialog-body', {}, title, label, field, close));
  element.addEventListener('click', (event) => { if (event.target === element) element.close(); });
  return {
    element,
    show(link) {
      setText(title, words.t('done.link.title'));
      setText(label, words.t('message.copy-failed'));
      setAttribute(close, 'aria-label', words.t('frame.close'));
      field.value = link;
      if (!element.open) element.showModal();
      field.focus();
      field.select();
    },
  };
}
