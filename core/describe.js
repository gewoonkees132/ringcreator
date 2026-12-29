// The design in words (design document, section 13): this module chooses and fills the patterns of
// the language files (`words`). A detail is named as it is built (section 28), except where a line
// is about the choice itself. No Intl, no toLocaleString and no Date: they differ between
// browsers. Numbers are rounded once, a half up.

import { ringDesign } from './design.js';
import { builtOf, builtRing, innerPart } from './details.js';
import { fineTuningOnly, isOwn, ownProperties } from './diff.js';
import { fileKinds } from './files.js';
import { PLACES, PLAIN, findDesign, findDetail, findMetal, hasDetail, settingsOf } from './library.js';
import { startingDesignOf } from './ops.js';
import { countedMetals } from './price.js';
import { thinBelow } from './rules.js';
import { widthClass, thicknessClass } from './suggest.js';

// ── Patterns ────────────────────────────────────────────────────────────────

/** Puts `values.name` in every `{name}` of a pattern. One without a value is a mistake of the caller. */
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

/** A number with fixed decimals: "1,080.5" / "1.080,5". */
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
 * The parts of a thickness, to 0.01 mm (D145): its dome or ridge, the side and the inside. The side
 * is what the others, as they are written, leave of it, so that they add up. `depth` is what a bevel
 * or a step takes off the top of the side.
 */
export function formatParts({ thickness, dome, inside, depth = 0 }, words) {
  // By way of whole thousandths: half a hundredth goes up, also where the product lies a hair under it.
  const hundredths = (value) => Math.round(Math.round(value * 1000) / 10);
  const write = (value) => formatDiameter(value / 100, words);
  const [outer, inner] = [hundredths(dome), hundredths(inside)];
  return { dome: write(outer), side: write(hundredths(thickness) - outer - inner - hundredths(depth)), inside: write(inner) };
}

/** A weight: "9.6 g" / "9,6 g" (section 7). */
export function formatGrams(value, words) {
  return say(words, 'format.grams', { value: formatNumber(value, 1, words) });
}

/** Euro: "€1,080" / "€ 1.080" (section 7). */
export function formatEuro(amount, words, decimals = 0) {
  return say(words, 'format.euro', { amount: formatNumber(amount, decimals, words) });
}

/** "21 December 2026", of { year, month, day } or of the first ten characters of an ISO text. */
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
 * @param {'label'|'inline'|'start'} form "Ring A" or "Sam"; in a sentence "ring A", "Sam's ring",
 *   or "the ring" for one without a name; 'start' is that at the start of a sentence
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

const familyName = (metalId, library, words) => word(words, `metal.${metalOf(metalId, library).family}.inline`);
const shapeName = (profile, words) => word(words, `shape.${profile.type}.name`);

/**
 * The key of the words for a choice: "edges.bevel". A step on a ring goes by its level, "edges.step.raised"; without one it is
 * the card, which has a name of its own (section 35).
 * @param {{type: string, level?: string}} choice
 */
export const choiceKey = (place, { type, level }) => [place, type, level].filter(Boolean).join('.');

/**
 * What is set on a choice, in a sentence: "1.1 mm", "0.45 mm deep", "one third", "2.0 mm from the left", "across".
 * Null for what a surface covers where it has nothing to stop at (D156).
 * @param {object} ring what a ring shows, as it is built or as it was asked for
 */
export function settingText(ring, place, key, library, words) {
  const { type, at, [key]: value } = ring[place];
  if (key === 'direction') return word(words, `direction.${value}`).toLowerCase();
  if (key === 'where') {
    const part = innerPart(builtOf(ring, library));
    return part && word(words, `where.${value === 'all' ? 'all' : part}.inline`);
  }
  if (key === 'depth') return say(words, 'depth.of', { value: formatDiameter(value, words) });
  if (key !== 'place') return mm(formatDiameter(value, words), words);
  const mark = findDetail(library, place, type).place.marks.find((one) => one.value === value);
  if (mark) return word(words, `mark.${mark.id}`);
  return at ? say(words, 'place.from-left', { value: formatDiameter(ring.width / 2 + at[0], words) }) : null;
}

