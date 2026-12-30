// What the sheet for the jeweller says (design document, sections 3.6, 13 and 30): the
// scales, the title, the rows of the table and the notes. Every expected sentence
// is copied from section 13; every other value is worked out beside it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { firstDesign } from '../core/design.js';
import { standardProfile } from '../core/library.js';
import { applyOperation } from '../core/ops.js';
import { scaleText, sheetNotes, sheetRows, sheetScales, sheetTitle } from '../core/sheet.js';
import { keepReady } from '../ui/sheet.js';

const words = (language) => JSON.parse(readFileSync(new URL(`../i18n/${language}.json`, import.meta.url), 'utf8'));
const en = words('en');
const nl = words('nl');
const library = loadLibrary();

const apply = (design, ...steps) => steps.reduce((now, [name, args]) => applyOperation(now, name, args, library).design, design);
const name = (ring, text) => ['setName', { ring, name: text }];
const size = (ring, diameter, method = 'known') => ['setSize', { ring, diameter, method }];
const own = (property, value, ring = 1) => ['overrideRing', { ring, property, value }];

const classic = firstDesign(library);
const single = firstDesign(library, 1);
const pair = apply(classic, own('width', 5));

// The example prices of section 19, and the figures of section 3.6: ≈ €350 and ≈ €490, together ≈ €840.
const prices = { date: '2026-12-21T06:10:00Z', perGram: { au: 109.47, ag: 1.284, pt: 39.98, pd: 27.79 } };
const price = { rings: [{ weight: 4.5, value: 350 }, { weight: 6.4, value: 490 }], weight: 10.9, value: 840 };

// ── Scales (section 3.6, "Scales") ──────────────────────────────────────────

test('front and side: 2 : 1 up to 29 mm of outside diameter plus width, 1.5 : 1 up to 38 mm, else 1 : 1', () => {
  // One ring of 1.7 mm thick: the outside diameter is the size plus 3.4 mm.
  const views = (diameter, width) => sheetScales(apply(single, ['setWidth', { width }], ['setThickness', { thickness: 1.7 }], size(0, diameter)), library).views;
  assert.equal(views(17.5, 4), 2); // 20.9 + 4.0 = 24.9
  assert.equal(views(20, 5.6), 2); // 23.4 + 5.6 = 29.0
  assert.equal(views(20, 5.7), 1.5); // 29.1
  assert.equal(views(24, 10), 1.5); // 27.4 + 10 = 37.4
  const largest = (width) => sheetScales(apply(single, ['setWidth', { width }], ['setThickness', { thickness: 3 }], size(0, 24)), library).views;
  assert.equal(largest(8), 1.5); // 30 + 8 = 38
  assert.equal(largest(8.1), 1); // 38.1
});

test('the cross-section: 10 : 1 up to 5 mm wide, else 5 : 1; the larger ring decides for both', () => {
  assert.deepEqual(sheetScales(pair, library), { views: 2, section: 10 }); // ring B: 23.4 + 5.0 = 28.4
  assert.deepEqual(sheetScales(apply(classic, own('width', 5.1)), library), { views: 2, section: 5 });
  assert.deepEqual(sheetScales(apply(classic, own('width', 6, 0)), library), { views: 2, section: 5 }); // ring A: 26.9
  assert.deepEqual(sheetScales(apply(classic, own('width', 6)), library), { views: 1.5, section: 5 }); // ring B: 29.4
});

test('a scale in words', () => {
  assert.equal(scaleText(2, en), 'scale 2 : 1');
  assert.equal(scaleText(1.5, en), 'scale 1.5 : 1');
  assert.equal(scaleText(1.5, nl), 'schaal 1,5 : 1');
});

// ── The title ───────────────────────────────────────────────────────────────

