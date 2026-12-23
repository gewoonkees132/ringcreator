// Each ring (design document, section 3.5): the size of each ring, and what differs between
// them. Side by side a row per property, of which one stands open with the same control as
// on its own step; stacked one control at a time, chosen with the chips under it. A change
// here touches one value of one ring. With one ring the step is its size and its name.

import { detailsText, formatDiameter, formatMm, metalName, otherRingLine, ringName } from '../../core/describe.js';
import { ringDesign } from '../../core/design.js';
import { ROW_ORDER, ownProperties } from '../../core/diff.js';
import { sameLookOffer } from '../../core/suggest.js';
import { createNote } from '../controls/note.js';
import { createPicks } from '../controls/picks.js';
import { createSwitch } from '../controls/switch.js';
import { el, icon, setAttribute, setText } from '../dom.js';
import { createNames } from '../names.js';
import { createSizeBlock } from '../size/block.js';
import { createPlaces } from '../values/details.js';
import { createMeasure } from '../values/measure.js';
import { createMetals } from '../values/metal.js';
import { byShape, createLeftOff } from '../values/room.js';
import { createShapeCards, createTuning } from '../values/shape.js';
import { createBack, createNext } from './parts.js';

/** A property as the words name it: the design calls the shape `profile`. */
const WORD = { profile: 'shape' };
const wordOf = (property) => WORD[property] ?? property;

/** "Same for both" with two open circles, or "Different" with one of them filled. In the head of a row the two open circles say it alone. */
function createMark(words) {
  const sign = el('span.mark-sign');
  const text = el('span');
  let shown = null;
  return {
    element: el('span.mark', {}, sign, text),
    text,
    sign,
    update(differs, says = words.t(differs ? 'each.different' : 'each.same')) {
      if (shown !== differs) {
        shown = differs;
        sign.replaceChildren(icon(differs ? 'different' : 'same'));
        sign.parentNode.classList.toggle('differs', differs);
      }
      setText(text, says);
    },
  };
}

