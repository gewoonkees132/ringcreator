// The named operations (design document, sections 15 and 32): the only way a design changes (D25).
// Each is a pure function of a design, its arguments and the library, and returns the new
// design in normal form with notes on what it corrected. The interface, undo, the tests and
// a later AI tool all go through applyOperation.
//
// A value that cannot be made is never stored: the operation moves it to the nearest
// possible one and says so in a note (D91). An argument of the wrong kind (a width that is
// no number, a metal that does not exist) is a mistake of the caller and throws.

import {
  composeDesign, nearestAverage, ringDesign, sameValue, startValues, stopsFollowing, writeDesign,
} from './design.js';
import { MAX_RINGS, OWN_KEYS, bareName, cutName, idsOf, isNumber, limitsOf, onStep, toStep } from './fields.js';
import { PLACES, PROFILE_PARTS, findDetail, settingsOf, standardProfile } from './library.js';
import { suggestThickness } from './suggest.js';

/**
 * The operations as data: name, arguments and one line on what each does. The interface,
 * the tests and a later tool list are made from it (section 21).
 */
export const OPERATIONS = [
  {
    name: 'startFrom',
    description: 'Sets shape, width, thickness, metal, edges, middle and surface from a starting design, and removes what differed between the rings. Sizes, names and the number of rings stay.',
    arguments: [{ name: 'design', type: 'design id', description: 'A starting design of the library.' }],
  },
  {
    name: 'setRingCount',
    description: 'Makes the design one ring or a pair. To one ring: ring B goes. To a pair: adds a ring B equal to ring A.',
    arguments: [
      { name: 'count', type: '1 or 2', description: 'The number of rings.' },
      { name: 'size', type: 'size', optional: true, description: 'With 2: ring B\'s size as { diameter, method }. Otherwise the larger average size, not measured.' },
      { name: 'name', type: 'text', optional: true, description: 'With 2: ring B\'s name.' },
    ],
  },
  {
    name: 'setProfile',
    description: 'Sets the shape of both rings, at its standard fine-tuning. The shape the design already has changes nothing.',
    arguments: [{ name: 'profile', type: 'shape id', description: 'A shape of the library.' }],
  },
  {
    name: 'tuneProfile',
    description: 'Changes the fine-tuning of the shape, within the ranges of that shape.',
    arguments: [
      { name: 'dome', type: 'proportion', optional: true, description: 'Height of the outside curve, or of the ridge, as a share of the thickness.' },
      { name: 'inside', type: 'proportion', optional: true, description: 'Rise of the inside curve as a share of the thickness.' },
      { name: 'edge', type: 'proportion', optional: true, description: 'Rounding of the edges, from 0 to 1.' },
    ],
  },
  { name: 'resetProfile', description: 'Puts the shape back at its standard fine-tuning.', arguments: [] },
  {
    name: 'setWidth',
    description: 'Sets the width of both rings. The thickness follows while it has not been set by hand.',
    arguments: [{ name: 'width', type: 'millimetres', description: 'The width of the band.' }],
  },
  {
    name: 'setThickness',
    description: 'Sets the thickness of both rings by hand, which stops it from following the suggestion.',
    arguments: [{ name: 'thickness', type: 'millimetres', description: 'The thickness of the band at its centre.' }],
  },
  {
    name: 'followThickness',
    description: 'Sets the thickness to the suggestion for the shape, the width and the edges, and lets it follow again where the rings allow it.',
    arguments: [],
  },
  { name: 'setMetal', description: 'Sets the metal of both rings.', arguments: [{ name: 'metal', type: 'metal id', description: 'A metal of the library.' }] },
  {
    name: 'setEdges',
    description: 'Sets what runs along both edges of the outside, for both rings.',
    arguments: [{ name: 'edges', type: 'edges', description: 'One whole value: { type: "none" }, { type: "beads", size }, { type: "bevel", width, depth } or { type: "step", level, width, depth }, in millimetres; level is "lowered" or "raised".' }],
  },
  {
    name: 'setMiddle',
    description: 'Sets what runs round the middle of the outside, for both rings.',
    arguments: [{ name: 'middle', type: 'middle', description: 'One whole value: { type: "none" }, { type: "groove", width, depth, place }, { type: "grooves", width, depth } or { type: "beads", size }, in millimetres; place is a share of the free outside.' }],
  },
  {
    name: 'setSurface',
    description: 'Sets the surface of the outside, for both rings.',
    arguments: [{ name: 'surface', type: 'surface', description: 'One whole value: { type: "polished" }, or a surface of the library as { type, where }; brushed also has a direction and hammered a size, before where.' }],
  },
  {
    name: 'setSize',
    description: 'Sets the size of one ring and how it was found.',
    arguments: [
      { name: 'ring', type: '0 or 1', description: 'Ring A is 0, ring B is 1.' },
      { name: 'diameter', type: 'millimetres', description: 'The smallest inside diameter.' },
      { name: 'method', type: 'method id', description: 'How the size was found; "average" for a size that is not measured.' },
    ],
  },
  {
    name: 'setName',
    description: 'Sets or clears the name of one ring\'s wearer.',
    arguments: [
      { name: 'ring', type: '0 or 1', description: 'Ring A is 0, ring B is 1.' },
      { name: 'name', type: 'text', optional: true, description: 'The name; empty or left out to clear it.' },
    ],
  },
  {
    name: 'overrideRing',
    description: 'Sets shape, width, thickness, metal, edges, middle or surface for one ring and leaves the other ring as it shows.',
    arguments: [
      { name: 'ring', type: '0 or 1', description: 'Ring A is 0, ring B is 1.' },
      { name: 'property', type: 'property', description: 'One of profile, width, thickness, metal, edges, middle, surface.' },
      { name: 'value', type: 'value', description: 'Millimetres, an id, a whole shape as { type, dome, inside, edge }, or whole edges, middle or surface as the operation that sets them for both rings takes.' },
    ],
  },
  {
    name: 'linkRing',
    description: 'Gives one ring the other ring\'s value for a property, so the two are the same again.',
    arguments: [
      { name: 'ring', type: '0 or 1', description: 'The ring that changes: ring A is 0, ring B is 1.' },
      { name: 'property', type: 'property', description: 'One of profile, width, thickness, metal, edges, middle, surface; or details, for the last three together.' },
    ],
  },
];

