// The field catalogue of the design document (design document, section 14): what each
// field means, which values it takes and on which step. It is the single source for the
// cleaner (core/design.js), the operations (core/ops.js) and library/design.schema.json.
// The numbers themselves are the library's: this module only says where each one lives.

import { PROFILE_PARTS, tuningRange } from './library.js';

export const SCHEMA = 'ringcreator.design';
/** Rises whenever the structure of the document changes; core/migrate.js then gains a step. */
export const VERSION = 1;
/** One or two rings, ring A first. */
export const MAX_RINGS = 2;
/** What ring B can have of its own, in the order it is written down. */
export const OWN_KEYS = ['profile', 'width', 'thickness', 'metal', 'finish'];
/** The own values that stop the thickness from following (D81, D100). */
export const FOLLOW_KEYS = ['profile', 'width', 'thickness'];

/** What each field means, by its place in the document. */
export const FIELDS = {
  schema: 'What the document is.',
  version: 'Rises whenever the structure of the document changes.',
  base: 'Ring A\'s design, which ring B shares wherever it has no value of its own.',
  'base.profile': 'The shape of the band, cut through, with its fine-tuning.',
  'base.profile.type': 'The shape.',
  'base.profile.dome': 'Height of the outside curve as a share of the thickness; on a knife-edge, the height of the ridge. 0 for a shape that does not use it.',
  'base.profile.inside': 'Rise of the inside curve as a share of the thickness. 0 for a shape that does not use it.',
  'base.profile.edge': 'Rounding of the four edges, from 0, the crispest edge, to 1, the largest rounding that fits.',
  'base.width': 'Width of the band in millimetres.',
  'base.thickness': 'Thickness of the band at its centre, in millimetres.',
  'base.thicknessFollows': 'True while no thickness has been set by hand: a change of shape or width then also sets the suggested thickness. Always false when ring B has its own profile, width or thickness.',
  'base.metal': 'The metal.',
  'base.finish': 'The finish.',
  'base.details': 'Details as geometry. Empty in this version.',
  rings: 'One or two rings, ring A first.',
  'rings[].size': 'The ring size and how it was found.',
  'rings[].size.diameter': 'Smallest inside diameter in millimetres.',
  'rings[].size.method': 'How the size was found. A size with the method "average" is one of the average sizes.',
  'rings[].name': 'Optional name of the wearer, counted in Unicode code points.',
  'rings[1].own': 'What ring B has that differs from the base. An own value is never equal to the base value. Ring A and a single ring have none.',
};

/** @returns {boolean} a number that is neither NaN nor infinite */
export const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

/**
 * The range and the step of a number field.
 * @param {'width'|'thickness'|'diameter'|'dome'|'inside'|'edge'} key
 * @param {string} [profileId] the shape, for a fine-tuning value
 * @returns {{min: number, max: number, step: number}}
 */
export function limitsOf(key, library, profileId) {
  if (key === 'width' || key === 'thickness') {
    const { min, max, step } = library.rules[key];
    return { min, max, step };
  }
  if (key === 'diameter') {
    const { min, max, step } = library.sizes.diameter;
    return { min, max, step };
  }
  if (PROFILE_PARTS.includes(key)) return { ...tuningRange(library, profileId, key), step: library.rules.tuning.step };
  throw new RangeError(`Not a number field: ${key}`);
}

/**
 * The ids a field can hold.
 * @param {'profile'|'metal'|'finish'|'method'} key
 * @returns {string[]}
 */
export function idsOf(key, library) {
  if (key === 'profile') return library.profiles.map((profile) => profile.id);
  if (key === 'metal') return library.metals.map((metal) => metal.id);
  if (key === 'finish') return library.finishes.map((finish) => finish.id);
  if (key === 'method') return [...library.sizes.methods];
  throw new RangeError(`Not an id field: ${key}`);
}

/**
 * A number on the nearest step, a half going up. The half is the decimal one: 0.145 goes to
 * 0.15 although its binary form lies a hair under it. The sliver added for that is far
 * smaller than any step, and far larger than the error of one multiplication.
 * @param {number} value a number that is not NaN
 * @param {number} step 0.1 or 0.01
 */
export function toStep(value, step) {
  const perUnit = Math.round(1 / step);
  return Math.floor(value * perUnit + 0.5 + 1e-9) / perUnit;
}

