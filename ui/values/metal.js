// The metal as a control (design document, sections 3.4 and 3.5), for the Metal step and for an
// open row of Each ring: the karat of the golds, and five metals with a picture of the ring in
// hand. ui/hand.js decides which operation a tap is.

import { formatEuro, formatGrams, metalFact, metalName } from '../../core/describe.js';
import { findMetal } from '../../core/library.js';
import { createRows } from '../controls/rows.js';
import { createSwitch } from '../controls/switch.js';
import { ringAlone } from '../hand.js';

/**
 * The karat switch and the five metals, stacked as five small cards in one row.
 * @param {{model: object, info?: boolean}} options `info` keeps room in the rows for the info button
 */
export function createMetals({ model, info = false }) {
  const { library, words, stage } = model;
  const families = [...new Set(library.metals.map((metal) => metal.family))];
  const karats = [...new Set(library.metals.map((metal) => metal.karat).filter((karat) => karat !== null))];
  const karat = createSwitch({ options: karats.map(String), onChoose: (option) => model.setKarat(Number(option)) });
  const rows = createRows({ ids: families, onChoose: (family) => model.set('metal', metalOf(family)) });
  let drawn = '';

  /** The metal of a row: the golds in the karat the switch shows. */
  const metalOf = (family) => library.metals.find((metal) => metal.family === family && (metal.karat === null || metal.karat === model.karat())).id;

  /** Puts the couple's own ring on every row, in the metal of that row. */
  function draw() {
    const slot = rows.slot();
    if (!slot) return;
    const requests = families.map((family) => ({
      view: 'metalRow', design: ringAlone(model.designWith('metal', metalOf(family)), model.ringInHand()), ...slot,
    }));
    const wanted = JSON.stringify([requests, window.devicePixelRatio, stage.returns()]);
    if (wanted === drawn) return;
    drawn = wanted;
    requests.forEach((request, index) => {
      stage.picture(request).then((canvas) => { if (drawn === wanted) rows.setPicture(families[index], canvas); }, () => {});
    });
  }

  /** The figures of a row: on Each ring those of the chosen ring, as the figure on the stage; elsewhere of the pair. */
  function figuresOf(metal) {
    const price = model.priceOf(model.designWith('metal', metal));
    return model.step() === 'each' ? price.rings[model.ringInHand()] : price;
  }

  return {
    karat: karat.element,
    rows: rows.element,
    draw,
    update() {
      karat.update({
        name: words.t('counted.au.name'), labels: karats.map((value) => words.t('metal.karat', { karat: value })), chosen: String(model.karat()),
      });
      rows.update({
        name: words.t('step.metal'),
        chosen: findMetal(library, model.ring().metal).family,
        words(id) {
          const metal = metalOf(id);
          const { value, weight } = figuresOf(metal);
          return {
            title: metalName(metal, library, words.all, true),
            text: words.t(`metal.${id}.sentence`),
            short: words.t(`metal.${id}.short`),
            value: words.t('frame.figure', { price: formatEuro(value, words.all) }),
            weight: formatGrams(weight, words.all),
            room: info && metalFact(metal, library, words.all) !== null,
          };
        },
      });
      draw();
    },
  };
}
