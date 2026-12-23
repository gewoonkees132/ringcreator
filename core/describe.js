// The design in words (design document, section 13): numbers written for a language, the
// name of a ring, and every sentence put together from a design. The patterns are in the
// language files; this module only chooses and fills them. Every function gets the words
// (`words`, the parsed language file) and, where it needs one, the library. What a ring has at
// its edges, in its middle and on its surface is what is built, never what is left off (section
// 28); only the lines about what was chosen, for one ring or in one step, give the choice itself.
//
// No Intl, no toLocaleString and no Date: they differ between browsers and machines. Numbers
// are worked in whole numbers and rounded once, a half up.

import { ringDesign } from './design.js';
import { builtRing, innerPart } from './details.js';
import { fineTuningOnly, isOwn, ownProperties } from './diff.js';
import { PLACES, PLAIN, findDesign, findDetail, findMetal, hasDetail, settingsOf } from './library.js';
import { startingDesignOf } from './ops.js';
import { countedMetals } from './price.js';
import { widthClass, thicknessClass } from './suggest.js';

// ── Patterns ────────────────────────────────────────────────────────────────

/**
 * Puts `values.name` in every `{name}` of a pattern.
 * @throws {RangeError} for a placeholder without a value: a mistake of the caller
 */
export function fill(pattern, values) {
  return pattern.replace(/\{([A-Za-z0-9_]+)\}/g, (_, name) => {
    const value = values[name];
    if (value === undefined || value === null) throw new RangeError(`No value for {${name}} in "${pattern}"`);
    return String(value);
  });
}

function word(words, key) {
  const text = words[key];
  if (typeof text !== 'string') throw new RangeError(`No words for ${key}`);
  return text;
}

/** The words of a key with its placeholders filled. */
export const say = (words, key, values = {}) => fill(word(words, key), values);
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const joinWith = (items, words) => items.join(word(words, 'format.separator'));
const commas = (items, words) => items.join(word(words, 'format.list.middle'));

// ── Numbers ─────────────────────────────────────────────────────────────────

/** Whole units of 10^-decimals, a half up. */
function scaled(value, decimals) {
  let factor = 1;
  for (let i = 0; i < decimals; i += 1) factor *= 10;
  return { units: Math.round(value * factor), factor };
}

/**
 * A number with fixed decimals, the language's decimal sign and thousands separated:
 * "1,080.5" / "1.080,5".
 */
export function formatNumber(value, decimals, words) {
  const { units, factor } = scaled(value, decimals);
  const sign = units < 0 ? '-' : '';
  const whole = Math.floor(Math.abs(units) / factor);
  const part = Math.abs(units) - whole * factor;
  const digits = String(whole);
  const groups = [];
  for (let end = digits.length; end > 0; end -= 3) groups.unshift(digits.slice(Math.max(0, end - 3), end));
  let text = sign + groups.join(word(words, 'format.thousands'));
  if (decimals > 0) text += word(words, 'format.decimal') + String(part).padStart(decimals, '0');
  return text;
}

/** A width or thickness, always one decimal: "4.0" / "4,0". */
export function formatMm(value, words) {
  return formatNumber(value, 1, words);
}

/** The shortest way, for running text: "4", "2.5" / "2,5" (at most two decimals). */
export function formatShort(value, words) {
  const hundredths = Math.round(value * 100);
  if (hundredths % 100 === 0) return formatNumber(value, 0, words);
  if (hundredths % 10 === 0) return formatNumber(value, 1, words);
  return formatNumber(value, 2, words);
}

/** An inside diameter: one decimal, or two where the second is not a zero (section 5). */
export function formatDiameter(value, words) {
  return formatNumber(value, Math.round(value * 100) % 10 === 0 ? 1 : 2, words);
}

/** The R of a drawing: to 0.1 mm, or to 0.01 where it is under 0.1 (section 3.2). */
export function formatRounding(value, words) {
  return formatNumber(value, Math.round(value * 100) < 10 ? 2 : 1, words);
}

