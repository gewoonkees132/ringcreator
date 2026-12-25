// The store: the history, the three verbs, undo and redo, and where the visitor was (design
// document, sections 3.1, 8, 14, 15, 18 and 32, and D87). Expected values come from those
// sections or are written out here.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { randomSource } from './helpers/random.js';
import { firstDesign, writeDesign } from '../core/design.js';
import { applyOperation } from '../core/ops.js';
import { undoLine, redoLine } from '../core/describe.js';
import {
  startHistory, presentText, pushStep, replacePresent, stepBack, stepForward, trimHistory,
} from '../store/history.js';
import { createStore } from '../store/store.js';
import {
  STEPS, LANGUAGES, firstInterface, cleanInterface, noteKarat, noteRingB, ringBack,
} from '../store/interface.js';

const library = loadLibrary();
const en = JSON.parse(readFileSync(new URL('../i18n/en.json', import.meta.url), 'utf8'));
const classic = firstDesign(library);
const single = firstDesign(library, 1);
// The Classic pair in normal form, as section 32 writes it.
const CLASSIC = '{"schema":"ringcreator.design","version":2,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":true,"metal":"gold-yellow-14k","edges":{"type":"none"},"middle":{"type":"none"},"surface":{"type":"polished"}},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"}}]}';
const run = (design, name, args) => applyOperation(design, name, args, library).design;
/** The library as the owner may tune it: another number of steps is kept. */
const keeping = (undoSteps) => ({ ...library, rules: { ...library.rules, store: { ...library.rules.store, undoSteps } } });

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}

function newStore(saved = null) {
  const store = createStore({ library, saved });
  const events = [];
  store.on((event) => events.push(event));
  return { store, events };
}

// ── The history: a pure list of snapshots ───────────────────────────────────

test('history: a start, a push, back and forward', () => {
  let h = deepFreeze(startHistory('a'));
  assert.deepEqual(h, { texts: ['a'], steps: [], at: 0 });
  h = deepFreeze(pushStep(h, { operation: 'x', args: { n: 1 } }, 'b', 50));
  h = deepFreeze(pushStep(h, { operation: 'y', args: {} }, 'c', 50));
  assert.deepEqual(h, { texts: ['a', 'b', 'c'], steps: [{ operation: 'x', args: { n: 1 } }, { operation: 'y', args: {} }], at: 2 });
  assert.equal(presentText(h), 'c');
  const back = deepFreeze(stepBack(h));
  assert.equal(back.at, 1);
  assert.equal(presentText(back), 'b');
  assert.equal(stepBack(stepBack(back)), null);
  assert.equal(stepForward(h), null);
  assert.equal(presentText(stepForward(back)), 'c');
});

test('history: a new step drops everything after the present one', () => {
  let h = startHistory('a');
  h = pushStep(h, { operation: 'x', args: {} }, 'b', 50);
  h = pushStep(h, { operation: 'y', args: {} }, 'c', 50);
  h = stepBack(stepBack(h));
  h = pushStep(h, { operation: 'z', args: {} }, 'd', 50);
  assert.deepEqual(h, { texts: ['a', 'd'], steps: [{ operation: 'z', args: {} }], at: 1 });
});

test('history: at most the limit of steps, the oldest dropped', () => {
  let h = startHistory('0');
  for (let i = 1; i <= 5; i += 1) h = pushStep(h, { operation: `s${i}`, args: {} }, String(i), 3);
  assert.deepEqual(h.texts, ['2', '3', '4', '5']);
  assert.deepEqual(h.steps.map((s) => s.operation), ['s3', 's4', 's5']);
  assert.equal(h.at, 3);
  assert.equal(h.texts.length, h.steps.length + 1);
  const long = { texts: ['a', 'b', 'c', 'd'], steps: [{ operation: 'p', args: {} }, { operation: 'q', args: {} }, { operation: 'r', args: {} }], at: 3 };
  assert.deepEqual(trimHistory(long, 2), { texts: ['b', 'c', 'd'], steps: [{ operation: 'q', args: {} }, { operation: 'r', args: {} }], at: 2 });
});

test('history: one that is too long never loses the present text: the oldest steps go first, then the last ones that were undone', () => {
  // Six steps, from a to g, and room for three. At most the steps before the present text come
  // off the front, and what is still too many comes off the end.
  const texts = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const steps = ['ab', 'bc', 'cd', 'de', 'ef', 'fg'].map((operation) => ({ operation, args: {} }));
  const left = ({ texts: kept, steps: between, at }) => [kept.join(''), between.map(({ operation }) => operation).join(' '), at];
  const expected = [
    ['abcd', 'ab bc cd', 0],
    ['bcde', 'bc cd de', 0],
    ['cdef', 'cd de ef', 0],
    ['defg', 'de ef fg', 0],
    ['defg', 'de ef fg', 1],
    ['defg', 'de ef fg', 2],
    ['defg', 'de ef fg', 3],
  ];
  texts.forEach((present, at) => {
    const history = deepFreeze({ texts, steps, at });
    assert.deepEqual(left(trimHistory(history, 3)), expected[at], `at ${present}`);
    assert.equal(presentText(trimHistory(history, 3)), present);
    // Room for none leaves the design without a step, and room for all six leaves everything.
    assert.deepEqual(trimHistory(history, 0), { texts: [present], steps: [], at: 0 });
    assert.equal(trimHistory(history, 6), history);
  });
});

