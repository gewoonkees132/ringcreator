// The printed sizing sheet (design document, section 6): one A4 page with its own check, a
// circle for every size, and a strip for the finger. Everything is drawn in millimetres: the
// page is 210 by 297 units, and print.css prints a unit as a millimetre. It is on the page all
// the time but shows on paper only.

import { formatMm } from '../core/describe.js';
import { printedSizes, sizeIn, stripMarks } from '../core/sizes.js';
import { el, setAttribute, setText, svg } from './dom.js';

const PAGE = { width: 210, height: 297 };
const LEFT = 20;
const CHECK = { card: 38, line: 100 }; // how far down the page the two checks stand
const CIRCLES = { across: 7, first: 30, pitch: 25, rows: [122, 157, 192], under: [15, 15.5, 15] };
// The end with the slot is wider than the strip, so that the strip goes through its own slot.
const STRIP = { middle: 226, slot: 26, slotHeight: 11.4, head: [LEFT, 33], headHeight: 17, height: 10, end: 168, tip: 176 };

/** The strip, cut along the dashes: a wide end with the slot, the strip itself, a point. */
function stripOutline() {
  const { middle, head: [from, to], headHeight, height, end, tip } = STRIP;
  const [top, bottom] = [middle - height / 2, middle + height / 2];
  const [headTop, headBottom] = [middle - headHeight / 2, middle + headHeight / 2];
  return `M${from} ${headTop}H${to}L${to + 3} ${top}H${end}L${tip} ${middle}L${end} ${bottom}H${to + 3}L${to} ${headBottom}H${from}Z`;
}

/** @param {{model: object}} options ui/model.js */
export function createSizeSheet({ model }) {
  const { library, words } = model;
  const { card, print } = library.sizes;
  const write = []; // what puts the words in, in the language on show

  /** A text of the language file, on the sheet. */
  const say = (node, text) => {
    write.push(() => setText(node, text()));
    return node;
  };
  const worded = (tag, key) => say(el(tag), () => words.t(key));
  const label = (x, y, name, text) => say(svg('text', { x, y, class: name }), text);

  const sizes = printedSizes(library);
  const circles = sizes.flatMap((size, index) => {
    const row = Math.floor(index / CIRCLES.across);
    const x = CIRCLES.first + CIRCLES.pitch * (index % CIRCLES.across);
    const y = CIRCLES.rows[row];
    return [
      svg('circle', { cx: x, cy: y, r: size / 2, class: 'size-circle', 'data-size': size }),
      label(x, y + 1.2, 'circle-size', () => formatMm(size, words.all)),
      label(x, y + CIRCLES.under[row], 'circle-eu', () => `${words.t('system.eu.short')} ${sizeIn(size, 'eu', library).text}`),
    ];
  });

  const top = STRIP.middle - STRIP.height / 2;
  const scale = stripMarks(library).flatMap(({ diameter, at }) => {
    const x = STRIP.slot + at;
    const whole = Number.isInteger(diameter);
    const line = svg('line', { x1: x, x2: x, y1: top, y2: top + (whole ? 3.4 : 2), class: 'mark-line', 'data-size': diameter });
    // The even sizes stand on one line and the odd ones under them, or they would touch.
    return whole ? [line, svg('text', { x, y: top + (diameter % 2 === 0 ? 6 : 8.9), class: 'mark-size' }, String(diameter))] : [line];
  });

  const drawing = svg('svg', { class: 'sheet-drawing', viewBox: `0 0 ${PAGE.width} ${PAGE.height}` },
    svg('rect', { x: LEFT, y: CHECK.card, width: card.width, height: card.height, rx: card.radius, class: 'card-box' }),
    svg('path', { d: `M${LEFT} ${CHECK.line - 2.4}v4.8M${LEFT} ${CHECK.line}h${print.line}m0 -2.4v4.8`, class: 'check-line' }),
    ...circles,
    svg('path', { d: stripOutline(), class: 'cut-line' }),
    svg('line', { x1: STRIP.slot, x2: STRIP.slot, y1: STRIP.middle - STRIP.slotHeight / 2, y2: STRIP.middle + STRIP.slotHeight / 2, class: 'slot' }),
    label(STRIP.slot + 1.8, STRIP.middle + 0.9, 'strip-word', () => words.t('sizesheet.slot')),
    label(STRIP.slot + scaleStart() - 3.5, top + 6, 'strip-word before', () => words.t('sizesheet.size')),
    ...scale);

  function scaleStart() {
    return stripMarks(library)[0].at;
  }

  const element = el('section.paper.sizesheet', {},
    drawing,
    worded('h1.sheet-title', 'sizesheet.title'), el('span.sheet-brand', {}, 'Ringcreator'), worded('p.sheet-intro', 'sizesheet.intro'),
    el('div.sheet-card', {}, worded('b', 'sizesheet.card'), worded('span', 'sizesheet.card.text')),
    el('div.sheet-steps', {}, ...[1, 2, 3].map((step) => el('div', {}, worded('b', `sizesheet.step${step}.title`), worded('p', `sizesheet.step${step}.text`)))),
    worded('p.sheet-line', 'sizesheet.line'),
    worded('p.sheet-two', 'size.larger'),
    worded('p.sheet-strip', 'sizesheet.strip'),
    worded('p.sheet-promise', 'size.promise'));

  function update() {
    for (const put of write) put();
    setAttribute(element, 'lang', words.language);
  }
  model.on((kind) => { if (kind === 'language') update(); });
  update();
  return { element };
}
