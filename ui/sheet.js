// The sheet for the jeweller (design document, sections 3.6 and 30): one upright A4 page with a column
// per ring, and behind it a second one where the couple likes something that page 1 does not show
// (ui/optionsheet.js). It is on the page all the time, but shows on paper only. Every drawing is in
// millimetres: a unit of its viewBox is a millimetre, and print.css prints it as one.
//
// While Done is on show the sheet is kept ready, pictures and all, because the browser's own
// print command does not wait. A picture or a code that no longer fits the design is taken
// off at once: the sheet may miss something for a moment, but it never shows something old.

import { writeDesign } from '../core/design.js';
import { formatDate, formatDiameter, formatMm, formatParts, formatRounding, ringName } from '../core/describe.js';
import { fileNames } from '../core/files.js';
import { buildOutline, ringOf } from '../core/profile.js';
import { hasOptions } from '../core/options.js';
import { encodeQr } from '../core/qr.js';
import { scaleText, sheetNotes, sheetRows, sheetScales, sheetTitle } from '../core/sheet.js';
import { el, icon, setAttribute, setText, svg } from './dom.js';
import { sizesOnCut, spread } from './draw.js';
import { createOptionSheet, levelNames } from './optionsheet.js';
import { COLUMN, FONT, arrow, drawing, hatched, lettersFor, line, pathOf, whole, widthOf, withNodes, write } from './paper.js';

const DOTS = 24; // pixels in a millimetre of ring: at 2 : 1 about 300 to the inch
const HEAD = { width: 380, height: 200, ratio: 2 }; // the picture of the pair
const OPTIONS = { width: 430, height: 230, ratio: 2.8 }; // the two on page 2: 14 pixels in a millimetre of paper
const PATIENCE = 8000; // milliseconds the button waits for pictures; after that it prints without
const TITLE = { size: 6, room: 230, column: 141.6, lines: 2 }; // the letters of the title, the length of two lines of it, and how wide a line may be

/**
 * Keeps something ready that takes time to make, while what it has to fit can change at any moment. It is made in
 * rounds, one at a time, for as long as it does not fit.
 * @param {{wanted: () => string, isMade: () => boolean, make: () => Promise<void>}} of `wanted` is what it has to fit
 *   now, `isMade` whether it does, and `make` is one round
 * @returns {{isReady: () => boolean, ready: () => Promise<void>}} `ready` resolves once it fits and no round is under
 *   way. It rejects when a round fails, but not when that was for something that is no longer wanted
 */
export function keepReady({ wanted, isMade, make }) {
  let round = null;
  const isReady = () => round === null && isMade();
  async function begin() {
    const goal = wanted();
    try {
      await make();
    } catch (error) {
      if (wanted() === goal) throw error;
    }
  }
  return {
    isReady,
    // It looks again after every round: one that was under way may have been for something older.
    async ready() {
      while (!isReady()) await (round ??= begin().finally(() => { round = null; }));
    },
  };
}