test('history: replacing the present text writes no step and keeps the redo steps', () => {
  let h = startHistory('a');
  h = pushStep(h, { operation: 'x', args: {} }, 'b', 50);
  h = stepBack(h);
  const r = replacePresent(h, 'a2');
  assert.deepEqual(r, { texts: ['a2', 'b'], steps: [{ operation: 'x', args: {} }], at: 0 });
});

// ── The three verbs ─────────────────────────────────────────────────────────

test('a first visit: the Classic pair and no steps', () => {
  const { store } = newStore();
  assert.equal(writeDesign(store.design()), CLASSIC);
  assert.deepEqual(store.state(), { texts: [CLASSIC], steps: [], at: 0 });
  assert.equal(store.canUndo(), false);
  assert.equal(store.canRedo(), false);
  assert.equal(store.hasOwnDesign(), false);
  assert.equal(store.undo(), null);
  assert.equal(store.redo(), null);
});

test('change applies to the design as it was when the drag began, and writes no history', () => {
  const { store, events } = newStore();
  store.change('setWidth', { width: 5 });
  assert.equal(store.design().base.width, 5);
  // The second change starts again from the snapshot: the width is 4, not 5.
  store.change('setThickness', { thickness: 2.2 });
  assert.equal(store.design().base.width, 4);
  assert.equal(store.design().base.thickness, 2.2);
  assert.deepEqual(store.state(), { texts: [CLASSIC], steps: [], at: 0 });
  assert.equal(store.canUndo(), false);
  assert.deepEqual(events.map((e) => e.kind), ['change', 'change']);
});

test('change returns the notes of the operation', () => {
  const { store } = newStore();
  const notes = store.change('setWidth', { width: 99 });
  assert.equal(store.design().base.width, 10);
  assert.deepEqual(notes.map((n) => n.code), ['width-max']);
});

test('change is told only when the design on show became another one', () => {
  const { store, events } = newStore();
  store.change('setWidth', { width: 4 });
  assert.deepEqual(events, []);
  store.change('setWidth', { width: 5 });
  store.change('setWidth', { width: 5 });
  assert.equal(events.length, 1);
  store.change('setWidth', { width: 4 });
  assert.equal(events.length, 2);
  assert.equal(writeDesign(events[1].design), CLASSIC);
});

test('a drag of many changes and one commit is one step, made from the value before the drag', () => {
  const { store, events } = newStore();
  for (const width of [4.5, 5, 5.5, 6, 5.5]) store.change('setWidth', { width });
  store.commit('setWidth', { width: 5.5 });
  const state = store.state();
  assert.equal(state.steps.length, 1);
  assert.deepEqual(state.steps[0], { operation: 'setWidth', args: { width: 5.5 } });
  assert.equal(state.texts[0], CLASSIC);
  assert.equal(JSON.parse(state.texts[1]).base.width, 5.5);
  assert.equal(events.at(-1).kind, 'commit');
  assert.equal(store.hasOwnDesign(), true);

  const undone = store.undo();
  assert.equal(undone.design.base.width, 4);
  assert.deepEqual(undone.change, { property: 'width', ring: null });
  assert.equal(undoLine(undone.change, undone.design, library, en), 'Undone: width back to 4.0 mm');
  const redone = store.redo();
  assert.equal(redone.design.base.width, 5.5);
  assert.equal(redoLine(redone.change, redone.design, library, en), 'Redone: width 5.5 mm');
});

test('commit is applied to the snapshot, never to the dragged design', () => {
  const { store } = newStore();
  store.change('setWidth', { width: 6 });
  store.commit('setMetal', { metal: 'platinum-950' });
  assert.equal(store.design().base.width, 4);
  assert.equal(store.design().base.metal, 'platinum-950');
});

test('a commit that leaves the text as it was writes no step, and the design on show goes back', () => {
  const { store, events } = newStore();
  store.change('setWidth', { width: 5 });
  store.commit('setWidth', { width: 4 });
  assert.equal(writeDesign(store.design()), CLASSIC);
  assert.equal(store.state().steps.length, 0);
  assert.equal(store.canUndo(), false);
  assert.equal(events.at(-1).kind, 'commit');
  assert.equal(writeDesign(events.at(-1).design), CLASSIC);
  // Also without a drag: a told commit.
  store.commit('setMetal', { metal: 'gold-yellow-14k' });
  assert.equal(events.at(-1).kind, 'commit');
  assert.equal(store.state().steps.length, 0);
});

test('a commit returns the notes', () => {
  const { store } = newStore();
  const notes = store.commit('setWidth', { width: 0.5 });
  assert.deepEqual(notes.map((n) => n.code), ['width-min']);
  assert.equal(store.design().base.width, 1.5);
});

