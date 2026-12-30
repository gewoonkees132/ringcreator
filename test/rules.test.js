// The rules (design document, section 15, the table of levels; D56).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary, copyOf } from './helpers/library.js';
import { randomSource } from './helpers/random.js';
import { firstDesign, ringDesign } from '../core/design.js';
import { fitDetails } from '../core/details.js';
import { applyOperation } from '../core/ops.js';
import { checkDesign, thinBelow, wearsWellFrom } from '../core/rules.js';
import { suggestThickness } from '../core/suggest.js';

const library = loadLibrary();
const pair = () => firstDesign(library);
const after = (design, ...steps) => steps.reduce((d, [name, args]) => applyOperation(d, name, args, library).design, design);
const check = (design) => checkDesign(design, library);
const at = (findings, level) => findings.filter((finding) => finding.level === level);
const lines = (findings) => findings.map((f) => `${f.level} ${f.code} ring ${f.ring} ${f.property}`);

test('the Classic pair has nothing against it but two sizes that are not measured', () => {
  assert.deepEqual(check(pair()), [
    { level: 'note', code: 'size-not-measured', ring: 0, property: 'size' },
    { level: 'note', code: 'size-not-measured', ring: 1, property: 'size' },
  ]);
});

test('a measured size has no note', () => {
  const design = after(pair(), ['setSize', { ring: 0, diameter: 17.25, method: 'ruler' }], ['setSize', { ring: 1, diameter: 20, method: 'known' }]);
  assert.deepEqual(check(design), []);
  assert.deepEqual(check(firstDesign(library, 1)).map((f) => f.ring), [0]);
});

test('warning: a thickness under 1.5 mm, in every metal (D56)', () => {
  for (const metal of library.metals.map((m) => m.id)) {
    const thin = after(pair(), ['setMetal', { metal }], ['setThickness', { thickness: 1.4 }]);
    assert.deepEqual(lines(at(check(thin), 'warning')), ['warning thin ring 0 thickness', 'warning thin ring 1 thickness'], metal);
    const enough = after(pair(), ['setMetal', { metal }], ['setThickness', { thickness: 1.5 }]);
    assert.deepEqual(at(check(enough), 'warning'), [], metal);
  }
});

test('warning: with a raised edge a thickness under 1.8 mm (D213), by what is built', () => {
  const thin = (design, lib = library) => at(checkDesign(design, lib), 'warning').filter(({ code }) => code === 'thin').map(({ ring }) => ring);
  const step = (level) => ({ type: 'step', level, width: 0.8, depth: 0.35 });
  const flat = (width, thickness, edges) => after(pair(), ['setProfile', { profile: 'flat' }], ['setWidth', { width }], ['setThickness', { thickness }], ['setEdges', { edges }]);
  assert.deepEqual([1.7, 1.8].map((thickness) => thin(flat(4, thickness, step('raised')))), [[0, 1], []]);
  // Every other edge, and none, keeps the 1.5 mm of D56.
  for (const edges of [{ type: 'none' }, { type: 'beads', size: 0.5 }, { type: 'bevel', width: 0.8, depth: 0.6 }, step('lowered')]) {
    assert.deepEqual([1.4, 1.5, 1.7].map((thickness) => thin(flat(4, thickness, edges))), [[0, 1], [], []], edges.type);
  }
  // "The warning goes by what is built: a raised edge that is left off does not count." Too narrow at 2.4 mm; and too thin, where 1.5 mm counts again.
  assert.deepEqual(lines(at(check(flat(2.4, 1.6, step('raised'))), 'warning')), ['warning left-off ring 0 edges', 'warning left-off ring 1 edges']);
  const round = after(pair(), ['setThickness', { thickness: 1.6 }], ['setEdges', { edges: step('raised') }]);
  assert.deepEqual(at(check(round), 'warning').map(({ code, ring, property, reason }) => [code, ring, property, reason]), [['left-off', 0, 'edges', 'thin'], ['left-off', 1, 'edges', 'thin']]);
  assert.deepEqual(thin(after(round, ['setThickness', { thickness: 1.4 }])), [0, 1]);
  // Each ring by its own edges.
  const onB = after(flat(4, 1.6, { type: 'none' }), ['overrideRing', { ring: 1, property: 'edges', value: step('raised') }]);
  assert.deepEqual([thin(onB), thin(after(onB, ['overrideRing', { ring: 1, property: 'thickness', value: 1.8 }]))], [[1], []]);
  // The finding is the one there was, and the limit is the library's.
  assert.deepEqual(at(check(onB), 'warning'), [{ level: 'warning', code: 'thin', ring: 1, property: 'thickness' }]);
  const tuned = copyOf(library);
  tuned.rules.thickness.warnLeft = 1.7; // and 0.35 is 2.05
  assert.deepEqual([thin(flat(4, 1.9, step('raised')), tuned), thin(flat(4, 1.9, step('lowered')), tuned)], [[0, 1], []]);
});

