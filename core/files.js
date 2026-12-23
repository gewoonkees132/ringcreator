// The three files of a ring (design document, sections 30 and 33): as designed, plain, and for wax. This
// module says which there are for a design, what each is called and which ring it holds; core/stl.js
// writes it.

import { ringDesign } from './design.js';
import { builtRing, pictureRing } from './details.js';
import { PLAIN, findDetail } from './library.js';
import { ringOf } from './profile.js';
import { sizeInFile } from './sizes.js';

/** The kinds of file, in the order of the switch on Done. */
export const FILE_KINDS = ['as-designed', 'plain', 'for-wax'];

function checkKind(kind) {
  if (!FILE_KINDS.includes(kind)) throw new RangeError(`Unknown kind of file: ${kind}`);
}

/** Whether a ring is built with a detail that has a shape. A fine surface is a finish: it is in no file. */
function isShaped({ edges, middle, surface }, library) {
  return edges.type !== PLAIN.edges || middle.type !== PLAIN.middle || Boolean(findDetail(library, 'surface', surface.type).shaped);
}

/** The files a design has. Where no ring has a detail with a shape, the one as designed would be the plain one. */
export function fileKinds(design, library) {
  const isDetailed = design.rings.some((_, index) => isShaped(builtRing(design, index, library), library));
  return FILE_KINDS.filter((kind) => kind !== 'as-designed' || isDetailed);
}

/**
 * What a file holds of one ring, for `ringStl` of core/stl.js.
 * - as designed: the ring of the picture, with every detail that is built;
 * - plain: the band of page 1 of the sheet, and nothing else;
 * - for wax: the ring as designed with `extra` on its outside and its sides, to be polished away, and without a surface that is
 *   cut into the finished ring, as sparkle is.
 * @returns {import('./profile.js').Ring}
 */
export function fileRing(design, index, kind, library) {
  checkKind(kind);
  if (kind === 'plain') return ringOf(design, index);
  const ring = ringDesign(design, index);
  const { diameter } = design.rings[index].size;
  if (kind === 'as-designed') return pictureRing(ring, diameter, library);
  const isCast = findDetail(library, 'surface', ring.surface.type).wax !== false;
  const surface = isCast ? ring.surface : { type: PLAIN.surface };
  return { ...pictureRing({ ...ring, surface }, diameter, library), extra: library.rules.wax.extra };
}

// ── The names (sections 3.6 and 30) ─────────────────────────────────────────

const LETTERS = ['a', 'b'];

/**
 * A name as part of a file name: lower case, the letters and digits of any alphabet, and one
 * hyphen for every run of anything else. A mark belongs to the letter it stands on. Empty
 * where nothing is left.
 */
const stemOf = (name) => (name ?? '').normalize('NFC').toLowerCase()
  .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

/**
 * The names of the files of one kind, ring A first: "ring-a-size-17.5-plain.stl", or with the ring's name.
 * @returns {string[]}
 */
export function fileNames(design, kind) {
  checkKind(kind);
  const stems = design.rings.map((ring, index) => stemOf(ring.name) || `ring-${LETTERS[index]}`);
  const same = stems.length > 1 && stems[0] === stems[1];
  return design.rings.map((ring, index) => `${stems[index]}${same ? `-${LETTERS[index]}` : ''}-size-${sizeInFile(ring.size.diameter)}-${kind}.stl`);
}
