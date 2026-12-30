// The design in words (design document, section 13 and the places it points to: the rail
// of section 2, the starting designs of 3.1 and 31, Done of 3.6, the link dialog of section 8, the
// screen-reader sentence of section 11, the sentence for the two numbers of 3.3). Every
// expected value is a sentence copied from the document, in English and in Dutch.
//
// Edges, middle and surface (sections 26 and 35) come in the order in which a design holds
// them. Together they are called details, on the rail as in the undo line.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { copyOf, loadLibrary } from './helpers/library.js';
import { randomSource } from './helpers/random.js';
import { firstDesign } from '../core/design.js';
import { builtRing, leftOffs, pictureRing } from '../core/details.js';
import { outlineVolume } from '../core/measure.js';
import { buildOutline, linedOutline, resolveProfile } from '../core/profile.js';
import { suggestThickness } from '../core/suggest.js';
import { ROW_ORDER, changeOf, compareDesigns } from '../core/diff.js';
import { FILE_KINDS } from '../core/files.js';
import { applyOperation } from '../core/ops.js';
import { PLACES, settingsOf, standardDetail, standardProfile } from '../core/library.js';
import {
  fill, formatNumber, formatMm, formatShort, formatDiameter, formatRounding, formatParts, formatGrams, formatEuro, formatDate,
  ringName, metalName, detailsName, detailsText, detailsRow, railLines, designCardLine, designCardLines, doneLines, otherRingLine, readerSentence,
  linkCardLines, alsoLine, undoLine, redoLine, feelSentence, onlyLine, roomLine, makeLine, worthSentence, weightLine, perGramLine, factAbout, metalFact, fileText,
} from '../core/describe.js';

const words = (language) => JSON.parse(readFileSync(new URL(`../i18n/${language}.json`, import.meta.url), 'utf8'));
const en = words('en');
const nl = words('nl');
const library = loadLibrary();

const apply = (design, name, args) => applyOperation(design, name, args, library).design;
const own = (design, property, value) => apply(design, 'overrideRing', { ring: 1, property, value });
const applyAll = (design, ...steps) => steps.reduce((now, [name, args]) => apply(now, name, args), design);
const named = (design, ring, name) => apply(design, 'setName', { ring, name });

const classic = firstDesign(library);
const single = firstDesign(library, 1);
// The pair of the mockups: the Classic pair with a wider ring B.
const pair = own(classic, 'width', 5);
// Ring B with everything of its own, as on Done (section 13).
const everything = (() => {
  let design = own(pair, 'thickness', 2);
  design = own(design, 'profile', standardProfile(library, 'flat'));
  design = own(design, 'metal', 'platinum-950');
  return own(design, 'surface', { type: 'matte', where: 'between' });
})();
// Ring B wider, flat and platinum, as in the screen-reader sentence and the link dialog.
const flatPlatinum = own(own(pair, 'profile', standardProfile(library, 'flat')), 'metal', 'platinum-950');
const tunedB = own(classic, 'profile', { ...standardProfile(library, 'court'), dome: 0.4 });

// ── Patterns and numbers ────────────────────────────────────────────────────

test('a pattern gets its values; a placeholder without one is a mistake of the caller', () => {
  assert.equal(fill('{a} and {b} mm', { a: '4.0', b: '5.0' }), '4.0 and 5.0 mm');
  assert.equal(fill('{value} mm', { value: 4 }), '4 mm');
  assert.equal(fill('{x}{x}', { x: 'a' }), 'aa');
  assert.throws(() => fill('{a} and {b} mm', { a: '4.0' }));
});

test('numbers with the decimal sign of the language (section 13)', () => {
  assert.equal(formatNumber(1080.5, 1, en), '1,080.5');
  assert.equal(formatNumber(1080.5, 1, nl), '1.080,5');
  assert.equal(formatNumber(1234567, 0, en), '1,234,567');
  assert.equal(formatNumber(999, 2, nl), '999,00');
  assert.equal(formatNumber(0.05, 1, en), '0.1', 'a half rounds up');
});

test('a width or thickness has one decimal: "4.0 × 1.7 mm"', () => {
  assert.equal(formatMm(4, en), '4.0');
  assert.equal(formatMm(4, nl), '4,0');
  assert.equal(formatMm(1.7, nl), '1,7');
  assert.equal(formatMm(10, en), '10.0');
});

test('in running text the shortest way: "4 mm", "2.5 mm"', () => {
  assert.equal(formatShort(4, en), '4');
  assert.equal(formatShort(2.5, en), '2.5');
  assert.equal(formatShort(2.5, nl), '2,5');
  assert.equal(formatShort(17.25, nl), '17,25');
});

test('a size: one decimal, or two where the second is not a zero (section 5)', () => {
  assert.equal(formatDiameter(17.5, en), '17.5');
  assert.equal(formatDiameter(17.25, en), '17.25');
  assert.equal(formatDiameter(18.14, en), '18.14');
  assert.equal(formatDiameter(20, en), '20.0');
  assert.equal(formatDiameter(17.25, nl), '17,25');
  assert.equal(formatDiameter(17.5, nl), '17,5');
});

test('euro: English "€1,080", Dutch "€ 1.080" (section 7)', () => {
  assert.equal(formatEuro(750, en), '€750');
  assert.equal(formatEuro(1080, en), '€1,080');
  assert.equal(formatEuro(750, nl), '€ 750');
  assert.equal(formatEuro(1080, nl), '€ 1.080');
  assert.equal(formatEuro(109.47, en, 2), '€109.47');
  assert.equal(formatEuro(109.47, nl, 2), '€ 109,47');
});

test('a date: "21 December 2026" (section 3.6), also from an ISO text as it stands', () => {
  assert.equal(formatDate({ year: 2026, month: 12, day: 21 }, en), '21 December 2026');
  assert.equal(formatDate({ year: 2026, month: 12, day: 21 }, nl), '21 december 2026');
  assert.equal(formatDate('2026-12-14T23:59:00Z', en), '14 December 2026');
  // The first ten characters as they stand: no time zone moves the day.
  assert.equal(formatDate('2026-12-21T06:10:00Z', nl), '21 december 2026');
});

// ── Names ───────────────────────────────────────────────────────────────────

test('a ring without a name: "Ring A" on a label, "ring A" in a sentence', () => {
  assert.equal(ringName(classic, 0, en, 'label'), 'Ring A');
  assert.equal(ringName(classic, 1, en, 'label'), 'Ring B');
  assert.equal(ringName(classic, 1, en, 'inline'), 'ring B');
  assert.equal(ringName(classic, 1, en, 'start'), 'Ring B');
  assert.equal(ringName(classic, 1, nl, 'inline'), 'ring B');
});

test('a ring with a name: "Sam" on a label, "Sam\'s ring" in a sentence (sections 3.5 and 13)', () => {
  const sam = named(classic, 0, 'Sam');
  assert.equal(ringName(sam, 0, en, 'label'), 'Sam');
  assert.equal(ringName(sam, 0, en, 'inline'), "Sam's ring");
  assert.equal(ringName(sam, 0, nl, 'inline'), 'de ring van Sam');
  assert.equal(ringName(sam, 0, en, 'start'), "Sam's ring");
  assert.equal(ringName(sam, 0, nl, 'start'), 'De ring van Sam');
  assert.equal(ringName(sam, 1, nl, 'label'), 'Ring B');
});

test('a ring that the design does not have has no name, whatever a list answers to it', () => {
  // The steps of a saved history can ask for anything, and a list has a length, a prototype and
  // a function under the name of everything it can do, each of which has a name of its own.
  for (const design of [classic, single, named(classic, 1, 'Robin')]) {
    for (const ring of ['length', '__proto__', 'constructor', 'map', 2, -1, 0.5, '', null, undefined]) {
      for (const form of ['label', 'inline', 'start']) {
        assert.throws(() => ringName(design, ring, en, form), { name: 'RangeError', message: /^There is no ring / }, String(ring));
      }
    }
  }
  assert.throws(() => ringName(single, 1, en, 'inline'), { name: 'RangeError', message: 'There is no ring 1 in this design' });
  // So there is no line about such a ring either.
  for (const line of [undoLine, redoLine]) assert.throws(() => line({ property: 'width', ring: 'constructor' }, classic, library, en), RangeError);
});

test('one ring without a name is "the ring" in a sentence', () => {
  assert.equal(ringName(single, 0, en, 'inline'), 'the ring');
  assert.equal(ringName(single, 0, nl, 'inline'), 'de ring');
  assert.equal(ringName(single, 0, en, 'start'), 'The ring');
  assert.equal(ringName(single, 0, nl, 'start'), 'De ring');
  assert.equal(ringName(single, 0, en, 'label'), 'Ring A');
});

test('a metal: its family with the karat of a gold', () => {
  assert.equal(metalName('gold-yellow-14k', library, en), 'yellow gold, 14 karat');
  assert.equal(metalName('gold-yellow-14k', library, en, true), 'Yellow gold, 14 karat');
  assert.equal(metalName('gold-white-18k', library, nl), 'witgoud, 18 karaat');
  assert.equal(metalName('platinum-950', library, en), 'platinum');
  assert.equal(metalName('platinum-950', library, nl, true), 'Platina');
});

// ── The rail (section 2) ────────────────────────────────────────────────────

test('the rail of the Classic pair: "A pair · Classic", "Rounded all round", "4.0 × 1.7 mm", "Yellow gold, 14 karat"', () => {
  assert.deepEqual(railLines(classic, library, en), {
    start: 'A pair · Classic',
    shape: 'Rounded all round',
    width: '4.0 × 1.7 mm',
    metal: 'Yellow gold, 14 karat',
    details: null,
    each: '17.5 and 20.0 mm',
  });
  assert.deepEqual(railLines(classic, library, nl), {
    start: 'Een paar · Klassiek',
    shape: 'Rondom bol',
    width: '4,0 × 1,7 mm',
    metal: 'Geelgoud, 14 karaat',
    details: null,
    each: '17,5 en 20,0 mm',
  });
});

test('the rail names the design only while its card shows as chosen', () => {
  assert.equal(railLines(apply(classic, 'setWidth', { width: 4.5 }), library, en).start, 'A pair');
  assert.equal(railLines(apply(classic, 'startFrom', { design: 'soft' }), library, en).start, 'A pair · Soft');
  assert.equal(railLines(single, library, en).start, 'One ring · Classic');
  assert.equal(railLines(single, library, nl).start, 'Eén ring · Klassiek');
});

