// The three places of Details as a control (design document, sections 26 to 29), for the panel on
// Metal and for an open row of Each ring: which place is open, its choices as cards, the sentence
// of the choice, and what can be set on it. It shows and changes the ring in hand.

import { choiceKey, factAbout, makeLine } from '../../core/describe.js';
import { fitDetails, innerPart } from '../../core/details.js';
import { isOwn } from '../../core/diff.js';
import { PLACES, PLAIN, SETTINGS, isRaised, standardDetail, standardProfile } from '../../core/library.js';
import { createCards } from '../controls/cards.js';
import { createNote } from '../controls/note.js';
import { createPicks } from '../controls/picks.js';
import { createRuler } from '../controls/ruler.js';
import { createSlider } from '../controls/slider.js';
import { createSwitch } from '../controls/switch.js';
import { el, icon, setText } from '../dom.js';
import { ringAlone } from '../hand.js';
import { thinRemark } from './measure.js';
import { createLeftOff, roomNote } from './room.js';
import { askedAt, settingScale, settingsShown } from './setting.js';

const plain = Object.fromEntries(PLACES.map((place) => [place, { type: PLAIN[place] }]));

/**
 * @param {{model: object, info?: object, onShape: () => void}} options `info` is the info button
 *   that stands behind the sentence, where there is one; `onShape` brings up the shapes
 */
