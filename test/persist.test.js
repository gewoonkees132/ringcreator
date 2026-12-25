// What the browser keeps between visits (design document, sections 8 and 18): the design with
// its history, where the visitor was, the pictures; and every way that can go wrong. A fake
// storage and fake timers stand in for the browser.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { randomSource } from './helpers/random.js';
import { VERSION } from '../core/fields.js';
import { PLACES, standardDetail } from '../core/library.js';
import { firstDesign, readDesign, writeDesign } from '../core/design.js';
import { applyOperation } from '../core/ops.js';
import { undoLine, redoLine } from '../core/describe.js';
import { createStore } from '../store/store.js';
import { firstInterface } from '../store/interface.js';
import {
  createPersist, STORAGE_NAMES, DESIGN_KEY, UI_KEY, PRICES_KEY, PICTURES_KEY, UNREAD_KEY,
} from '../store/persist.js';

const library = loadLibrary();
const en = JSON.parse(readFileSync(new URL('../i18n/en.json', import.meta.url), 'utf8'));
const classic = firstDesign(library);
const text = (design) => writeDesign(design);
const run = (design, name, args) => applyOperation(design, name, args, library).design;

// A Map with the three calls of a Storage. It can throw on every read, on everything, or be
// full above a number of characters (a key and its value count).
function fakeStorage({ throwOnGet = false, throwAlways = false, capacity = Infinity, throwOnSet = [], data = {} } = {}) {
  const map = new Map(Object.entries(data));
  const size = () => [...map].reduce((total, [key, value]) => total + key.length + value.length, 0);
  return {
    map,
    getItem(key) {
      if (throwOnGet || throwAlways) throw new Error('blocked');
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      if (throwAlways || throwOnSet.includes(key)) throw new Error('blocked');
      const rest = size() - (map.has(key) ? key.length + map.get(key).length : 0);
      if (rest + key.length + value.length > capacity) throw new Error('QuotaExceededError');
      map.set(key, String(value));
    },
    removeItem(key) {
      if (throwAlways) throw new Error('blocked');
      map.delete(key);
    },
  };
}

function fakeTimers() {
  let next = 1;
  const pending = new Map();
  return {
    pending,
    setTimer: (fn, ms) => { pending.set(next, { fn, ms }); return next++; },
    clearTimer: (id) => { pending.delete(id); },
    fire() {
      const due = [...pending.values()];
      pending.clear();
      for (const { fn } of due) fn();
    },
  };
}

function makePersist(storage, options = {}) {
  const timers = fakeTimers();
  const calls = { failure: 0, saved: 0 };
  const persist = createPersist({
    library,
    openStorage: () => { if (storage === 'throws') throw new Error('blocked'); return storage; },
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    onFailure: () => { calls.failure += 1; },
    onSaved: () => { calls.saved += 1; },
    ...options,
  });
  return { persist, timers, calls };
}

const envelope = (texts, steps, at, version = 1) => JSON.stringify({ version, texts, steps, at });
const width = (w) => text(run(classic, 'setWidth', { width: w }));
const step = (operation, args) => ({ operation, args });
const load = (texts, steps, at) => makePersist(fakeStorage({ data: { [DESIGN_KEY]: envelope(texts, steps, at) } })).persist.loadDesign();

// ── The names ───────────────────────────────────────────────────────────────

test('section 18: the storage names', () => {
  assert.equal(DESIGN_KEY, 'ringcreator.design');
  assert.equal(UI_KEY, 'ringcreator.ui');
  assert.equal(PRICES_KEY, 'ringcreator.prices');
  assert.equal(PICTURES_KEY, 'ringcreator.pictures');
  assert.equal(UNREAD_KEY, 'ringcreator.design.unread');
  assert.deepEqual(STORAGE_NAMES, ['ringcreator.design', 'ringcreator.ui', 'ringcreator.prices', 'ringcreator.pictures', 'ringcreator.design.unread']);
});

// ── Loading the design ──────────────────────────────────────────────────────

test('loadDesign: nothing saved, storage blocked, a read that throws', () => {
  assert.deepEqual(makePersist(fakeStorage()).persist.loadDesign(), { status: 'none' });
  assert.deepEqual(makePersist(null).persist.loadDesign(), { status: 'none' });
  assert.deepEqual(makePersist('throws').persist.loadDesign(), { status: 'none' });
  assert.deepEqual(makePersist(fakeStorage({ throwAlways: true })).persist.loadDesign(), { status: 'none' });
  assert.deepEqual(makePersist(fakeStorage({ throwOnGet: true })).persist.loadDesign(), { status: 'none' });
});

