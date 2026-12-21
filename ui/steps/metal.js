// Metal (design document, section 3.4): the karat of the golds, five metals with a picture of
// the couple's own ring, its weight and its value, and the finish. Stacked the five are small
// cards in one row, with the chosen metal in words above them.

import { formatEuro, formatGrams, metalName } from '../../core/describe.js';
import { findMetal } from '../../core/library.js';
import { applyOperation } from '../../core/ops.js';
import { createRows } from '../controls/rows.js';
import { createSwitch } from '../controls/switch.js';
import { el, setText } from '../dom.js';
import { createBack, createNext, ringAOnly } from './parts.js';

export function createMetal({ model }) {
  const { library, words, stage } = model;
  const families = [...new Set(library.metals.map((metal) => metal.family))];
  const karats = [...new Set(library.metals.map((metal) => metal.karat).filter((karat) => karat !== null))];
  const finishes = library.finishes.map((finish) => finish.id);

  const title = el('h1');
  const lede = el('p.lede');
  const karat = createSwitch({ options: karats.map(String), onChoose: (option) => model.setKarat(Number(option)) });
  const explain = el('p.explain');
  const rows = createRows({ ids: families, onChoose: (family) => model.commit('setMetal', { metal: metalOf(family) }) });
  const finishName = el('b.field-name');
  const finish = createSwitch({ options: finishes, onChoose: (option) => model.commit('setFinish', { finish: option }) });
  const finishRow = el('div.finish', {}, finishName, finish.element);
  const [metalText, metalLine] = [el('b'), el('span')];
  const sentence = el('p.sentence', { 'aria-live': 'polite' }, el('span', {}, metalText, ' ', metalLine));
  const back = createBack(model);
  const next = createNext(model);
  const body = el('div.panel-body');
  const foot = el('div.panel-foot');
  const element = el('div.step-panel.metal', {}, body, foot);
  const switches = el('div.switches');
  let drawn = '';

  /** The metal of a row: the golds in the karat the switch shows. */
  const metalOf = (family) => library.metals.find((metal) => metal.family === family && (metal.karat === null || metal.karat === model.karat())).id;
  /** The design a tap on a row would give. */
  const designWith = (metal) => applyOperation(model.design(), 'setMetal', { metal }, library).design;

  /** Puts the couple's own ring on every row, in the metal of that row. */
  function draw() {
    const slot = rows.slot();
    if (!slot) return;
    const requests = families.map((family) => ({ view: 'metalRow', design: ringAOnly(designWith(metalOf(family))), ...slot }));
    const wanted = JSON.stringify([requests, window.devicePixelRatio]);
    if (wanted === drawn) return;
    drawn = wanted;
    requests.forEach((request, index) => {
      stage.picture(request).then((canvas) => { if (drawn === wanted) rows.setPicture(families[index], canvas); }, () => {});
    });
  }

  return {
    id: 'metal',
    element,
    heading: null,

    arrange(layout) {
      const phone = layout === 'phone';
      title.classList.toggle('unseen', phone);
      if (phone) {
        switches.replaceChildren(karat.element, finish.element);
        body.replaceChildren(title, sentence, rows.element, switches);
        foot.replaceChildren(next.element);
      } else {
        finishRow.append(finish.element);
        body.replaceChildren(title, lede, karat.element, explain, rows.element, finishRow);
        foot.replaceChildren(back.element, next.element);
      }
    },

    update() {
      const { base } = model.design();
      const { family } = findMetal(library, base.metal);
      setText(title, model.stepName('metal'));
      setText(lede, words.tn('metal.intro', model.ringCount()));
      karat.update({
        name: words.t('counted.au.name'), labels: karats.map((value) => words.t('metal.karat', { karat: value })), chosen: String(model.karat()),
      });
      setText(explain, words.t('metal.karat.explain'));
      rows.update({
        name: words.t('step.metal'),
        chosen: family,
        words(id) {
          const metal = metalOf(id);
          const { value, weight } = model.priceOf(designWith(metal));
          return {
            title: metalName(metal, library, words.all, true),
            text: words.t(`metal.${id}.sentence`),
            short: words.t(`metal.${id}.short`),
            value: words.t('frame.figure', { price: formatEuro(value, words.all) }),
            weight: formatGrams(weight, words.all),
          };
        },
      });
      setText(finishName, words.t('metal.finish'));
      finish.update({ name: words.t('metal.finish'), labels: finishes.map((id) => words.t(`finish.${id}.name`)), chosen: base.finish });
      setText(metalText, `${metalName(base.metal, library, words.all, true)}. `);
      setText(metalLine, words.t(`metal.${family}.sentence`));
      back.update();
      next.update();
      draw();
    },

    shown: draw,
  };
}
