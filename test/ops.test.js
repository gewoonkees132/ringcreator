// The named operations (design document, section 15; the pair, section 4).
// Expected values come from the document: its table of operations, the paragraphs "Base and
// own" and "Thickness following, exactly", the starting designs of 3.1 and the thickness
// formulas of 3.3.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import { randomSource } from './helpers/random.js';
import { firstDesign, readDesign, ringDesign, writeDesign } from '../core/design.js';
import { OPERATIONS, applyOperation, startingDesignOf } from '../core/ops.js';

const library = loadLibrary();
const CLASSIC = '{"schema":"ringcreator.design","version":1,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":true,"metal":"gold-yellow-14k","finish":"polished","details":[]},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"}}]}';

const COURT = { type: 'court', dome: 0.36, inside: 0.22, edge: 0.6 };
const FLAT = { type: 'flat', dome: 0, inside: 0, edge: 0.2 };

const pair = () => firstDesign(library);
const single = () => firstDesign(library, 1);
const run = (design, name, args = {}) => applyOperation(design, name, args, library);
/** Applies operations one after another: [name, args] pairs. */
const after = (design, ...steps) => steps.reduce((d, [name, args]) => run(d, name, args).design, design);
const follows = (design) => design.base.thicknessFollows;
const ownOf = (design) => design.rings[1].own ?? {};
const text = writeDesign;
/** In normal form: read back and cleaned, it is the same text and nothing is noted. */
function assertNormalForm(design, message) {
  const again = readDesign(text(design), library);
  assert.equal(again.status, 'ok', message);
  assert.equal(text(again.design), text(design), message);
  assert.deepEqual(again.notes, [], `${message}: ${text(design)}`);
}

// ── The list ────────────────────────────────────────────────────────────────

test('the list of operations is the table of section 15, as data', () => {
  assert.deepEqual(OPERATIONS.map((operation) => operation.name), ['startFrom', 'setRingCount', 'setProfile', 'tuneProfile',
    'resetProfile', 'setWidth', 'setThickness', 'followThickness', 'setMetal', 'setFinish', 'setSize', 'setName',
    'overrideRing', 'linkRing']);
  const args = Object.fromEntries(OPERATIONS.map((operation) => [operation.name, operation.arguments.map((a) => a.name)]));
  assert.deepEqual(args, {
    startFrom: ['design'], setRingCount: ['count', 'size', 'name'], setProfile: ['profile'], tuneProfile: ['dome', 'inside', 'edge'],
    resetProfile: [], setWidth: ['width'], setThickness: ['thickness'], followThickness: [], setMetal: ['metal'], setFinish: ['finish'],
    setSize: ['ring', 'diameter', 'method'], setName: ['ring', 'name'], overrideRing: ['ring', 'property', 'value'], linkRing: ['ring', 'property'],
  });
  for (const operation of OPERATIONS) {
    assert.ok(operation.description.length > 10, operation.name);
    for (const argument of operation.arguments) assert.ok(argument.type && argument.description, `${operation.name}.${argument.name}`);
  }
});

test('an operation that does not exist is an error', () => {
  assert.throws(() => run(pair(), 'addStone', {}), /addStone/);
});

test('an operation never changes the design it is given', () => {
  const design = pair();
  const before = text(design);
  run(design, 'setWidth', { width: 6 });
  run(design, 'overrideRing', { ring: 0, property: 'metal', value: 'platinum-950' });
  assert.equal(text(design), before);
  assert.throws(() => { design.base.width = 9; }, TypeError, 'a design cannot be changed from outside');
});

// ── startFrom ───────────────────────────────────────────────────────────────

test('startFrom sets shape, width, thickness, metal and finish of a starting design', () => {
  // Section 3.1: Flat is flat, 5.0 × 1.6, platinum. Flat's standard edge is 0.20 (section 14).
  const { design } = run(pair(), 'startFrom', { design: 'flat' });
  assert.deepEqual(design.base, { profile: FLAT, width: 5, thickness: 1.6, thicknessFollows: true, metal: 'platinum-950', finish: 'polished', details: [] });
  assert.deepEqual(design.rings, pair().rings);
});

test('a starting design keeps its own thickness, which need not be the suggestion, and the following is on', () => {
  // Slim: court 2.5 × 1.5; the suggestion is 1.3 + 0.25 = 1.55 → 1.6.
  const { design } = run(pair(), 'startFrom', { design: 'slim' });
  assert.equal(design.base.thickness, 1.5);
  assert.equal(follows(design), true);
});

test('Soft makes ring B wider, so there the following is off', () => {
  const { design } = run(pair(), 'startFrom', { design: 'soft' });
  assert.equal(text(design), '{"schema":"ringcreator.design","version":1,"base":{"profile":{"type":"d-shape","dome":0.55,"inside":0,"edge":0.45},"width":3,"thickness":1.7,"thicknessFollows":false,"metal":"gold-yellow-14k","finish":"polished","details":[]},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"},"own":{"width":5}}]}');
});

test('with one ring Soft has no own values and the following is on', () => {
  const { design } = run(single(), 'startFrom', { design: 'soft' });
  assert.equal(design.base.width, 3);
  assert.equal(follows(design), true);
  assert.equal(design.rings.length, 1);
});