test('the title names the rings only when every ring has a name', () => {
  assert.equal(sheetTitle(apply(classic, name(0, 'Sam'), name(1, 'Robin')), en), 'Wedding bands for Sam & Robin');
  assert.equal(sheetTitle(apply(classic, name(0, 'Sam'), name(1, 'Robin')), nl), 'Trouwringen voor Sam & Robin');
  assert.equal(sheetTitle(apply(classic, name(0, 'Sam')), en), 'Wedding bands');
  assert.equal(sheetTitle(apply(single, name(0, 'Sam')), en), 'Wedding band for Sam');
  assert.equal(sheetTitle(single, nl), 'Trouwring');
});

// ── The table ───────────────────────────────────────────────────────────────

const rowsOf = (design, index, language = en) => Object.fromEntries(sheetRows(design, index, price, library, language).map((row) => [row.id, row]));

test('the rows of a ring, in the order of section 3.6', () => {
  const rows = sheetRows(classic, 0, price, library, en);
  assert.deepEqual(rows.map((row) => row.label), ['Ring size', 'Width', 'Thickness', 'Shape', 'Metal', 'Finish', 'Details', 'Weight', 'Metal value']);
  const { size: first, width, thickness, shape, metal, finish, details, weight, value } = rowsOf(classic, 0);
  assert.deepEqual([first.value, first.about], ['17.5 mm', 'inside diameter']);
  assert.deepEqual(first.lines, ['NL 17,5 · EU 55 · US 7¼* · UK O*', 'Not measured: an average size. Please measure the finger.']);
  assert.deepEqual([width.value, width.about], ['4.0 mm', '']);
  assert.deepEqual([thickness.value, thickness.about], ['1.7 mm', 'at the centre']);
  assert.deepEqual([shape.value, shape.about], ['Court', 'rounded outside and inside']);
  assert.equal(metal.value, 'Yellow gold, 14 karat (585)');
  assert.equal(finish.value, 'Polished');
  assert.equal(details.value, 'None');
  assert.equal(weight.value, '≈ 4.5 g');
  assert.equal(value.value, '≈ €350');
});

// Page 1 with and without a page 2 (section 30).
const surface = (type, more = {}) => ({ type, where: 'between', ...more });
const bevelled = ['setEdges', { edges: { type: 'bevel', width: 0.8, depth: 0.6 } }];
/** What a ring's rows Finish and Details say, and whether they have a dot. */
const said = (design, ring, language = en) => {
  const { finish, details } = rowsOf(design, ring, language);
  return [finish.value, details.value, finish.differs || details.differs];
};

test('without a page 2 the row Finish says where a matte ring is matte, and what stays polished', () => {
  // Section 30, "Page 1 without a page 2", and the Dutch of section 35.
  const matte = apply(classic, ['setSurface', { surface: surface('matte') }]);
  assert.deepEqual(said(matte, 0), ['Matte on the outside; the sides and the inside polished', 'None', false]);
  assert.deepEqual(said(matte, 1, nl), ['Mat aan de buitenkant; de zijkanten en de binnenkant gepolijst', 'Geen', false]);
  const one = apply(classic, own('surface', surface('matte')));
  assert.deepEqual([0, 1].map((ring) => said(one, ring)), [['Polished', 'None', false], ['Matte on the outside; the sides and the inside polished', 'None', true]]);
  // Without a line on the ring "where" says nothing, so two matte rings are alike.
  assert.deepEqual(said(apply(matte, own('surface', surface('matte', { where: 'all' }))), 1), ['Matte on the outside; the sides and the inside polished', 'None', false]);
});