// ── Working on a design ─────────────────────────────────────────────────────

/** A loose copy of a design to work on; composeDesign writes it back in normal form. */
function draftOf(design) {
  return {
    base: { ...design.base, profile: { ...design.base.profile } },
    rings: design.rings.map((ring) => ({ size: { ...ring.size }, name: ring.name, own: { ...(ring.own ?? {}) } })),
  };
}

/** Drops what ring B has of its own that equals the base, as the normal form does. */
function settle(draft) {
  const ringB = draft.rings[1];
  if (!ringB) return;
  for (const key of OWN_KEYS) {
    if (ringB.own[key] !== undefined && sameValue(ringB.own[key], draft.base[key])) delete ringB.own[key];
  }
}

/** The result of an operation. A design that reads the same is the very same design. */
function result(design, draft, notes) {
  const next = composeDesign(draft);
  return { design: writeDesign(next) === writeDesign(design) ? design : next, notes };
}

const unchanged = (design, notes) => ({ design, notes });

/** The suggested thickness for the base: its shape and width, and the edges that are chosen (D213). */
const suggestionFor = ({ profile, width, edges }, library) => suggestThickness(profile.type, width, library, edges);

/** "Thickness follows if it should": while it follows, the base thickness is the suggestion. */
function follow(draft, library) {
  if (draft.base.thicknessFollows) draft.base.thickness = suggestionFor(draft.base, library);
}

// ── Arguments ───────────────────────────────────────────────────────────────

/** A note, with the ring it is about when the change was one ring's. */
const noteOf = (code, property, value, ring) => (ring === undefined ? { code, property, value } : { code, ring, property, value });

/**
 * A number on its step and within its range. Beyond an end it moves there, with a note.
 * @param {{min: number, max: number, step: number}} limits
 * @param {string} code the first half of the note's code: `width` gives `width-min` and `width-max`
 */
