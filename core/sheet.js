// What the sheet for the jeweller says (design document, sections 3.6 and 13): the names of
// the 3D files, the scales of the drawings, the title, the rows of each ring's table and
// the notes at the foot. The page itself is ui/sheet.js.

import { ringDesign } from './design.js';
import { formatDate, formatDiameter, formatEuro, formatGrams, formatMm, formatNumber, say } from './describe.js';
import { builtRing } from './details.js';
import { isOwn } from './diff.js';
import { findMetal } from './library.js';
import { countedMetals } from './price.js';
import { sizeIn, sizeInFile } from './sizes.js';

const LETTERS = ['a', 'b'];

// ── The files (section 3.6) ─────────────────────────────────────────────────

/**
 * A name as part of a file name: lower case, the letters and digits of any alphabet, and one
 * hyphen for every run of anything else. A mark belongs to the letter it stands on. Empty
 * where nothing is left.
 */
const stemOf = (name) => (name ?? '').normalize('NFC').toLowerCase()
  .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

/**
 * The names of the 3D files, ring A first: "ring-a-size-17.5.stl", or with the ring's name.
 * @returns {string[]}
 */
export function fileNames(design) {
  const stems = design.rings.map((ring, index) => stemOf(ring.name) || `ring-${LETTERS[index]}`);
  const same = stems.length > 1 && stems[0] === stems[1];
  return design.rings.map((ring, index) => `${stems[index]}${same ? `-${LETTERS[index]}` : ''}-size-${sizeInFile(ring.size.diameter)}.stl`);
}

// ── The scales ──────────────────────────────────────────────────────────────

/**
 * The scales of the drawings, shared by both rings: of the front and side views, by the
 * largest outside diameter plus width, and of the cross-section, by the widest ring.
 * @returns {{views: number, section: number}}
 */
export function sheetScales(design, library) {
  const { views, section } = library.rules.sheet;
  // In whole hundredths of a millimetre, so that 23.4 + 5.6 is 29 and not a hair more.
  const largest = (sizeOf) => Math.max(...design.rings.map((ring, index) => Math.round(sizeOf(ringDesign(design, index), ring.size.diameter) * 100)));
  const scaleFor = (list, size) => list.find(({ upTo }) => upTo === undefined || size <= upTo * 100).scale;
  return {
    views: scaleFor(views, largest(({ width, thickness }, diameter) => diameter + 2 * thickness + width)),
    section: scaleFor(section, largest(({ width }) => width)),
  };
}

/** "scale 2 : 1" / "schaal 1,5 : 1". */
export function scaleText(scale, words) {
  return say(words, 'sheet.scale', { scale: `${formatNumber(scale, Number.isInteger(scale) ? 0 : 1, words)} : 1` });
}

// ── The title ───────────────────────────────────────────────────────────────

/** "Wedding bands for Sam & Robin" when every ring has a name, otherwise "Wedding bands". */
export function sheetTitle(design, words) {
  const names = design.rings.map((ring) => ring.name);
  const one = names.length === 1;
  if (!names.every(Boolean)) return say(words, one ? 'sheet.title.one' : 'sheet.title');
  return one ? say(words, 'sheet.title.name.one', { name: names[0] }) : say(words, 'sheet.title.names', { names: names.join(' & ') });
}

// ── The table ───────────────────────────────────────────────────────────────

/** The size in every system: "NL 17,5 · EU 55 · US 7¼* · UK O*". The * says approximate. */
function sizeLine(diameter, library, words) {
  return library.sizes.systems.map(({ id, approximate }) => {
    const { text, over } = sizeIn(diameter, id, library);
    return `${say(words, `system.${id}.short`)} ${over ? say(words, 'size.over', { size: text }) : text}${approximate ? '*' : ''}`;
  }).join(say(words, 'format.separator'));
}

/** The surface as the goldsmith has to know it: where a matte ring is matte, which way a brushed one is brushed. */
function finishOf({ type, direction }, words) {
  if (type === 'matte') return say(words, 'sheet.row.matte');
  const name = say(words, `surface.${type}.name`);
  return direction ? `${name}${say(words, 'format.list.middle')}${say(words, `direction.${direction}`).toLowerCase()}` : name;
}