test('with a page 2 the page is about two plain bands: Finish reads "Polished", and Details says where to look', () => {
  // Section 30, "Page 1 when there is a page 2", with the words of section 35.
  const [english, dutch] = [['Polished', 'See page 2: options to discuss', false], ['Gepolijst', 'Zie pagina 2: opties om te bespreken', false]];
  for (const [name, steps] of Object.entries({
    'an edge': [bevelled],
    'a middle': [['setMiddle', { middle: { type: 'grooves', width: 0.5, depth: 0.5 } }]],
    'matte beside an edge': [bevelled, ['setSurface', { surface: surface('matte') }]],
    brushed: [['setSurface', { surface: surface('brushed', { direction: 'across' }) }]],
    'ice matte': [['setSurface', { surface: surface('ice-matte') }]],
    sandblasted: [['setSurface', { surface: surface('sandblasted') }]],
    hammered: [['setSurface', { surface: surface('hammered', { size: 1.25 }) }]],
    'sparkle on ring B alone': [own('surface', surface('sparkle'))],
    'beads on ring B alone, beside a matte ring A': [['setSurface', { surface: surface('matte') }], own('edges', { type: 'beads', size: 0.5 }), own('surface', { type: 'polished' })],
    'matte on ring B, an edge on ring A': [own('edges', { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 }, 0), own('surface', surface('matte'))],
  })) {
    const design = apply(classic, ...steps);
    for (const ring of [0, 1]) assert.deepEqual([said(design, ring), said(design, ring, nl)], [english, dutch], `${name}, ring ${ring}`);
  }
  const one = apply(single, bevelled);
  assert.deepEqual(['finish', 'details'].map((id) => sheetRows(one, 0, { rings: [price.rings[0]] }, library, en).find((row) => row.id === id).value), english.slice(0, 2));
});

test('whether there is a page 2 goes by what is built, never by what is left off (section 28)', () => {
  // "Hammered needs a band of at least 1.5 mm thick."
  const hammered = surface('hammered', { size: 1.25 });
  const both = apply(classic, ['setSurface', { surface: hammered }]);
  const [english] = [['Polished', 'See page 2: options to discuss', false]];
  // Ring B is too thin for what it shares with ring A: ring A still has it.
  assert.deepEqual([0, 1].map((ring) => said(apply(both, own('thickness', 1.4)), ring)), [english, english]);
  // Too thin for one of its own, and ring A has none: then both are plain and polished, on one page.
  assert.deepEqual([0, 1].map((ring) => said(apply(classic, own('thickness', 1.4), own('surface', hammered)), ring)), [['Polished', 'None', false], ['Polished', 'None', false]]);
});

test('the rows of ring B, in Dutch', () => {
  const rows = rowsOf(apply(pair, size(1, 22.1, 'ruler')), 1, nl);
  assert.equal(rows.size.value, '22,1 mm');
  // On the grid of 0.25 mm 22.1 is 22.0; π × 22.1 = 69.4; (22.1 ÷ 25.4 − 0.458) ÷ 0.032 = 12.878, nearest quarter 13.
  // From 22.1 mm up the UK size is over Z½ (section 5).
  assert.deepEqual(rows.size.lines, ['NL 22,0 · EU 69 · US 13* · UK boven Z½*', 'Thuis gemeten, met een liniaal. Graag de vinger meten.']);
  assert.equal(rows.width.value, '5,0 mm');
  assert.equal(rows.shape.value, 'Bol, comfort fit');
  assert.equal(rows.weight.value, '≈ 6,4 g');
  assert.equal(rows.value.value, '≈ € 490');
});

test('a dot marks what differs from ring A, in ring B\'s column only, and never size, weight or value', () => {
  const dots = (design, index) => sheetRows(design, index, price, library, en).filter((row) => row.differs).map((row) => row.id);
  assert.deepEqual(dots(classic, 1), []);
  assert.deepEqual(dots(pair, 1), ['width']);
  assert.deepEqual(dots(pair, 0), []);
  const all = apply(pair, own('thickness', 2), own('profile', standardProfile(library, 'flat')), own('metal', 'platinum-950'), own('surface', { type: 'matte', where: 'between' }));
  assert.deepEqual(dots(all, 1), ['width', 'thickness', 'shape', 'metal', 'finish']);
  // Details of ring B's own are on page 2: page 1 is about the two plain bands, and there they are alike.
  assert.deepEqual(dots(apply(classic, own('edges', { type: 'bevel', width: 0.8, depth: 0.6 })), 1), []);
  assert.deepEqual(dots(apply(all, own('edges', { type: 'bevel', width: 0.8, depth: 0.6 })), 1), ['width', 'thickness', 'shape', 'metal']);
});