test('warning: with a raised edge a thickness under 1.5 mm plus the depth it is built with, rounded down to a tenth (D221)', () => {
  const thin = (shape, width, thickness, edges) => at(check(after(pair(), ['setProfile', { profile: shape }], ['setWidth', { width }], ['setThickness', { thickness }], ['setEdges', { edges }])), 'warning').filter(({ code }) => code === 'thin').length;
  const step = (depth, level = 'raised') => ({ type: 'step', level, width: 0.8, depth });
  // Section 28: "1.8 mm for 0.30 and 0.35 deep, 1.9 for 0.40 and 0.45, 2.0 for 0.50 and 0.55, 2.1 for 0.60". A flat band has room for each.
  for (const [depth, limit] of [[0.3, 1.8], [0.35, 1.8], [0.4, 1.9], [0.45, 1.9], [0.5, 2], [0.55, 2], [0.6, 2.1]]) {
    assert.deepEqual([(limit * 10 - 1) / 10, limit].map((thickness) => thin('flat', 5, thickness, step(depth))), [2, 0], String(depth));
    // A lowered one keeps the 1.5 mm, and so does the deepest bevel.
    for (const edges of [step(depth, 'lowered'), { type: 'bevel', width: 0.8, depth: 1 }]) assert.deepEqual([1.4, 1.5].map((thickness) => thin('flat', 5, thickness, edges)), [2, 0]);
  }
  // "Of one that is less deep than was asked for the depth counts that it has." Rounded all round of 5.0 × 1.8 mm has room for 0.34 of the 0.6, and Rounded
  // outside of 5.0 × 1.9 for 0.47: 1.8 and 1.9 are enough.
  assert.deepEqual([thin('court', 5, 1.8, step(0.6)), thin('d-shape', 5, 1.9, step(0.6)), thin('d-shape', 5, 1.7, step(0.6))], [0, 0, 2]);
});

const ringOf = (shape, width, thickness, edges) => ringDesign(after(pair(), ['setProfile', { profile: shape }], ['setWidth', { width }], ['setThickness', { thickness }], ['setEdges', { edges }]), 0);
const raised = (depth) => ({ type: 'step', level: 'raised', width: 0.8, depth });

