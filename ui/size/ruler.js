// "Measure a ring with a ruler" (design document, section 5): the widest reading across the
// inside, twice. The app takes the mean, or asks to measure again when the two are too far apart.

import { formatDiameter } from '../../core/describe.js';
import { meanOfReadings } from '../../core/sizes.js';
import { readNumber } from '../controls/marks.js';
import { createNote } from '../controls/note.js';
import { el, setText } from '../dom.js';
import { rangeNote } from './fields.js';

/** @param {{model: object, use: (diameter: number, method: string) => void}} options */
export function createRuler({ model, use }) {
  const { library, words } = model;
  const text = el('p');
  const fields = ['size.ruler.first', 'size.ruler.second'].map((key) => {
    const label = el('span');
    const unit = el('small');
    const input = el('input.reading', { type: 'text', inputmode: 'decimal', autocomplete: 'off', on: { input: () => page.update() } });
    return { key, label, unit, input, element: el('label.reading-field', {}, label, el('span.reading-box', {}, input, unit)) };
  });
  const note = createNote();
  const button = el('button.button.primary', { on: { click: () => use(result().diameter, 'ruler') } });
  const larger = el('p');
  const promise = el('p.quiet');

  /** What the two readings give, or null until there are two. */
  function result() {
    const [first, second] = fields.map(({ input }) => readNumber(input.value));
    return first === null || second === null ? null : meanOfReadings(first, second, library);
  }

  const page = {
    title: 'way.ruler.title',
    element: el('div.way', {}, text, el('div.readings', {}, ...fields.map((field) => field.element)), note.element, button, larger, promise),
    open() { for (const { input } of fields) input.value = ''; },
    update() {
      const found = result();
      const format = (value) => formatDiameter(value, words.all);
      setText(text, words.t('size.ruler.text'));
      for (const { key, label, unit } of fields) {
        setText(label, words.t(key));
        setText(unit, 'mm');
      }
      note.update(found?.differ ? { kind: 'warning', text: words.t('size.ruler.differ') } : rangeNote(found?.note, model, format));
      button.disabled = !found || found.differ;
      setText(button, button.disabled ? words.t('size.use') : words.t('size.ring.use', { size: format(found.diameter) }));
      setText(larger, words.t('size.larger'));
      setText(promise, words.t('size.promise'));
    },
  };
  return page;
}
