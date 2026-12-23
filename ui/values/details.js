// The three places of Details as a control (design document, sections 26 to 29), for the panel on
// Metal and for an open row of Each ring: which place is open, its choices as cards with a
// picture from close by, the sentence of the choice, and what can be set on it. It shows and
// changes the ring in hand; ui/hand.js decides which operation that is.

import { factAbout, roomLine } from '../../core/describe.js';
import { fitDetails, innerPart } from '../../core/details.js';
import { PLACES, PLAIN, SETTINGS, standardDetail, standardProfile } from '../../core/library.js';
import { createCards } from '../controls/cards.js';
import { createNote } from '../controls/note.js';
import { createPicks } from '../controls/picks.js';
import { createRuler } from '../controls/ruler.js';
import { createSlider } from '../controls/slider.js';
import { createSwitch } from '../controls/switch.js';
import { el, icon, setAttribute, setText } from '../dom.js';
import { ringAlone, roomSteps } from '../hand.js';
import { createLeftOff } from './room.js';
import { settingScale, settingsShown } from './setting.js';

const plain = Object.fromEntries(PLACES.map((place) => [place, { type: PLAIN[place] }]));

/**
 * @param {{model: object, info?: object, onShape: () => void}} options `info` is the info button
 *   that stands behind the sentence, where there is one; `onShape` brings up the shapes
 */
