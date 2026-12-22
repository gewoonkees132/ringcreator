// The design document: its normal form and its cleaner (design document, section 14).
//
// One JSON document describes a design completely. The base is ring A's design; ring B
// shares it wherever it has no value of its own (D102). In normal form the same design
// always gives the same text, byte for byte.

import {
  SCHEMA, VERSION, MAX_RINGS, OWN_KEYS, FOLLOW_KEYS, bareName, cutName, idsOf, isNumber, limitsOf, onStep,
} from './fields.js';
import { PROFILE_PARTS, defaultDesign, findDesign, standardProfile } from './library.js';
import { upgradeDesign } from './migrate.js';

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const copyProfile = (profile) => ({ type: profile.type, dome: profile.dome, inside: profile.inside, edge: profile.edge });
const copyValue = (value) => (isObject(value) ? copyProfile(value) : value);

function deepFreeze(value) {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

/**
 * Whether two values of one property are the same: numbers and ids when they are equal,
 * a shape when its type and all three proportions are.
 */
export function sameValue(a, b) {
  if (isObject(a) && isObject(b)) return a.type === b.type && PROFILE_PARTS.every((part) => a[part] === b[part]);
  return a === b;
}

/** Whether ring B has a shape, width or thickness of its own, which stops the thickness from following. */
export function stopsFollowing(own) {
  return FOLLOW_KEYS.some((key) => own?.[key] !== undefined);
}

/**
 * Writes a design down in normal form: keys in the order of section 14, own values on
 * ring B only and never equal to the base, an empty `own` and an empty name left out.
 * The values themselves must already be clean. The result cannot be changed.
 * @param {{base: object, rings: object[]}} parts
 */
export function composeDesign({ base, rings }) {
  const cleanBase = {
    profile: copyProfile(base.profile),
    width: base.width,
    thickness: base.thickness,
    thicknessFollows: base.thicknessFollows,
    metal: base.metal,
    finish: base.finish,
    details: [],
  };
  const cleanRings = rings.map((ring, index) => {
    const out = { size: { diameter: ring.size.diameter, method: ring.size.method } };
    if (ring.name) out.name = ring.name;
    if (index === 1) {
      const own = {};
      for (const key of OWN_KEYS) {
        const value = ring.own?.[key];
        if (value !== undefined && !sameValue(value, cleanBase[key])) own[key] = copyValue(value);
      }
      if (Object.keys(own).length > 0) out.own = own;
    }
    return out;
  });
  return deepFreeze({ schema: SCHEMA, version: VERSION, base: cleanBase, rings: cleanRings });
}

/**
 * What a starting design sets: the base values, and what ring B gets of its own.
 * @returns {{base: object, own: object} | undefined} undefined for an unknown id
 */
export function startValues(library, designId) {
  const start = findDesign(library, designId);
  if (!start) return undefined;
  const base = {
    profile: standardProfile(library, start.profile),
    width: start.width,
    thickness: start.thickness,
    metal: start.metal,
    finish: start.finish,
  };
  const own = {};
  for (const key of OWN_KEYS) {
    if (start.own?.[key] === undefined) continue;
    own[key] = key === 'profile' ? standardProfile(library, start.own.profile) : start.own[key];
  }
  return { base, own };
}

/**
 * The design a first visit starts with: the default starting design, each ring at its
 * average size, the thickness following.
 * @param {1|2} [ringCount]
 */
export function firstDesign(library, ringCount = MAX_RINGS) {
  const { base, own } = startValues(library, defaultDesign(library).id);
  const rings = library.sizes.average.slice(0, ringCount).map((diameter, index) => ({
    size: { diameter, method: 'average' },
    own: index === 1 ? own : {},
  }));
  const follows = !(rings.length > 1 && stopsFollowing(own));
  return composeDesign({ base: { ...base, thicknessFollows: follows }, rings });
}

/**
 * What one ring shows: the base, with ring B's own values over it.
 * @param {number} index 0 for ring A, 1 for ring B
 * @returns {{profile: object, width: number, thickness: number, metal: string, finish: string}}
 */
export function ringDesign(design, index) {
  const own = design.rings[index].own ?? {};
  const shown = {};
  for (const key of OWN_KEYS) shown[key] = copyValue(own[key] ?? design.base[key]);
  return shown;
}

/** The nearer of the average sizes; from the middle, the larger. */
export function nearestAverage(diameter, library) {
  const averages = library.sizes.average;
  let nearest = averages[0];
  for (const average of averages) {
    if (Math.abs(average - diameter) <= Math.abs(nearest - diameter)) nearest = average;
  }
  return nearest;
}

/** The text of a design in normal form. The same design gives the same text. */
export function writeDesign(design) {
  return JSON.stringify(design);
}

/** Reads the text of a design and cleans it. Text that is not JSON is damaged. */
export function readDesign(text, library) {
  if (typeof text !== 'string') return { status: 'damaged' };
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { status: 'damaged' };
  }
  return normaliseDesign(parsed, library);
}

