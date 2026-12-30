// What differs: between the two rings of a design (sections 2, 3.5, 4 and 29), between two
// designs (section 8, "A link over an own design") and between the design before and after
// one step (section 13, the undo line). Expected values are read from those sections.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { firstDesign } from '../core/design.js';
import { applyOperation } from '../core/ops.js';
import { isOwn, ownProperties, fineTuningOnly, compareDesigns, changeOf } from '../core/diff.js';

const library = loadLibrary();
const classic = firstDesign(library);
const single = firstDesign(library, 1);
const apply = (design, name, args) => applyOperation(design, name, args, library).design;
const own = (design, property, value) => apply(design, 'overrideRing', { ring: 1, property, value });
/** Something other than plain in each of the three places, and the operation that sets it. */
const DETAILS = {
  edges: ['setEdges', { type: 'bevel', width: 0.8, depth: 0.6 }],
  middle: ['setMiddle', { type: 'groove', width: 0.5, depth: 0.5, place: 0.33 }],
  surface: ['setSurface', { type: 'matte', where: 'between' }],
};
const MATTE = DETAILS.surface[1];

// ── The two rings of one design ─────────────────────────────────────────────

test('what ring B has of its own, in the order of the rows of Each ring', () => {
  assert.deepEqual(ownProperties(classic), []);
  assert.deepEqual(ownProperties(single), []);
  assert.deepEqual(ownProperties(own(classic, 'width', 5)), ['width']);
  // Section 3.5: "Width, Thickness, Shape, Metal, Finish", whatever the order they were set in,
  // and section 29: "The row Details takes the place of the row Finish".
  let all = own(classic, 'surface', MATTE);
  all = own(all, 'metal', 'platinum-950');
  all = own(all, 'profile', { type: 'flat', dome: 0, inside: 0, edge: 0.2 });
  all = own(all, 'thickness', 2);
  all = own(all, 'width', 5);
  assert.deepEqual(ownProperties(all), ['width', 'thickness', 'profile', 'metal', 'details']);
  // The mark follows the values (D84): made the same by hand, it is the same.
  assert.deepEqual(ownProperties(own(own(classic, 'width', 5), 'width', 4)), []);
});

test('edges, middle and surface are one thing that can differ, and each of them can be asked for by itself', () => {
  // Section 29: "there are still five things that can differ", and "It is the same when edges,
  // middle and surface are all three equal". On Metal "D102 holds for each place by itself".
  const places = Object.keys(DETAILS);
  for (const place of places) {
    const design = own(classic, place, DETAILS[place][1]);
    assert.deepEqual(ownProperties(design), ['details'], place);
    assert.equal(isOwn(design, 'details'), true, place);
    assert.deepEqual(places.filter((other) => isOwn(design, other)), [place]);
    assert.deepEqual(['width', 'thickness', 'profile', 'metal'].filter((other) => isOwn(design, other)), []);
  }
  const all = places.reduce((design, place) => own(design, place, DETAILS[place][1]), own(classic, 'width', 5));
  assert.deepEqual(ownProperties(all), ['width', 'details'], 'the three count once');
  assert.equal(isOwn(all, 'width'), true);
  // Nothing differs in the Classic pair, and a single ring has nothing to differ from.
  for (const design of [classic, single]) for (const property of ['width', 'details', ...places]) assert.equal(isOwn(design, property), false);
});

test('a shape that differs in its fine-tuning only', () => {
  assert.equal(fineTuningOnly(classic), false);
  assert.equal(fineTuningOnly(own(classic, 'profile', { type: 'court', dome: 0.4, inside: 0.22, edge: 0.6 })), true);
  assert.equal(fineTuningOnly(own(classic, 'profile', { type: 'flat', dome: 0, inside: 0, edge: 0.2 })), false);
  assert.equal(fineTuningOnly(own(classic, 'width', 5)), false);
  assert.equal(fineTuningOnly(single), false);
});

// ── Two designs: a link over an own design ──────────────────────────────────

const nothing = { metal: false, width: false, profile: false };

test('an equal design: nothing differs', () => {
  assert.deepEqual(compareDesigns(classic, firstDesign(library)), { same: true, lines: nothing, also: [] });
});

test('the three lines of a card: metal, widths, shape', () => {
  assert.deepEqual(compareDesigns(classic, own(classic, 'width', 5)), { same: false, lines: { ...nothing, width: true }, also: [] });
  assert.deepEqual(compareDesigns(classic, apply(classic, 'setMetal', { metal: 'gold-yellow-18k' })).lines, { ...nothing, metal: true });
  assert.deepEqual(compareDesigns(classic, own(classic, 'metal', 'platinum-950')).lines, { ...nothing, metal: true });
  assert.deepEqual(compareDesigns(classic, own(classic, 'profile', { type: 'flat', dome: 0, inside: 0, edge: 0.2 })), {
    same: false, lines: { ...nothing, profile: true }, also: [],
  });
});

