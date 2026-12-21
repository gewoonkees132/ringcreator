// The figure (design document, sections 2 "Price" and 7): one, always in sight. Side by side
// it stands at the top right of the stage with two small lines under it; stacked, and in
// the compact form, it is a pill in the top bar. The details behind a tap, today's prices
// and the date under an old figure follow in build step 7a; the chosen ring's figure on
// Each ring in 6a.

import { formatEuro } from '../core/describe.js';
import { el, setText } from './dom.js';

/** @param {{model: object, say: (text: string) => void}} options `say` tells a screen reader */
export function createPrice({ model, say }) {
  const { words } = model;
  const figure = el('b');
  const first = el('span.price-line');
  const second = el('span.price-line.price-work');
  const element = el('p.price', {}, figure, first, second);
  let told = null;

  /** "≈ €750 metal value for the pair, without the goldsmith's work". */
  const sentence = () => words.tn('frame.value', model.ringCount(), { price: formatEuro(model.price().value, words.all) });

  model.on((kind) => {
    // On release, not while dragging; and only when the figure moved. A step back is told
    // by its own line.
    if (kind !== 'commit') return;
    const next = sentence();
    if (told !== null && next !== told) say(next);
    told = next;
  });

  return {
    element,
    /** @param {boolean} pill whether it stands in the top bar */
    update(pill) {
      element.classList.toggle('pill', pill);
      setText(figure, words.t('frame.figure', { price: formatEuro(model.price().value, words.all) }));
      setText(first, words.t(!pill && model.ringCount() > 1 ? 'frame.figure.pair' : 'frame.figure.one'));
      setText(second, words.t('frame.figure.work'));
      told ??= sentence();
    },
  };
}
