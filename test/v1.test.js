// What version 1 of the app made keeps opening, with the same rings (design document, section
// 14, and phases 1 and 2a of docs/build-plan-m2.md). test/fixtures/v1/ holds designs, links
// and undo histories made by pressing the buttons of the live app when version 1 was all
// there was, and what version 1 made of each ring. Its README says what is in a file.
//
// The examples are never changed. Where the app of today is meant to give something else,
// that is written here, by hand.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { isCorrected, readDesign, writeDesign } from '../core/design.js';
import { redoLine, undoLine } from '../core/describe.js';
import { ringSizes, ringVolume } from '../core/measure.js';
import { roundWeight, weightOf } from '../core/price.js';
import { ringOf } from '../core/profile.js';
import { fileNames } from '../core/sheet.js';
import { ringStl } from '../core/stl.js';
import { readLink } from '../store/link.js';
import { DESIGN_KEY, UI_KEY, createPersist } from '../store/persist.js';
import { createStore } from '../store/store.js';

const library = loadLibrary();
const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const words = { en: readJson('../i18n/en.json'), nl: readJson('../i18n/nl.json') };

const NAMES = ['bold', 'every-value', 'fifty-steps', 'first-visit', 'history', 'matte', 'matte-ring-a', 'matte-ring-b', 'one-ring', 'opened-link', 'soft'];
const examples = NAMES.map((name) => ({ name, ...readJson(`./fixtures/v1/${name}.json`) }));

/**
 * The text a document of version 1 has in the app of today. Version 1 is the app's version, so
 * that is the text itself. From the first upgrade step on it is what that step is designed to
 * give: work it out here from the design document, not with the step that is being tested.
 */
const today = (text) => text;

/** Whether two sizes in millimetres, volumes or weights are the same but for the last digits of a number. */
const near = (found, expected, what) => assert.ok(Math.abs(found - expected) <= 1e-9 * Math.max(1, Math.abs(expected)), `${what}: ${found} and not ${expected}`);

const design = ({ document }) => readDesign(document, library).design;
const envelope = ({ storage }) => JSON.parse(storage[DESIGN_KEY]);

/** The browser of an example, a visit later. */
function visitLater({ storage }) {
  const persist = createPersist({ library, openStorage: () => ({ getItem: (key) => storage[key] ?? null, setItem() {}, removeItem() {} }) });
  return { loaded: persist.loadDesign(), ui: persist.loadInterface() };
}

test('the examples are all there, and between them they hold everything a design of version 1 could have', () => {
  assert.deepEqual(readdirSync(new URL('./fixtures/v1/', import.meta.url)).sort(), [...NAMES.map((name) => `${name}.json`), 'README.md'].sort());
  const documents = examples.map(({ document }) => JSON.parse(document));
  const values = (key) => new Set(documents.flatMap(({ base, rings }) => [base[key], ...rings.map(({ own }) => own?.[key])]).filter((value) => value !== undefined));
  for (const document of documents) assert.equal(document.version, 1);
  assert.deepEqual([...values('profile')].map(({ type }) => type).filter((type, n, all) => all.indexOf(type) === n).sort(), ['court', 'd-shape', 'flat', 'flat-court', 'half-round', 'knife-edge']);
  assert.deepEqual([...values('metal')].sort(), ['gold-rose-14k', 'gold-rose-18k', 'gold-white-14k', 'gold-white-18k', 'gold-yellow-14k', 'gold-yellow-18k', 'platinum-950', 'silver-925']);
  assert.deepEqual([...values('finish')].sort(), ['matte', 'polished']);
  assert.deepEqual([...new Set(documents.flatMap(({ rings }) => rings.map(({ size }) => size.method)))].sort(), ['average', 'known', 'print', 'ruler', 'screen']);
  // Every operation of version 1 stands in a saved history.
  assert.deepEqual([...new Set(examples.flatMap((example) => envelope(example).steps.map(({ operation }) => operation)))].sort(), [
    'followThickness', 'linkRing', 'open', 'overrideRing', 'resetProfile', 'setFinish', 'setMetal', 'setName', 'setProfile',
    'setRingCount', 'setSize', 'setThickness', 'setWidth', 'startFrom', 'tuneProfile',
  ]);
  // The three pairs the plan asks for: both matte, only ring B matte, and every value of ring B its own.
  const [matte, onlyB, every] = ['matte', 'matte-ring-b', 'every-value'].map((name) => documents[NAMES.indexOf(name)]);
  assert.deepEqual([matte.base.finish, matte.rings[1].own], ['matte', undefined]);
  assert.deepEqual([onlyB.base.finish, onlyB.rings[1].own], ['polished', { finish: 'matte' }]);
  assert.deepEqual(Object.keys(every.rings[1].own).sort(), ['finish', 'metal', 'profile', 'thickness', 'width']);
  for (const key of ['size', 'name']) assert.notDeepEqual(every.rings[0][key], every.rings[1][key]);
  assert.notEqual(every.rings[0].size.method, every.rings[1].size.method);
});

