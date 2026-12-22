// What differs: between the two rings of one design (design document, sections 2, 3.5, 4
// and 29), between two designs (section 8, "A link over an own design") and across one step
// of the history (section 13, the undo line). This module only finds; core/describe.js
// puts it into words.

import { ringDesign, sameValue, writeDesign } from './design.js';
import { PLACES } from './library.js';
import { OPERATIONS } from './ops.js';

/**
 * What can differ between the rings, in the order of the rows of Each ring (section 3.5).
 * Edges, middle and surface are three fields of a design and one thing here, its details
 * (section 29).
 */
export const ROW_ORDER = ['width', 'thickness', 'profile', 'metal', 'details'];

/**
 * Whether ring B has its own value of one field of the design, or of any of the three places
 * for `details`. The mark follows the values (D84): in normal form an own value is never
 * equal to the base.
 * @param {'width'|'thickness'|'profile'|'metal'|'edges'|'middle'|'surface'|'details'} property
 */
export function isOwn(design, property) {
  const own = design.rings[1]?.own ?? {};
  return (property === 'details' ? PLACES : [property]).some((key) => own[key] !== undefined);
}

/**
 * What ring B has of its own, in the order of the rows of Each ring.
 * @returns {('width'|'thickness'|'profile'|'metal'|'details')[]}
 */
export const ownProperties = (design) => ROW_ORDER.filter((property) => isOwn(design, property));

/** Whether ring B has the shape of ring A with a fine-tuning of its own. */
export function fineTuningOnly(design) {
  const own = design.rings[1]?.own?.profile;
  return own !== undefined && own.type === design.base.profile.type;
}

/** What a card shows of one property: one value, or two where the rings differ. */
function shown(design, valueOf) {
  const values = design.rings.map((ring, index) => valueOf(ringDesign(design, index)));
  return values.length === 2 && sameValue(values[0], values[1]) ? [values[0]] : values;
}

const sameList = (a, b) => a.length === b.length && a.every((value, index) => sameValue(value, b[index]));

/**
 * Two designs side by side, as the dialog of section 8 shows them.
 * @returns {{same: boolean, lines: {metal: boolean, width: boolean, profile: boolean}, also: string[]}}
 *   `same` says whether the two are written the same, byte for byte. `lines` says which of
 *   the three lines of a card differ: a line differs when it shows something else. `also`
 *   lists whatever else differs, in the order of section 13: `thickness`, `tuning`, `details`,
 *   `sizes`, `names`, `count`. A fine-tuning counts where a ring has the same shape in both
 *   designs with other proportions. Sizes and names are compared ring by ring, for the rings
 *   both designs have.
 */
export function compareDesigns(a, b) {
  const differs = (valueOf) => !sameList(shown(a, valueOf), shown(b, valueOf));
  const both = Math.min(a.rings.length, b.rings.length);
  const anyRing = (test) => Array.from({ length: both }, (_, index) => index).some(test);

  const also = [];
  if (differs((ring) => ring.thickness)) also.push('thickness');
  if (anyRing((index) => {
    const pa = ringDesign(a, index).profile;
    const pb = ringDesign(b, index).profile;
    return pa.type === pb.type && !sameValue(pa, pb);
  })) also.push('tuning');
  if (PLACES.some((place) => differs((ring) => ring[place]))) also.push('details');
  if (anyRing((index) => a.rings[index].size.diameter !== b.rings[index].size.diameter
    || a.rings[index].size.method !== b.rings[index].size.method)) also.push('sizes');
  if (anyRing((index) => a.rings[index].name !== b.rings[index].name)) also.push('names');
  if (a.rings.length !== b.rings.length) also.push('count');

  return {
    same: writeDesign(a) === writeDesign(b),
    lines: {
      metal: differs((ring) => ring.metal),
      width: differs((ring) => ring.width),
      profile: differs((ring) => ring.profile.type),
    },
    also,
  };
}

/** The property a base setter changes. */
const SHARED = {
  setProfile: 'profile',
  tuneProfile: 'tuning',
  resetProfile: 'tuning',
  setWidth: 'width',
  setThickness: 'thickness',
  followThickness: 'thickness',
  setMetal: 'metal',
  setEdges: 'edges',
  setMiddle: 'middle',
  setSurface: 'surface',
};

/**
 * What one step of the history changed, for the undo and redo lines (section 13): the
 * property, and the ring when the change was one ring's.
 * @param {string} operation the name of the operation, or 'open' for an opened link
 * @param {object} args the arguments the operation was called with
 * @param {object} before the design before the step
 * @param {object} after the design after it
 * @returns {{property: 'design'|'count'|'profile'|'tuning'|'width'|'thickness'|'metal'|'edges'|'middle'|'surface'|'details'|'size'|'name', ring: 0|1|null}}
 *   `design` is a starting design or an opened link: the whole design changed. `profile` is
 *   the shape, `tuning` its fine-tuning alone. `details` is all three places at once, by
 *   linkRing. A size and a name are always one ring's; the rest is one ring's when it was set
 *   for one ring of a pair.
 */
export function changeOf(operation, args, before, after) {
  if (operation === 'open' || operation === 'startFrom') return { property: 'design', ring: null };
  if (!OPERATIONS.some((entry) => entry.name === operation)) throw new RangeError(`Unknown operation: ${operation}`);
  if (operation === 'setRingCount') return { property: 'count', ring: null };
  if (operation === 'setSize') return { property: 'size', ring: args.ring };
  if (operation === 'setName') return { property: 'name', ring: args.ring };
  if (operation in SHARED) return { property: SHARED[operation], ring: null };

  // overrideRing and linkRing: one property of one ring, or its details.
  let property = args.property;
  if (property === 'profile') {
    const index = Math.min(args.ring, before.rings.length - 1, after.rings.length - 1);
    if (ringDesign(before, index).profile.type === ringDesign(after, index).profile.type) property = 'tuning';
  }
  return { property, ring: after.rings.length > 1 ? args.ring : null };
}