test('startFrom removes everything that differed, and keeps sizes, names and the number of rings', () => {
  const mine = after(pair(),
    ['setSize', { ring: 0, diameter: 16.5, method: 'ruler' }], ['setName', { ring: 0, name: 'Sam' }], ['setName', { ring: 1, name: 'Robin' }],
    ['overrideRing', { ring: 1, property: 'metal', value: 'platinum-950' }], ['overrideRing', { ring: 1, property: 'finish', value: 'matte' }],
    ['overrideRing', { ring: 1, property: 'thickness', value: 2 }], ['overrideRing', { ring: 1, property: 'profile', value: FLAT }],
    ['tuneProfile', { edge: 0.9 }]);
  const { design } = run(mine, 'startFrom', { design: 'ridge' });
  // Ridge: knife-edge 4.0 × 2.0, white gold 14 k; standard 0.62, 0.14, 0.70.
  assert.deepEqual(design.base.profile, { type: 'knife-edge', dome: 0.62, inside: 0.14, edge: 0.7 });
  assert.equal(design.base.metal, 'gold-white-14k');
  assert.deepEqual(design.rings, [
    { size: { diameter: 16.5, method: 'ruler' }, name: 'Sam' },
    { size: { diameter: 20, method: 'average' }, name: 'Robin' },
  ]);
  assert.equal(follows(design), true);
});

test('startFrom is no setter: it switches the following on also when no value changes', () => {
  const stopped = after(pair(), ['setThickness', { thickness: 2 }], ['setThickness', { thickness: 1.7 }]);
  assert.equal(follows(stopped), false);
  const { design } = run(stopped, 'startFrom', { design: 'classic' });
  assert.equal(text(design), CLASSIC);
});

test('startFrom with an unknown design is an error', () => {
  assert.throws(() => run(pair(), 'startFrom', { design: 'signet' }), RangeError);
});

test('which starting design a design still is', () => {
  // Section 3.1: the card shows as chosen while the design has that card's shape at its standard
  // fine-tuning, its widths, thickness, metal and finish; with one ring, ring A alone is compared.
  assert.equal(startingDesignOf(pair(), library), 'classic');
  for (const id of ['classic', 'slim', 'flat', 'soft', 'bold', 'ridge']) {
    assert.equal(startingDesignOf(after(pair(), ['startFrom', { design: id }]), library), id);
    assert.equal(startingDesignOf(after(single(), ['startFrom', { design: id }]), library), id);
  }
  // Sizes and names do not count.
  assert.equal(startingDesignOf(after(pair(), ['setSize', { ring: 0, diameter: 18, method: 'known' }], ['setName', { ring: 1, name: 'Robin' }]), library), 'classic');
  // Each of the five things does.
  for (const step of [['setWidth', { width: 4.5 }], ['setThickness', { thickness: 1.8 }], ['setMetal', { metal: 'gold-yellow-18k' }],
    ['setFinish', { finish: 'matte' }], ['tuneProfile', { edge: 0.5 }], ['setProfile', { profile: 'flat' }],
    ['overrideRing', { ring: 1, property: 'finish', value: 'matte' }]]) {
    assert.equal(startingDesignOf(after(pair(), step), library), null, step[0]);
  }
  // Soft as a pair needs ring B at 5 mm; as one ring, ring A alone.
  const soft = after(pair(), ['startFrom', { design: 'soft' }]);
  assert.equal(startingDesignOf(after(soft, ['linkRing', { ring: 1, property: 'width' }]), library), null);
  assert.equal(startingDesignOf(after(soft, ['setRingCount', { count: 1 }]), library), 'soft');
  // Thickness following or not makes no difference to the card.
  assert.equal(startingDesignOf(after(pair(), ['setThickness', { thickness: 2 }], ['setThickness', { thickness: 1.7 }]), library), 'classic');
});

// ── setRingCount ────────────────────────────────────────────────────────────

test('to one ring: ring B goes with its own values, ring A is unchanged', () => {
  const two = after(pair(), ['overrideRing', { ring: 1, property: 'width', value: 5 }], ['setName', { ring: 0, name: 'Sam' }]);
  const { design } = run(two, 'setRingCount', { count: 1 });
  assert.deepEqual(design.rings, [{ size: { diameter: 17.5, method: 'average' }, name: 'Sam' }]);
  assert.deepEqual(design.base, two.base); // the following too: setRingCount does not touch it
  assert.equal(follows(design), false);
});

test('to two rings: a ring B without own values, at 20.0 mm, not measured and without a name', () => {
  const { design } = run(single(), 'setRingCount', { count: 2 });
  assert.equal(text(design), CLASSIC);
});

test('to two rings with the size and the name ring B last had', () => {
  const { design } = run(single(), 'setRingCount', { count: 2, size: { diameter: 19.25, method: 'screen' }, name: 'Robin' });
  assert.deepEqual(design.rings[1], { size: { diameter: 19.25, method: 'screen' }, name: 'Robin' });
  // A size outside the range moves to the nearest end, and the operation says so.
  const moved = run(single(), 'setRingCount', { count: 2, size: { diameter: 30, method: 'known' } });
  assert.equal(moved.design.rings[1].size.diameter, 24);
  assert.deepEqual(moved.notes, [{ code: 'size-max', ring: 1, property: 'size', value: 24 }]);
});

test('the number of rings the design already has changes nothing', () => {
  const two = pair();
  assert.equal(run(two, 'setRingCount', { count: 2, name: 'Robin' }).design, two);
  const one = single();
  assert.equal(run(one, 'setRingCount', { count: 1 }).design, one);
  assert.throws(() => run(two, 'setRingCount', { count: 3 }), RangeError);
});

