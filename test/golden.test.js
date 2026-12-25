// Same design, same bytes (D24, D30): the SHA-256 of a 3D file equals the stored one. The
// hashes in test/golden/stl-hashes.json are the one expected value that only the code can
// produce. Each was pinned once, after the solid tests and the reference volumes passed;
// change one only when the owner asked for a change to the shape or the file.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { STARTING, STARTING_M1 } from './helpers/designs.js';
import { loadLibrary } from './helpers/library.js';
import { firstDesign, normaliseDesign, writeDesign } from '../core/design.js';
import { FILE_KINDS, fileRing } from '../core/files.js';
import { applyOperation } from '../core/ops.js';
import { ringStl } from '../core/stl.js';
import { setSizes, testRingsName, testRingsStl } from '../core/testrings.js';

const library = loadLibrary();
const golden = JSON.parse(readFileSync(new URL('./golden/stl-hashes.json', import.meta.url), 'utf8'));

// The rings behind the hashes are written out in test/helpers/designs.js: a design that leaves Start, or a standard value that is
// tuned, changes none of them.
/** Ring A at 17.5 mm and ring B at 20.0 mm, as a first visit has them, without details. */
const ringOf = (id, index) => {
  const { base: { profile, width, thickness }, rings } = STARTING_M1[id];
  return { profile, width: rings[index].own?.width ?? width, thickness, diameter: [17.5, 20][index] };
};

// The four starting designs of section 31 whose details have a shape, and Classic with them: these have more than one file (section 30).
const DESIGNS = Object.fromEntries(['edge', 'heirloom', 'hammered', 'sparkle', 'classic'].map((id) => [id, STARTING[id]]));

test('the designs with more than one file are as the app stores them', () => {
  for (const [id, design] of Object.entries(DESIGNS)) assert.equal(writeDesign(normaliseDesign(design, library).design), writeDesign(design), id);
});

test('a card on Start gives the rings whose files are pinned', () => {
  // Every design with more than one file, and Classic, Slim and Soft, which M1 had as well.
  for (const id of [...Object.keys(DESIGNS), 'slim', 'soft']) {
    const { design } = applyOperation(firstDesign(library), 'startFrom', { design: id }, library);
    assert.equal(writeDesign(design), writeDesign(DESIGNS[id] ?? STARTING_M1[id]), id);
  }
});

test('the SHA-256 of the file equals the stored one', () => {
  const files = {};
  for (const id of Object.keys(STARTING_M1)) {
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
