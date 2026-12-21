// Same design, same bytes (D24, D30): the SHA-256 of the 3D file of each ring of the six
// starting pairs equals the stored one. The hashes in test/golden/stl-hashes.json are the
// one expected value that only the code can produce. They were pinned once, after the solid
// tests and the reference volumes passed; change one only when the owner asked for a change
// to the shape or the file.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { firstDesign } from '../core/design.js';
import { applyOperation } from '../core/ops.js';
import { ringOf } from '../core/profile.js';
import { ringStl } from '../core/stl.js';

const library = loadLibrary();
const golden = JSON.parse(readFileSync(new URL('./golden/stl-hashes.json', import.meta.url), 'utf8'));

test('the SHA-256 of the file equals the stored one, for each ring of the six starting pairs', () => {
  const ids = [];
  for (const start of library.designs.designs) {
    const { design } = applyOperation(firstDesign(library), 'startFrom', { design: start.id }, library);
    for (const index of [0, 1]) {
      // Ring A at 17.5 mm and ring B at 20.0 mm, as a first visit has them.
      const id = `${start.id}-${'ab'[index]}`;
      ids.push(id);
      const hash = createHash('sha256').update(ringStl(ringOf(design, index), library)).digest('hex');
      assert.equal(hash, golden.hashes[id], `${id}: the bytes of the file changed`);
    }
  }
  assert.deepEqual(Object.keys(golden.hashes), ids, 'the stored hashes are those of the twelve rings');
});