// ── The base setters ────────────────────────────────────────────────────────

test('setProfile sets the shape at its standard fine-tuning; width stays; thickness follows', () => {
  // Flat, 4 mm: 1.4 + 0.05 × 4 = 1.6.
  const { design } = run(pair(), 'setProfile', { profile: 'flat' });
  assert.deepEqual(design.base.profile, FLAT);
  assert.equal(design.base.width, 4);
  assert.equal(design.base.thickness, 1.6);
  assert.equal(follows(design), true);
});

test('setProfile leaves a thickness that was set by hand', () => {
  const { design } = run(after(pair(), ['setThickness', { thickness: 2.2 }]), 'setProfile', { profile: 'flat' });
  assert.equal(design.base.thickness, 2.2);
  assert.equal(follows(design), false);
});

test('the shape the base already has changes nothing, so a fine-tuned shape is not reset', () => {
  const tuned = after(pair(), ['tuneProfile', { dome: 0.5 }]);
  assert.equal(run(tuned, 'setProfile', { profile: 'court' }).design, tuned);
  assert.throws(() => run(tuned, 'setProfile', { profile: 'signet' }), RangeError);
});

test('tuneProfile changes the fine-tuning within the ranges of the shape', () => {
  let result = run(pair(), 'tuneProfile', { dome: 0.5 });
  assert.deepEqual(result.design.base.profile, { type: 'court', dome: 0.5, inside: 0.22, edge: 0.6 });
  assert.deepEqual(result.notes, []);
  assert.equal(result.design.base.thickness, 1.7); // fine-tuning is no change of shape: nothing follows
  result = run(pair(), 'tuneProfile', { dome: 0.335, inside: 0.3, edge: 0 });
  assert.deepEqual(result.design.base.profile, { type: 'court', dome: 0.34, inside: 0.3, edge: 0 });
  // Court: dome 0.20–0.55, inside 0.10–0.35 (section 14).
  result = run(pair(), 'tuneProfile', { dome: 0.9, inside: 0 });
  assert.deepEqual(result.design.base.profile, { type: 'court', dome: 0.55, inside: 0.1, edge: 0.6 });
  assert.deepEqual(result.notes, [{ code: 'tuning-max', property: 'dome', value: 0.55 }, { code: 'tuning-min', property: 'inside', value: 0.1 }]);
  // A value the shape does not use stays 0.
  const flat = after(pair(), ['setProfile', { profile: 'flat' }]);
  assert.equal(run(flat, 'tuneProfile', { dome: 0.4 }).design, flat);
  assert.equal(run(pair(), 'tuneProfile', { dome: 0.36 }).design.base.thicknessFollows, true);
  assert.throws(() => run(pair(), 'tuneProfile', { dome: '0.5' }), TypeError);
});

test('resetProfile puts the shape back at its standard fine-tuning', () => {
  const tuned = after(pair(), ['tuneProfile', { dome: 0.5, inside: 0.3, edge: 0.1 }]);
  assert.equal(text(run(tuned, 'resetProfile').design), CLASSIC);
  const untouched = pair();
  assert.equal(run(untouched, 'resetProfile').design, untouched);
});

test('setWidth sets the width, and the thickness follows while it should', () => {
  // Court, 5 mm: 1.3 + 0.5 = 1.8.
  const { design } = run(pair(), 'setWidth', { width: 5 });
  assert.equal(design.base.width, 5);
  assert.equal(design.base.thickness, 1.8);
  assert.equal(follows(design), true);
  const byHand = after(pair(), ['setThickness', { thickness: 2.2 }], ['setWidth', { width: 5 }]);
  assert.equal(byHand.base.thickness, 2.2);
});

test('a width that cannot be made moves to the nearest end, and the operation says so', () => {
  let result = run(pair(), 'setWidth', { width: 12 });
  assert.equal(result.design.base.width, 10);
  assert.deepEqual(result.notes, [{ code: 'width-max', property: 'width', value: 10 }]);
  result = run(pair(), 'setWidth', { width: 1 });
  assert.equal(result.design.base.width, 1.5);
  assert.deepEqual(result.notes, [{ code: 'width-min', property: 'width', value: 1.5 }]);
  // A typed width lands on 0.1 mm.
  assert.equal(run(pair(), 'setWidth', { width: 4.26 }).design.base.width, 4.3);
  assert.throws(() => run(pair(), 'setWidth', { width: '5' }), TypeError);
  assert.throws(() => run(pair(), 'setWidth', { width: NaN }), TypeError);
  assert.throws(() => run(pair(), 'setWidth', {}), TypeError);
});

test('setThickness sets the thickness and stops the following', () => {
  const { design } = run(pair(), 'setThickness', { thickness: 2 });
  assert.equal(design.base.thickness, 2);
  assert.equal(follows(design), false);
  // After that a change of shape or width leaves the thickness alone.
  assert.equal(after(design, ['setWidth', { width: 6 }], ['setProfile', { profile: 'half-round' }]).base.thickness, 2);
});

