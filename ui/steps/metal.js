// Metal (design document, sections 3.4 and 26): the karat of the golds, five metals with a
// picture of the couple's own ring, its weight and its value, and the row Details, whose panel
// opens in their place. Stacked the five are small cards in one row, with the chosen metal in
// words above them.

import { metalName } from '../../core/describe.js';
import { findMetal } from '../../core/library.js';
import { el, setText } from '../dom.js';
import { createMetals } from '../values/metal.js';
import { createOnly } from '../values/only.js';
import { createDetails } from './details.js';
import { createBack, createNext } from './parts.js';

export function createMetal({ model }) {
  const { library, words } = model;
  const title = el('h1');
  const metals = createMetals({ model });
  const explain = el('p.explain');
  const only = createOnly({ model, property: 'metal', control: () => 'rows' });
  const details = createDetails({ model });
  const [metalText, metalLine] = [el('b'), el('span')];
  const sentence = el('p.sentence', { 'aria-live': 'polite' }, el('span', {}, metalText, ' ', metalLine));
  const back = createBack(model);
  const next = createNext(model);
  const body = el('div.panel-body');
  const foot = el('div.panel-foot');
  const element = el('div.step-panel.metal', {}, body, foot, details.body, details.foot);
  let phone = false;

  return {
    id: 'metal',
    element,
    heading: null,

    arrange(layout) {
      phone = layout === 'phone';
      title.classList.toggle('unseen', phone);
      if (phone) {
        body.replaceChildren(title, only.element, sentence, metals.rows, metals.karat);
        foot.replaceChildren(details.row, next.element);
      } else {
        body.replaceChildren(title, only.element, metals.karat, explain, metals.rows, details.row);
        foot.replaceChildren(back.element, next.element);
      }
      details.arrange(layout);
    },

    update() {
      const open = model.place() !== null;
      body.hidden = open;
      foot.hidden = open;
      details.update();
      if (open) return;
      const { metal } = model.ring();
      setText(title, model.stepName('metal'));
      setText(explain, words.t('metal.karat.explain'));
      metals.update();
      sentence.hidden = only.update() && phone;
      setText(metalText, `${metalName(metal, library, words.all, true)}. `);
      setText(metalLine, words.t(`metal.${findMetal(library, metal).family}.sentence`));
      back.update();
      next.update();
    },

    shown() {
      if (model.place() === null) metals.draw();
      details.shown();
    },
  };
}