function numberOf(value, limits, code, property, notes, ring) {
  if (!isNumber(value)) throw new TypeError(`${property} must be a number, not ${JSON.stringify(value)}`);
  const stepped = toStep(value, limits.step);
  const cleaned = onStep(value, limits);
  if (stepped < limits.min) notes.push(noteOf(`${code}-min`, property, cleaned, ring));
  else if (stepped > limits.max) notes.push(noteOf(`${code}-max`, property, cleaned, ring));
  return cleaned;
}

function idOf(value, key, library) {
  if (!idsOf(key, library).includes(value)) throw new RangeError(`Unknown ${key}: ${JSON.stringify(value)}`);
  return value;
}

function ringOf(design, ring) {
  if (!Number.isInteger(ring) || ring < 0 || ring >= design.rings.length) throw new RangeError(`There is no ring ${JSON.stringify(ring)} in this design`);
  return ring;
}

function propertyOf(property) {
  if (!OWN_KEYS.includes(property)) throw new RangeError(`Unknown property: ${JSON.stringify(property)}`);
  return property;
}

/** A whole shape, kept within the ranges of its type. */
function profileOf(value, library, notes, ring) {
  if (typeof value !== 'object' || value === null) throw new TypeError(`A shape must be { type, dome, inside, edge }, not ${JSON.stringify(value)}`);
  const profile = { type: idOf(value.type, 'profile', library) };
  for (const part of PROFILE_PARTS) profile[part] = numberOf(value[part], limitsOf(part, library, profile.type), 'tuning', part, notes, ring);
  return profile;
}

/**
 * A whole choice for one of the three places, with everything it can be set to; whatever
 * else the value holds is no part of it. A number is kept within the range of its slider.
 */
function detailOf(value, place, library, notes, ring) {
  if (typeof value !== 'object' || value === null) throw new TypeError(`A value for ${place} must be { type, … }, not ${JSON.stringify(value)}`);
  const choice = findDetail(library, place, value.type);
  if (!choice) throw new RangeError(`Unknown choice for ${place}: ${JSON.stringify(value.type)}`);
  const detail = { type: choice.id };
  for (const key of settingsOf(choice)) {
    const setting = choice[key];
    if (!setting.options) detail[key] = numberOf(value[key], setting, place, key, notes, ring);
    else if (setting.options.includes(value[key])) detail[key] = value[key];
    else throw new RangeError(`Unknown ${key} for ${place}: ${JSON.stringify(value[key])}`);
  }
  return detail;
}

function sizeOf(diameter, method, library, notes, ring) {
  idOf(method, 'method', library);
  let cleaned = numberOf(diameter, limitsOf('diameter', library), 'size', 'size', notes, ring);
  // A size that is not measured is one of the average sizes.
  if (method === 'average' && !library.sizes.average.includes(cleaned)) {
    cleaned = nearestAverage(cleaned, library);
    notes.push(noteOf('average-moved', 'size', cleaned, ring));
  }
  return { diameter: cleaned, method };
}

function nameOf(name, library, notes, ring) {
  if (name === undefined || name === null) return undefined;
  if (typeof name !== 'string') throw new TypeError(`A name must be text, not ${JSON.stringify(name)}`);
  const bare = bareName(name);
  if (bare === '') return undefined;
  const cut = cutName(bare, library);
  if (cut !== bare) notes.push(noteOf('name-cut', 'name', cut, ring));
  return cut;
}

/** One property's value for overrideRing, cleaned. */
function valueOf(property, value, library, notes, ring) {
  if (property === 'profile') return profileOf(value, library, notes, ring);
  if (property === 'width' || property === 'thickness') return numberOf(value, limitsOf(property, library), property, property, notes, ring);
  if (PLACES.includes(property)) return detailOf(value, property, library, notes, ring);
  return idOf(value, property, library);
}

// ── The operations ──────────────────────────────────────────────────────────

