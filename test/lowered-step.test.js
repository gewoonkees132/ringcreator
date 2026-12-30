// A lowered edge from before a step had a level (design document, section 32, "Version 3"): what a visitor of
// version 2 has in the browser and in a link opens as the very same rings, without a message, and Undo and Redo
// still walk all of it. test/fixtures/lowered-step.json was made with the app of version 2, and says how.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { redoLine, undoLine } from '../core/describe.js';
import { isCorrected, readDesign, ringDesign, writeDesign } from '../core/design.js';
import { fileKinds, fileNames, fileRing } from '../core/files.js';
import { ringVolume } from '../core/measure.js';
import { applyOperation } from '../core/ops.js';
import { ringOf } from '../core/profile.js';
import { ringStl } from '../core/stl.js';
import { readLink, writeLink } from '../store/link.js';
import { DESIGN_KEY, UNREAD_KEY, createPersist } from '../store/persist.js';
import { createStore } from '../store/store.js';

const library = loadLibrary();
const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const words = { en: readJson('../i18n/en.json'), nl: readJson('../i18n/nl.json') };
const example = readJson('./fixtures/lowered-step.json');
const kept = JSON.parse(example.storage[DESIGN_KEY]);

/** What section 32 makes of a text or a step of version 2, worked out on the text itself and not with the upgrade step that is on trial. */
const today = (text) => text.replace('"version":2,', '"version":4,').replaceAll(/"type":"step",("width":[\d.]+)/g, '"type":"step","level":"lowered",$1,"depth":0.35')
  .replaceAll(/("type":"grooves?","width":[\d.]+)/g, '$1,"depth":0.5').replaceAll(/("type":"bevel","width":[\d.]+)/g, '$1,"depth":0.6');
const LOWERED = /"type":"step","level":"lowered","width":[\d.]+,"depth":0.35/g;
const stepsIn = (text) => (text.match(/"type":"step"/g) ?? []).length;

/** A browser that holds what version 2 left there. */
function visit(storage = new Map(Object.entries(example.storage))) {
  const persist = createPersist({
    library, setTimer: () => 1, clearTimer: () => {},
    openStorage: () => ({ getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => { storage.set(key, value); }, removeItem: (key) => { storage.delete(key); } }),
  });
  return { storage, persist, loaded: persist.loadDesign() };
}

test('the example has a step in the base and another as ring B\'s own, and both kinds of undo step that set one', () => {
  const { version, base, rings } = JSON.parse(example.document);
  assert.deepEqual([version, base.edges, rings[1].own.edges], [2, { type: 'step', width: 0.5 }, { type: 'step', width: 1.05 }]);
  for (const text of [example.document, ...Object.values(example.storage)]) assert.doesNotMatch(text, /level|lowered|raised/);
  // Done and undone, for both rings and for either of them.
  const about = kept.steps.map(({ operation, args }, index) => [operation, args.ring, (args.edges ?? args.value)?.type, index < kept.at]);
  for (const wanted of [['setEdges', undefined, 'step', true], ['setEdges', undefined, 'step', false], ['overrideRing', 0, 'step', true], ['overrideRing', 1, 'step', true], ['overrideRing', 1, 'step', false]]) {
    assert.ok(about.some((one) => JSON.stringify(one) === JSON.stringify(wanted)), JSON.stringify(wanted));
  }
});

test('the document and the link open as they were, and nothing is said', async () => {
  const opened = readDesign(example.document, library);
  assert.deepEqual([opened.status, isCorrected(opened)], ['ok', false]);
  const link = await readLink(example.link, library);
  assert.deepEqual([link.status, link.corrected], ['ok', false]);
  for (const { design } of [opened, link]) {
    assert.equal(writeDesign(design), today(example.document));
    assert.deepEqual([0, 1].map((index) => ringDesign(design, index).edges), [{ type: 'step', level: 'lowered', width: 0.5, depth: 0.35 }, { type: 'step', level: 'lowered', width: 1.05, depth: 0.35 }]);
  }
  // Shared again it is a link of today, with the same rings.
  const again = await readLink(await writeLink(link.design), library);
  assert.deepEqual([again.status, again.corrected, writeDesign(again.design)], ['ok', false, today(example.document)]);
});

