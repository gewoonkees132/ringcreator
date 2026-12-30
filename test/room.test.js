// What the couple is told about a detail that has no room (design document, section 28 "What the
// couple sees" and section 35 "What fits"): the sentence, its one button, and the ring both are
// about. The sentences are those of section 35; for the choices it gives no example of, they are
// the same ones with the name of that choice. The bands are worked out beside each test.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { randomSource } from './helpers/random.js';
import { firstDesign, ringDesign, writeDesign } from '../core/design.js';
import { adviceOn, builtRing, leftOffs, makeRoom } from '../core/details.js';
import { detailsRow, doneLines, onlyLine, otherRingLine, railLines, readerSentence, roomLine, undoLine } from '../core/describe.js';
import { PLACES, PLAIN, standardDetail, standardProfile } from '../core/library.js';
import { applyOperation } from '../core/ops.js';
import { createStore } from '../store/store.js';
import { operationFor, roomSteps } from '../ui/hand.js';

const library = loadLibrary();
const [en, nl] = ['en', 'nl'].map((language) => JSON.parse(readFileSync(new URL(`../i18n/${language}.json`, import.meta.url), 'utf8')));
const SHAPES = library.profiles.map(({ id }) => id);

const beads = (size = 0.5) => ({ type: 'beads', size });
const bevel = (width = 0.8, depth = 0.6) => ({ type: 'bevel', width, depth });
const step = (width = 0.8, level = 'lowered', depth = 0.35) => ({ type: 'step', level, width, depth });
const groove = (width = 0.5, place = 0.5, depth = 0.5) => ({ type: 'groove', width, depth, place });
const grooves = (width = 0.5, depth = 0.5) => ({ type: 'grooves', width, depth });
const hammered = { type: 'hammered', size: 1.25, where: 'between' };
const sparkle = { type: 'sparkle', where: 'between' };

const apply = (design, ...steps) => steps.reduce((now, [name, args]) => applyOperation(now, name, args, library).design, design);
const own = (design, ring, property, value) => apply(design, ['overrideRing', { ring, property, value }]);
/** A pair of one shape and width. Without a thickness it follows; with one it is set by hand. */
const pairOf = (shape, width, thickness, details = {}, count = 2) => {
  let design = apply(firstDesign(library, count), ['setProfile', { profile: shape }], ['setWidth', { width }]);
  if (thickness !== undefined) design = apply(design, ['setThickness', { thickness: 3 }], ['setThickness', { thickness }]);
  for (const [place, value] of Object.entries(details)) design = apply(design, [`set${place[0].toUpperCase()}${place.slice(1)}`, { [place]: value }]);
  return design;
};
const built = (design, index) => builtRing(design, index, library);

/** How far an arc through both ends of a band and its middle, which stands `height` higher, has come down at x. */
const onArc = (width, height, x) => { const radius = ((width / 2) ** 2 + height ** 2) / (2 * height); return radius - Math.sqrt(radius ** 2 - x ** 2); };
const near = (value, expected) => assert.ok(Math.abs(value - expected) < 0.006, `${value}, not ${expected}`);

/** What a card says that does not fit: the sentence and the button, as one text. With a `level` it is the switch under the card that speaks. */
const says = (design, ring, place, value, words = en, level = undefined) => {
  const advice = adviceOn(design, ring, place, value, library);
  if (!advice) return null;
  const { text, action } = roomLine(advice, { place, type: value.type, level }, design, library, words);
  return action === null ? text : `${text} [${action}]`;
};
/** The notes about what is left off, on both rings or on one. */
const notes = (design, words = en, ring = null) => leftOffs(design, library, ring).map((entry) => {
  const { text, action } = roomLine(entry.advice(), { ...entry, off: true }, design, library, words);
  return action === null ? text : `${text} [${action}]`;
});

// ── A card that does not fit ────────────────────────────────────────────────

test('a choice that fits has nothing to say', () => {
  assert.equal(says(pairOf('court', 4), null, 'edges', beads()), null);
  assert.equal(says(pairOf('court', 4), 1, 'middle', groove()), null);
  assert.equal(says(pairOf('knife-edge', 1.5, 0.8), null, 'surface', { type: 'matte', where: 'between' }), null);
});

test('copied from section 35: the reason and its button', () => {
  const both = (design, place, value, english, dutch) => {
    assert.equal(says(design, null, place, value), english);
    assert.equal(says(design, null, place, value, nl), dutch);
  };
  both(pairOf('court', 2.5), 'edges', beads(),
    'Beads need a band of at least 3.0 mm. [Make it 3.0 mm wide]',
    'Voor bolletjes moet de ring minstens 3,0 mm breed zijn. [Maak de ring 3,0 mm breed]');
  both(pairOf('court', 4, 1.2), 'surface', hammered,
    'Hammered needs a band of at least 1.5 mm thick. [Make it 1.5 mm thick]',
    'Voor hamerslag moet de ring minstens 1,5 mm dik zijn. [Maak de ring 1,5 mm dik]');
  // Bevels of 0.85 leave 0.8 of 2.5 mm; the smallest groove needs 0.9.
  both(pairOf('flat', 2.5, undefined, { edges: bevel(0.85) }), 'middle', groove(),
    'There is no room left between the edges. [Make it 3.0 mm wide]',
    'Tussen de randen is geen plaats meer. [Maak de ring 3,0 mm breed]');
  both(pairOf('half-round', 6), 'edges', beads(),
    'This shape has too little straight side for beads. [Choose another shape]',
    'Deze vorm heeft te weinig rechte zijkant voor bolletjes. [Kies een andere vorm]');
  both(pairOf('knife-edge', 4), 'middle', groove(),
    'The ridge leaves no room for a line in the middle. [Choose another shape]',
    'De rug laat in het midden geen plaats voor een lijn. [Kies een andere vorm]');
});

test('the same sentence for the other choices, one or several of them', () => {
  const narrow = [
    ['edges', bevel(), 'A bevel needs a band of at least 2.5 mm.', 'Voor een schuine rand moet de ring minstens 2,5 mm breed zijn.'],
    ['edges', step(), 'A step needs a band of at least 2.5 mm.', 'Voor een getrapte rand moet de ring minstens 2,5 mm breed zijn.'],
    ['middle', groove(), 'A groove needs a band of at least 2.5 mm.', 'Voor een groef moet de ring minstens 2,5 mm breed zijn.'],
    ['middle', grooves(), 'Two grooves need a band of at least 4.0 mm.', 'Voor twee groeven moet de ring minstens 4,0 mm breed zijn.'],
    ['middle', beads(), 'A bead line needs a band of at least 4.0 mm.', 'Voor een rij bolletjes moet de ring minstens 4,0 mm breed zijn.'],
  ];
  for (const [place, value, english, dutch] of narrow) {
    assert.ok(says(pairOf('flat', 2), null, place, value).startsWith(`${english} [`), `${place} ${value.type}`);
    assert.ok(says(pairOf('flat', 2), null, place, value, nl).startsWith(`${dutch} [`), `${place} ${value.type}`);
  }
  // 0.8 mm under a groove of 0.3 takes 1.1 mm.
  assert.equal(says(pairOf('flat', 5, 0.8), null, 'middle', groove()), 'A groove needs a band of at least 1.1 mm thick. [Make it 1.1 mm thick]');
  assert.equal(says(pairOf('flat', 5, 0.8), null, 'middle', groove(), nl), 'Voor een groef moet de ring minstens 1,1 mm dik zijn. [Maak de ring 1,1 mm dik]');
  // Sparkle has no article either, as Hammered.
  assert.equal(says(pairOf('flat', 5, 1), null, 'surface', { type: 'sparkle', where: 'between' }), 'Sparkle needs a band of at least 1.5 mm thick. [Make it 1.5 mm thick]');
});