test('the figure of that warning is the thickness from which the ring is no longer thin, with the edge it has there (section 28)', () => {
  const figures = (shape, width, depth, ...thicknesses) => thicknesses.map((thickness) => thinBelow(ringOf(shape, width, thickness, raised(depth)), library));
  // Rounded all round, 4.0 mm wide, with 0.60 asked for. A thickness T less the dome of 0.36 T, the inside curve of 0.22 T and 0.8 mm, half a millimetre from the
  // side, leaves 0.36 at 1.7 mm, 0.43 at 1.8, 0.50 at 1.9 and 0.58 at 2.0. So 1.7 asks for 1.8, 1.8 for 1.9 and 1.9 for 2.0, which is enough. It is the same on a
  // thicker band, where there is room for all of it.
  assert.deepEqual(figures('court', 4, 0.6, 1.7, 1.8, 1.9, 2, 2.1, 3), [2, 2, 2, 2, 2, 2]);
  // A flat band has room for all of it at once: 1.4 less 0.8 is 0.6.
  assert.deepEqual([0.35, 0.45, 0.55, 0.6].map((depth) => figures('flat', 4, depth, 1.4)[0]), [1.8, 1.9, 2, 2.1]);
  // A High dome of 2.5 mm wide is half a circle of 1.25 mm high, so it has 0.6 mm of side from 1.9 mm thick. There the edge comes in as deep as was asked for:
  // half a millimetre from the side the circle has come down 0.25, and 1.9 less 0.25 and 0.8 is 0.85.
  assert.deepEqual(figures('half-round', 2.5, 0.6, 1.9, 2, 2.1, 2.5), [2.1, 2.1, 2.1, 2.1]);
  assert.deepEqual(figures('half-round', 2.5, 0.5, 1.9, 2.5), [2, 2]);
  // An edge that is left off does not count: that High dome of 1.8 mm, Rounded all round of 1.6, with room for 0.29, and a band of 2.4 mm wide.
  assert.deepEqual([figures('half-round', 2.5, 0.6, 1.8), figures('court', 4, 0.6, 1.6), figures('flat', 2.4, 0.6, 1.8)], [[1.5], [1.5], [1.5]]);
  // But it does where it is back at 1.5 mm: that would only bring the next warning. Flat of 1.0 mm has room for 0.2, and of 1.5 for all of it; Rounded all round of
  // 2.5 × 1.4 mm has 0.42 × 1.4 = 0.588 of side, and of 1.5 mm 0.63. With 4.0 mm it is not back there, so 1.5 is enough.
  assert.deepEqual([figures('flat', 4, 0.35, 1), figures('flat', 4, 0.6, 1), figures('court', 2.5, 0.35, 1.4), figures('court', 4, 0.6, 1.4)], [[1.8], [2.1], [1.8], [1.5]]);
});

/** Where the amber stripes end and where the recommended thickness begins. */
const both = (...band) => [thinBelow, wearsWellFrom].map((from) => from(ringOf(...band), library));

test('the recommended thickness begins where the stripes end, so that there is one figure under which a ring can bend (D225)', () => {
  // The picture the owner answered to: Rounded all round of 5.0 × 1.8 mm with 0.60 asked for. Less the dome of 0.36 T, the inside curve of 0.22 T and 0.8 mm it has room for
  // 0.34, 0.41 at 1.9 mm and 0.54 at 2.1, so 1.8 is enough, and so is every thickness above it.
  assert.deepEqual([1.8, 1.9, 2.1, 3].map((thickness) => both('court', 5, thickness, raised(0.6))), Array(4).fill([1.8, 1.8]));
  assert.deepEqual([both('court', 4, 1.7, raised(0.6)), both('flat', 4, 1.6, raised(0.6)), both('half-round', 2.5, 1.9, raised(0.6))], [[2, 2], [2.1, 2.1], [2.1, 2.1]]);
  // Without a raised edge, and with one that no thickness makes room for: a band of 2.4 mm, and a High dome of 6.0 mm, which has 0.3 mm of side where it is 3.0 thick.
  assert.deepEqual([both('court', 4, 1.7, { type: 'none' }), both('flat', 5, 1.6, { ...raised(0.6), level: 'lowered' }), both('flat', 2.4, 1.6, raised(0.6)), both('half-round', 6, 2.4, raised(0.6))], Array(4).fill([1.5, 1.5]));
  // One that is left off for now: the stripes go by the band as it is, and the range by the edge that a thicker band has.
  assert.deepEqual([both('court', 4, 1.6, raised(0.6)), both('court', 6, 1.8, raised(0.6))], [[1.5, 2], [1.5, 1.9]]);
});