test('a commit that changes thicknessFollows and nothing else writes no step, and the redo steps stay', () => {
  const { store } = newStore();
  store.commit('setThickness', { thickness: 2.1 });
  store.commit('setThickness', { thickness: 1.7 }); // the suggestion for a court band 4 mm wide, by hand: following is off
  store.commit('setWidth', { width: 4.5 });
  store.undo();
  assert.equal(store.design().base.thicknessFollows, false);
  assert.equal(store.design().base.thickness, 1.7);
  assert.equal(store.canRedo(), true);
  const before = store.state();

  store.commit('followThickness', {});
  assert.equal(store.design().base.thicknessFollows, true);
  assert.equal(store.design().base.thickness, 1.7);
  const after = store.state();
  assert.equal(after.steps.length, before.steps.length);
  assert.deepEqual(after.steps, before.steps);
  assert.equal(after.at, before.at);
  assert.equal(store.canRedo(), true);
  assert.equal(JSON.parse(after.texts[after.at]).base.thicknessFollows, true);
  assert.equal(JSON.parse(after.texts[after.at + 1]).base.width, 4.5);
});

test('a commit that changes more than thicknessFollows is a step', () => {
  const { store } = newStore();
  store.commit('setThickness', { thickness: 2.1 });
  store.commit('followThickness', {}); // 2.1 back to 1.7 and following on: more than the flag
  assert.equal(store.state().steps.length, 2);
});

// "Make it 3.0 mm wide" for beads on a band of 2.5 mm (section 28): a width and a detail.
const ROOM = [{ operation: 'setWidth', args: { width: 3 } }, { operation: 'setEdges', args: { edges: { type: 'beads', size: 0.5 } } }];
const undoing = (store) => { const { change, design } = store.undo(); return undoLine(change, design, library, en); };
const redoing = (store) => { const { change, design } = store.redo(); return redoLine(change, design, library, en); };

test('commit takes a list of operations: applied in order, as one undo step (section 32)', () => {
  const { store, events } = newStore();
  store.commit('startFrom', { design: 'slim' });
  const slim = writeDesign(store.design());
  events.length = 0;
  store.commit(ROOM);
  // The thickness still follows: 1.3 + 0.1 × 3 = 1.6 mm for this shape (section 3.3).
  const wide = store.design();
  assert.deepEqual([wide.base.width, wide.base.thickness, wide.base.edges], [3, 1.6, { type: 'beads', size: 0.5 }]);
  assert.deepEqual(events.map(({ kind, design }) => [kind, writeDesign(design)]), [['commit', writeDesign(wide)]]);
  assert.equal(store.state().steps.length, 2);
  // One Undo takes both back and one Redo gives both, with the line of the choice that was asked for.
  assert.equal(undoing(store), 'Undone: edges back to none');
  assert.equal(writeDesign(store.design()), slim);
  assert.equal(redoing(store), 'Redone: edges beads');
  assert.equal(writeDesign(store.design()), writeDesign(wide));
  // Each works on what the one before it made: by hand and then following again, and the other way round.
  const [hand, follow] = [{ operation: 'setThickness', args: { thickness: 2 } }, { operation: 'followThickness' }];
  const after = (...list) => { const { store: fresh } = newStore(); fresh.commit(list); const { thickness, thicknessFollows } = fresh.design().base; return [thickness, thicknessFollows]; };
  assert.deepEqual(after(hand, follow), [1.7, true]);
  assert.deepEqual(after(follow, hand), [2, false]);
});

test('the step of a list goes by the last operation that changed something', () => {
  const one = (property, value) => ({ operation: 'overrideRing', args: { ring: 1, property, value } });
  const lineOf = (saved, ...list) => { const { store } = newStore(); for (const each of saved) store.commit(each.operation, each.args); store.commit(list); return undoing(store); };
  const slim = [{ operation: 'startFrom', args: { design: 'slim' } }];
  assert.equal(lineOf(slim, one('width', 3), one('edges', { type: 'beads', size: 0.5 })), 'Undone: edges of ring B back to none');
  // An operation that changes nothing is not what the line is about.
  assert.equal(lineOf(slim, ROOM[0], { operation: 'setEdges', args: { edges: { type: 'none' } } }), 'Undone: width back to 2.5 mm');
  // One that only lets the thickness follow again changes nothing the couple can see.
  assert.equal(lineOf([{ operation: 'setThickness', args: { thickness: 2 } }], { operation: 'setThickness', args: { thickness: 1.7 } }, { operation: 'followThickness' }), 'Undone: thickness back to 2.0 mm');
  // A whole design and the number of rings are more than what comes after them; and the ring
  // that is named afterwards need not be there before.
  assert.equal(lineOf([], { operation: 'startFrom', args: { design: 'edge' } }, { operation: 'setMetal', args: { metal: 'silver-925' } }), 'Undone: your design is back');
  assert.equal(lineOf([{ operation: 'setRingCount', args: { count: 1 } }], { operation: 'setRingCount', args: { count: 2 } }, { operation: 'setName', args: { ring: 1, name: 'Robin' } }), 'Undone: one ring again');
});

