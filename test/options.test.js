// What page 2 of the sheet says (design document, sections 27, 30, 33 and 35): when it is there, the
// rows of its table, which cross-sections it has, and its foot. A sentence is copied from section 35
// where that has one; every size is worked out beside it, from sections 27 and 33.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { NONE, beads, bevel, groove, grooves, raised, step } from './helpers/lines.js';
import { firstDesign } from '../core/design.js';
import { builtRing } from '../core/details.js';
import { fileKinds } from '../core/files.js';
import { standardProfile } from '../core/library.js';
import { applyOperation } from '../core/ops.js';
import { hasOptions, optionFoot, optionRows, optionSections } from '../core/options.js';

const library = loadLibrary();
const [en, nl] = ['en', 'nl'].map((language) => JSON.parse(readFileSync(new URL(`../i18n/${language}.json`, import.meta.url), 'utf8')));

const apply = (design, ...steps) => steps.reduce((now, [name, args]) => applyOperation(now, name, args, library).design, design);
const PROPERTY = { profile: 'Profile', width: 'Width', thickness: 'Thickness', edges: 'Edges', middle: 'Middle', surface: 'Surface' };
/** Steps that give both rings these values. */
const both = (values) => Object.entries(values).map(([key, value]) => [`set${PROPERTY[key]}`, { [key]: value }]);
/** Steps that give one ring values of its own. */
const own = (values, ring = 1) => Object.entries(values).map(([property, value]) => ['overrideRing', { ring, property, value }]);
const flat = { profile: 'flat' };
/** Two Flat bands of 4.0 × 1.7 mm: the outside is one straight line, and the side is all of the thickness. */
const pairOf = (values = {}) => apply(firstDesign(library), ...both({ ...flat, width: 4, thickness: 1.7, ...values }));
const oneOf = (values = {}) => apply(firstDesign(library, 1), ...both({ ...flat, width: 4, thickness: 1.7, ...values }));

const surface = (type, where = 'between', more = {}) => ({ type, ...more, where });
const brushed = (direction, where) => surface('brushed', where, { direction });
const hammered = (size = 1.25, where = 'between') => surface('hammered', where, { size });

// ── When there is a page 2 ──────────────────────────────────────────────────

test('page 2 is there when either ring is built with an edge, a middle, or a surface other than polished and matte', () => {
  for (const [name, values, expected] of [
    ['plain', {}, false],
    ['matte', { surface: surface('matte') }, false],
    ['a bevel', { edges: bevel() }, true],
    ['a bead line', { middle: beads() }, true],
    ['matte with a groove', { middle: groove(), surface: surface('matte') }, true],
    ...['ice-matte', 'sandblasted', 'sparkle'].map((type) => [type, { surface: surface(type) }, true]),
    ['brushed', { surface: brushed('along') }, true],
    ['hammered', { surface: hammered() }, true],
  ]) {
    assert.equal(hasOptions(pairOf(values), library), expected, `both: ${name}`);
    assert.equal(hasOptions(apply(pairOf(), ...own(values)), library), expected, `ring B alone: ${name}`);
    assert.equal(hasOptions(apply(pairOf(), ...own(values, 0)), library), expected, `ring A alone: ${name}`);
    assert.equal(hasOptions(oneOf(values), library), expected, `one ring: ${name}`);
  }
});

test('page 2 goes by what is built: what is left off everywhere has none (section 28)', () => {
  // Beads need a band of 3.0 mm, a bevel one of 2.5, and hammered 1.5 mm of thickness.
  assert.equal(hasOptions(pairOf({ width: 2.9, edges: beads() }), library), false);
  assert.equal(hasOptions(pairOf({ width: 3, edges: beads() }), library), true);
  assert.equal(hasOptions(pairOf({ thickness: 1.4, surface: hammered() }), library), false);
  assert.equal(hasOptions(pairOf({ thickness: 1.5, surface: hammered() }), library), true);
  // Ring A has no room, ring B has.
  assert.equal(hasOptions(apply(pairOf({ width: 2.4, edges: bevel() }), ...own({ width: 4 })), library), true);
});

// ── The table ───────────────────────────────────────────────────────────────