export function createEach({ model, ways }) {
  const { library, words } = model;
  const title = el('h1');
  const rings = createSwitch({ options: ['0', '1'], onChoose: (option) => model.setFront(Number(option)) });
  const names = createNames({ model });
  const block = createSizeBlock({ model, ways });
  const back = createBack(model);
  const next = createNext(model);

  const width = createMeasure({ model, part: 'width' });
  const thickness = createMeasure({ model, part: 'thickness' });
  const cards = createShapeCards({ model });
  const tuning = createTuning({ model });
  const metals = createMetals({ model });
  const places = createPlaces({ model, onShape: () => choose('profile') });
  const leftOff = createLeftOff({ model, onShape: () => choose('profile') });
  const sameLook = createNote();
  const tuneRow = el('div.tune-row');

  /** Per property its control, side by side and stacked, and what brings that up to date. */
  const controls = {
    width: {
      laptop: [width.slider, width.note.element], phone: [width.ruler, width.note.element],
      update() { width.update(phone); width.note.update(width.remark()); },
    },
    thickness: {
      laptop: [thickness.slider, thickness.stops, thickness.note.element], phone: [thickness.ruler, thickness.note.element],
      update() { thickness.update(phone); thickness.note.update(thickness.remark()); },
    },
    profile: {
      laptop: [tuning.all, cards.element, ...tuning.boxes, tuning.standard, tuning.open],
      phone: [cards.element, tuning.ruler, tuneRow],
      update() {
        const fine = model.tuning() !== null;
        cards.element.hidden = fine;
        tuning.open.hidden = fine;
        for (const part of [tuning.all, tuning.picks, tuning.ruler, tuning.standard, tuneRow, ...tuning.boxes]) part.hidden = !fine;
        if (!fine) cards.update();
        tuning.update(phone);
      },
    },
    metal: { laptop: [metals.karat, metals.rows], phone: [metals.rows, metals.karat], update: metals.update },
    details: { update: () => places.update() },
  };

  const rows = ROW_ORDER.map((property) => {
    const [label, value] = [el('span.prop-name'), el('b.prop-value')];
    const mark = createMark(words);
    const region = el('div.prop-body', { id: `each-${property}` });
    const head = el('button.prop-head', { 'aria-controls': region.id, on: { click: () => choose(picked === property ? 'size' : property) } },
      label, value, mark.element, icon('down'));
    // The other ring's value, and the way to take it over.
    const otherMark = createMark(words);
    const match = el('button.link', { on: { click: () => matchOther(property) } });
    const other = el('div.other', {}, el('span.other-line', {}, otherMark.element, match));
    return { property, label, value, mark, region, head, other, otherMark, match, element: el('section.prop', {}, head, region) };
  });

  const explain = el('p.explain');
  const chips = createPicks({ options: ['size', ...ROW_ORDER], onChoose: choose });
  // Stacked the row of the chips gives way to the three places, with a way back to it.
  const chipsBack = el('button.round', { on: { click: () => { atPlaces = false; model.refresh(); chips.reveal(picked); chosen().focus(); } } }, icon('back'));
  const placeRow = el('div.place-row');
  const who = el('div.who');
  const properties = el('div.props', {}, ...rows.map((row) => row.element));
  const pane = el('div.pane');
  const body = el('div.panel-body');
  const foot = el('div.panel-foot');
  const element = el('div.step-panel.each', {}, body, foot);
  let phone = false;
  let picked = 'size'; // the property in hand: the open row, or the chip that is chosen
  let atPlaces = false; // stacked: whether the three places stand in the row of the chips
  let tall = 0; // how high the row Details stood open last, side by side
  let lost = false; // whether a note tells that a detail is left off
  let low = false;

  /** Opens the control of one property, or none of the rows with `size`. One is open at a time. */
  function choose(property) {
    const pressed = document.activeElement;
    picked = property;
    atPlaces = property === 'details';
    model.tune(null);
    model.refresh();
    if (!phone) rows.find((row) => row.property === property)?.element.scrollIntoView({ block: 'nearest' });
    else {
      chips.reveal(property);
      if (property === 'profile') cards.reveal();
      if (property === 'details') places.reveal();
    }
    // A chip or a button that is gone now takes the focus with it.
    if (property !== 'size' && pressed.closest('[hidden]')) chosen().focus({ preventScroll: true });
  }

  /** What names the property in hand: its chip, the place in the row of the chips, or the head of the row. */
  const chosen = () => (phone ? (atPlaces ? places.picks : chips.element).querySelector('[aria-checked="true"]') : rows.find((row) => row.property === picked).head);

  /** Gives the chosen ring the other ring's value. The button is gone after that: the focus goes to what names the value now. */
  function matchOther(property) {
    model.commit('linkRing', { ring: model.ringInHand(), property });
    chosen().focus({ preventScroll: true });
  }

  /** While the row Details is open the chosen ring stands turned further, so that its outside shows (section 29). */
  const turn = () => model.openPlace(picked === 'details' && model.ringCount() > 1 ? undefined : null);

  const valueOf = (property, ring) => {
    if (property === 'width' || property === 'thickness') return words.t('format.mm', { value: formatMm(ring[property], words.all) });
    if (property === 'profile') return words.t(`shape.${ring.profile.type}.name`);
    return property === 'metal' ? metalName(ring.metal, library, words.all, true) : detailsText(model.built(), library, words.all);
  };

  /** "On a larger hand a band looks narrower. For the same look as ring A: 4.5 mm. Use 4.5 mm". */
  function updateSameLook() {
    const design = model.design();
    const index = model.ringInHand();
    const other = 1 - index;
    const offer = sameLookOffer(
      { width: model.ring().width, diameter: design.rings[index].size.diameter },
      { width: ringDesign(design, other).width, diameter: design.rings[other].size.diameter },
      library,
    );
    const value = offer && formatMm(offer.width, words.all);
    sameLook.update(offer && {
      kind: 'info',
      text: words.t(`each.samelook.${offer.hand}`, { ring: ringName(design, other, words.all, 'inline'), width: value }),
      action: words.t('each.samelook.action', { width: value }),
      onAction: () => width.tap('width', offer.width),
    });
  }

  function updatePair() {
    const design = model.design();
    const index = model.ringInHand();
    const ring = model.ring();
    const differing = ownProperties(design);
    const inline = (at) => ringName(design, at, words.all, 'inline');

    rings.update({ name: words.t('step.each'), labels: [0, 1].map((at) => ringName(design, at, words.all, 'label')), chosen: String(index) });
    for (const row of rows) {
      const { property, label, value, mark, region, head, other, otherMark, match } = row;
      const open = picked === property;
      const differs = differing.includes(property);
      setText(label, words.t(`each.chip.${wordOf(property)}`));
      setText(value, valueOf(property, ring));
      mark.update(differs);
      mark.text.classList.toggle('unseen', !differs);
      setAttribute(mark.element, 'title', differs ? null : words.t('each.same'));
      setAttribute(head, 'aria-expanded', String(open));
      row.element.classList.toggle('open', open);
      region.hidden = !open;
      if (!open) continue;
      controls[property].update();
      // What the shape and the sizes of the ring leave no room for. Stacked the dock keeps its height until the hand lets go.
      if (['width', 'thickness', 'profile'].includes(property) && !(phone && model.isHeld())) {
        if (other.previousSibling !== leftOff.element) other.before(leftOff.element);
        const isShape = property === 'profile';
        lost = leftOff.update({ about: isShape ? byShape : (entry, { change }) => change, most: phone || low ? 1 : 3, shapes: !isShape || model.tuning() !== null }).length > 0;
      }
      otherMark.update(differs, differs ? otherRingLine(design, 1 - index, property, library, words.all) : undefined);
      setText(match, words.t('each.match', { ring: inline(1 - index) }));
      match.hidden = !differs;
      // Side by side the head of the row says already that it is the same.
      other.hidden = !phone && !differs;
      // What comes with a choice, its switch and the line about the other ring, would stand below the edge of the panel.
      if (property === 'details' && !phone) {
        if (region.offsetHeight > tall) row.element.scrollIntoView({ block: 'nearest' });
        tall = region.offsetHeight;
      }
    }
    if (phone) {
      // One line under the control: what is wrong or unusual, or else about the other ring.
      for (const [property, measure] of [['width', width], ['thickness', thickness]]) {
        if (picked !== property) continue;
        const kind = measure.remark()?.kind;
        const refused = kind === 'blocked';
        if (refused) leftOff.update({ most: 0 });
        else if (lost || kind === 'info') measure.note.update(null);
        if (lost || (kind && kind !== 'info')) rows.find((row) => row.property === property).other.hidden = true;
      }
      const chip = (property) => ({
        name: words.t(`each.chip.${wordOf(property)}`), value: valueOf(property, ring), dot: differing.includes(property) ? words.t('each.different') : null,
      });
      const size = words.t('format.mm', { value: formatDiameter(design.rings[index].size.diameter, words.all) });
      chips.update({
        name: words.t('step.each'), chosen: picked,
        items: { size: { name: words.t('each.chip.size'), value: size }, ...Object.fromEntries(ROW_ORDER.map((property) => [property, chip(property)])) },
      });
    } else if (picked === 'width') updateSameLook();
    setText(explain, words.t('each.only', { ring: inline(index) }));
  }

  return {
    id: 'each',
    element,
    heading: null,

    arrange(layout, stageHeading, compact) {
      phone = layout === 'phone';
      low = compact;
      title.classList.toggle('unseen', phone);
      const at = phone ? 'phone' : 'laptop';
      controls.details[at] = places.arrange(layout);
      for (const { property, region, other } of rows) {
        region.className = `prop-body ${wordOf(property)}`;
        region.replaceChildren(...controls[property][at], other);
      }
      if (phone) {
        // The fine-tuning has the line of the chips; its buttons stand beside the other ring's value.
        tuneRow.replaceChildren(tuning.all, tuning.picks);
        rows.find((row) => row.property === 'profile').other.append(tuning.open, tuning.standard);
        pane.replaceChildren(block.element, names.button, names.fields, ...rows.map((row) => row.region));
        who.replaceChildren(rings.element, next.element);
        placeRow.replaceChildren(chipsBack, places.picks);
        body.replaceChildren(title, who, pane, chips.element, placeRow);
        foot.replaceChildren();
      } else {
        rows.find((row) => row.property === 'width').region.append(sameLook.element);
        for (const row of rows) row.element.append(row.region);
        who.replaceChildren(rings.element, names.button);
        body.replaceChildren(title, who, names.fields, block.element, properties, explain);
        foot.replaceChildren(back.element, next.element);
      }
    },

    update() {
      turn();
      const pair = model.ringCount() > 1;
      element.classList.toggle('one', !pair);
      setText(title, model.stepName('each'));
      const sized = !phone || !pair || picked === 'size';
      block.element.hidden = !sized;
      block.update();
      names.update();
      if (!sized) for (const part of [names.button, names.fields]) part.hidden = true;
      rings.element.hidden = !pair;
      properties.hidden = !pair;
      explain.hidden = !pair;
      placeRow.hidden = !pair || !atPlaces;
      chips.element.hidden = !pair || (phone && (model.tuning() !== null || atPlaces));
      setAttribute(chipsBack, 'aria-label', words.t('frame.back.to', { step: model.stepName('each') }));
      if (pair) updatePair();
      else for (const row of rows) row.region.hidden = true;
      back.update();
      next.update();
    },

    /** Brings the size block in sight, whatever stood open. */
    openSize() {
      choose('size');
      block.element.scrollIntoView({ block: 'nearest' });
    },

    shown() {
      if (picked === 'profile' && model.tuning() === null) {
        cards.draw();
        if (phone) cards.reveal();
      } else if (picked === 'metal') metals.draw();
      else if (model.place() !== null) {
        places.draw();
        places.reveal();
      }
    },
  };
}