/** What was asked for in one of the three places of a ring, also where that is as it is built. */
const wishOf = (ring, place) => (ring.wish ?? ring)[place];

/**
 * The choice for one of the three places: "bevel", "matte". Beside another ring that has the same
 * one, what is set on it otherwise is named too: "brushed, across", "bevel, 1.1 mm". The level is in the name already, and
 * a depth is named only where another one was asked for: that one band has less room is no difference to tell of (section 29).
 */
function detailName(ring, place, library, words, capitalFirst = false, beside = null) {
  const { type } = ring[place];
  const items = [word(words, `${choiceKey(place, ring[place])}.${capitalFirst ? 'name' : 'inline'}`)];
  if (beside?.[place].type === type) {
    const isSame = (key) => beside[place][key] === ring[place][key] || (key === 'depth' && wishOf(beside, place).depth === wishOf(ring, place).depth);
    for (const key of settingsOf(findDetail(library, place, type)).filter((one) => one !== 'level' && !isSame(one))) {
      const text = settingText(ring, place, key, library, words);
      if (text) items.push(text);
    }
  }
  return commas(items, words);
}

/**
 * What a ring has in the three places: "bevel, matte" (section 26). Polished is named only when
 * nothing else is chosen.
 * @param {object | null} [beside] the other ring, where the words say what differs between the two
 */
export function detailsName(ring, library, words, capitalFirst = false, beside = null) {
  const chosen = PLACES.filter((place) => ring[place].type !== PLAIN[place]);
  if (chosen.length === 0) chosen.push('surface');
  return commas(chosen.map((place, index) => detailName(ring, place, library, words, capitalFirst && index === 0, beside)), words);
}

const builtRings = (design, library) => design.rings.map((_, index) => builtRing(design, index, library));

const detailsDiffer = ([a, b], library, words) => b !== undefined
  && detailsName(a, library, words, false, b) !== detailsName(b, library, words, false, a);

/** In what ring B differs, in the order of the rows of Each ring: the details where what is built differs (section 28). */
const differing = (design, rings, library, words) => [
  ...ownProperties(design).filter((property) => property !== 'details'), ...(detailsDiffer(rings, library, words) ? ['details'] : []),
];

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

