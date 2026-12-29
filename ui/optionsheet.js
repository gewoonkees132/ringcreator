// Page 2 of the sheet for the jeweller, "Options to discuss" (design document, section 30): what the couple likes
// beside the two plain bands of page 1, with room for the goldsmith to answer by hand. ui/sheet.js keeps it ready
// and prints it with page 1; print.css gives everything its place.

import { ringDesign } from '../core/design.js';
import { formatDiameter, formatMm, say } from '../core/describe.js';
import { builtRing, pictureRing } from '../core/details.js';
import { PLAIN, isRaised } from '../core/library.js';
import { hasOptions, optionFoot, optionRows, optionSections } from '../core/options.js';
import { buildOutline, curvesBeside, linedOutline, ringOf } from '../core/profile.js';
import { reliefOf } from '../core/relief.js';
import { scaleText, sheetScales } from '../core/sheet.js';
import { el, setAttribute, setText, svg } from './dom.js';
import { measured } from './draw.js';
import { COLUMN, FONT, drawing, hatched, line, pathOf, widthOf, write } from './paper.js';

const LINES = 7; // for notes: as many as there is room for, at most these
const LEVEL = 4.6; // between two sizes above each other
const TOP = 0.25; // the share of the circle where a ring is cut: there through the middle of a bead of every row

// ── The sizes on a cross-section ────────────────────────────────────────────

/**
 * The sizes to draw on the cross-section of a ring, with their words: "bevel 0.8", "side 1.2", "groove 0.5 × 0.5",
 * "1.3 left underneath" (section 35), with a raised edge that instead of the side, and for grooves off the middle "1.65 from the left".
 * @param {object} ring a ring as it is built (core/details.js)
 * @returns {{at: 'above'|'left'|'right'|'below', words: string[], from: {x: number, y: number}, to: {x: number, y: number}}[]}
 *   `at` is the side of the drawing where the size stands, and `from` and `to` in millimetres of the band what it measures.
 *   Of two edges, and of two grooves, it is the one at the left
 */
export function sectionSizes(ring, library, words) {
  const { edges, middle, width } = ring;
  // The head of the page says that every size is in millimetres.
  const bare = (text) => text.replace(say(words, 'format.mm', { value: '' }), '');
  const mirrored = ({ x, y }) => ({ x: -x, y });
  const sizesOf = (place) => measured(ring, `${place}.${ring[place].type === 'beads' ? 'size' : 'width'}`, library, words);
  const sizes = [];
  if (edges.type !== PLAIN.edges) {
    const [wide, side] = sizesOf('edges');
    const said = [side.name, bare(side.value)];
    sizes.push({ at: 'above', words: [wide.name, bare(wide.value)], from: mirrored(wide.to), to: mirrored(wide.from) });
    sizes.push({ at: 'left', words: isRaised(edges) ? said.reverse() : said, from: mirrored(side.from), to: mirrored(side.to) });
  }
  if (middle.type !== PLAIN.middle) {
    const [wide, under] = sizesOf('middle');
    const isOne = middle.at.length === 1;
    sizes.push({ at: 'above', words: [wide.name, bare(wide.value)], from: isOne ? wide.from : mirrored(wide.to), to: isOne ? wide.to : mirrored(wide.from) });
    sizes.push({ at: 'right', words: [bare(under.value), under.name], from: under.from, to: under.to });
    const [x] = middle.at;
    if (x !== 0) {
      sizes.push({ at: 'below', words: [formatDiameter(width / 2 + x, words), say(words, 'drawing.place')], from: { x: -width / 2, y: 0 }, to: { x, y: under.from.y } });
    }
  }
  return sizes;
}

/** The outline of a ring with its edges and its line: cut through the middle of a bead of every row, and without a pattern. */
export function sectionOutline(ring, library) {
  const outline = linedOutline(ring, 'rest', library);
  const { count, points } = reliefOf(ring, outline, 'rest', library)?.sliceAt(TOP) ?? outline;
  return { ...outline, count, points };
}

/** The points of an outline that carry the surface, a list for every strip: as far as the light of the surface goes in the picture. */
export function surfaceStretches(outline, strips, library) {
  const { bright } = library.rules.edge;
  return strips.filter((strip) => !strip.bright).map((strip) => {
    const [[a, b], [c, d]] = curvesBeside(outline, strip);
    const [from, to] = [a + Math.round(bright * (b - a)), d - Math.round(bright * (d - c))];
    return Array.from({ length: to - from + 1 }, (_, k) => [outline.points[2 * (from + k)], outline.points[2 * (from + k) + 1]]);
  });
}

/** The names over things that stand side by side: beside a ring with a name, one without keeps that line empty, so what is under them stands level. */
export function levelNames(names) {
  const empty = names.some(Boolean) ? '\u00a0' : '';
  return names.map((name) => name || empty);
}

/** Which ring each cross-section is of, as it stands over it. */
export function sectionHeads(design, sections, words) {
  const names = levelNames(sections.map(({ ring, both }) => (both ? '' : design.rings[ring].name ?? '')));
  return sections.map(({ ring, both }, k) => ({ letter: say(words, both ? 'sheet.options.both' : `ring.${'ab'[ring]}`), name: names[k] }));
}