test('the same rings, to the last byte of every file', () => {
  const { design } = readDesign(example.document, library);
  assert.equal(design.rings.length, example.rings.length);
  example.rings.forEach(({ volume, files }, index) => {
    assert.ok(Math.abs(ringVolume(ringOf(design, index), library) - volume) < 1e-9);
    const found = fileKinds(design, library).map((kind) => [fileNames(design, kind)[index], createHash('sha256').update(ringStl(fileRing(design, index, kind, library), library)).digest('hex')]);
    assert.equal(found.length, 3);
    assert.deepEqual(Object.fromEntries(found), files);
  });
});

test('the browser opens it with its whole history, and Undo and Redo walk through the designs they walked through', () => {
  const { loaded, storage } = visit();
  assert.deepEqual([loaded.status, loaded.corrected, storage.has(UNREAD_KEY)], ['ok', false, false]);
  assert.deepEqual(loaded.saved, { texts: kept.texts.map(today), steps: JSON.parse(today(JSON.stringify(kept.steps))), at: kept.at });
  // A step along the edges is a lowered one in every text and in every undo step.
  const [texts, steps] = [loaded.saved.texts.join(), JSON.stringify(loaded.saved.steps)];
  for (const text of [texts, steps]) assert.equal(text.match(LOWERED).length, stepsIn(text));
  assert.ok(stepsIn(texts) > 10 && stepsIn(steps) === 6, `${stepsIn(texts)} and ${stepsIn(steps)}`);

  const store = createStore({ library, saved: loaded.saved });
  assert.equal(writeDesign(store.design()), today(example.document));
  const walked = (walk) => {
    const all = [];
    for (let step = walk(); step; step = walk()) all.push({ ...step.change, document: writeDesign(step.design) });
    return all;
  };
  const expected = (list) => list.map((one) => ({ ...one, document: today(one.document) }));
  assert.deepEqual(walked(store.undo), expected(example.undo.back));
  assert.deepEqual(walked(store.redo), expected(example.undo.forward));
  // Each of them has a line in both languages.
  for (const language of ['en', 'nl']) {
    for (const [walk, line] of [[store.undo, undoLine], [store.redo, redoLine]]) {
      for (let step = walk(); step; step = walk()) assert.match(line(step.change, step.design, library, words[language]), /\S/);
    }
  }
});

test('every undo step still does what it did: on the design before it, it gives the design after it', () => {
  const { loaded: { saved } } = visit();
  const seen = { setEdges: 0, overrideRing: 0 };
  saved.steps.forEach(({ operation, args }, index) => {
    if (stepsIn(JSON.stringify(args)) === 0) return;
    const [before, after] = [index, index + 1].map((at) => readDesign(saved.texts[at], library).design);
    const { design, notes } = applyOperation(before, operation, args, library);
    assert.deepEqual(notes, []);
    // "Make it … wide" is two operations in one step, and the history names the last.
    if (ringDesign(before, 1).width !== ringDesign(after, 1).width) assert.deepEqual(ringDesign(design, 1).edges, ringDesign(after, 1).edges);
    else assert.equal(writeDesign(design), saved.texts[index + 1], `step ${index}`);
    seen[operation] += 1;
  });
  assert.deepEqual(seen, { setEdges: 2, overrideRing: 4 });
});

test('the next save writes all of it as the version of today, and the visit after that opens it as it is', () => {
  const { loaded, persist, storage } = visit();
  const store = createStore({ library, saved: loaded.saved });
  store.undo();
  persist.saveDesign(store.state());
  persist.flush();
  const written = storage.get(DESIGN_KEY);
  assert.doesNotMatch(written, /version\\":2|"type\\":\\"step\\",\\"width/);
  const next = visit(storage).loaded;
  assert.deepEqual([next.status, next.corrected], ['ok', false]);
  assert.deepEqual(next.saved, store.state());
  // The raised edge is a choice of its own there, and Undo goes back to the lowered one.
  const later = createStore({ library, saved: next.saved });
  const before = writeDesign(later.design());
  later.commit('setEdges', { edges: { ...later.design().base.edges, level: 'raised' } });
  assert.deepEqual(later.design().base.edges, { type: 'step', level: 'raised', width: 0.5, depth: 0.35 });
  assert.equal(later.undo().change.property, 'edges');
  assert.equal(writeDesign(later.design()), before);
  assert.equal(later.redo().design.base.edges.level, 'raised');
});
