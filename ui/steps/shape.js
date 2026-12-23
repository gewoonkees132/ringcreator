// Shape (design document, section 3.2): six cards with the band cut through, and fine-tuning,
// which opens in their place.

import { factAbout } from '../../core/describe.js';
import { createChips } from '../controls/chips.js';
import { createInfo } from '../controls/info.js';
import { el, setText } from '../dom.js';
import { createOnly } from '../values/only.js';
import { byShape, createLeftOff } from '../values/room.js';
import { createShapeCards, createTuning } from '../values/shape.js';
import { createBack, createNext } from './parts.js';

/** @param {{model: object, say: (text: string) => void}} options `say` tells a screen reader */
export function createShape({ model, say }) {
  const { library, words } = model;

  const title = el('h1');
  const [name, term] = [el('span'), el('i.term')];
  title.append(name, term);
  const lede = el('p.lede');
  // The cards and the sliders share one state: both change the shape (section 3.5).
  const only = createOnly({ model, property: 'profile', control: () => (model.tuning() === null ? 'cards' : 'sliders') });
  const chips = createChips({ library, onToggle: (tag) => { overlooked = null; model.toggleTag(tag); } });
  const cards = createShapeCards({ model, tags: () => model.tags(), onChoose: () => { overlooked = String(model.tags()); }, info: true });
  const holder = el('div.info-holder', {}, cards.element);
  const says = el('span', { 'aria-live': 'polite' });
  const sentence = el('p.sentence', {}, says);
  const info = createInfo({ model, say });
  const tuning = createTuning({ model });
  const leftOff = createLeftOff({ model, onShape: () => model.tune(null) });
  const back = createBack(model);
  const next = createNext(model);

  const body = el('div.panel-body');
  const foot = el('div.panel-foot');
  const element = el('div.step-panel.shape', {}, body, foot);
  // What shows while choosing a shape, and what shows while fine-tuning it.
  const choosing = [chips.element, holder, sentence, tuning.open];
  const tuningOnly = [tuning.all, tuning.standard, tuning.picks, tuning.ruler, ...tuning.boxes];
  const pickRow = el('div.tune-row');

  let phone = false;
  let low = false;
  let lost = false; // whether a note tells that a detail is left off
  let overlooked = null; // the chips that matched nothing when a card was tapped: its sentence is back

  return {
    id: 'shape',
    element,
    heading: null,

    arrange(layout, stageHeading, compact) {
      phone = layout === 'phone';
      low = compact;
      title.classList.toggle('unseen', phone);
      if (phone) {
        pickRow.append(tuning.all, tuning.picks);
        body.replaceChildren(title, leftOff.element, only.element, sentence, holder, chips.element, tuning.ruler, pickRow);
        foot.replaceChildren(tuning.open, tuning.standard, next.element);
        info.behind(says);
      } else {
        // In a low window the foot has room for Back and Next only.
        body.replaceChildren(tuning.all, title, lede, only.element, chips.element, holder, ...tuning.boxes, tuning.standard, ...(compact ? [tuning.open] : []), leftOff.element);
        foot.replaceChildren(back.element, ...(compact ? [] : [tuning.open]), next.element);
        info.over(holder);
      }
    },

    update() {
      const using = model.tuning();
      const chosen = model.ring().profile.type;
      element.classList.toggle('tuning', using !== null);
      for (const part of choosing) part.hidden = using !== null;
      for (const part of tuningOnly) part.hidden = using === null;
      pickRow.hidden = using === null;
      setText(name, using === null ? model.stepName('shape') : words.t(`shape.${chosen}.name`));
      setText(term, using === null ? '' : ` ${words.t(`shape.${chosen}.term`)}`);
      // Stacked it takes the place of the other lines, and the dock keeps its height until the hand lets go.
      if (!phone || !model.isHeld()) lost = leftOff.update({ about: byShape, most: phone || low ? 1 : 3, shapes: using !== null }).length > 0;
      const alone = only.update(!phone || !lost);
      // Where the cards change ring A only, the line says so in place of "Both rings get this shape."
      setText(lede, words.tn('shape.intro', alone ? 1 : model.ringCount()));
      if (using === null) {
        chips.update({ words, chosen: model.tags() });
        // Stacked the sentence says it when the chips match no shape, until a card is tapped.
        const none = cards.update().none && phone && overlooked !== String(model.tags());
        if (phone) {
          sentence.hidden = alone || lost;
          const line = none ? el('span', {}, words.t('shape.none')) : cards.line(chosen);
          if (says.textContent !== line.textContent) says.replaceChildren(line);
        }
        info.update(none ? null : factAbout(`shape.${chosen}`, library, words.all));
      }
      tuning.update(phone);
      back.update();
      next.update();
    },

    /** The step came on show, or its layout changed: a film strip shows its chosen card. */
    shown() {
      if (model.tuning() !== null) return;
      cards.draw();
      if (phone) cards.reveal();
    },
  };
}