test('Each ring on the rail: the sizes, then what differs', () => {
  assert.equal(railLines(pair, library, en).each, '17.5 and 20.0 mm · width differs');
  assert.equal(railLines(pair, library, nl).each, '17,5 en 20,0 mm · breedte verschilt');
  const two = own(pair, 'metal', 'platinum-950');
  assert.equal(railLines(two, library, en).each, '17.5 and 20.0 mm · width and metal differ');
  assert.equal(railLines(two, library, nl).each, '17,5 en 20,0 mm · breedte en metaal verschillen');
  const three = own(two, 'surface', { type: 'matte', where: 'between' });
  assert.equal(railLines(three, library, en).each, '17.5 and 20.0 mm · 3 things differ');
  assert.equal(railLines(three, library, nl).each, '17,5 en 20,0 mm · 3 dingen verschillen');
  assert.equal(railLines(single, library, en).each, '17.5 mm');
  const sized = apply(classic, 'setSize', { ring: 0, diameter: 17.25, method: 'known' });
  assert.equal(railLines(sized, library, en).each, '17.25 and 20.0 mm');
  // "Details" is the only one of the five that is always more than one (section 29).
  const matteB = own(classic, 'surface', { type: 'matte', where: 'between' });
  assert.equal(railLines(matteB, library, en).each, '17.5 and 20.0 mm · details differ');
  assert.equal(railLines(matteB, library, nl).each, '17,5 en 20,0 mm · details verschillen');
  assert.equal(railLines(own(matteB, 'width', 5), library, en).each, '17.5 and 20.0 mm · width and details differ');
  assert.equal(railLines(own(matteB, 'width', 5), library, nl).each, '17,5 en 20,0 mm · breedte en details verschillen');
});

test('Shape, Width and Metal give ring A\'s value and add "B differs" where ring B has its own (D102)', () => {
  const rail = railLines(pair, library, en);
  assert.equal(rail.shape, 'Rounded all round');
  assert.equal(rail.width, '4.0 × 1.7 mm · B differs');
  assert.equal(rail.metal, 'Yellow gold, 14 karat');
  assert.equal(railLines(pair, library, nl).width, '4,0 × 1,7 mm · B wijkt af');
  // A thickness of its own counts on Width, a fine-tuning on Shape.
  assert.equal(railLines(own(classic, 'thickness', 2), library, en).width, '4.0 × 1.7 mm · B differs');
  assert.equal(railLines(own(classic, 'metal', 'platinum-950'), library, en).metal, 'Yellow gold, 14 karat · B differs');
  assert.equal(railLines(tunedB, library, en).shape, 'Rounded all round · B differs');
  assert.equal(railLines(tunedB, library, en).width, '4.0 × 1.7 mm');
});

test('on the rail a name takes the place of B: "Robin differs" (section 13)', () => {
  const robin = named(pair, 1, 'Robin');
  assert.equal(railLines(robin, library, en).width, '4.0 × 1.7 mm · Robin differs');
  assert.equal(railLines(robin, library, nl).width, '4,0 × 1,7 mm · Robin wijkt af');
});

// ── Details: the row on Metal, and the second line on the rail (section 26) ─

const MATTE = { type: 'matte', where: 'between' };
const BEVEL = { type: 'bevel', width: 0.8, depth: 0.6 };
const matte = apply(classic, 'setSurface', { surface: MATTE });

test('the row Details: "Polished, no extras" with "Add", and the choices with "Change" once there is one', () => {
  assert.deepEqual(detailsRow(classic, library, en), { text: 'Polished, no extras', other: null, action: 'Add' });
  assert.deepEqual(detailsRow(classic, library, nl), { text: "Gepolijst, geen extra's", other: null, action: 'Toevoegen' });
  // "Once something is chosen it names the choices in the order edges, middle, surface ("Bevel, matte")".
  const both = apply(matte, 'setEdges', { edges: BEVEL });
  assert.deepEqual(detailsRow(both, library, en), { text: 'Bevel, matte', other: null, action: 'Change' });
  assert.deepEqual(detailsRow(both, library, nl), { text: 'Schuine rand, mat', other: null, action: 'Wijzigen' });
  assert.deepEqual(detailsRow(matte, library, en), { text: 'Matte', other: null, action: 'Change' });
  // "Polished is named only when nothing else is chosen."
  assert.deepEqual(detailsRow(apply(classic, 'setEdges', { edges: BEVEL }), library, en), { text: 'Bevel', other: null, action: 'Change' });
  assert.deepEqual(detailsRow(single, library, nl), { text: "Gepolijst, geen extra's", other: null, action: 'Toevoegen' });
});

test('on the rail the choices stand on a second line under the metal', () => {
  assert.equal(railLines(matte, library, en).metal, 'Yellow gold, 14 karat');
  assert.equal(railLines(matte, library, en).details, 'Matte');
  assert.equal(railLines(matte, library, nl).details, 'Mat');
  assert.equal(railLines(apply(matte, 'setEdges', { edges: BEVEL }), library, en).details, 'Bevel, matte');
  assert.equal(railLines(apply(single, 'setSurface', { surface: MATTE }), library, nl).details, 'Mat');
});

test('where ring B differs in its details, the row and the line on the rail say so, and the metal does not (section 26)', () => {
  const sandB = own(matte, 'surface', { type: 'sandblasted', where: 'between' });
  // The row gives "Matte · B differs" in two parts: on a narrow screen only the first may be cut off.
  assert.deepEqual(detailsRow(sandB, library, en), { text: 'Matte', other: 'B differs', action: 'Change' });
  assert.deepEqual(detailsRow(sandB, library, nl), { text: 'Mat', other: 'B wijkt af', action: 'Wijzigen' });
  assert.equal(railLines(sandB, library, en).details, 'Matte · B differs');
  assert.equal(railLines(sandB, library, en).metal, 'Yellow gold, 14 karat');
  // A plain ring A beside a ring B with a detail: the line on the rail is there, and names what ring A has.
  const onlyB = own(classic, 'edges', BEVEL);
  assert.deepEqual(detailsRow(onlyB, library, en), { text: 'Polished, no extras', other: 'B differs', action: 'Add' });
  assert.deepEqual(detailsRow(onlyB, library, nl), { text: "Gepolijst, geen extra's", other: 'B wijkt af', action: 'Toevoegen' });
  assert.equal(railLines(onlyB, library, en).details, 'Polished · B differs');
  assert.equal(railLines(onlyB, library, nl).details, 'Gepolijst · B wijkt af');
  // A metal of ring B's own is no detail of its own.
  const metal = own(matte, 'metal', 'platinum-950');
  assert.deepEqual(detailsRow(metal, library, en), { text: 'Matte', other: null, action: 'Change' });
  assert.equal(railLines(metal, library, en).details, 'Matte');
  assert.equal(railLines(own(classic, 'metal', 'platinum-950'), library, en).details, null);
  // With a name, as everywhere on the rail.
  assert.equal(detailsRow(named(sandB, 1, 'Robin'), library, en).other, 'Robin differs');
  assert.equal(railLines(named(sandB, 1, 'Robin'), library, nl).details, 'Mat · Robin wijkt af');
});

// ── The starting designs (sections 3.1, 13, 31 and 35) ──────────────────────

/** Each design as the document writes it: its name, what it looks like, its widths as a pair and as one ring, and its metal. */
const CARDS = {
  classic: [['Classic', 'Softly rounded', '4 mm', '4 mm', 'yellow gold'], ['Klassiek', 'Zacht gebold', '4 mm', '4 mm', 'geelgoud']],
  slim: [['Slim', 'Narrow and light', '2.5 mm', '2.5 mm', 'rose gold'], ['Slank', 'Smal en licht', '2,5 mm', '2,5 mm', 'roségoud']],
  soft: [['Soft', 'Low dome', '3 and 5 mm', '3 mm', 'yellow gold'], ['Zacht', 'Laag gebold', '3 en 5 mm', '3 mm', 'geelgoud']],
  edge: [['Edge', 'Matte with bright edges', '5 mm', '5 mm', 'platinum'], ['Rand', 'Mat met glanzende randen', '5 mm', '5 mm', 'platina']],
  sand: [['Sand', 'Flat and frosted', '4 mm', '4 mm', 'yellow gold'], ['Zand', 'Vlak met een fijne korrel', '4 mm', '4 mm', 'geelgoud']],
  heirloom: [['Heirloom', 'Beaded edges', '4 mm', '4 mm', 'yellow gold'], ['Erfstuk', 'Bolletjes langs de randen', '4 mm', '4 mm', 'geelgoud']],
  hammered: [['Hammered', 'Small bright dents', '4 and 6 mm', '4 mm', 'white gold'], ['Hamerslag', 'Kleine glanzende deukjes', '4 en 6 mm', '4 mm', 'witgoud']],
  sparkle: [['Sparkle', 'Tiny cut facets', '3 mm', '3 mm', 'yellow gold'], ['Fonkeling', 'Kleine geslepen vlakjes', '3 mm', '3 mm', 'geelgoud']],
};

test('the line of each starting design, with the figures of the library: "Matte with bright edges, 5 mm, platinum"', () => {
  assert.deepEqual(Object.keys(CARDS), library.designs.designs.map(({ id }) => id));
  for (const [id, both] of Object.entries(CARDS)) {
    both.forEach(([, look, two, one, metal], index) => {
      const language = [en, nl][index];
      // One ring has the width of ring A: "Low dome, 3 mm, yellow gold" (section 13).
      for (const [count, widths] of [[2, two], [1, one]]) {
        assert.equal(designCardLine(id, count, library, language), `${look}, ${widths}, ${metal}`);
        // The two short lines of its card (section 3.1).
        assert.deepEqual(designCardLines(id, count, library, language), [look, `${widths} · ${metal}`]);
      }
    });
  }
});

test('the rail names every starting design for as long as its card shows as chosen, with its choices under the metal', () => {
  // Section 26: the choices "in the order edges, middle, surface", and nothing where the pair is plain.
  const under = {
    classic: [null, null], slim: [null, null], soft: [null, null],
    edge: ['Bevel, matte', 'Schuine rand, mat'], sand: ['Sandblasted', 'Gezandstraald'], heirloom: ['Beads', 'Bolletjes'],
    hammered: ['Hammered', 'Hamerslag'], sparkle: ['Sparkle', 'Fonkeling'],
  };
  for (const [id, both] of Object.entries(CARDS)) {
    both.forEach(([name], index) => {
      const [language, two, one] = [[en, 'A pair', 'One ring'], [nl, 'Een paar', 'Eén ring']][index];
      for (const [start, count] of [[classic, two], [single, one]]) {
        const chosen = apply(start, 'startFrom', { design: id });
        const lines = railLines(chosen, library, language);
        assert.deepEqual([lines.start, lines.details], [`${count} · ${name}`, under[id][index]], id);
        // The row on Metal says the same, or that there is nothing yet.
        assert.equal(detailsRow(chosen, library, language).text, under[id][index] ?? ['Polished, no extras', "Gepolijst, geen extra's"][index], id);
        const other = under[id][0] ? { type: 'polished' } : { type: 'matte', where: 'between' };
        const changed = id === 'heirloom' ? apply(chosen, 'setEdges', { edges: { type: 'none' } }) : apply(chosen, 'setSurface', { surface: other });
        assert.equal(railLines(changed, library, language).start, count, `${id}, with another detail`);
      }
    });
  }
});

// ── Done (sections 3.6 and 13) ──────────────────────────────────────────────