test('a thickness that cannot be made moves to the nearest end (D56)', () => {
  let result = run(pair(), 'setThickness', { thickness: 0.5 });
  assert.equal(result.design.base.thickness, 0.8);
  assert.deepEqual(result.notes, [{ code: 'thickness-min', property: 'thickness', value: 0.8 }]);
  result = run(pair(), 'setThickness', { thickness: 3.4 });
  assert.equal(result.design.base.thickness, 3);
  assert.deepEqual(result.notes, [{ code: 'thickness-max', property: 'thickness', value: 3 }]);
});

test('a setter asked for the value the design already has returns it unchanged, the following included', () => {
  const design = pair();
  assert.equal(run(design, 'setThickness', { thickness: 1.7 }).design, design);
  assert.equal(run(design, 'setWidth', { width: 4 }).design, design);
  assert.equal(run(design, 'setMetal', { metal: 'gold-yellow-14k' }).design, design);
  assert.equal(run(design, 'setFinish', { finish: 'polished' }).design, design);
  assert.equal(run(design, 'tuneProfile', { dome: 0.36, inside: 0.22, edge: 0.6 }).design, design);
  assert.equal(run(design, 'setSize', { ring: 0, diameter: 17.5, method: 'average' }).design, design);
  assert.equal(run(design, 'setName', { ring: 0, name: '' }).design, design);
  assert.equal(run(design, 'overrideRing', { ring: 1, property: 'thickness', value: 1.7 }).design, design);
  assert.equal(run(design, 'overrideRing', { ring: 0, property: 'width', value: 4 }).design, design);
  assert.equal(run(design, 'linkRing', { ring: 1, property: 'width' }).design, design);
  // A thickness that is moved onto the present value changes nothing either.
  const thinnest = after(design, ['setThickness', { thickness: 0.8 }]);
  assert.equal(run(thinnest, 'setThickness', { thickness: 0.3 }).design, thinnest);
});

test('followThickness sets the suggestion and switches the following on', () => {
  const byHand = after(pair(), ['setThickness', { thickness: 2.2 }], ['setWidth', { width: 5 }]);
  const { design } = run(byHand, 'followThickness');
  assert.equal(design.base.thickness, 1.8); // court, 5 mm
  assert.equal(follows(design), true);
});

test('followThickness is no setter: it switches the following on also when the thickness is the suggestion already', () => {
  const stopped = after(pair(), ['setThickness', { thickness: 2 }], ['setThickness', { thickness: 1.7 }]);
  assert.equal(follows(stopped), false);
  assert.equal(text(run(stopped, 'followThickness').design), CLASSIC);
  // And on a starting design that sits under its suggestion it moves the thickness.
  const slim = after(pair(), ['startFrom', { design: 'slim' }]);
  assert.equal(run(slim, 'followThickness').design.base.thickness, 1.6);
});

test('followThickness leaves the following off while ring B has its own shape, width or thickness', () => {
  for (const [property, value] of [['width', 5], ['profile', FLAT], ['thickness', 2.5]]) {
    const differing = after(pair(), ['overrideRing', { ring: 1, property, value }], ['setThickness', { thickness: 2 }]);
    const { design } = run(differing, 'followThickness');
    assert.equal(design.base.thickness, 1.7, property);
    assert.equal(follows(design), false, property);
  }
  // An own metal or finish does not stand in the way.
  const metal = after(pair(), ['overrideRing', { ring: 1, property: 'metal', value: 'platinum-950' }], ['setThickness', { thickness: 2 }]);
  assert.equal(follows(run(metal, 'followThickness').design), true);
});

test('followThickness switches the following on when the suggestion makes ring B\'s own thickness the same', () => {
  // Base 2.0, ring B 1.7 of its own. The suggestion for a 4 mm court is 1.7: with the design
  // back in normal form ring B has nothing of its own left.
  const design = after(pair(), ['setThickness', { thickness: 2 }], ['overrideRing', { ring: 1, property: 'thickness', value: 1.7 }]);
  assert.deepEqual(ownOf(design), { thickness: 1.7 });
  assert.equal(text(run(design, 'followThickness').design), CLASSIC);
});

test('setMetal and setFinish change ring A, and ring B with it unless it has its own', () => {
  let design = after(pair(), ['setMetal', { metal: 'platinum-950' }], ['setFinish', { finish: 'matte' }]);
  assert.equal(ringDesign(design, 1).metal, 'platinum-950');
  assert.equal(ringDesign(design, 1).finish, 'matte');
  assert.equal(follows(design), true);
  design = after(pair(), ['overrideRing', { ring: 1, property: 'metal', value: 'silver-925' }], ['setMetal', { metal: 'platinum-950' }]);
  assert.equal(ringDesign(design, 0).metal, 'platinum-950');
  assert.equal(ringDesign(design, 1).metal, 'silver-925');
  assert.throws(() => run(pair(), 'setMetal', { metal: 'titanium' }), RangeError);
  assert.throws(() => run(pair(), 'setFinish', { finish: 'hammered' }), RangeError);
});

test('a base setter that lands on ring B\'s value makes the rings the same, and does not switch the following on', () => {
  const soft = after(pair(), ['startFrom', { design: 'soft' }]); // base 3 mm, ring B 5 mm
  const { design } = run(soft, 'setWidth', { width: 5 });
  assert.equal(design.base.width, 5);
  assert.equal('own' in design.rings[1], false);
  assert.equal(follows(design), false);
  assert.equal(design.base.thickness, 1.7);
});

// ── Sizes and names ─────────────────────────────────────────────────────────