test('the history survives save and load, with the undo lines intact, and undo works after a reload', () => {
  const storage = fakeStorage();
  const { persist, timers } = makePersist(storage);
  const store = createStore({ library, saved: null });
  store.commit('setWidth', { width: 5 });
  store.commit('setMetal', { metal: 'platinum-950' });
  store.commit('setWidth', { width: 5.5 });
  store.undo();
  persist.saveDesign(store.state());
  timers.fire();

  const written = JSON.parse(storage.map.get(DESIGN_KEY));
  assert.equal(written.version, 1);
  assert.deepEqual(Object.keys(written), ['version', 'texts', 'steps', 'at']);
  assert.equal(written.at, 2);
  assert.equal(written.texts.length, 4);
  assert.deepEqual(written.steps[0], { operation: 'setWidth', args: { width: 5 } });

  const loaded = makePersist(storage).persist.loadDesign();
  assert.equal(loaded.status, 'ok');
  assert.equal(loaded.corrected, false);
  assert.deepEqual(loaded.saved, store.state());

  const again = createStore({ library, saved: loaded.saved });
  assert.equal(text(again.design()), text(store.design()));
  const back = again.undo(); // the metal
  assert.equal(back.design.base.metal, 'gold-yellow-14k');
  assert.equal(undoLine(back.change, back.design, library, en), 'Undone: metal back to yellow gold, 14 karat');
  const forward = again.redo();
  assert.equal(redoLine(forward.change, forward.design, library, en), 'Redone: metal platinum');
  const last = again.redo(); // the undone width, still there after the reload
  assert.equal(redoLine(last.change, last.design, library, en), 'Redone: width 5.5 mm');
});

test('loadDesign: a design that needed a correction opens corrected and says so', () => {
  const wide = JSON.parse(text(classic));
  wide.base.width = 99;
  const storage = fakeStorage({ data: { [DESIGN_KEY]: envelope([JSON.stringify(wide)], [], 0) } });
  const loaded = makePersist(storage).persist.loadDesign();
  assert.equal(loaded.status, 'ok');
  assert.equal(loaded.corrected, true);
  assert.equal(JSON.parse(loaded.saved.texts[0]).base.width, 10);
});

test('loadDesign: tidying alone is no correction', () => {
  const tidy = JSON.parse(text(classic));
  tidy.extra = 1;
  const storage = fakeStorage({ data: { [DESIGN_KEY]: envelope([JSON.stringify(tidy)], [], 0) } });
  const loaded = makePersist(storage).persist.loadDesign();
  assert.equal(loaded.status, 'ok');
  assert.equal(loaded.corrected, false);
  assert.equal(loaded.saved.texts[0], text(classic));
});

// ── A saved design that cannot be read ──────────────────────────────────────

const unreadable = {
  'not JSON': () => '{{{',
  'not an object': () => '5',
  'no texts': () => JSON.stringify({ version: 1, steps: [], at: 0 }),
  'at out of the list': () => envelope([text(classic)], [], 3),
  'the present text is damaged': () => envelope(['not a design'], [], 0),
  'the present design has the wrong schema': () => envelope([JSON.stringify({ ...JSON.parse(text(classic)), schema: 'other' })], [], 0),
  'the present design is from a newer version': () => envelope([JSON.stringify({ ...JSON.parse(text(classic)), version: VERSION + 1 })], [], 0),
  'the envelope is from a newer version': () => envelope([text(classic)], [], 0, 2),
};

for (const [name, make] of Object.entries(unreadable)) {
  test(`loadDesign: unread when ${name}; the raw text is set aside untouched`, () => {
    const raw = make();
    const storage = fakeStorage({ data: { [DESIGN_KEY]: raw } });
    const { persist } = makePersist(storage);
    assert.deepEqual(persist.loadDesign(), { status: 'unread' });
    assert.equal(storage.map.get(UNREAD_KEY), raw);
    assert.equal(storage.map.get(DESIGN_KEY), raw);
  });
}

test('an unread design is replaced by the next save once it is set aside', () => {
  const raw = '{{{';
  const storage = fakeStorage({ data: { [DESIGN_KEY]: raw } });
  const { persist, timers, calls } = makePersist(storage);
  persist.loadDesign();
  persist.saveDesign({ texts: [text(classic)], steps: [], at: 0 });
  timers.fire();
  assert.equal(storage.map.get(UNREAD_KEY), raw);
  assert.equal(JSON.parse(storage.map.get(DESIGN_KEY)).version, 1);
  assert.equal(calls.failure, 0);
});

test('when an unread design cannot be set aside, the design key is never overwritten in this visit', () => {
  const raw = '{{{';
  const storage = fakeStorage({ data: { [DESIGN_KEY]: raw }, throwOnSet: [UNREAD_KEY] });
  const { persist, timers, calls } = makePersist(storage);
  assert.deepEqual(persist.loadDesign(), { status: 'unread' });
  persist.saveDesign({ texts: [text(classic)], steps: [], at: 0 });
  timers.fire();
  persist.saveDesign({ texts: [text(classic)], steps: [], at: 0 });
  persist.flush();
  assert.equal(storage.map.get(DESIGN_KEY), raw);
  assert.equal(calls.failure, 1);
  // The interface state is still kept.
  persist.saveInterface({ ...firstInterface(), step: 'metal' });
  persist.flush();
  assert.equal(JSON.parse(storage.map.get(UI_KEY)).step, 'metal');
});

// ── Neighbouring snapshots that cannot be used ──────────────────────────────

