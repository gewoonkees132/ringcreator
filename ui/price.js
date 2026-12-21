// The figure (design document, sections 2 "Price", 3.5 and 7): one, always in sight. Side by
// side it stands at the top right of the stage with two small lines under it; stacked, and
// in the compact form, it is a pill in the top bar. On Each ring it is the chosen ring's,
// with the pair's below it. The details behind a tap, today's prices and the date under an
// old figure follow in build step 7a.

import { formatEuro, ringName } from '../core/describe.js';
import { el, setText } from './dom.js';

/** @param {{model: object, say: (text: string) => void}} options `say` tells a screen reader */
export function createPrice({ model, say }) {
  const { words } = model;
  const figure = el('b');
  const first = el('span.price-line');
  const second = el('span.price-line.price-work');
  const element = el('p.price', {}, figure, first, second);
  let told = null;

  const euro = (value) => formatEuro(value, words.all);
  /** Whether the figure is one ring's: on Each ring, with a pair. */
  const ofRing = () => model.step() === 'each' && model.ringCount() > 1;
  const inline = () => ringName(model.design(), model.ringInHand(), words.all, 'inline');

  /** "≈ €750 metal value for the pair, without the goldsmith's work", or the chosen ring's and the pair's. */
  function sentence() {
    const price = model.price();
    if (!ofRing()) return words.tn('frame.value', model.ringCount(), { price: euro(price.value) });
    const ring = words.t('each.value.ring', { price: euro(price.rings[model.ringInHand()].value), ring: inline() });
    return [ring, words.t('each.value.pair', { price: euro(price.value) })].join(words.t('format.list.middle'));
  }

  model.on((kind) => {
    if (kind === 'change') return;
    const next = sentence();
    // On release, not while dragging; and only when the figure moved. A step back is told by
    // its own line, and another step or ring is no change of the price.
    if (kind === 'commit' && told !== null && next !== told) say(next);
    told = next;
  });

  return {
    element,
    /** @param {boolean} pill whether it stands in the top bar */
    update(pill) {
      const price = model.price();
      const work = words.t('frame.figure.work');
      element.classList.toggle('pill', pill);
      if (ofRing()) {
        const index = model.ringInHand();
        setText(figure, words.t('frame.figure', { price: euro(price.rings[index].value) }));
        // The pill has room for "ring B" or a name; under the large figure it is a sentence.
        setText(first, pill ? model.design().rings[index].name ?? inline() : words.t('frame.figure.ring', { ring: inline() }));
        setText(second, [words.t('each.value.pair', { price: euro(price.value) }), work].join(words.t('format.list.middle')));
      } else {
        setText(figure, words.t('frame.figure', { price: euro(price.value) }));
        setText(first, words.t(!pill && model.ringCount() > 1 ? 'frame.figure.pair' : 'frame.figure.one'));
        setText(second, work);
      }
      told ??= sentence();
    },
  };
}