/** The rows as they are read: "Edges, both rings: Bevel, on both edges, polished | 0.8 mm wide, 0.6 mm deep". */
const read = (design, words = en) => optionRows(design, library, words).map(({ label, who, name, term, about, lines }) => (
  `${label}${who && `, ${who}`}: ${[`${name}${term && ` (${term})`}, ${about}`, ...lines].join(' | ')}`));

test('a bevel and matte: the example of sections 30 and 35, in both languages', () => {
  const design = pairOf({ edges: bevel(0.8), surface: surface('matte') });
  assert.deepEqual(read(design), [
    'Edges, both rings: Bevel, on both edges, polished | 0.8 mm wide, 0.6 mm deep',
    'Surface, both rings: Matte, between the edges | the edges, the sides and the inside stay polished',
  ]);
  assert.deepEqual(read(design, nl), [
    'Randen, beide ringen: Schuine rand, op beide randen, gepolijst | 0,8 mm breed, 0,6 mm diep',
    'Oppervlak, beide ringen: Mat, tussen de randen | de randen, de zijkanten en de binnenkant blijven gepolijst',
  ]);
});

test('every choice for the edges and the middle: its name, the term of the trade, where it is and its sizes', () => {
  const row = (values, words) => read(pairOf(values), words)[0].replace(/^[^:]*: /, '');
  const same = (values, english, dutch) => assert.deepEqual([row(values, en), row(values, nl)], [english, dutch]);
  same({ edges: step(1.1) }, 'Lowered edge, on both edges, polished | 1.1 mm wide, 0.35 mm deep', 'Verlaagde rand, op beide randen, gepolijst | 1,1 mm breed, 0,35 mm diep');
  // A raised edge is not deep itself: the outside between the two lies 0.35 lower (section 27).
  same({ edges: raised(0.8) }, 'Raised edge, on both edges, polished | 0.8 mm wide, the outside between them 0.35 mm lower',
    'Verhoogde rand, op beide randen, gepolijst | 0,8 mm breed, de buitenkant ertussen 0,35 mm lager');
  // The channel is half a bead deep, and the row lies 0.17 mm from the side (section 33).
  same({ edges: beads(0.6) }, 'Beads (milgrain), on both edges, polished | 0.6 mm across, in a channel 0.3 mm deep, 0.17 mm from the side',
    'Bolletjes (milgrain), op beide randen, gepolijst | 0,6 mm groot, in een geul van 0,3 mm diep, 0,17 mm van de zijkant');
  same({ middle: beads(0.45) }, 'Bead line (milgrain), in the middle, polished | 0.45 mm across, in a channel 0.23 mm deep',
    'Rij bolletjes (milgrain), in het midden, gepolijst | 0,45 mm groot, in een geul van 0,23 mm diep');
  // As deep as it is wide, at most 0.5.
  same({ middle: groove(0.35) }, 'Groove, in the middle, polished | 0.35 mm wide, 0.35 mm deep', 'Groef, in het midden, gepolijst | 0,35 mm breed, 0,35 mm diep');
  // One third of the outside: 0.33 × 4 = 1.32. Two thirds: 0.67 × 4 = 2.68.
  same({ middle: groove(0.8, 0.33) }, 'Groove, its middle 1.32 mm from the left, polished | 0.8 mm wide, 0.5 mm deep',
    'Groef, het midden op 1,32 mm van links, gepolijst | 0,8 mm breed, 0,5 mm diep');
  same({ middle: groove(0.8, 0.67) }, 'Groove, its middle 2.68 mm from the left, polished | 0.8 mm wide, 0.5 mm deep',
    'Groef, het midden op 2,68 mm van links, gepolijst | 0,8 mm breed, 0,5 mm diep');
  // At 0.22 and 0.78 of the outside: 0.22 × 4 = 0.88 from either side.
  same({ middle: grooves(0.5) }, 'Two grooves, the middle of each 0.88 mm from the side, polished | 0.5 mm wide, 0.5 mm deep',
    'Twee groeven, het midden van elk op 0,88 mm van de zijkant, gepolijst | 0,5 mm breed, 0,5 mm diep');
});