for (const example of examples) {
  const { name } = example;

  test(`${name}: the document opens without a correction`, () => {
    const result = readDesign(example.document, library);
    assert.equal(result.status, 'ok');
    assert.equal(isCorrected(result), false, JSON.stringify(result.notes));
    assert.equal(writeDesign(result.design), today(example.document));
  });

  test(`${name}: the link opens the same design`, async () => {
    const result = await readLink(example.link, library);
    assert.equal(result.status, 'ok');
    assert.equal(result.corrected, false);
    assert.equal(writeDesign(result.design), today(example.document));
  });

  test(`${name}: the browser opens it a visit later, with the whole history and every line of it`, () => {
    const kept = envelope(example);
    const { loaded, ui } = visitLater(example);
    assert.equal(loaded.status, 'ok');
    assert.equal(loaded.corrected, false);
    assert.equal(loaded.saved.at, kept.at);
    assert.deepEqual(loaded.saved.texts, kept.texts.map(today));
    assert.equal(loaded.saved.steps.length, kept.steps.length);
    // Where the visitor was comes back as well: the step, the language and the size of the screen.
    const place = JSON.parse(example.storage[UI_KEY]);
    assert.deepEqual([ui.step, ui.language, ui.screen], [place.step, place.language, place.screen]);

    const store = createStore({ library, saved: loaded.saved });
    assert.equal(writeDesign(store.design()), today(example.document));
    const said = (walk, line) => {
      const lines = [];
      for (let step = walk(); step; step = walk()) lines.push(line(step.change, step.design, library, words[ui.language]));
      return lines;
    };
    assert.deepEqual(said(store.undo, undoLine), example.undo.back);
    assert.equal(writeDesign(store.design()), today(kept.texts[0]));
    assert.deepEqual(said(store.redo, redoLine), example.undo.forward);
    assert.equal(writeDesign(store.design()), today(kept.texts.at(-1)));
  });

  test(`${name}: the rings are the same rings, to the last byte of their files`, () => {
    const opened = design(example);
    const names = fileNames(opened);
    assert.equal(opened.rings.length, example.rings.length);
    example.rings.forEach((expected, index) => {
      const ring = ringOf(opened, index);
      const which = `ring ${'AB'[index]}`;
      assert.equal(ring.diameter, expected.diameter, which);
      const sizes = ringSizes(ring, library);
      for (const part of ['width', 'thickness', 'dome', 'side', 'inside', 'rounding']) near(sizes[part], expected[part], `${which}, ${part}`);
      const volume = ringVolume(ring, library);
      near(volume, expected.volume, `${which}, volume`);
      const { metal } = { ...opened.base, ...opened.rings[index].own };
      const grams = weightOf(volume, metal, library);
      near(grams, expected.grams, `${which}, weight`);
      assert.equal(roundWeight(grams, library), expected.weight, which);
      const bytes = ringStl(ring, library);
      assert.deepEqual({ name: names[index], bytes: bytes.byteLength, sha256: createHash('sha256').update(new Uint8Array(bytes)).digest('hex') }, expected.file, which);
    });
  });
}