/** Whether the cleaner changed the design itself, which the visitor is told (section 8). */
export function isCorrected(result) {
  return result.status === 'ok' && result.notes.some((note) => note.kind === 'correction');
}

/**
 * The one cleaner, for every document that comes in from a link or from the browser.
 *
 * @param {unknown} input
 * @returns {{status: 'damaged'} | {status: 'newer'} | {status: 'ok', design: object, notes: {kind: 'correction'|'tidying', code: string, path: string}[]}}
 *   A correction means the design differs from what came in; tidying means the same
 *   design written down the normal way. Codes of a correction: `default` (something
 *   unknown, missing or of the wrong type), `moved` (into its range or onto its step),
 *   `name-cut`, `ring-dropped`, `details-emptied`, `own-dropped`, `average-moved`. Of
 *   tidying: `key-dropped`, `own-folded`, `own-equal`, `name-empty`,
 *   `name-bared`, `follows-off`, `upgraded`.
 */
export function normaliseDesign(input, library) {
  if (!isObject(input) || input.schema !== SCHEMA || !Number.isInteger(input.version) || input.version < 1) {
    return { status: 'damaged' };
  }
  if (input.version > VERSION) return { status: 'newer' };

  const notes = [];
  const note = (kind, code, path) => notes.push({ kind, code, path });
  const correction = (code, path) => note('correction', code, path);
  const tidying = (code, path) => note('tidying', code, path);
  const dropUnknown = (object, known, path) => {
    for (const key of Object.keys(object)) if (!known.includes(key)) tidying('key-dropped', path ? `${path}.${key}` : key);
  };

  let doc = input;
  if (doc.version < VERSION) {
    try {
      doc = upgradeDesign(doc);
    } catch {
      return { status: 'damaged' };
    }
    if (!isObject(doc)) return { status: 'damaged' };
    tidying('upgraded', 'version');
  }
  if (!Array.isArray(doc.rings) || doc.rings.length === 0) return { status: 'damaged' };
  dropUnknown(doc, ['schema', 'version', 'base', 'rings'], '');

  // A number: the default for a wrong type, then onto its step and into its range.
  const cleanNumber = (value, fallback, limits, path) => {
    let number = value;
    if (!isNumber(number)) {
      correction('default', path);
      number = fallback;
    }
    const cleaned = onStep(number, limits);
    if (cleaned !== number) correction('moved', path);
    return cleaned;
  };
  const cleanId = (value, key, fallback, path) => {
    if (idsOf(key, library).includes(value)) return value;
    correction('default', path);
    return fallback;
  };
  const cleanParts = (value, type, fallback, path) => {
    const profile = { type };
    for (const part of PROFILE_PARTS) {
      profile[part] = cleanNumber(value[part], fallback?.[part], limitsOf(part, library, type), `${path}.${part}`);
    }
    return profile;
  };

  // The base. The defaults are the values of the design a first visit starts with.
  const defaults = firstDesign(library).base;
  const cleanBase = (value) => {
    if (!isObject(value)) {
      correction('default', 'base');
      return { ...defaults, profile: copyProfile(defaults.profile), thicknessFollows: false };
    }
    dropUnknown(value, ['profile', 'width', 'thickness', 'thicknessFollows', 'metal', 'finish', 'details'], 'base');
    const base = {};
    if (isObject(value.profile)) {
      dropUnknown(value.profile, ['type', ...PROFILE_PARTS], 'base.profile');
      const type = cleanId(value.profile.type, 'profile', defaults.profile.type, 'base.profile.type');
      base.profile = cleanParts(value.profile, type, defaults.profile, 'base.profile');
    } else {
      correction('default', 'base.profile');
      base.profile = copyProfile(defaults.profile);
    }
    base.width = cleanNumber(value.width, defaults.width, limitsOf('width', library), 'base.width');
    base.thickness = cleanNumber(value.thickness, defaults.thickness, limitsOf('thickness', library), 'base.thickness');
    // Off by default, so that a thickness that came in is never replaced by itself.
    base.thicknessFollows = value.thicknessFollows;
    if (typeof value.thicknessFollows !== 'boolean') {
      correction('default', 'base.thicknessFollows');
      base.thicknessFollows = false;
    }
    base.metal = cleanId(value.metal, 'metal', defaults.metal, 'base.metal');
    base.finish = cleanId(value.finish, 'finish', defaults.finish, 'base.finish');
    if (!Array.isArray(value.details)) correction('default', 'base.details');
    else if (value.details.length > 0) correction('details-emptied', 'base.details');
    return base;
  };

  // Own values. One that is of the wrong type, or names an unknown shape, metal or
  // finish, is dropped; a number moves into its range like any other.
  const cleanOwn = (value, path) => {
    const own = {};
    if (value === undefined) return own;
    if (!isObject(value)) {
      correction('own-dropped', path);
      return own;
    }
    dropUnknown(value, OWN_KEYS, path);
    for (const key of OWN_KEYS) {
      const given = value[key];
      const at = `${path}.${key}`;
      if (given === undefined) continue;
      if (key === 'profile') {
        const valid = isObject(given) && idsOf('profile', library).includes(given.type) && PROFILE_PARTS.every((part) => isNumber(given[part]));
        if (valid) {
          dropUnknown(given, ['type', ...PROFILE_PARTS], at);
          own.profile = cleanParts(given, given.type, undefined, at);
        } else correction('own-dropped', at);
      } else if (key === 'width' || key === 'thickness') {
        if (isNumber(given)) own[key] = cleanNumber(given, undefined, limitsOf(key, library), at);
        else correction('own-dropped', at);
      } else if (idsOf(key, library).includes(given)) own[key] = given;
      else correction('own-dropped', at);
    }
    return own;
  };

  const cleanSize = (value, index, path) => {
    const average = { diameter: library.sizes.average[index], method: 'average' };
    if (!isObject(value)) {
      correction('default', path);
      return average;
    }
    dropUnknown(value, ['diameter', 'method'], path);
    // A size without a diameter is not a size: the average of that ring, not measured.
    if (!isNumber(value.diameter)) {
      correction('default', `${path}.diameter`);
      return average;
    }
    // Nor is one without a known way of measuring: a diameter of unknown origin is not kept.
    if (!idsOf('method', library).includes(value.method)) {
      correction('default', `${path}.method`);
      return average;
    }
    const { method } = value;
    let diameter = cleanNumber(value.diameter, undefined, limitsOf('diameter', library), `${path}.diameter`);
    // A size that says "not measured" is one of the average sizes: the nearer of the two.
    if (method === 'average' && !library.sizes.average.includes(diameter)) {
      correction('average-moved', `${path}.diameter`);
      diameter = nearestAverage(diameter, library);
    }
    return { diameter, method };
  };

  const cleanRing = (value, index) => {
    const path = `rings[${index}]`;
    if (!isObject(value)) {
      correction('default', path);
      return { size: { diameter: library.sizes.average[index], method: 'average' }, own: {} };
    }
    dropUnknown(value, ['size', 'name', 'own'], path);
    const ring = { size: cleanSize(value.size, index, `${path}.size`) };
    if (typeof value.name === 'string') {
      const bare = bareName(value.name);
      const name = cutName(bare, library);
      if (name !== bare) correction('name-cut', `${path}.name`);
      if (name === '') tidying('name-empty', `${path}.name`);
      else {
        if (bare !== value.name) tidying('name-bared', `${path}.name`);
        ring.name = name;
      }
    } else if (value.name !== undefined) correction('default', `${path}.name`);
    ring.own = cleanOwn(value.own, `${path}.own`);
    return ring;
  };

  const base = cleanBase(doc.base);
  for (let index = MAX_RINGS; index < doc.rings.length; index += 1) correction('ring-dropped', `rings[${index}]`);
  // Array.from, not map: a gap in the list is a ring of the wrong type, not a ring to skip.
  const rings = Array.from(doc.rings.slice(0, MAX_RINGS), cleanRing);
  const [ringA, ringB] = rings;

  // Only ring B carries own values. Ring A's are folded in: each becomes the base value,
  // and ring B keeps the old base value as its own unless it has one already.
  for (const key of OWN_KEYS) {
    if (ringA.own[key] === undefined) continue;
    if (sameValue(ringA.own[key], base[key])) {
      tidying('own-equal', `rings[0].own.${key}`);
      continue;
    }
    if (ringB && ringB.own[key] === undefined) ringB.own[key] = base[key];
    base[key] = ringA.own[key];
    tidying('own-folded', `rings[0].own.${key}`);
  }
  ringA.own = {};
  if (ringB) {
    for (const key of OWN_KEYS) {
      if (ringB.own[key] !== undefined && sameValue(ringB.own[key], base[key])) {
        delete ringB.own[key];
        tidying('own-equal', `rings[1].own.${key}`);
      }
    }
    if (base.thicknessFollows && stopsFollowing(ringB.own)) {
      base.thicknessFollows = false;
      tidying('follows-off', 'base.thicknessFollows');
    }
  }

  return { status: 'ok', design: composeDesign({ base, rings }), notes };
}
