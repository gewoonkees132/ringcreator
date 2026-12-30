// The rules (design document, sections 15 and 32): what cannot be made, what is unusual and
// what is worth knowing. checkDesign only finds; the words come from the language files by
// code, and the numbers from the library.
//
//   block    cannot be made. The operations and the cleaner never store such a value (D91),
//            so a clean design has none; the rule is the net under them.
//   warning  unusual, allowed, shown in amber.
//   note     information.

import { ringDesign } from './design.js';
import { fitDetails } from './details.js';
import { limitsOf } from './fields.js';
import { PROFILE_PARTS, findDetail, findMetal, isRaised } from './library.js';
import { raisedTenths } from './suggest.js';

/**
 * Under which thickness a ring is thin (D56). A raised edge asks for more, by how deep it is built (D213, D221), and a thicker band can have room for a deeper one:
 * so it is the thickness from which the ring is no longer thin, with the edge it has there (section 28). An edge that is left off does not count, unless it is back
 * where a plain band is no longer thin.
 * @param {object} ring what a ring shows, with what was asked for, as `ringDesign` gives it
 */
export function thinBelow(ring, library) {
  const { warnBelow } = library.rules.thickness;
  const edgesAt = (thickness) => fitDetails({ ...ring, thickness }, library).edges;
  if (!isRaised(edgesAt(Math.max(ring.thickness, warnBelow)))) return warnBelow;
  const isThin = (tenths) => { const edges = edgesAt(tenths / 10); return isRaised(edges) && tenths < raisedTenths(edges, library); };
  // At the most it is what the depth that was asked for takes. From there it goes down and not up, because a band that has the edge as deep as that can lie one
  // tenth above a band without one: on a High dome the side decides.
  const least = raisedTenths({ depth: findDetail(library, 'edges', ring.edges.type).depth.min }, library);
  let tenths = raisedTenths(ring.edges, library);
  while (tenths > least && !isThin(tenths - 1)) tenths -= 1;
  return tenths / 10;
}

/** Where the recommended thickness begins: where a ring is no longer thin, with the edges it has on a band thick enough for them (section 28, D225). */
export const wearsWellFrom = (ring, library) => thinBelow({ ...ring, thickness: library.rules.thickness.max }, library);

/**
 * Everything the rules have to say about a design.
 * @returns {{level: 'block'|'warning'|'note', code: string, ring: number, property: string, reason?: string}[]}
 *   by ring, and within a ring block before warning before note. Codes of a block:
 *   `width-min`, `width-max`, `thickness-min`, `thickness-max`, `tuning-min`, `tuning-max`
 *   (the property is the fine-tuning value), `size-min`, `size-max`, `name-long`. Of a
 *   warning: `thin`, and `left-off` for a detail the band has no room for (the property is its
 *   place, and `reason` says why, as `fitDetails` does). Of a note: `wide-ring`, the notes of
 *   the metal (`silver-soft`, `plating-wears`) and `size-not-measured`.
 */
export function checkDesign(design, library) {
  const findings = [];
  design.rings.forEach((ring, index) => {
    const add = (level, code, property) => findings.push({ level, code, ring: index, property });
    const outside = (value, limits, code, property) => {
      if (value < limits.min) add('block', `${code}-min`, property);
      else if (value > limits.max) add('block', `${code}-max`, property);
    };
    const shown = ringDesign(design, index);

    outside(shown.width, limitsOf('width', library), 'width', 'width');
    outside(shown.thickness, limitsOf('thickness', library), 'thickness', 'thickness');
    for (const part of PROFILE_PARTS) outside(shown.profile[part], limitsOf(part, library, shown.profile.type), 'tuning', part);
    outside(ring.size.diameter, limitsOf('diameter', library), 'size', 'size');
    if (ring.name !== undefined && Array.from(ring.name).length > library.rules.nameLength) add('block', 'name-long', 'name');

    if (shown.thickness < thinBelow(shown, library)) add('warning', 'thin', 'thickness');
    for (const { place, reason } of fitDetails(shown, library).leftOff) findings.push({ level: 'warning', code: 'left-off', ring: index, property: place, reason });

    if (shown.width >= library.rules.wideRingFrom) add('note', 'wide-ring', 'width');
    for (const code of findMetal(library, shown.metal)?.notes ?? []) add('note', code, 'metal');
    if (ring.size.method === 'average') add('note', 'size-not-measured', 'size');
  });
  return findings;
}