test('a place is measured from the side of the band, also where an edge takes a part of the outside', () => {
  // The free outside of 6.0 mm between two bevels of 0.8 is 4.4: the groove lies at 0.8 + 0.33 × 4.4 = 2.252.
  assert.match(read(pairOf({ width: 6, edges: bevel(0.8), middle: groove(0.5, 0.33) }))[1], /its middle 2\.25 mm from the left/);
  // Beads of 0.5 take 0.17 + 0.25 + 0.95 × 0.5 = 0.895 on either side, and leave 4.21: 0.895 + 0.22 × 4.21 = 1.8212.
  assert.match(read(pairOf({ width: 6, edges: beads(0.5), middle: grooves() }))[1], /the middle of each 1\.82 mm from the side/);
});

test('every surface: the term of the trade, the direction, and the sizes of dents and facets', () => {
  const same = (choice, english, dutch) => assert.deepEqual([en, nl].map((words) => read(pairOf({ surface: choice }), words)), [[english], [dutch]]);
  const [stay, blijven] = ['the sides and the inside stay polished', 'de zijkanten en de binnenkant blijven gepolijst'];
  same(brushed('along'), `Surface, both rings: Brushed, along, all of the outside | ${stay}`, `Oppervlak, beide ringen: Geborsteld, in de lengte, de hele buitenkant | ${blijven}`);
  same(brushed('slanted'), `Surface, both rings: Brushed, slanted, all of the outside | ${stay}`, `Oppervlak, beide ringen: Geborsteld, schuin, de hele buitenkant | ${blijven}`);
  // In Dutch the name is the term.
  same(surface('ice-matte'), `Surface, both rings: Ice matte (ijsmat), all of the outside | ${stay}`, `Oppervlak, beide ringen: IJsmat, de hele buitenkant | ${blijven}`);
  same(surface('sandblasted'), `Surface, both rings: Sandblasted, all of the outside | ${stay}`, `Oppervlak, beide ringen: Gezandstraald, de hele buitenkant | ${blijven}`);
  // Section 27: marks of 1.00 to 1.60 mm, 0.12 mm deep; facets 0.62 mm apart and about 0.17 mm high.
  same(hammered(1.6), `Surface, both rings: Hammered, all of the outside | dents about 1.6 mm across, at most 0.12 mm deep | ${stay}`,
    `Oppervlak, beide ringen: Hamerslag, de hele buitenkant | deukjes van ongeveer 1,6 mm, hooguit 0,12 mm diep | ${blijven}`);
  same(surface('sparkle'), `Surface, both rings: Sparkle (diamond-cut), all of the outside | facets 0.62 mm apart, about 0.17 mm high | ${stay}`,
    `Oppervlak, beide ringen: Fonkeling (diamond-cut), de hele buitenkant | vlakjes om de 0,62 mm, ongeveer 0,17 mm hoog | ${blijven}`);
});

test('where a surface lies beside a line, and what stays polished there (section 27)', () => {
  const said = (values, words = en) => read(pairOf({ width: 6, ...values }), words).at(-1).replace(/^[^:]*: [^,]*, /, '');
  const matte = surface('matte');
  const all = surface('matte', 'all');
  // "A single groove in the middle and a bead line have the surface on both sides."
  assert.equal(said({ middle: groove(), surface: matte }), 'both sides of the line | the groove, the sides and the inside stay polished');
  assert.equal(said({ middle: beads(), surface: matte }, nl), 'beide kanten van de lijn | de rij bolletjes, de zijkanten en de binnenkant blijven gepolijst');
  // "… the strips outside two grooves and the narrower side beside a groove that is off the middle."
  assert.equal(said({ middle: groove(0.5, 0.33), surface: matte }), 'one side of the line | the groove, the narrower strip beside it, the sides and the inside stay polished');
  assert.equal(said({ middle: groove(0.5, 0.67), surface: matte }, nl), 'één kant van de lijn | de groef, de smallere strook ernaast, de zijkanten en de binnenkant blijven gepolijst');
  assert.equal(said({ middle: grooves(), surface: matte }), 'between the grooves | the two grooves, the strips outside them, the sides and the inside stay polished');
  assert.equal(said({ edges: step(), middle: grooves(), surface: matte }, nl),
    'tussen de groeven | de randen, de twee groeven, de stroken erbuiten, de zijkanten en de binnenkant blijven gepolijst');
  assert.equal(said({ edges: bevel(), middle: groove(), surface: matte }), 'between the edges | the edges, the groove, the sides and the inside stay polished');
  // "On 'All of the outside' a fine surface also covers bevels, steps, grooves and every strip … Beads are always bright."
  assert.equal(said({ edges: bevel(), middle: grooves(), surface: all }), 'all of the outside | the sides and the inside stay polished');
  assert.equal(said({ edges: beads(), middle: grooves(), surface: all }), 'between the edges | the edges, the sides and the inside stay polished');
  assert.equal(said({ edges: bevel(), middle: beads(), surface: all }), 'both sides of the line | the bead line, the sides and the inside stay polished');
  // "… hammered and sparkle also cover every strip, but leave bevels, steps and grooves as they are."
  assert.equal(said({ middle: grooves(), surface: surface('sparkle', 'all') }), 'all of the outside | facets 0.62 mm apart, about 0.17 mm high | the two grooves, the sides and the inside stay polished');
});

