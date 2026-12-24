// Sparkle at the places where it is most likely to go wrong: each a solid as checkPattern in test/helpers/pattern.js has it (design
// document, sections 16, 28 and 33). Those of hammering are in test/hammered-spots.test.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { checkPattern, patternSpots } from './helpers/pattern.js';

test('sparkle at the places where it is most likely to go wrong, at both spacings', () => {
  const library = loadLibrary();
  const spots = Object.values(patternSpots(library)).filter(({ surface }) => surface.type === 'sparkle');
  for (const subject of spots) for (const detail of ['rest', 'drag']) checkPattern(subject, detail, library);
  assert.ok(spots.length >= 21, `${spots.length}`);
});