test('a list keeps to what a commit of one operation does: the snapshot, the notes, no step for nothing', () => {
  const { store, events } = newStore();
  store.change('setWidth', { width: 9 });
  // Applied to the design as it was before the drag, and what was moved is told of both, in order.
  const notes = store.commit([{ operation: 'setMetal', args: { metal: 'silver-925' } }, { operation: 'setWidth', args: { width: 0.5 } }, { operation: 'setEdges', args: { edges: { type: 'beads', size: 5 } } }]);
  assert.deepEqual(notes.map(({ code }) => code), ['width-min', 'edges-max']);
  assert.deepEqual(events.at(-1).notes, notes);
  assert.deepEqual([store.design().base.width, store.design().base.edges, store.state().steps.length], [1.5, { type: 'beads', size: 0.6 }, 1]);

  // Nothing, or there and back again, is no step; it does end a drag.
  const state = store.state();
  for (const list of [[], [{ operation: 'setWidth', args: { width: 1.5 } }], [{ operation: 'setWidth', args: { width: 7 } }, { operation: 'setWidth', args: { width: 1.5 } }]]) {
    store.change('setWidth', { width: 8 });
    assert.deepEqual(store.commit(list), []);
    assert.equal(events.at(-1).kind, 'commit');
    assert.equal(store.design().base.width, 1.5);
    assert.deepEqual(store.state(), state);
  }

  // The following of the thickness and nothing else is no step either, and the redo steps stay.
  const { store: other } = newStore();
  other.commit('setThickness', { thickness: 2.1 });
  other.commit('setThickness', { thickness: 1.7 });
  other.commit('setWidth', { width: 4.5 });
  other.undo();
  other.commit([{ operation: 'setMetal', args: { metal: 'gold-yellow-14k' } }, { operation: 'followThickness' }]);
  assert.deepEqual([other.design().base.thicknessFollows, other.state().steps.length, other.canRedo()], [true, 3, true]);
});

test('a list of which one operation throws changes nothing at all', () => {
  const { store, events } = newStore();
  store.commit('setWidth', { width: 5 });
  store.change('setWidth', { width: 7 });
  const [state, shown, count] = [store.state(), writeDesign(store.design()), events.length];
  for (const bad of [{ operation: 'setEdges', args: { edges: { type: 'rope' } } }, { operation: 'noSuchOperation', args: {} }, null]) {
    assert.throws(() => store.commit([ROOM[0], bad]));
    assert.throws(() => store.commit([bad, ROOM[0]]));
  }
  assert.deepEqual(store.state(), state);
  assert.equal(writeDesign(store.design()), shown);
  assert.equal(events.length, count);
});

test('a new step drops the redo steps', () => {
  const { store } = newStore();
  store.commit('setWidth', { width: 5 });
  store.commit('setWidth', { width: 6 });
  store.undo();
  assert.equal(store.canRedo(), true);
  store.commit('setMetal', { metal: 'silver-925' });
  assert.equal(store.canRedo(), false);
  assert.deepEqual(store.state().steps.map((s) => s.operation), ['setWidth', 'setMetal']);
});

test('51 commits keep 50 steps, and undoing them all ends at the second design', () => {
  const { store } = newStore();
  for (let i = 1; i <= 51; i += 1) store.commit('setWidth', { width: (20 + i) / 10 });
  assert.equal(store.state().steps.length, 50);
  assert.equal(store.state().texts.length, 51);
  let walked = 0;
  let last;
  for (let undone = store.undo(); undone; undone = store.undo()) {
    walked += 1;
    last = undone;
  }
  assert.equal(walked, 50);
  assert.equal(last.design.base.width, 2.1); // after the first commit; the first design (4.0) is gone
  assert.equal(store.canUndo(), false);
});

test('revert takes back what a drag showed: no step, and the following of the thickness as it was', () => {
  const { store, events } = newStore();
  store.change('setThickness', { thickness: 2.4 });
  assert.equal(store.design().base.thicknessFollows, false);
  events.length = 0;
  store.revert();
  assert.equal(writeDesign(store.design()), CLASSIC);
  assert.equal(store.state().steps.length, 0);
  assert.deepEqual(events, [{ kind: 'change', design: store.design(), notes: [] }]);
  // With no drag going on there is nothing to take back, and nothing to tell.
  store.revert();
  assert.equal(events.length, 1);
  // The next drag starts from the design as it is.
  store.change('setWidth', { width: 5 });
  assert.equal(store.design().base.thickness, 1.8); // 1.3 + 0.1 × 5
});

test('undo and redo end a drag that is going on, then walk', () => {
  const { store } = newStore();
  store.commit('setWidth', { width: 5 });
  store.change('setWidth', { width: 8 });
  assert.equal(store.design().base.width, 8);
  const undone = store.undo();
  assert.equal(undone.design.base.width, 4);
  assert.equal(store.design().base.width, 4);
  // The next change starts from the snapshot now on show.
  store.change('setMetal', { metal: 'silver-925' });
  assert.equal(store.design().base.width, 4);
  store.redo();
  assert.equal(store.design().base.width, 5);
  assert.equal(store.design().base.metal, 'gold-yellow-14k');
});

