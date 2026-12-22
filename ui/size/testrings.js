// "Print test rings in plastic" (design document, section 31; D73 to D75, D121): a set of rings
// to print in 3D, how to print it, and which ring of the set fits. The wide set finds the size
// roughly; one line then offers the fine set round the size that was found.

import { formatDiameter, formatShort } from '../../core/describe.js';
import { nearestIn, offeredSet, setSizes } from '../../core/testrings.js';
import { createSwitch } from '../controls/switch.js';
import { el, icon, setText, whileBusy } from '../dom.js';
import { createSizeChoice } from './fields.js';

/**
 * @param {{
 *   model: object, files: object, ring: () => number,
 *   keep: (diameter: number, method: string) => void, use: (diameter: number, method: string) => void,
 * }} options `ring` is the ring in hand; `keep` stores a size, and `use` leaves the page as well
 */
export function createTestRings({ model, files, ring, keep, use }) {
  const { library, words } = model;
  const { sets } = library.sizes.testRings;
  let set = null; // which set, by its id
  let sizes = [];
  let at = 0; // the size in hand, by its place in the set

  /** Takes a set round the present size of the ring, with the ring nearest to that size in hand. */
  function take(id) {
    const { diameter } = model.design().rings[ring()].size;
    set = id;
    sizes = setSizes(id, diameter, library);
    at = nearestIn(sizes, diameter);
  }

  const which = createSwitch({
    options: sets.map(({ id }) => id),
    onChoose(id) {
      if (id === set) return;
      take(id);
      page.update();
    },
  });
  const downloadText = el('span');
  const download = el('button.button', {}, icon('download'), downloadText);
  download.addEventListener('click', whileBusy(download, () => files.saveTestRings(ring(), sizes)));
  const steps = ['size.testring.flat', 'size.testring.coin', 'size.testring.try'].map((key) => ({ key, element: el('li') }));
  const choice = createSizeChoice({
    onStep(by) {
      at = Math.max(0, Math.min(sizes.length - 1, at + by));
      page.update();
    },
  });
  const button = el('button.button.primary', { on: { click: () => use(sizes[at], 'testring') } });
  const [question, answer] = [el('span'), el('span.link')];
  const finer = el('button.finer', { on: { click: goFiner } }, question, ' ', answer);
  const promise = el('p.quiet');

  /** Keeps the size that was found, and shows the fine set round it from the top of the page. */
  function goFiner() {
    keep(sizes[at], 'testring');
    take('fine');
    page.update();
    page.element.scrollIntoView({ block: 'start' });
    which.element.querySelector('[aria-checked="true"]').focus({ preventScroll: true });
  }

  const page = {
    title: 'way.testring.title',
    element: el('div.way.test-rings', {}, which.element, download, el('ol.way-steps', { role: 'list' }, ...steps.map((step) => step.element)),
      choice.element, button, finer, promise),
    open({ size }) { take(offeredSet(size.method)); },
    update() {
      const size = formatDiameter(sizes[at], words.all);
      which.update({
        name: words.t('size.testring.set'),
        labels: sets.map(({ id, rings, step }) => words.t(`size.testring.${id}`, { rings, step: formatShort(step, words.all) })),
        chosen: set,
      });
      setText(downloadText, words.t('size.testring.action'));
      for (const { key, element } of steps) setText(element, words.t(key));
      choice.update({ words, name: words.t('each.size'), text: size, atMin: at === 0, atMax: at === sizes.length - 1 });
      setText(button, words.t('size.ring.use', { size }));
      finer.hidden = set === 'fine';
      setText(question, words.t('size.testring.finer'));
      setText(answer, words.t('size.testring.finer.action', { size }));
      setText(promise, words.t('size.promise'));
    },
  };
  return page;
}
