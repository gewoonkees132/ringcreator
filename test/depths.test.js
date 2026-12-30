// A bevel, a step and a groove from before they had a depth of their own (design document, section 32, "Version 4"):
// what a visitor of version 3 has in the browser and in a link opens as the very same rings, without a message, and Undo
// and Redo still walk all of it. test/fixtures/depths.json was made with the app of version 3, and says how.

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
const { examples } = readJson('./fixtures/depths.json');
const each = (name, run) => { for (const [id, example] of Object.entries(examples)) test(`${id}: ${name}`, () => run(example, JSON.parse(example.storage[DESIGN_KEY]))); };

/** What section 32 makes of a text or a step of version 3, worked out on the text itself and not with the upgrade step that is on trial. */
const today = (text) => text.replace('"version":3,', '"version":4,').replaceAll(/"type":"bevel","width":[\d.]+/g, '$&,"depth":0.6')
  .replaceAll(/"type":"step","level":"\w+","width":[\d.]+/g, '$&,"depth":0.35').replaceAll(/"type":"grooves?","width":[\d.]+/g, '$&,"depth":0.5');
const countOf = (text) => (text.match(/"type":"(bevel|step|grooves?)"/g) ?? []).length;
const depthsIn = (text) => (text.match(/"depth":/g) ?? []).length;

/** A browser that holds what version 3 left there. */
function visit(example, storage = new Map(Object.entries(example.storage))) {
  const persist = createPersist({
    library, setTimer: () => 1, clearTimer: () => {},
    openStorage: () => ({ getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => { storage.set(key, value); }, removeItem: (key) => { storage.delete(key); } }),
  });
  return { storage, persist, loaded: persist.loadDesign() };
}

test('between them the examples have every choice that has a depth today, on either ring, and undo steps that set each', () => {
  const seen = new Set();
  const steps = new Set();
  for (const example of Object.values(examples)) {
    const { version, base, rings } = JSON.parse(example.document);
    assert.equal(version, 3);
    for (const value of [base.edges, base.middle, rings[1].own.edges, rings[1].own.middle]) seen.add([value.type, value.level].filter(Boolean).join(' '));
    for (const text of [example.document, ...Object.values(example.storage)]) assert.doesNotMatch(text, /depth/);
    const kept = JSON.parse(example.storage[DESIGN_KEY]);
    kept.steps.forEach(({ operation, args }, index) => {
      const value = args.edges ?? args.middle ?? args.value;
      if (countOf(JSON.stringify(args))) steps.add(`${operation} ${value.type}`);
      if (index >= kept.at) steps.add('undone');
    });
  }
  assert.deepEqual([...seen].sort(), ['bevel', 'groove', 'grooves', 'step lowered', 'step raised']);
  assert.deepEqual([...steps].sort(), ['overrideRing bevel', 'overrideRing groove', 'overrideRing grooves', 'overrideRing step', 'setEdges bevel', 'setEdges step', 'setMiddle groove', 'setMiddle grooves', 'undone']);
});

for (const [id, example] of Object.entries(examples)) {
  test(`${id}: the document and the link open as they were, and nothing is said`, async () => {
    const opened = readDesign(example.document, library);
    assert.deepEqual([opened.status, isCorrected(opened)], ['ok', false]);
    const link = await readLink(example.link, library);
    assert.deepEqual([link.status, link.corrected], ['ok', false]);
    for (const { design } of [opened, link]) assert.equal(writeDesign(design), today(example.document));
    assert.equal(depthsIn(today(example.document)), 4);
    // Shared again it is a link of today, with the same rings.
    const again = await readLink(await writeLink(link.design), library);
    assert.deepEqual([again.status, again.corrected, writeDesign(again.design)], ['ok', false, today(example.document)]);
  });
}

each('the same rings, to the last byte of every file', (example) => {
  const { design } = readDesign(example.document, library);
  assert.equal(design.rings.length, example.rings.length);
  example.rings.forEach(({ volume, files }, index) => {
    assert.ok(Math.abs(ringVolume(ringOf(design, index), library) - volume) < 1e-9);
    const found = fileKinds(design, library).map((kind) => [fileNames(design, kind)[index], createHash('sha256').update(ringStl(fileRing(design, index, kind, library), library)).digest('hex')]);
    assert.equal(found.length, 3);
    assert.deepEqual(Object.fromEntries(found), files);
  });
});

each('the browser opens it with its whole history, and Undo and Redo walk through the designs they walked through', (example, kept) => {
  const { loaded, storage } = visit(example);
  assert.deepEqual([loaded.status, loaded.corrected, storage.has(UNREAD_KEY)], ['ok', false, false]);
  assert.deepEqual(loaded.saved, { texts: kept.texts.map(today), steps: JSON.parse(today(JSON.stringify(kept.steps))), at: kept.at });
  // Each of them has a depth, in every text and in every undo step.
  for (const text of [loaded.saved.texts.join(), JSON.stringify(loaded.saved.steps)]) assert.ok(countOf(text) > 5 && depthsIn(text) === countOf(text), `${depthsIn(text)} of ${countOf(text)}`);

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

each('every undo step still does what it did: on the design before it, it gives the design after it', (example) => {
  const { loaded: { saved } } = visit(example);
  let seen = 0;
  saved.steps.forEach(({ operation, args }, index) => {
    if (countOf(JSON.stringify(args)) === 0) return;
    const [before, after] = [index, index + 1].map((at) => readDesign(saved.texts[at], library).design);
    const { design, notes } = applyOperation(before, operation, args, library);
    assert.deepEqual(notes, []);
    // "Make it … thick" is two operations in one step, and the history names the last.
    if (before.base.thickness !== after.base.thickness) assert.deepEqual(ringDesign(design, 0).edges, ringDesign(after, 0).edges);
    else assert.equal(writeDesign(design), saved.texts[index + 1], `step ${index}`);
    seen += 1;
  });
  assert.ok(seen >= 7, String(seen));
});

each('the next save writes all of it as version 4, and the visit after that opens it as it is', (example) => {
  const { loaded, persist, storage } = visit(example);
  const store = createStore({ library, saved: loaded.saved });
  store.undo();
  persist.saveDesign(store.state());
  persist.flush();
  const written = storage.get(DESIGN_KEY);
  assert.doesNotMatch(written, /version\\":3/);
  assert.equal(depthsIn(written.replaceAll('\\"', '"')), countOf(written.replaceAll('\\"', '"')));
  const next = visit(example, storage).loaded;
  assert.deepEqual([next.status, next.corrected], ['ok', false]);
  assert.deepEqual(next.saved, store.state());
  // Another depth is a choice of its own there, and Undo goes back to the one there was.
  const later = createStore({ library, saved: next.saved });
  const before = writeDesign(later.design());
  later.commit('setMiddle', { middle: { ...later.design().base.middle, depth: 0.4 } });
  assert.equal(later.design().base.middle.depth, 0.4);
  assert.equal(later.undo().change.property, 'middle');
  assert.equal(writeDesign(later.design()), before);
  assert.equal(later.redo().design.base.middle.depth, 0.4);
});
