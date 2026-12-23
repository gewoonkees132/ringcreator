// What fits (design document, sections 27, 28, 32 and 33). A design holds what the couple asked
// for. This module says what of it is built on their band, what is left off, and which change of
// width or thickness makes room for it. The limits are in rules.json, the figures in details.json.
//
// Lengths are whole nanometres here, so that a limit that is met exactly is met (D141): in
// plain arithmetic the side of a Ridge of 6.5 × 2.5 mm lies a hair under its 0.6 mm.

import { ringDesign } from './design.js';
import { isOwn } from './diff.js';
import { PLACES, PLAIN, findDetail, standardProfile } from './library.js';
import { applyOperation } from './ops.js';
import { buildOutline, resolveProfile } from './profile.js';

const UNIT = 1e6;
const nm = (value) => Math.round(value * UNIT);
const mm = (length) => length / UNIT;

/** The values from one to another, both included, a step at a time. */
function* walk(from, to, step) {
  const way = Math.sign(to - from);
  for (let value = from; (to - value) * way > 0; value += way * step) yield value;
  yield to;
}

/** The height of the inside and of the outside of an outline at x. @returns {[number, number]} */
export function spanAt({ count, points }, x) {
  let [low, high] = [Infinity, -Infinity];
  for (let k = 0; k < count; k += 1) {
    const next = (k + 1) % count;
    const [ax, ay, bx, by] = [points[2 * k], points[2 * k + 1], points[2 * next], points[2 * next + 1]];
    if (ax === bx || (ax - x) * (bx - x) > 0) continue;
    const y = ay + (by - ay) * ((x - ax) / (bx - ax));
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  return [low, high];
}

/**
 * What is built of the details of one ring: the edges first, then the middle, then the
 * surface, each at the largest size that fits.
 * @param {object} ring what a ring shows, as `ringDesign` gives it
 * @returns {{edges: object, middle: object, surface: object, strips: {from: number, to: number, bright: boolean}[], leftOff: {place: string, reason: 'ridge'|'side'|'narrow'|'room'|'thin'}[]}}
 *   Each choice at its final size, in millimetres, with its `depth`; a line in the middle also
 *   with `at`, its places from the middle of the band (left is negative), and `under`, the
 *   metal below it. `strips` cover the outside from left to right, bright or with the surface
 */
export function fitDetails(ring, library) {
  const { fits, side } = library.rules;
  const shape = resolveProfile(ring, library);
  const [width, beside] = [nm(shape.width), nm(fits.beside)];
  const leftOff = [];

  // What the band lacks for a choice. The side goes first: a wider band seldom has more of it.
  const lacking = ({ ridge, ...limits }) => {
    const under = (key) => limits[key] !== undefined && nm(shape[key]) < nm(limits[key]);
    if (ridge === false && shape.outside === 'ridge') return 'ridge';
    return under('side') ? 'side' : under('width') ? 'narrow' : under('thickness') ? 'thin' : null;
  };
  // Fills one place, from the size asked for down to the smallest. `build` gives what is built
  // at a size, or the reason why nothing is.
  const fill = (place, build) => {
    const wish = ring[place];
    const { type } = wish;
    if (type === PLAIN[place]) return { type };
    let answer = lacking(fits[place][type] ?? {});
    if (!answer && !build) return { ...wish };
    if (!answer) {
      const choice = findDetail(library, place, type);
      const isBeads = type === 'beads';
      const key = isBeads ? 'size' : 'width';
      for (const size of walk(nm(wish[key]), nm(choice[key].min), nm(choice[key].step))) {
        answer = build(size, choice, isBeads);
        if (typeof answer !== 'string') return { type, [key]: mm(size), ...answer };
      }
    }
    leftOff.push({ place, reason: answer });
    return { type: PLAIN[place] };
  };

  let outline;
  const plain = () => (outline ??= buildOutline(ring, 'rest', library));
  let free = width; // the free outside: what lies between the edge details
  const edges = fill('edges', (size, choice, isBeads) => {
    const reach = isBeads ? nm(choice.inset) + size / 2 + Math.round(choice.channel.rim * size) : size;
    if (width - 2 * reach < beside) return 'narrow';
    free = width - 2 * reach;
    if (isBeads) return { depth: mm(size / 2) };
    // The rounding of the inside corner does not change, so an edge stays clear of it.
    const stays = Math.max(nm(side.least), nm(plain().rounding[0] + library.rules.lines.clear));
    return { depth: mm(Math.min(nm(choice.depth), nm(shape.side) - stays)) };
  });

  let ends = [-free / 2, free / 2]; // the free outside, and where each line in it begins and ends
  const middle = fill('middle', (size, choice, isBeads) => {
    const half = isBeads ? Math.round(choice.channel.rim * size) : size / 2;
    const floor = isBeads ? Math.round(choice.channel.floor * size) : half;
    const [least, most] = isBeads ? [size / 2, size / 2] : [nm(choice.depth.min), nm(choice.depth.max)];
    const buildAt = (...places) => {
      const at = places.map((place) => Math.round((place - 0.5) * free));
      const lines = [-free / 2, ...at.flatMap((x) => [x - half, x + half]), free / 2];
      if (lines.some((x, k) => k % 2 === 1 && x - lines[k - 1] < beside)) return edges.type === 'none' ? 'narrow' : 'room';
      // There is least metal where the floor lies farthest from the middle.
      const [low, high] = spanAt(plain(), mm(Math.max(...at.map(Math.abs)) + floor));
      const metal = nm(high - low);
      const depth = Math.min(Math.max(size, least), most, metal - nm(fits.under));
      if (depth < least) return 'thin';
      ends = lines;
      return { depth: mm(depth), at: at.map(mm), under: mm(metal - depth) };
    };
    let built = buildAt(...(choice.places ?? [0.5]));
    // In the middle a groove has most room and most metal. Where it fits there, it moves
    // towards it as far as it must; where it does not, it has to be narrower.
    if (!choice.place || typeof built === 'string') return built;
    let place;
    for (place of walk(nm(ring.middle.place), UNIT / 2, nm(choice.place.step))) {
      built = buildAt(mm(place));
      if (typeof built !== 'string') break;
    }
    return { place: mm(place), ...built };
  });

  const surface = fill('surface');

  // What stays bright (D116). Between the borders lie, by turns, a line and a strip beside it:
  // the left edge, a strip, a line in the middle, a strip, the right edge.
  const all = surface.where === 'all';
  const isPattern = findDetail(library, 'surface', surface.type).shaped;
  const borders = [-width / 2, ...ends, width / 2];
  const isBright = (k) => {
    if (surface.type === 'polished') return true;
    if (k % 2 === 0) return !all || isPattern || (k === 0 || k === borders.length - 2 ? edges : middle).type === 'beads';
    if (all) return false;
    // The strips outside two grooves, and the narrower side beside one that is off the middle.
    if (middle.type === 'grooves') return k !== 3;
    return middle.type === 'groove' && (k === 1 ? middle.at[0] < 0 : middle.at[0] > 0);
  };
  const strips = [];
  for (let k = 0; k < borders.length - 1; k += 1) {
    const [from, to, bright] = [mm(borders[k]), mm(borders[k + 1]), isBright(k)];
    if (to === from) continue;
    if (strips.at(-1)?.bright === bright) strips.at(-1).to = to;
    else strips.push({ from, to, bright });
  }
  return { edges, middle, surface, strips, leftOff };
}

/** A ring with its details as they are built. */
export const builtOf = (ring, library) => ({ ...ring, ...fitDetails(ring, library) });

/** What one ring of a design shows, with its details as they are built. */
export const builtRing = (design, index, library) => builtOf(ringDesign(design, index), library);

/**
 * Which part of the outside a surface covers when it stops at the lines, as the words call it:
 * the part between the edges, or one side of a groove off the middle that is the only line.
 * Null where nothing beside the lines could stay bright, so that there is nothing to set (section 27).
 * @returns {'between'|'line'|null}
 */
export function innerPart({ edges, middle }) {
  if (edges.type !== PLAIN.edges || middle.type === 'grooves') return 'between';
  return middle.type === 'groove' && middle.place !== 0.5 ? 'line' : null;
}

/**
 * What the picture needs of one ring: what the geometry needs, with the details as they are
 * built and where the outside carries the surface.
 * @typedef {import('./profile.js').Ring & {edges: object, middle: object, surface: object, strips: {from: number, to: number, bright: boolean}[]}} PictureRing
 */

/**
 * @param {object} ring what a ring shows, as `ringDesign` gives it
 * @returns {PictureRing}
 */
export function pictureRing(ring, diameter, library) {
  const { profile, width, thickness } = ring;
  const { edges, middle, surface, strips } = fitDetails(ring, library);
  return { profile, width, thickness, diameter, edges, middle, surface, strips };
}

/**
 * What makes room for a choice: the smallest change of width or thickness, on the steps of
 * their sliders, with which it is built and all that is built now stays. A new width takes the
 * thickness along where that follows.
 * @param {0|1|null} ring the ring that changes; null for both, by their base: for ring A, and
 *   without costing ring B a detail
 * @param {'edges'|'middle'|'surface'} place
 * @param {object} value the whole choice, as the design holds it
 * @returns {{reason: string, change: {property: 'width'|'thickness', value: number} | null} | null}
 *   null when the choice fits, if need be smaller; no change where none helps
 */
export function makeRoom(design, ring, place, value, library) {
  const index = ring ?? 0;
  const set = (from, property, to) => (ring === null
    ? applyOperation(from, `set${property[0].toUpperCase()}${property.slice(1)}`, { [property]: to }, library)
    : applyOperation(from, 'overrideRing', { ring, property, value: to }, library)).design;
  const builtOn = (from, at) => {
    const built = builtRing(from, at, library);
    return PLACES.filter((one) => built[one].type !== PLAIN[one]);
  };

  const chosen = set(design, place, value);
  const present = builtRing(chosen, index, library);
  const missing = present.leftOff.find((detail) => detail.place === place);
  if (!missing) return null;

  // What has to be there afterwards, per ring. Of ring B's own the choice itself may cost it one.
  const wanted = [[index, [place, ...builtOn(design, index)]]];
  if (ring === null && design.rings.length > 1) {
    const theirs = [place, ...builtOn(design, 1)];
    wanted.push([1, builtOn(chosen, 1).filter((one) => theirs.includes(one))]);
  }
  // The smallest change in millimetres first; between equals the thickness.
  const tries = ['thickness', 'width'].flatMap((property) => {
    const { min, max, sliderStep } = library.rules[property];
    return Array.from(walk(nm(min), nm(max), nm(sliderStep)), (to) => ({ property, value: mm(to), by: Math.abs(to - nm(present[property])) }));
  }).sort((a, b) => a.by - b.by);
  const found = tries.find((change) => {
    const next = set(chosen, change.property, change.value);
    return wanted.every(([at, places]) => {
      const built = builtOn(next, at);
      return places.every((one) => built.includes(one));
    });
  });
  return { reason: missing.reason, change: found ? { property: found.property, value: found.value } : null };
}

/**
 * What the couple can do about a choice that has no room: `makeRoom`, with what its sentence and
 * its button need besides (core/describe.js).
 * @param {0|1|null} ring as in `makeRoom`
 * @returns {{reason: string, shape: boolean,
 *   change: {property: 'width'|'thickness', value: number, ring: 0|1|null, more: boolean} | null} | null}
 *   `ring` is the one ring of a pair that the change is for, null where it is for all there are;
 *   `more` says whether the band gets wider or thicker; `shape` whether another shape helps where
 *   no change does
 */
export function adviceOn(design, ring, place, value, library) {
  const room = makeRoom(design, ring, place, value, library);
  if (!room) return null;
  const { reason, change } = room;
  const shown = ringDesign(design, ring ?? 0);
  if (change) {
    const { property } = change;
    const one = design.rings.length > 1 ? ring ?? (isOwn(design, property) ? 0 : null) : null;
    return { reason, shape: false, change: { ...change, ring: one, more: change.value > shown[property] } };
  }
  const shape = library.profiles.some(({ id }) => {
    if (id === shown.profile.type) return false;
    const other = ring === null
      ? applyOperation(design, 'setProfile', { profile: id }, library)
      : applyOperation(design, 'overrideRing', { ring, property: 'profile', value: standardProfile(library, id) }, library);
    return makeRoom(other.design, ring, place, value, library)?.change !== null;
  });
  // An edge on a High dome that is too narrow for it: wider it has too little side, so it is the shape.
  return { reason: shape && place === 'edges' ? 'side' : reason, change, shape };
}

/**
 * What is left off on the rings, in the order edges, middle, surface; ring A before ring B.
 * @param {0|1|null} [only] one ring by itself, as on Each ring
 * @returns {{place: string, type: string, reason: string, ring: 0|1|null, advice: () => object}[]}
 *   `ring` is the one ring of a pair it is about, null where it is about all there are. `advice`
 *   is what `adviceOn` gives for it: a search, so only for what is shown
 */
export function leftOffs(design, library, only = null) {
  const lost = design.rings.flatMap((_, index) => {
    if (only !== null && index !== only) return [];
    const ring = builtRing(design, index, library);
    const wish = ringDesign(design, index);
    return ring.leftOff.map(({ place, reason }) => ({ place, reason, ring: index, value: wish[place] }));
  });
  const about = ({ place, value, reason, ring }, by, named) => ({
    place, type: value.type, reason, ring: named, advice: () => adviceOn(design, by, place, value, library),
  });
  return PLACES.flatMap((place) => {
    const here = lost.filter((one) => one.place === place);
    // The same choice on every ring is one thing to say.
    if (here.length > 0 && here.length === design.rings.length && here.every(({ value }) => value.type === here[0].value.type)) return [about(here[0], only, null)];
    return here.map((one) => about(one, only ?? (one.ring === 0 ? null : 1), one.ring));
  });
}
