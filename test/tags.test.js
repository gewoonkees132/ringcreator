// The Look and Feel chips (design document, sections 3.1, 3.2 and 31, D103): they sort and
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

const ALL = ['classic', 'slim', 'soft', 'edge', 'sand', 'heirloom', 'hammered', 'sparkle'];

test('without a chip every design is there, in the order of the table, and none is dimmed', () => {
  assert.deepEqual(sorted(designs, []), { matching: ALL, others: [], none: false });
});

// The tags of the table of section 31: Classic: Classic, Comfortable · Slim: Minimal, Classic, Slim ·
// Soft: Classic, Vintage, Comfortable · Edge: Modern, Substantial · Sand: Modern, Minimal, Comfortable ·
// Heirloom: Vintage, Classic, Comfortable · Hammered: Vintage, Modern, Substantial · Sparkle: Modern, Vintage, Slim.
/** What a choice of chips gives when these designs match: they come first and the others follow, both in the order of the table. */
const found = (matching) => (matching.length ? { matching, others: ALL.filter((id) => !matching.includes(id)), none: false } : { matching: ALL, others: [], none: true });

test('every chip alone brings its own designs to the front', () => {
  const chips = {
    classic: ['classic', 'slim', 'soft', 'heirloom'],
    vintage: ['soft', 'heirloom', 'hammered', 'sparkle'],
    modern: ['edge', 'sand', 'hammered', 'sparkle'],
    minimal: ['slim', 'sand'],
    slim: ['slim', 'sparkle'],
    comfortable: ['classic', 'soft', 'sand', 'heirloom'],
    substantial: ['edge', 'hammered'],
  };
  assert.deepEqual(Object.keys(chips), library.tags.flatMap(({ tags }) => tags));
  for (const [chip, matching] of Object.entries(chips)) assert.deepEqual(sorted(designs, [chip]), found(matching), chip);
});

test('inside a group the chips widen the choice', () => {
  assert.deepEqual(sorted(designs, ['vintage', 'modern']), found(['soft', 'edge', 'sand', 'heirloom', 'hammered', 'sparkle']));
  assert.deepEqual(sorted(designs, ['slim', 'substantial']), found(['slim', 'edge', 'hammered', 'sparkle']));
});

test('across the groups they narrow it: every Look with every Feel', () => {
  const pairs = {
    classic: { slim: ['slim'], comfortable: ['classic', 'soft', 'heirloom'], substantial: [] },
    vintage: { slim: ['sparkle'], comfortable: ['soft', 'heirloom'], substantial: ['hammered'] },
    modern: { slim: ['sparkle'], comfortable: ['sand'], substantial: ['edge', 'hammered'] },
    minimal: { slim: ['slim'], comfortable: ['sand'], substantial: [] },
  };
  const [looks, feels] = library.tags.map(({ tags }) => tags);
  assert.deepEqual(Object.keys(pairs), looks);
  for (const [look, row] of Object.entries(pairs)) {
    assert.deepEqual(Object.keys(row), feels);
    // Where nothing matches, all cards stand in their order, none is dimmed, and `none` says so.
    for (const [feel, matching] of Object.entries(row)) assert.deepEqual(sorted(designs, [look, feel]), found(matching), `${look} and ${feel}`);
  }
  assert.deepEqual(sorted(designs, ['vintage', 'comfortable', 'substantial']), found(['soft', 'heirloom', 'hammered']));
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