/**
 * A number on its step and within its range: the nearest step, then the nearest end.
 * The result is written the shortest way (4, 1.7, 17.5) and is never −0.
 * @param {number} value a number that is not NaN
 * @param {{min: number, max: number, step: number}} limits
 */
export function onStep(value, { min, max, step }) {
  const stepped = toStep(value, step);
  return (stepped < min ? min : stepped > max ? max : stepped) + 0;
}

/** A name without the hidden signs that turn the direction of text, and without spaces at its ends (D136). */
export const bareName = (name) => name.replace(/\p{Bidi_Control}/gu, '').trim();

/** A name cut to its greatest length, counted in Unicode code points. */
export function cutName(name, library) {
  const points = Array.from(name);
  return points.length > library.rules.nameLength ? points.slice(0, library.rules.nameLength).join('').trimEnd() : name;
}

// ── The schema ──────────────────────────────────────────────────────────────

const stepsOf = (step) => `in steps of ${step}`;

/**
 * The JSON Schema of a design in normal form, generated from this catalogue and the
 * library. `npm run schema` writes it to library/design.schema.json.
 */
export function designSchema(library) {
  const number = (path, limits, unit = '') => ({
    type: 'number',
    minimum: limits.min,
    maximum: limits.max,
    description: `${FIELDS[path]} ${limits.min} to ${limits.max}${unit}, ${stepsOf(limits.step)}.`,
  });
  const ids = (path, key) => ({ enum: idsOf(key, library), description: FIELDS[path] });
  const object = (properties, required, description) => ({
    type: 'object', ...(description ? { description } : {}), additionalProperties: false, required, properties,
  });

  // One alternative per shape, because each shape has its own ranges.
  const profile = {
    description: FIELDS['base.profile'],
    oneOf: library.profiles.map(({ id }) => object({
      type: { const: id, description: FIELDS['base.profile.type'] },
      ...Object.fromEntries(PROFILE_PARTS.map((part) => [part, number(`base.profile.${part}`, limitsOf(part, library, id))])),
    }, ['type', ...PROFILE_PARTS])),
  };
  const width = number('base.width', limitsOf('width', library), ' mm');
  const thickness = number('base.thickness', limitsOf('thickness', library), ' mm');
  const metal = ids('base.metal', 'metal');
  const finish = ids('base.finish', 'finish');
  const ring = {
    size: object({
      diameter: number('rings[].size.diameter', limitsOf('diameter', library), ' mm'),
      method: ids('rings[].size.method', 'method'),
    }, ['diameter', 'method'], FIELDS['rings[].size']),
    name: { type: 'string', minLength: 1, maxLength: library.rules.nameLength, description: FIELDS['rings[].name'] },
  };
  const own = {
    type: 'object', description: FIELDS['rings[1].own'], additionalProperties: false, minProperties: 1,
    properties: { profile: { $ref: '#/$defs/profile' }, width, thickness, metal, finish },
  };

  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Ringcreator design',
    description: 'A pair of wedding bands, or one, as the app writes it. The schema gives the structure, the ranges and the ids; the normal form of the design document asks more (every number on its step, no own value equal to the base, an average size at one of the average diameters, no following beside an own shape, width or thickness). Generated by `npm run schema` from core/fields.js and the library files; never edited by hand.',
    ...object({
      schema: { const: SCHEMA, description: FIELDS.schema },
      version: { const: VERSION, description: FIELDS.version },
      base: object({
        profile: { $ref: '#/$defs/profile' },
        width,
        thickness,
        thicknessFollows: { type: 'boolean', description: FIELDS['base.thicknessFollows'] },
        metal,
        finish,
        details: { type: 'array', maxItems: 0, description: FIELDS['base.details'] },
      }, ['profile', 'width', 'thickness', 'thicknessFollows', 'metal', 'finish', 'details'], FIELDS.base),
      rings: {
        type: 'array', description: FIELDS.rings, minItems: 1, maxItems: MAX_RINGS,
        prefixItems: [object(ring, ['size']), object({ ...ring, own }, ['size'])],
        items: false,
      },
    }, ['schema', 'version', 'base', 'rings']),
    $defs: { profile },
  };
}