/** @param {{model: object, share: object}} options ui/model.js and ui/share.js */
export function createSheet({ model, share }) {
  const { library, words } = model;
  const { line: LINE, code: CODE } = library.rules.sheet;

  // ── The page ──────────────────────────────────────────────────────────────

  const [title, about] = [el('h1'), el('p.sheet-about')];
  const head = el('div.sheet-pair');
  const columns = [0, 1].map((index) => {
    const parts = {
      letter: el('span.sheet-letter'), name: el('b.sheet-name'), shape: el('span.sheet-shape'),
      views: el('div.sheet-views'), viewsText: el('p.sheet-caption'),
      section: el('div.sheet-section'), sectionText: el('span'), rounding: el('span'),
      rows: el('tbody'),
    };
    return {
      index,
      ...parts,
      element: el('article.sheet-ring', {},
        el('div.sheet-ring-head', {}, parts.letter, parts.name, parts.shape),
        parts.views, parts.viewsText, parts.section, el('p.sheet-caption', {}, parts.sectionText, parts.rounding),
        el('table', {}, parts.rows)),
    };
  });
  const rings = el('div.sheet-rings', {}, ...columns.map((column) => column.element));
  const dot = el('p.sheet-dot');
  const [notesHead, notes] = [el('h2'), el('ol')];
  const [sizeHead, circles, sizeText] = [el('h2'), el('div'), el('p')];
  const [codeHead, code, codeText] = [el('h2'), el('div.sheet-code'), el('p')];
  const pageNumber = el('p.sheet-page');
  const options = createOptionSheet({ model });
  const element = el('section.paper.jeweller', {},
    el('header', {}, el('div', {}, el('p.sheet-logo', {}, icon('logo'), 'Ringcreator'), title, about), head),
    rings, dot,
    el('footer', {}, el('div.sheet-notes', {}, notesHead, notes), el('div.sheet-true', {}, sizeHead, circles, sizeText), el('div.sheet-open', {}, codeHead, code, codeText, pageNumber)));

  // ── The drawings ──────────────────────────────────────────────────────────

  /** The ring from the front and from the side, with its two diameters. The pictures lie under it. */
  function drawViews({ index, views }, design, scale, tall) {
    const { width, thickness, diameter } = ringOf(design, index);
    const outer = diameter + 2 * thickness;
    const text = (value) => `ø ${formatDiameter(value, words.all)}`;
    const labels = Math.max(widthOf(text(outer), 600, FONT.value), widthOf(words.t('sheet.outside'), 400, FONT.word));
    const all = (outer + width) * scale + 6 + 5.5 + labels;
    const left = Math.max(0, (COLUMN - all) / 2);
    const middle = tall / 2;
    const front = left + (outer * scale) / 2;
    const side = left + outer * scale + 6 + (width * scale) / 2;
    const reach = (diameter * scale) / 2;
    const [top, bottom] = [middle - (outer * scale) / 2, middle + (outer * scale) / 2];
    const x = side + (width * scale) / 2 + 4;
    const sizes = drawing(COLUMN, tall,
      line(front - reach, middle, front + reach, middle), arrow(front - reach, middle, -1, 0), arrow(front + reach, middle, 1, 0),
      write(text(diameter), front, middle - 1.6, 'value', 'middle'), write(words.t('sheet.inside'), front, middle + 3.6, 'quiet', 'middle'),
      line(side, top, x + 1, top, 'help'), line(side, bottom, x + 1, bottom, 'help'),
      line(x, top, x, bottom), arrow(x, top, 0, -1), arrow(x, bottom, 0, 1),
      write(text(outer), x + 1.5, middle - 0.4, 'value'), write(words.t('sheet.outside'), x + 1.5, middle + 3.2, 'quiet'));
    const pictures = made.pictures?.rings[index];
    const laid = pictures ? [[pictures.front, front], [pictures.side, side]].map(([picture, at]) => {
      const { canvas, width: wide, height } = picture;
      Object.assign(canvas.style, {
        width: `${wide * scale}mm`, height: `${height * scale}mm`, left: `${at - (wide * scale) / 2}mm`, top: `${middle - (height * scale) / 2}mm`,
      });
      return canvas;
    }) : [];
    views.style.height = `${tall}mm`;
    views.replaceChildren(...laid, sizes);
  }

  /** What the drawing of the cross-section needs to know before the two are given one height. */
  function planSection(design, index, scale) {
    const ring = ringOf(design, index);
    const sizes = sizesOnCut(ring, library);
    const [half, high] = [(sizes.width * scale) / 2, sizes.thickness * scale];
    const middle = COLUMN / 2 + 7; // the names of the sizes at the left need the most room
    const room = middle - half - 6;
    const figures = formatParts(sizes, words.all);
    const labels = sizes.rows.map((row) => {
      // The name and its value, over two lines where one is too long. The value stays with the last word.
      const name = words.t(`drawing.${row.key}`).split(' ');
      const parts = [...name.slice(0, -1).map((word) => [word]), [name.at(-1), figures[row.part]]];
      const lines = [[]];
      for (const part of parts) {
        const long = widthOf([...lines.at(-1), ...part].join(' '), 600, FONT.word) > room;
        if (long && lines.at(-1).length) lines.push([]);
        lines.at(-1).push(...part);
      }
      return { row, lines };
    });
    const pitch = Math.max(...labels.map((label) => label.lines.length)) > 1 ? 6.2 : 3.7;
    const stack = labels.length * pitch;
    const top = Math.max(9, 2 + (stack - high) / 2);
    return { ring, sizes, half, high, middle, labels, pitch, top, tall: Math.max(top + high + 5.6, top + high / 2 + stack / 2) };
  }

  /** The cross-section, hatched, with every size of the shape. */
  function drawSection({ index, section }, plan, scale, tall) {
    const { ring, sizes, half, high, middle, labels, pitch, top } = plan;
    const [left, right, bottom] = [middle - half, middle + half, top + high];
    const y = (up) => bottom - up * scale;
    const face = pathOf(buildOutline(ring, 'rest', library), (x, up) => [middle + x * scale, y(up)]);
    const parts = hatched(`sheet-face-${index}`, face, left, right, bottom, high);

    // The width, above.
    const edge = y((sizes.rows.find((row) => row.key === 'side').from + sizes.rows.find((row) => row.key === 'side').to) / 2);
    const above = top - 4;
    parts.push(line(left, edge, left, above - 1, 'help'), line(right, edge, right, above - 1, 'help'),
      line(left, above, right, above), arrow(left, above, -1, 0), arrow(right, above, 1, 0),
      write(formatMm(sizes.width, words.all), middle, above - 1.4, 'value', 'middle'));

    // The thickness, at the right.
    const x = right + 4.5;
    parts.push(line(middle, top, x + 1, top, 'help'), line(middle, bottom, x + 1, bottom, 'help'),
      line(x, top, x, bottom), arrow(x, top, 0, -1), arrow(x, bottom, 0, 1),
      write(formatMm(sizes.thickness, words.all), x + 1.3, (top + bottom) / 2 + 1, 'value'));

    // What it is made of, at the left.
    const at = left - 3.5;
    parts.push(line(middle, top, at - 1, top, 'help'), line(at, top, at, bottom), line(at - 0.8, top + 0.8, at + 0.8, top - 0.8));
    const spots = spread(sizes.rows.map((row) => (y(row.from) + y(row.to)) / 2), pitch);
    labels.forEach(({ row, lines }, k) => {
      const own = (y(row.from) + y(row.to)) / 2;
      if (row.from > 0) parts.push(line(left - 0.8, y(row.from), at - 1, y(row.from), 'help'));
      parts.push(line(at - 0.8, y(row.from) + 0.8, at + 0.8, y(row.from) - 0.8));
      if (Math.abs(spots[k] - own) > 0.6) parts.push(line(at, own, at - 1.8, spots[k], 'help'));
      lines.forEach((text, i) => {
        const last = i === lines.length - 1;
        const node = write('', at - 2.2, spots[k] + 0.9 + (i - (lines.length - 1) / 2) * 3, 'word', 'end');
        const name = (last ? text.slice(0, -1) : text).join(' ');
        node.append(name + (last && name ? ' ' : ''), ...(last ? [svg('tspan', { class: 'strong' }, text.at(-1))] : []));
        parts.push(node);
      });
    });

    // The R: an outline is the same both ways round, so it is shown at the right, clear of the names.
    const round = { x: middle - sizes.rounding.x * scale, y: y(sizes.rounding.y) };
    const inner = sizes.rounding.y < sizes.thickness / 2;
    const end = { x: right + 1, y: inner ? bottom + 2 : top - 1.6 };
    const value = write(`${words.t('drawing.r')} `, right + 1.5, inner ? bottom + 3.8 : top - 1.2, 'word');
    value.append(svg('tspan', { class: 'strong' }, formatRounding(sizes.rounding.value, words.all)));
    parts.push(line(round.x, round.y, end.x, end.y), value);

    // "inside, against the finger", clear of the R of a narrow band.
    const finger = words.t('sheet.drawing.finger');
    const narrow = inner && widthOf(finger, 400, FONT.word) / 2 > half - 1;
    parts.push(write(finger, narrow ? right - 0.5 : middle, bottom + 4, 'quiet', narrow ? 'end' : 'middle'));

    section.replaceChildren(drawing(COLUMN, tall, ...parts));
  }

  /** The inside of each ring at true size, and the line that checks the print. */
  function drawCircles(design) {
    const sizes = design.rings.map((ring) => ring.size.diameter);
    const tall = Math.max(...sizes);
    const gap = 3;
    const width = Math.max(LINE + 0.4, sizes.reduce((sum, size) => sum + size, gap * (sizes.length - 1)) + 0.4);
    let x = (width - (sizes.reduce((sum, size) => sum + size, 0) + gap * (sizes.length - 1))) / 2;
    const parts = sizes.flatMap((size, index) => {
      const middle = x + size / 2;
      x += size + gap;
      return [
        svg('circle', { class: 'true-size', cx: middle, cy: 0.2 + tall / 2, r: size / 2 }),
        ...(sizes.length > 1 ? [write(words.t(`ring.${'ab'[index]}.short`), middle, tall / 2 + 1.1, 'quiet', 'middle')] : []),
      ];
    });
    const [from, under] = [(width - LINE) / 2, tall + 4];
    parts.push(svg('path', { class: 'size true-line', d: `M${from} ${under - 1.2}v2.4M${from} ${under}h${LINE}m0 -1.2v2.4` }));
    circles.replaceChildren(drawing(width, tall + 5.4, ...parts));
  }

  /** The code: 26 mm of modules with four modules clear round it. */
  function drawCode(link) {
    const { size, modules } = encodeQr(link);
    let d = '';
    for (let row = 0; row < size; row += 1) {
      for (let from = 0; from < size; from += 1) {
        if (!modules[row * size + from]) continue;
        let to = from;
        while (to < size && modules[row * size + to]) to += 1;
        // A hair higher than a module, so that no white line shows between two rows.
        d += `M${from} ${row}h${to - from}v1.03h${from - to}z`;
        from = to;
      }
    }
    const wide = `${(CODE.size * (size + 2 * CODE.margin)) / size}mm`;
    const image = svg('svg', { viewBox: `${-CODE.margin} ${-CODE.margin} ${size + 2 * CODE.margin} ${size + 2 * CODE.margin}` }, svg('path', { d }));
    Object.assign(image.style, { width: wide, height: wide });
    return image;
  }

  // ── The words ─────────────────────────────────────────────────────────────

  function drawRow(row) {
    const value = el('td', {}, el('b', {}, whole(row.value)));
    if (row.id === 'metal' || row.id === 'details' || row.id === 'finish') value.firstChild.className = 'plain';
    if (row.about) value.append(`${row.id === 'shape' ? words.t('format.separator') : ' '}`, el('span', {}, row.about));
    row.lines.forEach((text, index) => value.append(el(index === 0 ? 'div.sheet-systems' : 'div', {}, index === 0 ? text.replace(/(?<=[A-Z]{2}) /g, '\u00a0') : text)));
    return el('tr', {}, el('th', { scope: 'row' }, row.label, ...(row.differs ? [el('i.dot')] : [])), value);
  }

  function update() {
    const design = model.design();
    const price = model.price();
    const pair = design.rings.length > 1;
    const now = new Date();
    if (made.pictures && made.of !== lookOf(design)) made.pictures = null;
    if (made.code && made.link !== writeDesign(design)) made.code = null;

    setAttribute(element, 'lang', words.language);
    setText(title, sheetTitle(design, words.all));
    // Two lines at the most: the widest names get smaller letters. Its letters stand 0.02 closer together (print.css).
    const wide = (text) => widthOf(text, 600, 1) - 0.02 * text.length;
    const size = Math.min(TITLE.size, TITLE.size * TITLE.room / widthOf(title.textContent, 600, TITLE.size));
    title.style.fontSize = `${lettersFor(title.textContent, { ...TITLE, size }, wide).toFixed(2)}mm`;
    const facts = [formatDate({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }, words.all), words.t('sheet.units')];
    setText(about, [words.t('sheet.subtitle'), ...facts].join(words.t('format.separator')));
    head.replaceChildren(...(made.pictures ? [made.pictures.pair] : []));

    const scales = sheetScales(design, library);
    rings.classList.toggle('one', !pair);
    const tallest = Math.max(...design.rings.map((_, index) => {
      const { diameter, thickness } = ringOf(design, index);
      return (diameter + 2 * thickness) * scales.views;
    })) + 0.6;
    const plans = design.rings.map((_, index) => planSection(design, index, scales.section));
    const tall = Math.max(...plans.map((plan) => plan.tall));
    // Both sections stand on one line.
    const top = Math.max(...plans.map((plan) => plan.top));
    const heads = levelNames(design.rings.map(({ name }) => name ?? ''));
    const rowsOf = design.rings.map((_, index) => sheetRows(design, index, price, library, words.all));
    for (const column of columns) {
      const { index } = column;
      column.element.hidden = index >= design.rings.length;
      if (column.element.hidden) continue;
      const { type } = ringOf(design, index).profile;
      setText(column.letter, words.t(`ring.${'ab'[index]}`));
      setText(column.name, heads[index]);
      column.shape.replaceChildren(`${words.t(`shape.${type}.name`)}${words.t('format.separator')}`, el('i', {}, words.t(`shape.${type}.term`)));
      drawViews(column, design, scales.views, tallest);
      setText(column.viewsText, `${words.t('sheet.views')}${words.t('format.separator')}${scaleText(scales.views, words.all)}`);
      drawSection(column, { ...plans[index], top }, scales.section, tall + top - Math.min(...plans.map((plan) => plan.top)));
      setText(column.sectionText, `${words.t('sheet.section')}${words.t('format.separator')}${scaleText(scales.section, words.all)}`);
      setText(column.rounding, words.t('sheet.drawing.r'));
      column.rows.replaceChildren(...rowsOf[index].map(drawRow));
    }

    const differs = rowsOf.at(-1).some((row) => row.differs);
    // The sentence starts with the sign it explains, which is drawn as in the table.
    dot.replaceChildren(...(!pair ? [] : differs ? withNodes(words.t('sheet.dot'), ['●'], () => el('i.dot')) : [words.t('sheet.dot.none')]));

    setText(notesHead, words.t('sheet.foot.title'));
    const names = fileNames(design, 'plain');
    notes.replaceChildren(...sheetNotes(design, price, model.prices.current(), library, words.all)
      .map((text) => el('li', {}, ...withNodes(whole(text), names, (name) => el('b', {}, name)))));
    setText(sizeHead, words.t('sheet.true-size'));
    drawCircles(design);
    setText(sizeText, `${words.t(pair ? 'sheet.true-size.circles' : 'sheet.true-size.circle.one')} ${words.t('sheet.true-size.line')}`);
    setText(codeHead, words.t('sheet.open'));
    code.replaceChildren(...(made.code ? [made.code] : []));
    setText(codeText, words.t('sheet.open.text'));
    pageNumber.hidden = !hasOptions(design, library);
    setText(pageNumber, words.t('sheet.page', { page: 1, pages: 2 }));
    options.update(design, [title.textContent, ...facts], made.pictures?.options ?? null);
    // Browsers do not wait for a font on paper, so the letters are fetched now.
    const text = element.textContent + options.element.textContent;
    for (const font of ['italic 400 12px Inter', '400 12px Inter']) document.fonts.load(font, text).catch(() => {});
  }

  // ── Keeping it ready ──────────────────────────────────────────────────────

  const made = { pictures: null, of: null, code: null, link: null };

  /** What the pictures show: the design without its names, and without how its sizes were found. After a lost 3D they are drawn again. */
  function lookOf(design) {
    return JSON.stringify([design.base, design.rings.map(({ size, own }) => [size.diameter, own]), model.stage.returns()]);
  }
  const wanted = () => writeDesign(model.design());

  /** One round: makes what is missing for the design as it is now. */
  async function make() {
    const design = model.design();
    const [look, text] = [lookOf(design), wanted()];
    // The code first: a browser without 3D has no pictures, and its sheet still gets the code.
    if (made.link !== text || !made.code) {
      const link = await share.link();
      // The design may have moved on while the link was made.
      if (wanted() === text) Object.assign(made, { code: drawCode(link), link: text });
      update();
    }
    if (made.of !== look || !made.pictures) {
      const pictures = await model.stage.printPictures(design, { pixelsPerMm: DOTS, pair: HEAD, options: OPTIONS });
      Object.assign(made, { pictures, of: look });
    }
    update();
    // It may also move on while the letters are fetched: the next look comes after them.
    await document.fonts.ready;
  }

  const { isReady, ready } = keepReady({
    wanted,
    isMade: () => made.pictures !== null && made.of === lookOf(model.design()) && made.code !== null && made.link === wanted(),
    make,
  });

  const onShow = () => model.step() === 'done';
  function keepUp() {
    if (!onShow()) return;
    update();
    ready().catch(() => {});
  }
  // A name that is being typed counts too: the browser's own print command may come before its end.
  model.on((kind) => { if (kind !== 'view') keepUp(); });
  model.stage.on('back', keepUp);
  window.addEventListener('beforeprint', () => { if (onShow()) update(); });
  keepUp();

  return {
    /** Its two pages. The second is hidden where there is nothing for it. */
    elements: [element, options.element],
    /** Resolves when the sheet is complete. */
    ready,
    /** The button: opens the browser's print dialog, with the pictures and the letters in the sheet. */
    async print() {
      if (!isReady()) await Promise.race([ready().catch(() => {}), new Promise((done) => { setTimeout(done, PATIENCE); })]);
      window.print();
    },
  };
}
