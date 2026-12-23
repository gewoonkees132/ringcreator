// What the sheet for the jeweller says (design document, sections 3.6 and 13): the file
// names, the scales, the title, the rows of the table and the notes. Every expected sentence
// is copied from section 13; every other value is worked out beside it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { firstDesign } from '../core/design.js';
import { standardProfile } from '../core/library.js';
import { applyOperation } from '../core/ops.js';
import { fileNames, scaleText, sheetNotes, sheetRows, sheetScales, sheetTitle } from '../core/sheet.js';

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

// ── File names (section 3.6, "The files") ───────────────────────────────────

test('a file is named after its ring and its diameter, with at least one decimal', () => {
  assert.deepEqual(fileNames(classic), ['ring-a-size-17.5.stl', 'ring-b-size-20.0.stl']);
  assert.deepEqual(fileNames(single), ['ring-a-size-17.5.stl']);
  assert.deepEqual(fileNames(apply(classic, size(0, 17.25), size(1, 18.14))), ['ring-a-size-17.25.stl', 'ring-b-size-18.14.stl']);
});

test('a name takes the place of ring-a: lower case, letters and digits of any alphabet, one hyphen between', () => {
  const stem = (text) => fileNames(apply(single, name(0, text)))[0].replace('-size-17.5.stl', '');
  assert.equal(fileNames(apply(classic, name(0, 'Sam')))[0], 'sam-size-17.5.stl');
  assert.equal(fileNames(apply(classic, name(0, 'Sam')))[1], 'ring-b-size-20.0.stl');
  assert.equal(stem('Anne-Marie  de Wit'), 'anne-marie-de-wit');
  assert.equal(stem('  (Zoë & Jan!) '), 'zoë-jan');
  assert.equal(stem('Ωμέγα 2'), 'ωμέγα-2');
  assert.equal(stem('../../etc'), 'etc');
  // The vowel signs of Devanagari are marks on their letters, so they belong to the letters.
  assert.equal(stem('प्रिया'), 'प्रिया');
  // An é of one sign and an é of two are the same name.
  assert.equal(stem('Rene\u0301'), 'ren\u00e9');
  assert.equal(stem('♥ ♥'), 'ring-a', 'nothing is left, so the name is not used');
});

test('two rings that would get the same name are told apart with -a and -b', () => {
  assert.deepEqual(fileNames(apply(classic, name(0, 'Sam'), name(1, 'sam!'))), ['sam-a-size-17.5.stl', 'sam-b-size-20.0.stl']);
  assert.deepEqual(fileNames(apply(classic, name(0, 'Ring B'))), ['ring-b-a-size-17.5.stl', 'ring-b-b-size-20.0.stl']);
});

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

test('the row Finish says where a matte ring is matte, and what stays polished', () => {
  // Section 30, "Page 1 without a page 2", and the Dutch of section 35.
  const matte = apply(classic, ['setSurface', { surface: { type: 'matte', where: 'between' } }]);
  assert.equal(rowsOf(matte, 0).finish.value, 'Matte on the outside; the sides and the inside polished');
  assert.equal(rowsOf(matte, 1, nl).finish.value, 'Mat aan de buitenkant; de zijkanten en de binnenkant gepolijst');
  // Page 2 comes in build step 7. Until then the row names every other surface.
  assert.equal(rowsOf(apply(classic, ['setSurface', { surface: { type: 'ice-matte', where: 'between' } }]), 0).finish.value, 'Ice matte');
});

