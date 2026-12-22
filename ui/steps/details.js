// Details (design document, section 26): the row under the metals that says what ring A has,
// and the panel behind it, which opens in the place of the metals. ui/steps/metal.js puts both
// in its step. Of the three places the panel has the surface; model.place() says which is open.

import { detailsRow } from '../../core/describe.js';
import { hasDetail } from '../../core/library.js';
import { el, icon, setAttribute, setText } from '../dom.js';
import { ringAlone } from '../hand.js';
import { createPlace } from '../values/details.js';
import { createOnly } from '../values/only.js';
import { createNext } from './parts.js';

export function createDetails({ model }) {
  const { words, stage } = model;

  // The row: a picture of the ring from close by, what it has, and a plus or a pencil. Stacked
  // it is a chip beside Next, with the words only.
  const picture = el('span.row-picture');
  const [rowName, rowText, rowOther] = [el('b.row-title'), el('span'), el('span')];
  const sign = el('span.row-sign');
  const row = el('button.row.details-row', { on: { click: open } }, picture,
    el('span.row-words', {}, rowName, el('span.row-text', {}, rowText, rowOther)), sign);
  let signed = null; // whether the pencil is on show
  let drawn = '';

  // The panel. It takes the focus on its headline, and gives it back to the row.
  const title = el('h1', { tabindex: -1 });
  const intro = el('p.lede');
  const only = createOnly({ model, property: 'surface', control: () => 'choice' });
  const surface = createPlace({ model, place: 'surface' });
  const backText = el('span');
  const back = el('button.back.signed', { on: { click: close } }, icon('back'), backText);
  const next = createNext(model);
  const body = el('div.panel-body.details');
  const foot = el('div.panel-foot');
  const under = el('div.setting-row');
  let phone = false;
  let isOpen = false; // whether the panel is on show

  function open() {
    model.openPlace('surface');
    title.focus();
  }

  function close() {
    model.openPlace(null);
    row.focus();
  }

  /** Puts ring A as it is on the row. The chip has no picture. */
  function draw() {
    const { clientWidth: width, clientHeight: height } = picture;
    if (!width || !height) return;
    const request = { view: 'detailCard', design: ringAlone(model.design(), 0), width, height };
    const wanted = JSON.stringify([request, window.devicePixelRatio]);
    if (wanted === drawn) return;
    drawn = wanted;
    stage.picture(request).then((canvas) => { if (drawn === wanted) picture.replaceChildren(canvas); }, () => {});
  }

  function updateRow() {
    const { text, other, action } = detailsRow(model.design(), words.all);
    const behind = other === null ? '' : `${words.t('format.separator')}${other}`;
    const has = hasDetail(model.ring());
    setText(rowName, words.t('details.title'));
    setText(rowText, text);
    setText(rowOther, behind);
    if (signed !== has) {
      signed = has;
      sign.replaceChildren(icon(has ? 'pencil' : 'plus'));
    }
    // The symbol stands for the word, which is part of the name and shows on hover.
    setAttribute(row, 'aria-label', `${words.t('details.title')}. ${text}${behind}. ${action}`);
    setAttribute(sign, 'title', action);
    draw();
  }

  function updatePanel() {
    setText(title, words.t('details.title'));
    setText(intro, words.t('details.intro'));
    // Stacked the line about ring B takes the place of the sentence.
    surface.sentence.hidden = only.update() && phone;
    surface.update();
    setText(backText, model.stepName('metal'));
    setAttribute(back, 'aria-label', words.t('details.back'));
    next.update();
  }

  return {
    row,
    body,
    foot,

    arrange(layout) {
      phone = layout === 'phone';
      title.classList.toggle('unseen', phone);
      if (phone) {
        // What can be set on a choice stands beside the way back, so that the cards never move.
        under.replaceChildren(back, ...surface.settings);
        body.replaceChildren(title, only.element, surface.sentence, surface.cards, under);
        foot.replaceChildren(next.element);
      } else {
        body.replaceChildren(title, intro, only.element, surface.cards, surface.sentence, ...surface.settings);
        foot.replaceChildren(back, next.element);
      }
    },

    update() {
      const opens = !isOpen;
      isOpen = model.place() !== null;
      body.hidden = !isOpen;
      foot.hidden = !isOpen;
      if (isOpen) updatePanel();
      else updateRow();
      if (isOpen && opens) surface.reveal();
    },

    /** The step came on show, or its layout changed. */
    shown() {
      if (isOpen) {
        surface.draw();
        surface.reveal();
      } else draw();
    },
  };
}
