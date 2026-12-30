// The named operations (design document, sections 15 and 32; the pair, section 4).
// Expected values come from the document: its table of operations, the paragraphs "Base and
// own" and "Thickness following, exactly", the starting designs of 3.1 and 31, the thickness
// formulas of 3.3 and the choices of section 27.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTING, STARTING_M1, alone } from './helpers/designs.js';
import { loadLibrary } from './helpers/library.js';
import { randomSource } from './helpers/random.js';
import { firstDesign, readDesign, ringDesign, writeDesign } from '../core/design.js';
import { builtRing } from '../core/details.js';
import { OPERATIONS, applyOperation, startingDesignOf } from '../core/ops.js';

const library = loadLibrary();
const CLASSIC = '{"schema":"ringcreator.design","version":4,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":true,"metal":"gold-yellow-14k","edges":{"type":"none"},"middle":{"type":"none"},"surface":{"type":"polished"}},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"}}]}';

const COURT = { type: 'court', dome: 0.36, inside: 0.22, edge: 0.6 };
const FLAT = { type: 'flat', dome: 0, inside: 0, edge: 0.2 };
const NONE = { type: 'none' };
const POLISHED = { type: 'polished' };
const MATTE = { type: 'matte', where: 'between' };
const BEVEL = { type: 'bevel', width: 0.8, depth: 0.6 };
const GROOVE = { type: 'groove', width: 0.5, depth: 0.5, place: 0.33 };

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

