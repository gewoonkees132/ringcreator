// What every step is made of (design document, section 3): a headline, one sentence that says
// what to do, the controls, and Back and Next at the foot.
//
// A step module gives { id, element, heading, arrange(layout, stageHeading), update() }. Its
// element is mounted once in the panel or the dock and never made again; `arrange` moves its
// parts for a layout, `update` writes what is on show.

import { el, icon, setText } from '../dom.js';

/** Ring A alone, for a picture that shows only that ring: what ring B does makes no new picture. */
export const ringAOnly = (design) => ({ ...design, rings: [{ size: design.rings[0].size }] });

/** "Next: Shape", the main action of a step. */
export function createNext(model) {
  const label = el('span');
  const element = el('button.button.primary.next', { on: { click: () => model.next() } }, label, icon('arrow'));
  return {
    element,
    update() {
      const step = model.neighbour(1);
      element.hidden = step === null;
      if (step) setText(label, model.words.t('frame.next.to', { step: model.stepName(step) }));
    },
  };
}

/** "Back: Start", a quiet link at the foot of the panel. The dock has none: the bar has every step. */
export function createBack(model) {
  const element = el('button.back', { on: { click: () => model.goTo(model.neighbour(-1)) } });
  return {
    element,
    update() {
      const step = model.neighbour(-1);
      element.hidden = step === null;
      if (step) setText(element, model.words.t('frame.back.to', { step: model.stepName(step) }));
    },
  };
}
