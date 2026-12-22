// What every step is made of (design document, section 3): a headline, one sentence that says
// what to do, the controls, and Back and Next at the foot.
//
// A step module gives { id, element, heading, arrange(layout, stageHeading), update() }. Its
// element is mounted once in the panel or the dock and never made again; `arrange` moves its
// parts for a layout, `update` writes what is on show.

import { el, icon, setAttribute, setText } from '../dom.js';

/** "Shape" with an arrow, the main action of a step. A screen reader says "Next: Shape". */
export function createNext(model) {
  const label = el('span');
  const element = el('button.button.primary.next', { on: { click: () => model.next() } }, label, icon('arrow'));
  return {
    element,
    update() {
      const step = model.neighbour(1);
      element.hidden = step === null;
      if (!step) return;
      setText(label, model.stepName(step));
      setAttribute(element, 'aria-label', model.words.t('frame.next.to', { step: model.stepName(step) }));
    },
  };
}

/** An arrow back and "Start", quiet at the foot of the panel. The dock has none: the bar has every step. */
export function createBack(model) {
  const label = el('span');
  const element = el('button.back.signed', { on: { click: () => model.goTo(model.neighbour(-1)) } }, icon('back'), label);
  return {
    element,
    update() {
      const step = model.neighbour(-1);
      element.hidden = step === null;
      if (!step) return;
      setText(label, model.stepName(step));
      setAttribute(element, 'aria-label', model.words.t('frame.back.to', { step: model.stepName(step) }));
    },
  };
}