/** The base setter of one of the three places. The thickness does not follow it (section 32). */
const setterOf = (place) => (design, args, library) => {
  const notes = [];
  const draft = draftOf(design);
  draft.base[place] = detailOf(args[place], place, library, notes);
  return result(design, draft, notes);
};

const operations = {
  startFrom(design, { design: id }, library) {
    const start = startValues(library, id);
    if (!start) throw new RangeError(`Unknown starting design: ${JSON.stringify(id)}`);
    const draft = draftOf(design);
    draft.base = { ...start.base, thicknessFollows: true };
    draft.rings.forEach((ring, index) => { ring.own = index === 1 ? { ...start.own } : {}; });
    settle(draft);
    // On afterwards, unless ring B then has its own shape, width or thickness.
    draft.base.thicknessFollows = !(draft.rings[1] && stopsFollowing(draft.rings[1].own));
    return result(design, draft, []);
  },

  setRingCount(design, { count, size, name }, library) {
    if (count !== 1 && count !== MAX_RINGS) throw new RangeError(`A design has 1 or ${MAX_RINGS} rings, not ${JSON.stringify(count)}`);
    const notes = [];
    if (count === design.rings.length) return unchanged(design, notes);
    const draft = draftOf(design);
    if (count === 1) draft.rings.length = 1;
    else {
      draft.rings.push({
        size: size === undefined ? { diameter: library.sizes.average[1], method: 'average' } : sizeOf(size.diameter, size.method, library, notes, 1),
        name: nameOf(name, library, notes, 1),
        own: {},
      });
    }
    return result(design, draft, notes);
  },

  setProfile(design, { profile: id }, library) {
    idOf(id, 'profile', library);
    if (design.base.profile.type === id) return unchanged(design, []);
    const draft = draftOf(design);
    draft.base.profile = standardProfile(library, id);
    follow(draft, library);
    return result(design, draft, []);
  },

  tuneProfile(design, parts, library) {
    const notes = [];
    const draft = draftOf(design);
    for (const part of PROFILE_PARTS) {
      if (parts[part] === undefined) continue;
      draft.base.profile[part] = numberOf(parts[part], limitsOf(part, library, draft.base.profile.type), 'tuning', part, notes);
    }
    return result(design, draft, notes);
  },

  resetProfile(design, _, library) {
    const draft = draftOf(design);
    draft.base.profile = standardProfile(library, draft.base.profile.type);
    return result(design, draft, []);
  },

  setWidth(design, { width }, library) {
    const notes = [];
    const cleaned = numberOf(width, limitsOf('width', library), 'width', 'width', notes);
    if (cleaned === design.base.width) return unchanged(design, notes);
    const draft = draftOf(design);
    draft.base.width = cleaned;
    follow(draft, library);
    return result(design, draft, notes);
  },

  setThickness(design, { thickness }, library) {
    const notes = [];
    const cleaned = numberOf(thickness, limitsOf('thickness', library), 'thickness', 'thickness', notes);
    // The value the design already has changes nothing, the following included.
    if (cleaned === design.base.thickness) return unchanged(design, notes);
    const draft = draftOf(design);
    draft.base.thickness = cleaned;
    draft.base.thicknessFollows = false;
    return result(design, draft, notes);
  },

  followThickness(design, _, library) {
    const draft = draftOf(design);
    draft.base.thickness = suggestionFor(draft.base, library);
    settle(draft);
    // On, unless ring B, with the design back in normal form, still has its own shape, width or thickness.
    draft.base.thicknessFollows = !(draft.rings[1] && stopsFollowing(draft.rings[1].own));
    return result(design, draft, []);
  },

  setMetal(design, { metal }, library) {
    const draft = draftOf(design);
    draft.base.metal = idOf(metal, 'metal', library);
    return result(design, draft, []);
  },

  setEdges: setterOf('edges'),
  setMiddle: setterOf('middle'),
  setSurface: setterOf('surface'),

  setSize(design, { ring, diameter, method }, library) {
    const notes = [];
    const draft = draftOf(design);
    draft.rings[ringOf(design, ring)].size = sizeOf(diameter, method, library, notes, ring);
    return result(design, draft, notes);
  },

  setName(design, { ring, name }, library) {
    const notes = [];
    const draft = draftOf(design);
    draft.rings[ringOf(design, ring)].name = nameOf(name, library, notes, ring);
    return result(design, draft, notes);
  },

  overrideRing(design, { ring, property, value }, library) {
    ringOf(design, ring);
    propertyOf(property);
    const notes = [];
    // With one ring it does what the base setters do; a shape is setProfile, then tuneProfile.
    if (design.rings.length === 1) {
      if (property === 'profile') {
        const { type } = profileOf(value, library, [], undefined);
        const shaped = operations.setProfile(design, { profile: type }, library);
        const tuned = operations.tuneProfile(shaped.design, { dome: value.dome, inside: value.inside, edge: value.edge }, library);
        return { design: tuned.design, notes: [...shaped.notes, ...tuned.notes] };
      }
      const setter = { width: 'setWidth', thickness: 'setThickness', metal: 'setMetal', edges: 'setEdges', middle: 'setMiddle', surface: 'setSurface' }[property];
      return operations[setter](design, { [property]: value }, library);
    }

    const cleaned = valueOf(property, value, library, notes, ring);
    // The value the ring already shows changes nothing, the following included.
    if (sameValue(ringDesign(design, ring)[property], cleaned)) return unchanged(design, notes);
    const draft = draftOf(design);
    const ringB = draft.rings[1];
    if (ring === 1) ringB.own[property] = cleaned;
    else {
      // Ring A: the base takes the value, and ring B keeps the old one unless it has its own.
      if (ringB.own[property] === undefined) ringB.own[property] = draft.base[property];
      draft.base[property] = cleaned;
    }
    settle(draft);
    if (property === 'thickness') draft.base.thicknessFollows = false;
    else if ((property === 'profile' || property === 'width') && (ringB.own.profile !== undefined || ringB.own.width !== undefined)) {
      draft.base.thicknessFollows = false;
    }
    return result(design, draft, notes);
  },

  linkRing(design, { ring, property }) {
    ringOf(design, ring);
    const properties = property === 'details' ? PLACES : [propertyOf(property)];
    if (design.rings.length === 1) return unchanged(design, []);
    const draft = draftOf(design);
    const ringB = draft.rings[1];
    // Ring B gives up its own value; ring A takes ring B's, which is then no longer its own.
    for (const key of properties) {
      if (ring === 0 && ringB.own[key] !== undefined) draft.base[key] = ringB.own[key];
      delete ringB.own[key];
    }
    return result(design, draft, []);
  },
};