test('whatever else differs, in the order of section 13: thickness, fine-tuning, details, sizes, names, number of rings', () => {
  const also = (other) => compareDesigns(classic, other).also;
  assert.deepEqual(also(apply(classic, 'setThickness', { thickness: 2 })), ['thickness']);
  assert.deepEqual(also(own(classic, 'thickness', 2)), ['thickness']);
  assert.deepEqual(also(apply(classic, 'tuneProfile', { dome: 0.4 })), ['tuning']);
  assert.deepEqual(also(own(classic, 'profile', { type: 'court', dome: 0.36, inside: 0.22, edge: 0.9 })), ['tuning']);
  // Since section 32 the finish is one of three places, which count as one thing (section 29).
  for (const [place, [setter, value]] of Object.entries(DETAILS)) {
    assert.deepEqual(also(apply(classic, setter, { [place]: value })), ['details'], place);
    assert.deepEqual(also(own(classic, place, value)), ['details'], place);
  }
  // Another size of the same choice is another design.
  const bevel = apply(classic, 'setEdges', { edges: { type: 'bevel', width: 0.8, depth: 0.6 } });
  assert.deepEqual(compareDesigns(bevel, apply(classic, 'setEdges', { edges: { type: 'bevel', width: 0.85, depth: 0.6 } })).also, ['details']);
  assert.deepEqual(compareDesigns(bevel, apply(classic, 'setEdges', { edges: { type: 'bevel', width: 0.8, depth: 0.6 } })), { same: true, lines: nothing, also: [] });
  assert.deepEqual(also(apply(classic, 'setSize', { ring: 1, diameter: 19, method: 'ruler' })), ['sizes']);
  // The same diameter found another way is another size: the sheet says how it was found.
  assert.deepEqual(also(apply(classic, 'setSize', { ring: 0, diameter: 17.5, method: 'known' })), ['sizes']);
  assert.deepEqual(also(apply(classic, 'setName', { ring: 0, name: 'Sam' })), ['names']);

  let other = apply(classic, 'setName', { ring: 1, name: 'Robin' });
  other = apply(other, 'setSize', { ring: 0, diameter: 18, method: 'screen' });
  other = apply(other, 'setSurface', { surface: MATTE });
  other = apply(other, 'setEdges', { edges: { type: 'step', level: 'lowered', width: 1, depth: 0.35 } });
  other = apply(other, 'tuneProfile', { edge: 0.3 });
  other = apply(other, 'setThickness', { thickness: 2.2 });
  assert.deepEqual(compareDesigns(classic, other), {
    same: false, lines: nothing, also: ['thickness', 'tuning', 'details', 'sizes', 'names'],
  });
});

test('a shape that differs is not also a fine-tuning that differs', () => {
  const flat = apply(classic, 'setProfile', { profile: 'flat' });
  const result = compareDesigns(classic, apply(flat, 'setThickness', { thickness: 1.7 }));
  assert.deepEqual(result.lines, { ...nothing, profile: true });
  assert.deepEqual(result.also, []);
});

test('one ring against a pair: the number of rings, and every line that shows something else', () => {
  // The Classic pair against the Classic ring alone: the cards read the same, but for one ring.
  assert.deepEqual(compareDesigns(classic, single), { same: false, lines: nothing, also: ['count'] });
  // A pair with a wider ring B shows "4.0 and 5.0 mm wide" against "4.0 mm wide".
  assert.deepEqual(compareDesigns(own(classic, 'width', 5), single), { same: false, lines: { ...nothing, width: true }, also: ['count'] });
  // Ring A's size is compared; ring B's has nothing to be compared with.
  assert.deepEqual(compareDesigns(classic, apply(single, 'setSize', { ring: 0, diameter: 18, method: 'known' })).also, ['sizes', 'count']);
  assert.deepEqual(compareDesigns(own(classic, 'thickness', 2), single).also, ['thickness', 'count']);
  assert.deepEqual(compareDesigns(own(classic, 'surface', MATTE), single).also, ['details', 'count']);
});

test('the order of the two designs does not matter', () => {
  const other = own(apply(classic, 'setSurface', { surface: MATTE }), 'width', 5);
  assert.deepEqual(compareDesigns(other, classic), compareDesigns(classic, other));
});

test('designs that differ only in whether the thickness follows show no difference', () => {
  // Classic at its suggested thickness, set by hand: the same rings, another text.
  const byHand = apply(apply(classic, 'setThickness', { thickness: 2 }), 'setThickness', { thickness: 1.7 });
  assert.equal(byHand.base.thicknessFollows, false);
  assert.deepEqual(compareDesigns(classic, byHand), { same: false, lines: nothing, also: [] });
});

// ── One step: what the undo line names ──────────────────────────────────────

