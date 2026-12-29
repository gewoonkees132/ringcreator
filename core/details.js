// What fits (design document, sections 27, 28, 32 and 33). A design holds what the couple asked
// for. This module says what of it is built on their band, and which change of width or
// thickness makes room for the rest. Lengths are whole nanometres here, so that a limit that is
// met exactly is met (D141): in plain arithmetic the side of a Ridge of 6.5 × 2.5 mm lies a hair
// under its 0.6 mm.

import { ringDesign } from './design.js';
import { isOwn } from './diff.js';
import { PLACES, PLAIN, findDetail, isRaised, standardProfile } from './library.js';
import { applyOperation } from './ops.js';
import { buildOutline, resolveProfile } from './profile.js';

const UNIT = 1e6;
const nm = (value) => Math.round(value * UNIT);
const mm = (length) => length / UNIT;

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
 * surface, each at the largest size and as deep as was asked for, as far as that fits.
 * @param {object} ring what a ring shows, as `ringDesign` gives it
 * @returns {{edges: object, middle: object, surface: object, strips: {from: number, to: number, bright: boolean}[], stops: boolean, leftOff: {place: string, reason: 'ridge'|'side'|'narrow'|'room'|'thin'}[]}}
 *   Each choice as it is built, in millimetres, with its `depth`; a line in the middle also with
 *   `at`, its places from the middle of the band (left is negative), and `under`, the metal below
 *   it. The `depth` of a raised step is that of the outside between the edges, and it has `under` too:
 *   the metal left there at the foot of their walls, below hammering and sparkle where those come up to
 *   them. `strips` cover the outside from left to right, and `stops` is whether the two positions of "Where" give other ones (D156)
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
  // From the size asked for down to the smallest: `build` gives what is built, or why nothing is.
  const fill = (place, build, lack = null) => {
    const wish = ring[place];
    const { type } = wish;
    if (type === PLAIN[place]) return { type };
    let answer = lacking(fits[place][type] ?? {}) ?? lack;
    if (!answer && !build) return { ...wish };
    if (!answer) {
      const choice = findDetail(library, place, type);
      const isBeads = type === 'beads';
      const key = isBeads ? 'size' : 'width';
      for (const size of walk(nm(wish[key]), nm(choice[key].min), nm(choice[key].step))) {
        answer = build(size, choice, isBeads);
        if (typeof answer !== 'string') return { ...wish, [key]: mm(size), ...answer };
      }
    }
    leftOff.push({ place, reason: answer });
    return { type: PLAIN[place] };
  };

  let outline;
  const plain = () => (outline ??= buildOutline(ring, 'rest', library));
  /** The metal of the plain band, straight down, so far from its middle. Both curves take more of it the farther out that is. */
  const metalAt = (x) => {
    const [low, high] = spanAt(plain(), mm(x));
    return nm(high - low);
  };
  let free = width; // the free outside: what lies between the edge details
  const edges = fill('edges', (size, choice, isBeads) => {
    const reach = isBeads ? nm(choice.inset) + size / 2 + Math.round(choice.channel.rim * size) : size;
    if (width - 2 * reach < beside) return 'narrow';
    const { type, depth: wish } = ring.edges;
    if (isRaised(ring.edges)) {
      // Measured with the narrowest edge, so that the slider of the width changes neither whether it fits nor how deep it is (D213).
      const depth = Math.min(nm(wish), metalAt(width / 2 - nm(choice.width.min)) - nm(fits.under));
      if (depth < nm(choice.depth.min)) return 'thin';
      free = width - 2 * reach;
      return { depth: mm(depth), under: mm(metalAt(free / 2) - depth) };
    }
    free = width - 2 * reach;
    if (isBeads) return { depth: mm(size / 2) };
    // The rounding of the inside corner does not change, so an edge stays clear of it.
    const stays = Math.max(nm(side.least), nm(plain().rounding[0] + library.rules.lines.clear));
    // A lowered step goes deeper than it starts only as far as enough of the thickness stays (D224).
    const most = type === 'step' ? Math.max(nm(choice.depth.start), nm(shape.thickness) - nm(fits.under)) : Infinity;
    return { depth: mm(Math.min(nm(wish), nm(shape.side) - stays, most)) };
  });

  const lower = isRaised(edges) ? nm(edges.depth) : 0; // how much lower the outside between raised edges lies
  let ends = [-free / 2, free / 2]; // the free outside, and where each line in it begins and ends
  const middle = fill('middle', (size, choice, isBeads) => {
    const half = isBeads ? Math.round(choice.channel.rim * size) : size / 2;
    const floor = isBeads ? Math.round(choice.channel.floor * size) : half;
    const [least, most] = isBeads ? [size / 2, size / 2] : [nm(choice.depth.min), nm(ring.middle.depth)];
    const buildAt = (...places) => {
      const at = places.map((place) => Math.round((place - 0.5) * free));
      const lines = [-free / 2, ...at.flatMap((x) => [x - half, x + half]), free / 2];
      if (lines.some((x, k) => k % 2 === 1 && x - lines[k - 1] < beside)) return edges.type === 'none' ? 'narrow' : 'room';
      // There is least metal where the floor lies farthest from the middle.
      const metal = metalAt(Math.max(...at.map(Math.abs)) + floor) - lower;
      // Never deeper than it is wide.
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

  // What a surface leaves bright (D116). Between the borders lie, by turns, a line and a strip beside it:
  // the left edge, a strip, a line in the middle, a strip, the right edge.
  const borders = [-width / 2, ...ends, width / 2];
  const isBright = ({ type, where }, k, all = where === 'all') => {
    if (type === PLAIN.surface) return true;
    if (k % 2 === 0) return !all || findDetail(library, 'surface', type).shaped || (k === 0 || k === borders.length - 2 ? edges : middle).type === 'beads';
    if (all) return false;
    // The strips outside two grooves, and the narrower side beside one that is off the middle.
    if (middle.type === 'grooves') return k !== 3;
    return middle.type === 'groove' && (k === 1 ? middle.at[0] < 0 : middle.at[0] > 0);
  };

  let lack = null;
  let taken = 0; // how much of the metal at the foot of raised edges the pattern asked for takes
  const { depth: deepest } = findDetail(library, 'surface', ring.surface.type);
  if (isRaised(edges) && deepest) {
    // It takes metal off the lower outside once more, and as much is left under it, measured where it lies: up to the edges, and then
    // with the narrowest one, or only beside two grooves (D218).
    const reach = Math.max(...borders.slice(1).flatMap((x, k) => (isBright(ring.surface, k) ? [] : [Math.abs(borders[k]), Math.abs(x)])));
    const isAtEdges = reach === free / 2;
    const metal = metalAt(isAtEdges ? width / 2 - nm(findDetail(library, 'edges', edges.type).width.min) : reach) - lower;
    if (metal - nm(deepest) < nm(fits.under)) lack = 'thin';
    if (isAtEdges) taken = nm(deepest);
  }
  const surface = fill('surface', null, lack);
  if (surface.type !== PLAIN.surface && taken) edges.under = mm(nm(edges.under) - taken);

  const strips = [];
  let stops = false;
  for (let k = 0; k < borders.length - 1; k += 1) {
    const [from, to, bright] = [mm(borders[k]), mm(borders[k + 1]), isBright(surface, k)];
    if (to === from) continue;
    stops ||= isBright(surface, k, false) !== isBright(surface, k, true);
    if (strips.at(-1)?.bright === bright) strips.at(-1).to = to;
    else strips.push({ from, to, bright });
  }
  return { edges, middle, surface, strips, stops, leftOff };
}

/** A ring with its details as they are built. `wish` is the ring as it was given, with what was asked for. */
export const builtOf = (ring, library) => ({ ...ring, ...fitDetails(ring, library), wish: ring });

/** The same for one ring of a design. */
export const builtRing = (design, index, library) => builtOf(ringDesign(design, index), library);

/**
 * What the first position of "Where" covers: the part between the edges, one side of the line or both (section 27).
 * Null where the two positions give the same ring: there is no switch then, and no word about it (D156).
 * @param {object} built what `builtOf` gives
 */
export function innerPart({ edges, middle, stops }) {
  if (!stops) return null;
  if (edges.type !== PLAIN.edges || middle.type === 'grooves') return 'between';
  return middle.place === 0.5 ? 'sides' : 'line';
}

/**
 * What the picture needs of one ring: the details as they are built, and where the surface lies.
 * @typedef {import('./profile.js').Ring & {edges: object, middle: object, surface: object, strips: {from: number, to: number, bright: boolean}[]}} PictureRing
 */

/** @returns {PictureRing} */
export function pictureRing(ring, diameter, library) {
  const { profile, width, thickness } = ring;
  const { edges, middle, surface, strips } = fitDetails(ring, library);
  return { profile, width, thickness, diameter, edges, middle, surface, strips };
}

const changed = (design, ring, property, value, library) => (ring === null
  ? applyOperation(design, `set${property[0].toUpperCase()}${property.slice(1)}`, { [property]: value }, library)
  : applyOperation(design, 'overrideRing', { ring, property, value }, library)).design;

/**
 * What makes room for a choice: the smallest change of width or thickness, on the steps of
 * their sliders, with which it is built and all that is built now stays. A new width takes the
 * thickness along where that follows.
 * @param {0|1|null} ring the ring that changes; null for both, without costing ring B a detail
 * @param {object} value the whole choice, as the design holds it
 * @returns {{reason: string, change: {property: 'width'|'thickness', value: number} | null} | null}
 *   null when the choice fits, if need be smaller; no change where none helps
 */
export function makeRoom(design, ring, place, value, library) {
  const index = ring ?? 0;
  // What is built on the rings that change, as "0.edges".
  const builtIn = (from) => (ring === null ? design.rings.map((_, at) => at) : [ring]).flatMap((at) => {
    const built = builtRing(from, at, library);
    return PLACES.filter((one) => built[one].type !== PLAIN[one]).map((one) => `${at}.${one}`);
  });

  const chosen = changed(design, ring, place, value, library);
  const present = builtRing(chosen, index, library);
  const missing = present.leftOff.find((detail) => detail.place === place);
  if (!missing) return null;

  // What has to be there afterwards. The choice itself may cost ring B one of its own.
  const now = builtIn(chosen);
  const wanted = [`${index}.${place}`, `1.${place}`, ...builtIn(design)].filter((one) => one.startsWith(index) || now.includes(one));
  // The smallest change in millimetres first; between equals the thickness.
  const tries = ['thickness', 'width'].flatMap((property) => {
    const { min, max, sliderStep } = library.rules[property];
    return Array.from(walk(nm(min), nm(max), nm(sliderStep)), (to) => ({ property, value: mm(to), by: Math.abs(to - nm(present[property])) }));
  }).sort((a, b) => a.by - b.by);
  const found = tries.find((change) => {
    const built = builtIn(changed(chosen, ring, change.property, change.value, library));
    return wanted.every((one) => built.includes(one));
  });
  return { reason: missing.reason, change: found ? { property: found.property, value: found.value } : null };
}

/**
 * What `makeRoom` found, with what core/describe.js needs to say it: the one ring of a pair that
 * the change is for, whether it is `more`, and where no change helps, whether another shape does.
 * `lacks` is the measure the band has too little of, and `limit` the least it asks for: that of a change
 * to more, or else that of the rule. It is null where the rule has none or the band has that much already:
 * how much metal there has to be hangs on the shape and on what else is on the band.
 */
export function adviceOn(design, ring, place, value, library) {
  const room = makeRoom(design, ring, place, value, library);
  if (!room) return null;
  const { reason, change } = room;
  const shown = ringDesign(design, ring ?? 0);
  const lacks = reason === 'thin' ? 'thickness' : 'width';
  const rule = library.rules.fits[place][value.type][lacks] ?? null;
  const limit = lacks === 'thickness' && shown.thickness >= rule ? null : rule;
  if (change) {
    const { property } = change;
    const one = design.rings.length > 1 ? ring ?? (isOwn(design, property) ? 0 : null) : null;
    const more = change.value > shown[property];
    return { reason, shape: false, change: { ...change, ring: one, more }, ...(more ? { lacks: property, limit: change.value } : { lacks, limit }) };
  }
  const shape = library.profiles.some(({ id }) => {
    if (id === shown.profile.type) return false;
    const other = changed(design, ring, 'profile', ring === null ? id : standardProfile(library, id), library);
    return makeRoom(other, ring, place, value, library)?.change !== null;
  });
  // A High dome that is too narrow for an edge has too little side once it is wider.
  return { reason: shape && place === 'edges' && reason === 'narrow' ? 'side' : reason, change, shape, lacks, limit };
}

/**
 * What is left off, by place and by ring; the same choice on every ring is one, with null for its ring.
 * @param {0|1|null} [only] one ring by itself, as on Each ring
 * @returns {{place: string, type: string, level?: string, reason: string, ring: 0|1|null, advice: () => object}[]}
 */
export function leftOffs(design, library, only = null) {
  const lost = design.rings.flatMap((_, ring) => {
    const wish = ringDesign(design, ring);
    return (only ?? ring) !== ring ? [] : builtRing(design, ring, library).leftOff.map(({ place, reason }) => ({
      place, type: wish[place].type, level: wish[place].level, reason, ring, advice: () => adviceOn(design, only ?? (ring || null), place, wish[place], library),
    }));
  });
  return PLACES.flatMap((place) => {
    const here = lost.filter((one) => one.place === place);
    return here.length === design.rings.length && here.every(({ type, level }) => type === here[0].type && level === here[0].level) ? [{ ...here[0], ring: null }] : here;
  });
}