test('an undo during a drag with nothing to undo takes the drag back, and tells it', () => {
  const { store, events } = newStore();
  store.change('setWidth', { width: 8 });
  assert.equal(store.undo(), null);
  assert.equal(writeDesign(store.design()), CLASSIC);
  assert.deepEqual(events.map((e) => [e.kind, e.design.base.width]), [['change', 8], ['change', 4]]);
});

test('undo and redo: the change of the step, in the direction it was made', () => {
  const { store, events } = newStore();
  store.commit('setSize', { ring: 1, diameter: 18.2, method: 'known' });
  store.commit('setRingCount', { count: 1 });
  const first = store.undo();
  assert.deepEqual(first.change, { property: 'count', ring: null });
  assert.equal(undoLine(first.change, first.design, library, en), 'Undone: ring B is back');
  assert.equal(first.design.rings.length, 2);
  assert.equal(first.design.rings[1].size.diameter, 18.2);
  const second = store.undo();
  assert.deepEqual(second.change, { property: 'size', ring: 1 });
  assert.equal(second.design.rings[1].size.diameter, 20);
  assert.deepEqual(events.slice(-2).map((e) => e.kind), ['undo', 'undo']);
  const again = store.redo();
  assert.deepEqual(again.change, { property: 'size', ring: 1 });
  assert.equal(again.design.rings[1].size.diameter, 18.2);
});

test('undo and redo with nothing to walk tell nothing', () => {
  const { store, events } = newStore();
  store.undo();
  store.redo();
  assert.deepEqual(events, []);
});

test('the events carry kind, design and notes', () => {
  const { store, events } = newStore();
  store.commit('setWidth', { width: 0.5 });
  assert.equal(events[0].kind, 'commit');
  assert.equal(events[0].design, store.design());
  assert.deepEqual(events[0].notes.map((n) => n.code), ['width-min']);
  store.undo();
  assert.equal(events[1].kind, 'undo');
  assert.equal(events[1].design, store.design());
});

test('on returns a function that stops listening', () => {
  const store = createStore({ library, saved: null });
  const seen = [];
  const off = store.on((event) => seen.push(event.kind));
  store.commit('setWidth', { width: 5 });
  off();
  store.commit('setWidth', { width: 6 });
  assert.deepEqual(seen, ['commit']);
});

test('an operation that throws leaves the store as it was', () => {
  const { store, events } = newStore();
  store.commit('setWidth', { width: 5 });
  store.change('setWidth', { width: 7 });
  const state = store.state();
  const shown = writeDesign(store.design());
  const count = events.length;
  assert.throws(() => store.commit('noSuchOperation', {}));
  assert.throws(() => store.change('setWidth', { width: 'wide' }));
  assert.throws(() => store.commit('setMetal', { metal: 'unobtainium' }));
  assert.deepEqual(store.state(), state);
  assert.equal(writeDesign(store.design()), shown);
  assert.equal(events.length, count);
});

test('state is never the dragged design', () => {
  const { store } = newStore();
  store.commit('setWidth', { width: 5 });
  store.change('setWidth', { width: 9 });
  assert.equal(JSON.parse(store.state().texts[store.state().at]).base.width, 5);
});

// ── open ────────────────────────────────────────────────────────────────────

test('open without any step replaces the design and the history stays empty', () => {
  const { store, events } = newStore();
  const other = run(classic, 'setMetal', { metal: 'platinum-950' });
  store.open(other);
  assert.equal(writeDesign(store.design()), writeDesign(other));
  assert.deepEqual(store.state(), { texts: [writeDesign(other)], steps: [], at: 0 });
  assert.equal(store.canUndo(), false);
  assert.equal(events.at(-1).kind, 'open');
});

test('open with a saved step is one undo step called open', () => {
  const { store } = newStore();
  store.commit('setWidth', { width: 5 });
  const mine = writeDesign(store.design());
  const link = run(classic, 'setMetal', { metal: 'platinum-950' });
  store.open(link);
  assert.equal(store.state().steps.length, 2);
  assert.deepEqual(store.state().steps[1], { operation: 'open', args: {} });
  const undone = store.undo();
  assert.deepEqual(undone.change, { property: 'design', ring: null });
  assert.equal(undoLine(undone.change, undone.design, library, en), 'Undone: your design is back');
  assert.equal(writeDesign(store.design()), mine);
  const redone = store.redo();
  assert.equal(redoLine(redone.change, redone.design, library, en), 'Redone: the new design');
});

test('undone steps count as saved steps for open', () => {
  const { store } = newStore();
  store.commit('setWidth', { width: 5 });
  store.undo();
  assert.equal(store.hasOwnDesign(), true);
  store.open(run(classic, 'setMetal', { metal: 'platinum-950' }));
  assert.deepEqual(store.state().steps.map((s) => s.operation), ['open']);
  assert.equal(store.canRedo(), false);
  assert.equal(store.canUndo(), true);
});

