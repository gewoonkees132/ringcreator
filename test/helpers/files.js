// The files of a ring, for the tests: a design that shows exactly one ring, and what core/files.js makes of it.

import { firstDesign } from '../../core/design.js';
import { fileRing } from '../../core/files.js';

/** A design of one ring that shows what a ring of test/helpers/lines.js shows. */
export function designOf(library, { profile, width, thickness, diameter, edges, middle, surface }) {
  const { base, rings: [first], ...rest } = firstDesign(library, 1);
  return { ...rest, base: { ...base, profile, width, thickness, edges, middle, surface }, rings: [{ ...first, size: { ...first.size, diameter } }] };
}

/** What the file for wax of such a ring is built from. */
export const waxOf = (library, ring) => fileRing(designOf(library, ring), 0, 'for-wax', library);
