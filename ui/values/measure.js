// The width or the thickness as a control (design document, sections 3.3 and 3.5), for the
// Width step and for an open row of Each ring: a slider, the ruler under the thumb that does
// the same, the three stops of the thickness, and the note under it. It shows and changes
// the ring in hand; ui/hand.js decides which operation that is. What is suggested for a thickness goes by the
// edges that are chosen; when it is thin, and where the recommended range begins, by those that are built (section 28).

import { formatMm, formatShort } from '../../core/describe.js';
import { thinBelow, wearsWellFrom } from '../../core/rules.js';
import {
  recommendedThickness, recommendedWidth, recommendedWidthForSize, suggestThickness, thicknessStops,
} from '../../core/suggest.js';
import { createNote } from '../controls/note.js';
import { createRuler } from '../controls/ruler.js';
import { createSlider } from '../controls/slider.js';
import { el, setText } from '../dom.js';

// How the scales are drawn: a number under the slider every so many millimetres; on the
// ruler the pixels to the millimetre, and the millimetres between two numbers.
const SCALES = {
  width: { every: 2, pixels: 80, long: 1 },
  thickness: { every: 1, pixels: 180, long: 0.5 },
};

/** The marks of a scale: every `step` from the first whole one. */
function marksOf({ min, max }, step, write) {
  const marks = [];
  for (let k = Math.ceil(min / step - 1e-6); k * step <= max + 1e-6; k += 1) marks.push({ at: k * step, text: write(k * step) });
  return marks;
}

/**
 * What there is to say while the ring in hand is thin, or null: a note without its button, and the `limit` in
 * millimetres, from which it is no longer. Where a raised edge asks for more, the sentence says so (D213).
 */
export function thinRemark(model) {
  const { library, words } = model;
  const ring = model.ring();
  const limit = thinBelow(ring, library);
  if (ring.thickness >= limit) return null;
  const text = limit > library.rules.thickness.warnBelow ? 'rule.thin.raised' : 'rule.thin.text';
  return { kind: 'warning', title: words.t('rule.thin.title'), text: words.t(text, { limit: formatMm(limit, words.all) }), limit };
}

/** Slim, Comfortable and Substantial: the ends of the recommended range and the suggestion. */
function createStops({ model, onSet, onSuggestion }) {
  const { library, words } = model;
  const stops = ['slim', 'comfortable', 'substantial'].map((id) => {
    const name = el('span');
    const value = el('b');
    const button = el('button.chip.stop', {
      on: { click: () => (id === 'comfortable' ? onSuggestion() : onSet(Number(button.dataset.value))) },
    }, name, value);
    return { id, button, name, value };
  });
  return {
    element: el('div.stops', {}, ...stops.map((stop) => stop.button)),
    /** @param {number} from where the recommended range begins */
    update({ profile, width, edges }, from) {
      const values = Object.fromEntries(thicknessStops(profile.type, width, library, edges, from).map(({ id, value }) => [id, value]));
      for (const { id, button, name, value } of stops) {
        button.hidden = values[id] === undefined;
        if (button.hidden) continue;
        button.dataset.value = values[id];
        setText(name, words.t(`tag.${id}`));
        setText(value, formatMm(values[id], words.all));
      }
    },
  };
}

/** @param {{model: object, part: 'width'|'thickness'}} options */
export function createMeasure({ model, part }) {
  const { library, words } = model;
  const limits = library.rules[part];
  let refused = null; // the code of the end a typed value lies beyond

  function refuse(notes) {
    const code = notes.find((note) => note.property === part)?.code ?? null;
    if (code === refused) return;
    refused = code;
    model.refresh();
  }
  const listeners = {
    onHold: (on) => model.hold(on, part),
    onInput: (value) => refuse(model.drag(part, value)),
    onCommit(value) {
      refused = null;
      if (value !== null) model.set(part, value);
      else {
        model.revert();
        model.refresh();
      }
    },
    atOnce: model.atOnce,
  };
  const slider = createSlider(listeners);
  const ruler = createRuler(listeners);
  const note = createNote();

  /** Sets the size with one tap, and shows it on the cut for a moment. */
  const tap = (action, value) => model.atOnce(() => {
    model.set(action, value);
    model.flashCut(part);
  });
  const stops = part === 'thickness' ? createStops({ model, onSet: (value) => tap(part, value), onSuggestion: () => tap('suggestion') }) : null;

  /** What there is to say about the value: a kind of note, or null. */
  function remark() {
    const { profile, width, thickness, edges } = model.ring();
    const mm = (value) => formatMm(value, words.all);
    if (refused) {
      const limit = mm(limits[refused.endsWith('-min') ? 'min' : 'max']);
      return { kind: 'blocked', title: words.t(`rule.${refused}.title`, { limit }), text: words.t(`rule.${refused}.text`, { limit }) };
    }
    if (part !== 'thickness') return null;
    const thin = thinRemark(model);
    if (thin) return { ...thin, action: words.t('rule.thin.action', { limit: mm(thin.limit) }), onAction: () => tap('thickness', thin.limit) };
    const suggestion = suggestThickness(profile.type, width, library, edges);
    if (model.design().base.thicknessFollows || thickness === suggestion) return null;
    return {
      kind: 'info', text: words.t('width.suggest.text', { value: mm(suggestion) }),
      action: words.t('width.suggest.action', { value: mm(suggestion) }), onAction: () => tap('suggestion'),
    };
  }

  return {
    slider: slider.element,
    ruler: ruler.element,
    stops: stops?.element ?? null,
    note,
    tap,
    remark,

    /** @param {boolean} phone the ruler shows, not the slider */
    update(phone) {
      const { all } = words;
      const ring = model.ring();
      const value = ring[part];
      const name = words.t(part === 'width' ? 'width.label' : 'width.thickness.label');
      // On Each ring the width has the range that suits the size of that ring (D79).
      const forSize = part === 'width' && model.step() === 'each';
      const good = part === 'thickness' ? recommendedThickness(ring.profile.type, ring.width, library, ring.edges, wearsWellFrom(ring, library))
        : forSize ? recommendedWidthForSize(model.design().rings[model.ringInHand()].size.diameter, library) : recommendedWidth(library);
      const state = {
        name, value, text: formatMm(value, all), unit: 'mm', wrong: refused !== null,
        min: limits.min, max: limits.max, step: limits.step, mark: limits.sliderStep,
        bands: [{ kind: 'recommended', from: good.min, to: good.max, text: words.t(forSize ? 'each.recommended' : 'width.tag.recommended') }],
        tag: part === 'thickness' && value === suggestThickness(ring.profile.type, ring.width, library, ring.edges) ? words.t('width.tag.suggested') : null,
      };
      if (part === 'thickness') state.bands.unshift({ kind: 'warning', from: limits.min, to: thinBelow(ring, library), text: words.t('width.tag.thin') });
      const { every, pixels, long } = SCALES[part];
      if (phone) {
        ruler.update({
          ...state, ticks: marksOf(limits, long, (at) => formatMm(at, all)), pixels, long,
          lessName: words.t('control.less', { name }), moreName: words.t('control.more', { name }),
        });
      } else {
        const write = (number) => (part === 'width' ? formatShort : formatMm)(number, all);
        const hint = forSize ? words.t('each.recommended')
          : words.t(part === 'width' ? 'width.hint' : 'width.thickness.hint', { from: write(good.min), to: write(good.max) });
        slider.update({ ...state, ticks: marksOf(limits, every, (at) => formatShort(at, all)), hint, legend: forSize });
      }
      stops?.update(ring, good.min);
    },
  };
}