/**
 * The parts a thickness is made of, as they are written: to 0.01 mm, as a size is (D145). The side
 * is what the other two, as they are written, leave of the thickness, so that the three add up.
 * @param {{thickness: number, dome: number, inside: number}} sizes what ringSizes gives
 * @returns {{dome: string, side: string, inside: string}} `dome` also for a ridge
 */
export function formatParts({ thickness, dome, inside }, words) {
  // By way of whole thousandths, in which every share of a thickness comes out: half a hundredth
  // goes up, also where the product lies a hair under it.
  const hundredths = (value) => Math.round(Math.round(value * 1000) / 10);
  const write = (value) => formatDiameter(value / 100, words);
  const [outer, inner] = [hundredths(dome), hundredths(inside)];
  return { dome: write(outer), side: write(hundredths(thickness) - outer - inner), inside: write(inner) };
}

/** A weight: "9.6 g" / "9,6 g" (section 7). */
export function formatGrams(value, words) {
  return say(words, 'format.grams', { value: formatNumber(value, 1, words) });
}

/** Euro: "€1,080" / "€ 1.080" (section 7). */
export function formatEuro(amount, words, decimals = 0) {
  return say(words, 'format.euro', { amount: formatNumber(amount, decimals, words) });
}

/**
 * A date: "21 December 2026" / "21 december 2026".
 * @param {{year: number, month: number, day: number} | string} date or an ISO text, of which
 *   the first ten characters are used as they stand
 */