test('an edge or a line that the surface covers is not called polished', () => {
  const lines = (values, words = en) => read(pairOf({ width: 6, edges: bevel(), middle: groove(), ...values }), words).slice(0, 2).map((text) => text.replace(/ \|.*/, ''));
  assert.deepEqual(lines({ surface: surface('matte', 'all') }), ['Edges, both rings: Bevel, on both edges, matte', 'Middle, both rings: Groove, in the middle, matte']);
  assert.deepEqual(lines({ surface: brushed('across', 'all') }, nl), ['Randen, beide ringen: Schuine rand, op beide randen, geborsteld', 'Midden, beide ringen: Groef, in het midden, geborsteld']);
  assert.deepEqual(lines({ surface: hammered(1, 'all') }), ['Edges, both rings: Bevel, on both edges, polished', 'Middle, both rings: Groove, in the middle, polished']);
});

test('the sizes are those of the ring as it is built, never those that were asked for (section 28)', () => {
  // Between two bevels of 0.5 on 2.5 mm lie 1.5 mm: with 0.3 mm of surface on both sides 0.9 is left for the groove.
  assert.deepEqual(read(pairOf({ width: 2.5, edges: bevel(0.5), middle: groove(1.2) })), [
    'Edges, both rings: Bevel, on both edges, polished | 0.5 mm wide, 0.6 mm deep', 'Middle, both rings: Groove, in the middle, polished | 0.9 mm wide, 0.5 mm deep',
  ]);
  // Under a groove stays 0.8 mm of metal, under a bevel 0.25 mm of side.
  assert.match(read(pairOf({ thickness: 1.2, middle: groove(0.5) }))[0], /0\.5 mm wide, 0\.4 mm deep/);
  assert.match(read(pairOf({ thickness: 0.8, edges: bevel() }))[0], /0\.8 mm wide, 0\.55 mm deep/);
  // What has no room is not in the table: beads on 2.9 mm, hammered on 1.4.
  assert.deepEqual(read(pairOf({ width: 2.9, thickness: 1.4, edges: beads(), middle: groove(), surface: hammered() })), ['Middle, both rings: Groove, in the middle, polished | 0.5 mm wide, 0.5 mm deep']);
});

test('one row for each place that has a detail, and one for each ring where the two differ', () => {
  const heads = (design, words = en) => optionRows(design, library, words).map(({ label, who, name }) => [label, who, name].join(' / '));
  const rich = pairOf({ width: 6, edges: bevel(), middle: groove(), surface: surface('matte') });
  assert.deepEqual(heads(rich), ['Edges / both rings / Bevel', 'Middle / both rings / Groove', 'Surface / both rings / Matte']);
  assert.deepEqual(heads(apply(rich, ...own({ edges: beads(), middle: grooves(), surface: hammered() })), nl), [
    'Randen / Ring A / Schuine rand', 'Randen / Ring B / Bolletjes', 'Midden / Ring A / Groef', 'Midden / Ring B / Twee groeven', 'Oppervlak / Ring A / Mat', 'Oppervlak / Ring B / Hamerslag',
  ]);
  // Beads on one ring only: the other has nothing there to answer about.
  assert.deepEqual(heads(apply(pairOf(), ...own({ edges: beads() }))), ['Edges / Ring B / Beads']);
  assert.deepEqual(heads(apply(pairOf(), ...own({ edges: beads() }, 0))), ['Edges / Ring A / Beads']);
  // One ring has no letter.
  assert.deepEqual(heads(oneOf({ edges: beads(), surface: surface('matte') })), ['Edges /  / Beads', 'Surface /  / Matte']);
});