// ── The page ────────────────────────────────────────────────────────────────

/** @param {{model: object}} options ui/model.js */
export function createOptionSheet({ model }) {
  const { library, words } = model;
  const [title, about, text] = [el('h1'), el('p.sheet-about'), el('p.option-text')];
  const pictures = [0, 1].map(() => ({ image: el('div'), name: el('figcaption') }));
  const pair = el('div.option-pair', {}, ...pictures.map(({ image, name }) => el('figure', {}, image, name)));
  const heads = [el('th'), el('th'), el('th')];
  const rows = el('tbody');
  const sections = el('div.option-sections');
  const notes = el('h2');
  const foot = el('p');
  const element = el('section.paper.jeweller.options', { hidden: true },
    title, about, text, pair, el('table', {}, el('thead', {}, el('tr', {}, ...heads)), rows), sections,
    el('div.option-notes', {}, notes, ...Array.from({ length: LINES }, () => el('i.rule'))), el('footer', {}, foot));

  /** "☐ Yes ☐ Yes, but ____" and "Adds € ____": lines to write on. */
  const answer = () => [
    el('div', {}, el('i.tick'), words.t('sheet.options.yes'), el('i.tick'), words.t('sheet.options.but'), el('i.rule')),
    el('div', {}, words.t('sheet.options.adds'), el('i.rule')),
  ];

  const drawRow = ({ label, who, name, term, about: rest, lines }) => el('tr', {},
    el('th', { scope: 'row' }, el('b', {}, label), el('div', {}, who)),
    el('td', {}, el('b', {}, name), ...(term ? [' (', el('i', {}, term), ')'] : []), `${words.t('format.list.middle')}${rest}`, ...lines.map((said) => el('div', {}, said))),
    el('td', {}, ...answer()));

  /** A size with a bar at both ends, and the lines that lead to what it measures. */
  function bar(x1, y1, x2, y2) {
    const [dx, dy] = x1 === x2 ? [0.8, 0] : [0, 0.8];
    return [line(x1, y1, x2, y2), line(x1 - dx, y1 - dy, x1 + dx, y1 + dy), line(x2 - dx, y2 - dy, x2 + dx, y2 + dy)];
  }

  /** What the drawing of one ring needs to know before two of them are given one height. */
  function planOf(design, { ring: index, both }, scale) {
    const built = builtRing(design, index, library);
    const { edges } = built;
    const { diameter } = design.rings[index].size;
    // The surface is a line of its own on the drawing, so its dents and facets are not in the outline.
    const ring = pictureRing({ ...ringDesign(design, index), surface: { type: PLAIN.surface } }, diameter, library);
    const sizes = sectionSizes(built, library, words.all);
    const levels = sizes.filter(({ at }) => at === 'above').length;
    // The words at the left. Those of a raised edge stand under each other where the ones at the right need room too.
    const { words: beside } = sizes.find(({ at }) => at === 'left') ?? {};
    const isStacked = isRaised(edges) && sizes.some(({ at }) => at === 'right');
    const left = beside ? (isStacked ? beside.join(' ').split(' ').map((word) => [word]) : [beside]) : [];
    // One drawing for the two shows the surface only where they have the same one.
    const [own, other] = [built, builtRing(design, both ? 1 : index, library)].map(({ surface, strips }) => JSON.stringify([surface, strips]));
    return {
      index, ring, sizes, levels, plain: buildOutline(ringOf(design, index), 'rest', library), outline: sectionOutline(ring, library),
      surface: own === other && built.surface.type !== PLAIN.surface ? built.surface.type : null, strips: built.strips,
      left, before: left.length ? Math.max(...left.map((list) => widthOf(list.join(' '), 600, FONT.word))) + 4.8 : 1, half: (built.width * scale) / 2, high: built.thickness * scale,
      above: 1 + levels * LEVEL, below: sizes.some(({ at }) => at === 'below') ? 5.4 : 0.8,
    };
  }

  /** The cross-section with its details, and what it says: which ring it is of, its scale and what the lines mean. */
  function drawSection(plan, head, scale, bottom, below) {
    const { index, ring, plain, outline, sizes, levels, surface, strips, left: beside, before, half, high } = plan;
    const [middle, top] = [before + half, bottom - high];
    const [left, right] = [middle - half, middle + half];
    const at = (x, y) => [middle + x * scale, bottom - y * scale];
    const parts = [
      svg('path', { class: 'plain', d: pathOf(plain, at) }), ...hatched(`option-face-${index}`, pathOf(outline, at), left, right, bottom, high),
      ...(surface ? surfaceStretches(outline, strips, library) : []).map((stretch) => svg('path', { class: 'surface', d: `M${stretch.map(([x, y]) => at(x, y).map((value) => value.toFixed(3)).join(' ')).join('L')}` })),
    ];

    let level = levels;
    for (const { at: side, words: said, from, to } of sizes) {
      const [[x1, y1], [x2, y2]] = [at(from.x, from.y), at(to.x, to.y)];
      const parted = (list) => list.map((text, k) => (k < list.length - 1 ? `${text} ` : text)).map((text) => (/\d/.test(text) ? svg('tspan', { class: 'strong' }, text) : text));
      if (side === 'above' || side === 'below') {
        const y = side === 'above' ? top - 2.6 - (level -= 1) * LEVEL : bottom + 3.4;
        const end = y + (side === 'above' ? -1 : 1);
        const label = write('', x2 + 1.8, y + 0.9, 'word');
        label.append(...parted(said));
        parts.push(line(x1, y1, x1, end, 'help'), line(x2, y2, x2, end, 'help'), ...bar(x1, y, x2, y), label);
      } else if (side === 'left') {
        const x = left - 3;
        parts.push(line(x1, y1, x - 1, y1, 'help'), line(x2, y2, x - 1, y2, 'help'), ...bar(x, y1, x, y2));
        beside.forEach((list, k) => {
          const label = write('', x - 1.8, (y1 + y2) / 2 + 0.9 + (k - (beside.length - 1) / 2) * 3, 'word', 'end');
          label.append(...parted(list));
          parts.push(label);
        });
      } else {
        // The words stand under each other where the paper ends.
        const x = right + 3;
        const lines = [[]];
        for (const word of [said[0], ...said[1].split(' ')]) {
          if (lines.at(-1).length && widthOf([...lines.at(-1), word].join(' '), 600, FONT.word) > COLUMN - x - 1.8) lines.push([]);
          lines.at(-1).push(word);
        }
        parts.push(line(x1, y1, x + 1, y1, 'help'), line(x2, y2, x + 1, y2, 'help'), ...bar(x, y1, x, y2));
        lines.forEach((list, k) => {
          const label = write('', x + 1.8, (y1 + y2) / 2 + 0.9 + (k - (lines.length - 1) / 2) * 3, 'word');
          if (k === 0) label.append(svg('tspan', { class: 'strong' }, list.shift()), list.length ? ' ' : '');
          label.append(list.join(' '));
          parts.push(label);
        });
      }
    }

    const size = say(words.all, 'line.size', { width: formatMm(ring.width, words.all), thickness: formatMm(ring.thickness, words.all) });
    return el('article', {},
      el('div.sheet-ring-head', {}, el('span.sheet-letter', {}, head.letter), el('b.sheet-name', {}, head.name), el('span.sheet-shape', {}, size)),
      drawing(COLUMN, bottom + below, ...parts),
      el('p.sheet-caption', {}, el('span', {}, `${words.t('sheet.section')}${words.t('format.separator')}${scaleText(scale, words.all)}`),
        el('span', {}, words.t('sheet.options.dashed'), ...(surface ? [el('br'), words.t('sheet.options.thick', { surface: words.t(`surface.${surface}.inline`) })] : []))));
  }

  return {
    element,

    /**
     * @param {string[]} facts the names, the date and the unit, as they stand under the title
     * @param {HTMLCanvasElement[] | null} made the plain pair and the pair with its details, or null while there are none
     */
    update(design, facts, made) {
      const isThere = hasOptions(design, library);
      element.hidden = !isThere;
      if (!isThere) return;
      const rings = design.rings.length;
      setAttribute(element, 'lang', words.language);
      setText(title, words.t('sheet.options'));
      const [names, ...rest] = facts;
      // Two long names take a second line, which starts with a whole fact.
      setText(about, [names, ...[words.t('sheet.page', { page: 2, pages: 2 }), ...rest].map((fact) => fact.replaceAll(' ', '\u00a0'))].join(words.t('format.separator')));
      setText(text, words.tn('sheet.options.text', rings));

      pair.hidden = !made;
      pictures.forEach(({ image, name }, index) => {
        image.replaceChildren(...(made ? [made[index]] : []));
        // "As on page 1, plain and polished": the first words are the name of the picture.
        const [first, ...more] = words.tn(`sheet.options.${index ? 'with' : 'plain'}`, rings).split(/(?=, )/);
        name.replaceChildren(el('b', {}, first), more.join(''));
      });

      [words.t('place'), words.tn('sheet.options.wish', rings), words.t('sheet.options.answer')].forEach((said, index) => setText(heads[index], said));
      const list = optionRows(design, library, words.all);
      rows.replaceChildren(...list.map(drawRow));
      element.classList.toggle('full', list.length > 3); // print.css sets it a little closer then

      const scale = sheetScales(design, library).section;
      const drawn = optionSections(design, library);
      const [plans, over] = [drawn.map((one) => planOf(design, one, scale)), sectionHeads(design, drawn, words.all)];
      // Both stand on one line.
      const [bottom, below] = [Math.max(...plans.map(({ above, high }) => above + high)), Math.max(...plans.map((plan) => plan.below))];
      sections.replaceChildren(...plans.map((plan, k) => drawSection(plan, over[k], scale, bottom, below)));

      setText(notes, words.t('sheet.options.notes'));
      setText(foot, optionFoot(design, library, words.all));
    },
  };
}