test('a snapshot on the left that cannot be read cuts the history off there', () => {
  const [a, b, c] = [width(4.5), width(5), width(5.5)];
  const storage = fakeStorage({ data: { [DESIGN_KEY]: envelope(['junk', a, b, c], [step('setWidth', { width: 4.5 }), step('setWidth', { width: 5 }), step('setWidth', { width: 5.5 })], 3) } });
  const loaded = makePersist(storage).persist.loadDesign();
  assert.equal(loaded.status, 'ok');
  assert.deepEqual(loaded.saved, { texts: [a, b, c], steps: [step('setWidth', { width: 5 }), step('setWidth', { width: 5.5 })], at: 2 });
});

test('a snapshot on the right that cannot be read cuts the history off there', () => {
  const [a, b, c] = [width(4.5), width(5), width(5.5)];
  const storage = fakeStorage({ data: { [DESIGN_KEY]: envelope([a, b, 'junk', c], [step('setWidth', { width: 5 }), step('setWidth', { width: 5.5 }), step('setWidth', { width: 6 })], 1) } });
  const loaded = makePersist(storage).persist.loadDesign();
  assert.deepEqual(loaded.saved, { texts: [a, b], steps: [step('setWidth', { width: 5 })], at: 1 });
  // Also after a step whose line says nothing of the design it leads to: "Redone: the whole design".
  for (const whole of [step('open', {}), step('startFrom', { design: 'flat' })]) {
    const steps = [step('setWidth', { width: 5 }), whole, step('setWidth', { width: 6 })];
    for (const texts of [[a, b, 'junk', c], [a, b, JSON.stringify({ ...JSON.parse(c), version: VERSION + 1 }), c], [a, b, null, c], [a, b]]) {
      const read = makePersist(fakeStorage({ data: { [DESIGN_KEY]: envelope(texts, steps, 1) } })).persist.loadDesign();
      assert.deepEqual(read.saved, { texts: [a, b], steps: [step('setWidth', { width: 5 })], at: 1 }, whole.operation);
    }
  }
});

test('a step that is no known operation cuts the history off on its side', () => {
  const [a, b, c, d] = [width(4.5), width(5), width(5.5), width(6)];
  const steps = [step('setWidth', { width: 4.5 }), step('frobnicate', {}), step('setWidth', { width: 5.5 })];
  const left = fakeStorage({ data: { [DESIGN_KEY]: envelope([a, b, c, d], steps, 3) } });
  assert.deepEqual(makePersist(left).persist.loadDesign().saved, { texts: [c, d], steps: [step('setWidth', { width: 5.5 })], at: 1 });
  const right = fakeStorage({ data: { [DESIGN_KEY]: envelope([a, b, c, d], steps, 1) } });
  assert.deepEqual(makePersist(right).persist.loadDesign().saved, { texts: [a, b], steps: [step('setWidth', { width: 4.5 })], at: 1 });
});

test('a step on which changeOf, undoLine or redoLine would throw cuts the history off', () => {
  const [a, b, c] = [width(4.5), width(5), width(5.5)];
  const good = step('setWidth', { width: 5.5 });
  // changeOf throws: no arguments at all.
  const noArgs = fakeStorage({ data: { [DESIGN_KEY]: envelope([a, b, c], [step('setSize', null), good], 2) } });
  assert.deepEqual(makePersist(noArgs).persist.loadDesign().saved, { texts: [b, c], steps: [good], at: 1 });
  // undoLine throws: a ring that the design does not have.
  const noRing = fakeStorage({ data: { [DESIGN_KEY]: envelope([a, b, c], [step('setSize', { ring: 7 }), good], 2) } });
  assert.deepEqual(makePersist(noRing).persist.loadDesign().saved, { texts: [b, c], steps: [good], at: 1 });
  // The same step on the right of the present design.
  const right = fakeStorage({ data: { [DESIGN_KEY]: envelope([a, b, c], [good, step('setSize', { ring: 7 })], 1) } });
  assert.deepEqual(makePersist(right).persist.loadDesign().saved, { texts: [a, b], steps: [good], at: 1 });
});

test('the present design is never lost when the whole history is bad', () => {
  const present = width(5);
  const storage = fakeStorage({ data: { [DESIGN_KEY]: envelope(['junk', present, 'junk'], [step('nope', {}), step('nope', {})], 1) } });
  const loaded = makePersist(storage).persist.loadDesign();
  assert.equal(loaded.status, 'ok');
  assert.deepEqual(loaded.saved, { texts: [present], steps: [], at: 0 });
});

test('the real undo lines never throw for a history that persist let through', () => {
  const [a, b] = [width(4.5), width(5)];
  const storage = fakeStorage({ data: { [DESIGN_KEY]: envelope([a, b], [step('setWidth', { width: 5 })], 1) } });
  const store = createStore({ library, saved: makePersist(storage).persist.loadDesign().saved });
  const back = store.undo();
  assert.equal(undoLine(back.change, back.design, library, en), 'Undone: width back to 4.5 mm');
});