/** The words under each step on the rail; `details` is a second line under the metal, or null while both rings are plain. */
export function railLines(design, library, words) {
  const pair = design.rings.length > 1;
  const rings = builtRings(design, library);
  const [a] = rings;
  const owned = differing(design, rings, library, words);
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

/** The row Details on Metal: its text, "B differs" behind it or null, and what it does: "Add" or "Change". */
export function detailsRow(design, library, words) {
  const rings = builtRings(design, library);
  return {
    text: detailsText(rings[0], library, words),
    other: detailsDiffer(rings, library, words) ? bDiffers(design, words) : null,
    action: word(words, hasDetail(rings[0]) ? 'details.change' : 'details.add'),
  };
}

// ── The starting designs (section 3.1) ──────────────────────────────────────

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

/** Its card: "Softly rounded" and "4 mm · yellow gold". */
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
  return differing(design, rings, library, words).map((property) => {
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

/** Ring B as it starts a line: "Robin's ring: 5.0 mm wide". */
const ownRingName = (design, words) => ringName(design, 1, words, 'start');

/** The design written out on Done on a phone. */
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

/**
 * What stands under the switch of the files (section 30): what a file of this kind holds, and what the rings show that is not
 * in it. That is a pattern in the one for wax (D153), and a fine surface in all three. Where no file is called as designed, the
 * plain one is the ring as designed (D152).
 * @param {string} kind one of FILE_KINDS of core/files.js
 */
export function fileText(design, kind, library, words) {
  const isWhole = kind === 'plain' && !fileKinds(design, library).includes('as-designed');
  const sentences = [say(words, `done.files.${kind}.${isWhole ? 'as-designed' : 'text'}`, { extra: formatDiameter(library.rules.wax.extra, words) })];
  const surfaces = [...new Set(builtRings(design, library).map(({ surface }) => surface.type))].map((type) => findDetail(library, 'surface', type));
  if (kind === 'for-wax') for (const { id, shaped } of surfaces) if (shaped) sentences.push(word(words, `done.files.${id}`));
  const [a, b] = surfaces.filter(({ id, shaped }) => id !== PLAIN.surface && !shaped);
  if (a) {
    const name = word(words, `surface.${a.id}.name`);
    const finish = b ? say(words, 'format.list.two', { a: name, b: word(words, `surface.${b.id}.inline`) }) : name;
    sentences.push(say(words, `done.files.finish${b ? '.two' : ''}`, { finish }));
  }
  return sentences.join(' ');
}

// ── Each ring: the other ring's value (section 3.5) ─────────────────────────

/** The value of ring `index`, as the open row of the other ring shows it: "Ring A: 4.0 mm wide". */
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
 * What stands above a control that opened on a value of ring B's own: "Ring B has its own width:
 * 5.0 mm. This slider changes ring A.", and once ring A has come to that value "Both rings are
 * 5.0 mm wide now. This slider still changes ring A only."
 * @param {'slider'|'cards'|'sliders'|'rows'|'choice'} control what the line calls it; `choice` is a
 *   place of Details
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

/**
 * The words of a button that changes the width or the thickness: "Make it 3.0 mm wide", "Make ring B 1.8 mm thick".
 * @param {{property: 'width'|'thickness', value: number, ring: 0|1|null}} change `ring` is null for both, and for the only one
 */
export function makeLine({ property, value, ring }, design, words) {
  const who = ring === null ? word(words, 'fit.it') : ringName(design, ring, words, 'inline');
  return say(words, `fit.make.${property}`, { ring: who, value: formatMm(value, words) });
}

/**
 * The line about a choice that has no room, with the words of its button, or null where nothing
 * helps: "Beads need a band of at least 3.0 mm." and "Make it 3.0 mm wide".
 * @param {object} advice what `adviceOn` of core/details.js gives
 * @param {{place: string, type: string, level?: string, off?: boolean, ring?: 0|1|null}} about `level` where it is about
 *   that and not about the card; `off` where the rings had it, with the one ring of a pair that lacks it: "The beads are left off …"
 */
export function roomLine({ reason, change, shape, lacks, limit }, { place, type, level, off = false, ring = null }, design, library, words) {
  const inline = word(words, `${choiceKey(place, { type, level })}.inline`);
  // "{need|needs}": for several things, and for one.
  const many = ['edges.beads', 'middle.grooves'].includes(`${place}.${type}`);
  const pattern = (key, values) => fill(word(words, key).replace(/\{([^{}|]*)\|([^{}|]*)\}/g, many ? '$1' : '$2'), values);
  let choice = place === 'surface' || (many && !off) ? inline : say(words, off ? 'fit.the' : 'fit.a', { choice: inline });
  if (ring !== null) choice = say(words, 'fit.of', { choice, ring: ringName(design, ring, words, 'inline') });

  // The sentence speaks of the measure that the button makes larger, with its figure. Where only less helps, or nothing, it says what there is
  // too little of: with the figure of the rule, or with none where that is not what the band lacks.
  const why = ['narrow', 'thin'].includes(reason) ? { width: 'narrow', thickness: 'thin' }[lacks] : reason;
  const figure = limit === null ? '' : formatMm(limit, words);
  const lines = [pattern(`fit.${off ? 'off.' : ''}${why}${!off && why === 'thin' && !figure ? '.short' : ''}`, { choice, limit: figure })];
  if (off && change?.more) lines.push(pattern(`fit.back.${change.property}`, { limit: figure }));

  const action = change ? makeLine(change, design, words) : shape ? word(words, 'fit.make.shape') : null;
  return { text: lines.map(capital).join(' '), action };
}

// ── The info button (sections 26 and 35) ────────────────────────────────────

/** The fact beside a choice, or null: that has no button. The `id` is of library/facts.json. */
export const factAbout = (id, library, words) => (library.facts.some((fact) => fact.id === id) ? word(words, `${id}.fact`) : null);

/** The fact about a metal: of its own karat, or else of the metal in both. */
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

const countedIn = (design, library) => countedMetals(design.rings.map((_, index) => ringDesign(design, index).metal), library);

/** What the sentence calls them, by the metals that count; every other mix is "the metal". */
const COUNTED = { au: 'gold', pt: 'platinum', ag: 'silver', 'au pd': 'gold-palladium' };
const countedKey = (design, library) => COUNTED[countedIn(design, library).join(' ')] ?? 'metal';

/** "What the gold in your rings is worth today, with 21 % VAT. A jeweller's price is higher: …" */
export function worthSentence(design, library, words) {
  const counted = countedKey(design, library);
  const key = `price.explain${counted === 'gold-palladium' ? '.plural' : ''}${design.rings.length === 1 ? '.one' : ''}`;
  return say(words, key, { counted: word(words, `price.counted.${counted}`) });
}

/**
 * What goes with it where a ring is built with a shaped detail, or null (D215): "Weight is calculated from the plain ring. A lowered
 * edge takes about 15 % of the gold off a 3 mm band."
 */
export const weightLine = (design, library, words) => (fileKinds(design, library).includes('as-designed')
  ? say(words, 'price.weight', { counted: word(words, `price.counted.${countedKey(design, library)}`) }) : null);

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

function perRing(design, valueOf) {
  const values = design.rings.map((_, index) => valueOf(ringDesign(design, index)));
  return values.length === 2 && values[0] === values[1] ? [values[0]] : values;
}

/** The three lines of a card in the link dialog: metal, widths, shape. */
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

/** What a step chose for a ring: as it is built, or the choice itself where it is left off. */
function chosenOn(design, index, library) {
  const built = builtRing(design, index, library);
  return { ...built, ...Object.fromEntries(PLACES.filter((place) => built[place].type !== built.wish[place].type).map((place) => [place, built.wish[place]])) };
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
    : valueText(property, chosenOn(design, index, library), library, words, chosenOn(from, index, library));
  const values = { property: propertyWord(property, words), value };
  return named ? say(words, key('value.ring'), { ...values, ring: named }) : say(words, key('value'), values);
}

/**
 * The line after an undo: "Undone: width back to 4.0 mm".
 * @param {{property: string, ring: 0|1|null}} change what changeOf of core/diff.js gives
 * @param {object} design what the step went back to
 * @param {object} [from] what it left: "edges back to bevel, 0.8 mm" where only the size changed
 */
export function undoLine(change, design, library, words, from = design) {
  return stepLine('undo', change, design, library, words, from);
}

/** "Redone: width 4.5 mm". */
export function redoLine(change, design, library, words, from = design) {
  return stepLine('redo', change, design, library, words, from);
}

// ── The sentence for the two numbers (section 3.3) ──────────────────────────

/**
 * "4 mm wide and 1.7 mm thick: a balanced band that feels solid without being heavy." Null where
 * the warning takes its place (section 13). That goes by the edges as they are built, and the class of the
 * thickness by those that are chosen, as its suggestion does (section 28).
 * @param {object} ring what a ring shows, as `ringDesign` gives it
 */
export function feelSentence(ring, library, words) {
  const { profile, width, thickness, edges } = ring;
  if (Math.round(thickness * 10) < Math.round(thinBelow(builtOf(ring, library).edges, library) * 10)) return null;
  const lead = say(words, 'width.feel.lead', { width: formatShort(width, words), thickness: formatShort(thickness, words) });
  const feel = word(words, `width.feel.${widthClass(width, library)}-${thicknessClass(thickness, profile.type, width, library, edges)}`);
  return `${lead} ${feel}`;
}