test('Done on a phone: ring A\'s shape, sizes and metal, then what ring B has of its own', () => {
  assert.deepEqual(doneLines(everything, library, en), [
    'Rounded all round · 4.0 × 1.7 mm · yellow gold, 14 karat',
    'Ring B: 5.0 mm wide · 2.0 mm thick · Flat · platinum · matte',
  ]);
  assert.deepEqual(doneLines(everything, library, nl), [
    'Rondom bol · 4,0 × 1,7 mm · geelgoud, 14 karaat',
    'Ring B: 5,0 mm breed · 2,0 mm dik · Vlak · platina · mat',
  ]);
  assert.deepEqual(doneLines(pair, library, en), [
    'Rounded all round · 4.0 × 1.7 mm · yellow gold, 14 karat',
    'Ring B: 5.0 mm wide',
  ]);
});

test('Done when ring B has nothing of its own, a fine-tuning only, or there is one ring', () => {
  assert.equal(doneLines(classic, library, en)[1], 'Ring B: the same design');
  assert.equal(doneLines(classic, library, nl)[1], 'Ring B: hetzelfde ontwerp');
  assert.equal(doneLines(tunedB, library, en)[1], 'Ring B: shape fine-tuned differently');
  assert.equal(doneLines(tunedB, library, nl)[1], 'Ring B: vorm anders verfijnd');
  assert.deepEqual(doneLines(single, library, en), ['Rounded all round · 4.0 × 1.7 mm · yellow gold, 14 karat']);
});

test('Done names ring A\'s choices after its metal, as the rail does on a laptop', () => {
  // "On a laptop the rail already says it" (section 3.6): the two lines say what stands on the rail.
  assert.deepEqual(doneLines(matte, library, en), [
    'Rounded all round · 4.0 × 1.7 mm · yellow gold, 14 karat · matte',
    'Ring B: the same design',
  ]);
  const plainB = own(apply(matte, 'setEdges', { edges: BEVEL }), 'edges', { type: 'none' });
  assert.deepEqual(doneLines(plainB, library, nl), [
    'Rondom bol · 4,0 × 1,7 mm · geelgoud, 14 karaat · schuine rand, mat',
    'Ring B: mat',
  ]);
  assert.deepEqual(doneLines(apply(single, 'setSurface', { surface: MATTE }), library, nl), ['Rondom bol · 4,0 × 1,7 mm · geelgoud, 14 karaat · mat']);
});

test('Done with a name for ring B: as section 13 writes the same line with a name, "Sam\'s ring: 4.0 mm wide"', () => {
  const robin = named(pair, 1, 'Robin');
  assert.equal(doneLines(robin, library, en)[1], "Robin's ring: 5.0 mm wide");
  assert.equal(doneLines(robin, library, nl)[1], 'De ring van Robin: 5,0 mm breed');
  assert.equal(doneLines(named(classic, 1, 'Robin'), library, nl)[1], 'De ring van Robin: hetzelfde ontwerp');
  assert.equal(readerSentence(robin, library, en),
    "Two rings, rounded all round, 4 mm wide, yellow gold. Robin's ring: 5 mm wide.");
});

// ── Done: what a file holds (sections 30 and 35) ────────────────────────────

const HOLDS = {
  'as-designed': ['The finished ring, with every edge, groove, bead and facet.', 'De ring zoals hij wordt, met elke rand, elke groef, elk bolletje en elk vlakje.'],
  plain: ['The same band without details. The weight and the value belong to this one.', 'Dezelfde ring zonder details. Het gewicht en de waarde horen bij deze.'],
  'for-wax': [
    'For printing in wax and casting: 0.1 mm extra on the outside and the sides, for polishing. No shrinkage allowance, no sprues.',
    'Om in was te printen en te gieten: 0,1 mm extra aan de buitenkant en de zijkanten, voor het polijsten. Zonder krimptoeslag, zonder gietkanalen.',
  ],
};
/** Under Plain where no ring has a detail with a shape: the plain file is the ring itself (D152). */
const PLAIN_IS_ALL = ['The ring as designed.', 'De ring zoals ontworpen.'];
const NO_SPARKLE = ['Sparkle is cut into the finished ring, so it is not in this file.', 'Fonkeling wordt in de afgewerkte ring geslepen en zit dus niet in dit bestand.'];
const NO_DENTS = ['The dents are hammered into the finished ring, so they are not in this file.', 'De deukjes worden in de afgewerkte ring gehamerd en zitten dus niet in dit bestand.'];
const NO_MATTE = ['Matte is a finish, not a shape: it is on the sheet and not in the file.', 'Mat is een afwerking, geen vorm: het staat op het blad en zit niet in het bestand.'];
/** What stands under the switch for a kind of file, and the same in Dutch. */
const holds = (design, kind) => [en, nl].map((language) => fileText(design, kind, library, language));
const together = (...parts) => [0, 1].map((language) => parts.map((part) => part[language]).join(' '));

test('one sentence says what the chosen file is', () => {
  const edges = { type: 'beads', size: 0.5 };
  for (const design of [apply(classic, 'setEdges', { edges }), own(classic, 'edges', edges), apply(single, 'setMiddle', { middle: { type: 'groove', width: 0.5, depth: 0.5, place: 0.5 } })]) {
    for (const kind of FILE_KINDS) assert.deepEqual(holds(design, kind), HOLDS[kind]);
  }
  assert.throws(() => fileText(classic, 'wax', library, en), RangeError);
});

test('without a detail that has a shape the plain file is the ring as designed, and its sentence says no more than that (D152)', () => {
  // Beads need a band of 3.0 mm (section 28): on a narrower one they are left off, and there is nothing to leave out of a file.
  const leftOff = apply(apply(classic, 'setEdges', { edges: { type: 'beads', size: 0.5 } }), 'setWidth', { width: 2.9 });
  assert.equal(builtRing(leftOff, 0, library).edges.type, 'none');
  for (const design of [classic, single, leftOff]) {
    assert.deepEqual(holds(design, 'plain'), PLAIN_IS_ALL);
    assert.deepEqual(holds(design, 'for-wax'), HOLDS['for-wax']);
  }
});

test('the figure in it is the one the file has', () => {
  const more = copyOf(library);
  more.rules.wax.extra = 0.15;
  assert.match(fileText(classic, 'for-wax', more, en), /: 0\.15 mm extra /);
  assert.match(fileText(classic, 'for-wax', more, nl), /: 0,15 mm extra /);
});

test('a fine surface is in no file, and the sentence says so when a ring has one', () => {
  for (const design of [matte, own(classic, 'surface', MATTE), apply(single, 'setSurface', { surface: MATTE })]) {
    assert.deepEqual(holds(design, 'plain'), together(PLAIN_IS_ALL, NO_MATTE));
    assert.deepEqual(holds(design, 'for-wax'), together(HOLDS['for-wax'], NO_MATTE));
  }
  // The other three in the same words.
  const said = (design) => holds(design, 'plain').map((text, language) => text.slice(PLAIN_IS_ALL[language].length + 1));
  const brushed = { type: 'brushed', direction: 'along', where: 'between' };
  assert.deepEqual(said(apply(classic, 'setSurface', { surface: brushed })), [
    'Brushed is a finish, not a shape: it is on the sheet and not in the file.', 'Geborsteld is een afwerking, geen vorm: het staat op het blad en zit niet in het bestand.',
  ]);
  assert.deepEqual(said(apply(classic, 'setSurface', { surface: { type: 'ice-matte', where: 'all' } })), [
    'Ice matte is a finish, not a shape: it is on the sheet and not in the file.', 'IJsmat is een afwerking, geen vorm: het staat op het blad en zit niet in het bestand.',
  ]);
  // Two rings with one each.
  assert.deepEqual(said(own(matte, 'surface', brushed)), [
    'Matte and brushed are finishes, not shapes: they are on the sheet and not in the file.', 'Mat en geborsteld zijn afwerkingen, geen vormen: ze staan op het blad en zitten niet in het bestand.',
  ]);
  // Both brushed, each in its own direction: one finish.
  assert.equal(said(own(apply(classic, 'setSurface', { surface: brushed }), 'surface', { ...brushed, direction: 'across' }))[0], 'Brushed is a finish, not a shape: it is on the sheet and not in the file.');
});

test('dents and facets are in the ring as designed and not in the one for wax, and the sentences there say so (D153)', () => {
  const [hammered, sparkle] = [{ type: 'hammered', size: 1.25, where: 'between' }, { type: 'sparkle', where: 'between' }];
  for (const [surface, text] of [[hammered, NO_DENTS], [sparkle, NO_SPARKLE]]) {
    for (const design of [apply(classic, 'setSurface', { surface }), apply(single, 'setSurface', { surface }), own(classic, 'surface', surface)]) {
      assert.deepEqual(holds(design, 'as-designed'), HOLDS['as-designed']);
      assert.deepEqual(holds(design, 'plain'), HOLDS.plain);
      assert.deepEqual(holds(design, 'for-wax'), together(HOLDS['for-wax'], text));
    }
    assert.deepEqual(holds(own(matte, 'surface', surface), 'for-wax'), together(HOLDS['for-wax'], text, NO_MATTE));
    // Both need 1.5 mm (section 28): what is left off is not missing from a file.
    assert.deepEqual(holds(apply(apply(classic, 'setSurface', { surface }), 'setThickness', { thickness: 1.4 }), 'for-wax'), HOLDS['for-wax']);
  }
  // One of each: both sentences, in the order of the rings.
  assert.deepEqual(holds(own(apply(classic, 'setSurface', { surface: hammered }), 'surface', sparkle), 'for-wax'), together(HOLDS['for-wax'], NO_DENTS, NO_SPARKLE));
  assert.deepEqual(holds(own(apply(classic, 'setSurface', { surface: sparkle }), 'surface', hammered), 'for-wax'), together(HOLDS['for-wax'], NO_SPARKLE, NO_DENTS));
  // Two sizes of dents are dents.
  assert.deepEqual(holds(own(apply(classic, 'setSurface', { surface: hammered }), 'surface', { ...hammered, size: 1.6 }), 'for-wax'), together(HOLDS['for-wax'], NO_DENTS));
});

// ── Each ring: the other ring's value (sections 3.5 and 13) ─────────────────

test('the other ring\'s value in an open row', () => {
  const lines = (design, language) => ['width', 'thickness', 'profile', 'metal', 'details']
    .map((property) => otherRingLine(design, 0, property, library, language));
  assert.deepEqual(lines(everything, en), [
    'Ring A: 4.0 mm wide', 'Ring A: 1.7 mm thick', 'Ring A: Rounded all round',
    'Ring A: yellow gold, 14 karat', 'Ring A: polished',
  ]);
  assert.deepEqual(lines(everything, nl), [
    'Ring A: 4,0 mm breed', 'Ring A: 1,7 mm dik', 'Ring A: Rondom bol',
    'Ring A: geelgoud, 14 karaat', 'Ring A: gepolijst',
  ]);
  assert.equal(otherRingLine(everything, 1, 'width', library, en), 'Ring B: 5.0 mm wide');
  assert.equal(otherRingLine(everything, 1, 'metal', library, nl), 'Ring B: platina');
});