test('setSize sets one ring\'s size and how it was found', () => {
  const { design, notes } = run(pair(), 'setSize', { ring: 1, diameter: 19.25, method: 'screen' });
  assert.deepEqual(design.rings[1].size, { diameter: 19.25, method: 'screen' });
  assert.deepEqual(design.rings[0], pair().rings[0]);
  assert.deepEqual(notes, []);
  // A typed US 8 keeps its exact diameter (section 5).
  assert.equal(run(pair(), 'setSize', { ring: 0, diameter: 18.14, method: 'known' }).design.rings[0].size.diameter, 18.14);
});

test('a size outside 14 to 24 mm moves to the nearest end', () => {
  let result = run(pair(), 'setSize', { ring: 0, diameter: 25, method: 'known' });
  assert.equal(result.design.rings[0].size.diameter, 24);
  assert.deepEqual(result.notes, [{ code: 'size-max', ring: 0, property: 'size', value: 24 }]);
  result = run(pair(), 'setSize', { ring: 1, diameter: 12.5, method: 'ruler' });
  assert.equal(result.design.rings[1].size.diameter, 14);
  assert.deepEqual(result.notes, [{ code: 'size-min', ring: 1, property: 'size', value: 14 }]);
});

test('a size that is not measured is one of the two average sizes', () => {
  // "I don't know yet" and the Smaller or Larger switch (section 5).
  const measured = after(pair(), ['setSize', { ring: 0, diameter: 16.5, method: 'ruler' }]);
  assert.deepEqual(run(measured, 'setSize', { ring: 0, diameter: 17.5, method: 'average' }).design.rings[0].size, { diameter: 17.5, method: 'average' });
  assert.deepEqual(run(measured, 'setSize', { ring: 0, diameter: 20, method: 'average' }).design.rings[0].size, { diameter: 20, method: 'average' });
  // Any other diameter moves to the nearer of the two, and the operation says so.
  const moved = run(measured, 'setSize', { ring: 0, diameter: 16.5, method: 'average' });
  assert.deepEqual(moved.design.rings[0].size, { diameter: 17.5, method: 'average' });
  assert.deepEqual(moved.notes, [{ code: 'average-moved', ring: 0, property: 'size', value: 17.5 }]);
  assert.deepEqual(run(pair(), 'setSize', { ring: 0, diameter: 18, method: 'average' }).notes, [{ code: 'average-moved', ring: 0, property: 'size', value: 17.5 }]);
  assert.deepEqual(run(measured, 'setSize', { ring: 0, diameter: 20, method: 'average' }).notes, []);
});

test('a width or thickness halfway between two steps goes up', () => {
  assert.equal(run(pair(), 'setWidth', { width: 4.35 }).design.base.width, 4.4);
  assert.equal(run(pair(), 'setThickness', { thickness: 1.85 }).design.base.thickness, 1.9);
  // Just over the widest by rounding is still the widest, without a note; a step beyond it is not.
  assert.deepEqual(run(pair(), 'setWidth', { width: 10.04 }).notes, []);
  assert.deepEqual(run(pair(), 'setWidth', { width: 10.05 }).notes, [{ code: 'width-max', property: 'width', value: 10 }]);
});

test('fine-tuning and resetting a shape do not make the thickness follow', () => {
  // Section 15's table gives "thickness follows if it should" to setProfile and setWidth only.
  // Slim is 1.5 mm thick with the following on, and its suggestion is 1.6 mm.
  const slim = after(pair(), ['startFrom', { design: 'slim' }]);
  const tuned = after(slim, ['tuneProfile', { dome: 0.4 }]);
  assert.equal(tuned.base.thickness, 1.5);
  assert.equal(follows(tuned), true);
  const reset = after(tuned, ['resetProfile', {}]);
  assert.equal(reset.base.thickness, 1.5);
  assert.equal(follows(reset), true);
});

test('setSize refuses a ring that is not there and a way of measuring that does not exist', () => {
  assert.throws(() => run(single(), 'setSize', { ring: 1, diameter: 18, method: 'known' }), RangeError);
  assert.throws(() => run(pair(), 'setSize', { ring: 2, diameter: 18, method: 'known' }), RangeError);
  assert.throws(() => run(pair(), 'setSize', { ring: 0, diameter: 18, method: 'guess' }), RangeError);
  assert.throws(() => run(pair(), 'setSize', { ring: 0, diameter: '18', method: 'known' }), TypeError);
});

test('setName sets or clears one ring\'s name, up to 24 characters', () => {
  let design = after(pair(), ['setName', { ring: 0, name: 'Sam' }], ['setName', { ring: 1, name: 'Robin' }]);
  assert.deepEqual(design.rings.map((ring) => ring.name), ['Sam', 'Robin']);
  design = after(design, ['setName', { ring: 0, name: '' }]);
  assert.equal('name' in design.rings[0], false);
  assert.equal(design.rings[1].name, 'Robin');
  assert.equal('name' in after(design, ['setName', { ring: 1 }]).rings[1], false);
  const long = run(pair(), 'setName', { ring: 1, name: 'Maximiliaan-Alexander van der Heijden' });
  assert.equal(long.design.rings[1].name, 'Maximiliaan-Alexander va');
  assert.deepEqual(long.notes, [{ code: 'name-cut', ring: 1, property: 'name', value: 'Maximiliaan-Alexander va' }]);
  assert.throws(() => run(pair(), 'setName', { ring: 0, name: 7 }), TypeError);
  // Signs that turn the text, and spaces at the ends, come off without a word (D136).
  const bare = run(pair(), 'setName', { ring: 0, name: ' \u202eSam ' });
  assert.equal(bare.design.rings[0].name, 'Sam');
  assert.deepEqual(bare.notes, []);
  const untouched = pair();
  assert.equal(run(untouched, 'setName', { ring: 0, name: ' \u200f ' }).design, untouched);
});

