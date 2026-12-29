// Flat, Bold and Ridge left Start in M2, not Shape (design document, section 31). A design that somebody
// began with one of them still opens and looks the same, from the browser and from a link, and then no card
// is chosen. test/fixtures/left-start.json holds three of version 2, made by pressing the buttons of the app that
// still had those cards; test/fixtures/v1/ has some of version 1, and test/v1.test.js opens those.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { STARTING_M1 } from './helpers/designs.js';
import { loadLibrary } from './helpers/library.js';
import { redoLine, undoLine } from '../core/describe.js';
import { isCorrected, readDesign, writeDesign } from '../core/design.js';
import { fileKinds, fileNames, fileRing } from '../core/files.js';
import { ringVolume } from '../core/measure.js';
import { startingDesignOf } from '../core/ops.js';
import { ringOf } from '../core/profile.js';
import { ringStl } from '../core/stl.js';
import { readLink } from '../store/link.js';
import { DESIGN_KEY, UI_KEY, createPersist } from '../store/persist.js';
import { createStore } from '../store/store.js';

const library = loadLibrary();
const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const words = { en: readJson('../i18n/en.json'), nl: readJson('../i18n/nl.json') };
const { examples } = readJson('./fixtures/left-start.json');

/** The text such a document or undo step has today: none of the three has a step or a groove, so but for the number of the version only a bevel is another (section 32). */
const today = (text) => text.replace('"version":2,', '"version":4,').replaceAll(/"type":"bevel","width":[\d.]+/g, '$&,"depth":0.6');

/** The browser of an example, a visit later. */
const visit = ({ storage }) => createPersist({ library, openStorage: () => ({ getItem: (key) => storage[key] ?? null, setItem() {}, removeItem() {} }) });

test('the examples hold a step to each of the three, and one that was undone', () => {
  const steps = Object.values(examples).flatMap(({ storage }) => {
    const { steps: all, at } = JSON.parse(storage[DESIGN_KEY]);
    return all.map(({ args }, index) => [args.design, index < at]);
  });
  for (const id of ['flat', 'bold', 'ridge']) assert.ok(steps.some(([design, done]) => design === id && done), id);
  assert.ok(steps.some(([, done]) => !done));
  // Ridge is on show as its card gave it.
  assert.equal(today(examples.ridge.document), writeDesign(STARTING_M1.ridge));
});

for (const [name, example] of Object.entries(examples)) {
  test(`${name}: the design and the link open as they were, and no card on Start is chosen`, async () => {
    const opened = readDesign(example.document, library);
    assert.equal(opened.status, 'ok');
    assert.equal(isCorrected(opened), false);
    const link = await readLink(example.link, library);
    assert.deepEqual([link.status, link.corrected], ['ok', false]);
    for (const { design } of [opened, link]) {
      assert.equal(writeDesign(design), today(example.document));
      assert.equal(startingDesignOf(design, library), null);
    }
  });

  test(`${name}: the browser opens it with its whole history, and every line of Undo and Redo is the one it was`, () => {
    const kept = JSON.parse(example.storage[DESIGN_KEY]);
    const persist = visit(example);
    const loaded = persist.loadDesign();
    assert.deepEqual([loaded.status, loaded.corrected], ['ok', false]);
    assert.deepEqual(loaded.saved, { texts: kept.texts.map(today), steps: JSON.parse(today(JSON.stringify(kept.steps))), at: kept.at });
    const { language } = persist.loadInterface();
    assert.equal(language, JSON.parse(example.storage[UI_KEY]).language);

    const store = createStore({ library, saved: loaded.saved });
    assert.equal(writeDesign(store.design()), today(example.document));
    const said = (walk, line) => {
      const lines = [];
      for (let step = walk(); step; step = walk()) lines.push(line(step.change, step.design, library, words[language]));
      return lines;
    };
    assert.deepEqual(said(store.undo, undoLine), example.undo.back);
    assert.deepEqual(said(store.redo, redoLine), example.undo.forward);
  });

  test(`${name}: the same rings, to the last byte of every file`, () => {
    const { design } = readDesign(example.document, library);
    assert.equal(design.rings.length, example.rings.length);
    example.rings.forEach(({ volume, files }, index) => {
      assert.ok(Math.abs(ringVolume(ringOf(design, index), library) - volume) < 1e-9);
      const found = fileKinds(design, library).map((kind) => [fileNames(design, kind)[index], createHash('sha256').update(ringStl(fileRing(design, index, kind, library), library)).digest('hex')]);
      assert.deepEqual(Object.fromEntries(found), files);
    });
  });
}