test('with names: "Sam\'s ring: 4.0 mm wide", "De ring van Sam: 4,0 mm breed" (section 13)', () => {
  const sam = named(pair, 0, 'Sam');
  assert.equal(otherRingLine(sam, 0, 'width', library, en), "Sam's ring: 4.0 mm wide");
  assert.equal(otherRingLine(sam, 0, 'width', library, nl), 'De ring van Sam: 4,0 mm breed');
});

test('a shape that differs in its fine-tuning only says so, not the name both rings have (section 13)', () => {
  assert.equal(otherRingLine(tunedB, 0, 'profile', library, en), 'Ring A: shape fine-tuned differently');
  assert.equal(otherRingLine(tunedB, 1, 'profile', library, nl), 'Ring B: vorm anders verfijnd');
});

test('what a ring has in the three places: edges, middle, surface, and polished only when nothing else is chosen (section 26)', () => {
  const ring = (edges, middle, surface) => ({ edges: { type: edges }, middle: { type: middle }, surface: { type: surface } });
  // Section 26: "it names the choices in the order edges, middle, surface ("Bevel, matte")".
  assert.equal(detailsName(ring('bevel', 'none', 'matte'), library, en, true), 'Bevel, matte');
  assert.equal(detailsName(ring('bevel', 'none', 'matte'), library, en), 'bevel, matte');
  assert.equal(detailsName(ring('none', 'none', 'polished'), library, en, true), 'Polished');
  assert.equal(detailsName(ring('beads', 'groove', 'sandblasted'), library, en, true), 'Beads, groove, sandblasted');
  // The names of section 35. A capital is a name of its own: "IJsmat", not "Ijsmat".
  assert.equal(detailsName(ring('none', 'none', 'ice-matte'), library, nl, true), 'IJsmat');
  assert.equal(detailsName(ring('bevel', 'beads', 'ice-matte'), library, nl, true), 'Schuine rand, rij bolletjes, ijsmat');
  assert.equal(detailsName(ring('none', 'grooves', 'hammered'), library, nl), 'twee groeven, hamerslag');
});

test('the row Details on Each ring names the choices of a ring as the row on Metal does (section 29)', () => {
  // Section 26: "Polished, no extras", and once something is chosen "Bevel, matte".
  let design = own(classic, 'edges', { type: 'bevel', width: 0.8, depth: 0.6 });
  design = own(design, 'surface', { type: 'matte', where: 'between' });
  const texts = (language) => [0, 1].map((index) => detailsText(builtRing(design, index, library), library, language));
  assert.deepEqual(texts(en), ['Polished, no extras', 'Bevel, matte']);
  assert.deepEqual(texts(nl), ["Gepolijst, geen extra's", 'Schuine rand, mat']);
  assert.equal(texts(en)[0], detailsRow(design, library, en).text);
});

test('Done, the open row and the picture for screen readers name all that ring B has in the three places', () => {
  let design = apply(pair, 'setEdges', { edges: { type: 'bevel', width: 0.8, depth: 0.6 } });
  design = own(design, 'edges', { type: 'beads', size: 0.5 });
  design = own(design, 'surface', { type: 'brushed', direction: 'along', where: 'between' });
  assert.equal(doneLines(design, library, en)[1], 'Ring B: 5.0 mm wide · beads, brushed');
  assert.equal(doneLines(design, library, nl)[1], 'Ring B: 5,0 mm breed · bolletjes, geborsteld');
  assert.equal(otherRingLine(design, 0, 'details', library, en), 'Ring A: bevel');
  assert.equal(otherRingLine(design, 1, 'details', library, nl), 'Ring B: bolletjes, geborsteld');
  assert.equal(readerSentence(design, library, en), 'Two rings, rounded all round, 4 mm wide, yellow gold, bevel. Ring B: 5 mm wide, beads, brushed.');
});

test('both rings brushed, each in its own direction: the name alone would not say what differs, so the direction is named too', () => {
  const brushed = (direction) => ({ surface: { type: 'brushed', direction, where: 'between' } });
  let design = apply(classic, 'setSurface', brushed('along'));
  assert.equal(doneLines(own(design, 'surface', { type: 'matte', where: 'between' }), library, en)[1], 'Ring B: matte');
  design = own(design, 'surface', brushed('across').surface);
  // The words of the switch, as section 35 has them: "Along · Across · Slanted".
  assert.equal(otherRingLine(design, 0, 'details', library, en), 'Ring A: brushed, along');
  assert.equal(otherRingLine(design, 1, 'details', library, nl), 'Ring B: geborsteld, overdwars');
  assert.equal(doneLines(design, library, en)[1], 'Ring B: brushed, across');
  assert.equal(readerSentence(design, library, nl), 'Twee ringen, rondom bol, 4 mm breed, geelgoud, geborsteld. Ring B: geborsteld, overdwars.');
  const { text } = onlyLine(design, 'surface', 'choice', library, en);
  assert.equal(text, 'Ring B has its own surface: brushed, across. This changes ring A.');
  // The same direction on both: it is something else that differs, and the direction is no part of it.
  const beads = own(apply(design, 'linkRing', { ring: 1, property: 'surface' }), 'edges', { type: 'beads', size: 0.5 });
  assert.equal(otherRingLine(beads, 1, 'details', library, en), 'Ring B: beads, brushed');
  assert.equal(otherRingLine(beads, 0, 'details', library, en), 'Ring A: brushed');
});

test('wherever a line names the edge of a ring with a step, it is the lowered or the raised edge (section 35)', () => {
  const step = (level, width = 0.8, depth = 0.35) => ({ type: 'step', level, width, depth });
  for (const [level, english, dutch] of [['lowered', 'lowered edge', 'verlaagde rand'], ['raised', 'raised edge', 'verhoogde rand']]) {
    const design = apply(classic, 'setEdges', { edges: step(level) });
    const [English, Dutch] = [english, dutch].map((name) => name[0].toUpperCase() + name.slice(1));
    // The row, the rail, Done, undo, and what a screen reader hears of the picture.
    assert.deepEqual([en, nl].map((words) => detailsRow(design, library, words).text), [English, Dutch]);
    assert.deepEqual([en, nl].map((words) => railLines(design, library, words).details), [English, Dutch]);
    assert.equal(doneLines(design, library, en)[0], `Rounded all round · 4.0 × 1.7 mm · yellow gold, 14 karat · ${english}`);
    assert.equal(doneLines(design, library, nl)[0], `Rondom bol · 4,0 × 1,7 mm · geelgoud, 14 karaat · ${dutch}`);
    assert.equal(readerSentence(design, library, en), `Two rings, rounded all round, 4 mm wide, yellow gold, ${english}.`);
    assert.equal(redoLine({ property: 'edges', ring: null }, design, library, nl, classic), `Opnieuw gedaan: randen ${dutch}`);
    // With another surface beside it.
    assert.equal(detailsRow(apply(design, 'setSurface', { surface: { type: 'matte', where: 'between' } }), library, en).text, `${English}, matte`);
  }
});

test('a lowered and a raised edge beside each other: the name says which is which, and does not say it twice', () => {
  const step = (level, width = 0.8, depth = 0.35) => ({ type: 'step', level, width, depth });
  const design = own(apply(classic, 'setEdges', { edges: step('lowered') }), 'edges', step('raised'));
  assert.equal(otherRingLine(design, 0, 'details', library, en), 'Ring A: lowered edge');
  assert.equal(otherRingLine(design, 1, 'details', library, en), 'Ring B: raised edge');
  assert.equal(otherRingLine(design, 1, 'details', library, nl), 'Ring B: verhoogde rand');
  assert.equal(doneLines(design, library, en)[1], 'Ring B: raised edge');
  assert.equal(readerSentence(design, library, en), 'Two rings, rounded all round, 4 mm wide, yellow gold, lowered edge. Ring B: raised edge.');
  assert.equal(line(design, 'edges', 'choice', nl), 'Ring B heeft eigen randen: verhoogde rand. Dit verandert ring A. Maak ze gelijk');
  // Where the width differs as well it is named, as for every other choice.
  assert.equal(otherRingLine(own(design, 'edges', step('raised', 1.1)), 1, 'details', library, en), 'Ring B: raised edge, 1.1 mm');
  assert.equal(otherRingLine(own(design, 'edges', step('lowered', 1.1)), 1, 'details', library, en), 'Ring B: lowered edge, 1.1 mm');
});

test('two rings with the same choice are told apart by the depth that was asked for on each, as it is built (section 29)', () => {
  const flat = applyAll(classic, ['setProfile', { profile: 'flat' }], ['setWidth', { width: 5 }], ['setThickness', { thickness: 1.8 }]);
  const step = (depth, width = 0.8, level = 'raised') => ({ type: 'step', level, width, depth });
  const design = own(apply(flat, 'setEdges', { edges: step(0.35) }), 'edges', step(0.45));
  assert.equal(otherRingLine(design, 0, 'details', library, en), 'Ring A: raised edge, 0.35 mm deep');
  assert.equal(otherRingLine(design, 1, 'details', library, en), 'Ring B: raised edge, 0.45 mm deep');
  assert.equal(otherRingLine(design, 1, 'details', library, nl), 'Ring B: verhoogde rand, 0,45 mm diep');
  assert.equal(doneLines(design, library, en)[1], 'Ring B: raised edge, 0.45 mm deep');
  assert.equal(line(design, 'edges', 'choice', nl), 'Ring B heeft eigen randen: verhoogde rand, 0,45 mm diep. Dit verandert ring A. Maak ze gelijk');
  assert.equal(railLines(design, library, en).details, 'Raised edge · B differs');
  // With the width beside it, in the order of the sliders; and for a bevel and a groove.
  assert.equal(otherRingLine(own(design, 'edges', step(0.6, 1.1)), 1, 'details', library, en), 'Ring B: raised edge, 1.1 mm, 0.6 mm deep');
  const lines = own(applyAll(flat, ['setEdges', { edges: { type: 'bevel', width: 0.8, depth: 0.6 } }], ['setMiddle', { middle: { type: 'groove', width: 0.5, depth: 0.5, place: 0.33 } }]), 'middle', { type: 'groove', width: 0.5, depth: 0.3, place: 0.5 });
  assert.equal(otherRingLine(lines, 1, 'details', library, en), 'Ring B: bevel, groove, 0.3 mm deep, middle');
  assert.equal(otherRingLine(own(lines, 'edges', { type: 'bevel', width: 0.8, depth: 1 }), 1, 'details', library, nl), 'Ring B: schuine rand, 1,0 mm diep, groef, 0,3 mm diep, midden');
});

