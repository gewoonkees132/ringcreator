// Same design, same bytes (D24, D30): the SHA-256 of a 3D file equals the stored one. The
// hashes in test/golden/stl-hashes.json are the one expected value that only the code can
// produce. Each was pinned once, after the solid tests and the reference volumes passed;
// change one only when the owner asked for a change to the shape or the file.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { normaliseDesign, writeDesign } from '../core/design.js';
import { FILE_KINDS, fileRing } from '../core/files.js';
import { ringStl } from '../core/stl.js';
import { setSizes, testRingsName, testRingsStl } from '../core/testrings.js';

const library = loadLibrary();
const golden = JSON.parse(readFileSync(new URL('./golden/stl-hashes.json', import.meta.url), 'utf8'));

// The six starting pairs of M1 (section 3.1), written out: a design that leaves Start, or a
// standard value that is tuned, changes none of these rings.
const COURT = { type: 'court', dome: 0.36, inside: 0.22, edge: 0.6 };
const PAIRS = {
  classic: { profile: COURT, widths: [4, 4], thickness: 1.7 },
  slim: { profile: COURT, widths: [2.5, 2.5], thickness: 1.5 },
  flat: { profile: { type: 'flat', dome: 0, inside: 0, edge: 0.2 }, widths: [5, 5], thickness: 1.6 },
  soft: { profile: { type: 'd-shape', dome: 0.55, inside: 0, edge: 0.45 }, widths: [3, 5], thickness: 1.7 },
  bold: { profile: { type: 'half-round', dome: 0.9, inside: 0, edge: 0.6 }, widths: [6, 6], thickness: 2.3 },
  ridge: { profile: { type: 'knife-edge', dome: 0.62, inside: 0.14, edge: 0.7 }, widths: [4, 4], thickness: 2 },
};
/** Ring A at 17.5 mm and ring B at 20.0 mm, as a first visit has them. */
const ringOf = (id, index) => ({ profile: PAIRS[id].profile, width: PAIRS[id].widths[index], thickness: PAIRS[id].thickness, diameter: [17.5, 20][index] });

// The four starting designs of section 31 whose details have a shape, written out as the app stores them, and Classic with
// them: these have more than one file (section 30).
const NONE = { type: 'none' };
const pair = (metal, { profile, widths: [width, other], thickness }, { edges = NONE, surface = { type: 'polished' } } = {}) => ({
  schema: 'ringcreator.design', version: 2,
  base: { profile, width, thickness, thicknessFollows: other === width, metal, edges, middle: NONE, surface },
  rings: [{ size: { diameter: 17.5, method: 'average' } }, { size: { diameter: 20, method: 'average' }, ...(other === width ? {} : { own: { width: other } }) }],
});
const DESIGNS = {
  edge: pair('platinum-950', { profile: PAIRS.flat.profile, widths: [5, 5], thickness: 1.8 }, { edges: { type: 'bevel', width: 0.8 }, surface: { type: 'matte', where: 'between' } }),
  heirloom: pair('gold-yellow-14k', { profile: PAIRS.soft.profile, widths: [4, 4], thickness: 1.8 }, { edges: { type: 'beads', size: 0.5 } }),
  hammered: pair('gold-white-14k', { profile: COURT, widths: [4, 6], thickness: 2 }, { surface: { type: 'hammered', size: 1.25, where: 'between' } }),
  sparkle: pair('gold-yellow-14k', { profile: PAIRS.bold.profile, widths: [3, 3], thickness: 2 }, { surface: { type: 'sparkle', where: 'between' } }),
  classic: pair('gold-yellow-14k', PAIRS.classic),
};

test('the designs with more than one file are as the app stores them', () => {
  for (const [id, design] of Object.entries(DESIGNS)) assert.equal(writeDesign(normaliseDesign(design, library).design), writeDesign(design), id);
});

test('the SHA-256 of the file equals the stored one', () => {
  const files = {};
  for (const id of Object.keys(PAIRS)) {
    for (const index of [0, 1]) files[`${id}-${'ab'[index]}`] = ringStl(ringOf(id, index), library);
  }
  // The fine set of test rings for ring A of the Classic pair, and the wide one for ring B.
  for (const [index, set] of [[0, 'fine'], [1, 'wide']]) {
    const ring = ringOf('classic', index);
    const sizes = setSizes(set, ring.diameter, library);
    files[testRingsName(index, sizes).replace('.stl', '')] = testRingsStl(ring, sizes, library);
  }
  // The files of phase 7a: all three of each ring with a detail, and of Classic the one for wax.
  for (const [id, design] of Object.entries(DESIGNS)) {
    for (const index of [0, 1]) {
      for (const kind of id === 'classic' ? ['for-wax'] : FILE_KINDS) files[`${id}-${'ab'[index]}-${kind}`] = ringStl(fileRing(design, index, kind, library), library);
    }
  }
  assert.deepEqual(Object.keys(golden.hashes), Object.keys(files), 'the stored hashes are those of these files');
  for (const [id, bytes] of Object.entries(files)) {
    assert.equal(createHash('sha256').update(bytes).digest('hex'), golden.hashes[id], `${id}: the bytes of the file changed`);
  }
});