test('the same choice in another size, or with sizes that follow the width of the band, is a row for each ring', () => {
  const said = (design, place) => optionRows(design, library, en).filter((row) => row.place === place).map(({ who, about, lines }) => [who, about, lines[0]].join(' / '));
  assert.deepEqual(said(apply(pairOf({ edges: bevel(0.8) }), ...own({ edges: bevel(1.1) })), 'edges'),
    ['Ring A / on both edges, polished / 0.8 mm wide, 0.6 mm deep', 'Ring B / on both edges, polished / 1.1 mm wide, 0.6 mm deep']);
  const wider = (values) => apply(pairOf(values), ...own({ width: 6 }));
  // A bevel is the same on both bands. A groove at one third of 6.0 mm lies at 1.98, and one of two at 0.22 × 6 = 1.32.
  assert.deepEqual(said(wider({ edges: bevel() }), 'edges'), ['both rings / on both edges, polished / 0.8 mm wide, 0.6 mm deep']);
  assert.deepEqual(said(wider({ middle: groove() }), 'middle'), ['both rings / in the middle, polished / 0.5 mm wide, 0.5 mm deep']);
  assert.deepEqual(said(wider({ middle: groove(0.5, 0.33) }), 'middle'),
    ['Ring A / its middle 1.32 mm from the left, polished / 0.5 mm wide, 0.5 mm deep', 'Ring B / its middle 1.98 mm from the left, polished / 0.5 mm wide, 0.5 mm deep']);
  assert.deepEqual(said(wider({ middle: grooves() }), 'middle'),
    ['Ring A / the middle of each 0.88 mm from the side, polished / 0.5 mm wide, 0.5 mm deep', 'Ring B / the middle of each 1.32 mm from the side, polished / 0.5 mm wide, 0.5 mm deep']);
  // A lower side leaves room for less of a bevel: 0.8 − 0.25 = 0.55.
  assert.deepEqual(said(apply(pairOf({ edges: bevel() }), ...own({ thickness: 0.8 })), 'edges'),
    ['Ring A / on both edges, polished / 0.8 mm wide, 0.6 mm deep', 'Ring B / on both edges, polished / 0.8 mm wide, 0.55 mm deep']);
  // The same matte lies elsewhere beside beads that only ring B has.
  assert.deepEqual(said(apply(pairOf({ surface: surface('matte') }), ...own({ edges: beads() })), 'surface'), [
    'Ring A / all of the outside / the sides and the inside stay polished', 'Ring B / between the edges / the edges, the sides and the inside stay polished',
  ]);
  // What no eye can see is no difference: without a line "where" says nothing.
  assert.deepEqual(said(apply(pairOf({ surface: brushed('along') }), ...own({ surface: brushed('along', 'all') })), 'surface'), ['both rings / along, all of the outside / the sides and the inside stay polished']);
});

// ── Every combination ───────────────────────────────────────────────────────

const EDGES = [NONE, bevel(0.75), step(0.55), raised(0.7), beads(0.45)];
const MIDDLES = [NONE, groove(0.4), groove(0.65, 0.3), groove(0.3, 0.72), grooves(0.35), beads(0.55)];
const SURFACES = [
  { type: 'polished' }, ...['between', 'all'].flatMap((where) => [surface('matte', where), brushed('across', where), surface('ice-matte', where), surface('sandblasted', where), hammered(1.15, where), surface('sparkle', where)]),
];

/** Every ring of every combination, on two bands of each shape, with what is built of it. */
function* everyRing() {
  for (const { id } of library.profiles) {
    for (const [width, thickness] of [[7.3, 2.6], [3.4, 1.3]]) {
      for (const edges of EDGES) {
        for (const middle of MIDDLES) {
          for (const choice of SURFACES) {
            const design = oneOf({ profile: id, width, thickness, edges, middle, surface: choice });
            yield { design, ring: builtRing(design, 0, library), name: `${id} ${width} × ${thickness}, ${JSON.stringify([edges, middle, choice])}` };
          }
        }
      }
    }
  }
}

