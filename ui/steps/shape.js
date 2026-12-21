// Shape (design document, section 3.2): six cards with the band cut through, and fine-tuning,
// which opens in their place.

import { createChips } from '../controls/chips.js';
import { el, setText } from '../dom.js';
import { createOnly } from '../values/only.js';
import { createShapeCards, createTuning } from '../values/shape.js';
import { createBack, createNext } from './parts.js';

export function createShape({ model }) {
  const { library, words } = model;

  const title = el('h1');
  const [name, term] = [el('span'), el('i.term')];
  title.append(name, term);
  const lede = el('p.lede');
  // The cards and the sliders share one state: both change the shape (section 3.5).
  const only = createOnly({ model, property: 'profile', control: () => (model.tuning() === null ? 'cards' : 'sliders') });
  const chips = createChips({ library, onToggle: (tag) => { overlooked = null; model.toggleTag(tag); } });
  const cards = createShapeCards({ model, tags: () => model.tags(), onChoose: () => { overlooked = String(model.tags()); } });
  const sentence = el('p.sentence', { 'aria-live': 'polite' });
  const tuning = createTuning({ model });
  const back = createBack(model);
  const next = createNext(model);

  const body = el('div.panel-body');
  const foot = el('div.panel-foot');
  const element = el('div.step-panel.shape', {}, body, foot);
  // What shows while choosing a shape, and what shows while fine-tuning it.
  const choosing = [chips.element, cards.element, sentence, tuning.open];
  const tuningOnly = [tuning.all, tuning.standard, tuning.picks, tuning.ruler, ...tuning.boxes];
  const pickRow = el('div.tune-row');

  let phone = false;
  let overlooked = null; // the chips that matched nothing when a card was tapped: its sentence is back

  return {
    id: 'shape',
    element,
    heading: null,

    arrange(layout, stageHeading, compact) {
      phone = layout === 'phone';
      title.classList.toggle('unseen', phone);
      if (phone) {
        pickRow.append(tuning.all, tuning.picks);
        body.replaceChildren(title, only.element, sentence, cards.element, chips.element, tuning.ruler, pickRow);
        foot.replaceChildren(tuning.open, tuning.standard, next.element);
      } else {
        // In a low window the foot has room for Back and Next only.
        body.replaceChildren(tuning.all, title, lede, only.element, chips.element, cards.element, ...tuning.boxes, tuning.standard, ...(compact ? [tuning.open] : []));
        foot.replaceChildren(back.element, ...(compact ? [] : [tuning.open]), next.element);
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
      const alone = only.update();
      // Where the cards change ring A only, the line says so in place of "Both rings get this shape."
      setText(lede, words.tn('shape.intro', alone ? 1 : model.ringCount()));
      if (using === null) {
        chips.update({ words, chosen: model.tags() });
        const sorted = cards.update();
        if (phone) {
          sentence.hidden = alone;
          const says = sorted.none && overlooked !== String(model.tags()) ? el('span', {}, words.t('shape.none')) : cards.line(chosen);
          if (sentence.textContent !== says.textContent) sentence.replaceChildren(says);
        }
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