/**
 * Applies a named operation.
 * @param {object} design a design in normal form
 * @param {string} name one of OPERATIONS
 * @param {object} [args] its arguments by name
 * @returns {{design: object, notes: {code: string, property: string, value: *, ring?: number}[]}}
 *   The new design, or the very same one when nothing changed. A note says that a value was
 *   moved to the nearest one that can be made: `width-min`, `width-max`, `thickness-min`,
 *   `thickness-max`, `size-min`, `size-max`, `average-moved`, `tuning-min`, `tuning-max`, `name-cut`;
 *   `edges-min` to `surface-max`, with the setting that moved (size, width, depth, place) as the property.
 */
export function applyOperation(design, name, args, library) {
  if (!Object.hasOwn(operations, name)) throw new RangeError(`Unknown operation: ${name}`);
  return operations[name](design, args ?? {}, library);
}

/**
 * The starting design a design still is: the id of the card that shows as chosen (section
 * 3.1), or null. A design is one for as long as it has that card's shape at its standard
 * fine-tuning, its widths, thickness, metal, edges, middle and surface; with one ring, ring A
 * alone is compared.
 * @returns {string | null}
 */
export function startingDesignOf(design, library) {
  const shown = design.rings.map((_, index) => ringDesign(design, index));
  for (const { id } of library.designs.designs) {
    const start = startValues(library, id);
    const wanted = [start.base, { ...start.base, ...start.own }];
    const same = shown.every((ring, index) => OWN_KEYS.every((key) => sameValue(ring[key], wanted[index][key])));
    if (same) return id;
  }
  return null;
}