/** The parts of the outside from left to right, each with whether its surface is another than polished: section 27, "What stays bright". */
function partsOf({ edges, middle, surface: { type, where } }) {
  const isPattern = ['hammered', 'sparkle'].includes(type);
  const isAll = where === 'all';
  const line = (kind) => type !== 'polished' && isAll && !isPattern && kind !== 'beads';
  const strip = (stays) => type !== 'polished' && (isAll || !stays);
  const off = middle.type === 'groove' ? middle.at[0] : 0;
  const inside = middle.type === 'none' ? [['strip', strip(false)]] : middle.type === 'grooves'
    ? [['outer strip', strip(true)], ['line', line('grooves')], ['strip', strip(false)], ['line', line('grooves')], ['outer strip', strip(true)]]
    : [[off < 0 ? 'narrower strip' : 'strip', strip(off < 0)], ['line', line(middle.type)], [off > 0 ? 'narrower strip' : 'strip', strip(off > 0)]];
  const edge = edges.type === 'none' ? [] : [['edges', line(edges.type)]];
  return [...edge, ...inside, ...edge];
}

test('over every combination the table says what is built, where it lies and what stays polished, in both languages', () => {
  const PARTS = {
    'the edges': 'edges', 'the groove': 'line', 'the two grooves': 'line', 'the bead line': 'line', 'the strips outside them': 'outer strip', 'the narrower strip beside it': 'narrower strip',
  };
  // What each place covers, for a reader who knows nothing but the ring and the words.
  const COVERS = {
    'all of the outside': () => true,
    'between the edges': (part) => part !== 'edges',
    'between the grooves': (part) => part === 'strip',
    'both sides of the line': (part) => part !== 'line',
    'one side of the line': (part) => part === 'strip',
  };
  const near = (text, size, name) => assert.ok(Math.abs(Number(text) - size) <= 0.005 + 1e-9, `${name}: ${text} for ${size}`);
  const figures = (text) => [...text.matchAll(/\d+\.\d+/g)].map(([figure]) => figure);
  const seen = new Set();
  let count = 0;
  for (const { design, ring, name } of everyRing()) {
    const rows = optionRows(design, library, en);
    const row = Object.fromEntries(rows.map((one) => [one.place, one]));
    assert.deepEqual(rows.map(({ place }) => place), ['edges', 'middle', 'surface'].filter((place) => !['none', 'polished'].includes(ring[place].type)), name);
    const parts = partsOf(ring);
    const isCovered = (which) => parts.find(([part]) => part === which)[1];
    const finish = (which) => (isCovered(which) ? en[`surface.${ring.surface.type}.inline`] : 'polished');

    // The edges and the line: every size within the rounding of what is built, and how they are finished.
    for (const [place, which] of [['edges', 'edges'], ['middle', 'line']]) {
      if (!row[place]) continue;
      const { type, size, width, depth, at } = ring[place];
      const { about, lines } = row[place];
      assert.equal(row[place].name, en[[place, type, ring[place].level, 'name'].filter(Boolean).join('.')], name);
      assert.equal(row[place].term, type === 'beads' ? 'milgrain' : '', name);
      assert.ok(about.endsWith(`, ${finish(which)}`), `${name}: ${about}`);
      const sizes = figures(lines.join(' '));
      [size ?? width, depth, ...(place === 'edges' && type === 'beads' ? [0.17] : [])].forEach((value, index) => near(sizes[index], value, name));
      assert.equal(sizes.length, place === 'edges' && type === 'beads' ? 3 : 2, name);
      if (place === 'edges') assert.equal(about, `on both edges, ${finish(which)}`);
      else if (at[0] === 0) assert.equal(about, `in the middle, ${finish(which)}`);
      else near(figures(about)[0], ring.width / 2 + at[0], name);
    }

    // The surface: a reader who goes by the words covers exactly what is covered, and is told of every part that is not.
    if (row.surface) {
      const { type, direction, size } = ring.surface;
      const { about, lines } = row.surface;
      assert.equal(row.surface.term, { 'ice-matte': 'ijsmat', sparkle: 'diamond-cut' }[type] ?? '', name);
      const place = direction ? about.replace('across, ', '') : about;
      assert.equal(direction !== undefined, about.startsWith('across, '), name);
      const [, listed] = /^(.*)the sides and the inside stay polished$/.exec(lines.at(-1));
      const stay = listed.split(', ').filter(Boolean).map((text) => PARTS[text]);
      assert.ok(COVERS[place] && !stay.includes(undefined), `${name}: ${place}, ${listed}`);
      for (const [part, covered] of parts) {
        assert.equal(COVERS[place](part) && !stay.includes(part), covered, `${name}: ${part}, ${place} | ${listed}`);
        assert.equal(stay.includes(part), !covered, `${name}: ${part} is ${covered ? 'covered' : 'polished'}, ${listed}`);
      }
      seen.add(`${place} | ${listed}`);
      if (type === 'hammered') assert.deepEqual(figures(lines[0]).map(Number), [size, 0.12], name);
      if (type === 'sparkle') assert.deepEqual(figures(lines[0]), ['0.62', '0.17'], name);
      assert.equal(lines.length, ['hammered', 'sparkle'].includes(type) ? 2 : 1, name);
    }

    // The Dutch says the same figures, and has a row for a row.
    const dutch = optionRows(design, library, nl);
    const all = (list) => list.map(({ about, lines }) => figures([about, ...lines].join(' ').replace(/(\d),(\d)/g, '$1.$2')));
    assert.deepEqual(all(dutch), all(rows), name);
    count += 1;
  }
  assert.equal(count, 6 * 2 * 5 * 6 * 13);
  assert.ok(seen.size >= 12, `${seen.size} ways to lie`);
});