test('open of an equal design adds no step', () => {
  const { store, events } = newStore();
  store.commit('setWidth', { width: 5 });
  store.open(run(classic, 'setWidth', { width: 5 }));
  assert.equal(store.state().steps.length, 1);
  assert.equal(events.at(-1).kind, 'open');
});

test('open ends a drag', () => {
  const { store } = newStore();
  store.change('setWidth', { width: 9 });
  const link = run(classic, 'setMetal', { metal: 'platinum-950' });
  store.open(link);
  assert.equal(writeDesign(store.design()), writeDesign(link));
});

// ── Saved history: undo after a reload ──────────────────────────────────────

test('a store made from a saved history walks it', () => {
  const { store } = newStore();
  store.commit('setWidth', { width: 5 });
  store.commit('setMetal', { metal: 'silver-925' });
  store.undo();
  const saved = JSON.parse(JSON.stringify(store.state()));
  const again = createStore({ library, saved });
  assert.deepEqual(again.state(), saved);
  assert.equal(again.design().base.metal, 'gold-yellow-14k');
  assert.equal(again.design().base.width, 5);
  assert.equal(again.canRedo(), true);
  assert.equal(again.hasOwnDesign(), true);
  const back = again.undo();
  assert.equal(undoLine(back.change, back.design, library, en), 'Undone: width back to 4.0 mm');
  const forward = again.redo();
  assert.equal(redoLine(forward.change, forward.design, library, en), 'Redone: width 5.0 mm');
});

test('a saved history with more steps than are kept opens at the design it was left at, and goes on from there', () => {
  // Section 8: "A returning visitor lands in their design", with the last steps. The owner may
  // lower their number in library/rules.json, and the design can stand anywhere in the history.
  const widths = [4, 4.5, 5, 5.5, 6, 6.5, 7];
  const made = newStore().store;
  for (const width of widths.slice(1)) made.commit('setWidth', { width });
  const { texts, steps } = made.state();
  assert.equal(steps.length, 6);
  for (let at = 0; at <= 6; at += 1) {
    const open = () => createStore({ library: keeping(3), saved: { texts, steps, at } });
    const first = Math.min(at, 3); // of the three too many, no more than there are before the design
    const store = open();
    assert.equal(writeDesign(store.design()), texts[at], `at ${at}`);
    assert.deepEqual(store.state(), { texts: texts.slice(first, first + 4), steps: steps.slice(first, first + 3), at: at - first });
    // Back to the first step that is left, and forward to the last.
    const walked = (walk) => { const seen = []; for (let step = walk(); step; step = walk()) seen.push(step.design.base.width); return seen; };
    assert.deepEqual(walked(store.undo), widths.slice(first, at).reverse());
    assert.deepEqual(walked(store.redo), widths.slice(first + 1, first + 4));

    // Something new, and an undo afterwards.
    const later = open();
    later.commit('setMetal', { metal: 'platinum-950' });
    const { texts: kept, steps: between, at: present } = later.state();
    assert.equal(kept.length, between.length + 1);
    assert.equal(present, between.length);
    assert.ok(between.length <= 3);
    assert.equal(kept[present], texts[at].replace('gold-yellow-14k', 'platinum-950'));
    const { change, design } = later.undo();
    assert.equal(undoLine(change, design, library, en), 'Undone: metal back to yellow gold, 14 karat');
    assert.equal(writeDesign(later.design()), texts[at]);
    assert.equal(later.redo().design.base.metal, 'platinum-950');
  }
});

// ── Where the visitor was ───────────────────────────────────────────────────

test('the first interface', () => {
  assert.deepEqual(firstInterface(), { step: 'start', tags: [], system: null, language: null, karat: 14, ringB: null, screen: null });
  assert.deepEqual(STEPS, ['start', 'shape', 'width', 'metal', 'each', 'done']);
  assert.deepEqual(LANGUAGES, ['en', 'nl']);
});

test('cleanInterface gives the first interface for input that is no object', () => {
  for (const input of [undefined, null, 5, 'x', true, [], [1, 2]]) {
    assert.deepEqual(cleanInterface(input, library), firstInterface());
  }
});

test('cleanInterface keeps what is valid and drops the rest', () => {
  const valid = { step: 'metal', tags: ['classic', 'substantial'], system: 'uk', language: 'nl', karat: 18, ringB: { size: { diameter: 18.2, method: 'known' }, name: 'Sam' }, screen: { pixelsPerMm: 6.2, device: '412x915 2.625 portrait' } };
  assert.deepEqual(cleanInterface(valid, library), valid);
  assert.deepEqual(cleanInterface({ ...valid, extra: 1, step: 'nowhere', language: 'fr', system: 'xx', karat: 22 }, library), {
    ...valid, step: 'start', language: null, system: null, karat: 14,
  });
});

test('cleanInterface: tags are known ids, each once, in the order of library/tags.json', () => {
  assert.deepEqual(cleanInterface({ tags: ['substantial', 'classic', 'classic', 'zzz', 5, 'slim'] }, library).tags, ['classic', 'slim', 'substantial']);
  assert.deepEqual(cleanInterface({ tags: 'classic' }, library).tags, []);
});