export function createPlaces({ model, info, onShape }) {
  const { library, words, stage } = model;
  let phone = false;
  let asked = null; // the choice without room that was pressed: { place, value, level, ring, design }, with a `level` where that was on its switch


  /** What a choice is, in one sentence: of a step that goes by its level. */
  const sentenceOf = (place, choice) => words.t(`${choiceKey(place, choice)}.sentence`);

  function createChoices(place) {
    const choices = library.details[place];
    const cards = createCards({ ids: choices.map((choice) => choice.id), onChoose: choose });
    cards.element.classList.add('choices', place);
    const advice = new Map(); // what to do about each choice that was asked about, or null for one that fits
    let looked = ''; // the ring `advice` is for, without what it has in this place
    let drawn = '';
    let last = null; // the choice the cards showed last

    function choose(id) {
      asked = null;
      // The choice the ring already has changes nothing, what is set on it included.
      const isNew = id !== model.ring()[place].type;
      const value = standardDetail(library, place, id);
      if (isNew && !adviceFor(value)) model.set(place, value);
      else if (isNew) ask({ place, value });
      else model.refresh();
      // In a low window what the card brings up would stand below the edge of the panel. The card that has the focus of the keyboard stays in sight.
      const focused = [document.activeElement].filter((card) => card.matches('.card:focus-visible'));
      for (const part of [leftOff.element, asked && !phone ? why.element : settings, ...focused]) part.scrollIntoView({ block: 'nearest' });
    }

    /** Finds what has no room, which a slider of this place does not change. */
    function look() {
      const next = JSON.stringify([model.designWith(place, plain[place]), model.ringFor(place)]);
      if (next === looked) return;
      looked = next;
      advice.clear();
    }

    /**
     * What to do about a choice, or null for one that fits: it takes a search, and of its sizes only the depth changes the answer, by what
     * raised edges leave for the rest.
     */
    function adviceFor(value) {
      const key = `${choiceKey(place, value)} ${value.depth}`;
      if (!advice.has(key)) advice.set(key, model.advice(place, value));
      return advice.get(key);
    }

    /**
     * Why a choice has no room, with the button that makes it fit; null for one that fits.
     * @param {string} [level] what its switch was put to, where the note is about that; the focus then goes back there
     */
    const note = (value, level) => adviceFor(value) && roomNote(model, adviceFor(value), { place, type: value.type, level }, {
      onShape, value, then: level ? focusLevel : cards.focus,
    });

    /**
     * Puts the pictures on the cards: the ring in hand with that one choice at its start values,
     * or a flat band in its metal where it has no room for it.
     */
    function draw() {
      const slot = cards.slot();
      if (!slot) return;
      const own = ringAlone(model.design(), model.ringInHand());
      const wanted = JSON.stringify([{ ...own.base, ...plain }, own.rings, slot, window.devicePixelRatio, stage.returns()]);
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
      note,
      draw,
      update() {
        const { type } = model.ring()[place];
        look();
        cards.update({
          name: words.t(`details.${place}`),
          sorted: { matching: choices, others: [], none: false },
          // Neither the sentence nor the reason is on the card, but its name says both to a screen reader.
          words: (id) => ({ title: words.t(`${place}.${id}.name`), lines: [[sentenceOf(place, id === type ? model.ring()[place] : standardDetail(library, place, id)), note(standardDetail(library, place, id))?.text].filter(Boolean).join(' ')] }),
          chosen: type,
          barred: (id) => adviceFor(standardDetail(library, place, id)) !== null,
        });
        // A tap on half a card, or Undo, can choose a card that is not in sight.
        if (last !== null && last !== type) cards.reveal(type, true);
        last = type;
        draw();
      },
    };
  }

  const set = (key, value) => ({ ...model.ring()[model.place()], [key]: value });

  /** Shows why a choice has no room, and leaves the design as it is. */
  function ask(what) {
    asked = { ...what, ring: model.ringInHand(), design: model.design() };
    model.refresh();
  }

  /** A raised edge asks for more metal than a lowered one, so the other level of a step may have no room (section 27). */
  function chooseLevel(level) {
    const [place, value] = [model.place(), set('level', level)];
    asked = null;
    // The level it has already changes nothing, but takes the reason away.
    if (level === model.ring()[place].level) model.refresh();
    else if (places[place].note(value, level)) ask({ place, value, level });
    else model.set(place, value);
    if (asked) under.element.scrollIntoView({ block: 'nearest' });
  }
  const focusLevel = () => controls.find(({ key }) => key === 'level').focus();
  /** The first setting on show: on a phone the one in hand. */
  const focusInHand = () => settings.querySelector('.setting:not([hidden]) :is([aria-checked="true"], .range, .ruler)').focus({ preventScroll: true });

  function createToggle(key, options) {
    const label = el('span.setting-name');
    const toggle = createSwitch({ options, onChoose: (option) => (key === 'level' ? chooseLevel(option) : model.set(model.place(), set(key, option))) });
    const wordOf = (built, option) => words.t(`${key}.${option === 'between' ? innerPart(built) : option}`);
    return {
      element: el('div.setting', {}, label, toggle.element),
      says: (built) => wordOf(built, built[model.place()][key]),
      focus: () => toggle.element.querySelector('[aria-checked="true"]').focus({ preventScroll: true }),
      update(built) {
        const place = model.place();
        const labels = options.map((option) => wordOf(built, option));
        // As with a card, the name of a level without room says why to a screen reader.
        const reasons = options.map((option) => (key === 'level' ? places[place].note(set(key, option), option)?.text : null));
        setText(label, words.t(key));
        toggle.update({
          name: words.t(key), labels, chosen: built[place][key] ?? model.ring()[place][key], barred: options.find((_, at) => reasons[at]),
          names: labels.map((said, at) => (reasons[at] ? `${said}. ${reasons[at]}` : null)),
        });
      },
    };
  }

  /** A size or a place to set: a slider, or the ruler under the thumb. */
  function createScale(key) {
    let held = null; // what was asked for and where the thumb stood, when it was taken in hand
    // A thumb that stands where the band ends keeps what was asked for: it shows again where there is room.
    const kept = (value) => set(key, value === held.value ? held.wish : askedAt(value, held));
    const listeners = {
      onHold(on) {
        const place = model.place();
        if (on) held = { ...scaleOf(), wish: model.ring()[place][key] };
        // Everything under Surface leaves the band whole (D108).
        model.hold(on, place === 'surface' ? null : `${place}.${key}`);
      },
      onInput: (value) => model.drag(model.place(), kept(value)),
      onCommit(value) {
        if (value === null) model.revert();
        else model.set(model.place(), kept(value));
      },
      atOnce: model.atOnce,
      typed: false,
    };
    const [slider, ruler] = [createSlider(listeners), createRuler(listeners)];
    const element = el('div.setting.scale');
    const scaleOf = () => settingScale(model.ring(), model.place(), key, library, words.all);
    return {
      element,
      arrange: () => element.replaceChildren((phone ? ruler : slider).element),
      says() {
        const { text, unit } = scaleOf();
        return unit ? words.t('format.mm', { value: text }) : text;
      },
      update() {
        const scale = scaleOf();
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
  // Stacked one setting is in hand where a ruler is among them. The others are chips, each with its name and value, and a press on one exchanges the two.
  let order = []; // the settings of the choice on show, the one in hand first
  const chips = [1, 2].map((at) => {
    const [name, value] = [el('span.pick-name'), el('b.pick-value')];
    const swap = () => { [order[0], order[at]] = [order[at], order[0]]; model.refresh(); };
    return { name, value, element: el('button.pick', { on: { click: swap } }, name, value) };
  });
  const settings = el('div.settings', {}, ...[...controls, ...chips].map(({ element }) => element));
  const why = createNote();
  const under = createNote(); // under the settings: why the other level has no room, or that the band is thin with a raised edge
  const leftOff = createLeftOff({ model, onShape });
  let shown = []; // the place and the choice on show
  let lost = null; // the ring whose raised step is left off and has its switch on show, or null

  /** That the ring is thin with the raised edge it has, with a button (section 28, D213). */
  function thinNote(built) {
    const thin = isRaised(built.edges) && thinRemark(model);
    if (!thin) return null;
    const design = model.design();
    const only = model.ringFor('thickness') ?? (isOwn(design, 'thickness') ? 0 : null);
    return {
      ...thin, action: makeLine({ property: 'thickness', value: thin.limit, ring: only }, design, words.all),
      onAction() { model.set('thickness', thin.limit); focusInHand(); },
    };
  }

  /** " ijsmat", or nothing where a choice has no word of the trade, or its name is that word. */
  function termOf(place, id) {
    const text = words.all[`${place}.${id}.term`] ?? '';
    return !text || text.toLowerCase() === words.t(`${place}.${id}.name`).toLowerCase() ? '' : ` ${text}`;
  }

  function updateSettings(keys, built) {
    if (order.length !== keys.length || !keys.every((key) => order.includes(key))) order = [...keys];
    const hasRuler = controls.some(({ key, arrange }) => arrange && keys.includes(key));
    const away = phone && hasRuler ? order.slice(1) : [];
    for (const control of controls) {
      control.element.hidden = !keys.includes(control.key) || away.includes(control.key);
      if (!control.element.hidden) control.update(built);
    }
    chips.forEach(({ name, value, element }, at) => {
      element.hidden = at >= away.length;
      if (element.hidden) return;
      setText(name, words.t(away[at]));
      setText(value, controls.find(({ key }) => key === away[at]).says(built));
    });
  }

  /**
   * Side by side, in a window as low as a phone held sideways: brings the switch of a raised step that is left off in sight together
   * with the note under it, which on Each ring hangs over what is behind it.
   */
  function revealSwitch() {
    if (phone || lost === null) return;
    settings.style.scrollMarginBottom = `${leftOff.element.offsetHeight + 28}px`;
    settings.scrollIntoView({ block: 'nearest' });
  }

  return {
    picks: picks.element,

    /** From top to bottom. */
    arrange(layout) {
      phone = layout === 'phone';
      for (const { arrange } of controls) arrange?.();
      const cards = PLACES.map((place) => places[place].cards.element);
      if (phone) settings.append(why.element, leftOff.element);
      return phone ? [sentence, ...cards, settings] : [picks.element, ...cards, why.element, sentence, settings, under.element, leftOff.element];
    },

    draw: () => places[model.place()].draw(),
    /** Brings the place and the card of the choice in sight, each in its row. */
    reveal() {
      const place = model.place();
      if (phone) picks.reveal(place);
      places[place].cards.reveal(model.ring()[place].type);
      revealSwitch();
    },

    /** @param {boolean} [taken] stacked: another line has the place of the sentence */
    update(taken = false) {
      const place = model.place();
      const { cards, note, update } = places[place];
      const built = model.built();
      const wish = model.ring()[place];
      const hadFocus = settings.contains(document.activeElement) && document.activeElement;
      picks.update({
        name: words.t('details.title'), chosen: place,
        items: Object.fromEntries(PLACES.map((one) => [one, { name: words.t(`details.${one}`), value: words.t(`${choiceKey(one, built[one])}.name`) }])),
      });
      for (const one of PLACES) places[one].cards.element.hidden = one !== place;
      update();
      if (asked && (asked.place !== place || asked.ring !== model.ringInHand() || asked.design !== model.design())) asked = null;
      const reason = asked && note(asked.value, asked.level);
      const onCard = reason && !asked.level; // or on the switch, which stays in sight
      why.update(onCard ? reason : null);

      if (shown[0] !== place) {
        cards.reveal(wish.type);
        picks.reveal(place);
      }
      if (shown[0] !== place || shown[1] !== wish.type) order = [];
      shown = [place, wish.type];
      // Stacked the reason stands where the settings were, under the cards.
      const keys = phone && onCard ? [] : settingsShown(built, place, library, model.ring());
      updateSettings(keys, built);
      // Undo can take away the setting that has the focus.
      if (hadFocus && hadFocus.closest('[hidden]')) cards.focus();

      setText(name, `${words.t(`${place}.${wish.type}.name`)}.`);
      setText(says, sentenceOf(place, wish));
      setText(term, termOf(place, wish.type));
      info?.update(factAbout(`${place}.${wish.type}`, library, words.all));
      // Side by side what is left off stands at the foot. Stacked there is room for one note: under the cards where
      // nothing can be set, or else in the place of the sentence, which Each ring does not have.
      const before = lost;
      lost = keys.includes('level') && !isRaised(built.edges) && isRaised(wish) ? model.ringInHand() : null;
      const about = asked?.level ? reason : place === 'edges' ? thinNote(built) : null;
      if (!phone) {
        leftOff.update(place);
        under.update(about);
        sentence.hidden = onCard;
        if (lost !== before) revealSwitch();
        return;
      }
      const isFree = keys.length === 0;
      const isAbove = leftOff.update(reason ? null : place, !isFree && (taken || model.step() === 'each')) && !isFree;
      if (isAbove && sentence.previousSibling !== leftOff.element) sentence.before(leftOff.element);
      else if (!isAbove && leftOff.element.parentNode !== settings) settings.append(leftOff.element);
      if (under.element.nextSibling !== sentence) sentence.before(under.element);
      under.update(isAbove || onCard ? null : about);
      sentence.hidden = taken || isAbove || !under.element.hidden;
    },
  };
}