// ── overrideRing ────────────────────────────────────────────────────────────

test('overrideRing for ring B makes the value its own', () => {
  const { design } = run(pair(), 'overrideRing', { ring: 1, property: 'width', value: 5 });
  // The example of section 14, without its sizes and names: the base as it was, ring B 5 mm.
  const expected = JSON.parse(CLASSIC);
  expected.base.thicknessFollows = false;
  expected.rings[1].own = { width: 5 };
  assert.equal(text(design), JSON.stringify(expected));
});

test('overrideRing for ring A moves the base, and ring B keeps the old value as its own', () => {
  const { design } = run(pair(), 'overrideRing', { ring: 0, property: 'width', value: 5 });
  assert.equal(design.base.width, 5);
  assert.deepEqual(ownOf(design), { width: 4 });
  // Nothing else moves: the thickness does not follow ring A's new width.
  assert.equal(design.base.thickness, 1.7);
  assert.equal(follows(design), false);
});

test('overrideRing for ring A leaves ring B the own value it already has', () => {
  const differing = after(pair(), ['overrideRing', { ring: 1, property: 'width', value: 5 }]);
  let { design } = run(differing, 'overrideRing', { ring: 0, property: 'width', value: 6 });
  assert.equal(design.base.width, 6);
  assert.deepEqual(ownOf(design), { width: 5 });
  // Bringing ring A to ring B's value makes them the same (D84).
  ({ design } = run(differing, 'overrideRing', { ring: 0, property: 'width', value: 5 }));
  assert.equal(design.base.width, 5);
  assert.equal('own' in design.rings[1], false);
});

test('overrideRing touches one value of one ring: nothing else moves', () => {
  const start = after(pair(), ['setName', { ring: 0, name: 'Sam' }], ['overrideRing', { ring: 1, property: 'finish', value: 'matte' }]);
  const values = { profile: { type: 'd-shape', dome: 0.5, inside: 0, edge: 0.3 }, width: 6.5, thickness: 2.4, metal: 'silver-925', finish: 'matte' };
  for (const ring of [0, 1]) {
    for (const [property, value] of Object.entries(values)) {
      const { design } = run(start, 'overrideRing', { ring, property, value });
      const other = 1 - ring;
      assert.deepEqual(ringDesign(design, other), ringDesign(start, other), `ring ${ring} ${property}: the other ring`);
      assert.deepEqual(ringDesign(design, ring), { ...ringDesign(start, ring), [property]: value }, `ring ${ring} ${property}: this ring`);
      assert.deepEqual(design.rings.map((r) => [r.size, r.name]), start.rings.map((r) => [r.size, r.name]));
    }
  }
});

test('overrideRing with the value the ring already shows changes nothing', () => {
  const design = pair();
  for (const ring of [0, 1]) {
    for (const [property, value] of [['profile', COURT], ['width', 4], ['thickness', 1.7], ['metal', 'gold-yellow-14k'], ['finish', 'polished']]) {
      assert.equal(run(design, 'overrideRing', { ring, property, value }).design, design, `ring ${ring} ${property}`);
    }
  }
});

test('overrideRing takes a whole shape and keeps it within the ranges of that shape', () => {
  const { design, notes } = run(pair(), 'overrideRing', { ring: 1, property: 'profile', value: { type: 'half-round', dome: 0.5, inside: 0.2, edge: 0.5 } });
  // Half-round: dome 0.75–0.90, no inside curve (section 14).
  assert.deepEqual(ownOf(design), { profile: { type: 'half-round', dome: 0.75, inside: 0, edge: 0.5 } });
  assert.deepEqual(notes, [{ code: 'tuning-min', ring: 1, property: 'dome', value: 0.75 }, { code: 'tuning-max', ring: 1, property: 'inside', value: 0 }]);
  assert.throws(() => run(pair(), 'overrideRing', { ring: 1, property: 'profile', value: 'flat' }), TypeError);
  assert.throws(() => run(pair(), 'overrideRing', { ring: 1, property: 'profile', value: { type: 'signet', dome: 0, inside: 0, edge: 0 } }), RangeError);
  assert.throws(() => run(pair(), 'overrideRing', { ring: 1, property: 'profile', value: { type: 'flat', dome: 0, inside: 0 } }), TypeError);
});

test('overrideRing moves a width or thickness that cannot be made, and says for which ring', () => {
  const { design, notes } = run(pair(), 'overrideRing', { ring: 1, property: 'thickness', value: 0.2 });
  assert.deepEqual(ownOf(design), { thickness: 0.8 });
  assert.deepEqual(notes, [{ code: 'thickness-min', ring: 1, property: 'thickness', value: 0.8 }]);
});

