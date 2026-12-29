// Details (design document, section 26): the row under the metals that says what ring A has,
// and the panel behind it, which opens in the place of the metals. ui/steps/metal.js puts both
// in its step; model.place() says which of the three places is open.

import { detailsRow } from '../../core/describe.js';
import { hasDetail } from '../../core/library.js';
import { createInfo } from '../controls/info.js';
import { el, icon, setAttribute, setText } from '../dom.js';
import { ringAlone } from '../hand.js';
import { createPlaces } from '../values/details.js';
import { createOnly } from '../values/only.js';
import { createNext } from './parts.js';

export function createDetails({ model, say }) {
  const { library, words, stage } = model;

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
  const only = createOnly({ model, control: () => 'choice' });
  const places = createPlaces({ model, info: createInfo({ model, say }), onShape: () => model.goTo('shape') });
  const backText = el('span');
  const back = el('button.back.signed', { on: { click: close } }, icon('back'), backText);
  const next = createNext(model);
  const body = el('div.panel-body.details');
  const foot = el('div.panel-foot');
  let phone = false;
  let isOpen = false; // whether the panel is on show

  function open() {
    model.openPlace();
    title.focus({ preventScroll: true }); // the panel stands where it has something to show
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
    const wanted = JSON.stringify([request, window.devicePixelRatio, stage.returns()]);
    if (wanted === drawn) return;
    drawn = wanted;
    stage.picture(request).then((canvas) => { if (drawn === wanted) picture.replaceChildren(canvas); }, () => {});
  }

  function updateRow() {
    const { text, other, action } = detailsRow(model.design(), library, words.all);
    const behind = other === null ? '' : `${words.t('format.separator')}${other}`;
    const has = hasDetail(model.built());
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
    places.update(only.update(true, model.place()) && phone);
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
      const parts = places.arrange(layout);
      body.replaceChildren(title, ...(phone ? [] : [intro]), only.element, ...parts);
      // Stacked the icon of Metal in the bar leads back.
      foot.replaceChildren(phone ? places.picks : back, next.element);
    },

    update() {
      const opens = !isOpen;
      isOpen = model.place() !== null;
      body.hidden = !isOpen;
      foot.hidden = !isOpen;
      if (isOpen) updatePanel();
      else updateRow();
      if (isOpen && opens) places.reveal();
    },

    /** The step came on show, or its layout changed. */
    shown() {
      if (isOpen) {
        places.draw();
        places.reveal();
      } else draw();
    },
  };
}