test('that thickness has room for the raised edge, and never lies above the suggestion (D226)', () => {
  // Rounded all round of 6.0 mm: half a millimetre from the side the dome of 0.36 T has come down 0.44 mm at 1.8 thick and 0.47 at 1.9, and the inside curve of 0.22 T has come up
  // 0.27 and 0.29. Less those and 0.8 mm that leaves 0.28, which is too little, and 0.34, which asks for 1.8. So 1.9 it is, whatever depth was asked for.
  assert.deepEqual([1.9, 2, 2.1, 3].map((thickness) => both('court', 6, thickness, raised(0.6))), Array(4).fill([1.9, 1.9]));
  assert.deepEqual(both('court', 6, 1.9, raised(0.35)), [1.9, 1.9]);
  // Rounded outside of 7.0 mm: the dome of 0.55 T has come down 0.71 and 0.75, which leaves 0.29 at 1.8 thick and 0.35 at 1.9.
  assert.deepEqual([0.35, 0.6].map((depth) => both('d-shape', 7, 2, raised(depth))), [[1.9, 1.9], [1.9, 1.9]]);
  // A Ridge of 4.0 mm has 0.24 T of side, so 0.6 from 2.5 thick on. That is above what is suggested for it: 1.2 + 0.2 × 4 is 2.0, and with 0.6 deep it is 2.1.
  assert.deepEqual([both('knife-edge', 4, 2.6, raised(0.35)), both('knife-edge', 4, 2.6, raised(0.6)), both('knife-edge', 4, 2, raised(0.35))], [[2, 2], [2.1, 2.1], [1.5, 2]]);
  // The High dome of 2.5 mm has room from 1.9 on, and 1.8 is suggested for 0.35 deep.
  assert.deepEqual([0.35, 0.45].map((depth) => both('half-round', 2.5, 2.2, raised(depth))), [[1.8, 1.8], [1.9, 1.9]]);
});

test('on any band that thickness ends the warning and a tenth less does not, and who is warned goes by the edge as it is built (section 28)', () => {
  const random = randomSource(221);
  const one = firstDesign(library, 1);
  const isThin = (ring) => check({ ...one, base: { ...one.base, ...ring } }).some(({ code }) => code === 'thin');
  // "1.5 mm plus the depth of that edge, rounded down to a tenth", and "of one that is less deep than was asked for the depth counts that it has".
  const raisedOf = (ring) => { const { edges } = fitDetails(ring, library); return edges.level === 'raised' ? edges : null; };
  const asks = (ring) => (raisedOf(ring) ? Math.floor(Math.round((1.5 + raisedOf(ring).depth) * 1e6) / 1e5) / 10 : 1.5);
  const seen = { pressed: 0, deeper: 0, back: 0, kept: 0 };
  for (let round = 0; round < 3000; round += 1) {
    const shape = random.pick(library.profiles);
    const tuning = Object.fromEntries(['dome', 'inside', 'edge'].map((part) => [part, !shape[part] ? 0 : random.chance(0.5) ? shape[part].standard
      : Math.round(100 * (shape[part].min + random.next() * (shape[part].max - shape[part].min))) / 100]));
    const ring = {
      profile: { type: shape.id, ...tuning }, width: (25 + random.below(76)) / 10, thickness: (11 + random.below(14)) / 10,
      edges: { type: 'step', level: 'raised', width: 0.8, depth: (30 + 5 * random.below(7)) / 100 }, middle: { type: 'none' }, surface: { type: 'polished' },
    };
    const limit = thinBelow(ring, library);
    const name = `${JSON.stringify(ring)}: ${limit}`;
    assert.deepEqual([isThin(ring), ring.thickness < limit], Array(2).fill(ring.thickness < asks(ring)), name);
    // The recommended range begins there too, but for an edge that is left off now and that a thicker band has.
    const from = wearsWellFrom(ring, library);
    if (raisedOf(ring) || !raisedOf({ ...ring, thickness: 3 })) assert.equal(from, limit, name);
    // Where the suggested thickness has room for the edge, so has that one, and it is the least that has and is not thin (D226).
    const suggested = suggestThickness(shape.id, ring.width, library, ring.edges);
    if (raisedOf({ ...ring, thickness: suggested })) {
      const wears = (tenths) => { const band = { ...ring, thickness: Math.round(tenths) / 10 }; return raisedOf(band) !== null && band.thickness >= asks(band); };
      assert.deepEqual([wears(from * 10), wears(from * 10 - 1), from <= suggested], [true, false, true], `${name}, from ${from}`);
      seen.kept += 1;
    }
    if (!isThin(ring)) continue;
    const thicker = { ...ring, thickness: limit };
    assert.deepEqual([isThin(thicker), thinBelow(thicker, library)], [false, limit], name);
    const less = { ...ring, thickness: Math.round(limit * 10 - 1) / 10 };
    assert.equal(isThin(less), true, name);
    seen.pressed += 1;
    if (limit > asks(ring)) seen[raisedOf(ring) ? 'deeper' : 'back'] += 1;
  }
  // Often enough a thicker band has room for a deeper edge, or for one that was left off, which then asks for more than the band of now does.
  assert.ok(seen.pressed > 800 && seen.deeper > 80 && seen.back > 80 && seen.kept > 1500, JSON.stringify(seen));
});