test('too thin for a raised edge: the sentence and the button have the thickness it needs, and the note about one that is lost too', () => {
  // Section 35: "A raised edge needs a band of at least 1.1 mm thick. Make it 1.1 mm thick"
  const raised = step(0.8, 'raised');
  assert.equal(says(pairOf('flat', 5, 1), null, 'edges', raised, en, 'raised'), 'A raised edge needs a band of at least 1.1 mm thick. [Make it 1.1 mm thick]');
  assert.equal(says(pairOf('flat', 5, 1), null, 'edges', raised, nl, 'raised'), 'Voor een verhoogde rand moet de ring minstens 1,1 mm dik zijn. [Maak de ring 1,1 mm dik]');
  assert.deepEqual(notes(pairOf('flat', 5, 1, { edges: raised })),
    ['The raised edge is left off: this band is too thin for it. It comes back from a thickness of 1.1 mm. [Make it 1.1 mm thick]']);
  assert.deepEqual(notes(pairOf('flat', 5, 1, { edges: raised }), nl),
    ['De verhoogde rand is weggelaten: deze ring is er te dun voor. Vanaf een dikte van 1,1 mm komt die terug. [Maak de ring 1,1 mm dik]']);
  // Rounded all round, 4.0 mm wide, needs 1.7 mm (see the limits of section 28 in test/details.test.js).
  assert.match(says(pairOf('court', 4, 1.6), 1, 'edges', raised), / 1\.7 mm thick\. \[Make [^\]]* 1\.7 mm thick\]$/);
});

test('hammered and sparkle between raised edges: the thickness they need, on the card and in the note about one that is lost (D218)', () => {
  // Rounded all round, 4.0 mm wide: hammered from 1.9 mm thick and sparkle from 2.2 (section 28).
  const raised = { edges: step(0.8, 'raised') };
  assert.equal(says(pairOf('court', 4, 1.8, raised), null, 'surface', hammered), 'Hammered needs a band of at least 1.9 mm thick. [Make it 1.9 mm thick]');
  assert.equal(says(pairOf('court', 4, 1.8, raised), null, 'surface', sparkle, nl), 'Voor fonkeling moet de ring minstens 2,2 mm dik zijn. [Maak de ring 2,2 mm dik]');
  // Raised edges that come to a surface go first. What they cost is said, with the button that brings it back.
  for (const [surface, english, dutch] of [
    [hammered, 'Hammered is left off: this band is too thin for it. It comes back from a thickness of 1.9 mm. [Make it 1.9 mm thick]', 'Hamerslag is weggelaten: deze ring is er te dun voor. Vanaf 1,9 mm dik komt dat terug. [Maak de ring 1,9 mm dik]'],
    [sparkle, 'Sparkle is left off: this band is too thin for it. It comes back from a thickness of 2.2 mm. [Make it 2.2 mm thick]', null],
  ]) {
    const design = pairOf('court', 4, 1.8, { surface });
    assert.equal(says(design, null, 'edges', raised.edges), null);
    const chosen = apply(design, ['setEdges', raised]);
    assert.deepEqual(notes(chosen), [english]);
    if (dutch) assert.match(notes(chosen, nl)[0], /1,9 mm.*\[Maak de ring 1,9 mm dik\]$/);
  }
  // On Each ring, for ring B alone.
  const onB = own(pairOf('court', 4, 1.8, { surface: hammered }), 1, 'edges', raised.edges);
  assert.deepEqual(notes(onB, en, 0), []);
  assert.match(notes(onB, en, 1)[0], /1\.9 mm\. \[Make ring B 1\.9 mm thick\]$/);
});

test('too thin, and only a narrower band helps: the sentence says too thin, and the button has the width', () => {
  // A Ridge of 3.0 mm, as thick as a band can be, with raised edges of 0.35. Sparkle needs 0.35 + 0.3 + 0.8 = 1.45 mm half a millimetre from the
  // side. The slopes run to 3.02, from a side of 0.42 + 0.72 = 1.14, and the inside curve is 0.42 high. At 4.0 mm wide that leaves
  // 1.14 + 1.88 × 0.25 − 0.232 = 1.378, at 3.5 mm 1.14 + 1.88 × 0.286 − 0.208 = 1.469.
  // Set by hand: the suggestion for 10.0 mm is 3.0 too, and a thickness that follows gets less on a narrower band.
  const ridge = (width, details = {}) => apply(pairOf('knife-edge', width, 2.9, details), ['setThickness', { thickness: 3 }]);
  const raised = step(0.8, 'raised');
  assert.equal(says(ridge(4, { edges: raised }), null, 'surface', sparkle), 'This band is too thin for sparkle. [Make it 3.5 mm wide]');
  assert.equal(notes(ridge(4, { edges: raised, surface: sparkle }))[0], 'Sparkle is left off: this band is too thin for it. [Make it 3.5 mm wide]');
  // The raised step itself needs 0.3 + 0.8 mm there. At 10.0 mm wide it has 1.14 + 1.88 × 0.1 − 0.340 = 0.988, at 7.5 mm 1.076 and at 7.0 mm 1.101.
  assert.match(says(ridge(10), null, 'edges', raised), /^This band is too thin for [^\d]*\. \[Make it 7\.0 mm wide\]$/);
  assert.match(notes(ridge(10, { edges: raised }))[0], / left off: this band is too thin for it\. \[Make it 7\.0 mm wide\]$/);
});

test('no figure where the band has it already: 1.5 mm is not what sparkle lacks between raised edges on a thicker one', () => {
  // A High dome of 8.0 × 2.9 mm that follows, its dome at 0.75 of the thickness. Half a millimetre from the side it has come down 1.53, which leaves
  // 1.37 mm, and sparkle needs 0.35 + 0.3 + 0.8 = 1.45. At 3.0 mm, the end of the slider, that is 1.43; and a narrower band gets thinner with it.
  const design = apply(pairOf('half-round', 8), ['tuneProfile', { dome: 0.75 }], ['setEdges', { edges: step(0.8, 'raised') }]);
  assert.equal(design.base.thickness, 2.9);
  near(2.9 - onArc(8, 0.75 * 2.9, 3.5), 1.37);
  near(3 - onArc(8, 0.75 * 3, 3.5), 1.43);
  assert.equal(built(design, 0).edges.type, 'step');
  assert.equal(says(design, null, 'surface', sparkle), 'This band is too thin for sparkle. [Choose another shape]');
  assert.equal(says(design, null, 'surface', sparkle, nl), 'Deze ring is te dun voor fonkeling. [Kies een andere vorm]');
  assert.equal(notes(apply(design, ['setSurface', { surface: sparkle }]))[0], 'Sparkle is left off: this band is too thin for it. [Choose another shape]');
});