export function createPlaces({ model, info, onShape }) {
  const { library, words, stage } = model;
  let phone = false;
  let asked = null; // the choice without room that was pressed: { place, id, ring, design }

  const nameOf = (place, { type }) => words.t(`${place}.${type}.name`);

  /** The choices of one place as cards. */
  function createChoices(place) {
    // Hammered and sparkle come with phase 6.
    const choices = library.details[place].filter((choice) => !choice.shaped);
    const cards = createCards({ ids: choices.map((choice) => choice.id), onChoose: choose });
    cards.element.classList.add('choices', place);
    const advice = new Map(); // a choice there is no room for → what to do about it
    let looked = ''; // the ring that was looked at last, without what it has in this place
    let drawn = '';
    let last = null; // the choice the cards showed last

    function choose(id) {
      asked = null;
      // The choice the ring already has changes nothing, what is set on it included.
      const isNew = id !== model.ring()[place].type;
      if (isNew && !advice.get(id)) model.set(place, standardDetail(library, place, id));
      else {
        if (isNew) asked = { place, id, ring: model.ringInHand(), design: model.design() };
        model.refresh();
      }
      // In a low window what the card brings up would stand below the edge of the panel.
      for (const part of [leftOff.element, asked && !phone ? why.element : settings]) part.scrollIntoView({ block: 'nearest' });
    }

    /** Which choices have no room. Nothing changes in that while a slider of this place is pulled. */
    function look() {
      const next = JSON.stringify([model.designWith(place, plain[place]), model.ringFor(place)]);
      if (next === looked) return;
      looked = next;
      for (const { id } of choices) advice.set(id, model.advice(place, standardDetail(library, place, id)));
    }

    /** "Beads need a band of at least 3.0 mm." and "Make it 3.0 mm wide", or null for a choice that fits. */
    const reason = (id) => advice.get(id) && roomLine(advice.get(id), { place, type: id }, model.design(), library, words.all);

    /**
     * Puts the pictures on the cards: the shape and the metal of the ring in hand with that one
     * choice at its start values, or a flat band where that ring has no room for it.
     */
    function draw() {
      const slot = cards.slot();
      if (!slot) return;
      const own = ringAlone(model.design(), model.ringInHand());
      const wanted = JSON.stringify([{ ...own.base, ...plain }, own.rings, slot, window.devicePixelRatio]);
      if (wanted === drawn) return;
      drawn = wanted;
      const { shape, width, thickness } = library.rules.interface.cardBand;
      for (const { id } of choices) {
        const base = { ...own.base, ...plain, [place]: standardDetail(library, place, id) };
        if (fitDetails(base, library).leftOff.length) Object.assign(base, { profile: standardProfile(library, shape), width, thickness });
        stage.picture({ view: 'detailCard', design: { ...own, base }, ...slot }).then((canvas) => { if (drawn === wanted) cards.setPicture(id, canvas); }, () => {});
      }
    }

    return {
      cards,
      reason,
      draw,
      /** The button of a choice without room: it makes room and chooses it, or brings up the shapes. */
      act(id) {
        const { change } = advice.get(id);
        if (!change) onShape();
        else {
          model.commit(roomSteps(change, place, standardDetail(library, place, id), { design: model.design(), ring: model.ringFor(place), library }));
          cards.focus();
        }
      },
      update() {
        const { type } = model.ring()[place];
        look();
        cards.update({
          name: words.t(`details.${place}`),
          sorted: { matching: choices, others: [], none: false },
          // The sentence is not on the card, and neither is the reason, but its name says both to a screen reader.
          words: (id) => ({ title: words.t(`${place}.${id}.name`), lines: [words.t(`${place}.${id}.sentence`), ...(advice.get(id) ? [reason(id).text] : [])] }),
          chosen: type,
          barred: (id) => Boolean(advice.get(id)),
        });
        // A tap on half a card, or Undo, can choose a card that is not in sight.
        if (last !== null && last !== type) cards.reveal(type, true);
        last = type;
        draw();
      },
    };
  }

  const set = (key, value) => ({ ...model.ring()[model.place()], [key]: value });

  /** A setting that is a few words to pick from. */
  function createToggle(key, options) {
    const label = el('span.setting-name');
    const toggle = createSwitch({ options, onChoose: (option) => model.set(model.place(), set(key, option)) });
    return {
      element: el('div.setting', {}, label, toggle.element),
      update(built) {
        const wordOf = (option) => words.t(`${key}.${option === 'between' ? innerPart(built) : option}`);
        setText(label, words.t(key));
        toggle.update({ name: words.t(key), labels: options.map(wordOf), chosen: built[model.place()][key] });
      },
    };
  }

  /** A setting that is a size or a place: a slider, or the ruler under the thumb. */
  function createScale(key) {
    let held = null; // what was asked for and what is built, when it was taken in hand
    // A thumb that stands where the band ends keeps what was asked for: it shows again where there is room.
    const kept = (value) => set(key, value === held.built ? held.wish : value);
    const listeners = {
      onHold(on) {
        const place = model.place();
        if (on) held = { wish: model.ring()[place][key], built: model.built()[place][key] };
        // Everything under Surface leaves the band whole (D108).
        model.hold(on, place === 'surface' ? null : `${place}.${key}`);
      },
      onInput: (value) => model.drag(model.place(), kept(value)),
      onCommit(value) {
        if (value === null) model.revert();
        else model.set(model.place(), kept(value));
      },
      typed: false,
    };
    const [slider, ruler] = [createSlider(listeners), createRuler(listeners)];
    const element = el('div.setting.scale');
    return {
      element,
      arrange: () => element.replaceChildren((phone ? ruler : slider).element),
      update() {
        const scale = settingScale(model.ring(), model.place(), key, library, words.all);
        if (!phone) slider.update(scale);
        // Stacked the reason takes the place of the value, once the ruler stands at its end.
        else ruler.update({ ...scale, tag: scale.name, hint: scale.end, lessName: words.t('control.less', scale), moreName: words.t('control.more', scale) });
      },
    };
  }

  const picks = createPicks({ options: PLACES, onChoose: (place) => model.openPlace(place) });
  picks.element.classList.add('places');
  PLACES.forEach((place, at) => picks.element.children[at].prepend(icon(place)));
  const places = Object.fromEntries(PLACES.map((place) => [place, createChoices(place)]));
  const [name, says, term] = [el('b'), el('span'), el('i')];
  const line = el('span', {}, name, ' ', says, term);
  const sentence = el('p.sentence', {}, el('span', {}, line));
  info?.behind(line);
  const controls = SETTINGS.map((key) => {
    const { options } = PLACES.flatMap((place) => library.details[place]).find((choice) => choice[key])[key];
    return { key, ...(options ? createToggle(key, options) : createScale(key)) };
  });
  // Stacked one ruler shows at a time. This names the other setting and its value, and brings it up.
  const [otherName, otherValue] = [el('span.pick-name'), el('b.pick-value')];
  const other = el('button.pick', { on: { click() { second = !second; model.refresh(); } } }, otherName, otherValue);
  let second = false; // whether the second ruler of the choice shows
  const settings = el('div.settings', {}, ...controls.map(({ element }) => element), other);
  const why = createNote();
  const leftOff = createLeftOff({ model, onShape });
  let shown = []; // the place and the choice on show

  /** " ijsmat", or nothing where a choice has no word of the trade, or its name is that word. */
  function termOf(place, id) {
    const text = words.all[`${place}.${id}.term`] ?? '';
    return !text || text.toLowerCase() === words.t(`${place}.${id}.name`).toLowerCase() ? '' : ` ${text}`;
  }

  function updateSettings(keys, place, built) {
    const scales = phone ? controls.filter(({ key, arrange }) => arrange && keys.includes(key)) : [];
    const away = scales.length > 1 ? scales[second ? 0 : 1] : null;
    for (const control of controls) {
      control.element.hidden = !keys.includes(control.key) || control === away;
      if (!control.element.hidden) control.update(built);
    }
    other.hidden = away === null;
    if (away === null) return;
    const { name: title, text, unit } = settingScale(model.ring(), place, away.key, library, words.all);
    setText(otherName, title);
    setText(otherValue, unit ? words.t('format.mm', { value: text }) : text);
    setAttribute(other, 'aria-label', `${title}, ${otherValue.textContent}`);
  }

  return {
    picks: picks.element,

    /** What the panel or the row holds, from top to bottom. */
    arrange(layout) {
      phone = layout === 'phone';
      for (const { arrange } of controls) arrange?.();
      const cards = PLACES.map((place) => places[place].cards.element);
      if (phone) settings.append(why.element, leftOff.element);
      return phone ? [sentence, ...cards, settings] : [picks.element, ...cards, why.element, sentence, settings, leftOff.element];
    },

    draw: () => places[model.place()].draw(),
    /** Brings the card of the choice in sight on a film strip. */
    reveal: () => places[model.place()].cards.reveal(model.ring()[model.place()].type),

    /** @param {boolean} [taken] stacked: another line has the place of the sentence */
    update(taken = false) {
      const place = model.place();
      const built = model.built();
      const wish = model.ring()[place];
      const hadFocus = settings.contains(document.activeElement) && document.activeElement;
      picks.update({
        name: words.t('details.title'), chosen: place,
        items: Object.fromEntries(PLACES.map((one) => [one, { name: words.t(`details.${one}`), value: nameOf(one, built[one]) }])),
      });
      for (const one of PLACES) places[one].cards.element.hidden = one !== place;
      places[place].update();
      if (asked && (asked.place !== place || asked.ring !== model.ringInHand() || asked.design !== model.design())) asked = null;
      const reason = asked && places[place].reason(asked.id);
      const { id } = asked ?? {};
      why.update(reason && { kind: 'info', text: reason.text, action: reason.action, onAction: () => places[place].act(id) });

      if (shown[0] !== place) {
        places[place].cards.reveal(wish.type);
        picks.reveal(place);
      }
      if (shown[0] !== place || shown[1] !== wish.type) second = false;
      shown = [place, wish.type];
      // Stacked the reason stands where the settings were, under the cards.
      updateSettings(phone && reason ? [] : settingsShown(built, place, library), place, built);
      // Undo can take away the setting that has the focus.
      if (hadFocus && hadFocus.closest('[hidden]')) places[place].cards.focus();

      setText(name, `${nameOf(place, wish)}.`);
      setText(says, words.t(`${place}.${wish.type}.sentence`));
      setText(term, termOf(place, wish.type));
      info?.update(factAbout(`${place}.${wish.type}`, library, words.all));
      // Side by side every note shows, at the foot. Stacked there is room for one: under the cards for the
      // place that is open, where nothing can be set then, or else in the place of the sentence.
      if (!phone) {
        leftOff.update({ first: place });
        sentence.hidden = asked !== null;
        return;
      }
      const isAlone = taken || model.step() === 'each';
      const [lost] = leftOff.update({ first: place, about: (entry) => !isAlone || entry.place === place, most: reason ? 0 : 1 });
      const isAbove = lost !== undefined && lost.place !== place;
      if (isAbove && sentence.previousSibling !== leftOff.element) sentence.before(leftOff.element);
      else if (!isAbove && leftOff.element.parentNode !== settings) settings.append(leftOff.element);
      sentence.hidden = taken || isAbove;
      settings.className = `settings ${place}`;
    },
  };
}