test('the row Finish names the direction of a brushed ring: the goldsmith reads it nowhere else', () => {
  // The words of section 35: Brushed, with Along, Across or Slanted.
  const brushed = (direction) => ({ type: 'brushed', where: 'between', direction });
  const across = apply(classic, ['setSurface', { surface: brushed('across') }]);
  assert.equal(rowsOf(across, 0).finish.value, 'Brushed, across');
  assert.equal(rowsOf(across, 1, nl).finish.value, 'Geborsteld, overdwars');
  // Two rings that differ in the direction alone: the dot has something to point at.
  const two = apply(classic, ['setSurface', { surface: brushed('along') }], own('surface', brushed('slanted')));
  const said = (language) => [0, 1].map((ring) => [rowsOf(two, ring, language).finish.value, rowsOf(two, ring, language).finish.differs]);
  assert.deepEqual(said(en), [['Brushed, along', false], ['Brushed, slanted', true]]);
  assert.deepEqual(said(nl), [['Geborsteld, in de lengte', false], ['Geborsteld, schuin', true]]);
});

test('the row Finish gives what is built, never what is left off, and the dot goes by that too (section 28)', () => {
  // "Hammered needs a band of at least 1.5 mm thick."
  const hammered = { type: 'hammered', size: 1.25, where: 'between' };
  const said = (design, language) => design.rings.map((_, ring) => [rowsOf(design, ring, language).finish.value, rowsOf(design, ring, language).finish.differs]);
  const both = apply(classic, ['setSurface', { surface: hammered }]);
  assert.deepEqual(said(both, en), [['Hammered', false], ['Hammered', false]]);
  // Ring B is too thin for what it shares with ring A: the two differ, though nobody gave ring B a finish of its own.
  assert.deepEqual(said(apply(both, own('thickness', 1.4)), en), [['Hammered', false], ['Polished', true]]);
  assert.deepEqual(said(apply(both, own('thickness', 1.5)), nl), [['Hamerslag', false], ['Hamerslag', false]]);
  // And too thin for one of its own: then both are polished.
  assert.deepEqual(said(apply(classic, own('thickness', 1.4), own('surface', hammered)), nl), [['Gepolijst', false], ['Gepolijst', false]]);
  // Or ring A is too thin for the hammering that ring B has not got.
  assert.deepEqual(said(apply(both, ['setThickness', { thickness: 1.4 }], own('surface', { type: 'polished' })), nl), [['Gepolijst', false], ['Gepolijst', false]]);
  assert.deepEqual(said(apply(classic, own('surface', { type: 'sparkle', where: 'between' })), nl), [['Gepolijst', false], ['Fonkeling', true]]);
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
  // The row Finish names the surface, so edges of ring B's own put no dot there.
  assert.deepEqual(dots(apply(classic, own('edges', { type: 'bevel', width: 0.8 })), 1), []);
});

// ── The notes for the jeweller ──────────────────────────────────────────────

const notes = (design, language = en) => sheetNotes(design, price, prices, library, language);

test('the five notes of the pair', () => {
  assert.deepEqual(notes(pair), [
    'All sizes are finished sizes. Ring size is the smallest inside diameter.',
    '* US and UK sizes are approximate; the millimetres count.',
    'Weight is calculated from the model at 13.7 g/cm³. Expect a few per cent either way.',
    "Metal value: the fine gold in the rings at €109.47 per gram (21 December 2026), plus 21 % VAT. The goldsmith's work is not included. The pair: ≈ €840.",
    'Files ring-a-size-17.5.stl and ring-b-size-20.0.stl: solid models at finished size, in mm. No shrinkage allowance, no sprues.',
  ]);
  assert.equal(notes(pair, nl)[3], 'Metaalwaarde: het fijngoud in de ringen à € 109,47 per gram (21 december 2026), plus 21 % btw. Het werk van de goudsmid zit er niet in. Het paar: ≈ € 840.');
  assert.equal(notes(pair, nl)[4], 'Bestanden ring-a-size-17.5.stl en ring-b-size-20.0.stl: massieve modellen op eindmaat, in mm. Zonder krimptoeslag, zonder gietkanalen.');
});

test('the notes of one ring', () => {
  assert.equal(notes(single)[3], "Metal value: the fine gold in the ring at €109.47 per gram (21 December 2026), plus 21 % VAT. The goldsmith's work is not included.");
  assert.equal(notes(single)[4], 'File ring-a-size-17.5.stl: a solid model at finished size, in mm. No shrinkage allowance, no sprues.');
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
