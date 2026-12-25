// What version 1 of the app made keeps opening, with the same rings (design document, section
// 14, and phases 1, 2a and 2b of docs/build-plan-m2.md). test/fixtures/v1/ holds designs, links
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
import { fileNames, fileRing } from '../core/files.js';
import { ringSizes, ringVolume } from '../core/measure.js';
import { applyOperation, startingDesignOf } from '../core/ops.js';
import { roundWeight, weightOf } from '../core/price.js';
import { ringStl } from '../core/stl.js';
import { readLink } from '../store/link.js';
import { DESIGN_KEY, UI_KEY, createPersist } from '../store/persist.js';
import { createStore } from '../store/store.js';

const library = loadLibrary();
const readJson = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const words = { en: readJson('../i18n/en.json'), nl: readJson('../i18n/nl.json') };

const NAMES = ['bold', 'every-value', 'fifty-steps', 'first-visit', 'history', 'matte', 'matte-ring-a', 'matte-ring-b', 'one-ring', 'opened-link', 'soft'];
const examples = NAMES.map((name) => ({ name, ...readJson(`./fixtures/v1/${name}.json`) }));

/** Section 32: "`finish` becomes `surface`, with `where` as `between` for matte". */
const SURFACE = { polished: '"surface":{"type":"polished"}', matte: '"surface":{"type":"matte","where":"between"}' };
/**
 * The text a document of version 1 has in the app of today, worked out from section 32 on the
 * text itself and not with the upgrade step that is being tested: the empty `details` go,
 * `edges` and `middle` become none, and an own `finish` becomes an own `surface`.
 */
const today = (text) => text.replace('"version":1,', '"version":2,')
  .replace(/"finish":"(polished|matte)","details":\[\]/, (_, finish) => `"edges":{"type":"none"},"middle":{"type":"none"},${SURFACE[finish]}`)
  .replace(/"finish":"(polished|matte)"/, (_, finish) => SURFACE[finish]);

/**
 * The one example whose rings are others today. The side of Bold was 0.23 mm, and since D112 every
 * shape keeps 0.25 (section 33). Its dome is then 2.3 − 0.25 mm and its R 0.02 + 0.6 × (0.45 × 0.25
 * − 0.02); the volumes are the document's, to 0.02 mm³, and yellow gold of 14 karat has 13.7 g/cm³.
 */
const { hashes } = readJson('./golden/stl-hashes.json');
const CHANGED = {
  bold: [[634.41, hashes['bold-a']], [716.11, hashes['bold-b']]].map(([volume, sha256]) => (
    { dome: 2.05, side: 0.25, rounding: 0.0755, volume, grams: volume * 0.0137, sha256, within: 0.02 })),
};

/**
 * The one word of the undo lines that is another today: since the row Details (section 26) the
 * finish is called the surface. Every other word, and every value, is the one version 1 gave.
 */
const lineToday = (line) => line.replace(/^(Undone|Redone): finish /, '$1: surface ')
  .replace(/^(Ongedaan gemaakt|Opnieuw gedaan): afwerking /, '$1: oppervlak ');

/** The card on Start that shows as chosen (sections 3.1 and 31): sizes and names are no part of a design, a metal or a surface of its own is. Every other example shows none. */
const CARD = { 'first-visit': 'classic', soft: 'soft' };

/** The file version 1 gave is the plain one of the three of today, and its name says so (section 30). */
const nameToday = (name) => name.replace(/\.stl$/, '-plain.stl');

/** Whether two sizes in millimetres, volumes or weights are the same: but for the last digits of a number, or `within` a figure. */
const near = (found, expected, what, within = 1e-9 * Math.max(1, Math.abs(expected))) => assert.ok(Math.abs(found - expected) <= within, `${what}: ${found} and not ${expected}`);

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