test('a step on a shared control names its property and no ring', () => {
  const change = (name, args, before = classic) => changeOf(name, args, before, apply(before, name, args));
  assert.deepEqual(change('setWidth', { width: 5 }), { property: 'width', ring: null });
  assert.deepEqual(change('setThickness', { thickness: 2 }), { property: 'thickness', ring: null });
  assert.deepEqual(change('followThickness', {}, apply(classic, 'setThickness', { thickness: 2 })), { property: 'thickness', ring: null });
  assert.deepEqual(change('setProfile', { profile: 'flat' }), { property: 'profile', ring: null });
  assert.deepEqual(change('tuneProfile', { dome: 0.4 }), { property: 'tuning', ring: null });
  assert.deepEqual(change('resetProfile', {}, apply(classic, 'tuneProfile', { dome: 0.4 })), { property: 'tuning', ring: null });
  assert.deepEqual(change('setMetal', { metal: 'platinum-950' }), { property: 'metal', ring: null });
  for (const [place, [setter, value]] of Object.entries(DETAILS)) assert.deepEqual(change(setter, { [place]: value }), { property: place, ring: null });
});

test('a step on one ring names the ring', () => {
  const change = (name, args, before = classic) => changeOf(name, args, before, apply(before, name, args));
  assert.deepEqual(change('overrideRing', { ring: 1, property: 'width', value: 5 }), { property: 'width', ring: 1 });
  assert.deepEqual(change('overrideRing', { ring: 0, property: 'metal', value: 'platinum-950' }), { property: 'metal', ring: 0 });
  assert.deepEqual(change('linkRing', { ring: 1, property: 'width' }, own(classic, 'width', 5)), { property: 'width', ring: 1 });
  assert.deepEqual(change('setSize', { ring: 1, diameter: 19, method: 'ruler' }), { property: 'size', ring: 1 });
  assert.deepEqual(change('setName', { ring: 0, name: 'Sam' }), { property: 'name', ring: 0 });
  // One of the three places by itself, and the three together, as "Match ring A" gives them (section 29).
  for (const [place, [, value]] of Object.entries(DETAILS)) {
    assert.deepEqual(change('overrideRing', { ring: 0, property: place, value }), { property: place, ring: 0 });
    assert.deepEqual(change('linkRing', { ring: 1, property: place }, own(classic, place, value)), { property: place, ring: 1 });
    assert.deepEqual(change('linkRing', { ring: 1, property: 'details' }, own(classic, place, value)), { property: 'details', ring: 1 });
  }
});

test('a shape for one ring is a shape when its type changes, and fine-tuning when only the proportions do', () => {
  const change = (name, args, before = classic) => changeOf(name, args, before, apply(before, name, args));
  assert.deepEqual(change('overrideRing', { ring: 1, property: 'profile', value: { type: 'flat', dome: 0, inside: 0, edge: 0.2 } }), { property: 'profile', ring: 1 });
  assert.deepEqual(change('overrideRing', { ring: 1, property: 'profile', value: { type: 'court', dome: 0.4, inside: 0.22, edge: 0.6 } }), { property: 'tuning', ring: 1 });
  const tuned = own(classic, 'profile', { type: 'court', dome: 0.4, inside: 0.22, edge: 0.6 });
  assert.deepEqual(change('linkRing', { ring: 1, property: 'profile' }, tuned), { property: 'tuning', ring: 1 });
  const flat = own(classic, 'profile', { type: 'flat', dome: 0, inside: 0, edge: 0.2 });
  assert.deepEqual(change('linkRing', { ring: 0, property: 'profile' }, flat), { property: 'profile', ring: 0 });
});

test('with one ring no ring is named for what belongs to the design; its size and name are its own', () => {
  const change = (name, args) => changeOf(name, args, single, apply(single, name, args));
  assert.deepEqual(change('overrideRing', { ring: 0, property: 'width', value: 5 }), { property: 'width', ring: null });
  assert.deepEqual(change('setSize', { ring: 0, diameter: 18, method: 'known' }), { property: 'size', ring: 0 });
  assert.deepEqual(change('setName', { ring: 0, name: 'Sam' }), { property: 'name', ring: 0 });
});

test('a starting design, an opened link and the number of rings', () => {
  assert.deepEqual(changeOf('startFrom', { design: 'edge' }, classic, apply(classic, 'startFrom', { design: 'edge' })), { property: 'design', ring: null });
  // Opening a link is the store's `open`, not an operation.
  assert.deepEqual(changeOf('open', {}, classic, single), { property: 'design', ring: null });
  assert.deepEqual(changeOf('setRingCount', { count: 1 }, classic, single), { property: 'count', ring: null });
  assert.deepEqual(changeOf('setRingCount', { count: 2 }, single, classic), { property: 'count', ring: null });
});

test('an operation that does not exist is a mistake of the caller', () => {
  assert.throws(() => changeOf('paintRing', {}, classic, classic), RangeError);
});