test('too little side: thicker helps, or a narrower band, and the button says which', () => {
  // A Ridge of 4.0 mm has 0.24 of its thickness as side: 0.6 takes 2.5 mm.
  assert.equal(says(pairOf('knife-edge', 4), null, 'edges', bevel()), 'This shape has too little straight side for a bevel. [Make it 2.5 mm thick]');
  assert.equal(says(pairOf('knife-edge', 4), null, 'edges', step(), nl), 'Deze vorm heeft te weinig rechte zijkant voor een getrapte rand. [Maak de ring 2,5 mm dik]');
  // A High dome of 6.0 × 2.4 mm by hand: at 3.5 mm the dome is 1.75 high and leaves 0.65.
  assert.equal(says(pairOf('half-round', 6, 2.4), null, 'edges', beads()), 'This shape has too little straight side for beads. [Make it 3.5 mm wide]');
});

test('no button where none helps, and the shape is what is said where it is the shape', () => {
  // 2.0 × 1.0 mm by hand is too narrow and too thin for a groove, in every shape: one change does not mend it.
  assert.equal(says(pairOf('flat', 2, 1), null, 'middle', groove()), 'A groove needs a band of at least 2.5 mm.');
  assert.equal(says(pairOf('flat', 2, 1), null, 'middle', groove(), nl), 'Voor een groef moet de ring minstens 2,5 mm breed zijn.');
  assert.equal(says(pairOf('knife-edge', 2, 1), null, 'middle', groove()), 'The ridge leaves no room for a line in the middle.');
  // A High dome of 2.5 × 2.0 mm has 0.75 of side and is too narrow for beads; at 3.0 mm the dome is 1.5 high and leaves 0.5. Rounded
  // outside keeps 0.9 at 3.0 mm, so it is the shape that stands in the way.
  assert.equal(says(pairOf('half-round', 2.5, 2), null, 'edges', beads()), 'This shape has too little straight side for beads. [Choose another shape]');
});

test('the sentence speaks of the measure the button changes, and has no figure where none is true (sections 28 and 35)', () => {
  // Classic, 4.0 × 1.4 mm by hand, with large beads along the edges. Its side is 0.42 of the thickness: 0.588 mm, so the beads are left off.
  // Two grooves lie 1.12 mm from the middle, where both curves have taken too much of the metal. At 1.5 mm the beads are back and leave
  // 4.0 - 2 × 1.04 = 1.92 mm, and a groove of 0.3 has 0.272 beside it: too little. So only a wider band helps.
  const [wider, neither] = [1.4, 1.2].map((thickness) => pairOf('court', 4, thickness, { edges: beads(0.6) }));
  assert.equal(says(wider, null, 'middle', grooves()), 'Two grooves need a band of at least 6.0 mm. [Make it 6.0 mm wide]');
  assert.equal(says(wider, null, 'middle', grooves(), nl), 'Voor twee groeven moet de ring minstens 6,0 mm breed zijn. [Maak de ring 6,0 mm breed]');
  // At 1.2 mm no width helps either, and 3.0 mm, the end of the slider, is no figure for it.
  assert.equal(says(neither, null, 'middle', grooves()), 'This band is too thin for two grooves. [Choose another shape]');
  assert.equal(says(neither, null, 'middle', grooves(), nl), 'Deze ring is te dun voor twee groeven. [Kies een andere vorm]');
  // The same two bands with the grooves asked for already.
  const [lost, gone] = [wider, neither].map((design) => apply(design, ['setMiddle', { middle: grooves() }]));
  assert.equal(notes(lost)[1], 'The two grooves are left off: this band is too narrow for them. They come back from 6.0 mm. [Make it 6.0 mm wide]');
  assert.equal(notes(lost, nl)[1], 'De twee groeven zijn weggelaten: deze ring is er te smal voor. Vanaf 6,0 mm komen ze terug. [Maak de ring 6,0 mm breed]');
  assert.equal(notes(gone)[1], 'The two grooves are left off: this band is too thin for them. [Choose another shape]');
  // Hammered has a thickness of its own in the table of section 28, so that figure stands also where no button gives it.
  assert.equal(says(pairOf('court', 3, 1.4, { edges: bevel(1.1), middle: groove() }), null, 'surface', hammered), 'Hammered needs a band of at least 1.5 mm thick. [Choose another shape]');
});

