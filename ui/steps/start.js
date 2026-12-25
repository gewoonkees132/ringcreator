// Start (design document, sections 3.1 and 31): a pair or one ring, the Look and Feel chips, and the
// starting designs. Side by side it is a panel; stacked, a dock with a film strip.

import { designCardLine, designCardLines } from '../../core/describe.js';
import { startingDesignOf } from '../../core/ops.js';
import { sortByTags } from '../../core/tags.js';
import { createCards } from '../controls/cards.js';
import { createChips } from '../controls/chips.js';
import { createSwitch } from '../controls/switch.js';
import { el, setText } from '../dom.js';
import { createNext } from './parts.js';

const COUNTS = ['2', '1'];

/** @param {{model: object, pictures: object}} options `pictures` is ui/pictures.js */
export function createStart({ model, pictures }) {
  const { library, words, stage } = model;
  const designs = library.designs.designs;

  const title = el('h1');
  const lede = el('p.lede');
  const count = createSwitch({ options: COUNTS, onChoose: (option) => model.setRingCount(Number(option)) });
  const chips = createChips({ library, onToggle: (tag) => { overlooked = null; model.toggleTag(tag); } });
  const cards = createCards({
    ids: designs.map((design) => design.id),
    onChoose(design) {
      overlooked = String(model.tags());
      model.commit('startFrom', { design });
    },
  });
  // Stacked, one line above the strip: the chosen design in words, or that nothing matches.
  const name = el('b');
  const look = el('span');
  const sentence = el('p.sentence', { 'aria-live': 'polite' }, name, look);
  const promise = el('p.promise');
  const next = createNext(model);
  const body = el('div.panel-body');
  const foot = el('div.panel-foot');
  const element = el('div.step-panel.start', {}, body, foot);

  let phone = false;
  let overlooked = null; // the chips that matched nothing when a card was tapped: its sentence is back
  let drawn = ''; // the pictures on the cards: the number of rings and the size of the slot

  /** Puts the pictures on the cards, once per number of rings and size of the slot, and again after a lost 3D. */
  function draw() {
    const slot = cards.slot();
    if (!slot) return;
    const rings = model.ringCount();
    const wanted = JSON.stringify([rings, slot, window.devicePixelRatio, stage.returns()]);
    if (wanted === drawn) return;
    drawn = wanted;
    for (const { id } of designs) {
      const { kept, made } = pictures.ofDesign(id, rings, slot);
      if (kept) cards.setPicture(id, kept);
      else made.then((canvas) => { if (drawn === wanted) cards.setPicture(id, canvas); }, () => {});
    }
  }

  return {
    id: 'start',
    element,
    heading: title,

    arrange(layout, stageHeading, compact) {
      phone = layout === 'phone';
      if (phone) {
        stageHeading.append(title);
        body.replaceChildren(sentence, cards.element, chips.element);
        foot.replaceChildren(count.element, next.element);
      } else {
        // In a low window the foot has room for the button only.
        body.replaceChildren(title, lede, count.element, chips.element, cards.element, ...(compact ? [promise] : []));
        foot.replaceChildren(...(compact ? [] : [promise]), next.element);
      }
    },

    update() {
      const rings = model.ringCount();
      const sorted = sortByTags(designs, model.tags(), library);
      const chosen = startingDesignOf(model.design(), library);
      setText(title, words.tn('start.title', rings));
      setText(lede, words.t('start.intro'));
      count.update({ name: words.t('start.count'), labels: [words.t('start.pair'), words.t('start.one')], chosen: String(rings) });
      chips.update({ words, chosen: model.tags() });
      cards.update({
        name: words.t('start.designs'),
        sorted,
        words: (id) => ({ title: words.t(`design.${id}.name`), lines: designCardLines(id, rings, library, words.all) }),
        divider: words.t('start.other'),
        none: words.t('start.none'),
        chosen,
      });
      const nothing = sorted.none && overlooked !== String(model.tags());
      setText(name, !nothing && chosen ? `${words.t(`design.${chosen}.name`)}. ` : '');
      setText(look, nothing ? words.t('start.none') : chosen ? designCardLine(chosen, rings, library, words.all) : '');
      setText(promise, words.tn('start.promise', rings));
      next.update();
      draw();
    },

    /** The step came on show, or its layout changed: a film strip shows its chosen card. */
    shown() {
      draw();
      if (phone) cards.reveal(startingDesignOf(model.design(), library));
    },
  };
}
