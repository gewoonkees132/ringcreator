// Metal (design document, section 3.4): the karat of the golds, five metals with a picture of
// the couple's own ring, its weight and its value, and the finish. Stacked the five are small
// cards in one row, with the chosen metal in words above them.

import { metalName } from '../../core/describe.js';
import { findMetal } from '../../core/library.js';
import { el, setText } from '../dom.js';
import { createFinish, createMetals } from '../values/metal.js';
import { createOnly } from '../values/only.js';
import { createBack, createNext } from './parts.js';

export function createMetal({ model }) {
  const { library, words } = model;
  const title = el('h1');
  const lede = el('p.lede');
  const metals = createMetals({ model });
  const explain = el('p.explain');
  const finish = createFinish({ model });
  const finishName = el('b.field-name');
  const finishRow = el('div.finish', {}, finishName, finish.element);
  const only = {
    metal: createOnly({ model, property: 'metal', control: () => 'rows' }),
    finish: createOnly({ model, property: 'finish', control: () => 'switch' }),
  };
  const [metalText, metalLine] = [el('b'), el('span')];
  const sentence = el('p.sentence', { 'aria-live': 'polite' }, el('span', {}, metalText, ' ', metalLine));
  const back = createBack(model);
  const next = createNext(model);
  const body = el('div.panel-body');
  const foot = el('div.panel-foot');
  const element = el('div.step-panel.metal', {}, body, foot);
  const switches = el('div.switches');
  let phone = false;

  return {
    id: 'metal',
    element,
    heading: null,

    arrange(layout) {
      phone = layout === 'phone';
      title.classList.toggle('unseen', phone);
      if (phone) {
        switches.replaceChildren(metals.karat, finish.element);
        body.replaceChildren(title, only.metal.element, sentence, metals.rows, only.finish.element, switches);
        foot.replaceChildren(next.element);
      } else {
        finishRow.append(finish.element);
        body.replaceChildren(title, lede, only.metal.element, metals.karat, explain, metals.rows, only.finish.element, finishRow);
        foot.replaceChildren(back.element, next.element);
      }
    },

    update() {
      const { metal } = model.ring();
      setText(title, model.stepName('metal'));
      setText(lede, words.tn('metal.intro', model.ringCount()));
      setText(explain, words.t('metal.karat.explain'));
      metals.update();
      const alone = [only.metal.update(), only.finish.update()];
      sentence.hidden = phone && alone.includes(true);
      setText(finishName, words.t('metal.finish'));
      finish.update();
      setText(metalText, `${metalName(metal, library, words.all, true)}. `);
      setText(metalLine, words.t(`metal.${findMetal(library, metal).family}.sentence`));
      back.update();
      next.update();
    },

    shown: metals.draw,
  };
}