test('cleanInterface: karat is one a metal of the library has', () => {
  for (const karat of [14, 18]) assert.equal(cleanInterface({ karat }, library).karat, karat);
  for (const karat of [24, 0, '18', null, NaN]) assert.equal(cleanInterface({ karat }, library).karat, 14);
});

test('cleanInterface: ring B is valid or null', () => {
  const ringB = (value) => cleanInterface({ ringB: value }, library).ringB;
  assert.deepEqual(ringB({ size: { diameter: 20, method: 'average' } }), { size: { diameter: 20, method: 'average' } });
  assert.deepEqual(ringB({ size: { diameter: 18.2, method: 'screen' }, name: 'Sam', more: 1 }), { size: { diameter: 18.2, method: 'screen' }, name: 'Sam' });
  assert.equal(ringB({ size: { diameter: 30, method: 'known' } }), null); // out of range: a correction
  assert.equal(ringB({ size: { diameter: 18.2, method: 'magic' } }), null);
  assert.equal(ringB({ size: { diameter: 18.75, method: 'average' } }), null);
  assert.equal(ringB({ size: { diameter: 18.2, method: 'known' }, name: 'x'.repeat(25) }), null);
  assert.equal(ringB({ size: { diameter: 18.2, method: 'known' }, name: 5 }), null);
  assert.equal(ringB({ name: 'Sam' }), null);
  assert.equal(ringB('Sam'), null);
});

test('cleanInterface on random junk gives a valid object of exactly that form', () => {
  const random = randomSource(20261221);
  const junk = (depth = 0) => {
    const choices = [
      () => random.pick([null, undefined, true, false, 0, 1, -1, 14, 18, 1e9, NaN, '', 'start', 'done', 'nl', 'uk', 'classic', 'x'.repeat(40)]),
      () => random.next() * 100 - 50,
      () => (depth < 3 ? Array.from({ length: random.below(5) }, () => junk(depth + 1)) : null),
      () => (depth < 3 ? Object.fromEntries(Array.from({ length: random.below(5) }, () => [random.pick(['step', 'tags', 'size', 'diameter', 'method', 'name', 'x']), junk(depth + 1)])) : null),
    ];
    return random.pick(choices)();
  };
  const mixed = () => ({
    step: random.chance(0.5) ? random.pick(STEPS) : junk(),
    tags: random.chance(0.5) ? Array.from({ length: random.below(6) }, () => random.pick(['classic', 'vintage', 'modern', 'minimal', 'slim', 'comfortable', 'substantial', 'zz'])) : junk(),
    system: random.chance(0.5) ? random.pick(['nl', 'eu', 'us', 'uk', 'xx']) : junk(),
    language: random.chance(0.5) ? random.pick(LANGUAGES) : junk(),
    karat: random.chance(0.5) ? random.pick([14, 18, 9]) : junk(),
    ringB: random.chance(0.5) ? { size: { diameter: random.next() * 14 + 12, method: random.pick(library.sizes.methods) }, name: random.chance(0.5) ? 'Sam' : junk() } : junk(),
    screen: random.chance(0.5) ? { pixelsPerMm: random.next() * 20, device: random.chance(0.5) ? 'a screen' : junk() } : junk(),
    [random.pick(['extra', 'more'])]: junk(),
  });
  const tagOrder = library.tags.flatMap((group) => group.tags);
  const systems = library.sizes.systems.map((s) => s.id);
  for (let i = 0; i < 400; i += 1) {
    const cleaned = cleanInterface(random.chance(0.3) ? junk() : mixed(), library);
    assert.deepEqual(Object.keys(cleaned), ['step', 'tags', 'system', 'language', 'karat', 'ringB', 'screen']);
    assert.ok(STEPS.includes(cleaned.step));
    assert.ok(Array.isArray(cleaned.tags) && new Set(cleaned.tags).size === cleaned.tags.length);
    assert.deepEqual(cleaned.tags, tagOrder.filter((id) => cleaned.tags.includes(id)));
    assert.ok(cleaned.system === null || systems.includes(cleaned.system));
    assert.ok(cleaned.language === null || LANGUAGES.includes(cleaned.language));
    assert.ok(cleaned.karat === 14 || cleaned.karat === 18);
    if (cleaned.screen !== null) {
      assert.deepEqual(Object.keys(cleaned.screen), ['pixelsPerMm', 'device']);
      assert.ok(cleaned.screen.pixelsPerMm >= library.sizes.screen.least && cleaned.screen.pixelsPerMm <= library.sizes.screen.most);
      assert.equal(typeof cleaned.screen.device, 'string');
    }
    if (cleaned.ringB !== null) {
      assert.ok(Object.keys(cleaned.ringB).every((key) => key === 'size' || key === 'name'));
      assert.ok(library.sizes.methods.includes(cleaned.ringB.size.method));
      assert.ok(cleaned.ringB.size.diameter >= 14 && cleaned.ringB.size.diameter <= 24);
      assert.ok(cleaned.ringB.name === undefined || (typeof cleaned.ringB.name === 'string' && cleaned.ringB.name.length > 0));
    }
    assert.deepEqual(cleanInterface(cleaned, library), cleaned); // cleaning twice changes nothing
  }
});

