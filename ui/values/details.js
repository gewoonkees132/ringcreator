// One of the three places of Details as a control (design document, sections 26, 27 and 29), for
// the panel on Metal and for an open row of Each ring: its choices as cards with a picture from
// close by, the sentence of the choice, and what can be set on it. It shows and changes the ring
// in hand; ui/hand.js decides which operation that is.

import { factAbout } from '../../core/describe.js';
import { PLACES, PLAIN, standardDetail } from '../../core/library.js';
import { createCards } from '../controls/cards.js';
import { createSwitch } from '../controls/switch.js';
import { el, setText } from '../dom.js';
import { ringAlone } from '../hand.js';

/** The settings of a choice that are a few words to pick from, in the order in which they show. */
const SWITCHES = ['direction'];

const plain = Object.fromEntries(PLACES.map((place) => [place, { type: PLAIN[place] }]));

/**
 * @param {{model: object, place: 'edges'|'middle'|'surface', info?: object}} options `info` is the
 *   info button that stands behind the sentence, where there is one
 */
export function createPlace({ model, place, info }) {
  const { library, words, stage } = model;
  // A choice whose shape the rings do not get yet is not on offer.
  const choices = library.details[place].filter((choice) => !choice.shaped);
  const cards = createCards({ ids: choices.map((choice) => choice.id), onChoose: choose });
  cards.element.classList.add('choices');
  const [name, says, term] = [el('b'), el('span'), el('i')];
  const line = el('span', {}, name, ' ', says, term);
  const sentence = el('p.sentence', {}, el('span', {}, line));
  info?.behind(line);
  const settings = SWITCHES.filter((key) => choices.some((choice) => choice[key])).map((key) => {
    const { options } = choices.find((choice) => choice[key])[key];
    const label = el('span.setting-name');
    const toggle = createSwitch({ options, onChoose: (option) => set(key, option) });
    return { key, options, label, toggle, element: el('div.setting', {}, label, toggle.element) };
  });
  let drawn = '';
  let last = null; // the choice the cards showed last

  function choose(id) {
    // The choice the ring already has changes nothing, what is set on it included.
    if (id !== model.ring()[place].type) model.set(place, standardDetail(library, place, id));
  }

  function set(key, option) {
    const now = model.ring()[place];
    if (option !== now[key]) model.set(place, { ...now, [key]: option });
  }

  /** " ijsmat", or nothing where a choice has no word of the trade, or its name is that word. */
  function termOf(id) {
    const text = words.all[`${place}.${id}.term`] ?? '';
    return !text || text.toLowerCase() === words.t(`${place}.${id}.name`).toLowerCase() ? '' : ` ${text}`;
  }

  /** Puts the pictures on the cards: the shape and the metal of the ring in hand, with that one choice at its start values. */
  function draw() {
    const slot = cards.slot();
    if (!slot) return;
    const own = ringAlone(model.design(), model.ringInHand());
    const design = { ...own, base: { ...own.base, ...plain } };
    const wanted = JSON.stringify([design, slot, window.devicePixelRatio]);
    if (wanted === drawn) return;
    drawn = wanted;
    for (const { id } of choices) {
      const one = { ...design, base: { ...design.base, [place]: standardDetail(library, place, id) } };
      stage.picture({ view: 'detailCard', design: one, ...slot }).then((canvas) => { if (drawn === wanted) cards.setPicture(id, canvas); }, () => {});
    }
  }

  return {
    cards: cards.element,
    sentence,
    settings: settings.map((setting) => setting.element),
    draw,
    /** Brings the card of the choice in sight on a film strip. */
    reveal: () => cards.reveal(model.ring()[place].type),
    update() {
      const now = model.ring()[place];
      cards.update({
        name: words.t(`details.${place}`),
        sorted: { matching: choices, others: [], none: false },
        // The sentence is not on the card, but its name says it to a screen reader.
        words: (id) => ({ title: words.t(`${place}.${id}.name`), lines: [words.t(`${place}.${id}.sentence`)] }),
        chosen: now.type,
      });
      setText(name, `${words.t(`${place}.${now.type}.name`)}.`);
      setText(says, words.t(`${place}.${now.type}.sentence`));
      setText(term, termOf(now.type));
      info?.update(factAbout(`${place}.${now.type}`, library, words.all));
      for (const { key, options, label, toggle, element } of settings) {
        const gone = now[key] === undefined;
        // Undo can take away the switch that has the focus: the chosen card gets it.
        if (gone && element.contains(document.activeElement)) cards.element.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
        element.hidden = gone;
        if (gone) continue;
        setText(label, words.t(key));
        toggle.update({ name: words.t(key), labels: options.map((option) => words.t(`${key}.${option}`)), chosen: now[key] });
      }
      // A tap on half a card, or Undo, can choose a card that is not in sight.
      if (last !== null && last !== now.type) cards.reveal(now.type, true);
      last = now.type;
      draw();
    },
  };
}