test('a depth that only the band makes different is not named, nor one that comes to the same on both (section 29)', () => {
  // Rounded all round, 1.8 mm thick: 4.0 mm wide has room for a raised edge of 0.43 and 5.0 mm for 0.34 (section 28). Both were asked for 0.6.
  const raised = { type: 'step', level: 'raised', width: 0.8, depth: 0.6 };
  const design = own(applyAll(classic, ['setThickness', { thickness: 1.8 }], ['setEdges', { edges: raised }]), 'width', 5);
  const [a, b] = [0, 1].map((index) => builtRing(design, index, library).edges.depth);
  assert.ok(a > b + 0.05, `${a} and ${b}`);
  assert.equal(otherRingLine(design, 1, 'details', library, en), 'Ring B: raised edge');
  assert.equal(doneLines(design, library, en)[1], 'Ring B: 5.0 mm wide');
  assert.equal(railLines(design, library, en).details, 'Raised edge');
  // Another depth asked for on a band that has room for neither: 0.46 on both.
  const same = own(apply(classic, 'setEdges', { edges: { type: 'bevel', width: 0.8, depth: 0.6 } }), 'edges', { type: 'bevel', width: 0.8, depth: 1 });
  assert.equal(otherRingLine(same, 1, 'details', library, en), 'Ring B: bevel');
  assert.equal(doneLines(same, library, en)[1], doneLines(classic, library, en)[1]);
});

test('undo and redo over another depth name the depth they come to, and over the switch only the level', () => {
  const change = { property: 'edges', ring: null };
  const [shallow, deep] = [0.35, 0.6].map((depth) => applyAll(classic, ['setProfile', { profile: 'flat' }], ['setEdges', { edges: { type: 'step', level: 'lowered', width: 0.8, depth } }]));
  assert.equal(undoLine(change, shallow, library, en, deep), 'Undone: edges back to lowered edge, 0.35 mm deep');
  assert.equal(redoLine(change, deep, library, nl, shallow), 'Opnieuw gedaan: randen verlaagde rand, 0,6 mm diep');
  // On Rounded all round a deep edge is built 0.46 deep lowered and 0.36 raised: the depth that was asked for is the same.
  const [lowered, raised] = ['lowered', 'raised'].map((level) => apply(classic, 'setEdges', { edges: { type: 'step', level, width: 0.8, depth: 0.6 } }));
  assert.equal(undoLine(change, lowered, library, en, raised), 'Undone: edges back to lowered edge');
});

test('undo and redo over the switch name the level they come to', () => {
  const step = (level) => ({ type: 'step', level, width: 0.8, depth: 0.35 });
  const [lowered, raised] = ['lowered', 'raised'].map((level) => apply(classic, 'setEdges', { edges: step(level) }));
  const change = { property: 'edges', ring: null };
  assert.equal(undoLine(change, lowered, library, en, raised), 'Undone: edges back to lowered edge');
  assert.equal(undoLine(change, lowered, library, nl, raised), 'Ongedaan gemaakt: randen terug naar verlaagde rand');
  assert.equal(redoLine(change, raised, library, en, lowered), 'Redone: edges raised edge');
  assert.equal(redoLine(change, raised, library, nl, lowered), 'Opnieuw gedaan: randen verhoogde rand');
});

// ── The info button (sections 26 and 35) ────────────────────────────────────

test('the fact about a choice, and nothing for a choice without one', () => {
  assert.equal(factAbout('surface.matte', library, en), 'Daily wear slowly makes matte shinier. A jeweller can make it matte again.');
  assert.equal(factAbout('surface.matte', library, nl), 'Door dagelijks dragen gaat mat langzaam glanzen. Een juwelier kan het weer mat maken.');
  assert.equal(factAbout('width', library, en), '4 mm was the width ordered most at a German ring maker in 2025.');
  // Of the six shapes the table of section 35 has one; no edge and no line in the middle are no choice to tell about.
  assert.deepEqual(library.profiles.filter(({ id }) => factAbout(`shape.${id}`, library, en) !== null).map(({ id }) => id), ['court']);
  for (const id of ['edges.none', 'middle.none', 'shape.nothing-of-the-kind', '', undefined]) assert.equal(factAbout(id, library, en), null);
});

test('the fact about a metal: yellow gold has one for each karat, white gold one for both, rose gold and silver none', () => {
  const facts = Object.fromEntries(library.metals.map(({ id }) => [id, metalFact(id, library, en)]));
  assert.deepEqual(facts, {
    'gold-yellow-14k': 'The stamp inside reads 585: 58.5 % of the metal is pure gold.',
    'gold-yellow-18k': 'The stamp inside reads 750: three quarters of the metal is pure gold.',
    'gold-white-14k': 'On the outside, the coat of rhodium lasts three months to a year.',
    'gold-white-18k': 'On the outside, the coat of rhodium lasts three months to a year.',
    'gold-rose-14k': null,
    'gold-rose-18k': null,
    'platinum-950': 'A scratch in platinum pushes the metal aside. Hardly any is lost.',
    'silver-925': null,
  });
  // The share and the stamp of the sentence are those the app weighs with.
  for (const { id, fineness, karat, family } of library.metals) {
    if (family === 'gold-yellow') assert.ok(facts[id].includes(`reads ${fineness}:`), `${karat} karat`);
  }
});

// ── A shared control that changes ring A only (sections 3.5 and 13) ─────────

const line = (design, property, control, language = en) => {
  const { text, action } = onlyLine(design, property, control, library, language);
  return `${text} ${action}`;
};

test('ring B has its own value: the line says it, and which ring the control changes', () => {
  assert.equal(line(everything, 'width', 'slider'), 'Ring B has its own width: 5.0 mm. This slider changes ring A. Make them the same');
  assert.equal(line(everything, 'width', 'slider', nl), 'Ring B heeft een eigen breedte: 5,0 mm. Deze schuifregelaar verandert ring A. Maak ze gelijk');
  assert.equal(line(everything, 'thickness', 'slider'), 'Ring B has its own thickness: 2.0 mm. This slider changes ring A. Make them the same');
  assert.equal(line(everything, 'profile', 'cards'), 'Ring B has its own shape: Flat. These cards change ring A. Make them the same');
  assert.equal(line(everything, 'profile', 'sliders'), 'Ring B has its own shape: Flat. These sliders change ring A. Make them the same');
  assert.equal(line(tunedB, 'profile', 'cards'), 'Ring B has its own fine-tuning of this shape. These cards change ring A. Make them the same');
  assert.equal(line(everything, 'metal', 'rows'), 'Ring B has its own metal: platinum. These rows change ring A. Make them the same');
  // As section 29 writes it for the edges: "Ring B has its own edges: beads. This changes ring A. Make them the same".
  assert.equal(line(everything, 'surface', 'choice'), 'Ring B has its own surface: matte. This changes ring A. Make them the same');
  assert.equal(line(everything, 'surface', 'choice', nl), 'Ring B heeft een eigen oppervlak: mat. Dit verandert ring A. Maak ze gelijk');
  assert.equal(onlyLine(everything, 'width', 'slider', library, en).differs, true);
});

test('each of the three places names what ring B has there (sections 29 and 35)', () => {
  const beads = own(own(matte, 'edges', { type: 'beads', size: 0.5 }), 'middle', { type: 'grooves', width: 0.5, depth: 0.5 });
  assert.equal(line(beads, 'edges', 'choice'), 'Ring B has its own edges: beads. This changes ring A. Make them the same');
  assert.equal(line(beads, 'edges', 'choice', nl), 'Ring B heeft eigen randen: bolletjes. Dit verandert ring A. Maak ze gelijk');
  assert.equal(line(beads, 'middle', 'choice'), 'Ring B has its own middle: two grooves. This changes ring A. Make them the same');
  assert.equal(line(beads, 'middle', 'choice', nl), 'Ring B heeft een eigen midden: twee groeven. Dit verandert ring A. Maak ze gelijk');
  assert.equal(line(beads, 'surface', 'choice'), 'Both rings have the same surface now. This still changes ring A only. Change both');
  assert.equal(line(matte, 'edges', 'choice'), 'Both rings have the same edges now. This still changes ring A only. Change both');
  assert.equal(line(matte, 'middle', 'choice', nl), 'Beide ringen hebben nu hetzelfde midden. Dit verandert nog steeds alleen ring A. Beide veranderen');
  // The same choice in another size: the size says what is its own.
  const wide = own(apply(matte, 'setEdges', { edges: BEVEL }), 'edges', { type: 'bevel', width: 1.1, depth: 0.6 });
  assert.equal(line(wide, 'edges', 'choice'), 'Ring B has its own edges: bevel, 1.1 mm. This changes ring A. Make them the same');
  // What ring B asked for is its own, also while it has no room for it (section 28).
  assert.equal(line(own(own(classic, 'width', 2), 'edges', { type: 'beads', size: 0.5 }), 'edges', 'choice'),
    'Ring B has its own edges: beads. This changes ring A. Make them the same');
});

test('ring A has come to ring B\'s value: the control still changes ring A only', () => {
  // Ring A is brought to 5.0 mm by hand, so the rings are the same (D84).
  const met = apply(pair, 'overrideRing', { ring: 0, property: 'width', value: 5 });
  assert.equal(line(met, 'width', 'slider'), 'Both rings are 5.0 mm wide now. This slider still changes ring A only. Change both');
  assert.equal(line(met, 'width', 'slider', nl), 'Beide ringen zijn nu 5,0 mm breed. Deze schuifregelaar verandert nog steeds alleen ring A. Beide veranderen');
  assert.equal(onlyLine(met, 'width', 'slider', library, en).differs, false);
  assert.equal(line(classic, 'thickness', 'slider'), 'Both rings are 1.7 mm thick now. This slider still changes ring A only. Change both');
  assert.equal(line(classic, 'profile', 'cards'), 'Both rings have the same shape now. These cards still change ring A only. Change both');
  assert.equal(line(classic, 'metal', 'rows'), 'Both rings are the same metal now. These rows still change ring A only. Change both');
  assert.equal(line(classic, 'surface', 'choice'), 'Both rings have the same surface now. This still changes ring A only. Change both');
  assert.equal(line(classic, 'surface', 'choice', nl), 'Beide ringen hebben nu hetzelfde oppervlak. Dit verandert nog steeds alleen ring A. Beide veranderen');
  // "D102 holds for each place by itself" (section 29): own edges are no own surface.
  assert.equal(onlyLine(own(classic, 'edges', { type: 'bevel', width: 0.8, depth: 0.6 }), 'surface', 'choice', library, en).differs, false);
});

test('with names: "Robin\'s ring has its own width: 5.0 mm. This slider changes Sam\'s ring."', () => {
  const both = named(named(pair, 0, 'Sam'), 1, 'Robin');
  assert.equal(onlyLine(both, 'width', 'slider', library, en).text, "Robin's ring has its own width: 5.0 mm. This slider changes Sam's ring.");
  assert.equal(onlyLine(both, 'width', 'slider', library, nl).text, 'De ring van Robin heeft een eigen breedte: 5,0 mm. Deze schuifregelaar verandert de ring van Sam.');
});

// ── The screen-reader sentence (sections 11 and 13) ─────────────────────────

test('for screen readers: the design, then what ring B has of its own', () => {
  assert.equal(readerSentence(flatPlatinum, library, en),
    'Two rings, rounded all round, 4 mm wide, yellow gold. Ring B: 5 mm wide, flat, platinum.');
  assert.equal(readerSentence(flatPlatinum, library, nl),
    'Twee ringen, rondom bol, 4 mm breed, geelgoud. Ring B: 5 mm breed, vlak, platina.');
  assert.equal(readerSentence(classic, library, en), 'Two rings, rounded all round, 4 mm wide, yellow gold.');
  assert.equal(readerSentence(single, library, en), 'One ring, rounded all round, 4 mm wide, yellow gold.');
  assert.equal(readerSentence(single, library, nl), 'Eén ring, rondom bol, 4 mm breed, geelgoud.');
});

