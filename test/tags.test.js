// The Look and Feel chips (design document, sections 3.1 and 3.2, D103): they sort and
// dim, and never hide.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { sortByTags } from '../core/tags.js';

const library = loadLibrary();
const designs = library.designs.designs;
const ids = (cards) => cards.map((card) => card.id);
const sorted = (cards, chosen) => {
  const { matching, others, none } = sortByTags(cards, chosen, library);
  return { matching: ids(matching), others: ids(others), none };
};

test('without a chip every design is there, in the order of the table, and none is dimmed', () => {
  assert.deepEqual(sorted(designs, []), { matching: ['classic', 'slim', 'flat', 'soft', 'bold', 'ridge'], others: [], none: false });
});

// The tags of the table of section 3.1: Classic: Classic, Comfortable · Slim: Minimal,
// Classic, Slim · Flat: Modern, Minimal, Comfortable · Soft: Classic, Vintage, Comfortable ·
// Bold: Vintage, Substantial · Ridge: Modern, Substantial.
test('inside a group the chips widen the choice', () => {
  assert.deepEqual(sorted(designs, ['modern']), { matching: ['flat', 'ridge'], others: ['classic', 'slim', 'soft', 'bold'], none: false });
  assert.deepEqual(sorted(designs, ['vintage', 'modern']), { matching: ['flat', 'soft', 'bold', 'ridge'], others: ['classic', 'slim'], none: false });
});

test('across the groups they narrow it', () => {
  assert.deepEqual(sorted(designs, ['classic', 'slim']), { matching: ['slim'], others: ['classic', 'flat', 'soft', 'bold', 'ridge'], none: false });
  assert.deepEqual(sorted(designs, ['vintage', 'comfortable', 'substantial']),
    { matching: ['soft', 'bold'], others: ['classic', 'slim', 'flat', 'ridge'], none: false });
});

test('a Look and a Feel that match nothing: all cards in their order, none dimmed, and it says so', () => {
  // Vintage: Soft and Bold. Slim: Slim alone.
  assert.deepEqual(sorted(designs, ['vintage', 'slim']), { matching: ['classic', 'slim', 'flat', 'soft', 'bold', 'ridge'], others: [], none: true });
});

test('every chip alone matches a design and a shape, so only a Look with a Feel can match nothing', () => {
  for (const cards of [designs, library.profiles]) {
    for (const group of library.tags) for (const tag of group.tags) assert.equal(sortByTags(cards, [tag], library).none, false, tag);
  }
});

test('the same chips sort the shapes', () => {
  // The table of section 3.2: court Classic, Comfortable · D-shape Classic, Vintage, Slim ·
  // flat court Modern, Comfortable · flat Modern, Minimal, Slim.
  assert.deepEqual(sorted(library.profiles, ['modern', 'slim']),
    { matching: ['flat'], others: ['court', 'd-shape', 'flat-court', 'half-round', 'knife-edge'], none: false });
});
