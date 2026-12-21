// "I know my size" (design document, section 5): a size typed in one of the four systems, with
// the others beside it. What is stored is the exact diameter of the size that shows.

import { formatDiameter, formatMm } from '../../core/describe.js';
import { circumference, parseSize, sizeAsShown, sizeIn, stepSize } from '../../core/sizes.js';
import { createNote } from '../controls/note.js';
import { createSwitch } from '../controls/switch.js';
import { el, setText } from '../dom.js';
import { createSizeField, rangeNote } from './fields.js';

/** @param {{model: object, use: (diameter: number, method: string) => void}} options */
export function createKnown({ model, use }) {
  const { library, words } = model;
  const { systems } = library.sizes;
  let diameter = 0; // as it was opened, typed or stepped to; a look at another system leaves it
  let refused = null;

  const system = () => systems.find(({ id }) => id === model.system());
  const choice = createSwitch({ options: systems.map(({ id }) => id), onChoose: (id) => { refused = null; model.setSystem(id); } });
  const field = createSizeField({
    read: (text) => parseSize(text, model.system(), library),
    step: (from, by) => stepSize(from, model.system(), by, library),
    onInput(next, note) {
      diameter = next;
      refused = note;
      page.update();
    },
  });
  const about = el('p.size-kind');
  const note = createNote();
  const rows = systems.map(() => {
    const [name, size, more] = [el('th', { scope: 'row' }), el('td.system-size'), el('td')];
    return { name, size, more, element: el('tr', {}, name, size, more) };
  });
  const approximate = el('p.quiet');
  const button = el('button.button.primary', { on: { click: () => use(sizeAsShown(diameter, model.system(), library), 'known') } });
  const promise = el('p.quiet');

  const sizeText = (value, id) => {
    const { text, over } = sizeIn(value, id, library);
    return over ? words.t('size.over', { size: text }) : text;
  };
  const more = (value, { kind }) => {
    if (kind === 'diameter') return words.t('size.inside', { value: formatDiameter(value, words.all) });
    if (kind === 'circumference') return words.t('size.circumference', { value: formatMm(circumference(value), words.all) });
    return words.t('size.approximate');
  };

  const page = {
    title: 'way.known.title',
    element: el('div.way', {}, choice.element, field.element, about, note.element,
      el('table.systems', {}, el('tbody', {}, ...rows.map((row) => row.element))), approximate, button, promise),
    open(ring) {
      diameter = ring.size.diameter;
      refused = null;
    },
    update() {
      const present = system();
      const exact = sizeAsShown(diameter, present.id, library);
      choice.update({ name: words.t('each.system'), labels: systems.map(({ id }) => words.t(`system.${id}.name`)), chosen: present.id });
      field.update({ words, name: words.t('each.size'), diameter, text: sizeText(diameter, present.id), unit: '', letters: present.kind === 'letters' });
      setText(about, present.kind === 'diameter' ? words.t('size.known.nl') : more(exact, present));
      note.update(rangeNote(refused, model, (value) => formatDiameter(value, words.all)));
      rows.forEach((row, index) => {
        setText(row.name, words.t(`system.${systems[index].id}.name`));
        setText(row.size, sizeText(exact, systems[index].id));
        setText(row.more, more(exact, systems[index]));
        row.element.classList.toggle('on', systems[index] === present);
      });
      setText(approximate, words.t('size.approx-note'));
      setText(button, words.t('size.use'));
      setText(promise, words.t('size.promise.known'));
    },
  };
  return page;
}
