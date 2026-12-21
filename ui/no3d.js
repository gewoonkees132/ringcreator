// A browser that cannot show the rings in 3D (design document, section 8 "No 3D", D80): one
// message in the place of the steps and the stage, under the top bar, with a link that takes
// the design along. Undo, the language and the menu of the top bar go on working.

import { el, icon, setAttribute, setText } from './dom.js';

/** @param {{model: object, share: object}} options `share` is ui/share.js */
export function createNo3d({ model, share }) {
  const { words } = model;
  const title = el('h1', { id: 'no3d-title' });
  const text = el('p', { id: 'no3d-text' });
  const field = el('input.link-field', { type: 'text', readonly: true, 'aria-labelledby': 'no3d-text', on: { focus: () => field.select() } });
  const copyText = el('span');
  const copy = el('button.button', { on: { click: () => share.press(false) } }, icon('copy'), copyText);
  const hint = el('p.no3d-hint');
  const again = el('button.button.primary', { on: { click: press } });
  const card = el('div.no3d-card', { role: 'alert' }, title, text, el('div.no3d-link', {}, field, copy), hint, again);
  const element = el('section.no3d', { tabindex: -1, 'aria-labelledby': 'no3d-title', 'aria-describedby': 'no3d-text' }, card);
  let retry = null;
  element.hidden = true;

  function press() {
    if (again.getAttribute('aria-busy') === 'true') return;
    again.setAttribute('aria-busy', 'true');
    retry();
  }

  function update() {
    if (element.hidden) return;
    setText(title, words.tn('message.no3d.title', model.ringCount()));
    setText(text, words.t('message.no3d.text'));
    setText(copyText, words.t('message.no3d.copy'));
    setText(hint, words.t('message.no3d.hint'));
    setText(again, words.t('message.no3d.retry'));
    again.hidden = retry === null;
    share.link().then((link) => { if (field.value !== link) field.value = link; }, () => {});
  }

  return {
    element,
    update,
    /** @param {(() => void) | null} onRetry what "Try again" does; null leaves the button out */
    show(onRetry) {
      retry = onRetry;
      setAttribute(again, 'aria-busy', null);
      element.hidden = false;
      update();
    },
    hide() {
      element.hidden = true;
    },
    isOn: () => !element.hidden,
  };
}
