// "Print a sheet" (design document, sections 5 and 6): prints ui/sizesheet.js, and takes the
// size that was found on it, in steps of 0.25 mm.

import { formatDiameter } from '../../core/describe.js';
import { parseSize, snapToGrid, stepSize } from '../../core/sizes.js';
import { createNote } from '../controls/note.js';
import { el, icon, setText } from '../dom.js';
import { createSizeField, rangeNote } from './fields.js';

/** The sheet is in millimetres, on the same grid as a Dutch size. */
const GRID = 'nl';

/** @param {{model: object, use: (diameter: number, method: string) => void}} options */
export function createPrint({ model, use }) {
  const { library, words } = model;
  let diameter = 0;
  let refused = null;
  const text = el('p');
  const label = el('span');
  const print = el('button.button', { on: { click: () => window.print() } }, icon('print'), label);
  const enter = el('p.enter');
  const field = createSizeField({
    read: (typed) => parseSize(typed, GRID, library),
    step: (from, by) => stepSize(from, GRID, by, library),
    onInput(next, note) {
      diameter = next;
      refused = note;
      page.update();
    },
  });
  const note = createNote();
  const button = el('button.button.primary', { on: { click: () => use(diameter, 'print') } });
  const larger = el('p');
  const promise = el('p.quiet');

  const page = {
    title: 'way.print.title',
    prints: 'size',
    element: el('div.way', {}, text, print, enter, field.element, note.element, button, larger, promise),
    open(ring) {
      diameter = snapToGrid(ring.size.diameter, library);
      refused = null;
    },
    update() {
      const format = (value) => formatDiameter(value, words.all);
      setText(text, words.t('size.print.text'));
      setText(label, words.t('size.print.action'));
      setText(enter, words.t('size.print.enter'));
      field.update({ words, name: words.t('each.size'), diameter, text: format(diameter), unit: 'mm' });
      note.update(rangeNote(refused, model, format));
      setText(button, words.t('size.ring.use', { size: format(diameter) }));
      setText(larger, words.t('size.larger'));
      setText(promise, words.t('size.promise'));
    },
  };
  return page;
}