// ── The cross-sections ──────────────────────────────────────────────────────

test('a cross-section only for an edge or a middle, and twice where the rings differ in those', () => {
  const drawn = (design) => optionSections(design, library);
  const wide = (values) => pairOf({ width: 6, ...values });
  assert.deepEqual(drawn(wide({})), []);
  assert.deepEqual(drawn(wide({ surface: surface('sparkle') })), []);
  assert.deepEqual(drawn(wide({ edges: bevel() })), [{ ring: 0, both: true }]);
  assert.deepEqual(drawn(wide({ edges: bevel(), middle: grooves() })), [{ ring: 0, both: true }]);
  assert.deepEqual(drawn(apply(wide({ edges: bevel() }), ...own({ edges: beads() }))), [{ ring: 0, both: false }, { ring: 1, both: false }]);
  assert.deepEqual(drawn(apply(wide({ edges: bevel(), middle: groove() }), ...own({ middle: grooves() }))), [{ ring: 0, both: false }, { ring: 1, both: false }]);
  // The ring that has nothing there is drawn on page 1 as it is.
  assert.deepEqual(drawn(apply(wide({}), ...own({ middle: groove() }))), [{ ring: 1, both: false }]);
  assert.deepEqual(drawn(apply(wide({}), ...own({ middle: groove() }, 0))), [{ ring: 0, both: false }]);
  assert.deepEqual(drawn(oneOf({ edges: step() })), [{ ring: 0, both: false }]);
  assert.deepEqual(drawn(oneOf({ surface: hammered() })), []);
});

test('the same details on another band are another cross-section: a goldsmith has to be able to make both rings', () => {
  // A step by itself is as wide and as deep on each of these bands; what a groove leaves under it is not the same.
  for (const details of [{ edges: step() }, { edges: bevel(), middle: groove() }]) {
    const drawn = (values) => optionSections(apply(pairOf({ width: 6, ...details }), ...own(values)), library).length;
    assert.equal(drawn({ width: 5 }), 2);
    assert.equal(drawn({ thickness: 1.9 }), 2);
    assert.equal(drawn({ profile: standardProfile(library, 'court') }), 2);
    // Another metal, size or surface does not change it.
    assert.equal(drawn({ metal: 'platinum-950' }), 1);
    assert.equal(drawn({ surface: surface('matte') }), 1);
  }
  assert.deepEqual(optionSections(apply(pairOf({ edges: bevel() }), ['setSize', { ring: 1, diameter: 22, method: 'known' }]), library), [{ ring: 0, both: true }]);
  // What is left off on one of the two is not on its drawing: beads on 2.9 mm.
  assert.deepEqual(optionSections(apply(pairOf({ edges: beads() }), ...own({ width: 2.9 })), library), [{ ring: 0, both: false }]);
});

