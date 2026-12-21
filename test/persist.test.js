// What the browser keeps between visits (design document, sections 8 and 18): the design with
// its history, where the visitor was, the pictures; and every way that can go wrong. A fake
// storage and fake timers stand in for the browser.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { firstDesign, writeDesign } from '../core/design.js';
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
  'the present design is from a newer version': () => envelope([JSON.stringify({ ...JSON.parse(text(classic)), version: 2 })], [], 0),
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

test('loadPictures: valid entries come back, bad ones are left out', () => {
  const stored = {
    still: { key: 'k1', data: WEBP, frame: [0.5, 1] },
    designs: {
      classic: { key: 'a', data: PNG },
      slim: { key: 'b', data: 'data:image/jpeg;base64,AAAA' },
      flat: { key: 5, data: PNG },
      soft: { key: 'c' },
      nosuch: { key: 'd', data: PNG },
      bold: { key: 'e', data: WEBP },
    },
  };
  const { persist } = makePersist(fakeStorage({ data: { [PICTURES_KEY]: JSON.stringify(stored) } }));
  assert.deepEqual(persist.loadPictures(), {
    still: { key: 'k1', data: WEBP, frame: [0.5, 1] },
    designs: { classic: { key: 'a', data: PNG }, bold: { key: 'e', data: WEBP } },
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
