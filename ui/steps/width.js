// Width (design document, section 3.3): how wide and how thick the band is. Side by side two
// sliders, one under the other; stacked one size at a time, on the ruler under the thumb.

import { feelSentence, formatMm, formatShort } from '../../core/describe.js';
import { recommendedThickness, recommendedWidth, suggestThickness, thicknessStops } from '../../core/suggest.js';
import { createNote } from '../controls/note.js';
import { createPicks } from '../controls/picks.js';
import { createRuler } from '../controls/ruler.js';
import { createSlider } from '../controls/slider.js';
import { el, setText } from '../dom.js';
import { createBack, createNext } from './parts.js';

const PARTS = ['width', 'thickness'];
const SETTERS = { width: 'setWidth', thickness: 'setThickness' };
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

/** One of the two sizes: its slider, its ruler and the note under it. */
function createSize({ model, part }) {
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
    onInput: (value) => refuse(model.change(SETTERS[part], { [part]: value })),
    onCommit(value) {
      refused = null;
      if (value !== null) model.commit(SETTERS[part], { [part]: value });
      else {
        model.revert();
        model.refresh();
      }
    },
  };
  const slider = createSlider(listeners);
  const ruler = createRuler(listeners);
  const note = createNote();

  /** Sets the size with one tap, and shows it on the cut for a moment. */
  function set(operation, args) {
    model.commit(operation, args);
    model.flashCut(part);
  }
  const useSuggestion = () => set('followThickness');

  /** What there is to say about the value, or null. */
  function remark({ profile, width, thickness, thicknessFollows }) {
    const mm = (value) => formatMm(value, words.all);
    if (refused) {
      const limit = mm(limits[refused.endsWith('-min') ? 'min' : 'max']);
      return { kind: 'blocked', title: words.t(`rule.${refused}.title`, { limit }), text: words.t(`rule.${refused}.text`, { limit }) };
    }
    if (part !== 'thickness') return null;
    if (thickness < limits.warnBelow) {
      const limit = mm(limits.warnBelow);
      return {
        kind: 'warning', title: words.t('rule.thin.title'), text: words.t('rule.thin.text', { limit }),
        action: words.t('rule.thin.action', { limit }), onAction: () => set('setThickness', { thickness: limits.warnBelow }),
      };
    }
    const suggestion = suggestThickness(profile.type, width, library);
    if (thicknessFollows || thickness === suggestion) return null;
    return {
      kind: 'info', text: words.t('width.suggest.text', { value: mm(suggestion) }),
      action: words.t('width.suggest.action', { value: mm(suggestion) }), onAction: useSuggestion,
    };
  }

  return {
    slider: slider.element,
    ruler: ruler.element,
    note,
    set,
    useSuggestion,
    remark,
    update(base, phone) {
      const { all } = words;
      const value = base[part];
      const name = words.t(part === 'width' ? 'width.label' : 'width.thickness.label');
      const good = part === 'width' ? recommendedWidth(library) : recommendedThickness(base.profile.type, base.width, library);
      const write = (number) => (part === 'width' ? formatShort : formatMm)(number, all);
      const state = {
        name, value, text: formatMm(value, all), unit: 'mm', wrong: refused !== null,
        min: limits.min, max: limits.max, step: limits.step, mark: limits.sliderStep,
        bands: [{ kind: 'recommended', from: good.min, to: good.max, text: words.t('width.tag.recommended') }],
        tag: part === 'thickness' && value === suggestThickness(base.profile.type, base.width, library) ? words.t('width.tag.suggested') : null,
      };
      if (part === 'thickness') state.bands.unshift({ kind: 'warning', from: limits.min, to: limits.warnBelow, text: words.t('width.tag.thin') });
      const { every, pixels, long } = SCALES[part];
      if (phone) {
        ruler.update({
          ...state, ticks: marksOf(limits, long, (at) => formatMm(at, all)), pixels, long,
          lessName: words.t('control.less', { name }), moreName: words.t('control.more', { name }),
        });
      } else {
        const hint = part === 'width' ? words.t('width.hint', { from: formatShort(good.min, all), to: formatShort(good.max, all) })
          : words.t('width.thickness.hint', { from: write(good.min), to: write(good.max) });
        slider.update({ ...state, ticks: marksOf(limits, every, (at) => formatShort(at, all)), hint });
      }
    },
  };
}