test('a step about a ring that is not there ends the history on its side, whatever a list answers to that name', () => {
  // The rings are a list, and a list has more than its rings: a length, a prototype, and
  // something under the name of everything it can do. Undo said "width of Array's ring".
  const [a, b, c, d] = [width(4.5), width(5), width(5.5), width(6)];
  const [first, last] = [step('setWidth', { width: 5 }), step('setWidth', { width: 6 })];
  for (const ring of ['__proto__', 'length', 'constructor', 'map', 'toString', 'at', 2, -1, 0.5, true, '', 'b', [], {}]) {
    for (const bad of [
      step('overrideRing', { ring, property: 'width', value: 5 }), step('overrideRing', { ring, property: 'profile', value: {} }), step('linkRing', { ring, property: 'width' }),
      step('setName', { ring, name: 'Sam' }), step('setSize', { ring, diameter: 18, method: 'known' }),
    ]) {
      const steps = [first, bad, last];
      assert.deepEqual(load([a, b, c, d], steps, 3).saved, { texts: [c, d], steps: [last], at: 1 }, JSON.stringify(bad));
      assert.deepEqual(load([a, b, c, d], steps, 1).saved, { texts: [a, b], steps: [first], at: 1 }, JSON.stringify(bad));
    }
  }
});

test('whatever the arguments of a step say, Undo and Redo have a line for each step that is kept, about a ring that is there', () => {
  // The reader asks with empty words whether there is a line, so no argument may lead to words
  // that do not exist. Tried with every name JavaScript has on a list, an object, a function, a
  // text and a number, and with everything a step can be about.
  const names = [Array, Object, Function, String, Number].flatMap((type) => [type, type.prototype]).flatMap(Object.getOwnPropertyNames);
  const about = [...PLACES, 'details', 'finish', 'width', 'thickness', 'profile', 'shape', 'metal', 'tuning', 'size', 'name', 'count', 'design', 'ring', 'own'];
  const values = [...new Set([...names, ...about, null, true, 0, 1, 2, -1, 0.5, '', '0', '1']), [], [0], [1], ['1'], {}, { toString: 1 }];
  const nl = JSON.parse(readFileSync(new URL('../i18n/nl.json', import.meta.url), 'utf8'));
  const named = run(run(classic, 'setName', { ring: 0, name: 'Sam' }), 'setName', { ring: 1, name: 'Robin' });
  const texts = [text(named), text(run(named, 'setWidth', { width: 5 }))];
  const kept = { ring: 0, property: 0, value: 0 };
  for (const operation of ['overrideRing', 'linkRing', 'setSize', 'setName']) {
    for (const key of Object.keys(kept)) {
      for (const value of values) {
        const bad = step(operation, { ring: 1, property: 'width', value: 5, [key]: value });
        const { saved } = load(texts, [bad], 1);
        if (saved.steps.length === 0) continue;
        kept[key] += 1;
        for (const words of [en, nl]) {
          const store = createStore({ library, saved });
          const [back, forth] = [store.undo(), store.redo()];
          const lines = [undoLine(back.change, back.design, library, words), redoLine(forth.change, forth.design, library, words)];
          for (const line of lines) {
            const ring = /(\S+)'s ring|de ring van (\S+)/.exec(line);
            if (ring) assert.ok(['Sam', 'Robin'].includes(ring[1] ?? ring[2]), `${line} for ${JSON.stringify(bad)}`);
          }
        }
      }
    }
  }
  assert.ok(Object.values(kept).every((times) => times > 10), JSON.stringify(kept));
});

test('a library that keeps fewer steps costs a visitor no design, at this visit or a later one', () => {
  // The owner lowers `undoSteps` in library/rules.json between two visits. Section 8: "A
  // returning visitor lands in their design", wherever that stands in the history.
  const lower = { ...library, rules: { ...library.rules, store: { ...library.rules.store, undoSteps: 3 } } };
  for (let undone = 0; undone <= 6; undone += 1) {
    const storage = fakeStorage();
    const visit = (rules, use) => {
      const { persist, calls } = makePersist(storage, { library: rules });
      const loaded = persist.loadDesign();
      assert.notEqual(loaded.status, 'unread', `${undone} undone`);
      const store = createStore({ library: rules, saved: loaded.saved });
      const found = text(store.design());
      use(store);
      persist.saveDesign(store.state());
      persist.flush();
      assert.equal(calls.failure, 0);
      return found;
    };
    visit(library, (store) => {
      for (const w of [4.5, 5, 5.5, 6, 6.5, 7]) store.commit('setWidth', { width: w });
      for (let n = 0; n < undone; n += 1) store.undo();
    });
    const left = width(7 - undone / 2);
    const nothing = () => {};
    // Saved as it was opened; then after an undo and a redo; then after something new and an undo.
    assert.equal(visit(lower, nothing), left);
    assert.equal(visit(lower, (store) => { if (store.undo()) store.redo(); else if (store.redo()) store.undo(); }), left);
    assert.equal(visit(lower, (store) => { store.commit('setMetal', { metal: 'platinum-950' }); store.undo(); }), left);
    assert.equal(visit(lower, nothing), left);
    assert.equal(storage.map.has(UNREAD_KEY), false);
  }
});

