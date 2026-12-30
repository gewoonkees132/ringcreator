// Which ring a control changes, and through which operation (design document, sections 3.5,
// 4 and 15 "Base and own"). Every expectation is a sentence of those sections.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { firstDesign, ringDesign } from '../core/design.js';
import { standardProfile } from '../core/library.js';
import { applyOperation } from '../core/ops.js';
import { operationFor, ownOnStep, ringAlone } from '../ui/hand.js';

const library = loadLibrary();
const apply = (design, name, args) => applyOperation(design, name, args, library).design;
const own = (design, property, value) => apply(design, 'overrideRing', { ring: 1, property, value });
const classic = firstDesign(library);
const court = standardProfile(library, 'court');
const MATTE = { type: 'matte', where: 'between' };

/** What a control does to a design. `ring` is null for both rings. */
const use = (design, ring, what, value) => {
  const step = operationFor(what, value, { design, ring, library });
  return step ? apply(design, step.operation, step.args) : design;
};

test('on a shared step a control calls the base setter', () => {
  const step = (what, value) => operationFor(what, value, { design: classic, ring: null, library });
  assert.deepEqual(step('shape', 'flat'), { operation: 'setProfile', args: { profile: 'flat' } });
  assert.deepEqual(step('tuning', { dome: 0.4 }), { operation: 'tuneProfile', args: { dome: 0.4 } });
  assert.deepEqual(step('standard'), { operation: 'resetProfile', args: {} });
  assert.deepEqual(step('width', 5), { operation: 'setWidth', args: { width: 5 } });
  assert.deepEqual(step('thickness', 2), { operation: 'setThickness', args: { thickness: 2 } });
  assert.deepEqual(step('suggestion'), { operation: 'followThickness', args: {} });
  assert.deepEqual(step('metal', 'silver-925'), { operation: 'setMetal', args: { metal: 'silver-925' } });
  // Section 32: "take one whole value and set the base".
  assert.deepEqual(step('edges', { type: 'bevel', width: 0.8, depth: 0.6 }), { operation: 'setEdges', args: { edges: { type: 'bevel', width: 0.8, depth: 0.6 } } });
  assert.deepEqual(step('middle', { type: 'none' }), { operation: 'setMiddle', args: { middle: { type: 'none' } } });
  assert.deepEqual(step('surface', MATTE), { operation: 'setSurface', args: { surface: MATTE } });
});

test('a control that changes one ring calls overrideRing, always with the whole value', () => {
  const step = (what, value) => operationFor(what, value, { design: classic, ring: 0, library });
  const whole = (property, value) => ({ operation: 'overrideRing', args: { ring: 0, property, value } });
  // A shape card passes that shape at its standard fine-tuning.
  assert.deepEqual(step('shape', 'd-shape'), whole('profile', { type: 'd-shape', dome: 0.55, inside: 0, edge: 0.45 }));
  // A fine-tuning slider passes the ring's shape with the new proportion.
  assert.deepEqual(step('tuning', { dome: 0.4 }), whole('profile', { type: 'court', dome: 0.4, inside: 0.22, edge: 0.6 }));
  assert.deepEqual(step('width', 5), whole('width', 5));
  assert.deepEqual(step('thickness', 2), whole('thickness', 2));
  assert.deepEqual(step('metal', 'silver-925'), whole('metal', 'silver-925'));
  assert.deepEqual(step('edges', { type: 'bevel', width: 0.8, depth: 0.6 }), whole('edges', { type: 'bevel', width: 0.8, depth: 0.6 }));
  assert.deepEqual(step('middle', { type: 'none' }), whole('middle', { type: 'none' }));
  assert.deepEqual(step('surface', MATTE), whole('surface', MATTE));
});

test('a card of the shape the ring already has does nothing, its fine-tuning included', () => {
  const tuned = own(classic, 'profile', { ...court, dome: 0.5 });
  assert.equal(operationFor('shape', 'court', { design: tuned, ring: 1, library }), null);
  assert.equal(operationFor('shape', 'court', { design: tuned, ring: null, library }), null);
});

test('back to the standard shape, for one ring', () => {
  const tuned = own(classic, 'profile', { ...court, dome: 0.5 });
  assert.deepEqual(ringDesign(use(tuned, 1, 'standard'), 1).profile, court);
});

test('the suggestion for one ring is worked out for that ring, and following is off afterwards', () => {
  // Ring B 6.0 mm wide: court 1.3 + 0.1 × 6 = 1.9 mm. Ring A keeps its 1.7 mm.
  const wide = own(classic, 'width', 6);
  const done = use(wide, 1, 'suggestion');
  assert.equal(ringDesign(done, 1).thickness, 1.9);
  assert.equal(ringDesign(done, 0).thickness, 1.7);
  assert.equal(done.base.thicknessFollows, false);
});

test('the suggestion for one ring goes by its own edges: a raised one asks for 1.8 mm (section 28, D213)', () => {
  // Rounded all round, 4.0 mm wide: 1.7 mm, and with a raised edge 1.8.
  const raised = own(classic, 'edges', { type: 'step', level: 'raised', width: 0.8, depth: 0.35 });
  assert.deepEqual([0, 1].map((ring) => ringDesign(use(raised, ring, 'suggestion'), ring).thickness), [1.7, 1.8]);
});

test('a change here touches one value of one ring; nothing else moves (section 3.5)', () => {
  for (const ring of [0, 1]) {
    const changed = use(classic, ring, 'width', 5);
    assert.equal(ringDesign(changed, ring).width, 5);
    assert.deepEqual(ringDesign(changed, 1 - ring), ringDesign(classic, 1 - ring));
    assert.equal(ringDesign(changed, ring).thickness, 1.7);
  }
});

test('stepping past ring B\'s value never drags ring B along', () => {
  let design = own(classic, 'width', 5);
  for (const width of [4.5, 5, 5.5]) design = use(design, 0, 'width', width);
  assert.equal(ringDesign(design, 0).width, 5.5);
  assert.equal(ringDesign(design, 1).width, 5);
});

test('what a shared step opens on: the controls whose value ring B has of its own', () => {
  let design = own(own(own(classic, 'width', 5), 'surface', MATTE), 'profile', standardProfile(library, 'flat'));
  assert.deepEqual(ownOnStep('width', design), ['width']);
  assert.deepEqual(ownOnStep('metal', design), ['surface']);
  // "D102 holds for each place by itself" (section 29): one place says nothing of the others.
  assert.deepEqual(ownOnStep('metal', own(design, 'edges', { type: 'beads', size: 0.5 })), ['edges', 'surface']);
  assert.deepEqual(ownOnStep('shape', design), ['profile']);
  for (const step of ['start', 'each', 'done']) assert.deepEqual(ownOnStep(step, design), []);
  design = apply(design, 'setRingCount', { count: 1 });
  assert.deepEqual(ownOnStep('width', design), []);
});

test('one ring by itself: the design of that ring, for a picture that shows only it', () => {
  const design = own(own(classic, 'width', 5), 'metal', 'platinum-950');
  const alone = ringAlone(design, 1);
  assert.equal(alone.rings.length, 1);
  assert.equal(alone.rings[0].size.diameter, 20);
  assert.equal(ringDesign(alone, 0).width, 5);
  assert.equal(ringDesign(alone, 0).metal, 'platinum-950');
  // What ring B does makes no other picture of ring A.
  assert.deepEqual(ringAlone(design, 0), ringAlone(classic, 0));
});
