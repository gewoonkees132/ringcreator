// Shape (design document, section 3.2): six cards with the band cut through, and fine-tuning,
// which opens in their place. Side by side fine-tuning shows every slider of the shape;
// stacked one at a time, on the ruler.

import { formatMm, formatRounding } from '../../core/describe.js';
import { findProfile, standardProfile } from '../../core/library.js';
import { ringSizes } from '../../core/measure.js';
import { ringOf } from '../../core/profile.js';
import { recommendedTuning, tuningCap } from '../../core/suggest.js';
import { sortByTags } from '../../core/tags.js';
import { createCards } from '../controls/cards.js';
import { createChips } from '../controls/chips.js';
import { createPicks } from '../controls/picks.js';
import { createRuler } from '../controls/ruler.js';
import { createSlider } from '../controls/slider.js';
import { el, icon, setAttribute, setText } from '../dom.js';
import { createBack, createNext, ringAOnly } from './parts.js';

const PARTS = ['dome', 'inside', 'edge'];
const SCALE = { pixels: 600, long: 0.05 }; // the ruler: pixels for the whole of a share, and how often a line is a long one

export function createShape({ model }) {
  const { library, words, stage } = model;
  const shapes = library.profiles;

  const title = el('h1');
  const [name, term] = [el('span'), el('i.term')];
  title.append(name, term);
  const lede = el('p.lede');
  const chips = createChips({ library, onToggle: (tag) => { overlooked = false; model.toggleTag(tag); } });
  const cards = createCards({ ids: shapes.map((shape) => shape.id), onChoose: choose });
  const sentence = el('p.sentence', { 'aria-live': 'polite' });
  const open = el('button.back.tune', { on: { click: () => { model.tune(model.slidersOf(shapeNow())[0]); all.focus(); } } });
  const allText = el('span');
  const all = el('button.back.all', { on: { click: () => { model.tune(null); open.focus(); } } }, icon('back'), allText);
  const standard = el('button.back.standard', { on: { click: () => model.commit('resetProfile') } });
  const picks = createPicks({ options: PARTS, onChoose: (part) => model.tune(part) });
  const back = createBack(model);
  const next = createNext(model);

  const listenersFor = (partNow) => ({
    onHold(on) {
      if (on) model.tune(partNow());
      model.hold(on, partNow());
    },
    onInput: (value) => model.change('tuneProfile', { [partNow()]: kept(partNow(), value) }),
    onCommit(value) {
      if (value === null) model.revert();
      else model.commit('tuneProfile', { [partNow()]: kept(partNow(), value) });
    },
    typed: false,
  });
  const sliders = Object.fromEntries(PARTS.map((part) => {
    const slider = createSlider(listenersFor(() => part));
    return [part, { slider, box: el('div.box', {}, slider.element) }];
  }));
  const ruler = createRuler(listenersFor(() => model.tuning()));

  const body = el('div.panel-body');
  const foot = el('div.panel-foot');
  const element = el('div.step-panel.shape', {}, body, foot);
  // What shows while choosing a shape, and what shows while fine-tuning it.
  const choosing = [chips.element, cards.element, sentence, open];
  const tuningOnly = [all, standard, picks.element, ruler.element, ...PARTS.map((part) => sliders[part].box)];
  const pickRow = el('div.tune-row', {}, all, picks.element);

  let phone = false;
  let overlooked = false; // a card was tapped after the chips matched nothing: its sentence is back
  let drawn = '';

  const shapeNow = () => model.design().base.profile.type;

  function choose(id) {
    overlooked = true;
    // The shape the rings already have changes nothing, its fine-tuning included.
    if (id === shapeNow()) {
      model.refresh();
      return;
    }
    model.commit('setProfile', { profile: id });
    model.flashCut();
  }

  /** Where a curve is held at half the width, the slider ends at the first step that reaches it. */
  function capOf(part) {
    const { profile, width, thickness } = model.design().base;
    const cap = tuningCap(profile.type, part, width, thickness, library);
    return cap === null ? null : Math.max(cap, findProfile(library, profile.type)[part].min);
  }

  /** A slider that stands at the cap keeps the higher value that is stored: it shows again on a wider band. */
  function kept(part, value) {
    const cap = capOf(part);
    const stored = model.design().base.profile[part];
    return cap !== null && value >= cap && stored > value ? stored : value;
  }

  const keyOf = (part) => (part === 'dome' && findProfile(library, shapeNow()).outside === 'ridge' ? 'ridge' : part);

  function scaleOf(part) {
    const design = model.design();
    const { profile } = design.base;
    const { min, max } = findProfile(library, profile.type)[part];
    const { step } = library.rules.tuning;
    const sizes = ringSizes(ringOf(design, 0), library);
    const good = recommendedTuning(profile.type, part, library);
    const cap = capOf(part);
    const key = keyOf(part);
    return {
      name: words.t(`slider.${key}.name`),
      value: cap === null ? profile[part] : Math.min(profile[part], cap),
      text: part === 'edge' ? formatRounding(sizes.rounding, words.all) : formatMm(sizes[part], words.all),
      unit: 'mm',
      min, max, step, mark: step,
      cap: cap ?? undefined,
      disabled: cap === min,
      bands: [{ kind: 'recommended', from: good.min, to: good.max }],
      ends: [words.t(`slider.${key}.low`), words.t(`slider.${key}.high`)],
      hint: words.t(cap === null ? `slider.${key}.sentence` : 'shape.too-narrow'),
    };
  }

  /** "Rounded inside and out, the most comfortable to wear · court", the jeweller's term in italics. */
  const line = (id) => el('span', {}, `${words.t(`shape.${id}.sentence`)} · `, el('i', {}, words.t(`shape.${id}.term`)));

  /** Puts the pictures on the cards: the standard shapes, in the metal and finish of ring A. */
  function draw() {
    const slot = cards.slot();
    if (!slot) return;
    const { metal, finish } = model.design().base;
    const wanted = JSON.stringify([metal, finish, slot, window.devicePixelRatio]);
    if (wanted === drawn) return;
    drawn = wanted;
    for (const { id } of shapes) {
      stage.picture({ view: 'shapeCard', shape: id, design: ringAOnly(model.design()), ...slot })
        .then((canvas) => { if (drawn === wanted) cards.setPicture(id, canvas); }, () => {});
    }
  }

  function updateCards() {
    const sorted = sortByTags(shapes, model.tags(), library);
    const chosen = shapeNow();
    chips.update({ words, chosen: model.tags() });
    cards.update({
      name: model.stepName('shape'),
      sorted,
      words: (id) => ({ title: words.t(`shape.${id}.name`), lines: [line(id)] }),
      divider: words.t('shape.other'),
      none: words.t('shape.none'),
      chosen,
    });
    if (phone) {
      const says = sorted.none && !overlooked ? el('span', {}, words.t('shape.none')) : line(chosen);
      if (sentence.textContent !== says.textContent) sentence.replaceChildren(says);
    }
    draw();
  }

  function updateTuning(using) {
    const parts = model.slidersOf(shapeNow());
    setText(allText, words.t('shape.all'));
    setText(standard, words.t('shape.back-standard'));
    const { profile } = model.design().base;
    const isStandard = JSON.stringify(standardProfile(library, profile.type)) === JSON.stringify(profile);
    setAttribute(standard, 'aria-disabled', isStandard ? 'true' : null);
    if (phone) {
      const scale = scaleOf(using);
      ruler.update({
        ...scale, ...SCALE,
        lessName: words.t('control.less', { name: scale.name }), moreName: words.t('control.more', { name: scale.name }),
      });
      picks.update({
        name: words.t('shape.fine-tune'), chosen: using,
        items: Object.fromEntries(parts.map((part) => [part, { name: words.t(`slider.${keyOf(part)}.name`) }])),
      });
      return;
    }
    for (const part of PARTS) {
      const { slider, box } = sliders[part];
      box.hidden = !parts.includes(part);
      box.classList.toggle('on', part === using);
      if (!box.hidden) slider.update(scaleOf(part));
    }
  }

  return {
    id: 'shape',
    element,
    heading: null,

    arrange(layout, stageHeading, compact) {
      phone = layout === 'phone';
      title.classList.toggle('unseen', phone);
      if (phone) {
        pickRow.append(all, picks.element);
        body.replaceChildren(title, sentence, cards.element, chips.element, ruler.element, pickRow);
        foot.replaceChildren(open, standard, next.element);
      } else {
        const boxes = PARTS.map((part) => sliders[part].box);
        // In a low window the foot has room for Back and Next only.
        body.replaceChildren(all, title, lede, chips.element, cards.element, ...boxes, standard, ...(compact ? [open] : []));
        foot.replaceChildren(back.element, ...(compact ? [] : [open]), next.element);
      }
    },

    update() {
      const using = model.tuning();
      element.classList.toggle('tuning', using !== null);
      for (const part of choosing) part.hidden = using !== null;
      for (const part of tuningOnly) part.hidden = using === null;
      pickRow.hidden = using === null;
      setText(name, using === null ? model.stepName('shape') : words.t(`shape.${shapeNow()}.name`));
      setText(term, using === null ? '' : ` ${words.t(`shape.${shapeNow()}.term`)}`);
      setText(lede, words.tn('shape.intro', model.ringCount()));
      setText(open, words.t('shape.fine-tune'));
      if (using === null) updateCards();
      else updateTuning(using);
      back.update();
      next.update();
    },

    /** The step came on show, or its layout changed: a film strip shows its chosen card. */
    shown() {
      if (model.tuning() !== null) return;
      draw();
      if (phone) cards.reveal(shapeNow());
    },
  };
}
