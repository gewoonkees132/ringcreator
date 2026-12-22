// The shape as a control (design document, sections 3.2 and 3.5), for the Shape step and for
// an open row of Each ring: six cards with the band cut through, and the fine-tuning of the
// shape. They show and change the ring in hand; ui/hand.js decides which operation that is.

import { formatMm, formatRounding } from '../../core/describe.js';
import { findProfile, standardProfile } from '../../core/library.js';
import { ringSizes } from '../../core/measure.js';
import { ringOf } from '../../core/profile.js';
import { recommendedTuning, tuningCap } from '../../core/suggest.js';
import { sortByTags } from '../../core/tags.js';
import { createCards } from '../controls/cards.js';
import { createPicks } from '../controls/picks.js';
import { createRuler } from '../controls/ruler.js';
import { createSlider } from '../controls/slider.js';
import { el, icon, setAttribute, setText } from '../dom.js';
import { ringAlone } from '../hand.js';

const PARTS = ['dome', 'inside', 'edge'];
const SCALE = { pixels: 600, long: 0.05 }; // the ruler: pixels for the whole of a share, and how often a line is a long one

/**
 * The six cards.
 * @param {{model: object, tags?: () => string[], onChoose?: () => void}} options `tags` are the
 *   chips that sort the cards; without them the cards keep the order of the library
 */
export function createShapeCards({ model, tags = () => [], onChoose = () => {} }) {
  const { library, words, stage } = model;
  const shapes = library.profiles;
  const cards = createCards({ ids: shapes.map((shape) => shape.id), onChoose: choose });
  let drawn = '';

  function choose(id) {
    onChoose();
    // The shape the ring already has changes nothing, its fine-tuning included.
    if (model.set('shape', id)) model.flashCut();
    else model.refresh();
  }

  /** "Rounded inside and out, the most comfortable to wear · court", the jeweller's term in italics. */
  const line = (id) => el('span', {}, `${words.t(`shape.${id}.sentence`)} · `, el('i', {}, words.t(`shape.${id}.term`)));

  /** Puts the pictures on the cards: the standard shapes, in the metal and finish of the ring in hand. */
  function draw() {
    const slot = cards.slot();
    if (!slot) return;
    const { metal, surface } = model.ring();
    const wanted = JSON.stringify([metal, surface.type, slot, window.devicePixelRatio]);
    if (wanted === drawn) return;
    drawn = wanted;
    const design = ringAlone(model.design(), model.ringInHand());
    for (const { id } of shapes) {
      stage.picture({ view: 'shapeCard', shape: id, design, ...slot })
        .then((canvas) => { if (drawn === wanted) cards.setPicture(id, canvas); }, () => {});
    }
  }

  return {
    element: cards.element,
    line,
    draw,
    reveal: () => cards.reveal(model.ring().profile.type),
    /** @returns {{none: boolean}} whether the chips match no card */
    update() {
      const sorted = sortByTags(shapes, tags(), library);
      cards.update({
        name: words.t('step.shape'),
        sorted,
        words: (id) => ({ title: words.t(`shape.${id}.name`), lines: [line(id)] }),
        divider: words.t('shape.other'),
        none: words.t('shape.none'),
        chosen: model.ring().profile.type,
      });
      draw();
      return sorted;
    },
  };
}

/**
 * Fine-tuning, which opens in the place of the cards. Side by side it shows every slider of
 * the shape; stacked one at a time, on the ruler. `open`, `all` and `standard` are its buttons.
 */
export function createTuning({ model }) {
  const { library, words } = model;
  const typeNow = () => model.ring().profile.type;

  const openText = el('span');
  const open = el('button.back.signed.tune', { on: { click: () => { model.tune(model.slidersOf(typeNow())[0]); all.focus(); } } }, icon('tune'), openText);
  const allText = el('span');
  const all = el('button.back.signed.all', { on: { click: () => { model.tune(null); open.focus(); } } }, icon('back'), allText);
  const standard = el('button.back.standard', { on: { click: () => model.set('standard') } });
  const picks = createPicks({ options: PARTS, onChoose: (part) => model.tune(part) });

  const listenersFor = (partNow) => ({
    onHold(on) {
      if (on) model.tune(partNow());
      model.hold(on, partNow());
    },
    onInput: (value) => model.drag('tuning', { [partNow()]: kept(partNow(), value) }),
    onCommit(value) {
      if (value === null) model.revert();
      else model.set('tuning', { [partNow()]: kept(partNow(), value) });
    },
    typed: false,
  });
  const sliders = Object.fromEntries(PARTS.map((part) => {
    const slider = createSlider(listenersFor(() => part));
    return [part, { slider, box: el('div.box', {}, slider.element) }];
  }));
  const ruler = createRuler(listenersFor(() => model.tuning()));

  /** Where a curve is held at half the width, the slider ends at the first step that reaches it. */
  function capOf(part) {
    const { profile, width, thickness } = model.ring();
    const cap = tuningCap(profile.type, part, width, thickness, library);
    return cap === null ? null : Math.max(cap, findProfile(library, profile.type)[part].min);
  }

  /** A slider that stands at the cap keeps the higher value that is stored: it shows again on a wider band. */
  function kept(part, value) {
    const cap = capOf(part);
    const stored = model.ring().profile[part];
    return cap !== null && value >= cap && stored > value ? stored : value;
  }

  const keyOf = (part) => (part === 'dome' && findProfile(library, typeNow()).outside === 'ridge' ? 'ridge' : part);

  function scaleOf(part) {
    const { profile } = model.ring();
    const { min, max } = findProfile(library, profile.type)[part];
    const { step } = library.rules.tuning;
    const sizes = ringSizes(ringOf(model.design(), model.ringInHand()), library);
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

  return {
    open,
    all,
    standard,
    picks: picks.element,
    ruler: ruler.element,
    boxes: PARTS.map((part) => sliders[part].box),

    update(phone) {
      setText(openText, words.t('shape.fine-tune'));
      const using = model.tuning();
      if (using === null) return;
      const parts = model.slidersOf(typeNow());
      setText(allText, words.t('shape.all'));
      setText(standard, words.t('shape.back-standard'));
      const { profile } = model.ring();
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
    },
  };
}