// ── The notes for the jeweller ──────────────────────────────────────────────

const notes = (design, language = en) => sheetNotes(design, price, prices, library, language);

test('the five notes of the pair', () => {
  assert.deepEqual(notes(pair), [
    'All sizes are finished sizes. Ring size is the smallest inside diameter.',
    '* US and UK sizes are approximate; the millimetres count.',
    'Weight is calculated from the model at 13.7 g/cm³. Expect a few per cent either way.',
    "Metal value: the fine gold in the rings at €109.47 per gram (21 December 2026), plus 21 % VAT. The goldsmith's work is not included. The pair: ≈ €840.",
    'Files ring-a-size-17.5-plain.stl and ring-b-size-20.0-plain.stl: solid models at finished size, in mm. No shrinkage allowance, no sprues. A file with "for-wax" in its name is for casting, with 0.1 mm extra on the outside and the sides.',
  ]);
  assert.equal(notes(pair, nl)[3], 'Metaalwaarde: het fijngoud in de ringen à € 109,47 per gram (21 december 2026), plus 21 % btw. Het werk van de goudsmid zit er niet in. Het paar: ≈ € 840.');
  assert.equal(notes(pair, nl)[4], 'Bestanden ring-a-size-17.5-plain.stl en ring-b-size-20.0-plain.stl: massieve modellen op eindmaat, in mm. Zonder krimptoeslag, zonder gietkanalen. Een bestand met "for-wax" in de naam is om te gieten, met 0,1 mm extra aan de buitenkant en de zijkanten.');
});

test('the notes of one ring', () => {
  assert.equal(notes(single)[3], "Metal value: the fine gold in the ring at €109.47 per gram (21 December 2026), plus 21 % VAT. The goldsmith's work is not included.");
  assert.equal(notes(single)[4], 'File ring-a-size-17.5-plain.stl: a solid model at finished size, in mm. No shrinkage allowance, no sprues. A file with "for-wax" in its name is for casting, with 0.1 mm extra on the outside and the sides.');
});

test('page 1 is the plain band, so its note names the plain files; where there is a page 2, that is about the others', () => {
  const PLAIN_FILES = 'Files ring-a-size-17.5-plain.stl and ring-b-size-20.0-plain.stl: solid models at finished size, in mm. No shrinkage allowance, no sprues.';
  assert.equal(notes(apply(classic, bevelled))[4], PLAIN_FILES);
  assert.equal(notes(apply(classic, own('edges', { type: 'bevel', width: 0.8, depth: 0.6 })))[4], PLAIN_FILES, 'on ring B alone');
  assert.equal(notes(apply(classic, ['setSurface', { surface: surface('ice-matte') }]))[4], PLAIN_FILES, 'the foot of page 2 tells of the one for wax');
  // Matte alone has no page 2.
  assert.ok(notes(apply(classic, ['setSurface', { surface: surface('matte') }]))[4].startsWith(`${PLAIN_FILES} A file with "for-wax"`));
  // The names on the sheet are those the files get.
  assert.ok(notes(apply(classic, name(0, 'Sam'), name(1, 'sam')))[4].startsWith('Files sam-a-size-17.5-plain.stl and sam-b-size-20.0-plain.stl:'));
});