test('whatever is committed, by itself or in a list, the history comes back whole after a reload', () => {
  const random = randomSource(3260);
  const draw = {
    startFrom: () => ({ design: random.pick(library.designs.designs).id }),
    setRingCount: () => ({ count: 1 + random.below(2) }),
    setProfile: () => ({ profile: random.pick(library.profiles).id }),
    tuneProfile: () => ({ edge: random.below(101) / 100 }),
    setWidth: () => ({ width: random.pick([2.5, 3, 4]) }),
    setThickness: () => ({ thickness: random.pick([1.5, 1.7, 2]) }),
    followThickness: () => ({}),
    setMetal: () => ({ metal: random.pick(library.metals).id }),
    setEdges: () => ({ edges: detail('edges') }),
    setSurface: () => ({ surface: detail('surface') }),
    setSize: () => ({ ring: random.below(2), diameter: random.pick([17.5, 18.14, 20]), method: 'known' }),
    setName: () => ({ ring: random.below(2), name: random.pick(['Sam', 'Robin', '']) }),
    overrideRing: () => { const property = random.pick(PLACES); return { ring: random.below(2), property, value: detail(property) }; },
    linkRing: () => ({ ring: random.below(2), property: random.pick([...PLACES, 'details', 'metal']) }),
  };
  const detail = (place) => standardDetail(library, place, random.pick(library.details[place]).id);
  const any = () => { const operation = random.pick(Object.keys(draw)); return { operation, args: draw[operation]() }; };
  let lists = 0;
  for (let round = 0; round < 60; round += 1) {
    const store = createStore({ library, saved: null });
    for (let turn = 0; turn < 40; turn += 1) {
      const list = Array.from({ length: 1 + random.below(3) }, any);
      const steps = store.state().steps.length;
      try {
        if (list.length > 1) store.commit(list); else store.commit(list[0].operation, list[0].args);
      } catch (error) {
        assert.match(error.message, /There is no ring 1/); // there is one ring now
      }
      if (list.length > 1 && store.state().steps.length > steps) lists += 1;
      if (random.chance(0.1)) store.undo();
    }
    const state = JSON.parse(JSON.stringify(store.state()));
    const loaded = makePersist(fakeStorage({ data: { [DESIGN_KEY]: JSON.stringify({ version: 1, ...state }) } })).persist.loadDesign();
    assert.deepEqual(loaded, { status: 'ok', saved: state, corrected: false });
    const later = createStore({ library, saved: loaded.saved });
    for (let walked = later.undo(); walked; walked = later.undo()) assert.match(undoLine(walked.change, walked.design, library, en), /^Undone: /);
    for (let walked = later.redo(); walked; walked = later.redo()) assert.match(redoLine(walked.change, walked.design, library, en), /^Redone: /);
  }
  assert.ok(lists > 500, `only ${lists} lists became a step`);
});

// ── A history of version 1 (section 32) ─────────────────────────────────────

// The Classic pair as version 1 wrote it (section 14), with another finish or an own one.
const old = (finish, own) => `{"schema":"ringcreator.design","version":1,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":true,"metal":"gold-yellow-14k","finish":"${finish}","details":[]},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"}${own ? `,"own":{"finish":"${own}"}` : ''}}]}`;
const MATTE = { type: 'matte', where: 'between' };
const matte = text(run(classic, 'setSurface', { surface: MATTE }));
const onlyB = text(run(classic, 'overrideRing', { ring: 1, property: 'surface', value: MATTE }));

test('a history of version 1 opens whole: its designs in version 2, and its steps about the finish as steps about the surface', () => {
  // "Without that, a saved history would be cut off at such a step" (section 32).
  const steps = [step('setFinish', { finish: 'matte' }), step('setFinish', { finish: 'polished' }), step('overrideRing', { ring: 1, property: 'finish', value: 'matte' }), step('linkRing', { ring: 0, property: 'finish' })];
  const loaded = load([old('polished'), old('matte'), old('polished'), old('polished', 'matte'), old('matte')], steps, 2);
  assert.equal(loaded.corrected, false, 'an upgrade is tidying, so nothing is said about it');
  assert.deepEqual(loaded.saved, {
    texts: [text(classic), matte, text(classic), onlyB, matte],
    steps: [step('setSurface', { surface: MATTE }), step('setSurface', { surface: { type: 'polished' } }), step('overrideRing', { ring: 1, property: 'surface', value: MATTE }), step('linkRing', { ring: 0, property: 'surface' })],
    at: 2,
  });
  // Each step in both directions. What version 1 called the finish is the surface in the lines of today.
  const store = createStore({ library, saved: loaded.saved });
  const back = () => { const { change, design } = store.undo(); return undoLine(change, design, library, en); };
  const forward = () => { const { change, design } = store.redo(); return redoLine(change, design, library, en); };
  assert.deepEqual([back(), back()], ['Undone: surface back to matte', 'Undone: surface back to polished']);
  assert.deepEqual([forward(), forward(), forward(), forward()], ['Redone: surface matte', 'Redone: surface polished', 'Redone: surface of ring B matte', 'Redone: surface of ring A matte']);
});