export function createWidth({ model }) {
  const { library, words } = model;
  const title = el('h1');
  const lede = el('p.lede');
  const sizes = Object.fromEntries(PARTS.map((part) => [part, createSize({ model, part })]));
  const { width, thickness } = sizes;
  const stops = ['slim', 'comfortable', 'substantial'].map((id) => {
    const name = el('span');
    const value = el('b');
    const button = el('button.chip.stop', {
      on: { click: () => (id === 'comfortable' ? thickness.useSuggestion() : thickness.set('setThickness', { thickness: Number(button.dataset.value) })) },
    }, name, value);
    return { id, button, name, value };
  });
  const boxes = {
    width: el('div.box', {}, width.slider),
    thickness: el('div.box', {}, thickness.slider, el('div.stops', {}, ...stops.map((stop) => stop.button))),
  };
  const feel = el('p.feel');
  const [before, link, after] = [el('span'), el('button.link', { on: { click: () => model.goTo('each') } }), el('span')];
  const plain = el('span');
  const pointer = el('p.pointer', {}, before, link, plain, after);
  const picks = createPicks({ options: PARTS, onChoose(part) { picked = part; model.refresh(); } });
  const back = createBack(model);
  const next = createNext(model);
  const body = el('div.panel-body');
  const foot = el('div.panel-foot');
  const element = el('div.step-panel.width', {}, body, foot);
  let phone = false;
  let picked = 'width'; // the size on the ruler

  return {
    id: 'width',
    element,
    heading: null,

    arrange(layout) {
      phone = layout === 'phone';
      title.classList.toggle('unseen', phone);
      if (phone) {
        // One line above the ruler: what is wrong or unusual, or else the two sizes in words.
        body.replaceChildren(title, el('div.message', {}, width.note.element, thickness.note.element, feel), width.ruler, thickness.ruler);
        foot.replaceChildren(picks.element, next.element);
      } else {
        boxes.width.append(width.note.element);
        boxes.thickness.append(thickness.note.element);
        body.replaceChildren(title, lede, boxes.width, boxes.thickness, feel, pointer);
        foot.replaceChildren(back.element, next.element);
      }
    },

    update() {
      const { base, rings } = model.design();
      setText(title, model.stepName('width'));
      setText(lede, words.t('width.question'));
      for (const part of PARTS) {
        const size = sizes[part];
        size.update(base, phone);
        boxes[part].classList.toggle('on', !phone && model.sizeInUse() === part);
      }
      const remarks = Object.fromEntries(PARTS.map((part) => [part, sizes[part].remark(base)]));
      if (phone) {
        width.ruler.hidden = picked !== 'width';
        thickness.ruler.hidden = picked !== 'thickness';
        // The other size may have something to say as well; the one in hand goes first.
        const speaks = remarks[picked] ? picked : PARTS.find((part) => remarks[part]);
        for (const part of PARTS) if (part !== speaks) remarks[part] = null;
        const item = (part, key) => ({ name: words.t(key), value: words.t('format.mm', { value: formatMm(base[part], words.all) }) });
        picks.update({
          name: words.t('width.question'), chosen: picked,
          items: { width: item('width', 'width.label'), thickness: item('thickness', 'width.thickness.label') },
        });
      }
      for (const part of PARTS) sizes[part].note.update(remarks[part]);

      const values = Object.fromEntries(thicknessStops(base.profile.type, base.width, library).map(({ id, value }) => [id, value]));
      for (const { id, button, name, value } of stops) {
        button.hidden = values[id] === undefined;
        if (button.hidden) continue;
        button.dataset.value = values[id];
        setText(name, words.t(`tag.${id}`));
        setText(value, formatMm(values[id], words.all));
      }

      const sentence = feelSentence(base.width, base.thickness, base.profile.type, library, words.all);
      setText(feel, sentence ?? '');
      feel.hidden = sentence === null || (phone && PARTS.some((part) => remarks[part]));

      pointer.hidden = rings.length < 2;
      const each = model.stepName('each');
      const [start, end] = words.t('width.pointer').split(each);
      setText(before, start);
      setText(after, end ?? '');
      // A step that has not been reached yet is a name, not a way to it.
      const open = model.isReached('each');
      setText(link, each);
      setText(plain, each);
      link.hidden = !open;
      plain.hidden = open;
      back.update();
      next.update();
    },

    shown() {},
  };
}