test('the list of operations is the table of section 15, as data, with the three of section 32 for setFinish', () => {
  assert.deepEqual(OPERATIONS.map((operation) => operation.name), ['startFrom', 'setRingCount', 'setProfile', 'tuneProfile',
    'resetProfile', 'setWidth', 'setThickness', 'followThickness', 'setMetal', 'setEdges', 'setMiddle', 'setSurface', 'setSize', 'setName',
    'overrideRing', 'linkRing']);
  const args = Object.fromEntries(OPERATIONS.map((operation) => [operation.name, operation.arguments.map((a) => a.name)]));
  assert.deepEqual(args, {
    startFrom: ['design'], setRingCount: ['count', 'size', 'name'], setProfile: ['profile'], tuneProfile: ['dome', 'inside', 'edge'],
    resetProfile: [], setWidth: ['width'], setThickness: ['thickness'], followThickness: [], setMetal: ['metal'],
    setEdges: ['edges'], setMiddle: ['middle'], setSurface: ['surface'],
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

/** A pair in which everything differs that can, with names and a size that was measured. */
const everything = () => after(pair(),
  ['setSize', { ring: 0, diameter: 16.5, method: 'ruler' }], ['setName', { ring: 0, name: 'Sam' }], ['setName', { ring: 1, name: 'Robin' }],
  ['setEdges', { edges: { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 } }], ['setMiddle', { middle: GROOVE }], ['setSurface', { surface: { type: 'brushed', direction: 'across', where: 'all' } }],
  ['overrideRing', { ring: 1, property: 'metal', value: 'silver-925' }], ['overrideRing', { ring: 1, property: 'surface', value: MATTE }],
  ['overrideRing', { ring: 1, property: 'edges', value: BEVEL }], ['overrideRing', { ring: 1, property: 'middle', value: NONE }],
  ['overrideRing', { ring: 1, property: 'width', value: 7 }], ['overrideRing', { ring: 1, property: 'thickness', value: 2.2 }],
  ['overrideRing', { ring: 1, property: 'profile', value: FLAT }], ['tuneProfile', { edge: 0.9 }]);

test('startFrom sets shape, width, thickness, metal, edges, middle and surface of a starting design', () => {
  // Section 31: Edge is flat, 5.0 × 1.8, platinum, with a bevel of 0.8 and matte between the edges. The standard edge of flat is 0.20 (section 14).
  const { design, notes } = run(pair(), 'startFrom', { design: 'edge' });
  assert.deepEqual(design.base, { profile: FLAT, width: 5, thickness: 1.8, thicknessFollows: true, metal: 'platinum-950', edges: BEVEL, middle: NONE, surface: MATTE });
  assert.deepEqual([design.rings, notes], [pair().rings, []]);
  // And so all eight, as they are written out in the helper: a pair, and one ring by itself.
  for (const [id, expected] of Object.entries(STARTING)) {
    assert.equal(text(run(pair(), 'startFrom', { design: id }).design), text(expected), id);
    assert.equal(text(run(single(), 'startFrom', { design: id }).design), text(alone(expected)), `${id}, one ring`);
  }
});

test('what a starting design leaves out goes as well: nothing stays of what stood there, on either ring', () => {
  // "Choosing one sets edges, middle and surface too" (section 31), "and removes everything that differed" (3.1): Classic after Heirloom has no beads.
  assert.equal(text(after(pair(), ['startFrom', { design: 'heirloom' }], ['startFrom', { design: 'classic' }])), CLASSIC);
  for (const [id, expected] of Object.entries(STARTING)) {
    for (const before of Object.keys(STARTING)) {
      assert.equal(text(after(pair(), ['startFrom', { design: before }], ['startFrom', { design: id }])), text(expected), `${id} after ${before}`);
      assert.equal(text(after(single(), ['startFrom', { design: before }], ['startFrom', { design: id }])), text(alone(expected)), `${id} after ${before}, one ring`);
    }
    // Sizes and names belong to the people: they stay (3.1).
    const { base, rings: [first, second] } = after(everything(), ['startFrom', { design: id }]);
    assert.deepEqual([base, second.own], [expected.base, expected.rings[1].own], `${id} after a pair that differs in everything`);
    assert.deepEqual([first, second.size, second.name], [{ size: { diameter: 16.5, method: 'ruler' }, name: 'Sam' }, { diameter: 20, method: 'average' }, 'Robin'], id);
  }
});

test('a starting design may have a line in the middle too, and a ring B with details of its own', () => {
  // None of the eight does. The numbers are made up here.
  const changed = structuredClone(library);
  Object.assign(changed.designs.designs.find(({ id }) => id === 'slim'), { edges: BEVEL, middle: GROOVE, own: { width: 6, edges: { type: 'step', level: 'lowered', width: 1, depth: 0.35 }, middle: NONE } });
  const { design } = applyOperation(firstDesign(changed), 'startFrom', { design: 'slim' }, changed);
  assert.deepEqual([design.base.edges, design.base.middle, design.base.surface], [BEVEL, GROOVE, POLISHED]);
  assert.deepEqual(ownOf(design), { width: 6, edges: { type: 'step', level: 'lowered', width: 1, depth: 0.35 }, middle: NONE });
  assert.equal(startingDesignOf(design, changed), 'slim');
  assert.equal(startingDesignOf(applyOperation(design, 'overrideRing', { ring: 1, property: 'middle', value: GROOVE }, changed).design, changed), null);
  // One ring: ring A's alone.
  const { design: one } = applyOperation(firstDesign(changed, 1), 'startFrom', { design: 'slim' }, changed);
  assert.deepEqual([one.base.edges, one.base.middle, one.rings], [BEVEL, GROOVE, single().rings]);
});

test('a starting design keeps its own thickness, which need not be the suggestion, and the following is on', () => {
  // Slim: court 2.5 × 1.5; the suggestion is 1.3 + 0.25 = 1.55 → 1.6. Edge: flat 5.0 × 1.8; the suggestion is 1.4 + 0.25 = 1.65 → 1.7.
  for (const [id, thickness, suggested] of [['slim', 1.5, 1.6], ['edge', 1.8, 1.7]]) {
    const { design } = run(pair(), 'startFrom', { design: id });
    assert.deepEqual([design.base.thickness, follows(design)], [thickness, true], id);
    assert.equal(after(design, ['followThickness', {}]).base.thickness, suggested, id);
  }
});

test('Soft and Hammered are the two whose rings differ in width, so there the thickness does not follow (D81)', () => {
  const { design } = run(pair(), 'startFrom', { design: 'soft' });
  assert.equal(text(design), '{"schema":"ringcreator.design","version":4,"base":{"profile":{"type":"d-shape","dome":0.55,"inside":0,"edge":0.45},"width":3,"thickness":1.7,"thicknessFollows":false,"metal":"gold-yellow-14k","edges":{"type":"none"},"middle":{"type":"none"},"surface":{"type":"polished"}},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"},"own":{"width":5}}]}');
  for (const id of Object.keys(STARTING)) {
    const [two, one] = [pair(), single()].map((start) => after(start, ['startFrom', { design: id }]));
    const isWider = ['soft', 'hammered'].includes(id);
    assert.equal(follows(two), !isWider, id);
    // Another width then leaves the thickness as it was; it follows on the six others, and with one ring on all eight.
    assert.equal(after(two, ['setWidth', { width: 10 }]).base.thickness === two.base.thickness, isWider, id);
    assert.deepEqual([follows(one), one.rings.length], [true, 1], id);
    assert.notEqual(after(one, ['setWidth', { width: 10 }]).base.thickness, one.base.thickness, id);
  }
});

test('startFrom is no setter: it switches the following on also when no value changes', () => {
  const stopped = after(pair(), ['setThickness', { thickness: 2 }], ['setThickness', { thickness: 1.7 }]);
  assert.equal(follows(stopped), false);
  const { design } = run(stopped, 'startFrom', { design: 'classic' });
  assert.equal(text(design), CLASSIC);
});

test('startFrom with an unknown design is an error, and so are the three that left Start', () => {
  for (const design of ['signet', 'flat', 'bold', 'ridge']) assert.throws(() => run(pair(), 'startFrom', { design }), RangeError, design);
});

test('which starting design a design still is', () => {
  // Section 3.1: the card shows as chosen while the design has that card's shape at its standard
  // fine-tuning, its widths, thickness, metal and finish; with one ring, ring A alone is compared.
  // Section 31: "with the details as part of a design", so "while they are unchanged".
  assert.equal(startingDesignOf(pair(), library), 'classic');
  for (const [id, design] of Object.entries(STARTING)) {
    for (const [start, count] of [[design, 'a pair'], [alone(design), 'one ring']]) {
      assert.equal(startingDesignOf(start, library), id, `${id}, ${count}`);
      // Sizes and names do not count.
      const last = start.rings.length - 1;
      assert.equal(startingDesignOf(after(start, ['setSize', { ring: last, diameter: 18, method: 'known' }], ['setName', { ring: last, name: 'Robin' }]), library), id, `${id}, ${count}`);
      // Everything else does, for both rings and for the last one alone.
      const { base } = start;
      const others = {
        width: 4.5, thickness: 1.9, metal: 'gold-rose-18k', profile: { ...base.profile, edge: 0.5 },
        edges: { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }, middle: GROOVE, surface: { type: 'ice-matte', where: 'between' },
      };
      for (const [property, value] of Object.entries(others)) {
        const both = after(start, property === 'profile' ? ['tuneProfile', { edge: 0.5 }] : [`set${property[0].toUpperCase()}${property.slice(1)}`, { [property]: value }]);
        assert.equal(startingDesignOf(both, library), null, `${id}, ${count}: ${property}`);
        assert.equal(startingDesignOf(after(start, ['overrideRing', { ring: last, property, value }]), library), null, `${id}, ${count}: ${property} of the last ring`);
      }
    }
  }
  // A shape is more than its proportions: another one, at its standard, is another design.
  assert.equal(startingDesignOf(after(pair(), ['setProfile', { profile: 'flat' }]), library), null);
  // Thickness following or not makes no difference to the card.
  assert.equal(startingDesignOf(after(pair(), ['setThickness', { thickness: 2 }], ['setThickness', { thickness: 1.7 }]), library), 'classic');
});

test('a card goes by the details as they were asked for: the smallest change to a setting, and a choice that has no room, count', () => {
  const nudged = {
    edge: [['setEdges', { edges: { type: 'bevel', width: 0.85, depth: 0.6 } }], ['setSurface', { surface: { type: 'matte', where: 'all' } }], ['setEdges', { edges: NONE }], ['setSurface', { surface: POLISHED }]],
    // Without a line the two positions of "Where" are the same ring (D156), and still another wish.
    sand: [['setSurface', { surface: { type: 'sandblasted', where: 'all' } }]],
    heirloom: [['setEdges', { edges: { type: 'beads', size: 0.55 } }], ['setMiddle', { middle: { type: 'beads', size: 0.5 } }]],
    hammered: [['setSurface', { surface: { type: 'hammered', size: 1.3, where: 'between' } }]],
    sparkle: [['setSurface', { surface: { type: 'sparkle', where: 'all' } }]],
    // Beads need 3.0 mm and Slim has 2.5, so its rings stay as they are (section 28). Matte on Classic is no longer Classic.
    slim: [['setEdges', { edges: { type: 'beads', size: 0.5 } }]],
    classic: [['setSurface', { surface: MATTE }]],
  };
  assert.deepEqual(builtRing(after(STARTING.slim, nudged.slim[0]), 0, library).edges, NONE);
  for (const [id, steps] of Object.entries(nudged)) {
    for (const step of steps) {
      for (const start of [STARTING[id], alone(STARTING[id])]) assert.equal(startingDesignOf(after(start, step), library), null, `${id}: ${JSON.stringify(step)}`);
      // On ring B alone it counts as much, and with one ring there is no ring B to compare.
      const [[place, value]] = Object.entries(step[1]);
      const onB = after(STARTING[id], ['overrideRing', { ring: 1, property: place, value }]);
      assert.equal(startingDesignOf(onB, library), null, `${id}: ${JSON.stringify(value)} on ring B`);
      assert.equal(startingDesignOf(after(onB, ['setRingCount', { count: 1 }]), library), id);
      // What was changed and changed back is the design again.
      assert.equal(startingDesignOf(after(onB, ['linkRing', { ring: 1, property: place }]), library), id);
    }
  }
});

test('Soft and Hammered are a pair with a wider ring B: ring A alone counts with one ring, and two equal rings are neither', () => {
  for (const id of ['soft', 'hammered']) {
    const chosen = after(pair(), ['startFrom', { design: id }]);
    assert.equal(startingDesignOf(after(chosen, ['linkRing', { ring: 1, property: 'width' }]), library), null, id);
    const one = after(chosen, ['setRingCount', { count: 1 }]);
    assert.equal(startingDesignOf(one, library), id);
    // Back to a pair ring B is equal to ring A (3.1), so it is not that pair any more; the six others are.
    assert.equal(startingDesignOf(after(one, ['setRingCount', { count: 2 }]), library), null, id);
  }
  for (const id of ['classic', 'slim', 'edge', 'sand', 'heirloom', 'sparkle']) {
    assert.equal(startingDesignOf(after(STARTING[id], ['setRingCount', { count: 1 }], ['setRingCount', { count: 2 }]), library), id);
  }
});

test('the rings of Flat, Bold and Ridge are no design of Start any more, as a pair and as one ring', () => {
  for (const id of ['flat', 'bold', 'ridge']) {
    for (const design of [STARTING_M1[id], alone(STARTING_M1[id])]) {
      assertNormalForm(design, id);
      assert.equal(startingDesignOf(design, library), null, id);
    }
  }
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

test('with a raised edge the thickness follows the suggestion for it, and choosing one leaves the thickness as it is (D213)', () => {
  const raised = { type: 'step', level: 'raised', width: 0.8, depth: 0.35 };
  // "Choosing Raised never changes the thickness by itself, also not while it follows."
  const chosen = run(pair(), 'setEdges', { edges: raised }).design;
  assert.deepEqual([chosen.base.thickness, follows(chosen)], [1.7, true]);
  // "The next change of shape or width then follows the new suggestion": court 3 mm is 1.6 without it, flat 4 mm too.
  for (const [design, plain, other] of [[after(chosen, ['setWidth', { width: 3 }]), 1.6, ['setWidth', { width: 3 }]], [after(chosen, ['setProfile', { profile: 'flat' }]), 1.6, ['setProfile', { profile: 'flat' }]]]) {
    assert.deepEqual([design.base.thickness, follows(design), after(pair(), other).base.thickness], [1.8, true, plain]);
  }
  // Over 1.8 the formula counts, and under 2.5 mm wide there is no room for a step: 1.3 + 0.8, and 1.3 + 0.24 = 1.54.
  assert.equal(after(chosen, ['setWidth', { width: 8 }]).base.thickness, 2.1);
  assert.equal(after(chosen, ['setWidth', { width: 2.4 }]).base.thickness, 1.5);
  // "Use 1.8 mm", and by hand it stays where it is.
  assert.equal(after(chosen, ['followThickness', {}]).base.thickness, 1.8);
  assert.equal(after(chosen, ['setThickness', { thickness: 1.5 }], ['setWidth', { width: 3 }]).base.thickness, 1.5);
  // Lowered again: nothing moves by itself, and the next change follows the suggestion there was.
  const back = after(chosen, ['setWidth', { width: 3 }], ['setEdges', { edges: { ...raised, level: 'lowered' } }]);
  assert.equal(back.base.thickness, 1.8);
  assert.equal(after(back, ['setWidth', { width: 3.5 }]).base.thickness, 1.7); // 1.3 + 0.35 = 1.65
  // A deeper one asks for more (D221), and does not change the thickness by itself either: 1.5 + 0.6.
  const deeper = after(chosen, ['setEdges', { edges: { ...raised, depth: 0.6 } }]);
  assert.deepEqual([deeper.base.thickness, after(deeper, ['setWidth', { width: 3 }]).base.thickness, after(deeper, ['followThickness', {}]).base.thickness], [1.7, 2.1, 2.1]);
  // "The base thickness becomes the suggestion for the base": raised edges that are ring B's own have no say in it.
  const onB = after(pair(), ['overrideRing', { ring: 1, property: 'edges', value: raised }], ['setWidth', { width: 3 }]);
  assert.deepEqual([onB.base.thickness, follows(onB)], [1.6, true]);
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
  assert.equal(run(design, 'setEdges', { edges: { type: 'none' } }).design, design);
  assert.equal(run(design, 'setMiddle', { middle: { type: 'none' } }).design, design);
  assert.equal(run(design, 'setSurface', { surface: { type: 'polished' } }).design, design);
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
  // An own metal, edges, middle or surface does not stand in the way.
  for (const [property, value] of [['metal', 'platinum-950'], ['edges', BEVEL], ['middle', GROOVE], ['surface', MATTE]]) {
    const differing = after(pair(), ['overrideRing', { ring: 1, property, value }], ['setThickness', { thickness: 2 }]);
    assert.equal(follows(run(differing, 'followThickness').design), true, property);
  }
});

test('followThickness switches the following on when the suggestion makes ring B\'s own thickness the same', () => {
  // Base 2.0, ring B 1.7 of its own. The suggestion for a 4 mm court is 1.7: with the design
  // back in normal form ring B has nothing of its own left.
  const design = after(pair(), ['setThickness', { thickness: 2 }], ['overrideRing', { ring: 1, property: 'thickness', value: 1.7 }]);
  assert.deepEqual(ownOf(design), { thickness: 1.7 });
  assert.equal(text(run(design, 'followThickness').design), CLASSIC);
});

test('setMetal, setEdges, setMiddle and setSurface change ring A, and ring B with it unless it has its own', () => {
  const values = { metal: ['platinum-950', 'silver-925'], edges: [BEVEL, { type: 'beads', size: 0.5 }], middle: [GROOVE, { type: 'grooves', width: 0.5, depth: 0.5 }], surface: [MATTE, { type: 'sparkle', where: 'all' }] };
  const setters = { metal: 'setMetal', edges: 'setEdges', middle: 'setMiddle', surface: 'setSurface' };
  for (const [property, [value, own]] of Object.entries(values)) {
    const step = [setters[property], { [property]: value }];
    const shared = after(pair(), step);
    assert.deepEqual([ringDesign(shared, 0)[property], ringDesign(shared, 1)[property]], [value, value], property);
    assert.equal('own' in shared.rings[1], false);
    const differing = after(pair(), ['overrideRing', { ring: 1, property, value: own }], step);
    assert.deepEqual([ringDesign(differing, 0)[property], ringDesign(differing, 1)[property]], [value, own], property);
    // Nothing else moves, and the thickness goes on following.
    for (const design of [shared, differing]) {
      assert.deepEqual({ ...design.base, [property]: null }, { ...pair().base, [property]: null }, property);
      assertNormalForm(design, property);
    }
  }
  assert.throws(() => run(pair(), 'setMetal', { metal: 'titanium' }), RangeError);
});

test('setEdges, setMiddle and setSurface take one whole value, and only what its type uses', () => {
  // The Classic pair with a value in one place, as section 32 writes it.
  const written = (place, value) => CLASSIC.replace(new RegExp(`"${place}":\\{[^}]*\\}`), `"${place}":${value}`);
  for (const [setter, place, value, expected] of [
    ['setEdges', 'edges', { depth: 0.35, width: 1.1, type: 'step', size: 0.5, where: 'all', level: 'lowered' }, '{"type":"step","level":"lowered","width":1.1,"depth":0.35}'],
    ['setEdges', 'edges', { type: 'step', width: 0.8, depth: 0.6, level: 'raised' }, '{"type":"step","level":"raised","width":0.8,"depth":0.6}'],
    ['setEdges', 'edges', { type: 'bevel', width: 0.8, depth: 1, level: 'raised' }, '{"type":"bevel","width":0.8,"depth":1}'],
    ['setEdges', 'edges', { type: 'none', width: 0.8 }, '{"type":"none"}'],
    ['setMiddle', 'middle', { place: 0.67, type: 'groove', width: 0.3, depth: 0.4 }, '{"type":"groove","width":0.3,"depth":0.4,"place":0.67}'],
    ['setMiddle', 'middle', { type: 'beads', size: 0.6, depth: 0.3, place: 0.33 }, '{"type":"beads","size":0.6}'],
    ['setSurface', 'surface', { where: 'all', direction: 'slanted', type: 'brushed' }, '{"type":"brushed","direction":"slanted","where":"all"}'],
    ['setSurface', 'surface', { type: 'ice-matte', where: 'between', direction: 'along', size: 1 }, '{"type":"ice-matte","where":"between"}'],
    ['setSurface', 'surface', { type: 'hammered', where: 'between', size: 1.6 }, '{"type":"hammered","size":1.6,"where":"between"}'],
  ]) {
    const { design, notes } = run(pair(), setter, { [place]: value });
    assert.equal(text(design), written(place, expected));
    assert.deepEqual(notes, []);
  }
  // A choice replaces the whole choice before it: nothing of the groove is left.
  assert.deepEqual(after(pair(), ['setMiddle', { middle: GROOVE }], ['setMiddle', { middle: { type: 'grooves', width: 0.5, depth: 0.5 } }]).base.middle, { type: 'grooves', width: 0.5, depth: 0.5 });
});

test('a size, width or place of a detail that cannot be made moves to the nearest end, and the operation says so', () => {
  // Section 27: beads 0.40–0.60, bevel 0.50–1.10, groove 0.30–1.20 with its place 0.25–0.75, hammered 1.00–1.60.
  const moved = (setter, args) => { const { design, notes } = run(pair(), setter, args); return [design.base[Object.keys(args)[0]], notes]; };
  assert.deepEqual(moved('setEdges', { edges: { type: 'beads', size: 0.7 } }), [{ type: 'beads', size: 0.6 }, [{ code: 'edges-max', property: 'size', value: 0.6 }]]);
  assert.deepEqual(moved('setEdges', { edges: { type: 'bevel', width: 0.3, depth: 0.6 } }), [{ type: 'bevel', width: 0.5, depth: 0.6 }, [{ code: 'edges-min', property: 'width', value: 0.5 }]]);
  assert.deepEqual(moved('setMiddle', { middle: { type: 'groove', width: 2, depth: 0.5, place: 0.1 } }), [{ type: 'groove', width: 1.2, depth: 0.5, place: 0.25 }, [
    { code: 'middle-max', property: 'width', value: 1.2 }, { code: 'middle-min', property: 'place', value: 0.25 }]]);
  assert.deepEqual(moved('setSurface', { surface: { type: 'hammered', size: 0.5, where: 'all' } }), [{ type: 'hammered', size: 1, where: 'all' }, [{ code: 'surface-min', property: 'size', value: 1 }]]);
  // A drag lands on a step of 0.05 mm, and the place on one of 0.01 (D114); a half goes up. That is no news.
  assert.deepEqual(moved('setEdges', { edges: { type: 'bevel', width: 0.825, depth: 0.6 } }), [{ type: 'bevel', width: 0.85, depth: 0.6 }, []]);
  // The depth: a bevel 0.30–1.00, a step 0.30–0.60, a groove 0.30–0.50. A half goes up here too.
  assert.deepEqual(moved('setEdges', { edges: { type: 'bevel', width: 0.8, depth: 1.2 } }), [{ type: 'bevel', width: 0.8, depth: 1 }, [{ code: 'edges-max', property: 'depth', value: 1 }]]);
  assert.deepEqual(moved('setEdges', { edges: { type: 'step', level: 'raised', width: 0.8, depth: 0.1 } }), [{ type: 'step', level: 'raised', width: 0.8, depth: 0.3 }, [{ code: 'edges-min', property: 'depth', value: 0.3 }]]);
  assert.deepEqual(moved('setMiddle', { middle: { type: 'grooves', width: 0.8, depth: 0.6 } }), [{ type: 'grooves', width: 0.8, depth: 0.5 }, [{ code: 'middle-max', property: 'depth', value: 0.5 }]]);
  assert.deepEqual(moved('setEdges', { edges: { type: 'step', level: 'lowered', width: 0.8, depth: 0.425 } }), [{ type: 'step', level: 'lowered', width: 0.8, depth: 0.45 }, []]);
  assert.deepEqual(moved('setMiddle', { middle: { type: 'groove', width: 0.52, depth: 0.5, place: 0.3349 } }), [{ type: 'groove', width: 0.5, depth: 0.5, place: 0.33 }, []]);
  // Set for one ring, the note names the ring.
  const { design, notes } = run(pair(), 'overrideRing', { ring: 1, property: 'edges', value: { type: 'beads', size: 0.1 } });
  assert.deepEqual(ownOf(design), { edges: { type: 'beads', size: 0.4 } });
  assert.deepEqual(notes, [{ code: 'edges-min', ring: 1, property: 'size', value: 0.4 }]);
});

test('a detail that is not a whole value is a mistake of the caller', () => {
  const calls = [
    (value) => run(pair(), 'setEdges', { edges: value }), (value) => run(pair(), 'overrideRing', { ring: 1, property: 'edges', value }),
    (value) => run(single(), 'overrideRing', { ring: 0, property: 'edges', value }),
  ];
  for (const call of calls) {
    for (const value of [undefined, null, 'bevel', 7, { type: 'bevel' }, { type: 'bevel', width: '0.8', depth: 0.6 }, { type: 'bevel', width: 0.8 }, { type: 'bevel', width: 0.8, depth: '0.6' }, { type: 'bevel', width: 0.8, depth: NaN }, { type: 'beads', width: 0.5 }, { type: 'beads', size: NaN }]) assert.throws(() => call(value), TypeError, JSON.stringify(value));
    for (const value of [{}, { type: 'rope' }, { type: 'groove', width: 0.5, depth: 0.5, place: 0.5 }, { type: 'constructor' }]) assert.throws(() => call(value), RangeError, JSON.stringify(value));
  }
  for (const surface of [{ type: 'matte' }, { type: 'matte', where: 'everywhere' }, { type: 'brushed', where: 'all' }, { type: 'brushed', direction: 'up', where: 'all' }, { type: 'none' }]) {
    assert.throws(() => run(pair(), 'setSurface', { surface }), RangeError, JSON.stringify(surface));
  }
  assert.throws(() => run(pair(), 'setMiddle', { middle: { type: 'groove', width: 0.5, depth: 0.5 } }), TypeError);
  assert.throws(() => run(pair(), 'setFinish', { finish: 'matte' }), RangeError, 'the operation of version 1 is gone');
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
  const start = after(pair(), ['setName', { ring: 0, name: 'Sam' }], ['overrideRing', { ring: 1, property: 'surface', value: MATTE }]);
  const values = {
    profile: { type: 'd-shape', dome: 0.5, inside: 0, edge: 0.3 }, width: 6.5, thickness: 2.4, metal: 'silver-925',
    edges: { type: 'beads', size: 0.45 }, middle: { type: 'groove', width: 1, depth: 0.5, place: 0.67 }, surface: { type: 'brushed', direction: 'across', where: 'all' },
  };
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
    for (const [property, value] of [['profile', COURT], ['width', 4], ['thickness', 1.7], ['metal', 'gold-yellow-14k'], ['edges', NONE], ['middle', NONE], ['surface', POLISHED]]) {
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
  assert.throws(() => run(pair(), 'overrideRing', { ring: 1, property: 'finish', value: 'matte' }), RangeError);
  // The three together are for linkRing alone: they have no one value to set (section 32).
  assert.throws(() => run(pair(), 'overrideRing', { ring: 1, property: 'details', value: MATTE }), RangeError);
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
  ({ design } = run(single(), 'overrideRing', { ring: 0, property: 'edges', value: BEVEL }));
  assert.equal(text(design), text(after(single(), ['setEdges', { edges: BEVEL }])));
  ({ design } = run(single(), 'overrideRing', { ring: 0, property: 'middle', value: GROOVE }));
  assert.equal(text(design), text(after(single(), ['setMiddle', { middle: GROOVE }])));
  ({ design } = run(single(), 'overrideRing', { ring: 0, property: 'surface', value: MATTE }));
  assert.equal(text(design), text(after(single(), ['setSurface', { surface: MATTE }])));
  assert.deepEqual(design.base.surface, MATTE);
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

test('linkRing works for each thing that can differ', () => {
  const values = { profile: FLAT, width: 5, thickness: 2, metal: 'platinum-950', edges: BEVEL, middle: GROOVE, surface: MATTE };
  for (const [property, value] of Object.entries(values)) {
    const differing = after(pair(), ['overrideRing', { ring: 1, property, value }]);
    const likeA = run(differing, 'linkRing', { ring: 1, property }).design;
    assert.deepEqual(ringDesign(likeA, 1), ringDesign(differing, 0), property);
    const likeB = run(differing, 'linkRing', { ring: 0, property }).design;
    assert.deepEqual(ringDesign(likeB, 0), ringDesign(differing, 1), property);
    assert.deepEqual(ringDesign(likeB, 1), ringDesign(differing, 1), property);
  }
});

test('linkRing with details gives this ring all three choices of the other ring', () => {
  // Section 29: "Match ring A gives this ring all three choices of the other ring, in one undo step."
  const differing = after(pair(), ['setEdges', { edges: { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 } }], ['setSurface', { surface: MATTE }],
    ['overrideRing', { ring: 1, property: 'edges', value: BEVEL }], ['overrideRing', { ring: 1, property: 'middle', value: GROOVE }],
    ['overrideRing', { ring: 1, property: 'surface', value: POLISHED }], ['overrideRing', { ring: 1, property: 'metal', value: 'platinum-950' }]);
  assert.deepEqual(ownOf(differing), { metal: 'platinum-950', edges: BEVEL, middle: GROOVE, surface: POLISHED });
  const likeA = run(differing, 'linkRing', { ring: 1, property: 'details' });
  assert.deepEqual(ownOf(likeA.design), { metal: 'platinum-950' }, 'the metal is no detail');
  assert.deepEqual(likeA.design.base, differing.base);
  const likeB = run(differing, 'linkRing', { ring: 0, property: 'details' });
  assert.deepEqual(ownOf(likeB.design), { metal: 'platinum-950' });
  assert.deepEqual(likeB.design.base, { ...differing.base, edges: BEVEL, middle: GROOVE, surface: POLISHED });
  assert.deepEqual([likeA.notes, likeB.notes], [[], []]);
  // Where one of the three differs, the other two stay the same for both; where none does, nothing changes.
  const one = after(pair(), ['setEdges', { edges: BEVEL }], ['overrideRing', { ring: 1, property: 'surface', value: MATTE }]);
  assert.deepEqual(run(one, 'linkRing', { ring: 0, property: 'details' }).design.base, { ...one.base, surface: MATTE });
  assert.equal(run(likeA.design, 'linkRing', { ring: 1, property: 'details' }).design, likeA.design);
});

test('linkRing changes nothing where the rings are the same, or where there is one ring', () => {
  const one = single();
  assert.equal(run(one, 'linkRing', { ring: 0, property: 'width' }).design, one);
  assert.equal(run(one, 'linkRing', { ring: 0, property: 'details' }).design, one);
  assert.throws(() => run(pair(), 'linkRing', { ring: 1, property: 'finish' }), RangeError);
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
    ['setMetal', { metal: 'platinum-950' }], ['setSize', { ring: 0, diameter: 18, method: 'known' }],
    ['setName', { ring: 1, name: 'Robin' }], ['setRingCount', { count: 1 }],
    ['overrideRing', { ring: 1, property: 'metal', value: 'platinum-950' }], ['linkRing', { ring: 1, property: 'width' }],
    // "None of them touches the following of the thickness" (section 32).
    ['setEdges', { edges: BEVEL }], ['setMiddle', { middle: GROOVE }], ['setSurface', { surface: MATTE }],
    ['overrideRing', { ring: 1, property: 'edges', value: BEVEL }], ['overrideRing', { ring: 0, property: 'middle', value: GROOVE }],
    ['overrideRing', { ring: 0, property: 'surface', value: MATTE }], ['linkRing', { ring: 1, property: 'details' }],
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
  assert.equal(follows(after(stopped, ['startFrom', { design: 'sparkle' }])), true);
});

test('the following is never on while ring B has its own shape, width or thickness', () => {
  // And whatever is done, the design stays in normal form: one way of being written down.
  const random = randomSource(1512);
  const profiles = library.profiles.map((profile) => profile.id);
  const metals = library.metals.map((metal) => metal.id);
  const number = (low, high) => low + random.next() * (high - low);
  const profileValue = () => ({ type: random.pick(profiles), dome: number(-0.2, 1.2), inside: number(-0.2, 0.6), edge: number(-0.2, 1.2) });
  // Any choice of a place, with settings that go past both ends of its slider. Few enough steps that rings come out equal.
  const millimetres = () => (random.chance(0.5) ? 0.5 : number(0, 2));
  const detail = {
    edges: () => random.pick([NONE, { type: 'beads', size: millimetres() }, { type: 'bevel', width: millimetres(), depth: millimetres() }, { type: 'step', level: random.pick(['lowered', 'raised']), width: millimetres(), depth: millimetres() }]),
    middle: () => random.pick([NONE, { type: 'groove', width: millimetres(), depth: millimetres(), place: random.pick([0.33, 0.5, number(0, 1)]) }, { type: 'grooves', width: millimetres(), depth: millimetres() }, { type: 'beads', size: millimetres() }]),
    surface: () => random.pick([POLISHED, MATTE, { type: 'ice-matte', where: 'all' }, { type: 'brushed', direction: random.pick(['along', 'across', 'slanted']), where: random.pick(['between', 'all']) },
      { type: 'hammered', size: millimetres(), where: 'between' }]),
  };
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
    () => ['setEdges', { edges: detail.edges() }],
    () => ['setMiddle', { middle: detail.middle() }],
    () => ['setSurface', { surface: detail.surface() }],
    () => ['setSize', { ring: 0, diameter: number(12, 26), method: random.pick(library.sizes.methods) }],
    () => ['setName', { ring: 0, name: random.pick(['', 'Sam', 'x'.repeat(30)]) }],
    () => ['overrideRing', { ring: random.below(2), property: 'profile', value: profileValue() }],
    () => ['overrideRing', { ring: random.below(2), property: 'width', value: random.pick([4, 5, number(0, 12)]) }],
    () => ['overrideRing', { ring: random.below(2), property: 'thickness', value: random.pick([1.7, 2, number(0, 4)]) }],
    () => ['overrideRing', { ring: random.below(2), property: 'metal', value: random.pick(metals) }],
    () => { const place = random.pick(['edges', 'middle', 'surface']); return ['overrideRing', { ring: random.below(2), property: place, value: detail[place]() }]; },
    () => ['linkRing', { ring: random.below(2), property: random.pick(['profile', 'width', 'thickness', 'metal', 'edges', 'middle', 'surface', 'details']) }],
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