test('warning: a detail that is left off, with the ring, the place and the reason (section 32)', () => {
  const leftOff = (design, lib = library) => at(checkDesign(design, lib), 'warning').filter(({ code }) => code === 'left-off');
  // Beads need 3.0 mm; the thickness follows, so nothing else is wrong.
  const narrow = after(pair(), ['setEdges', { edges: { type: 'beads', size: 0.5 } }], ['setWidth', { width: 2.9 }]);
  assert.deepEqual(at(check(narrow), 'warning'), [
    { level: 'warning', code: 'left-off', ring: 0, property: 'edges', reason: 'narrow' },
    { level: 'warning', code: 'left-off', ring: 1, property: 'edges', reason: 'narrow' },
  ]);
  assert.deepEqual(leftOff(after(narrow, ['setWidth', { width: 3 }])), []);
  // Only ring B has no room (section 28).
  const other = after(narrow, ['setWidth', { width: 4 }], ['overrideRing', { ring: 1, property: 'width', value: 2.5 }]);
  assert.deepEqual(leftOff(other).map(({ ring, property, reason }) => [ring, property, reason]), [[1, 'edges', 'narrow']]);
  // In the order of the places, after what there is to say about the thickness. A court of 1.0 mm has 0.42 mm of side.
  const thin = after(pair(), ['setRingCount', { count: 1 }], ['setThickness', { thickness: 1 }], ['setEdges', { edges: { type: 'bevel', width: 0.8, depth: 0.6 } }],
    ['setMiddle', { middle: { type: 'groove', width: 0.5, depth: 0.5, place: 0.5 } }], ['setSurface', { surface: { type: 'hammered', size: 1.25, where: 'between' } }]);
  assert.deepEqual(at(check(thin), 'warning').map(({ code, property, reason }) => [code, property, reason]), [
    ['thin', 'thickness', undefined], ['left-off', 'edges', 'side'], ['left-off', 'middle', 'thin'], ['left-off', 'surface', 'thin'],
  ]);
  // What is built smaller than asked for is built: two grooves of 1.2 on 4.0 mm become 1.15 (0.22 × 4 = 0.88, less 0.3, twice).
  const smaller = after(pair(), ['setMiddle', { middle: { type: 'grooves', width: 1.2, depth: 0.5 } }]);
  assert.deepEqual(leftOff(smaller), []);
  // The limit is the library's.
  const tuned = copyOf(library);
  tuned.rules.fits.middle.grooves.width = 4.5;
  assert.deepEqual(leftOff(smaller, tuned).map(({ ring, reason }) => [ring, reason]), [[0, 'narrow'], [1, 'narrow']]);
});

test('a finding names the ring it is about', () => {
  // Ring B alone is thin, wide and silver.
  const design = after(pair(),
    ['overrideRing', { ring: 1, property: 'thickness', value: 1.2 }],
    ['overrideRing', { ring: 1, property: 'width', value: 7 }],
    ['overrideRing', { ring: 1, property: 'metal', value: 'silver-925' }]);
  const findings = check(design).filter((f) => f.code !== 'size-not-measured');
  assert.deepEqual(lines(findings), ['warning thin ring 1 thickness', 'note wide-ring ring 1 width', 'note silver-soft ring 1 metal']);
});

