// The figure (design document, sections 2 "Price", 3.5 and 7): one, always in sight. Side by
// side it stands at the top right of the stage with small lines under it; stacked, and in the
// compact form, it is a pill in the top bar. On Each ring it is the chosen ring's, with the
// pair's below it. A tap opens the details: a small panel under the figure, or a sheet from
// the bottom of a phone.

import { formatDate, formatEuro, formatGrams, perGramLine, ringName, weightLine, worthSentence } from '../core/describe.js';
import { el, icon, isStacked, setAttribute, setText, whole } from './dom.js';

const UNDER = 8; // pixels between the figure and the panel under it
const EDGE = 16; // pixels the panel keeps from the edge of the window

/** @param {{model: object, say: (text: string) => void}} options `say` tells a screen reader */
export function createPrice({ model, say }) {
  const { library, words } = model;
  const euro = (value) => formatEuro(value, words.all);
  const about = (value) => words.t('frame.figure', { price: euro(value) });

  // ── The details ───────────────────────────────────────────────────────────

  const title = el('h2', { id: 'price-title' });
  const close = el('button.icon-button.dialog-close', { on: { click: () => details.close() } }, icon('close'));
  const rows = [0, 1, 2].map(() => {
    const [name, weight, value] = [el('th', { scope: 'row' }), el('td'), el('td')];
    return { name, weight, value, element: el('tr', {}, name, weight, value) };
  });
  const worth = el('p.price-worth');
  const weight = el('p.price-worth');
  const gram = el('p.price-gram');
  const details = el('dialog.dialog.price-details', { 'aria-labelledby': 'price-title' },
    el('div.dialog-body', {}, title, close, el('table', {}, el('tbody', {}, ...rows.map((row) => row.element))), worth, weight, gram));
  // A press outside the panel closes it.
  details.addEventListener('click', (event) => { if (event.target === details) details.close(); });

  function updateDetails() {
    const design = model.design();
    const price = model.price();
    const pair = design.rings.length > 1;
    setText(title, words.t('price.title'));
    setAttribute(close, 'aria-label', words.t('frame.close'));
    const lines = price.rings.map((ring, index) => [ringName(design, index, words.all, pair || design.rings[0].name ? 'label' : 'start'), ring]);
    if (pair) lines.push([words.t('price.pair'), price]);
    rows.forEach(({ name, weight, value, element: row }, index) => {
      row.hidden = !lines[index];
      if (row.hidden) return;
      const [label, { weight: grams, value: euros }] = lines[index];
      setText(name, label);
      setText(weight, formatGrams(grams, words.all));
      setText(value, about(euros));
      row.classList.toggle('sum', index === 2);
    });
    setText(worth, whole(worthSentence(design, library, words.all)));
    const plain = weightLine(design, library, words.all);
    weight.hidden = plain === null;
    setText(weight, whole(plain ?? ''));
    const prices = model.prices.current();
    const failed = model.prices.failed();
    setText(gram, failed ? words.t('price.stale', { date: formatDate(prices.date, words.all) }) : whole(perGramLine(design, prices, library, words.all)));
    gram.classList.toggle('failed', failed);
  }

  /** Under the figure, and on a phone from the bottom, where app.css puts it. */
  function place() {
    const at = element.getBoundingClientRect();
    const sheet = isStacked();
    details.classList.toggle('sheet', sheet);
    details.style.top = sheet ? '' : `${Math.round(at.bottom + UNDER)}px`;
    details.style.maxHeight = sheet ? '' : `calc(100% - ${Math.round(at.bottom + UNDER + EDGE)}px)`;
    // The pill stands at the left of the top bar, the large figure at the right of the stage.
    const pill = element.classList.contains('pill');
    details.style.left = !sheet && pill ? `${Math.round(at.left)}px` : '';
    details.style.right = !sheet && !pill ? `${Math.round(window.innerWidth - at.right)}px` : '';
  }
  window.addEventListener('resize', () => { if (details.open) place(); });

  function open() {
    updateDetails();
    place();
    details.showModal();
  }

  // ── The figure ────────────────────────────────────────────────────────────

  const figure = el('b');
  const first = el('span.price-line');
  const second = el('span.price-line.price-work');
  const date = el('span.price-line.price-date');
  const element = el('button.price', { 'aria-haspopup': 'dialog', on: { click: open } }, figure, first, second, date);
  let told = null;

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
    // its own line, and another step or ring is no change of the price. Nor are new prices.
    if (kind === 'commit' && told !== null && next !== told) say(next);
    told = next;
  });

  return {
    element,
    details,
    /** @param {boolean} pill whether it stands in the top bar */
    update(pill) {
      const price = model.price();
      const work = words.t('frame.figure.work');
      element.classList.toggle('pill', pill);
      if (ofRing()) {
        const index = model.ringInHand();
        setText(figure, about(price.rings[index].value));
        // The pill has room for "ring B" or a name; under the large figure it is a sentence.
        setText(first, pill ? model.design().rings[index].name ?? inline() : words.t('frame.figure.ring', { ring: inline() }));
        setText(second, [words.t('each.value.pair', { price: euro(price.value) }), work].join(words.t('format.list.middle')));
      } else {
        setText(figure, about(price.value));
        setText(first, words.t(!pill && model.ringCount() > 1 ? 'frame.figure.pair' : 'frame.figure.one'));
        setText(second, work);
      }
      // Once prices are more than two days old. In the pill there is no room: the details say it.
      setText(date, model.prices.old() ? words.t('price.old', { date: formatDate(model.prices.current().date, words.all) }) : '');
      if (details.open) updateDetails();
      told ??= sentence();
    },
  };
}