test('a history with old and new texts and steps side by side opens whole', () => {
  // Nothing writes one: every save writes all of it in the version of the app. But it costs nothing to read.
  const loaded = load([old('polished'), matte, old('polished')], [step('setSurface', { surface: MATTE }), step('setFinish', { finish: 'polished' })], 1);
  assert.deepEqual(loaded.saved.texts, [text(classic), matte, text(classic)]);
  assert.deepEqual(loaded.saved.steps.map(({ operation }) => operation), ['setSurface', 'setSurface']);
});

test('a step about the finish that cannot be walked cuts a history of version 1 off as any other step does', () => {
  const texts = [old('polished'), old('matte'), old('polished')];
  const good = step('setFinish', { finish: 'polished' });
  const kept = { texts: [matte, text(classic)], steps: [step('setSurface', { surface: { type: 'polished' } })], at: 1 };
  for (const bad of [
    step('overrideRing', null), step('linkRing', { ring: 7, property: 'finish' }), step('overrideRing', { ring: 1, property: 'finishes' }),
    // A name is always one ring's: "Undone: the name of ring B is as it was" cannot be said without it.
    step('setName', {}), step('setName', { ring: null, name: 'Sam' }), null, 'setFinish', [], { args: { finish: 'matte' } },
  ]) {
    assert.deepEqual(load(texts, [bad, good], 2).saved, kept, JSON.stringify(bad));
    // Without the step altogether, and with a text that cannot be read.
    assert.deepEqual(load(['junk', ...texts.slice(1)], [bad, good], 2).saved, kept);
  }
  // Version 1 could walk a step without its arguments, because the line comes from the designs. So can this one.
  const bare = load(texts, [step('setFinish', null), good], 2).saved;
  assert.deepEqual(bare.steps, [step('setSurface', null), kept.steps[0]]);
  assert.equal(bare.texts.length, 3);
});

test('random damage to a history of version 1 never breaks the reader, and whatever it keeps can be walked and saved again', () => {
  const random = randomSource(322);
  const names = ['setFinish', 'overrideRing', 'linkRing', 'setWidth', 'startFrom', 'setRingCount', 'setSize', 'setName', 'open', 'setSurface', 'nope', '__proto__'];
  const junk = [undefined, null, 0, 1, 2, -1, 'matte', 'polished', 'hammered', 'finish', 'surface', 'details', 'width', [], {}, ['finish'], { type: 'matte' }, { finish: 'matte' }];
  const anyStep = () => (random.chance(0.1) ? random.pick(junk) : { operation: random.pick(names), args: random.chance(0.1) ? random.pick(junk) : Object.fromEntries(['finish', 'ring', 'property', 'value', 'surface'].filter(() => random.chance(0.6)).map((key) => [key, random.pick(junk)])) });
  const single = JSON.stringify({ ...JSON.parse(old('matte')), rings: JSON.parse(old('matte')).rings.slice(0, 1) });
  const texts = [old('polished'), old('matte'), old('polished', 'matte'), old('matte', 'polished'), single, matte, 'junk', '{}', old('hammered'), old('polished', 'x')];
  let kept = 0;
  for (let round = 0; round < 1500; round += 1) {
    const length = 1 + random.below(6);
    const loaded = load(Array.from({ length }, () => random.pick(texts)), Array.from({ length: length - 1 }, anyStep), random.below(length));
    if (loaded.status === 'unread') continue;
    const { saved } = loaded;
    assert.equal(saved.texts.length, saved.steps.length + 1);
    for (const each of saved.texts) assert.deepEqual(readDesign(each, library).notes, []);
    // Nothing is left that names the finish of version 1.
    for (const { operation, args } of saved.steps) {
      assert.notEqual(operation, 'setFinish');
      if (operation === 'overrideRing' || operation === 'linkRing') assert.notEqual(args.property, 'finish');
    }
    const store = createStore({ library, saved });
    for (let walked = store.undo(); walked; walked = store.undo()) undoLine(walked.change, walked.design, library, en);
    for (let walked = store.redo(); walked; walked = store.redo()) { redoLine(walked.change, walked.design, library, en); kept += 1; }
    // Saved and read once more it is the same history.
    const plain = (value) => JSON.parse(JSON.stringify(value));
    assert.deepEqual(plain(load(saved.texts, saved.steps, saved.at).saved), plain(saved));
  }
  assert.ok(kept > 500, `only ${kept} steps were kept`);
});

// ── The interface state ─────────────────────────────────────────────────────