test('for screen readers, the choices of ring A stand after its metal: everything the picture shows is also in words (section 11)', () => {
  assert.equal(readerSentence(matte, library, en), 'Two rings, rounded all round, 4 mm wide, yellow gold, matte.');
  assert.equal(readerSentence(matte, library, nl), 'Twee ringen, rondom bol, 4 mm breed, geelgoud, mat.');
  assert.equal(readerSentence(own(matte, 'surface', { type: 'polished' }), library, en), 'Two rings, rounded all round, 4 mm wide, yellow gold, matte. Ring B: polished.');
  assert.equal(readerSentence(apply(single, 'setSurface', { surface: { type: 'brushed', direction: 'across', where: 'between' } }), library, en),
    'One ring, rounded all round, 4 mm wide, yellow gold, brushed.');
});

test('for screen readers, every own value in the order of the Done line', () => {
  assert.equal(readerSentence(everything, library, en),
    'Two rings, rounded all round, 4 mm wide, yellow gold. Ring B: 5 mm wide, 2 mm thick, flat, platinum, matte.');
  assert.equal(readerSentence(tunedB, library, en),
    'Two rings, rounded all round, 4 mm wide, yellow gold. Ring B: shape fine-tuned differently.');
  const slim = apply(classic, 'startFrom', { design: 'slim' });
  assert.equal(readerSentence(slim, library, nl), 'Twee ringen, rondom bol, 2,5 mm breed, roségoud.');
});

// ── The link dialog (sections 8 and 13) ─────────────────────────────────────

test('the three lines of a card, with two values where the rings differ', () => {
  assert.deepEqual(linkCardLines(flatPlatinum, library, en),
    ['Yellow gold, 14 karat · platinum', '4.0 and 5.0 mm wide', 'Rounded all round · Flat']);
  assert.deepEqual(linkCardLines(flatPlatinum, library, nl),
    ['Geelgoud, 14 karaat · platina', '4,0 en 5,0 mm breed', 'Rondom bol · Vlak']);
  assert.deepEqual(linkCardLines(classic, library, en), ['Yellow gold, 14 karat', '4.0 mm wide', 'Rounded all round']);
  assert.deepEqual(linkCardLines(single, library, nl), ['Geelgoud, 14 karaat', '4,0 mm breed', 'Rondom bol']);
  // A fine-tuning of its own is the same shape on the card.
  assert.equal(linkCardLines(tunedB, library, en)[2], 'Rounded all round');
});

test('the fourth line: whatever else differs', () => {
  const all = ['thickness', 'tuning', 'details', 'sizes', 'names', 'count'];
  assert.equal(alsoLine(all, en), 'also different: thickness, fine-tuning, details, sizes, names, number of rings');
  assert.equal(alsoLine(all, nl), 'ook anders: dikte, verfijning, details, maten, namen, aantal ringen');
  assert.equal(alsoLine(['details', 'sizes'], en), 'also different: details, sizes');
});

// ── Undo and redo (sections 8 and 13) ───────────────────────────────────────

test('undo names the property, the ring when it was one ring\'s, and the value it went back to', () => {
  assert.equal(undoLine({ property: 'width', ring: null }, classic, library, en), 'Undone: width back to 4.0 mm');
  assert.equal(undoLine({ property: 'width', ring: null }, classic, library, nl), 'Ongedaan gemaakt: breedte terug naar 4,0 mm');
  assert.equal(undoLine({ property: 'width', ring: 1 }, pair, library, en), 'Undone: width of ring B back to 5.0 mm');
  assert.equal(undoLine({ property: 'width', ring: 1 }, pair, library, nl), 'Ongedaan gemaakt: breedte van ring B terug naar 5,0 mm');
  // Without a ring, ring A's value: the shared control changed ring A.
  assert.equal(undoLine({ property: 'width', ring: null }, pair, library, en), 'Undone: width back to 4.0 mm');
  assert.equal(undoLine({ property: 'thickness', ring: null }, classic, library, en), 'Undone: thickness back to 1.7 mm');
  assert.equal(undoLine({ property: 'metal', ring: null }, classic, library, en), 'Undone: metal back to yellow gold, 14 karat');
  assert.equal(undoLine({ property: 'surface', ring: 1 }, everything, library, en), 'Undone: surface of ring B back to matte');
  assert.equal(undoLine({ property: 'surface', ring: null }, classic, library, nl), 'Ongedaan gemaakt: oppervlak terug naar gepolijst');
  assert.equal(undoLine({ property: 'profile', ring: 1 }, everything, library, en), 'Undone: shape of ring B back to Flat');
  assert.equal(undoLine({ property: 'size', ring: 1 }, classic, library, en), 'Undone: size of ring B back to 20.0 mm');
});

test('undo and redo of the edges, the middle and the three together', () => {
  const edged = apply(classic, 'setEdges', { edges: { type: 'bevel', width: 0.8, depth: 0.6 } });
  assert.equal(undoLine({ property: 'edges', ring: null }, edged, library, en), 'Undone: edges back to bevel');
  assert.equal(undoLine({ property: 'middle', ring: 1 }, edged, library, en), 'Undone: middle of ring B back to nothing');
  assert.equal(redoLine({ property: 'edges', ring: null }, edged, library, nl), 'Opnieuw gedaan: randen schuine rand');
  // "Match ring A" on the row that holds all three: the line names what the ring has in them.
  const both = own(edged, 'surface', { type: 'matte', where: 'between' });
  assert.equal(undoLine({ property: 'details', ring: 1 }, both, library, en), 'Undone: details of ring B back to bevel, matte');
  assert.equal(undoLine({ property: 'details', ring: 1 }, both, library, nl), 'Ongedaan gemaakt: details van ring B terug naar schuine rand, mat');
});

test('undo and redo of what is set on a detail: the line names the setting that moved, and no other', () => {
  const at = (place, value, design = classic) => apply(design, `set${place[0].toUpperCase()}${place.slice(1)}`, { [place]: value });
  const back = (place, from, to, language = en) => undoLine({ property: place, ring: null }, at(place, to), library, language, at(place, from));
  assert.equal(back('edges', { type: 'bevel', width: 1.1, depth: 0.6 }, BEVEL), 'Undone: edges back to bevel, 0.8 mm');
  assert.equal(back('edges', { type: 'beads', size: 0.45 }, { type: 'beads', size: 0.6 }, nl), 'Ongedaan gemaakt: randen terug naar bolletjes, 0,6 mm');
  const groove = (width, place) => ({ type: 'groove', width, depth: 0.5, place });
  assert.equal(back('middle', groove(0.5, 0.5), groove(0.5, 0.33)), 'Undone: middle back to groove, one third');
  // 0.4 of the 4.0 mm of the Classic pair is 1.6 mm from the left.
  assert.equal(back('middle', groove(0.5, 0.5), groove(0.5, 0.4), nl), 'Ongedaan gemaakt: midden terug naar groef, 1,6 mm van links');
  assert.equal(back('surface', { type: 'brushed', direction: 'across', where: 'between' }, { type: 'brushed', direction: 'along', where: 'between' }),
    'Undone: surface back to brushed, along');
  const edged = at('edges', BEVEL);
  const cover = (where) => at('surface', { type: 'matte', where }, edged);
  assert.equal(undoLine({ property: 'surface', ring: null }, cover('between'), library, nl, cover('all')), 'Ongedaan gemaakt: oppervlak terug naar mat, tussen de randen');
  assert.equal(redoLine({ property: 'surface', ring: null }, cover('all'), library, en, cover('between')), 'Redone: surface matte, all of the outside');
  // Another choice says enough by its name.
  assert.equal(back('edges', BEVEL, { type: 'beads', size: 0.6 }), 'Undone: edges back to beads');
  // One ring of the pair, by what is built there: 2.5 mm less two bevels of 0.8 has room for a groove of 0.3.
  const narrow = own(at('middle', groove(0.8, 0.5), edged), 'width', 2.5);
  const smaller = own(narrow, 'edges', { type: 'bevel', width: 0.5, depth: 0.6 });
  assert.equal(undoLine({ property: 'edges', ring: 1 }, narrow, library, en, smaller), 'Undone: edges of ring B back to bevel, 0.8 mm');
  assert.equal(undoLine({ property: 'middle', ring: 1 }, narrow, library, en, own(narrow, 'middle', { type: 'none' })), 'Undone: middle of ring B back to groove');
});

test('undo: fine-tuning and a name get no value; the number of rings and a whole design', () => {
  assert.equal(undoLine({ property: 'tuning', ring: null }, classic, library, en), 'Undone: fine-tuning is back');
  assert.equal(undoLine({ property: 'tuning', ring: null }, classic, library, nl), 'Ongedaan gemaakt: verfijning is terug');
  assert.equal(undoLine({ property: 'name', ring: 1 }, classic, library, en), 'Undone: the name of ring B is as it was');
  assert.equal(undoLine({ property: 'name', ring: 1 }, classic, library, nl), 'Ongedaan gemaakt: de naam van ring B is weer zoals hij was');
  assert.equal(undoLine({ property: 'count', ring: null }, classic, library, en), 'Undone: ring B is back');
  assert.equal(undoLine({ property: 'count', ring: null }, classic, library, nl), 'Ongedaan gemaakt: ring B is terug');
  assert.equal(undoLine({ property: 'count', ring: null }, single, library, en), 'Undone: one ring again');
  assert.equal(undoLine({ property: 'count', ring: null }, single, library, nl), 'Ongedaan gemaakt: weer één ring');
  assert.equal(undoLine({ property: 'design', ring: null }, classic, library, en), 'Undone: your design is back');
  assert.equal(undoLine({ property: 'design', ring: null }, classic, library, nl), 'Ongedaan gemaakt: je ontwerp is terug');
});

test('undo with a name: the ring in a sentence is "Robin\'s ring"', () => {
  const robin = named(pair, 1, 'Robin');
  assert.equal(undoLine({ property: 'width', ring: 1 }, robin, library, en), "Undone: width of Robin's ring back to 5.0 mm");
  assert.equal(undoLine({ property: 'width', ring: 1 }, robin, library, nl), 'Ongedaan gemaakt: breedte van de ring van Robin terug naar 5,0 mm');
});