test('the text of today is the one section 32 gives for the Classic pair, and says nothing of a finish', () => {
  // The first visit is the Classic pair as it opens.
  const { document } = examples[NAMES.indexOf('first-visit')];
  assert.equal(today(document), '{"schema":"ringcreator.design","version":2,"base":{"profile":{"type":"court","dome":0.36,"inside":0.22,"edge":0.6},"width":4,"thickness":1.7,"thicknessFollows":true,"metal":"gold-yellow-14k","edges":{"type":"none"},"middle":{"type":"none"},"surface":{"type":"polished"}},"rings":[{"size":{"diameter":17.5,"method":"average"}},{"size":{"diameter":20,"method":"average"}}]}');
  for (const example of examples) {
    for (const text of [example.document, ...envelope(example).texts]) assert.doesNotMatch(today(text), /finish|details/, example.name);
  }
});

test('every saved step about the finish is a step about the surface now, and still does what it did', () => {
  const seen = { setSurface: 0, overrideRing: 0, linkRing: 0 };
  for (const example of examples) {
    const kept = envelope(example);
    const { saved } = visitLater(example).loaded;
    kept.steps.forEach(({ operation, args }, index) => {
      const step = saved.steps[index];
      if (operation !== 'setFinish' && args.property !== 'finish') {
        assert.deepEqual(step, kept.steps[index], `${example.name}, step ${index}`);
        return;
      }
      seen[step.operation] += 1;
      assert.doesNotMatch(JSON.stringify(step), /finish/i);
      // Applied to the design before it, it gives the design after it. The following of the
      // thickness may have been switched since, which writes no step (section 15).
      const [before, after] = [index, index + 1].map((at) => readDesign(saved.texts[at], library).design);
      const { design: made, notes } = applyOperation(before, step.operation, step.args, library);
      const bare = (shown) => writeDesign({ ...shown, base: { ...shown.base, thicknessFollows: false } });
      assert.equal(bare(made), bare(after), `${example.name}, step ${index}`);
      assert.deepEqual(notes, []);
    });
  }
  // The examples hold each of the three, or this proves nothing.
  for (const [operation, count] of Object.entries(seen)) assert.ok(count > 0, `no ${operation} in the examples`);
});

for (const example of examples) {
  const { name } = example;

  test(`${name}: the document opens without a correction`, () => {
    const result = readDesign(example.document, library);
    assert.equal(result.status, 'ok');
    assert.equal(isCorrected(result), false, JSON.stringify(result.notes));
    assert.equal(writeDesign(result.design), today(example.document));
    assert.equal(startingDesignOf(result.design, library), CARD[name] ?? null, 'the card on Start');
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
    assert.deepEqual(said(store.undo, undoLine), example.undo.back.map(lineToday));
    assert.equal(writeDesign(store.design()), today(kept.texts[0]));
    assert.deepEqual(said(store.redo, redoLine), example.undo.forward.map(lineToday));
    assert.equal(writeDesign(store.design()), today(kept.texts.at(-1)));
  });

  test(`${name}: ${CHANGED[name] ? 'the rings are those of today' : 'the rings are the same rings'}, to the last byte of their files`, () => {
    const opened = design(example);
    const names = fileNames(opened, 'plain');
    assert.equal(opened.rings.length, example.rings.length);
    example.rings.forEach((made, index) => {
      const { sha256 = made.file.sha256, within, ...changed } = CHANGED[name]?.[index] ?? {};
      const expected = { ...made, ...changed, file: { ...made.file, name: nameToday(made.file.name), sha256 } };
      const ring = fileRing(opened, index, 'plain', library);
      const which = `ring ${'AB'[index]}`;
      assert.equal(ring.diameter, expected.diameter, which);
      const sizes = ringSizes(ring, library);
      for (const part of ['width', 'thickness', 'dome', 'side', 'inside', 'rounding']) near(sizes[part], expected[part], `${which}, ${part}`);
      const volume = ringVolume(ring, library);
      near(volume, expected.volume, `${which}, volume`, within);
      const { metal } = { ...opened.base, ...opened.rings[index].own };
      const grams = weightOf(volume, metal, library);
      near(grams, expected.grams, `${which}, weight`, within && within * 0.0137);
      assert.equal(roundWeight(grams, library), expected.weight, which);
      const bytes = ringStl(ring, library);
      assert.deepEqual({ name: names[index], bytes: bytes.byteLength, sha256: createHash('sha256').update(new Uint8Array(bytes)).digest('hex') }, expected.file, which);
    });
  });
}