test('rings of two metals: the density of each, and every counted metal with its price', () => {
  const metals = (a, b, language = en) => notes(apply(classic, ['setMetal', { metal: a }], own('metal', b)), language);
  assert.equal(metals('gold-yellow-14k', 'platinum-950')[2],
    'Weight is calculated from the model at 13.7 g/cm³ (ring A) and 20.7 g/cm³ (ring B). Expect a few per cent either way.');
  const phrase = (a, b, language) => /: (.*) \(21/.exec(metals(a, b, language)[3])[1];
  assert.equal(phrase('gold-white-14k', 'gold-white-14k'), 'the fine gold and palladium in the rings at €109.47 and €27.79 per gram');
  assert.equal(phrase('platinum-950', 'platinum-950'), 'the fine platinum in the rings at €39.98 per gram');
  assert.equal(phrase('silver-925', 'silver-925'), 'the fine silver in the rings at €1.28 per gram');
  assert.equal(phrase('gold-yellow-14k', 'platinum-950'), 'the fine gold and platinum in the rings at €109.47 and €39.98 per gram');
  assert.equal(phrase('gold-white-14k', 'platinum-950'), 'the fine gold, palladium and platinum in the rings at €109.47, €27.79 and €39.98 per gram');
  assert.equal(phrase('gold-white-14k', 'platinum-950', nl), 'het fijngoud, palladium en platina in de ringen à € 109,47, € 27,79 en € 39,98 per gram');
});

test('every pair of metals has its words, in both languages', () => {
  for (const { id: a } of library.metals) {
    for (const { id: b } of library.metals) {
      for (const language of [en, nl]) assert.equal(notes(apply(classic, ['setMetal', { metal: a }], own('metal', b)), language).length, 5, `${a} and ${b}`);
    }
  }
});

// ── Kept ready while Done is on show ────────────────────────────────────────

/** A sheet without a page: `wanted` is the design on show. A round makes the code, then the pictures, and then waits for the letters. */
function keeping({ no3d = false } = {}) {
  const now = { wanted: 'a', code: null, pictures: null, rounds: [], under: 0 };
  const kept = keepReady({
    wanted: () => now.wanted,
    isMade: () => now.code === now.wanted && now.pictures === now.wanted,
    async make() {
      const of = now.wanted;
      now.rounds.push(of);
      now.under += 1;
      assert.equal(now.under, 1, 'one round at a time');
      try {
        await null;
        if (now.wanted === of) now.code = of;
        await null;
        if (no3d) throw new Error(`no pictures of ${of}`);
        now.pictures = of;
        await null;
      } finally {
        now.under -= 1;
      }
    },
  });
  return { now, kept };
}

test('two changes in one task of the browser, of which the first changes nothing: the sheet has its pictures and its code all the same', async () => {
  const { now, kept } = keeping();
  await kept.ready();
  assert.deepEqual(now.rounds, ['a']);
  const first = kept.ready(); // finds everything made
  now.wanted = 'b';
  await Promise.all([first, kept.ready()]);
  assert.deepEqual([now.code, now.pictures, kept.isReady()], ['b', 'b', true]);
});

test('a change while the sheet is being made: one round at a time, and it is ready once the last design is made', async () => {
  const { now, kept } = keeping();
  const waits = [kept.ready()];
  for (const next of ['b', 'c']) {
    now.wanted = next;
    waits.push(kept.ready());
    await null;
  }
  await waits[0]; // also who asked first gets the sheet of the design on show
  assert.deepEqual([now.code, now.pictures, now.rounds], ['c', 'c', ['a', 'c']]);
  await Promise.all(waits);
  assert.deepEqual(now.rounds, ['a', 'c']);
});

test('a sheet that is complete is ready at once, without a round; one that still waits for its letters is not', async () => {
  const { now, kept } = keeping();
  assert.equal(kept.isReady(), false);
  const wait = kept.ready();
  while (now.pictures === null) await null;
  assert.equal(kept.isReady(), false);
  await wait;
  assert.equal(kept.isReady(), true);
  await kept.ready();
  assert.deepEqual(now.rounds, ['a']);
});

test('without 3D the sheet gets the code of the design on show, also when a round fails for the one before it', async () => {
  const { now, kept } = keeping({ no3d: true });
  const first = kept.ready();
  now.wanted = 'b';
  const answers = await Promise.allSettled([first, kept.ready()]);
  assert.deepEqual([now.code, now.rounds], ['b', ['a', 'b']]);
  assert.deepEqual(answers.map(({ reason }) => reason?.message), ['no pictures of b', 'no pictures of b']);
  // It does not go on by itself, and a next call tries again.
  await assert.rejects(kept.ready(), /no pictures of b/);
  assert.deepEqual(now.rounds, ['a', 'b', 'b']);
});