test('redo names the property and its new value in the same way', () => {
  const wider = apply(classic, 'setWidth', { width: 4.5 });
  assert.equal(redoLine({ property: 'width', ring: null }, wider, library, en), 'Redone: width 4.5 mm');
  assert.equal(redoLine({ property: 'width', ring: null }, wider, library, nl), 'Opnieuw gedaan: breedte 4,5 mm');
  assert.equal(redoLine({ property: 'width', ring: 1 }, pair, library, en), 'Redone: width of ring B 5.0 mm');
  assert.equal(redoLine({ property: 'width', ring: 1 }, pair, library, nl), 'Opnieuw gedaan: breedte van ring B 5,0 mm');
  assert.equal(redoLine({ property: 'tuning', ring: null }, classic, library, en), 'Redone: fine-tuning');
  assert.equal(redoLine({ property: 'tuning', ring: null }, classic, library, nl), 'Opnieuw gedaan: verfijning');
  assert.equal(redoLine({ property: 'name', ring: 1 }, classic, library, en), 'Redone: the name of ring B');
  assert.equal(redoLine({ property: 'name', ring: 1 }, classic, library, nl), 'Opnieuw gedaan: de naam van ring B');
  assert.equal(redoLine({ property: 'count', ring: null }, single, library, en), 'Redone: one ring');
  assert.equal(redoLine({ property: 'count', ring: null }, single, library, nl), 'Opnieuw gedaan: één ring');
  assert.equal(redoLine({ property: 'count', ring: null }, classic, library, en), 'Redone: a pair');
  assert.equal(redoLine({ property: 'count', ring: null }, classic, library, nl), 'Opnieuw gedaan: een paar');
  assert.equal(redoLine({ property: 'design', ring: null }, classic, library, en), 'Redone: the new design');
  assert.equal(redoLine({ property: 'design', ring: null }, classic, library, nl), 'Opnieuw gedaan: het nieuwe ontwerp');
  assert.equal(redoLine({ property: 'size', ring: 0 }, apply(classic, 'setSize', { ring: 0, diameter: 18.14, method: 'known' }), library, en),
    'Redone: size of ring A 18.14 mm');
});

test('a fine-tuning of one ring names the ring, as a width of one ring does', () => {
  assert.equal(undoLine({ property: 'tuning', ring: 1 }, tunedB, library, en), 'Undone: fine-tuning of ring B is back');
  assert.equal(undoLine({ property: 'tuning', ring: 1 }, tunedB, library, nl), 'Ongedaan gemaakt: verfijning van ring B is terug');
  assert.equal(redoLine({ property: 'tuning', ring: 1 }, tunedB, library, en), 'Redone: fine-tuning of ring B');
  assert.equal(redoLine({ property: 'tuning', ring: 1 }, tunedB, library, nl), 'Opnieuw gedaan: verfijning van ring B');
});

// ── The sentence for the two numbers (sections 3.3 and 13) ──────────────────

const bandOf = (shape, width, thickness, edges = { type: 'none' }) => ({
  profile: standardProfile(library, shape), width, thickness, metal: 'gold-yellow-14k', edges, middle: { type: 'none' }, surface: { type: 'polished' },
});

test('the sentence for width and thickness starts with the numbers', () => {
  assert.equal(feelSentence(bandOf('court', 4, 1.7), library, en),
    '4 mm wide and 1.7 mm thick: a balanced band that feels solid without being heavy.');
  assert.equal(feelSentence(bandOf('court', 4, 1.7), library, nl),
    '4 mm breed en 1,7 mm dik: een ring in balans, stevig zonder zwaar te zijn.');
  // Ridge, 2.5 mm: the suggestion is 1.2 + 0.2 × 2.5 = 1.7, so 1.5 is 0.2 under it: light.
  assert.equal(feelSentence(bandOf('knife-edge', 2.5, 1.5), library, en),
    '2.5 mm wide and 1.5 mm thick: a fine, light band that you hardly feel.');
  // Half-round, 6 mm: the suggestion is 0.9 + 0.25 × 6 = 2.4, so 2.6 is 0.2 over it: solid.
  assert.equal(feelSentence(bandOf('half-round', 6, 2.6), library, en),
    '6 mm wide and 2.6 mm thick: a bold, heavy band that is meant to be seen.');
});

test('under 1.5 mm the warning takes the sentence\'s place', () => {
  assert.equal(feelSentence(bandOf('court', 4, 1.4), library, en), null);
});

test('with a raised edge the sentence for the two numbers starts from 1.8 mm (section 28, D213)', () => {
  const [lowered, raised] = ['lowered', 'raised'].map((level) => ({ type: 'step', level, width: 0.8, depth: 0.35 }));
  const feel = (...band) => feelSentence(bandOf(...band), library, en);
  // Rounded all round, 4.0 mm: the suggestion is 1.7 mm, and with a raised edge 1.8. So 1.9 is solid for the one and balanced for the other.
  assert.match(feel('court', 4, 1.9), /a sturdy band with real weight to it\.$/);
  assert.match(feel('court', 4, 1.9, lowered), /a sturdy band with real weight to it\.$/);
  assert.match(feel('court', 4, 1.9, raised), /^4 mm wide and 1\.9 mm thick: a balanced band/);
  assert.match(feel('court', 4, 1.8, raised), /^4 mm wide and 1\.8 mm thick: a balanced band/);
  // Under it the warning takes the place of the sentence.
  assert.equal(feel('court', 4, 1.7, raised), null);
  assert.notEqual(feel('court', 4, 1.7, lowered), null);
  // With 0.60 asked for that is under 2.0 mm, where there is room for 0.57 (section 28). The suggestion is 2.1 there.
  const deep = { ...raised, depth: 0.6 };
  assert.deepEqual([1.7, 1.8, 1.9].map((thickness) => feel('court', 4, thickness, deep)), [null, null, null]);
  assert.match(feel('court', 4, 2, deep), /^4 mm wide and 2 mm thick: a balanced band/);
  // The warning goes by what is built: a High dome of 1.6 mm has no room for a raised edge (it does from 1.9), so 1.5 counts there. The
  // suggestion goes by what is chosen: 0.9 + 0.25 × 4 = 1.9, and 1.6 is light beside it.
  assert.match(feel('half-round', 4, 1.6, raised), /a light band that sits low on the finger\.$/);
  assert.equal(feel('half-round', 4, 1.4, raised), null);
});

test('the button that makes a band wider or thicker, for both rings or for one', () => {
  const both = named(named(classic, 0, 'Sam'), 1, 'Robin');
  const say = (change, design, words) => makeLine({ property: 'thickness', value: 1.8, ring: null, ...change }, design, words);
  // Section 35, in the panel: "Make it 1.8 mm thick · Maak de ring 1,8 mm dik".
  assert.deepEqual([en, nl].map((words) => say({}, classic, words)), ['Make it 1.8 mm thick', 'Maak de ring 1,8 mm dik']);
  assert.deepEqual([en, nl].map((words) => say({ ring: 0 }, classic, words)), ['Make ring A 1.8 mm thick', 'Maak ring A 1,8 mm dik']);
  assert.equal(say({ ring: 1 }, both, en), "Make Robin's ring 1.8 mm thick");
  assert.equal(say({ property: 'width', value: 3 }, classic, nl), 'Maak de ring 3,0 mm breed');
});

test('the R of a drawing: to 0.1 mm, or to 0.01 where it is under 0.1 (section 3.2)', () => {
  assert.equal(formatRounding(0.2008, en), '0.2');
  assert.equal(formatRounding(0.1, nl), '0,1');
  assert.equal(formatRounding(0.02, en), '0.02');
  assert.equal(formatRounding(0.064, nl), '0,06');
  // What rounds to a tenth is written as one.
  assert.equal(formatRounding(0.0997, en), '0.1');
});

test('the dome, the side and the inside curve: to 0.01 mm, with one decimal where the second is a zero (section 3.2, D145)', () => {
  // A High dome of 4.0 × 2.0 mm: 0.90 × 2 = 1.8 would leave 0.2 of side, so it is held at 2 − 0.25.
  assert.deepEqual(formatParts({ thickness: 2, dome: 1.75, inside: 0 }, en), { dome: '1.75', side: '0.25', inside: '0.0' });
  assert.deepEqual(formatParts({ thickness: 2, dome: 1.75, inside: 0 }, nl), { dome: '1,75', side: '0,25', inside: '0,0' });
  // A ridge of 0.50 × 1.8 = 0.9, and an inside curve of 0.10 × 1.8 = 0.18: 1.8 − 0.9 − 0.18 = 0.72.
  assert.deepEqual(formatParts({ thickness: 1.8, dome: 0.5 * 1.8, inside: 0.1 * 1.8 }, en), { dome: '0.9', side: '0.72', inside: '0.18' });
});

test('the side is written as what the other two, as they are written, leave of the thickness (D145)', () => {
  // A Classic of 4.0 × 1.7 mm: 0.36 × 1.7 = 0.612 and 0.22 × 1.7 = 0.374 are written 0.61 and 0.37.
  // That leaves 1.70 − 0.61 − 0.37 = 0.72. The side itself is 0.714: as 0.71 the three would make 1.69.
  assert.deepEqual(formatParts({ thickness: 1.7, dome: 0.36 * 1.7, inside: 0.22 * 1.7 }, en), { dome: '0.61', side: '0.72', inside: '0.37' });
});

test('under a bevel or a step the side is what that leaves of it, as the two are written (D145)', () => {
  // The same Classic with a step of 0.35 mm: 0.72 − 0.35 = 0.37. The side itself is 0.714 − 0.35 = 0.364.
  assert.equal(formatParts({ thickness: 1.7, dome: 0.36 * 1.7, inside: 0.22 * 1.7, depth: 0.35 }, en).side, '0.37');
  // A D-shape: 0.55 × 1.7 = 0.935 is written 0.94, and a bevel 0.515 deep as 0.52: 1.70 − 0.94 − 0.52 = 0.24.
  assert.equal(formatDiameter(0.515, en), '0.52');
  assert.equal(formatParts({ thickness: 1.7, dome: 0.55 * 1.7, inside: 0, depth: 0.515 }, en).side, '0.24');
});

test('half a hundredth is rounded up, also where a computer comes out a hair under it', () => {
  // 0.35 × 1.5 = 0.525. And 0.22 × 1.5 = 0.33, which leaves 1.50 − 0.53 − 0.33 = 0.64.
  assert.ok(0.35 * 1.5 < 0.525);
  assert.deepEqual(formatParts({ thickness: 1.5, dome: 0.35 * 1.5, inside: 0.22 * 1.5 }, en), { dome: '0.53', side: '0.64', inside: '0.33' });
});

test('the parts add up on every band the app offers, with the sliders of fine-tuning at both ends (D145)', () => {
  const { width, thickness } = library.rules;
  const tenths = ({ min, max }) => Array.from({ length: Math.round((max - min) * 10) + 1 }, (_, k) => (Math.round(min * 10) + k) / 10);
  const shares = (limits) => (limits ? [limits.min, limits.standard, limits.max] : [0]);
  const faults = [];
  let bands = 0;
  for (const shape of library.profiles) {
    for (const dome of shares(shape.dome)) for (const inside of shares(shape.inside)) for (const t of tenths(thickness)) for (const w of tenths(width)) {
      const real = resolveProfile({ profile: { type: shape.id, dome, inside, edge: shape.edge.standard }, width: w, thickness: t, diameter: 17.5 }, library);
      const written = Object.fromEntries(Object.entries(formatParts(real, en)).map(([part, text]) => [part, Number(text)]));
      const off = (part) => Math.abs(written[part] - real[part]);
      const sum = Math.round(100 * written.dome) + Math.round(100 * written.side) + Math.round(100 * written.inside);
      // The two curves are rounded, so half a hundredth off at the most, and the side takes up both.
      const right = sum === Math.round(100 * t) && off('dome') < 0.005001 && off('inside') < 0.005001 && off('side') < 0.010001;
      if (!right) faults.push({ shape: shape.id, w, t, dome, inside, written });
      bands += 1;
    }
  }
  assert.deepEqual(faults.slice(0, 5), []);
  // Three places of each slider: 9 for a court and a ridge, 3 with one curve, 1 for flat. 86 widths, 23 thicknesses.
  assert.equal(bands, (9 + 3 + 3 + 1 + 3 + 9) * 86 * 23);
});