test('overrideRing refuses what it does not know', () => {
  assert.throws(() => run(pair(), 'overrideRing', { ring: 1, property: 'size', value: 18 }), RangeError);
  assert.throws(() => run(pair(), 'overrideRing', { ring: 1, property: 'metal', value: 'titanium' }), RangeError);
  assert.throws(() => run(pair(), 'overrideRing', { ring: 1, property: 'finish', value: 'hammered' }), RangeError);
  assert.throws(() => run(pair(), 'overrideRing', { ring: 2, property: 'width', value: 5 }), RangeError);
  assert.throws(() => run(single(), 'overrideRing', { ring: 1, property: 'width', value: 5 }), RangeError);
  assert.throws(() => run(pair(), 'overrideRing', { ring: 1, property: 'width', value: '5' }), TypeError);
});

test('with one ring, overrideRing does what the base setters do', () => {
  // Width: thickness follows, as with setWidth. Court, 5 mm: 1.8.
  let { design } = run(single(), 'overrideRing', { ring: 0, property: 'width', value: 5 });
  assert.equal(text(design), text(after(single(), ['setWidth', { width: 5 }])));
  assert.equal(design.base.thickness, 1.8);
  assert.equal(follows(design), true);
  // Thickness: stops the following, as setThickness does.
  ({ design } = run(single(), 'overrideRing', { ring: 0, property: 'thickness', value: 2 }));
  assert.equal(text(design), text(after(single(), ['setThickness', { thickness: 2 }])));
  ({ design } = run(single(), 'overrideRing', { ring: 0, property: 'metal', value: 'platinum-950' }));
  assert.equal(text(design), text(after(single(), ['setMetal', { metal: 'platinum-950' }])));
  ({ design } = run(single(), 'overrideRing', { ring: 0, property: 'finish', value: 'matte' }));
  assert.equal(text(design), text(after(single(), ['setFinish', { finish: 'matte' }])));
  // A shape: setProfile, then tuneProfile. Flat at 4 mm suggests 1.6.
  ({ design } = run(single(), 'overrideRing', { ring: 0, property: 'profile', value: { type: 'flat', dome: 0, inside: 0, edge: 0.5 } }));
  assert.equal(text(design), text(after(single(), ['setProfile', { profile: 'flat' }], ['tuneProfile', { dome: 0, inside: 0, edge: 0.5 }])));
  assert.deepEqual(design.base.profile, { type: 'flat', dome: 0, inside: 0, edge: 0.5 });
  assert.equal(design.base.thickness, 1.6);
  // The same shape, fine-tuned: the shape is not reset first.
  ({ design } = run(single(), 'overrideRing', { ring: 0, property: 'profile', value: { ...COURT, dome: 0.5 } }));
  assert.deepEqual(design.base.profile, { ...COURT, dome: 0.5 });
});

// ── linkRing ────────────────────────────────────────────────────────────────

test('linkRing for ring B: its own value goes', () => {
  const differing = after(pair(), ['overrideRing', { ring: 1, property: 'width', value: 5 }], ['overrideRing', { ring: 1, property: 'metal', value: 'platinum-950' }]);
  const { design } = run(differing, 'linkRing', { ring: 1, property: 'width' });
  assert.deepEqual(ownOf(design), { metal: 'platinum-950' });
  assert.equal(ringDesign(design, 1).width, 4);
  assert.equal(ringDesign(design, 0).width, 4);
});

test('linkRing for ring A: the base takes ring B\'s value', () => {
  const differing = after(pair(), ['overrideRing', { ring: 1, property: 'width', value: 5 }]);
  const { design } = run(differing, 'linkRing', { ring: 0, property: 'width' });
  assert.equal(design.base.width, 5);
  assert.equal('own' in design.rings[1], false);
  assert.equal(design.base.thickness, 1.7); // nothing follows
});

test('linkRing works for each of the five things', () => {
  const values = { profile: FLAT, width: 5, thickness: 2, metal: 'platinum-950', finish: 'matte' };
  for (const [property, value] of Object.entries(values)) {
    const differing = after(pair(), ['overrideRing', { ring: 1, property, value }]);
    const likeA = run(differing, 'linkRing', { ring: 1, property }).design;
    assert.deepEqual(ringDesign(likeA, 1), ringDesign(differing, 0), property);
    const likeB = run(differing, 'linkRing', { ring: 0, property }).design;
    assert.deepEqual(ringDesign(likeB, 0), ringDesign(differing, 1), property);
    assert.deepEqual(ringDesign(likeB, 1), ringDesign(differing, 1), property);
  }
});

test('linkRing changes nothing where the rings are the same, or where there is one ring', () => {
  const one = single();
  assert.equal(run(one, 'linkRing', { ring: 0, property: 'width' }).design, one);
  assert.throws(() => run(pair(), 'linkRing', { ring: 1, property: 'size' }), RangeError);
});

// ── Thickness following, exactly ────────────────────────────────────────────

test('the following goes off through setThickness, overrideRing on thickness, and overrideRing on shape or width when ring B then has its own', () => {
  const off = [
    ['setThickness', { thickness: 2 }],
    ['overrideRing', { ring: 1, property: 'thickness', value: 2 }],
    ['overrideRing', { ring: 0, property: 'thickness', value: 2 }],
    ['overrideRing', { ring: 1, property: 'width', value: 5 }],
    ['overrideRing', { ring: 0, property: 'width', value: 5 }],
    ['overrideRing', { ring: 1, property: 'profile', value: FLAT }],
    ['overrideRing', { ring: 0, property: 'profile', value: FLAT }],
    ['overrideRing', { ring: 1, property: 'profile', value: { ...COURT, edge: 0.3 } }], // a fine-tuning of its own counts as a shape of its own
  ];
  for (const step of off) assert.equal(follows(after(pair(), step)), false, JSON.stringify(step));
});