test('every figure in a sentence is true: on every shape, width and thickness (section 28)', () => {
  // The limits of section 28: the width or the thickness a choice needs, whatever else is on the band.
  const OWN = { groove: ['wide', 2.5], grooves: ['wide', 4], hammered: ['thick', 1.5], sparkle: ['thick', 1.5], step: ['wide', 2.5] };
  const NAMES = { groove: 'A groove needs', grooves: 'Two grooves need', hammered: 'Hammered needs', sparkle: 'Sparkle needs', step: 'A step needs' };
  // What can stand in the way of a line or a pattern once the band has another size.
  const asked = [[{ edges: beads(0.6) }, 'middle', grooves()], [{ edges: bevel(1.1) }, 'middle', groove()], [{ edges: bevel(1.1) }, 'middle', grooves()], [{ edges: bevel(1.1), middle: groove() }, 'surface', hammered],
    [{ edges: step(0.8, 'raised') }, 'surface', hammered], [{ edges: step(1.1, 'raised'), middle: groove() }, 'surface', sparkle], [{ surface: hammered }, 'edges', step(0.8, 'raised')]];
  const range = (from, many, by) => Array.from({ length: many }, (_, k) => (from * 10 + k * by * 10) / 10);
  const [widths, thicknesses] = [range(1.5, 18, 0.5), range(0.8, 23, 0.1).map((value) => Math.round(value * 10) / 10)];
  const seen = { wide: 0, thick: 0, own: 0, none: 0 };
  const known = new Map();
  for (const shape of SHAPES) for (const [details, place, value] of asked) {
    const start = pairOf(shape, 4, 1.5, details, 1);
    const band = (width, thickness) => ({ ...start, base: { ...start.base, width, thickness } });
    const isRaised = [details.edges, value].some((one) => one?.level === 'raised');
    for (const [w, width] of widths.entries()) for (const [t, thickness] of thicknesses.entries()) {
      // Beside raised edges every other band, like the squares of one colour: it is slow, and the figures of its neighbours are looked up anyway.
      if (isRaised && (w + t) % 2) continue;
      const design = band(width, thickness);
      const line = says(design, null, place, value);
      const name = `${shape} ${width} × ${thickness} ${JSON.stringify(details)}, ${value.type}: ${line}`;
      const [, limit, thick] = line?.match(/^[^.]* a band of at least ([\d.]+) mm( thick)?\./) ?? [];
      if (limit === undefined) {
        // Without that sentence there is no figure before the button.
        assert.ok(line === null || !/\d/.test(line.split(' [')[0]), name);
        seen.none += line === null ? 0 : 1;
        continue;
      }
      const measure = thick ? 'thick' : 'wide';
      assert.ok(line.startsWith(`${NAMES[value.type]} a band`), name);
      if (!/\[Make/.test(line)) {
        assert.deepEqual([measure, Number(limit)], OWN[value.type], name);
        assert.ok((thick ? thickness : width) < Number(limit), `${name}, and the band has it`);
        seen.own += 1;
        continue;
      }
      // The button has the same figure and the same measure.
      assert.ok(line.endsWith(` [Make it ${limit} mm ${measure}]`), name);
      // "At least": with less of it, and the rest as it is, there is none on the band. With as much there is.
      const chosen = { ...value, ...(place === 'middle' ? {} : { where: 'between' }) };
      const isThere = (size) => {
        const at = measure === 'thick' ? [width, size] : [size, thickness];
        const key = [shape, JSON.stringify(details), value.type, ...at].join();
        if (!known.has(key)) known.set(key, builtRing({ ...band(...at), base: { ...band(...at).base, [place]: chosen } }, 0, library)[place].type === value.type);
        return known.get(key);
      };
      assert.ok(isThere(Number(limit)), name);
      // "The rest as it is": on a band that is too thin for raised edges themselves, hammered is there again, without them.
      const others = Object.keys(details).filter((one) => details[one].level === 'raised' || value.level === 'raised')
        .filter((one) => builtRing(design, 0, library)[one].type !== PLAIN[one]);
      const restIsThere = (size) => {
        const at = band(...(measure === 'thick' ? [width, size] : [size, thickness]));
        const ring = others.length ? builtRing({ ...at, base: { ...at.base, [place]: chosen } }, 0, library) : null;
        return others.every((one) => ring[one].type !== PLAIN[one]);
      };
      for (const size of measure === 'thick' ? thicknesses : widths) if (size < Number(limit)) assert.ok(!(isThere(size) && restIsThere(size)), `${name}, and at ${size} it is there`);
      seen[measure] += 1;
    }
  }
  assert.ok(Object.values(seen).every((count) => count > 40), JSON.stringify(seen));
});

test('the button names the ring where only one of the two changes', () => {
  // Ring B has a width of its own, so the base is ring A's alone.
  const design = own(pairOf('court', 2.5), 1, 'width', 5);
  assert.equal(says(design, null, 'edges', beads()), 'Beads need a band of at least 3.0 mm. [Make ring A 3.0 mm wide]');
  assert.equal(says(design, null, 'edges', beads(), nl), 'Voor bolletjes moet de ring minstens 3,0 mm breed zijn. [Maak ring A 3,0 mm breed]');
  // Another value of its own is no width of its own.
  assert.equal(says(own(pairOf('court', 2.5), 1, 'metal', 'platinum-950'), null, 'edges', beads()), 'Beads need a band of at least 3.0 mm. [Make it 3.0 mm wide]');
  // On Each ring it is always the chosen ring that changes.
  for (const [ring, name] of [[0, 'ring A'], [1, 'ring B']]) assert.ok(says(pairOf('court', 2.5), ring, 'edges', beads()).endsWith(`[Make ${name} 3.0 mm wide]`));
  const named = apply(pairOf('court', 2.5), ['setName', { ring: 1, name: 'Robin' }]);
  assert.ok(says(named, 1, 'edges', beads()).endsWith("[Make Robin's ring 3.0 mm wide]"));
  assert.ok(says(named, 1, 'edges', beads(), nl).endsWith('[Maak de ring van Robin 3,0 mm breed]'));
  // One ring is "it", also on Each ring.
  assert.ok(says(pairOf('court', 2.5, undefined, {}, 1), 0, 'edges', beads()).endsWith('[Make it 3.0 mm wide]'));
});

// ── A detail that is left off ───────────────────────────────────────────────

test('copied from section 35: a detail that no longer fits is left off, with the same button', () => {
  const lost = pairOf('court', 2, undefined, { edges: beads() });
  assert.deepEqual(notes(lost), ['The beads are left off: this band is too narrow for them. They come back from 3.0 mm. [Make it 3.0 mm wide]']);
  assert.deepEqual(notes(lost, nl), ['De bolletjes zijn weggelaten: deze ring is er te smal voor. Vanaf 3,0 mm komen ze terug. [Maak de ring 3,0 mm breed]']);
  assert.deepEqual(notes(pairOf('court', 3, undefined, { edges: beads() })), []);
});

test('the same for the other choices and the other reasons', () => {
  const [note] = notes(pairOf('flat', 2, undefined, { edges: bevel() }));
  assert.equal(note, 'The bevel is left off: this band is too narrow for it. It comes back from 2.5 mm. [Make it 2.5 mm wide]');
  assert.deepEqual(notes(pairOf('flat', 2, undefined, { edges: step() }), nl),
    ['De verlaagde rand is weggelaten: deze ring is er te smal voor. Vanaf 2,5 mm komt die terug. [Maak de ring 2,5 mm breed]']);
  assert.deepEqual(notes(pairOf('flat', 3, undefined, { middle: grooves() })),
    ['The two grooves are left off: this band is too narrow for them. They come back from 4.0 mm. [Make it 4.0 mm wide]']);
  assert.deepEqual(notes(pairOf('flat', 3, undefined, { middle: grooves() }), nl),
    ['De twee groeven zijn weggelaten: deze ring is er te smal voor. Vanaf 4,0 mm komen ze terug. [Maak de ring 4,0 mm breed]']);
  // 1.1 mm of bevel on both sides leaves 0.3 of 2.5 mm.
  assert.deepEqual(notes(pairOf('flat', 2.5, undefined, { edges: bevel(1.1), middle: groove() })),
    ['The groove is left off: there is no room left between the edges. It comes back from 3.5 mm. [Make it 3.5 mm wide]']);
  assert.deepEqual(notes(pairOf('flat', 2.5, undefined, { edges: bevel(1.1), middle: groove() }), nl),
    ['De groef is weggelaten: tussen de randen is geen plaats meer. Vanaf 3,5 mm komt die terug. [Maak de ring 3,5 mm breed]']);
  assert.deepEqual(notes(pairOf('flat', 5, 0.8, { middle: beads() })),
    ['The bead line is left off: this band is too thin for it. It comes back from a thickness of 1.0 mm. [Make it 1.0 mm thick]']);
  assert.deepEqual(notes(pairOf('flat', 5, 0.8, { middle: beads() }), nl),
    ['De rij bolletjes is weggelaten: deze ring is er te dun voor. Vanaf een dikte van 1,0 mm komt die terug. [Maak de ring 1,0 mm dik]']);
  assert.deepEqual(notes(pairOf('knife-edge', 4, undefined, { edges: beads(), middle: groove() })), [
    'The beads are left off: this shape has too little straight side for them. They come back from a thickness of 2.5 mm. [Make it 2.5 mm thick]',
    'The groove is left off: the ridge leaves no room for it. [Choose another shape]']);
  assert.deepEqual(notes(pairOf('knife-edge', 4, undefined, { edges: beads(), middle: groove() }), nl), [
    'De bolletjes zijn weggelaten: deze vorm heeft er te weinig rechte zijkant voor. Vanaf een dikte van 2,5 mm komen ze terug. [Maak de ring 2,5 mm dik]',
    'De groef is weggelaten: de rug laat er geen plaats voor. [Kies een andere vorm]']);
  assert.deepEqual(notes(pairOf('court', 4, 1.2, { surface: hammered })),
    ['Hammered is left off: this band is too thin for it. It comes back from a thickness of 1.5 mm. [Make it 1.5 mm thick]']);
  // A narrower band brings beads back on a High dome: "from" would point the wrong way.
  assert.deepEqual(notes(pairOf('half-round', 6, 2.4, { edges: beads() })),
    ['The beads are left off: this shape has too little straight side for them. [Make it 3.5 mm wide]']);
});

test('only the card and the reason why it is dimmed say step; what is left off is a lowered or a raised edge, on each ring its own (section 35)', () => {
  assert.equal(says(pairOf('flat', 2), null, 'edges', step()), 'A step needs a band of at least 2.5 mm. [Make it 2.5 mm wide]');
  assert.equal(says(pairOf('flat', 2), null, 'edges', step(), nl), 'Voor een getrapte rand moet de ring minstens 2,5 mm breed zijn. [Maak de ring 2,5 mm breed]');
  // Both rings are too narrow for what each of them has: that is two notes, not one for the two.
  const both = own(pairOf('flat', 2, undefined, { edges: step() }), 1, 'edges', step(0.8, 'raised'));
  assert.deepEqual(notes(both).map((note) => note.split(':')[0]), ['The lowered edge of ring A is left off', 'The raised edge of ring B is left off']);
  assert.deepEqual(notes(pairOf('flat', 2, undefined, { edges: step(0.8, 'raised') })).map((note) => note.split(':')[0]), ['The raised edge is left off']);
});

test('only one ring has no room: the note and the button name it (section 28)', () => {
  // "Only ring B has no room: ring A shows the detail, and the note names ring B. The button then changes ring B only."
  const design = own(pairOf('court', 4, undefined, { edges: beads() }), 1, 'width', 2);
  assert.deepEqual([built(design, 0).edges.type, built(design, 1).edges.type], ['beads', 'none']);
  assert.deepEqual(notes(design), ['The beads of ring B are left off: this band is too narrow for them. They come back from 3.0 mm. [Make ring B 3.0 mm wide]']);
  assert.deepEqual(notes(design, nl), ['De bolletjes van ring B zijn weggelaten: deze ring is er te smal voor. Vanaf 3,0 mm komen ze terug. [Maak ring B 3,0 mm breed]']);
  const named = apply(design, ['setName', { ring: 1, name: 'Robin' }]);
  assert.deepEqual(notes(named), ["The beads of Robin's ring are left off: this band is too narrow for them. They come back from 3.0 mm. [Make Robin's ring 3.0 mm wide]"]);
  assert.deepEqual(notes(named, nl), ['De bolletjes van de ring van Robin zijn weggelaten: deze ring is er te smal voor. Vanaf 3,0 mm komen ze terug. [Maak de ring van Robin 3,0 mm breed]']);
  // The other way round.
  const other = own(pairOf('court', 4, undefined, { edges: beads() }), 0, 'width', 2);
  assert.deepEqual(notes(other), ['The beads of ring A are left off: this band is too narrow for them. They come back from 3.0 mm. [Make ring A 3.0 mm wide]']);
  // Both, each with a width of its own: one after the other.
  const each = own(pairOf('court', 2.5, undefined, { edges: beads() }), 1, 'width', 2);
  assert.deepEqual(notes(each), ['The beads are left off: this band is too narrow for them. They come back from 3.0 mm. [Make ring A 3.0 mm wide]']);
  // On Each ring the notes are those of the chosen ring.
  assert.deepEqual(notes(design, en, 0), []);
  assert.deepEqual(notes(design, en, 1), notes(design));
  assert.deepEqual(notes(pairOf('court', 2, undefined, { edges: beads() }), en, 1),
    ['The beads of ring B are left off: this band is too narrow for them. They come back from 3.0 mm. [Make ring B 3.0 mm wide]']);
  // Edges of its own that have no room there.
  const theirs = own(own(pairOf('flat', 4), 1, 'edges', step()), 1, 'width', 2);
  assert.deepEqual(notes(theirs), ['The lowered edge of ring B is left off: this band is too narrow for it. It comes back from 2.5 mm. [Make ring B 2.5 mm wide]']);
  // Two choices in one place that both have no room: a note for each. The width is shared, so ring A's button changes both.
  assert.deepEqual(notes(own(pairOf('court', 2, undefined, { edges: beads() }), 1, 'edges', step())), [
    'The beads of ring A are left off: this band is too narrow for them. They come back from 3.0 mm. [Make it 3.0 mm wide]',
    'The lowered edge of ring B is left off: this band is too narrow for it. It comes back from 2.5 mm. [Make ring B 2.5 mm wide]']);
});

test('a change for both rings costs ring B nothing that it has', () => {
  // Ring A is a High dome of 5.0 × 2.1 mm: at 3.0 mm its dome is 1.5 high and leaves 0.6 of side for beads. Ring B is flat and has two
  // grooves of its own, which need 4.0 mm: it would lose them, so the width is no answer. No thickness up to 3.0 mm is one either.
  let design = own(pairOf('half-round', 5, 2.1), 1, 'profile', standardProfile(library, 'flat'));
  assert.equal(says(design, null, 'edges', beads()), 'This shape has too little straight side for beads. [Make it 3.0 mm wide]');
  design = own(design, 1, 'middle', grooves());
  assert.equal(says(design, null, 'edges', beads()), 'This shape has too little straight side for beads. [Choose another shape]');
  // With a width of its own ring B stays as it is.
  assert.equal(says(own(design, 1, 'width', 6), null, 'edges', beads()), 'This shape has too little straight side for beads. [Make ring A 3.0 mm wide]');
});

test('with other limits no button promises what no band can have', () => {
  const tuned = (change) => { const other = structuredClone(library); change(other); return other; };
  const asks = (from, design, ring, place, value) => {
    const advice = adviceOn(design, ring, place, value, from);
    return [advice.reason, advice.shape, ...Object.values(roomLine(advice, { place, type: value.type }, design, from, en))];
  };
  // Beads that need more than the widest band there is, and hammered more than the thickest: the sentence has the limit, and no button.
  const wide = tuned(({ rules }) => { rules.fits.edges.beads.width = 12; });
  assert.deepEqual(asks(wide, pairOf('court', 5), null, 'edges', beads()), ['narrow', false, 'Beads need a band of at least 12.0 mm.', null]);
  const thick = tuned(({ rules }) => { rules.fits.surface.hammered.thickness = 4; });
  assert.deepEqual(asks(thick, pairOf('court', 5), null, 'surface', hammered), ['thin', false, 'Hammered needs a band of at least 4.0 mm thick.', null]);
  // A court of 3.0 × 1.2 mm with its dome at 0.55 of that has 0.276 of side. As it starts, at 0.36, it would have 0.504, enough where 0.5
  // is asked for. But a Ridge is the only other shape here, with 0.24 × 1.2 = 0.288: "Choose another shape" would lead nowhere.
  const few = tuned((other) => { other.profiles = other.profiles.filter(({ id }) => ['court', 'knife-edge'].includes(id)); other.rules.thickness.max = 1.2; other.rules.fits.edges.beads.side = 0.5; });
  const design = own(pairOf('court', 3, 1.2), 1, 'profile', { ...standardProfile(library, 'court'), dome: 0.55 });
  assert.deepEqual(asks(few, design, 1, 'edges', beads()).slice(0, 2), ['side', false]);
});

// ── The words go by what is built (section 28) ──────────────────────────────

test('the row, the rail, Done and the picture in words give what is built, never what is left off', () => {
  const lost = pairOf('court', 2, undefined, { edges: beads() });
  assert.deepEqual(detailsRow(lost, library, en), { text: 'Polished, no extras', other: null, action: 'Add' });
  assert.equal(railLines(lost, library, en).details, null);
  assert.equal(doneLines(lost, library, en)[0], 'Rounded all round · 2.0 × 1.5 mm · yellow gold, 14 karat');
  assert.equal(readerSentence(lost, library, en), 'Two rings, rounded all round, 2 mm wide, yellow gold.');
  const some = pairOf('court', 3, undefined, { edges: beads(), middle: grooves(), surface: { type: 'matte', where: 'between' } });
  assert.equal(detailsRow(some, library, nl).text, 'Bolletjes, mat');
  assert.equal(railLines(some, library, en).details, 'Beads, matte');
});

test('ring B differs where what is built differs', () => {
  // The beads are for both, and ring B is too narrow for them.
  const design = own(pairOf('court', 4, undefined, { edges: beads() }), 1, 'width', 2);
  assert.equal(railLines(design, library, en).details, 'Beads · B differs');
  assert.deepEqual(detailsRow(design, library, en), { text: 'Beads', other: 'B differs', action: 'Change' });
  assert.equal(doneLines(design, library, en)[1], 'Ring B: 2.0 mm wide · polished');
  assert.equal(readerSentence(design, library, nl), 'Twee ringen, rondom bol, 4 mm breed, geelgoud, bolletjes. Ring B: 2 mm breed, gepolijst.');
  assert.equal(otherRingLine(design, 1, 'details', library, en), 'Ring B: polished');
  // Beads of ring B's own that have no room there: both rings are plain.
  const theirs = own(own(pairOf('court', 4), 1, 'width', 2), 1, 'edges', beads());
  assert.equal(railLines(theirs, library, en).details, null);
  assert.equal(detailsRow(theirs, library, en).other, null);
  assert.equal(doneLines(theirs, library, en)[1], 'Ring B: 2.0 mm wide');
});

test('under Each ring the rail names the details where what is built differs, and only there (section 28)', () => {
  const each = (design) => [en, nl].map((words) => railLines(design, library, words).each);
  const wide = own(pairOf('court', 4), 1, 'width', 2.5);
  // Beads need 3.0 mm. Those of ring B's own are left off at 2.5, so both rings are plain and differ in their width alone.
  const theirs = own(wide, 1, 'edges', beads());
  assert.deepEqual([built(theirs, 0).edges.type, built(theirs, 1).edges.type], ['none', 'none']);
  assert.deepEqual(each(theirs), ['17.5 and 20.0 mm · width differs', '17,5 en 20,0 mm · breedte verschilt']);
  // Beads for both, which ring B has no room for: ring A has them and ring B does not. The line under Metal says so too.
  const both = own(pairOf('court', 4, undefined, { edges: beads() }), 1, 'width', 2.5);
  assert.deepEqual([built(both, 0).edges.type, built(both, 1).edges.type], ['beads', 'none']);
  assert.deepEqual(each(both), ['17.5 and 20.0 mm · width and details differ', '17,5 en 20,0 mm · breedte en details verschillen']);
  assert.equal(railLines(both, library, en).details, 'Beads · B differs');
  // Two positions of "Where" that give the same ring are no difference (D156).
  const matte = (where) => ({ type: 'matte', where });
  assert.deepEqual(each(own(pairOf('court', 4, undefined, { surface: matte('between') }), 1, 'surface', matte('all'))), ['17.5 and 20.0 mm', '17,5 en 20,0 mm']);
  // What is built counts among the things that differ: three with the beads at 3.0 mm, two with those left off at 2.5.
  const three = (width) => each(own(own(own(pairOf('court', 4), 1, 'width', width), 1, 'metal', 'platinum-950'), 1, 'edges', beads()))[0];
  assert.deepEqual([three(3), three(2.5)], ['17.5 and 20.0 mm · 3 things differ', '17.5 and 20.0 mm · width and metal differ']);
});

test('the same choice with another setting: what differs is named', () => {
  const lines = (design, words = en) => [0, 1].map((ring) => otherRingLine(design, ring, 'details', library, words));
  const both = pairOf('flat', 5, undefined, { edges: bevel(0.5) });
  assert.deepEqual(lines(own(both, 1, 'edges', bevel(1.1))), ['Ring A: bevel, 0.5 mm', 'Ring B: bevel, 1.1 mm']);
  assert.deepEqual(lines(own(both, 1, 'edges', bevel(1.1)), nl), ['Ring A: schuine rand, 0,5 mm', 'Ring B: schuine rand, 1,1 mm']);
  assert.equal(doneLines(own(both, 1, 'edges', bevel(0.55)), library, nl)[1], 'Ring B: schuine rand, 0,55 mm');
  // A place at a mark has the name of the mark. Between two it is measured: 0.4 of 5.0 mm is 2.0 from the left.
  const line = pairOf('flat', 5, undefined, { middle: groove(0.5, 0.33) });
  assert.deepEqual(lines(own(line, 1, 'middle', groove(0.5, 0.67))), ['Ring A: groove, one third', 'Ring B: groove, two thirds']);
  assert.deepEqual(lines(own(line, 1, 'middle', groove(0.5, 0.4)), nl), ['Ring A: groef, een derde', 'Ring B: groef, 2,0 mm van links']);
  assert.equal(lines(own(line, 1, 'middle', groove(0.8, 0.5)))[1], 'Ring B: groove, 0.8 mm, middle');
  // What the surface covers, in the words of its switch.
  const matte = (where) => ({ type: 'matte', where });
  const cover = pairOf('flat', 5, undefined, { edges: bevel(), surface: matte('between') });
  assert.deepEqual(lines(own(cover, 1, 'surface', matte('all'))), ['Ring A: bevel, matte, between the edges', 'Ring B: bevel, matte, all of the outside']);
  const beside = pairOf('flat', 5, undefined, { middle: groove(0.5, 0.33), surface: matte('between') });
  assert.deepEqual(lines(own(beside, 1, 'surface', matte('all')), nl), ['Ring A: groef, mat, één kant van de lijn', 'Ring B: groef, mat, de hele buitenkant']);
  // "Where a groove in the middle is the only detail, its first position reads "Both sides of the line"" (section 23, D156).
  const middle = own(pairOf('flat', 5, undefined, { middle: groove(), surface: matte('between') }), 1, 'surface', matte('all'));
  assert.deepEqual(lines(middle), ['Ring A: groove, matte, both sides of the line', 'Ring B: groove, matte, all of the outside']);
  assert.deepEqual(lines(middle, nl), ['Ring A: groef, mat, beide kanten van de lijn', 'Ring B: groef, mat, de hele buitenkant']);
  assert.deepEqual(detailsRow(middle, library, en), { text: 'Groove, matte', other: 'B differs', action: 'Change' });
  assert.equal(railLines(middle, library, nl).details, 'Groef, mat · B wijkt af');
  assert.equal(doneLines(middle, library, en)[1], 'Ring B: groove, matte, all of the outside');
  assert.equal(readerSentence(middle, library, en), 'Two rings, flat, 5 mm wide, yellow gold, groove, matte. Ring B: groove, matte, all of the outside.');
  // The same choice, made smaller on ring B because it has less room there: that differs as well.
  const less = own(pairOf('flat', 5, undefined, { edges: bevel(0.8), middle: groove(0.8) }), 1, 'width', 2.5);
  assert.equal(built(less, 1).middle.width, 0.3);
  assert.equal(doneLines(less, library, en)[1], 'Ring B: 2.5 mm wide · bevel, groove, 0.3 mm');
});

test('where the switch does not show, nothing is said about what the surface covers: its two positions give the same ring (D156)', () => {
  const surface = (type, where) => ({ ...standardDetail(library, 'surface', type), where });
  // Beads are always bright, and a pattern leaves bevels, steps and a groove in the middle as they are.
  const same = [
    ['matte', {}, 'matte'], ['matte', { edges: beads() }, 'beads, matte'], ['brushed', { middle: beads() }, 'bead line, brushed'], ['ice-matte', { edges: beads(), middle: beads() }, 'beads, bead line, ice matte'],
    ['hammered', { edges: bevel() }, 'bevel, hammered'], ['sparkle', { edges: step(), middle: groove() }, 'lowered edge, groove, sparkle'], ['hammered', { middle: groove() }, 'groove, hammered'],
  ];
  for (const [type, details, names] of same) {
    const design = own(pairOf('flat', 5, undefined, { ...details, surface: surface(type, 'between') }), 1, 'surface', surface(type, 'all'));
    assert.deepEqual([0, 1].map((ring) => otherRingLine(design, ring, 'details', library, en)), [`Ring A: ${names}`, `Ring B: ${names}`]);
    // The rings are the same, and so is all that is said of them.
    assert.equal(detailsRow(design, library, en).other, null, names);
    assert.equal(railLines(design, library, nl).details.includes('B wijkt af'), false, names);
    assert.equal(doneLines(design, library, en)[1], 'Ring B: the same design', names);
    assert.equal(readerSentence(design, library, en), `Two rings, flat, 5 mm wide, yellow gold, ${names}.`);
    // Ring B still has a surface of its own: a control on Metal changes ring A only.
    assert.equal(onlyLine(design, 'surface', 'choice', library, en).text, `Ring B has its own surface: ${names.split(', ').at(-1)}. This changes ring A.`);
    const back = (from, to) => undoLine({ property: 'surface', ring: null }, pairOf('flat', 5, undefined, { ...details, surface: surface(type, to) }), library, en, pairOf('flat', 5, undefined, { ...details, surface: surface(type, from) }));
    assert.equal(back('all', 'between'), `Undone: surface back to ${names.split(', ').at(-1)}`);
  }
});

test('the line about ring B and the undo line go by the ring as it is built when they say what a surface covers (section 28, D156)', () => {
  const matte = (where) => ({ type: 'matte', where });
  const ofB = (design, words = en) => onlyLine(design, 'surface', 'choice', library, words).text;
  const back = (from, to, ring = null, words = en) => undoLine({ property: 'surface', ring }, to, library, words, from);
  const pair = (width, details, where) => pairOf('flat', width, undefined, { ...details, surface: matte(where) });
  const line = pair(5, { middle: groove() }, 'between');
  assert.equal(ofB(own(line, 1, 'surface', matte('all'))), 'Ring B has its own surface: matte, all of the outside. This changes ring A.');
  assert.equal(ofB(own(pair(5, { middle: groove() }, 'all'), 1, 'surface', matte('between')), nl), 'Ring B heeft een eigen oppervlak: mat, beide kanten van de lijn. Dit verandert ring A.');
  assert.equal(back(pair(5, { middle: groove() }, 'all'), line), 'Undone: surface back to matte, both sides of the line');
  assert.equal(back(own(line, 1, 'surface', matte('all')), line, 1, nl), 'Ongedaan gemaakt: oppervlak van ring B terug naar mat, beide kanten van de lijn');
  // A bevel needs a band of 2.5 mm. At 2.0 it is left off, and the matte covers all there is in both positions.
  const lost = own(own(pair(5, { edges: bevel() }, 'between'), 1, 'width', 2), 1, 'surface', matte('all'));
  assert.equal(built(lost, 1).edges.type, 'none');
  assert.equal(ofB(lost), 'Ring B has its own surface: matte. This changes ring A.');
  assert.equal(back(pair(2, { edges: bevel() }, 'all'), pair(2, { edges: bevel() }, 'between')), 'Undone: surface back to matte');
  // Without the beads that have no room at 2.5 mm, the groove is the only detail.
  assert.equal(back(pair(2.5, { edges: beads(), middle: groove() }, 'all'), pair(2.5, { edges: beads(), middle: groove() }, 'between')), 'Undone: surface back to matte, both sides of the line');
});

// ── Every shape, a row of widths and thicknesses, every choice (section 28) ─

test('a card can be chosen and is built, or its sentence has the right figure and its button makes it fit', () => {
  const widths = [1.5, 2, 2.5, 3, 4, 6.5, 10];
  const thicknesses = [undefined, 0.8, 1.2, 2.1, 3];
  // What stands on the band already. A second place is filled where the first is asked for.
  const present = [{}, { edges: bevel() }, { edges: beads(0.6) }, { middle: groove(0.8, 0.33) }, { middle: grooves() }, { edges: step(1.1), middle: groove() }, { edges: step(0.8, 'raised'), middle: groove() }];
  const choices = PLACES.flatMap((place) => library.details[place].filter(({ id }) => id !== PLAIN[place]).map(({ id }) => [place, standardDetail(library, place, id)]));
  choices.push(['edges', step(0.8, 'raised')]);
  const isBuilt = (design, index) => { const ring = built(design, index); return PLACES.filter((place) => ring[place].type !== PLAIN[place]); };
  const steps = (property, from) => Array.from({ length: property === 'width' ? 18 : 23 }, (_, k) => (property === 'width' ? (15 + 5 * k) / 10 : (8 + k) / 10))
    .map((value) => ({ property, value, by: Math.round(Math.abs(value - from) * 10) }));
  const seen = { fits: 0, width: 0, thickness: 0, shape: 0, nothing: 0 };
  const random = randomSource(28);
  for (const shape of SHAPES) for (const width of widths) for (const thickness of thicknesses) for (const [place, value] of [...choices, ...choices]) {
    const details = random.pick(present);
    // One ring, a pair on Metal, a pair on Metal of which ring B has a shape and a middle of its own, or one of the rings on Each ring.
    const kind = random.below(5);
    let design = pairOf(shape, width, thickness, details, kind === 0 ? 1 : 2);
    if (kind === 2) design = own(own(design, 1, 'profile', standardProfile(library, random.pick(SHAPES))), 1, 'middle', grooves());
    const ring = kind === 3 ? 0 : kind === 4 ? 1 : null;
    const index = ring ?? 0;
    const name = `${shape} ${width} × ${thickness ?? 'following'} ${JSON.stringify(details)}, ${JSON.stringify(value)}, kind ${kind}`;
    const choose = operationFor(place, value, { design, ring, library });
    const chosen = apply(design, [choose.operation, choose.args]);
    const advice = adviceOn(design, ring, place, value, library);
    if (!advice) {
      assert.equal(built(chosen, index)[place].type, value.type, name);
      seen.fits += 1;
      continue;
    }
    // Dimmed, and rightly so.
    assert.equal(built(chosen, index)[place].type, PLAIN[place], name);
    // What has to stay: the choice with all that is built now; and on the other ring what it has now, as far as the choice leaves it that.
    const keep = design.rings.map((_, at) => {
      const now = [place, ...isBuilt(design, at)];
      return at === index ? now : isBuilt(chosen, at).filter((one) => now.includes(one));
    });
    const works = (from) => keep.every((list, at) => list.every((one) => isBuilt(from, at).includes(one)));
    const changed = ({ property, value: to }) => {
      const change = operationFor(property, to, { design: chosen, ring, library });
      return apply(chosen, [change.operation, change.args]);
    };
    const shown = ringDesign(design, index);
    // No change smaller than the one it gives makes room; where it gives none, no change at all does. One time in seven, because
    // it is slow, and test/details.test.js holds makeRoom against every change as well.
    if (random.below(7) === 0) {
      const by = advice.change ? Math.round(Math.abs(advice.change.value - shown[advice.change.property]) * 10) : Infinity;
      const smaller = [...steps('thickness', shown.thickness), ...steps('width', shown.width)].find((change) => change.by < by && works(changed(change)));
      assert.equal(smaller, undefined, `${name}: ${JSON.stringify(smaller)} helps`);
    }
    for (const words of [en, nl]) {
      const { text, action } = roomLine(advice, { place, type: value.type }, design, library, words);
      assert.ok(!/[{}|]|undefined|NaN/.test(`${text}${action}`), `${name}: ${text} ${action}`);
      if (!advice.change) {
        assert.equal(action, advice.shape ? words['fit.make.shape'] : null, name);
        continue;
      }
      const figure = advice.change.value.toFixed(1).replace('.', words['format.decimal']);
      assert.ok(action.includes(`${figure} mm`), `${name}: ${action}`);
      // A figure in the sentence is the one on the button.
      for (const [number] of text.matchAll(/\d+[.,]\d/g)) assert.equal(number, figure, `${name}: ${text}`);
    }
    if (advice.change) {
      // On the store, as the button does it: one step, and back in one.
      const store = createStore({ library, saved: { texts: [writeDesign(design)], steps: [], at: 0 } });
      store.commit(roomSteps(advice.change, place, value, { design, ring, library }));
      assert.equal(store.state().at, 1, name);
      assert.deepEqual(built(store.design(), index)[place].type, value.type, name);
      assert.ok(works(store.design()), `${name}: something else was lost`);
      const { change } = store.undo();
      assert.equal(writeDesign(store.design()), writeDesign(design), name);
      // The undo line names the choice, and the ring where it was one ring's. A choice that stood already, left off, is no change.
      const stood = chosen === design;
      const named = stood ? { property: advice.change.property, ring: advice.change.ring } : { property: place, ring: design.rings.length > 1 ? ring : null };
      assert.deepEqual(change, named, name);
      seen[advice.change.property] += 1;
    } else {
      // Another shape helps where the choice then fits, or can be made to fit with one more button.
      const helps = SHAPES.filter((id) => id !== shown.profile.type).some((id) => {
        const { operation, args } = operationFor('shape', id, { design, ring, library });
        const room = makeRoom(apply(design, [operation, args]), ring, place, value, library);
        return room === null || room.change !== null;
      });
      assert.equal(advice.shape, helps, name);
      seen[advice.shape ? 'shape' : 'nothing'] += 1;
    }
  }
  assert.ok(Object.values(seen).every((count) => count > 20), JSON.stringify(seen));
});

test('the button under a note brings the detail back in one step, on the ring it names, and the undo line names it too', () => {
  const press = (design, ring = null) => {
    const [entry] = leftOffs(design, library, ring);
    const store = createStore({ library, saved: { texts: [writeDesign(design)], steps: [], at: 0 } });
    // As ui/values/room.js does it: `ring` is what the controls change, the button may change one ring only.
    store.commit(roomSteps(entry.advice().change, entry.place, undefined, { design, ring, library }));
    const now = store.design();
    return { widths: [0, 1].map((at) => ringDesign(now, at).width), left: leftOffs(now, library).length, undo: undoLine(store.undo().change, design, library, en) };
  };
  const both = pairOf('court', 2, undefined, { edges: beads() });
  assert.deepEqual(press(both), { widths: [3, 3], left: 0, undo: 'Undone: width back to 2.0 mm' });
  const onlyB = own(pairOf('court', 4, undefined, { edges: beads() }), 1, 'width', 2);
  assert.deepEqual(press(onlyB), { widths: [4, 3], left: 0, undo: 'Undone: width of ring B back to 2.0 mm' });
  const onlyA = own(pairOf('court', 4, undefined, { edges: beads() }), 0, 'width', 2);
  assert.deepEqual(press(onlyA), { widths: [3, 4], left: 0, undo: 'Undone: width of ring A back to 2.0 mm' });
  // On Each ring: the chosen ring, and the other keeps its width.
  assert.deepEqual(press(both, 1), { widths: [2, 3], left: 1, undo: 'Undone: width of ring B back to 2.0 mm' });
});

test('the undo line names a choice that is left off by what was asked for', () => {
  const store = createStore({ library, saved: { texts: [writeDesign(pairOf('court', 2, undefined, { edges: beads() }))], steps: [], at: 0 } });
  store.commit('setEdges', { edges: bevel() });
  const from = store.design();
  assert.equal(built(from, 0).edges.type, 'none');
  const { change, design } = store.undo();
  assert.equal(undoLine(change, design, library, en, from), 'Undone: edges back to beads');
});

test('dragging a band with everything on it from 10 to 1.5 mm and back: the wish stays, and comes back when there is room', () => {
  const full = { edges: beads(0.6), middle: groove(1.2, 0.25), surface: { type: 'matte', where: 'between' } };
  const store = createStore({ library, saved: { texts: [writeDesign(pairOf('flat', 10, undefined, full))], steps: [], at: 0 } });
  const at = (width) => { store.change('setWidth', { width }); return built(store.design(), 0); };
  const down = Array.from({ length: 18 }, (_, k) => 10 - k / 2).map((width) => [width, at(width)]);
  for (const [width, ring] of down) {
    // Beads of 0.6 need 3.0 mm and reach 0.17 + 0.3 + 0.95 × 0.6 = 1.04 in from each side. A groove needs 2.5 mm, and 0.3 mm on
    // both sides of it: in steps of 0.05 it is as wide as that leaves, and at that width as near to 0.25 as the 0.3 mm lets it.
    const free = width - (width >= 3 ? 2.08 : 0);
    const wide = Math.min(1.2, Math.floor((free - 0.6) / 0.05 + 1e-9) / 20);
    const place = Math.max(0.25, Math.ceil((100 * (0.3 + wide / 2)) / free - 1e-9) / 100);
    assert.deepEqual(ring.edges, width >= 3 ? { type: 'beads', size: 0.6, depth: 0.3 } : { type: 'none' }, `${width}`);
    if (width < 2.5) assert.deepEqual(ring.middle, { type: 'none' }, `${width}`);
    else assert.deepEqual([ring.middle.width, ring.middle.place], [wide, place], `${width}`);
    assert.equal(ring.surface.type, 'matte');
  }
  // Moved before it got narrower: at 4.0 mm it is as wide as it was asked for, at 3.5 and 3.0 it is not.
  const middleAt = (width) => { const { middle } = down.find(([one]) => one === width)[1]; return [middle.width, middle.place]; };
  assert.deepEqual([10, 5, 4, 3.5, 3, 2.5].map(middleAt), [[1.2, 0.25], [1.2, 0.31], [1.2, 0.47], [0.8, 0.5], [0.3, 0.49], [1.2, 0.36]]);
  // Back up, the same at every width; and nothing was ever written over.
  for (const [width, ring] of [...down].reverse()) assert.deepEqual(at(width), ring, `${width}`);
  assert.deepEqual([store.design().base.edges, store.design().base.middle], [full.edges, full.middle]);
});
