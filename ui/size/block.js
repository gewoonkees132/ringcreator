// The size block of Each ring (design document, section 5): the size of the chosen ring in
// the chosen system with the millimetres beside it, how it was found, for a size that is not
// measured the choice between the two average ones, and the button to the ways of measuring.

import { formatDiameter } from '../../core/describe.js';
import { checkDesign } from '../../core/rules.js';
import { sizeIn } from '../../core/sizes.js';
import { createSwitch } from '../controls/switch.js';
import { el, icon, setAttribute, setText } from '../dom.js';

/** @param {{model: object, ways: object}} options ui/model.js and ui/size/ways.js */
export function createSizeBlock({ model, ways }) {
  const { library, words } = model;
  const { systems, average } = library.sizes;
  const name = el('b.field-name');
  // The browser's own list, behind the name of the system.
  const options = systems.map(({ id }) => el('option', { value: id }));
  const select = el('select', { on: { change: () => model.setSystem(select.value) } }, ...options);
  const [size, about, mm] = [el('b.size-text'), el('span.size-about'), el('span.size-mm')];
  const found = el('p.size-found');
  const choice = createSwitch({
    options: average.map(String),
    onChoose: (diameter) => model.commit('setSize', { ring: model.ringInHand(), diameter: Number(diameter), method: 'average' }),
  });
  const find = el('button.button.find', { 'aria-haspopup': 'dialog', on: { click: () => ways.open() } });
  const wide = el('p.size-wide');
  const element = el('div.size-block', {},
    el('div.size-head', {}, name, el('span.system', {}, select, icon('down')), size, about, mm), found, el('div.size-actions', {}, choice.element, find), wide);

  /** A diameter as a size of the chosen system. The Dutch size is the diameter itself, so it is written as one. */
  function inSystem(diameter, { id, kind }) {
    if (kind === 'diameter') return formatDiameter(diameter, words.all);
    const { text, over } = sizeIn(diameter, id, library);
    return over ? words.t('size.over', { size: text }) : text;
  }

  return {
    element,
    update() {
      const index = model.ringInHand();
      const { diameter, method } = model.design().rings[index].size;
      const system = systems.find(({ id }) => id === model.system());
      setText(name, words.t('each.size'));
      systems.forEach(({ id }, k) => setText(options[k], words.t(`system.${id}.name`)));
      if (select.value !== system.id) select.value = system.id;
      setAttribute(select, 'aria-label', words.t('each.system'));
      setText(size, system.kind === 'diameter' ? sizeIn(diameter, system.id, library).text : inSystem(diameter, system));
      setText(about, system.approximate ? words.t('size.approximate') : '');
      about.hidden = !system.approximate;
      setText(mm, words.t('format.mm', { value: formatDiameter(diameter, words.all) }));
      setText(found, words.t(`method.${method}.found`));
      choice.element.hidden = method !== 'average';
      choice.update({
        name: words.t('each.size'),
        labels: average.map((value, k) => words.t('width.preset', { name: words.t(k === 0 ? 'each.smaller' : 'each.larger'), value: inSystem(value, system) })),
        chosen: String(diameter),
      });
      setText(find, words.t('size.find'));
      const isWide = checkDesign(model.design(), library).some((finding) => finding.code === 'wide-ring' && finding.ring === index);
      setText(wide, isWide ? words.t('rule.wide-ring.text') : '');
      wide.hidden = !isWide;
    },
  };
}