test('a weight: grams to one decimal (section 7)', () => {
  assert.equal(formatGrams(9.6, en), '9.6 g');
  assert.equal(formatGrams(10, nl), '10,0 g');
});

// ── The price details (section 7, and "Price and Done" in section 13) ───────

const PRICES = { version: 1, date: '2026-12-21T06:10:00Z', currency: 'EUR', perGram: { au: 109.47, pd: 27.79, pt: 39.98, ag: 1.284 }, source: 'x' };

/** The Classic pair in these metals: ring A's, and ring B's where it has its own. */
const inMetals = (a, b) => {
  const design = apply(classic, 'setMetal', { metal: a });
  return b ? own(design, 'metal', b) : design;
};

test('worthSentence names what is counted in the rings taken together', () => {
  const rest = " A jeweller's price is higher: it also covers making the rings.";
  const cases = [
    [['gold-yellow-14k'], 'What the gold in your rings is worth today, with 21 % VAT.'],
    // Yellow beside rose, and 14 beside 18 karat, is gold.
    [['gold-yellow-14k', 'gold-rose-18k'], 'What the gold in your rings is worth today, with 21 % VAT.'],
    [['platinum-950'], 'What the platinum in your rings is worth today, with 21 % VAT.'],
    [['silver-925'], 'What the silver in your rings is worth today, with 21 % VAT.'],
    [['gold-white-14k'], 'What the gold and palladium in your rings are worth today, with 21 % VAT.'],
    [['gold-yellow-14k', 'gold-white-18k'], 'What the gold and palladium in your rings are worth today, with 21 % VAT.'],
    // Every other mix is "the metal".
    [['gold-yellow-14k', 'platinum-950'], 'What the metal in your rings is worth today, with 21 % VAT.'],
    [['gold-white-14k', 'platinum-950'], 'What the metal in your rings is worth today, with 21 % VAT.'],
    [['silver-925', 'platinum-950'], 'What the metal in your rings is worth today, with 21 % VAT.'],
  ];
  for (const [metals, sentence] of cases) assert.equal(worthSentence(inMetals(...metals), library, en), sentence + rest, metals.join());
  assert.equal(worthSentence(inMetals('gold-yellow-14k'), library, nl),
    'Wat het goud in jullie ringen vandaag waard is, met 21 % btw. De prijs bij een juwelier is hoger: daar zit ook het maken van de ringen in.');
});

test('worthSentence with one ring', () => {
  assert.equal(worthSentence(single, library, en),
    "What the gold in your ring is worth today, with 21 % VAT. A jeweller's price is higher: it also covers making the ring.");
  assert.equal(worthSentence(single, library, nl),
    'Wat het goud in je ring vandaag waard is, met 21 % btw. De prijs bij een juwelier is hoger: daar zit ook het maken van de ring in.');
});

test('perGramLine gives each counted metal once, in the order gold, palladium, platinum, silver', () => {
  const line = (words, ...metals) => perGramLine(inMetals(...metals), PRICES, library, words);
  assert.equal(line(en, 'gold-yellow-14k'), 'Gold €109.47 per gram before VAT, 21 December 2026.');
  assert.equal(line(nl, 'gold-yellow-14k'), 'Goud € 109,47 per gram zonder btw, 21 december 2026.');
  assert.equal(line(en, 'gold-white-14k'), 'Gold €109.47 and palladium €27.79 per gram before VAT, 21 December 2026.');
  assert.equal(line(en, 'platinum-950'), 'Platinum €39.98 per gram before VAT, 21 December 2026.');
  assert.equal(line(en, 'silver-925'), 'Silver €1.28 per gram before VAT, 21 December 2026.');
  // Ring A's metal does not lead: gold comes before platinum.
  assert.equal(line(en, 'platinum-950', 'gold-yellow-14k'), 'Gold €109.47 and platinum €39.98 per gram before VAT, 21 December 2026.');
  assert.equal(line(en, 'platinum-950', 'gold-white-14k'), 'Gold €109.47, palladium €27.79 and platinum €39.98 per gram before VAT, 21 December 2026.');
  assert.equal(line(nl, 'platinum-950', 'gold-white-14k'), 'Goud € 109,47, palladium € 27,79 en platina € 39,98 per gram zonder btw, 21 december 2026.');
});

test('beside the metal value: the weight is that of the plain ring, and what a lowered edge takes off (section 35, D215)', () => {
  const edge = (level) => ({ edges: { type: 'step', level, width: 0.8, depth: 0.35 } });
  const lines = (design) => [en, nl].map((words) => weightLine(design, library, words));
  const said = [
    'Weight is calculated from the plain ring. A lowered edge 0.35 mm deep takes about 15 % of the gold off a 3 mm band.',
    'Het gewicht is berekend op basis van de gladde ring. Een verlaagde rand van 0,35 mm diep haalt bij een ring van 3 mm ongeveer 15 % van het goud weg.',
  ];
  // Where a ring is built with a shaped detail, whichever it is and on whichever ring; also for one ring.
  assert.deepEqual(lines(apply(classic, 'setEdges', edge('lowered'))), said);
  assert.deepEqual(lines(apply(classic, 'setEdges', edge('raised'))), said);
  assert.deepEqual(lines(own(classic, 'surface', { type: 'sparkle', where: 'between' })), said);
  assert.deepEqual(lines(apply(single, 'setMiddle', { middle: { type: 'groove', width: 0.5, depth: 0.5, place: 0.5 } })), said);
  // It names the metal as the sentence before it does.
  const inMetal = (metal) => weightLine(apply(apply(classic, 'setMetal', { metal }), 'setEdges', edge('lowered')), library, en);
  assert.match(inMetal('platinum-950'), / 15 % of the platinum off /);
  assert.match(inMetal('gold-white-14k'), / 15 % of the gold and palladium off /);
  // Not for plain rings, not for a fine surface, and not where the detail is left off.
  for (const design of [classic, matte, own(apply(classic, 'setWidth', { width: 2 }), 'edges', { type: 'beads', size: 0.5 })]) assert.deepEqual(lines(design), [null, null]);
});

test('a lowered edge does take about 15 % of the metal off a band of 3 mm (section 30)', () => {
  // The start width of 0.8 mm at the suggested thickness, at 17.5 mm: 15 % for Rounded all round, and between 12 and 16 % for the shapes that have room for it.
  const edges = standardDetail(library, 'edges', 'step');
  assert.deepEqual(edges, { type: 'step', level: 'lowered', width: 0.8, depth: 0.35 });
  const share = (shape) => {
    const ring = { ...bandOf(shape, 3, suggestThickness(shape, 3, library)), diameter: 17.5 };
    const lined = pictureRing({ ...ring, edges }, 17.5, library);
    assert.equal(lined.edges.type, 'step', shape);
    return 1 - outlineVolume(linedOutline(lined, 'rest', library), 17.5) / outlineVolume(buildOutline(ring, 'rest', library), 17.5);
  };
  assert.equal(Math.round(100 * share('court')), 15);
  for (const shape of ['court', 'd-shape', 'flat-court', 'flat']) assert.ok(share(shape) > 0.12 && share(shape) < 0.16, `${shape}: ${share(shape)}`);
  for (const words of [en, nl]) assert.match(words['price.weight'], / 3 mm.* 15 %|15 %.* 3 mm/);
});

// ── Whatever stands in the three places ─────────────────────────────────────

test('every sentence can be made for every choice of section 27, in both languages', () => {
  // A link can hold any of them, so none may be without its words anywhere.
  const random = randomSource(35);
  const valueFor = (place) => {
    const choice = random.pick(library.details[place]);
    const value = standardDetail(library, place, choice.id);
    // At its start values, or with each setting at one of its ends or somewhere between two marks.
    if (random.chance(0.5)) for (const key of settingsOf(choice)) value[key] = random.pick(choice[key].options ?? [choice[key].min, choice[key].max, choice[key].start + choice[key].step]);
    return value;
  };
  const step = () => {
    const place = random.pick(PLACES);
    return random.pick([
      () => [{ edges: 'setEdges', middle: 'setMiddle', surface: 'setSurface' }[place], { [place]: valueFor(place) }],
      () => ['overrideRing', { ring: random.below(2), property: place, value: valueFor(place) }],
      () => ['linkRing', { ring: random.below(2), property: random.pick([place, 'details']) }],
      () => ['overrideRing', { ring: random.below(2), property: 'width', value: random.pick([1.5, 2.5, 4, 5]) }],
    ])();
  };
  const said = { en: new Set(), nl: new Set() };
  let design = classic;
  for (let round = 0; round < 1000; round += 1) {
    const [name, args] = step();
    const next = apply(design, name, args);
    const change = changeOf(name, args, design, next);
    const { also } = compareDesigns(design, next);
    const off = [null, 0, 1].flatMap((ring) => leftOffs(next, library, ring)).map((entry) => [entry.advice(), { ...entry, off: true }]);
    for (const [language, words] of [['en', en], ['nl', nl]]) {
      const lines = [
        ...Object.values(railLines(next, library, words)).filter((line) => line !== null), ...doneLines(next, library, words), readerSentence(next, library, words), ...linkCardLines(next, library, words),
        ...ROW_ORDER.flatMap((property) => [0, 1].map((ring) => otherRingLine(next, ring, property, library, words))),
        ...PLACES.map((place) => onlyLine(next, place, 'choice', library, words).text), detailsRow(next, library, words).text,
        ...[undefined, next].map((from) => undoLine(change, design, library, words, from)), ...[undefined, design].map((from) => redoLine(change, next, library, words, from)),
        ...off.flatMap(([advice, about]) => Object.values(roomLine(advice, about, next, library, words))).filter((line) => line !== null),
        ...FILE_KINDS.map((kind) => fileText(next, kind, library, words)),
        ...(also.length ? [alsoLine(also, words)] : []),
      ];
      for (const text of lines) {
        assert.ok(text.length > 0 && !/[{}|]|undefined|null|NaN|\[object/.test(text), `${name}: ${text}`);
        said[language].add(text);
      }
    }
    design = next;
  }
  // The draw came past every choice.
  for (const [language, words] of [['en', en], ['nl', nl]]) {
    const all = [...said[language]].join('\n');
    const names = PLACES.flatMap((place) => library.details[place].flatMap(({ id, level }) => (level?.options ?? ['']).map((one) => [place, id, one].filter(Boolean).join('.'))));
    for (const name of names) assert.ok(all.includes(words[`${name}.inline`]), `${language} ${name}`);
  }
});