// ── The foot ────────────────────────────────────────────────────────────────

const foot = (design, words = en) => optionFoot(design, library, words);
const THREE = 'Three 3D files for each ring: "as-designed" has every edge, groove, bead and facet; "plain" is the band of page 1; "for-wax" is for casting, with 0.1 mm extra on the outside and the sides, and no allowance for shrinkage.';
const WEIGHT = 'Weight and metal value on page 1 are for the plain bands.';
const DRIE = 'Drie 3D-bestanden voor elke ring: "as-designed" heeft elke rand, elke groef, elk bolletje en elk vlakje; "plain" is de ring van pagina 1; "for-wax" is om te gieten, met 0,1 mm extra aan de buitenkant en de zijkanten en zonder krimptoeslag.';
const GEWICHT = 'Gewicht en metaalwaarde op pagina 1 horen bij de gladde ringen.';

test('the foot of section 35, word for word, for a pair with a detail that has a shape', () => {
  for (const design of [pairOf({ edges: bevel() }), pairOf({ middle: groove(), surface: surface('matte') }), apply(pairOf(), ...own({ edges: beads() }))]) {
    assert.equal(foot(design), `${THREE} ${WEIGHT}`);
    assert.equal(foot(design, nl), `${DRIE} ${GEWICHT}`);
  }
});

test('the foot names two files where there is none as designed: a fine surface is in no file', () => {
  const design = apply(pairOf(), ...own({ surface: brushed('along') }));
  assert.deepEqual(fileKinds(design, library), ['plain', 'for-wax']);
  assert.equal(foot(design), `Two 3D files for each ring: "plain" is the band of page 1; "for-wax" is for casting, with 0.1 mm extra on the outside and the sides, and no allowance for shrinkage. ${WEIGHT}`);
  assert.equal(foot(design, nl), `Twee 3D-bestanden voor elke ring: "plain" is de ring van pagina 1; "for-wax" is om te gieten, met 0,1 mm extra aan de buitenkant en de zijkanten en zonder krimptoeslag. ${GEWICHT}`);
});

test('the foot tells who casts from "for-wax" that dents and facets are not in it (D151, D153)', () => {
  const DENTS = 'The dents are hammered into the finished ring, so they are not in "for-wax".';
  const FACETS = 'Sparkle is cut into the finished ring, so it is not in "for-wax".';
  assert.equal(foot(pairOf({ surface: hammered() })), `${THREE} ${DENTS} ${WEIGHT}`);
  assert.equal(foot(pairOf({ surface: hammered() }), nl), `${DRIE} De deukjes worden in de afgewerkte ring gehamerd en zitten dus niet in "for-wax". ${GEWICHT}`);
  assert.equal(foot(pairOf({ surface: surface('sparkle') })), `${THREE} ${FACETS} ${WEIGHT}`);
  assert.equal(foot(pairOf({ surface: surface('sparkle') }), nl), `${DRIE} Fonkeling wordt in de afgewerkte ring geslepen en zit dus niet in "for-wax". ${GEWICHT}`);
  // One of each, in the order of the rings; and never about what is left off.
  assert.equal(foot(apply(pairOf({ surface: surface('sparkle') }), ...own({ surface: hammered() }))), `${THREE} ${FACETS} ${DENTS} ${WEIGHT}`);
  assert.equal(foot(pairOf({ thickness: 1.4, edges: bevel(), surface: hammered() })), `${THREE} ${WEIGHT}`);
});

test('the foot of one ring', () => {
  assert.equal(foot(oneOf({ edges: bevel() })), `${THREE.replace('for each ring', 'of the ring')} Weight and metal value on page 1 are for the plain band.`);
  assert.equal(foot(oneOf({ edges: bevel() }), nl), `${DRIE.replace('voor elke ring', 'van de ring')} Gewicht en metaalwaarde op pagina 1 horen bij de gladde ring.`);
  assert.match(foot(oneOf({ surface: brushed('along') })), /^Two 3D files of the ring: "plain" is the band of page 1; "for-wax"/);
  assert.match(foot(oneOf({ surface: brushed('along') }), nl), /^Twee 3D-bestanden van de ring: "plain" is de ring van pagina 1; "for-wax"/);
});