/** The property of the design behind a row that can carry the dot. The finish goes by what is built. */
const PROPERTIES = { width: 'width', thickness: 'thickness', shape: 'profile', metal: 'metal' };

/**
 * The rows of one ring's table, from top to bottom.
 * @param {0|1} index the ring
 * @param {{rings: {weight: number, value: number}[]}} price what priceRings of core/price.js gives
 * @returns {{id: string, label: string, value: string, about: string, lines: string[], differs: boolean}[]}
 *   `about` stands quietly behind the value, `lines` under it; `differs` asks for the dot,
 *   which ring B alone carries, and never for a size, a weight or a metal value
 */
export function sheetRows(design, index, price, library, words) {
  const { profile, width, thickness, metal, surface } = builtRing(design, index, library);
  const isOther = { finish: JSON.stringify(surface) !== JSON.stringify(builtRing(design, 0, library).surface) };
  const { diameter, method } = design.rings[index].size;
  const { weight, value } = price.rings[index];
  const mm = (text) => say(words, 'format.mm', { value: text });
  const about = (text) => say(words, 'frame.figure', { price: text });
  const row = (id, text, quiet = '', lines = []) => ({
    id, label: say(words, `sheet.row.${id}`), value: text, about: quiet, lines, differs: isOther[id] ?? (index === 1 && id in PROPERTIES && isOwn(design, PROPERTIES[id])),
  });
  return [
    row('size', mm(formatDiameter(diameter, words)), say(words, 'sheet.row.diameter'), [sizeLine(diameter, library, words), say(words, `method.${method}.sheet`)]),
    row('width', mm(formatMm(width, words))),
    row('thickness', mm(formatMm(thickness, words)), say(words, 'sheet.row.centre')),
    row('shape', say(words, `shape.${profile.type}.sheet.term`), say(words, `shape.${profile.type}.sheet.line`)),
    row('metal', say(words, `metal.${metal}.sheet`)),
    row('finish', finishOf(surface, words)),
    row('details', say(words, 'sheet.row.none')),
    row('weight', about(formatGrams(weight, words))),
    row('value', about(formatEuro(value, words))),
  ];
}

// ── The notes ───────────────────────────────────────────────────────────────

/** What each counted metal is called in a key of the language files. */
const FINE = { au: 'gold', pd: 'palladium', pt: 'platinum', ag: 'silver' };

/** "€109.47, €27.79 and €39.98" */
function listOf(items, words) {
  const last = items.at(-1);
  return items.length === 1 ? last : `${items.slice(0, -1).join(say(words, 'format.list.middle'))}${say(words, 'format.list.last')}${last}`;
}

/**
 * The five notes for the jeweller: the sizes, the *, the weight, the metal value, the files.
 * @param {{value: number}} price what priceRings of core/price.js gives
 * @param {{date: string, perGram: Object<string, number>}} prices the prices it was worked out with
 * @returns {[string, string, string, string, string]}
 */
export function sheetNotes(design, price, prices, library, words) {
  const one = design.rings.length === 1 ? '.one' : '';
  const metals = design.rings.map((_, index) => ringDesign(design, index).metal);
  const density = (id) => formatNumber(findMetal(library, id).density, 1, words);
  const counted = countedMetals(metals, library);
  const worth = say(words, `sheet.foot.metals${one}`, {
    fine: say(words, `sheet.foot.fine.${counted.map((symbol) => FINE[symbol]).join('-')}`),
    prices: listOf(counted.map((symbol) => formatEuro(prices.perGram[symbol], words, 2)), words),
  });
  const files = listOf(fileNames(design), words);
  return [
    say(words, 'sheet.foot.sizes'),
    say(words, 'sheet.foot.approx'),
    new Set(metals).size > 1
      ? say(words, 'sheet.foot.weight.two', { density_a: density(metals[0]), density_b: density(metals[1]) })
      : say(words, 'sheet.foot.weight', { density: density(metals[0]) }),
    say(words, `sheet.foot.value${one}`, { metals: worth, date: formatDate(prices.date, words), price: formatEuro(price.value, words) }),
    say(words, `sheet.foot.files${one}`, { files, file: files }),
  ];
}
