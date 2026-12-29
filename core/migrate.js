// Old designs keep working (design document, section 14). Every version has an upgrade
// step to the next, and a step is never removed. A step gets a document as it came in,
// before the cleaner has seen it, so it reads with care and never assumes a field: what it
// does not know it leaves for the cleaner, which corrects it. It never throws.
// test/fixtures/ holds a stored example of every version.
//
// What an upgrade writes is fixed for good, so nothing here comes from the library: a start
// value that is tuned later must not change the rings of an old link.

import { VERSION } from './fields.js';

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

// ── From version 1 to version 2 (section 32) ────────────────────────────────

/**
 * The surface for a finish of version 1, which knew two. Anything else gives null: no value
 * of version 2 either, so that the cleaner corrects it, as version 1 did.
 */
function surfaceOf(finish) {
  if (finish === 'polished') return { type: 'polished' };
  if (finish === 'matte') return { type: 'matte', where: 'between' };
  return null;
}

/**
 * Values of version 1, of the base or of one ring's own, with `surface` for `finish`. What
 * they hold under a name that is new in version 2 goes: version 1 dropped it as unknown.
 */
function withSurface({ finish, edges, middle, surface, ...values }) {
  return finish === undefined ? values : { ...values, surface: surfaceOf(finish) };
}

/** `details`, always empty in version 1, goes, and the edges and the middle are plain. */
function baseOf({ details, ...base }) {
  return { ...withSurface(base), edges: { type: 'none' }, middle: { type: 'none' } };
}

/** A document with `change` made to the values of its base and to those of each ring's own; the base can have a change of its own. */
const inAll = (document, change, changeBase = change) => ({
  ...document,
  base: isObject(document.base) ? changeBase(document.base) : document.base,
  rings: Array.isArray(document.rings) ? document.rings.map((ring) => (isObject(ring) && isObject(ring.own) ? { ...ring, own: change(ring.own) } : ring)) : document.rings,
});

// ── From version 2 to version 3 (section 32, D216) ──────────────────────────

/** Whether a value for the edges is a step. */
const isStep = (edges) => isObject(edges) && edges.type === 'step';
const lowered = ({ type, level, ...settings }) => ({ type, level: 'lowered', ...settings });

/**
 * Values of version 2, of the base or of one ring's own: every step was a lowered one. A level that
 * stands there says nothing, because version 2 dropped it as unknown.
 */
const withLevel = (values) => (isStep(values.edges) ? { ...values, edges: lowered(values.edges) } : values);

// ── From version 3 to version 4 (section 32, D223) ──────────────────────────

/** How deep version 3 made them, by place and choice. A groove was as deep as it is wide and at most this, which is what this gives today. */
const DEPTHS = { edges: new Map([['bevel', 0.6], ['step', 0.35]]), middle: new Map([['groove', 0.5], ['grooves', 0.5]]) };
/** What a place holds, with the depth it had; anything without one as it is. */
const deepened = (place, value) => (isObject(value) && DEPTHS[place].has(value.type) ? { ...value, depth: DEPTHS[place].get(value.type) } : value);

/** Values of version 3, of the base or of one ring's own. A depth that stands there says nothing, because version 3 dropped it as unknown. */
const withDepths = (values) => ({ ...values, ...Object.fromEntries(Object.keys(DEPTHS).filter((place) => place in values).map((place) => [place, deepened(place, values[place])])) });

/** UPGRADES[n] turns a document of version n into the same design at version n + 1. */
export const UPGRADES = {
  1: (document) => inAll(document, withSurface, baseOf),
  2: (document) => inAll(document, withLevel),
  3: (document) => inAll(document, withDepths),
};

/**
 * Upgrades a document one step at a time.
 * @param {{version: number}} document
 * @returns the document at the target version; the one given is left as it was
 */
export function upgradeDesign(document, target = VERSION, upgrades = UPGRADES) {
  let upgraded = document;
  while (upgraded.version < target) {
    const step = upgrades[upgraded.version];
    if (!step) throw new Error(`There is no upgrade step from version ${upgraded.version}`);
    upgraded = { ...step(upgraded), version: upgraded.version + 1 };
  }
  return upgraded;
}

// ── The undo steps in the browser ───────────────────────────────────────────

/**
 * A step of a saved history, with the names and values of today. The history keeps the
 * operation of every step, and an operation of version 1 is no operation now: without this
 * an old history is cut off at the first change of the finish (section 32). A step says
 * nothing of its version, so it goes by the names, which mean the same thing for good: a step
 * along the edges that names no level is one of version 2, and what names no depth is older
 * than version 4.
 * @param {unknown} step as it was saved, whatever it is
 * @returns the very same step when there is nothing to upgrade
 */
export function upgradeStep(step) {
  if (!isObject(step)) return step;
  const { operation, args } = step;
  if (operation === 'setFinish') {
    if (!isObject(args)) return { ...step, operation: 'setSurface' };
    const { finish, ...others } = args;
    return { ...step, operation: 'setSurface', args: { ...others, surface: surfaceOf(finish) } };
  }
  if ((operation === 'overrideRing' || operation === 'linkRing') && isObject(args) && args.property === 'finish') {
    return { ...step, args: { ...args, property: 'surface', ...('value' in args ? { value: surfaceOf(args.value) } : {}) } };
  }
  // The place a step makes a choice for, and the name of the argument that holds it.
  if (!isObject(args)) return step;
  const place = operation === 'setEdges' ? 'edges' : operation === 'setMiddle' ? 'middle' : operation === 'overrideRing' ? args.property : null;
  if (typeof place !== 'string' || !Object.hasOwn(DEPTHS, place)) return step;
  const key = operation === 'overrideRing' ? 'value' : place;
  let value = args[key];
  if (place === 'edges' && isStep(value) && value.level === undefined) value = lowered(value);
  if (value?.depth === undefined) value = deepened(place, value);
  return value === args[key] ? step : { ...step, args: { ...args, [key]: value } };
}