export function formatDate(date, words) {
  let { year, month, day } = typeof date === 'string' ? {} : date;
  if (typeof date === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
    if (!match) throw new RangeError(`Not a date: ${date}`);
    [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  return say(words, 'format.date', { day, month: word(words, `month.${month}`), year });
}

const mm = (value, words) => say(words, 'format.mm', { value });

// ── Names ───────────────────────────────────────────────────────────────────

const LETTERS = ['a', 'b'];

/**
 * The name of a ring.
 * @param {'label'|'inline'|'start'} form 'label' for a label ("Ring A", "Sam"); 'inline' in a
 *   sentence ("ring A", "Sam's ring", "the ring" for one ring without a name); 'start' the
 *   inline form at the start of a sentence ("Ring B", "De ring van Sam", "The ring")
 * @throws {RangeError} for a ring that the design does not have
 */
export function ringName(design, index, words, form) {
  const ring = design.rings[index];
  // A step of a saved history can name anything, and a list answers to "length" and "map" too.
  if (!design.rings.includes(ring)) throw new RangeError(`There is no ring ${JSON.stringify(index)} in this design`);
  const { name } = ring;
  const letter = LETTERS[index];
  if (form === 'label') return name ? say(words, 'ring.named', { name }) : word(words, `ring.${letter}`);
  if (form !== 'inline' && form !== 'start') throw new RangeError(`Unknown form: ${form}`);
  let inline;
  if (name) inline = say(words, 'ring.named.inline', { name });
  else if (design.rings.length === 1) inline = word(words, 'ring.the.inline');
  else inline = word(words, `ring.${letter}.inline`);
  return form === 'start' ? capital(inline) : inline;
}

/** The short name on the rail: "B", or the name. */
function railName(design, index, words) {
  const { name } = design.rings[index];
  return name ? say(words, 'ring.named', { name }) : word(words, `ring.${LETTERS[index]}.short`);
}

function metalOf(metalId, library) {
  const metal = findMetal(library, metalId);
  if (!metal) throw new RangeError(`Unknown metal: ${metalId}`);
  return metal;
}

/** "yellow gold, 14 karat", "platinum"; with `capitalFirst` "Yellow gold, 14 karat". */
export function metalName(metalId, library, words, capitalFirst = false) {
  const metal = metalOf(metalId, library);
  const family = word(words, `metal.${metal.family}.${capitalFirst ? 'name' : 'inline'}`);
  return metal.karat === null ? family : say(words, 'line.metal', { metal: family, karat: metal.karat });
}

/** The family alone, without karat: "yellow gold". */
const familyName = (metalId, library, words) => word(words, `metal.${metalOf(metalId, library).family}.inline`);
const shapeName = (profile, words) => word(words, `shape.${profile.type}.name`);

/**
 * What is set on a choice, in a sentence: "1.1 mm", "one third", "across", "all of the outside".
 * A place between two marks is measured from the left side of the band: "2.0 mm from the left".
 * @param {object} ring what `builtRing` gives
 * @param {'size'|'width'|'place'|'direction'|'where'} key
 * @returns {string | null} null where there is nothing to say: a surface that covers all there is
 */
export function settingText(ring, place, key, library, words) {
  const { type, at, [key]: value } = ring[place];
  if (key === 'direction') return word(words, `direction.${value}`).toLowerCase();
  if (key === 'where') {
    const part = innerPart(ring);
    return part && word(words, `where.${value === 'all' ? 'all' : part}.inline`);
  }
  if (key !== 'place') return mm(formatDiameter(value, words), words);
  const mark = findDetail(library, place, type).place.marks.find((one) => one.value === value);
  if (mark) return word(words, `mark.${mark.id}`);
  return at ? say(words, 'place.from-left', { value: formatDiameter(ring.width / 2 + at[0], words) }) : null;
}

/**
 * The choice for one of the three places: "bevel", "matte". Beside another ring that has the same
 * one, what is set on it otherwise is named too: "brushed, across", "bevel, 1.1 mm".
 */
function detailName(ring, place, library, words, capitalFirst = false, beside = null) {
  const { type } = ring[place];
  const items = [word(words, `${place}.${type}.${capitalFirst ? 'name' : 'inline'}`)];
  if (beside?.[place].type === type) {
    for (const key of settingsOf(findDetail(library, place, type))) {
      const text = beside[place][key] !== ring[place][key] && settingText(ring, place, key, library, words);
      if (text) items.push(text);
    }
  }
  return commas(items, words);
}

/**
 * What a ring has in the three places, in the order edges, middle, surface: "bevel, matte"
 * (section 26). Polished is named only when nothing else is chosen.
 * @param {{edges: object, middle: object, surface: object}} ring what `builtRing` gives
 * @param {boolean} [capitalFirst] "Bevel, matte"
 * @param {object | null} [beside] the other ring, where the words say what differs between the two
 */
export function detailsName(ring, library, words, capitalFirst = false, beside = null) {
  const chosen = PLACES.filter((place) => ring[place].type !== PLAIN[place]);
  if (chosen.length === 0) chosen.push('surface');
  return commas(chosen.map((place, index) => detailName(ring, place, library, words, capitalFirst && index === 0, beside)), words);
}

/** The rings of a design as they are built. */
const builtRings = (design, library) => design.rings.map((_, index) => builtRing(design, index, library));

/** Whether the words for ring B's details are other ones than those for ring A's. */
const detailsDiffer = ([a, b], library, words) => b !== undefined
  && detailsName(a, library, words, false, b) !== detailsName(b, library, words, false, a);

/** The words of one property of one ring, as the open row and the undo line name it. */
function valueText(property, ring, library, words, beside) {
  if (property === 'width' || property === 'thickness') return mm(formatMm(ring[property], words), words);
  if (property === 'profile') return shapeName(ring.profile, words);
  if (property === 'metal') return metalName(ring.metal, library, words);
  if (property === 'details') return detailsName(ring, library, words, false, beside);
  if (PLACES.includes(property)) return detailName(ring, property, library, words, false, beside);
  throw new RangeError(`Unknown property: ${property}`);
}

const PROPERTY_WORD = { profile: 'shape' };
const propertyWord = (property, words) => word(words, `property.${PROPERTY_WORD[property] ?? property}`);

// ── The rail (section 2) ────────────────────────────────────────────────────

/** "B differs". */
const bDiffers = (design, words) => say(words, 'frame.rail.ring', { ring: railName(design, 1, words) });

/**
 * The words under each step on the rail.
 * @returns {{start: string, shape: string, width: string, metal: string, details: string | null, each: string}}
 *   `details` is the second line under the metal, or null while both rings are plain (section 26)
 */
export function railLines(design, library, words) {
  const pair = design.rings.length > 1;
  const rings = builtRings(design, library);
  const [a] = rings;
  const owned = ownProperties(design);
  const withB = (text, differs) => (differs ? joinWith([text, bDiffers(design, words)], words) : text);

  const startParts = [word(words, pair ? 'frame.rail.pair' : 'frame.rail.one')];
  const chosen = startingDesignOf(design, library);
  if (chosen) startParts.push(word(words, `design.${chosen}.name`));

  const sizes = design.rings.map((ring) => formatDiameter(ring.size.diameter, words));
  const eachParts = [pair ? say(words, 'frame.rail.sizes', { a: sizes[0], b: sizes[1] }) : mm(sizes[0], words)];
  if (pair && owned.length > 0) {
    const names = owned.map((property) => propertyWord(property, words));
    // "Width differs", but "details differ".
    if (names.length === 1) eachParts.push(say(words, owned[0] === 'details' ? 'frame.rail.differ' : 'frame.rail.differs', { what: names[0] }));
    else if (names.length === 2) {
      eachParts.push(say(words, 'frame.rail.differ', { what: say(words, 'format.list.two', { a: names[0], b: names[1] }) }));
    } else eachParts.push(say(words, 'frame.rail.differ', { what: say(words, 'frame.rail.things', { count: names.length }) }));
  }

  return {
    start: joinWith(startParts, words),
    shape: withB(shapeName(a.profile, words), owned.includes('profile')),
    width: withB(say(words, 'line.size', { width: formatMm(a.width, words), thickness: formatMm(a.thickness, words) }),
      owned.includes('width') || owned.includes('thickness')),
    metal: withB(metalName(a.metal, library, words, true), owned.includes('metal')),
    details: rings.some(hasDetail) ? withB(detailsName(a, library, words, true), detailsDiffer(rings, library, words)) : null,
    each: joinWith(eachParts, words),
  };
}

/** What the row Details reads for a ring, on Metal and on Each ring: its choices, or "Polished, no extras". */
export const detailsText = (ring, library, words) => (hasDetail(ring) ? detailsName(ring, library, words, true) : word(words, 'details.plain'));

/**
 * The row Details on Metal (section 26): ring A's choices, or "Polished, no extras".
 * @returns {{text: string, other: string | null, action: string}} `other` is "B differs", which
 *   stands behind the text; `action` is what its button does: "Add" or "Change"
 */
export function detailsRow(design, library, words) {
  const rings = builtRings(design, library);
  return {
    text: detailsText(rings[0], library, words),
    other: detailsDiffer(rings, library, words) ? bDiffers(design, words) : null,
    action: word(words, hasDetail(rings[0]) ? 'details.change' : 'details.add'),
  };
}

// ── The starting designs (section 3.1) ──────────────────────────────────────

/** What a starting design's card says: its look, its widths and its metal. */
function designCard(designId, ringCount, library, words) {
  const start = findDesign(library, designId);
  if (!start) throw new RangeError(`Unknown design: ${designId}`);
  const widthB = start.own?.width ?? start.width;
  const widths = ringCount > 1 && widthB !== start.width
    ? say(words, 'format.mm.two', { a: formatShort(start.width, words), b: formatShort(widthB, words) })
    : mm(formatShort(start.width, words), words);
  return { look: word(words, `design.${designId}.look`), widths, metal: familyName(start.metal, library, words) };
}

/** A starting design in one sentence: "Softly rounded, 4 mm, yellow gold". */
export function designCardLine(designId, ringCount, library, words) {
  return say(words, 'line.design.card', designCard(designId, ringCount, library, words));
}

/**
 * The two short lines of a starting design's card: "Softly rounded" and "4 mm · yellow gold".
 * @returns {[string, string]}
 */
export function designCardLines(designId, ringCount, library, words) {
  const { look, widths, metal } = designCard(designId, ringCount, library, words);
  return [look, joinWith([widths, metal], words)];
}

// ── Done (section 3.6) ──────────────────────────────────────────────────────

/** In what ring B differs, item by item, in the order of the rows of Each ring. */
function ownItems(design, library, words, short) {
  const rings = builtRings(design, library);
  const [a, b] = rings;
  const number = short ? formatShort : formatMm;
  const owned = ownProperties(design).filter((property) => property !== 'details');
  if (detailsDiffer(rings, library, words)) owned.push('details');
  return owned.map((property) => {
    if (property === 'width') return say(words, short ? 'line.reader.width' : 'line.width', { width: number(b.width, words) });
    if (property === 'thickness') return say(words, short ? 'line.reader.thickness' : 'line.thickness', { thickness: number(b.thickness, words) });
    if (property === 'profile') {
      if (fineTuningOnly(design)) return word(words, 'line.tuning-differs');
      const name = shapeName(b.profile, words);
      return short ? name.toLowerCase() : name;
    }
    if (property === 'metal') return short ? familyName(b.metal, library, words) : metalName(b.metal, library, words);
    return detailsName(b, library, words, false, a);
  });
}

/**
 * Ring B as it starts the Done line and the second reader sentence. With a name it reads as
 * in a sentence, "Robin's ring: 5.0 mm wide": section 13 gives that form for the same line
 * about the other ring in an open row ("Sam's ring: 4.0 mm wide").
 */
const ownRingName = (design, words) => ringName(design, 1, words, 'start');

/**
 * The design written out on Done on a phone: one line, or two with a pair.
 * @returns {string[]}
 */
export function doneLines(design, library, words) {
  const a = builtRing(design, 0, library);
  const lines = [joinWith([
    shapeName(a.profile, words),
    say(words, 'line.size', { width: formatMm(a.width, words), thickness: formatMm(a.thickness, words) }),
    metalName(a.metal, library, words),
    ...(hasDetail(a) ? [detailsName(a, library, words)] : []),
  ], words)];
  if (design.rings.length > 1) {
    const ring = ownRingName(design, words);
    const items = ownItems(design, library, words, false);
    lines.push(items.length === 0
      ? say(words, 'line.own.none', { ring })
      : say(words, 'line.own', { ring, items: joinWith(items, words) }));
  }
  return lines;
}

// ── Each ring: the other ring's value (section 3.5) ─────────────────────────

/**
 * The value of ring `index`, as the open row of the other ring shows it: "Ring A: 4.0 mm wide".
 * @param {'width'|'thickness'|'profile'|'metal'|'details'} property
 */
export function otherRingLine(design, index, property, library, words) {
  const ring = ringDesign(design, index);
  const name = ringName(design, index, words, 'start');
  if (property === 'width') return say(words, 'each.other.width', { ring: name, width: formatMm(ring.width, words) });
  if (property === 'thickness') return say(words, 'each.other.thickness', { ring: name, thickness: formatMm(ring.thickness, words) });
  // With the same shape in both, its name would say nothing about what differs.
  if (property === 'profile') {
    const shape = fineTuningOnly(design) ? word(words, 'line.tuning-differs') : shapeName(ring.profile, words);
    return say(words, 'each.other.shape', { ring: name, shape });
  }
  if (property === 'metal') return say(words, 'each.other.metal', { ring: name, metal: metalName(ring.metal, library, words) });
  if (property === 'details') {
    const rings = builtRings(design, library);
    return say(words, 'each.other.details', { ring: name, details: detailsName(rings[index], library, words, false, rings[1 - index]) });
  }
  throw new RangeError(`Unknown property: ${property}`);
}

// ── A shared control that changes ring A only (section 3.5) ──────────────────

/**
 * What Shape, Width or Metal says above a control that opened on a value of ring B's own:
 * "Ring B has its own width: 5.0 mm. This slider changes ring A.", and once ring A has come
 * to that value "Both rings are 5.0 mm wide now. This slider still changes ring A only."
 * @param {'width'|'thickness'|'profile'|'metal'|'edges'|'middle'|'surface'} property
 * @param {'slider'|'cards'|'sliders'|'rows'|'choice'} control what the line calls it; `choice` is a
 *   place of the panel Details, with its cards and its settings: "This changes ring A."
 * @returns {{differs: boolean, text: string, action: string}} `action` is the button's text:
 *   "Make them the same" or "Change both"
 */
export function onlyLine(design, property, control, library, words) {
  const ring = ringDesign(design, 1);
  const differs = isOwn(design, property);
  const key = property !== 'profile' ? property : differs && fineTuningOnly(design) ? 'tuning' : 'shape';
  const values = {
    ring: ringName(design, 1, words, 'start'),
    width: formatMm(ring.width, words),
    thickness: formatMm(ring.thickness, words),
    shape: shapeName(ring.profile, words),
    metal: metalName(ring.metal, library, words),
    ...Object.fromEntries(PLACES.map((place) => [place, detailName(ring, place, library, words, false, ringDesign(design, 0))])),
  };
  const other = { other: ringName(design, 0, words, 'inline') };
  return {
    differs,
    text: `${say(words, `each.${differs ? 'own' : 'now'}.${key}`, values)} ${say(words, `each.${differs ? 'changes' : 'still'}.${control}`, other)}`,
    action: word(words, differs ? 'each.own.action' : 'each.now.action'),
  };
}

// ── What fits (sections 28 and 35) ──────────────────────────────────────────

/** The choices whose words are more than one thing: "beads need", "a bevel needs". */
const MANY = ['edges.beads', 'middle.grooves'];

/**
 * The line about a choice that has no room, and the words of its one button: "Beads need a band of
 * at least 3.0 mm." with "Make it 3.0 mm wide". For a detail that the rings had: "The beads are
 * left off: this band is too narrow for them. They come back from 3.0 mm."
 * @param {object} advice what `adviceOn` of core/details.js gives for it
 * @param {{place: string, type: string, off?: boolean, ring?: 0|1|null}} about the choice; `off`
 *   for one that is left off, then with the one ring of a pair that lacks it
 * @returns {{text: string, action: string | null}} no words for a button where nothing helps. The
 *   button changes what `advice.change` says, or else it opens Shape
 */
export function roomLine({ reason, change, shape }, { place, type, off = false, ring = null }, design, library, words) {
  const inline = word(words, `${place}.${type}.inline`);
  const many = MANY.includes(`${place}.${type}`);
  // "{need|needs}": the first for several things, the second for one.
  const pattern = (key, values) => fill(word(words, key).replace(/\{([^{}|]*)\|([^{}|]*)\}/g, many ? '$1' : '$2'), values);
  let choice = place === 'surface' || (many && !off) ? inline : say(words, off ? 'fit.the' : 'fit.a', { choice: inline });
  if (ring !== null) choice = say(words, 'fit.of', { choice, ring: ringName(design, ring, words, 'inline') });

  // The figure is that of the button, or without one that of the rule.
  const property = change?.property ?? (reason === 'thin' ? 'thickness' : 'width');
  const limit = formatMm(change?.value ?? library.rules.fits[place][type][property] ?? library.rules[property].max, words);
  const lines = [pattern(`fit.${off ? 'off.' : ''}${reason}`, { choice, limit })];
  if (off && change?.more) lines.push(pattern(`fit.back.${property}`, { limit }));

  let action = null;
  if (change) {
    const who = change.ring === null ? word(words, 'fit.it') : ringName(design, change.ring, words, 'inline');
    action = say(words, `fit.make.${property}`, { ring: who, value: limit });
  } else if (shape) action = word(words, 'fit.make.shape');
  return { text: lines.map(capital).join(' '), action };
}

// ── The info button (sections 26 and 35) ────────────────────────────────────

/**
 * The fact beside a choice, or null for a choice without one: that has no button.
 * @param {string} id of library/facts.json: 'width', 'shape.court', 'surface.matte'
 */
export const factAbout = (id, library, words) => (library.facts.some((fact) => fact.id === id) ? word(words, `${id}.fact`) : null);

/** The fact about a metal: that of its own karat, or else that of the metal in both. */
export function metalFact(metalId, library, words) {
  const { family } = findMetal(library, metalId);
  return factAbout(`metal.${metalId}`, library, words) ?? factAbout(`metal.${family}`, library, words);
}

// ── Screen readers (section 11) ─────────────────────────────────────────────

/** The sentence that describes the picture: "Two rings, rounded all round, 4 mm wide, yellow gold." */
export function readerSentence(design, library, words) {
  const a = builtRing(design, 0, library);
  const pair = design.rings.length > 1;
  const sentences = [say(words, pair ? 'line.reader.pair' : 'line.reader.one', {
    shape: shapeName(a.profile, words).toLowerCase(),
    width: formatShort(a.width, words),
    metal: commas([familyName(a.metal, library, words), ...(hasDetail(a) ? [detailsName(a, library, words)] : [])], words),
  })];
  if (pair) {
    const items = ownItems(design, library, words, true);
    if (items.length > 0) sentences.push(say(words, 'line.reader.own', { ring: ownRingName(design, words), items: commas(items, words) }));
  }
  return sentences.join(' ');
}

// ── The price details (section 7) ───────────────────────────────────────────

/** The counted metals of the rings taken together, each once. */
const countedIn = (design, library) => countedMetals(design.rings.map((_, index) => ringDesign(design, index).metal), library);

/** What the sentence calls them, by the metals that count; every other mix is "the metal". */
const COUNTED = { au: 'gold', pt: 'platinum', ag: 'silver', 'au pd': 'gold-palladium' };

/** "What the gold in your rings is worth today, with 21 % VAT. A jeweller's price is higher: …" */
export function worthSentence(design, library, words) {
  const counted = COUNTED[countedIn(design, library).join(' ')] ?? 'metal';
  const key = `price.explain${counted === 'gold-palladium' ? '.plural' : ''}${design.rings.length === 1 ? '.one' : ''}`;
  return say(words, key, { counted: word(words, `price.counted.${counted}`) });
}

/** "Gold €109.47 and palladium €27.79 per gram before VAT, 21 December 2026." */
export function perGramLine(design, prices, library, words) {
  const items = countedIn(design, library).map((symbol, index) => say(words, 'price.item', {
    metal: word(words, `counted.${symbol}.${index === 0 ? 'name' : 'inline'}`),
    price: formatEuro(prices.perGram[symbol], words, 2),
  }));
  const last = items.pop();
  const text = items.length ? commas(items, words) + word(words, 'format.list.last') + last : last;
  return say(words, 'price.per-gram', { items: text, date: formatDate(prices.date, words) });
}

// ── The link dialog (section 8) ─────────────────────────────────────────────

/** One value, or two where the rings differ. */
function perRing(design, valueOf) {
  const values = design.rings.map((_, index) => valueOf(ringDesign(design, index)));
  return values.length === 2 && values[0] === values[1] ? [values[0]] : values;
}

/**
 * The three lines of a card in the link dialog: metal, widths, shape.
 * @returns {[string, string, string]}
 */
export function linkCardLines(design, library, words) {
  const metals = perRing(design, (ring) => ring.metal)
    .map((metal, index) => metalName(metal, library, words, index === 0));
  const widths = perRing(design, (ring) => ring.width).map((width) => formatMm(width, words));
  const shapes = perRing(design, (ring) => ring.profile.type).map((type) => shapeName({ type }, words));
  return [
    joinWith(metals, words),
    widths.length === 2
      ? say(words, 'line.link.width.two', { a: widths[0], b: widths[1] })
      : say(words, 'line.width', { width: widths[0] }),
    joinWith(shapes, words),
  ];
}

/** The fourth line: "also different: details, sizes", from the `also` list of compareDesigns. */
export function alsoLine(also, words) {
  return say(words, 'message.link.also', { what: commas(also.map((item) => word(words, `line.also.${item}`)), words) });
}

// ── Undo and redo (section 8) ───────────────────────────────────────────────

/** What a step chose for a ring: as it is built, or the choice itself where that is left off. */
function chosenOn(design, index, library) {
  const [ring, built] = [ringDesign(design, index), builtRing(design, index, library)];
  for (const place of PLACES) if (built[place].type === ring[place].type) ring[place] = built[place];
  return ring;
}

function stepLine(direction, change, design, library, words, from) {
  const { property, ring } = change;
  const key = (name) => `line.${direction}.${name}`;
  if (property === 'design') return word(words, key('design'));
  if (property === 'count') {
    if (direction === 'undo') {
      return design.rings.length > 1 ? say(words, key('ring'), { ring: ringName(design, 1, words, 'inline') }) : word(words, key('one'));
    }
    return word(words, key(design.rings.length > 1 ? 'pair' : 'one'));
  }
  const named = ring === null || ring === undefined ? null : ringName(design, ring, words, 'inline');
  if (property === 'name') {
    // Always one ring's. Thrown here and not by the pattern, because the reader of a saved
    // history asks with empty words whether a line can be made.
    if (!named) throw new RangeError('A name is always one ring\'s');
    return say(words, key('name'), { ring: named });
  }
  if (property === 'tuning') return named ? say(words, key('tuning.ring'), { ring: named }) : word(words, key('tuning'));

  const index = named ? ring : 0;
  const value = property === 'size'
    ? mm(formatDiameter(design.rings[index].size.diameter, words), words)
    : valueText(property, chosenOn(design, index, library), library, words, from.rings[index] && chosenOn(from, index, library));
  const values = { property: propertyWord(property, words), value };
  return named ? say(words, key('value.ring'), { ...values, ring: named }) : say(words, key('value'), values);
}

/**
 * The line after an undo: "Undone: width back to 4.0 mm".
 * @param {{property: string, ring: 0|1|null}} change what changeOf of core/diff.js gives
 * @param {object} design the design the step went back to
 * @param {object} [from] the design it left. Where a detail stayed and only a setting of it
 *   changed, the line names that: "Undone: edges back to bevel, 0.8 mm"
 */
export function undoLine(change, design, library, words, from = design) {
  return stepLine('undo', change, design, library, words, from);
}

/**
 * The line after a redo: "Redone: width 4.5 mm".
 * @param {object} design the design the step went forward to
 * @param {object} [from] the design it left
 */
export function redoLine(change, design, library, words, from = design) {
  return stepLine('redo', change, design, library, words, from);
}

// ── The sentence for the two numbers (section 3.3) ──────────────────────────

/**
 * "4 mm wide and 1.7 mm thick: a balanced band that feels solid without being heavy."
 * @returns {string|null} null under the thickness that raises the warning, which takes the
 *   sentence's place (section 13)
 */
export function feelSentence(width, thickness, profileId, library, words) {
  if (Math.round(thickness * 10) < Math.round(library.rules.thickness.warnBelow * 10)) return null;
  const lead = say(words, 'width.feel.lead', { width: formatShort(width, words), thickness: formatShort(thickness, words) });
  const feel = word(words, `width.feel.${widthClass(width, library)}-${thicknessClass(thickness, profileId, width, library)}`);
  return `${lead} ${feel}`;
}
