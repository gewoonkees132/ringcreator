// What the interface does with a press, without a page (design document, sections 3.5, 12 and 26). Everything
// beside the model and the store is a stand-in that does nothing.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { ringDesign } from '../core/design.js';
import { createStore } from '../store/store.js';
import { firstInterface } from '../store/interface.js';
import { createModel } from '../ui/model.js';

const library = loadLibrary();
const en = JSON.parse(readFileSync(new URL('../i18n/en.json', import.meta.url), 'utf8'));
const nothing = () => {};

/** The app as somebody finds it who comes back: every step is open. `steps` are operations with their arguments. */
function comeBack(...steps) {
  const store = createStore({ library });
  for (const [operation, args] of steps) store.commit(operation, args);
  const model = createModel({
    library, store, words: { language: 'en', all: en }, persist: { saveInterface: nothing, saveDesign: nothing },
    stage: { on: nothing, show: nothing, setView: nothing, setIdle: nothing, setMoving: nothing }, prices: { on: nothing, current: nothing },
    ui: firstInterface(), returning: true, cutReturn: 0, system: 'eu', device: () => '', zoomed: () => false,
  });
  return { model, valueOf: (index, property) => ringDesign(store.design(), index)[property] };
}

const ROSE_ON_B = ['overrideRing', { ring: 1, property: 'metal', value: 'gold-rose-14k' }];

test('Metal on the rail closes Details, and the metals still change ring A only', () => {
  const { model, valueOf } = comeBack(['setMetal', { metal: 'gold-yellow-14k' }], ROSE_ON_B);
  model.goTo('metal');
  assert.equal(model.ringFor('metal'), 0);
  // Ring A comes to ring B's value: the control stays as it is until the step is left.
  model.set('metal', 'gold-rose-14k');
  model.openPlace('surface');
  model.goTo('metal');
  assert.equal(model.place(), null);
  assert.equal(model.ringFor('metal'), 0);
  model.set('metal', 'platinum-950');
  assert.deepEqual([valueOf(0, 'metal'), valueOf(1, 'metal')], ['platinum-950', 'gold-rose-14k']);
});

test('leaving Metal, from Details too, ends that', () => {
  const { model, valueOf } = comeBack(['setMetal', { metal: 'gold-yellow-14k' }], ROSE_ON_B);
  model.goTo('metal');
  model.set('metal', 'gold-rose-14k');
  model.openPlace('edges');
  model.goTo('width');
  assert.equal(model.place(), null);
  model.goTo('metal');
  assert.equal(model.ringFor('metal'), null);
  model.set('metal', 'platinum-950');
  assert.deepEqual([valueOf(0, 'metal'), valueOf(1, 'metal')], ['platinum-950', 'platinum-950']);
});

test('a press that does several things is told once, and is one undo step', () => {
  const { model, valueOf } = comeBack(['setWidth', { width: 4 }]);
  model.goTo('width');
  const told = [];
  model.on((kind) => told.push([kind, valueOf(0, 'width')]));
  // As a tap on a name does: it takes the slider in hand, moves it there and lets go.
  model.atOnce(() => {
    model.hold(true, 'width');
    model.drag('width', 6);
    model.set('width', 6);
    model.hold(false);
  });
  assert.deepEqual(told, [['commit', 6]]);
  model.undo();
  assert.equal(valueOf(0, 'width'), 4);
  assert.deepEqual(told.at(-1), ['undo', 4]);
});

test('a press that changes nothing in the design is told by what it did last, and one that does nothing is not told', () => {
  const { model } = comeBack();
  const told = [];
  model.on((kind) => told.push(kind));
  model.atOnce(() => { model.toggleCut(); model.setFront(1); });
  assert.deepEqual(told, ['front']);
  model.atOnce(nothing);
  assert.deepEqual(told, ['front']);
});

test('what goes wrong within a press does not keep the presses after it silent', () => {
  const { model } = comeBack();
  const told = [];
  model.on((kind) => told.push(kind));
  assert.throws(() => model.atOnce(() => { throw new RangeError('no such value'); }), RangeError);
  model.toggleCut();
  assert.deepEqual(told, ['view']);
});