test('note: a wide ring sits tighter, from 6 mm', () => {
  const codes = (width) => check(after(pair(), ['setWidth', { width }])).map((f) => f.code);
  assert.ok(!codes(5.9).includes('wide-ring'));
  assert.ok(codes(6).includes('wide-ring'));
  assert.ok(codes(10).includes('wide-ring'));
});

test('note: silver is soft and darkens, white gold\'s plating wears', () => {
  const noteFor = (metal) => at(check(after(pair(), ['setMetal', { metal }])), 'note').filter((f) => f.property === 'metal').map((f) => `${f.code} ${f.ring}`);
  assert.deepEqual(noteFor('silver-925'), ['silver-soft 0', 'silver-soft 1']);
  assert.deepEqual(noteFor('gold-white-14k'), ['plating-wears 0', 'plating-wears 1']);
  assert.deepEqual(noteFor('gold-white-18k'), ['plating-wears 0', 'plating-wears 1']);
  for (const metal of ['gold-yellow-14k', 'gold-yellow-18k', 'gold-rose-14k', 'gold-rose-18k', 'platinum-950']) assert.deepEqual(noteFor(metal), []);
});

test('block: what cannot be made, should it ever reach a design', () => {
  // The operations and the cleaner never store such a value (D91); the rule is the net under them.
  const impossible = copyOf(after(pair(), ['overrideRing', { ring: 1, property: 'width', value: 5 }]));
  impossible.base.width = 1.4;
  impossible.base.thickness = 3.1;
  impossible.base.profile.dome = 0.6; // court: 0.20–0.55
  impossible.rings[0].size.diameter = 13.9;
  impossible.rings[0].name = 'x'.repeat(25);
  impossible.rings[1].own.width = 10.1;
  impossible.rings[1].size.diameter = 24.1;
  assert.deepEqual(lines(at(check(impossible), 'block')), [
    'block width-min ring 0 width', 'block thickness-max ring 0 thickness', 'block tuning-max ring 0 dome',
    'block size-min ring 0 size', 'block name-long ring 0 name',
    'block width-max ring 1 width', 'block thickness-max ring 1 thickness', 'block tuning-max ring 1 dome',
    'block size-max ring 1 size',
  ]);
  const thin = copyOf(pair());
  thin.base.thickness = 0.7;
  thin.base.profile.inside = 0.05; // court: 0.10–0.35
  assert.deepEqual(lines(at(check(thin), 'block')), [
    'block thickness-min ring 0 thickness', 'block tuning-min ring 0 inside',
    'block thickness-min ring 1 thickness', 'block tuning-min ring 1 inside',
  ]);
});

test('the ends of every range are allowed', () => {
  const design = after(pair(), ['setWidth', { width: 1.5 }], ['setThickness', { thickness: 3 }], ['tuneProfile', { dome: 0.55, inside: 0.1, edge: 1 }],
    ['setSize', { ring: 0, diameter: 14, method: 'known' }], ['setSize', { ring: 1, diameter: 24, method: 'known' }], ['setName', { ring: 0, name: 'x'.repeat(24) }]);
  assert.deepEqual(at(check(design), 'block'), []);
});

test('the thresholds are the library\'s', () => {
  const tuned = copyOf(library);
  tuned.rules.thickness.warnBelow = 1.8;
  tuned.rules.wideRingFrom = 4;
  const codes = checkDesign(pair(), tuned).map((f) => f.code);
  assert.ok(codes.includes('thin') && codes.includes('wide-ring'));
});

test('findings come by ring, and within a ring block before warning before note', () => {
  const design = after(pair(), ['setThickness', { thickness: 1 }], ['setWidth', { width: 8 }], ['setMetal', { metal: 'silver-925' }]);
  assert.deepEqual(lines(check(design)), [
    'warning thin ring 0 thickness', 'note wide-ring ring 0 width', 'note silver-soft ring 0 metal', 'note size-not-measured ring 0 size',
    'warning thin ring 1 thickness', 'note wide-ring ring 1 width', 'note silver-soft ring 1 metal', 'note size-not-measured ring 1 size',
  ]);
});