test('loadInterface: what is there, cleaned; anything unreadable gives the first one', () => {
  const ui = { step: 'metal', tags: ['classic'], system: 'uk', language: 'nl', karat: 18, ringB: null, screen: { pixelsPerMm: 6.2, device: '412x915 2.625 portrait' } };
  assert.deepEqual(makePersist(fakeStorage({ data: { [UI_KEY]: JSON.stringify(ui) } })).persist.loadInterface(), ui);
  assert.deepEqual(makePersist(fakeStorage({ data: { [UI_KEY]: JSON.stringify({ ...ui, step: 'nowhere', karat: 9 }) } })).persist.loadInterface(), { ...ui, step: 'start', karat: 14 });
  for (const raw of ['{{{', '5', 'null']) {
    assert.deepEqual(makePersist(fakeStorage({ data: { [UI_KEY]: raw } })).persist.loadInterface(), firstInterface());
  }
  assert.deepEqual(makePersist(fakeStorage()).persist.loadInterface(), firstInterface());
  assert.deepEqual(makePersist(null).persist.loadInterface(), firstInterface());
  assert.deepEqual(makePersist(fakeStorage({ throwOnGet: true })).persist.loadInterface(), firstInterface());
});

// ── Writing: the delay, one timer, the flush ────────────────────────────────

test('saves are written 300 ms after the LAST call, with one timer for both', () => {
  const storage = fakeStorage();
  const { persist, timers } = makePersist(storage);
  persist.saveDesign({ texts: [text(classic)], steps: [], at: 0 });
  persist.saveInterface(firstInterface());
  persist.saveDesign({ texts: [width(5)], steps: [], at: 0 });
  assert.equal(timers.pending.size, 1);
  assert.equal([...timers.pending.values()][0].ms, 300);
  assert.equal(storage.map.size, 0);
  timers.fire();
  assert.equal(JSON.parse(storage.map.get(DESIGN_KEY)).texts[0], width(5));
  assert.deepEqual(JSON.parse(storage.map.get(UI_KEY)), firstInterface());
  assert.equal(timers.pending.size, 0);
});

test('flush writes at once what is waiting, and the timer is cleared', () => {
  const storage = fakeStorage();
  const { persist, timers } = makePersist(storage);
  persist.saveDesign({ texts: [text(classic)], steps: [], at: 0 });
  persist.flush();
  assert.ok(storage.map.has(DESIGN_KEY));
  assert.equal(storage.map.has(UI_KEY), false);
  assert.equal(timers.pending.size, 0);
  persist.flush(); // nothing waiting: nothing happens
  assert.equal(storage.map.size, 1);
});

test('the timers default to the global ones, looked up at the time of use', () => {
  const storage = fakeStorage();
  const persist = createPersist({ library, openStorage: () => storage });
  const original = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
  const log = [];
  globalThis.setTimeout = (fn, ms) => { log.push(['set', ms]); return 7; };
  globalThis.clearTimeout = (id) => { log.push(['clear', id]); };
  try {
    persist.saveDesign({ texts: [text(classic)], steps: [], at: 0 });
    persist.saveInterface(firstInterface());
  } finally {
    Object.assign(globalThis, original);
  }
  assert.deepEqual(log, [['set', 300], ['clear', 7], ['set', 300]]);
});

// ── Pictures ────────────────────────────────────────────────────────────────

const WEBP = 'data:image/webp;base64,AAAA';
const PNG = 'data:image/png;base64,AAAA';

test('loadPictures: valid entries come back; bad ones are left out, and so are those of designs that left Start', () => {
  const stored = {
    still: { key: 'k1', data: WEBP, frame: [0.5, 1] },
    designs: {
      classic: { key: 'a', data: PNG },
      slim: { key: 'b', data: 'data:image/jpeg;base64,AAAA' },
      edge: { key: 5, data: PNG },
      soft: { key: 'c' },
      nosuch: { key: 'd', data: PNG },
      sparkle: { key: 'e', data: WEBP },
      // On Start until M2: their pictures are not asked for any more, and go with the next save.
      flat: { key: 'f', data: WEBP },
      bold: { key: 'g', data: WEBP },
      ridge: { key: 'h', data: WEBP },
    },
  };
  const { persist } = makePersist(fakeStorage({ data: { [PICTURES_KEY]: JSON.stringify(stored) } }));
  assert.deepEqual(persist.loadPictures(), {
    still: { key: 'k1', data: WEBP, frame: [0.5, 1] },
    designs: { classic: { key: 'a', data: PNG }, sparkle: { key: 'e', data: WEBP } },
  });
});

test('loadPictures: a still with a bad frame or data is left out', () => {
  for (const still of [
    { key: 'k', data: WEBP, frame: [0, 0.5] },
    { key: 'k', data: WEBP, frame: [0.5, 1.2] },
    { key: 'k', data: WEBP, frame: [0.5] },
    { key: 'k', data: WEBP, frame: ['a', 'b'] },
    { key: 'k', data: WEBP },
    { key: 'k', data: 'http://elsewhere/x.png', frame: [0.5, 0.5] },
    { data: WEBP, frame: [0.5, 0.5] },
    'still',
  ]) {
    const { persist } = makePersist(fakeStorage({ data: { [PICTURES_KEY]: JSON.stringify({ still, designs: {} }) } }));
    assert.deepEqual(persist.loadPictures(), { still: null, designs: {} }, JSON.stringify(still));
  }
});