// ── Ring B's size and name (section 3.1) ────────────────────────────────────

test('noteRingB notes ring B at every change while there is a ring B', () => {
  const ui = firstInterface();
  const same = noteRingB(ui, classic);
  assert.deepEqual(same.ringB, { size: { diameter: 20, method: 'average' } });
  assert.notEqual(same, ui);
  assert.equal(ui.ringB, null); // not changed in place
  // Nothing changed: the very same object.
  assert.equal(noteRingB(same, classic), same);

  let design = run(classic, 'setSize', { ring: 1, diameter: 18.2, method: 'known' });
  design = run(design, 'setName', { ring: 1, name: 'Sam' });
  const noted = noteRingB(same, design);
  assert.deepEqual(noted.ringB, { size: { diameter: 18.2, method: 'known' }, name: 'Sam' });
  // A cleared name leaves the note without one.
  const cleared = noteRingB(noted, run(design, 'setName', { ring: 1, name: '' }));
  assert.deepEqual(cleared.ringB, { size: { diameter: 18.2, method: 'known' } });
});

test('noteRingB: without a ring B the note stays; an opened link clears it first', () => {
  const noted = noteRingB(firstInterface(), run(classic, 'setSize', { ring: 1, diameter: 18.2, method: 'known' }));
  assert.equal(noteRingB(noted, single), noted);
  assert.deepEqual(noteRingB(noted, single, { opened: true }).ringB, null);
  assert.equal(noteRingB(firstInterface(), single, { opened: true }).ringB, null);
  const first = firstInterface();
  assert.equal(noteRingB(first, single, { opened: true }), first);
  // An opened pair brings its own ring B, which is noted.
  const link = run(classic, 'setSize', { ring: 1, diameter: 21.5, method: 'ruler' });
  assert.deepEqual(noteRingB(noted, link, { opened: true }).ringB, { size: { diameter: 21.5, method: 'ruler' } });
});

test('ringBack: the arguments for setRingCount to 2', () => {
  assert.deepEqual(ringBack(firstInterface()), { count: 2 });
  const ui = { ...firstInterface(), ringB: { size: { diameter: 18.2, method: 'known' }, name: 'Sam' } };
  assert.deepEqual(ringBack(ui), { count: 2, size: { diameter: 18.2, method: 'known' }, name: 'Sam' });
  assert.deepEqual(ringBack({ ...ui, ringB: { size: { diameter: 18.2, method: 'known' } } }), { count: 2, size: { diameter: 18.2, method: 'known' } });
});

test('ring B comes back with its size and name after one ring and back, after undo, and not after an opened link', () => {
  const { store } = newStore();
  let ui = firstInterface();
  store.on(({ design, kind }) => { ui = noteRingB(ui, design, { opened: kind === 'open' }); });

  store.commit('setSize', { ring: 1, diameter: 18.2, method: 'known' });
  store.commit('setName', { ring: 1, name: 'Sam' });
  store.commit('setRingCount', { count: 1 });
  assert.equal(store.design().rings.length, 1);
  store.commit('setRingCount', ringBack(ui));
  assert.deepEqual(store.design().rings[1].size, { diameter: 18.2, method: 'known' });
  assert.equal(store.design().rings[1].name, 'Sam');

  // After an undo that takes ring B away again (undo of the switch back), and a redo.
  store.undo();
  assert.equal(store.design().rings.length, 1);
  assert.deepEqual(ui.ringB, { size: { diameter: 18.2, method: 'known' }, name: 'Sam' });
  store.undo(); // ring B back, as it was
  store.undo(); // the name goes
  store.undo(); // the size goes: ring B is the average again
  assert.deepEqual(ui.ringB, { size: { diameter: 20, method: 'average' } });

  // An opened link clears the note.
  store.open(single);
  assert.equal(ui.ringB, null);
  store.commit('setRingCount', ringBack(ui));
  assert.deepEqual(store.design().rings[1].size, { diameter: 20, method: 'average' });
  assert.equal(store.design().rings[1].name, undefined);
});

test('noteKarat: the karat of ring A while that is a gold; otherwise the one last shown stays', () => {
  // Section 3.4: the switch shows the karat of ring A's metal whenever that is a gold;
  // otherwise the position last used, 14 on a first visit.
  const first = firstInterface();
  assert.equal(first.karat, 14);
  assert.equal(noteKarat(first, classic, library), first);
  const rich = noteKarat(first, run(classic, 'setMetal', { metal: 'gold-rose-18k' }), library);
  assert.equal(rich.karat, 18);
  assert.equal(noteKarat(rich, run(classic, 'setMetal', { metal: 'platinum-950' }), library), rich);
  assert.equal(noteKarat(rich, run(classic, 'setMetal', { metal: 'silver-925' }), library), rich);
  // Ring B's metal does not count.
  const other = run(classic, 'overrideRing', { ring: 1, property: 'metal', value: 'gold-white-18k' });
  assert.equal(noteKarat(first, other, library), first);
});