test('nothing else switches the following off', () => {
  const stays = [
    ['setWidth', { width: 6 }], ['setProfile', { profile: 'flat' }], ['tuneProfile', { dome: 0.5 }], ['resetProfile', {}],
    ['setMetal', { metal: 'platinum-950' }], ['setFinish', { finish: 'matte' }], ['setSize', { ring: 0, diameter: 18, method: 'known' }],
    ['setName', { ring: 1, name: 'Robin' }], ['setRingCount', { count: 1 }],
    ['overrideRing', { ring: 1, property: 'metal', value: 'platinum-950' }], ['overrideRing', { ring: 0, property: 'finish', value: 'matte' }],
    ['linkRing', { ring: 1, property: 'width' }],
  ];
  for (const step of stays) assert.equal(follows(after(pair(), step)), true, JSON.stringify(step));
});

test('the following goes on through startFrom and followThickness only', () => {
  const stopped = after(pair(), ['overrideRing', { ring: 1, property: 'width', value: 5 }]);
  // Making the rings the same again, in any way, leaves it off.
  const same = [
    ['linkRing', { ring: 1, property: 'width' }], ['linkRing', { ring: 0, property: 'width' }],
    ['overrideRing', { ring: 1, property: 'width', value: 4 }], ['overrideRing', { ring: 0, property: 'width', value: 5 }],
    ['setWidth', { width: 5 }], ['setRingCount', { count: 1 }],
  ];
  for (const step of same) {
    const design = after(stopped, step);
    assert.equal(design.rings.length === 1 || !('own' in design.rings[1]), true, JSON.stringify(step));
    assert.equal(follows(design), false, JSON.stringify(step));
  }
  // The two that do switch it on.
  assert.equal(follows(after(stopped, ['linkRing', { ring: 1, property: 'width' }], ['followThickness', {}])), true);
  assert.equal(follows(after(stopped, ['startFrom', { design: 'bold' }])), true);
});

test('the following is never on while ring B has its own shape, width or thickness', () => {
  // And whatever is done, the design stays in normal form: one way of being written down.
  const random = randomSource(1512);
  const profiles = library.profiles.map((profile) => profile.id);
  const metals = library.metals.map((metal) => metal.id);
  const number = (low, high) => low + random.next() * (high - low);
  const profileValue = () => ({ type: random.pick(profiles), dome: number(-0.2, 1.2), inside: number(-0.2, 0.6), edge: number(-0.2, 1.2) });
  const steps = [
    () => ['startFrom', { design: random.pick(library.designs.designs).id }],
    () => ['setRingCount', random.chance(0.5) ? { count: 1 } : { count: 2, size: { diameter: number(12, 26), method: random.pick(library.sizes.methods) }, name: random.pick([undefined, 'Robin']) }],
    () => ['setProfile', { profile: random.pick(profiles) }],
    () => ['tuneProfile', { dome: number(-0.2, 1.2), inside: random.chance(0.5) ? number(-0.2, 0.6) : undefined, edge: number(-0.2, 1.2) }],
    () => ['resetProfile', {}],
    () => ['setWidth', { width: number(0, 12) }],
    () => ['setThickness', { thickness: number(0, 4) }],
    () => ['followThickness', {}],
    () => ['setMetal', { metal: random.pick(metals) }],
    () => ['setFinish', { finish: random.pick(['polished', 'matte']) }],
    () => ['setSize', { ring: 0, diameter: number(12, 26), method: random.pick(library.sizes.methods) }],
    () => ['setName', { ring: 0, name: random.pick(['', 'Sam', 'x'.repeat(30)]) }],
    () => ['overrideRing', { ring: random.below(2), property: 'profile', value: profileValue() }],
    () => ['overrideRing', { ring: random.below(2), property: 'width', value: random.pick([4, 5, number(0, 12)]) }],
    () => ['overrideRing', { ring: random.below(2), property: 'thickness', value: random.pick([1.7, 2, number(0, 4)]) }],
    () => ['overrideRing', { ring: random.below(2), property: 'metal', value: random.pick(metals) }],
    () => ['overrideRing', { ring: random.below(2), property: 'finish', value: random.pick(['polished', 'matte']) }],
    () => ['linkRing', { ring: random.below(2), property: random.pick(['profile', 'width', 'thickness', 'metal', 'finish']) }],
  ];
  let design = pair();
  let changes = 0;
  for (let round = 0; round < 3000; round += 1) {
    const [name, args] = random.pick(steps)();
    if (args.ring === 1 && design.rings.length === 1) continue;
    const before = design;
    const beforeText = text(design);
    const result = run(design, name, args);
    design = result.design;
    const message = `round ${round}: ${name} ${JSON.stringify(args)}`;
    assertNormalForm(design, message);
    assert.equal(text(before), beforeText, message);
    // Unchanged means the very same design, so undo has nothing to record.
    assert.equal(design === before, text(design) === beforeText, message);
    const own = design.rings[1]?.own ?? {};
    if ('profile' in own || 'width' in own || 'thickness' in own) assert.equal(follows(design), false, message);
    if (design !== before) changes += 1;
  }
  assert.ok(changes > 1500, `only ${changes} of 3000 steps changed the design`);
});