test('loadPictures: nothing, junk, blocked', () => {
  const none = { still: null, designs: {} };
  assert.deepEqual(makePersist(fakeStorage()).persist.loadPictures(), none);
  assert.deepEqual(makePersist(fakeStorage({ data: { [PICTURES_KEY]: '{{{' } })).persist.loadPictures(), none);
  assert.deepEqual(makePersist(fakeStorage({ data: { [PICTURES_KEY]: '7' } })).persist.loadPictures(), none);
  assert.deepEqual(makePersist(null).persist.loadPictures(), none);
  assert.deepEqual(makePersist(fakeStorage({ throwOnGet: true })).persist.loadPictures(), none);
});

test('savePictures writes at once; a failure is silent and removes the pictures', () => {
  const pictures = { still: { key: 'k', data: WEBP, frame: [0.5, 0.5] }, designs: {} };
  const storage = fakeStorage();
  const { persist, calls } = makePersist(storage);
  persist.savePictures(pictures);
  assert.deepEqual(JSON.parse(storage.map.get(PICTURES_KEY)), pictures);
  assert.deepEqual(persist.loadPictures(), pictures);

  storage.map.set(PICTURES_KEY, 'old');
  const full = fakeStorage({ capacity: 10, data: { [PICTURES_KEY]: 'old' } });
  const second = makePersist(full);
  assert.doesNotThrow(() => second.persist.savePictures(pictures));
  assert.equal(full.map.has(PICTURES_KEY), false);
  assert.equal(second.calls.failure, 0);
  assert.doesNotThrow(() => makePersist(fakeStorage({ throwAlways: true })).persist.savePictures(pictures));
  assert.doesNotThrow(() => makePersist(null).persist.savePictures(pictures));
  assert.equal(calls.failure, 0);
});

// ── Storage full or blocked ─────────────────────────────────────────────────

const state = (w) => ({ texts: [width(w)], steps: [], at: 0 });
const sizeOf = (storageState) => JSON.stringify({ version: 1, ...storageState }).length + DESIGN_KEY.length;

test('storage full: the pictures are removed and the write tried once more', () => {
  const big = JSON.stringify({ still: { key: 'k', data: `${WEBP}${'A'.repeat(3000)}`, frame: [0.5, 0.5] }, designs: {} });
  const storage = fakeStorage({ capacity: sizeOf(state(5)) + 50, data: { [PICTURES_KEY]: big } });
  const { persist, timers, calls } = makePersist(storage);
  persist.saveDesign(state(5));
  timers.fire();
  assert.equal(storage.map.has(PICTURES_KEY), false);
  assert.equal(JSON.parse(storage.map.get(DESIGN_KEY)).texts[0], width(5));
  assert.equal(calls.failure, 0);
  assert.equal(calls.saved, 0);
});

test('storage still full: onFailure once per run of failures, onSaved at the first success, then armed again', () => {
  const storage = fakeStorage({ capacity: 5 });
  const { persist, timers, calls } = makePersist(storage);
  for (let i = 0; i < 3; i += 1) {
    persist.saveDesign(state(5));
    timers.fire();
  }
  assert.deepEqual(calls, { failure: 1, saved: 0 });
  persist.saveInterface(firstInterface());
  persist.flush();
  assert.deepEqual(calls, { failure: 1, saved: 0 });

});

test('storage full, then room: onSaved once, and a new run of failures calls onFailure again', () => {
  let capacity = 5;
  const inner = fakeStorage();
  const storage = {
    getItem: (key) => inner.getItem(key),
    removeItem: (key) => inner.removeItem(key),
    setItem(key, value) {
      if (key.length + value.length > capacity) throw new Error('QuotaExceededError');
      inner.setItem(key, value);
    },
  };
  const { persist, timers, calls } = makePersist(storage);
  persist.saveDesign(state(5));
  timers.fire();
  assert.deepEqual(calls, { failure: 1, saved: 0 });
  capacity = Infinity;
  persist.saveDesign(state(5.5));
  timers.fire();
  assert.deepEqual(calls, { failure: 1, saved: 1 });
  persist.saveDesign(state(6));
  timers.fire();
  assert.deepEqual(calls, { failure: 1, saved: 1 }); // a success is told only after a failure
  capacity = 5;
  persist.saveDesign(state(6.5));
  timers.fire();
  assert.deepEqual(calls, { failure: 2, saved: 1 });
});

test('storage blocked: nothing throws, onFailure is called once', () => {
  for (const storage of [fakeStorage({ throwAlways: true }), null, 'throws']) {
    const { persist, timers, calls } = makePersist(storage);
    assert.doesNotThrow(() => {
      persist.loadDesign();
      persist.loadInterface();
      persist.loadPictures();
      persist.saveDesign(state(5));
      persist.saveInterface(firstInterface());
      timers.fire();
      persist.saveDesign(state(6));
      persist.flush();
      persist.savePictures({ still: null, designs: {} });
    });
    assert.deepEqual(calls, { failure: 1, saved: 0 });
  }
});

test('a callback that throws does not reach the caller', () => {
  const { persist } = makePersist(fakeStorage({ throwAlways: true }), { onFailure: () => { throw new Error('boom'); } });
  persist.saveDesign(state(5));
  assert.doesNotThrow(() => persist.flush());
});
