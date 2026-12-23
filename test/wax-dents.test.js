// The solid for wax with dents on every pair of an edge and a middle (design document, sections 33 and 34), held as in
// test/wax-relief.test.js. In a file of its own, so that the two run side by side.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { hammered } from './helpers/pattern.js';
import { checkEveryPair } from './helpers/wax.js';

const library = loadLibrary();

test('small dents between bright edges: every edge with every middle on every shape', () => {
  assert.ok(checkEveryPair(hammered(1), library) > 800);
});

test('large dents on all of the outside: every edge with every middle on every shape', () => {
  assert.ok(checkEveryPair(hammered(1.6, 'all'), library) > 800);
});
