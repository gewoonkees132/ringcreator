// Hammering at the places where it is most likely to go wrong, and both patterns where the lines and the beads are: each a solid as
// checkPattern in test/helpers/pattern.js has it (design document, sections 16, 28 and 33). Those of sparkle are in test/sparkle-spots.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { beadSpots, ringWith, troubleSpots } from './helpers/lines.js';
import { checkPattern, hammered, patternSpots, sparkle } from './helpers/pattern.js';

const library = loadLibrary();

test('hammering at the places where it is most likely to go wrong, at both spacings', () => {
  const spots = Object.values(patternSpots(library)).filter(({ surface }) => surface.type === 'hammered');
  for (const subject of spots) for (const detail of ['rest', 'drag']) checkPattern(subject, detail, library);
  assert.ok(spots.length >= 9, `${spots.length}`);
});

test('the places where lines and beads are most likely to go wrong, each with one of the two patterns all over it', () => {
  const spots = [...Object.values(troubleSpots(library)), ...Object.values(beadSpots(library))];
  for (const [k, subject] of spots.entries()) {
    const { profile, width, edges, middle, diameter } = subject;
    checkPattern(ringWith(library, profile.type, width, Math.max(subject.thickness, 1.5), { edges, middle, diameter, tuning: profile, surface: k % 2 ? sparkle('all') : hammered(1, 'all') }), 'drag', library);
  }
  assert.ok(spots.length > 40, `${spots.length}`);
});
