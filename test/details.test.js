// What fits (design document, sections 27, 28, 32 and 33). The expected values come from the
// tables of those sections, or from a calculation written out beside them.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyOf, loadLibrary } from './helpers/library.js';
import { plainBand } from './helpers/plain.js';
import { randomSource } from './helpers/random.js';
import { firstDesign, ringDesign, writeDesign } from '../core/design.js';
import { fitDetails, makeRoom } from '../core/details.js';
import { PLACES, PLAIN, settingsOf, standardDetail, standardProfile } from '../core/library.js';
import { applyOperation } from '../core/ops.js';
import { suggestThickness } from '../core/suggest.js';

const library = loadLibrary();
const SHAPES = ['court', 'd-shape', 'flat-court', 'flat', 'half-round', 'knife-edge'];
const SURFACES = library.details.surface.map(({ id }) => id).filter((id) => id !== 'polished');

const NONE = { type: 'none' };
const POLISHED = { type: 'polished' };
const beads = (size = 0.5) => ({ type: 'beads', size });
const bevel = (width = 0.8, depth = 0.6) => ({ type: 'bevel', width, depth });
const step = (width = 0.8, level = 'lowered', depth = 0.35) => ({ type: 'step', level, width, depth });
const raised = (width = 0.8, depth = 0.35) => step(width, 'raised', depth);
const groove = (width = 0.5, place = 0.5, depth = 0.5) => ({ type: 'groove', width, depth, place });
const grooves = (width = 0.5, depth = 0.5) => ({ type: 'grooves', width, depth });
const matte = (where = 'between') => ({ type: 'matte', where });
const hammered = (where = 'between') => ({ type: 'hammered', size: 1.25, where });
const sparkle = (where = 'between') => ({ type: 'sparkle', where });
/** How deep a pattern goes at the most: section 33, the dents "at most" 0.12 mm and "no point lies more than 0.3 mm deep". */
const DEEPEST = { hammered: 0.12, sparkle: 0.3 };

/** A ring as `ringDesign` gives it: plain but for the details named, at the standard fine-tuning but for the parts named. */
const ringOf = (shape, width, thickness, details = {}, tuning = {}) => ({
  profile: { ...standardProfile(library, shape), ...tuning }, width, thickness, metal: 'gold-yellow-14k',
  edges: NONE, middle: NONE, surface: POLISHED, ...details,
});
const fit = (shape, width, thickness, details, tuning) => fitDetails(ringOf(shape, width, thickness, details, tuning), library);
/** What is left off, and why: { edges: 'narrow' }. */
const leftOff = (answer) => Object.fromEntries(answer.leftOff.map(({ place, reason }) => [place, reason]));
/** A design after these operations, each as [name, arguments]. */
const apply = (design, ...steps) => steps.reduce((d, [name, args]) => applyOperation(d, name, args, library).design, design);
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);

/**
 * How much less metal the outline as made can have than the curves of section 16, half a millimetre from the side or farther in. It is a polygon.
 * The highest dome, 2.7 on 10 mm, has a radius of 6.0 and 26 pieces of 0.4 mm: their middle lies 0.4² ÷ (8 × 6.0) = 0.0033 mm inside it, and
 * straight down, where the dome falls at 49°, 0.005. The inside curve takes less than 0.001. A rounded corner r has 7 pieces, and the middle of
 * a piece of such a quadratic curve lies 2r ÷ (8 × 7²) = 0.0051 r under it both ways: with a slope of at most 0.65 there, 0.0085 r. That counts
 * where a corner reaches past the 0.5 mm, inside and out.
 */
const polygonAt = ({ outer, inner }) => 0.006 + 0.0085 * [outer, inner].filter((r) => r > 0.5).reduce((sum, r) => sum + r, 0);

/** How far an arc through both ends of a band and its middle has gone at x: the drop of a dome, or the rise of an inside curve. */
function onArc(width, height, x) {
  if (height === 0) return 0;
  const radius = ((width / 2) ** 2 + height ** 2) / (2 * height);
  return radius - Math.sqrt(radius ** 2 - x ** 2);
}

// ── A ring without details ──────────────────────────────────────────────────

test('a plain ring: nothing is built, nothing is left off, and the outside is one bright strip', () => {
  assert.deepEqual(fit('court', 4, 1.7), {
    edges: NONE, middle: NONE, surface: POLISHED, strips: [{ from: -2, to: 2, bright: true }], stops: false, leftOff: [],
  });
});

// ── The rules of section 28 ─────────────────────────────────────────────────

test('section 28, the table: from which width each detail fits, alone, at the standard fine-tuning and the suggested thickness', () => {
  const columns = [
    [['edges', 'beads']], [['edges', 'bevel'], ['edges', 'step']], [['edges', 'step', { level: 'raised' }]], [['middle', 'groove']], [['middle', 'grooves'], ['middle', 'beads']],
    SURFACES.map((id) => ['surface', id]),
  ];
  const table = {
    court: [3, 2.5, 2.5, 2.5, 4, 1.5],
    'd-shape': [3, 2.5, 2.5, 2.5, 4, 1.5],
    'flat-court': [3, 2.5, 2.5, 2.5, 4, 1.5],
    flat: [3, 2.5, 2.5, 2.5, 4, 1.5],
    'half-round': [null, null, null, 2.5, 4, 1.5],
    'knife-edge': [6.5, 6.5, null, null, null, 1.5],
  };
  const widths = Array.from({ length: 18 }, (_, k) => (15 + 5 * k) / 10); // the slider: 1.5 to 10
  assert.deepEqual(Object.keys(table), SHAPES);
  for (const shape of SHAPES) {
    columns.forEach((details, column) => {
      const from = table[shape][column];
      for (const [place, id, set] of details) {
        const wish = { ...standardDetail(library, place, id), ...set };
        const fits = widths.filter((width) => {
          const answer = fit(shape, width, suggestThickness(shape, width, library, wish), { [place]: wish });
          assert.equal(answer[place].type, answer.leftOff.length === 0 ? id : PLAIN[place]);
          return answer.leftOff.length === 0;
        });
        assert.deepEqual(fits, widths.filter((width) => from !== null && width >= from), `${JSON.stringify(wish)} on ${shape}`);
      }
    });
  }
});

test('section 28, every limit on both sides: it does not fit just under it, and does exactly on it (D141)', () => {
  const rows = [
    // "a band of 3.0 mm wide or more", "2.5 mm wide or more", "4.0 mm wide or more"
    ['narrow', ['edges', beads()], ['flat', 2.9, 1.6], ['flat', 3, 1.6]],
    ['narrow', ['edges', bevel()], ['flat', 2.4, 1.6], ['flat', 2.5, 1.6]],
    ['narrow', ['edges', step()], ['flat', 2.4, 1.6], ['flat', 2.5, 1.6]],
    ['narrow', ['middle', groove()], ['flat', 2.4, 1.6], ['flat', 2.5, 1.6]],
    ['narrow', ['middle', grooves()], ['flat', 3.9, 1.6], ['flat', 4, 1.6]],
    ['narrow', ['middle', beads()], ['flat', 3.9, 1.6], ['flat', 4, 1.6]],
    // "0.6 mm of side". Rounded outside: the dome is 0.55 T, so the side 0.45 T: 0.585 and 0.63.
    ...[beads(), bevel(), step()].flatMap((edges) => [
      ['side', ['edges', edges], ['d-shape', 4, 1.3], ['d-shape', 4, 1.4]],
      // Rounded all round: 1 − 0.36 − 0.22 = 0.42 T: 0.588 and 0.63.
      ['side', ['edges', edges], ['court', 4, 1.4], ['court', 4, 1.5]],
      // Ridge: 1 − 0.62 − 0.14 = 0.24 T: 0.576, and 0.6 exactly.
      ['side', ['edges', edges], ['knife-edge', 6.5, 2.4], ['knife-edge', 6.5, 2.5]],
      // High dome of 3.0 mm: a dome of half the width, 1.5, leaves 0.5, and 0.6 exactly.
      ['side', ['edges', edges], ['half-round', 3, 2], ['half-round', 3, 2.1]],
    ]),
    // A raised step: "the same width and side". Its metal is the next row, so here are bands with enough of it. High dome of 2.5 mm: a dome
    // of 1.25 leaves 0.55, and 0.65; of 3.0 mm 0.5, and 0.6 exactly. Ridge: 0.24 T again.
    ['narrow', ['edges', raised()], ['flat', 2.4, 1.6], ['flat', 2.5, 1.6]],
    ['side', ['edges', raised()], ['half-round', 2.5, 1.8], ['half-round', 2.5, 1.9]],
    ['side', ['edges', raised()], ['half-round', 3, 2], ['half-round', 3, 2.1]],
    ['side', ['edges', raised()], ['knife-edge', 2.5, 2.4], ['knife-edge', 2.5, 2.5]],
    // "and 0.8 mm of metal left underneath", at least 0.30 lower: 1.1 mm on a flat band, exactly.
    ['thin', ['edges', raised()], ['flat', 4, 1], ['flat', 4, 1.1]],
    // On a round one it is measured 0.5 mm from the side. Rounded all round, 4.0 mm wide, there 1.5 from the middle: 1.6 less 0.312 of the dome of
    // 0.576 and 0.195 of the inside curve of 0.352 is 1.093, and 1.7 less 0.330 and 0.207 is 1.163.
    ['thin', ['edges', raised()], ['court', 4, 1.6], ['court', 4, 1.7]],
    // "0.8 mm of metal left underneath": a groove is at least 0.3 deep, the channel of the smallest beads 0.2.
    ['thin', ['middle', groove()], ['flat', 4, 1], ['flat', 4, 1.1]],
    ['thin', ['middle', grooves()], ['flat', 4, 1], ['flat', 4, 1.1]],
    ['thin', ['middle', beads()], ['flat', 4, 0.9], ['flat', 4, 1]],
    // "a band of 1.5 mm thick or more"
    ['thin', ['surface', hammered()], ['flat', 4, 1.4], ['flat', 4, 1.5]],
    ['thin', ['surface', { type: 'sparkle', where: 'between' }], ['flat', 4, 1.4], ['flat', 4, 1.5]],
  ];
  for (const [reason, [place, wish], under, on] of rows) {
    const name = `${wish.type}, ${reason}, on ${under.join(' ')}`;
    const before = fit(...under, { [place]: wish });
    assert.deepEqual([before[place], before.leftOff], [{ type: PLAIN[place] }, [{ place, reason }]], name);
    const after = fit(...on, { [place]: wish });
    assert.deepEqual([after[place].type, after.leftOff], [wish.type, []], name);
  }
  // Why lengths are not simply compared: this is the side of the Ridge of 6.5 × 2.5 mm in plain arithmetic.
  assert.ok(2.5 - 0.62 * 2.5 - 0.14 * 2.5 < 0.6);
});

test('section 28: too little side is said before too narrow', () => {
  // A High dome of 2.0 × 1.5 mm is both, and no wider one has more side: "This shape has too little straight side for beads."
  assert.deepEqual(leftOff(fit('half-round', 2, 1.5, { edges: beads() })), { edges: 'side' });
  assert.deepEqual(leftOff(fit('knife-edge', 2, 1.6, { edges: bevel(), middle: beads() })), { edges: 'side', middle: 'ridge' });
});

test('section 28: nothing in the middle of a Ridge, and a fine surface on every band', () => {
  for (const middle of [groove(), grooves(), beads()]) {
    assert.deepEqual(leftOff(fit('knife-edge', 10, 3, { middle })), { middle: 'ridge' });
  }
  for (const shape of SHAPES) {
    for (const type of ['matte', 'brushed', 'ice-matte', 'sandblasted']) {
      const surface = standardDetail(library, 'surface', type);
      const answer = fit(shape, 1.5, 0.8, { surface });
      assert.deepEqual([answer.surface, answer.leftOff], [surface, []], `${type} on ${shape}`);
    }
  }
});

test('section 28: 0.3 mm of surface between two details, and beside the edge of the band', () => {
  // Between two bevels of 0.8 on 2.5 mm lie 0.9 mm: a groove of 0.3 with 0.3 on both sides. Bevels of 0.85 leave 0.8.
  assert.equal(fit('flat', 2.5, 1.8, { edges: bevel(0.8), middle: groove() }).middle.width, 0.3);
  assert.deepEqual(leftOff(fit('flat', 2.5, 1.8, { edges: bevel(0.85), middle: groove() })), { middle: 'room' });
  // At a quarter of 2.5 mm the middle of the groove lies 0.625 from the side: 0.65 wide leaves 0.3 exactly, 0.7 does not.
  assert.equal(fit('flat', 2.5, 1.8, { middle: groove(0.65, 0.25) }).middle.place, 0.25);
  assert.equal(fit('flat', 2.5, 1.8, { middle: groove(0.7, 0.25) }).middle.place, 0.26);
  // The two edges are two details as well: 1.1 twice leaves 0.3 of 2.5 mm. No wider one can be chosen, so a tuned library shows the limit.
  assert.equal(fit('flat', 2.5, 1.8, { edges: bevel(1.1) }).edges.width, 1.1);
  const tuned = copyOf(library);
  tuned.rules.fits.beside = 0.5;
  assert.equal(fitDetails(ringOf('flat', 2.5, 1.8, { edges: bevel(1.1) }), tuned).edges.width, 1);
  tuned.rules.fits.beside = 1.6;
  assert.deepEqual(leftOff(fitDetails(ringOf('flat', 2.5, 1.8, { edges: bevel(1.1) }), tuned)), { edges: 'narrow' });
});

// ── The sizes of what is built (sections 27 and 33) ─────────────────────────

test('section 28: a bevel and a lowered step are as deep as was asked for, or what leaves 0.25 mm of side', () => {
  const depths = (...band) => [bevel(), step()].map((edges) => fit(...band, { edges }).edges.depth);
  // "On a court of 4.0 × 1.7 mm that is 0.46 mm": 1.7 × 0.42 = 0.714 of side, less 0.25.
  assert.deepEqual(depths('court', 4, 1.7), [0.464, 0.35]);
  assert.deepEqual(depths('flat', 5, 1.8), [0.6, 0.35]);
  // 0.8 − 0.25, then 0.63 − 0.25, then the least there can be: 0.6 − 0.25.
  assert.deepEqual(depths('flat', 4, 0.8), [0.55, 0.35]);
  assert.deepEqual(depths('d-shape', 4, 1.4), [0.38, 0.35]);
  assert.deepEqual(depths('knife-edge', 6.5, 2.5), [0.35, 0.35]);
  // The width of the edge changes nothing about its depth.
  for (const width of [0.5, 1.1]) assert.deepEqual(fit('flat', 5, 1.8, { edges: bevel(width) }).edges, { type: 'bevel', width, depth: 0.6 });
  // Another depth, at both ends of the slider: 1.8 of side has room for a bevel of 1.0, and 1.2 for one of 0.95.
  const deep = (edges, ...band) => fit(...band, { edges }).edges.depth;
  assert.deepEqual([0.3, 0.6, 1].map((depth) => deep(bevel(0.8, depth), 'flat', 5, 1.8)), [0.3, 0.6, 1]);
  assert.deepEqual([0.3, 1].map((depth) => deep(bevel(0.8, depth), 'flat', 5, 1.2)), [0.3, 0.95]);
  // "On a court of 4.0 × 1.7 mm that is 0.46 mm at the most", for either: 0.714 less 0.25.
  for (const edge of [bevel, (width, depth) => step(width, 'lowered', depth)]) assert.deepEqual([0.3, 0.45, 0.5, 0.6].map((depth) => deep(edge(0.8, depth), 'court', 4, 1.7)), [0.3, 0.45, 0.464, 0.464]);
  assert.deepEqual([0.3, 0.45, 0.6].map((depth) => deep(step(0.8, 'lowered', depth), 'flat', 5, 1.8)), [0.3, 0.45, 0.6]);
});

test('section 28: a lowered step deeper than 0.35 mm leaves 0.8 mm of the thickness, and on a thinner band it stays at 0.35 (D224)', () => {
  const built = (depth, thickness, shape = 'flat') => fit(shape, 4, thickness, { edges: step(0.8, 'lowered', depth) }).edges.depth;
  // Flat, 1.4 mm: 0.6 leaves 0.8 exactly (D141). 1.3 has room for 0.5, 1.2 for 0.4, and what would leave less than 0.35 counts no more.
  assert.deepEqual([1.5, 1.4, 1.3, 1.2, 1.1, 1, 0.8].map((thickness) => built(0.6, thickness)), [0.6, 0.6, 0.5, 0.4, 0.35, 0.35, 0.35]);
  // One of 0.35 or less is built as it was on every band.
  for (const depth of [0.3, 0.35]) assert.deepEqual([1.4, 1.1, 0.8].map((thickness) => built(depth, thickness)), [depth, depth, depth]);
  // It is the thickness that counts, also on a band with a soft inside: 1.2 − 0.8. Its side, 0.74 × 1.2 = 0.888, would leave room for 0.638.
  assert.equal(built(0.6, 1.2, 'flat-court'), 0.4);
  // A domed band that takes a step has the thickness for it. A bevel leaves its metal at the slant, and has no such rule.
  assert.equal(built(0.6, 1.5, 'court'), 0.38); // 0.63 of side less 0.25
  assert.equal(fit('flat', 4, 1, { edges: bevel(0.8, 1) }).edges.depth, 0.75);
});

test('section 32: what is built keeps the level that was chosen', () => {
  assert.deepEqual(fit('flat', 5, 1.8, { edges: step(0.65) }).edges, { type: 'step', level: 'lowered', width: 0.65, depth: 0.35 });
  assert.equal(fit('flat', 5, 1.8, { edges: raised(0.65) }).edges.level, 'raised');
  // And nothing else has one.
  assert.deepEqual(fit('flat', 5, 1.8, { edges: bevel() }).edges, { type: 'bevel', width: 0.8, depth: 0.6 });
});

test('section 28: a raised step is as deep as was asked for, or what leaves 0.8 mm of metal, down to 0.30', () => {
  const built = (...band) => fit(...band, { edges: raised(0.5) }).edges;
  assert.deepEqual(built('flat', 5, 1.8), { type: 'step', level: 'raised', width: 0.5, depth: 0.35, under: 1.45 });
  // 1.1 − 0.8 is 0.30, the least there can be, and 1.2 − 0.8 more than the 0.35.
  assert.deepEqual([built('flat', 4, 1.1), built('flat', 4, 1.2)].map(({ depth, under }) => [depth, under]), [[0.3, 0.8], [0.35, 0.85]]);
  // Rounded outside, 4.0 × 1.6 mm: 1.5 mm from the middle the dome of 0.88 has come down 0.452, which leaves 1.148. Less 0.8 that is 0.348.
  const { depth, under } = built('d-shape', 4, 1.6);
  near(depth, 1.6 - onArc(4, 0.88, 1.5) - 0.8, 0.0015, 'depth');
  assert.ok(depth > 0.34 && depth < 0.349, String(depth));
  assert.equal(under, 0.8);
  // Asked for more: 1.8 takes 0.6 and leaves 1.2, 1.3 takes 0.5 and 1.1 the 0.30 it had.
  assert.deepEqual([[0.6, 1.8], [0.3, 1.8], [0.6, 1.3], [0.45, 1.3], [0.6, 1.1]].map(([wish, thickness]) => { const { depth: deep, under: left } = fit('flat', 4, thickness, { edges: raised(0.5, wish) }).edges; return [deep, left]; }),
    [[0.6, 1.2], [0.3, 1.5], [0.5, 0.8], [0.45, 0.85], [0.3, 0.8]]);
  // "A raised one of 1.8 mm thick to 0.43", on Rounded all round of 4.0 mm: 1.8 less 0.3499 of the dome of 0.648 and 0.2199 of the inside curve of 0.396.
  near(fit('court', 4, 1.8, { edges: raised(0.8, 0.6) }).edges.depth, 1.8 - onArc(4, 0.648, 1.5) - onArc(4, 0.396, 1.5) - 0.8, 0.002, 'depth');
  near(1.8 - onArc(4, 0.648, 1.5) - onArc(4, 0.396, 1.5) - 0.8, 0.43, 0.005, 'the sum');
  // With the softest edges the rounding reaches past the narrowest edge, and the metal is measured there too: a flat band of 3.0 × 3.0 mm is
  // rounded over 0.45 × 3.0 = 1.35 mm. It is thick enough all the same.
  const soft = plainBand(ringOf('flat', 3, 3, {}, { edge: 1 }), library);
  assert.ok(soft.top(1) - soft.bottom(1) < 2.6);
  near(fit('flat', 3, 3, { edges: raised(0.5) }, { edge: 1 }).edges.under, soft.top(1) - soft.bottom(1) - 0.35, polygonAt(soft), 'metal');
  // The side has no say in it: with 0.6 of side and the softest edges a lowered step is only 0.32 deep.
  assert.equal(fit('half-round', 3, 2.1, { edges: raised() }, { edge: 1 }).edges.depth, 0.35);
});

test('the metal left between the raised edges is given at the thinnest place at the chosen width: the drawing shows it', () => {
  // Flat it is the same everywhere. On Rounded outside, 4.0 × 1.6 mm, an edge of 0.8 begins 1.2 mm from the middle and one of 1.1 at 0.9.
  for (const width of [0.5, 0.8, 1.1]) assert.equal(fit('flat', 5, 1.8, { edges: raised(width) }).edges.under, 1.45);
  const { depth } = fit('d-shape', 4, 1.6, { edges: raised() }).edges;
  for (const width of [0.8, 1.1]) near(fit('d-shape', 4, 1.6, { edges: raised(width) }).edges.under, 1.6 - onArc(4, 0.88, 2 - width) - depth, 0.0015, String(width));
  // Nothing else along the edges has such a figure: a bevel and a lowered step take metal off the side.
  for (const edges of [beads(), bevel(), step()]) assert.equal('under' in fit('flat', 5, 1.8, { edges }).edges, false);
});

test('the slider of a raised step changes neither whether it fits nor how deep it is; held against the band worked out apart, on random bands', () => {
  const random = randomSource(212);
  const seen = { full: 0, less: 0, thin: 0, near: 0, patterned: 0, bare: 0 };
  const depths = [0.35, 0.35, 0.3, 0.4, 0.45, 0.5, 0.6];
  for (let round = 0; round < 1500; round += 1) {
    const shape = random.pick(SHAPES);
    // Half of the bands about as thick as a raised step needs.
    const standard = library.profiles.find(({ id }) => id === shape);
    const tuning = Object.fromEntries(['dome', 'inside', 'edge'].map((part) => {
      const range = standard[part] ?? { min: 0, max: 0 };
      return [part, Math.round(100 * range.min + random.next() * 100 * (range.max - range.min)) / 100];
    }));
    const [width, thickness] = [(25 + random.below(random.chance(0.7) ? 25 : 76)) / 10, (random.chance(0.5) ? 11 + random.below(10) : 8 + random.below(23)) / 10];
    const asked = depths[round % depths.length];
    const answers = Array.from({ length: 13 }, (_, k) => fit(shape, width, thickness, { edges: raised((10 + k) / 20, asked) }, tuning));
    const name = `${shape} ${width} × ${thickness} ${JSON.stringify(tuning)}: ${JSON.stringify(answers[0])}`;
    for (const { edges, leftOff: lost } of answers) assert.deepEqual([edges.type, edges.depth, lost], [answers[0].edges.type, answers[0].edges.depth, answers[0].leftOff], name);
    if (leftOff(answers[0]).edges === 'side') continue;

    // The thinnest place between the edges, from the middle to the wall.
    const plain = plainBand(ringOf(shape, width, thickness, {}, tuning), library);
    const { half, top, bottom } = plain;
    const slack = polygonAt(plain);
    const thinnest = (edge) => Math.min(...Array.from({ length: 101 }, (_, k) => { const x = (half - edge) * (k / 100); return top(x) - bottom(x); }));
    const room = thinnest(0.5) - 0.8;
    if (Math.abs(room - 0.3) < slack) { seen.near += 1; continue; }
    assert.equal(answers[0].edges.type, room > 0.3 ? 'step' : 'none', name);
    if (room < 0.3) {
      assert.deepEqual(leftOff(answers[0]), { edges: 'thin' }, name);
      seen.thin += 1;
      continue;
    }
    near(answers[0].edges.depth, Math.min(asked, room), slack, name);
    answers.forEach(({ edges }, k) => {
      assert.equal(edges.width, (10 + k) / 20, name);
      assert.ok(edges.under >= 0.8, name);
      near(edges.under, thinnest(edges.width) - edges.depth, slack, name);
    });
    seen[room < asked ? 'less' : 'full'] += 1;

    // Hammered and sparkle go by the same narrowest edge (D218), whatever the slider says, and besides that by the 1.5 mm of every band.
    const surface = random.pick([hammered(), sparkle()]);
    const deep = DEEPEST[surface.type];
    const spare = room - Math.min(asked, room) - deep;
    if (Math.abs(spare) < 2 * slack) continue;
    for (const edge of [0.5, 0.8, 1.1]) {
      const { edges, surface: covered, leftOff: lost } = fit(shape, width, thickness, { edges: raised(edge, asked), surface }, tuning);
      const fits = spare > 0 && thickness >= 1.5;
      assert.deepEqual([edges.type, edges.depth, covered.type, lost], ['step', answers[0].edges.depth, fits ? surface.type : 'polished', fits ? [] : [{ place: 'surface', reason: 'thin' }]], `${name} ${surface.type}`);
      near(edges.under, thinnest(edge) - edges.depth - (fits ? deep : 0), slack, name);
      seen[fits ? 'patterned' : 'bare'] += 1;
    }
  }
  assert.ok(seen.full > 400 && seen.less > 30 && seen.thin > 100 && seen.near < 80 && seen.patterned > 900 && seen.bare > 300, JSON.stringify(seen));
});

test('hammered and sparkle beside a line between raised edges: fit and metal by where section 27 lets the pattern lie, on random bands', () => {
  const random = randomSource(218);
  const seen = { away: 0, up: 0, off: 0 };
  for (let round = 0; round < 1500; round += 1) {
    const shape = random.pick(['court', 'd-shape', 'flat-court', 'flat', 'half-round']);
    const [width, thickness, edge] = [(40 + random.below(61)) / 10, (15 + random.below(16)) / 10, (10 + random.below(13)) / 20];
    const [middle, surface] = [random.pick([grooves(0.3 + random.below(10) / 10), grooves(), groove(0.5, 0.33), groove(), beads()]), random.pick([hammered(), sparkle(), hammered('all'), sparkle('all')])];
    const ring = ringOf(shape, width, thickness, { edges: raised(edge, [0.35, 0.35, 0.3, 0.45, 0.6][round % 5]), middle, surface });
    const [answer, bare] = [ring, { ...ring, surface: POLISHED }].map((one) => fitDetails(one, library));
    if (answer.edges.type === 'none') continue;
    const name = `${shape} ${width} × ${thickness}, ${JSON.stringify([edge, middle, surface])}: ${JSON.stringify(answer)}`;
    assert.deepEqual([answer.edges.depth, answer.middle], [bare.edges.depth, bare.middle], name);
    // Section 27: "so do the strips outside two grooves" stay bright. Nothing else keeps a pattern away from both edges, and "All of the outside" does not.
    const isAway = answer.middle.type === 'grooves' && surface.where === 'between';
    const plain = plainBand(ring, library);
    const metal = (x) => plain.top(x) - plain.bottom(x) - answer.edges.depth;
    const deep = DEEPEST[surface.type];
    // Beside the grooves as they are built: at 0.28 of what lies between the edges, less half their width.
    const spare = metal(isAway ? 0.28 * (width - 2 * edge) - answer.middle.width / 2 : width / 2 - 0.5) - deep - 0.8;
    const slack = polygonAt(plain);
    if (Math.abs(spare) < 2 * slack) continue;
    assert.deepEqual([answer.surface.type, leftOff(answer).surface], spare > 0 ? [surface.type, undefined] : ['polished', 'thin'], name);
    near(answer.edges.under, metal(width / 2 - edge) - (spare > 0 && !isAway ? deep : 0), slack, name);
    seen[spare < 0 ? 'off' : isAway ? 'away' : 'up'] += 1;
  }
  assert.ok(Object.values(seen).every((count) => count > 150), JSON.stringify(seen));
});

test('section 28: much thicker than the suggestion a raised step fits a High dome too, from 1.9 mm, and a Ridge from 2.5', () => {
  const thinnestOf = (shape) => {
    for (let tenths = 8; tenths <= 30; tenths += 1) {
      for (let width = 1.5; width <= 10; width += 0.5) if (fit(shape, width, tenths / 10, { edges: raised() }).leftOff.length === 0) return tenths / 10;
    }
    return null;
  };
  assert.deepEqual([thinnestOf('half-round'), thinnestOf('knife-edge')], [1.9, 2.5]);
});

test('section 28: a line between raised edges is cut into the lower part, and its own 0.8 mm counts from there', () => {
  const middle = (thickness, wish, edges = raised()) => fit('flat', 5, thickness, { edges, middle: wish }).middle;
  // 1.8 less 0.35 is 1.45: a groove of 0.5 leaves 0.95 of it. Beside a lowered step it leaves 1.3.
  assert.deepEqual([middle(1.8, groove()), middle(1.8, groove(), step())].map(({ depth, under }) => [depth, under]), [[0.5, 0.95], [0.5, 1.3]]);
  // 1.5 less 0.35 and 0.8 leaves 0.35 for it, and 1.4 leaves 0.25, less than the 0.3 a groove has at least.
  assert.deepEqual([middle(1.5, groove()).depth, middle(1.5, groove()).under], [0.35, 0.8]);
  for (const wish of [groove(), groove(0.3, 0.25), grooves()]) assert.deepEqual(leftOff(fit('flat', 5, 1.4, { edges: raised(), middle: wish })), { middle: 'thin' });
  // The channel of a bead line is half a bead deep: 0.25 takes one of 0.5, and at 1.3 mm not even one of 0.4.
  assert.equal(middle(1.4, beads(0.6)).size, 0.5);
  assert.deepEqual(leftOff(fit('flat', 5, 1.3, { edges: raised(), middle: beads(0.4) })), { middle: 'thin' });
  // Where the raised edge is less deep there is more for the line: at 1.1 mm the edge leaves 0.8 exactly, and nothing for it.
  assert.deepEqual(leftOff(fit('flat', 5, 1.1, { edges: raised(), middle: beads(0.4) })), { middle: 'thin' });
  // The places and the free outside are those of a lowered step.
  assert.deepEqual(middle(1.8, grooves()).at, middle(1.8, grooves(), step()).at);
});

test('section 28: deeper raised edges leave less for a line in the middle and for a pattern, which get shallower or are left off', () => {
  const middle = (thickness, depth, wish = groove()) => fit('flat', 5, thickness, { edges: raised(0.8, depth), middle: wish });
  // 1.8 mm: 0.35 leaves 1.45, enough for a groove of 0.5; 0.6 leaves 1.2 and room for 0.4. 1.7 leaves 0.3 of room, and 1.6 less than that.
  assert.deepEqual([[1.8, 0.35], [1.8, 0.6], [1.7, 0.6]].map((one) => { const { middle: { depth, under } } = middle(...one); return [depth, under]; }), [[0.5, 0.95], [0.4, 0.8], [0.3, 0.8]]);
  assert.deepEqual([leftOff(middle(1.6, 0.6)), middle(1.6, 0.35).middle.depth], [{ middle: 'thin' }, 0.45]);
  // Hammered goes 0.12 deep. 1.5 less 0.6 is 0.9, and 0.78 under a dent is too little; 1.6 leaves 0.88.
  const pattern = (thickness, depth, surface) => leftOff(fit('flat', 5, thickness, { edges: raised(0.8, depth), surface }));
  assert.deepEqual([pattern(1.5, 0.35, hammered()), pattern(1.5, 0.6, hammered()), pattern(1.6, 0.6, hammered())], [{}, { surface: 'thin' }, {}]);
  // Sparkle 0.3: 1.7 less 0.6 leaves exactly 0.8 under a facet (D141).
  assert.deepEqual([pattern(1.6, 0.6, sparkle()), pattern(1.7, 0.6, sparkle())], [{ surface: 'thin' }, {}]);
  assert.equal(fit('flat', 5, 1.7, { edges: raised(0.8, 0.6), surface: sparkle() }).edges.under, 0.8);
  // A deeper bevel or lowered step costs neither anything.
  for (const edges of [bevel(0.8, 1), step(0.8, 'lowered', 0.6)]) assert.deepEqual(leftOff(fit('flat', 5, 1.5, { edges, middle: groove(), surface: sparkle() })), {});
});

test('section 28: between raised edges 0.8 mm stays under the deepest dent and the deepest facet too, or the surface is left off (D218)', () => {
  // The metal of a band of 4.0 mm wide at the narrowest edge, 1.5 mm from its middle: the thickness less what the two curves of section 14 have
  // taken there. The raised step takes 0.35 of it, or what leaves 0.8.
  const left = ([dome, inside], thickness, deep) => {
    const metal = thickness - onArc(4, dome * thickness, 1.5) - onArc(4, inside * thickness, 1.5);
    return metal - Math.min(0.35, metal - 0.8) - deep;
  };
  // Section 14, the standard proportions; section 28, from which thickness hammered and sparkle fit there. Both need 1.5 mm anyway.
  const table = { court: [[0.36, 0.22], 1.9, 2.2], 'd-shape': [[0.55, 0], 1.8, 2], 'flat-court': [[0, 0.26], 1.5, 1.7], flat: [[0, 0], 1.5, 1.5] };
  for (const [shape, [curves, ...from]] of Object.entries(table)) {
    [hammered(), sparkle()].forEach((surface, k) => {
      const thicknesses = Array.from({ length: 16 }, (_, n) => (15 + n) / 10);
      const [enough, less] = [thicknesses.find((thickness) => left(curves, thickness, DEEPEST[surface.type]) >= 0.8), from[k] - 0.1];
      assert.equal(enough, from[k], `the design and the calculation: ${surface.type} on ${shape}`);
      assert.deepEqual([leftOff(fit(shape, 4, enough, { edges: raised(), surface })), leftOff(fit(shape, 4, less, { edges: raised(), surface }))], [{}, { surface: 'thin' }], `${surface.type} on ${shape}`);
      // Without the raised edges the 1.5 mm is all it asks for, and so with a lowered one.
      for (const edges of [NONE, step(), bevel()]) assert.equal(fit(shape, 4, 1.5, { edges, surface }).surface.type, surface.type);
      // A fine surface takes nothing off.
      assert.deepEqual(leftOff(fit(shape, 4, Math.max(less, 1.7), { edges: raised(), surface: matte() })), {});
    });
  }
});

test('a pattern that is too deep for the metal between raised edges is all that goes, and the raised step stays as it was', () => {
  for (const surface of [hammered(), sparkle('all')]) {
    for (const middle of [NONE, groove(0.5, 0.33), beads()]) {
      const [lost, polished] = [surface, POLISHED].map((one) => fit('court', 4, 1.8, { edges: raised(), middle, surface: one }));
      assert.deepEqual(lost, { ...polished, leftOff: [{ place: 'surface', reason: 'thin' }] });
      assert.equal(lost.edges.level, 'raised');
    }
  }
  // And a raised step that does not fit asks nothing of the surface: 1.6 mm is too thin for it, and enough for hammered.
  assert.deepEqual(leftOff(fit('court', 4, 1.6, { edges: raised(), surface: hammered() })), { edges: 'thin' });
});

test('what is said to be left between raised edges is what is left under the deepest point of the pattern, at the chosen width', () => {
  // Flat, 5.0 × 1.8 mm: 1.45 between the edges, less 0.12 and less 0.3. A fine surface takes nothing.
  const under = (band, details) => fit(...band, { edges: raised(), ...details }).edges.under;
  const band = ['flat', 5, 1.8];
  assert.deepEqual([POLISHED, matte(), hammered(), sparkle(), sparkle('all')].map((surface) => under(band, { surface })), [1.45, 1.45, 1.33, 1.15, 1.15]);
  // Where the pattern is left off nothing of it is counted: 1.5 mm of court is too thin for a raised step with hammered, 1.8 too.
  assert.equal(under(['court', 4, 1.8], { surface: hammered() }), under(['court', 4, 1.8], {}));
  // On a dome it hangs on the width of the edge. Rounded outside, 4.0 × 2.0 mm: a dome of 1.1, of radius 2.37. The outline has 26 pieces of 0.18 mm
  // of it, whose middle lies 0.18² ÷ (8 × 2.37) = 0.0017 mm inside it, and 0.0022 straight down where it falls at 39°.
  for (const width of [0.5, 0.8, 1.1]) near(under(['d-shape', 4, 2], { edges: raised(width), surface: sparkle() }), 2 - onArc(4, 1.1, 2 - width) - 0.35 - 0.3, 0.0025, String(width));
  // It is the design that has the last word on how deep the raised step is: no pattern makes it less deep.
  assert.equal(fit('d-shape', 4, 2, { edges: raised(), surface: sparkle() }).edges.depth, 0.35);
});

test('where two grooves keep a pattern away from raised edges, the 0.8 mm is measured beside the grooves and nothing of it is counted at the edges', () => {
  /** The metal of Rounded all round, 6.0 mm wide, under the lower outside at x: less what the two curves have taken there, and the 0.35. */
  const metal = (thickness, x) => thickness - onArc(6, 0.36 * thickness, x) - onArc(6, 0.22 * thickness, x) - 0.35;
  const of = (thickness, middle, surface) => fit('court', 6, thickness, { edges: raised(), middle, surface });
  // Edges of 0.8 begin 2.2 mm from the middle. Between them lie 4.4 mm, so two grooves lie at 0.28 × 4.4 = 1.232, and 0.5 wide they end at 0.982.
  // 6.0 × 2.4 mm: at the foot of the wall 1.32 is left. The facets end at the grooves, so nothing goes off that.
  near(metal(2.4, 2.2), 1.3234, 0.0001);
  const wide = of(2.4, grooves(), sparkle());
  assert.deepEqual([wide.surface.type, wide.strips.filter(({ bright }) => !bright)], ['sparkle', [{ from: -0.982, to: 0.982, bright: false }]]);
  near(wide.edges.under, 1.3234, 0.0025);
  assert.equal(wide.edges.under, of(2.4, grooves(), POLISHED).edges.under);
  // 6.0 × 2.0 mm: beside the grooves 1.23 stays under the facets, and at the foot of the wall there is 1.04. Half a millimetre from the side there is
  // 0.86, too little for a pattern that comes up to there.
  near(metal(2, 0.982) - 0.3, 1.2304, 0.0001);
  near(metal(2, 2.5), 0.8555, 0.0001);
  const low = of(2, grooves(), sparkle());
  assert.deepEqual([low.surface.type, low.leftOff], ['sparkle', []]);
  near(low.edges.under, 1.0389, 0.0025);
  for (const [middle, surface] of [[NONE, sparkle()], [grooves(), sparkle('all')], [groove(0.5, 0.33), sparkle()], [groove(), sparkle()], [beads(), sparkle()]]) {
    assert.deepEqual(leftOff(of(2, middle, surface)), { surface: 'thin' }, JSON.stringify([middle, surface]));
  }
  // "With one groove off the middle it still does, on the wide side. On 'All of the outside' it always does."
  for (const [middle, surface] of [[groove(0.5, 0.33), sparkle()], [groove(0.5, 0.67), sparkle()], [groove(), sparkle()], [beads(), sparkle()], [NONE, sparkle()], [grooves(), sparkle('all')], [groove(0.5, 0.33), sparkle('all')]]) {
    near(of(2.5, middle, surface).edges.under, metal(2.5, 2.2) - 0.3, 0.0025, JSON.stringify([middle, surface]));
  }
  // Flat, 5.0 × 1.8 mm, has 1.45 everywhere between the edges.
  const flat = (middle, surface) => fit('flat', 5, 1.8, { edges: raised(), middle, surface }).edges.under;
  assert.deepEqual([[grooves(), sparkle()], [grooves(), hammered()], [grooves(), sparkle('all')], [grooves(), hammered('all')], [groove(0.5, 0.33), sparkle()], [grooves(), matte()]].map((one) => flat(...one)), [1.45, 1.45, 1.15, 1.33, 1.15, 1.45]);
  // How much a pattern may take beside the grooves: 1.5304 − 0.8 = 0.7304 of the 2.0 mm. Facets that would be deeper are left off there as well.
  const deep = (depth) => { const tuned = copyOf(library); tuned.details.surface.find(({ id }) => id === 'sparkle').depth = depth; return leftOff(fitDetails(ringOf('court', 6, 2, { edges: raised(), middle: grooves(), surface: sparkle() }), tuned)); };
  assert.deepEqual([deep(0.72), deep(0.74)], [{}, { surface: 'thin' }]);
});

test('a raised step that is left off takes nothing from the band: no metal, and no room between the edges', () => {
  // Rounded all round, 4.0 × 1.6 mm, is too thin for it, and then the middle is that of a plain band.
  for (const wish of [groove(0.5, 0.33), grooves(1.2), beads()]) {
    const [plain, lost] = [{}, { edges: raised() }].map((details) => fit('court', 4, 1.6, { middle: wish, surface: matte(), ...details }));
    assert.deepEqual(lost, { ...plain, leftOff: [{ place: 'edges', reason: 'thin' }] });
  }
});

test('an edge stays clear of the rounding of the inside corner, which takes up to 45 % of the side', () => {
  // "The two inside corners do not change." With the softest edges they take more than 0.25 mm of a low side, and 0.01 mm stays straight.
  const depths = (shape, width, thickness, tuning) => [bevel(), step()].map((edges) => fit(shape, width, thickness, { edges }, { edge: 1, ...tuning }).edges.depth);
  // Flat, 0.8 thick: 0.45 × 0.8 = 0.36 is rounded, which leaves 0.8 − 0.37.
  assert.deepEqual(depths('flat', 2.5, 0.8), [0.43, 0.35]);
  // Rounded all round, 1.5 thick with a dome of 0.38 and an inside curve of 0.22: 0.6 of side, the least there can be. 0.27 of it is rounded.
  assert.deepEqual(depths('court', 4, 1.5, { dome: 0.38 }), [0.32, 0.32]);
  // With more side the 0.25 mm of section 28 is the larger of the two, as it always is at the standard fine-tuning.
  assert.deepEqual(depths('flat', 2.5, 0.8, { edge: 0.5 }), [0.55, 0.35]);
});

test('section 28: a groove that starts at 0.5 deep is as deep as it is wide, at least 0.3, and less where 0.8 mm would not remain', () => {
  const middle = (thickness, width) => fit('flat', 5, thickness, { middle: groove(width) }).middle;
  // "On the drawing: groove 0.5 × 0.5 · 1.3 left underneath", on 1.8 mm.
  assert.deepEqual(middle(1.8, 0.5), { type: 'groove', width: 0.5, place: 0.5, depth: 0.5, at: [0], under: 1.3 });
  assert.deepEqual([0.3, 0.35, 0.45, 0.5, 0.55, 1.2].map((width) => middle(1.8, width).depth), [0.3, 0.35, 0.45, 0.5, 0.5, 0.5]);
  // 1.2 mm thick: 0.4 deep at most. 1.1 mm: 0.3, and 0.8 stays under it.
  assert.deepEqual([0.35, 0.5, 1.2].map((width) => [middle(1.2, width).depth, middle(1.2, width).under]), [[0.35, 0.85], [0.4, 0.8], [0.4, 0.8]]);
  assert.deepEqual([middle(1.1, 1.2).width, middle(1.1, 1.2).depth, middle(1.1, 1.2).under], [1.2, 0.3, 0.8]);
});

test('section 28: a groove is as deep as was asked for, never deeper than it is wide, and less where 0.8 mm would not remain', () => {
  for (const line of [(width, depth) => groove(width, 0.5, depth), grooves]) {
    const depths = (thickness, ...wishes) => wishes.map((wish) => { const { depth, under } = fit('flat', 5, thickness, { middle: line(...wish) }).middle; return [depth, under]; });
    assert.deepEqual(depths(1.8, [0.8, 0.3], [0.8, 0.4], [0.8, 0.5]), [[0.3, 1.5], [0.4, 1.4], [0.5, 1.3]]);
    // "Never deeper than the groove is wide."
    assert.deepEqual(depths(1.8, [0.3, 0.5], [0.3, 0.3], [0.4, 0.5], [0.4, 0.35]), [[0.3, 1.5], [0.3, 1.5], [0.4, 1.4], [0.35, 1.45]]);
    // 1.2 mm has room for 0.4, and 1.1 for the least there is.
    assert.deepEqual(depths(1.2, [0.8, 0.5], [0.8, 0.35]), [[0.4, 0.8], [0.35, 0.85]]);
    assert.deepEqual(depths(1.1, [0.8, 0.5], [0.8, 0.3]), [[0.3, 0.8], [0.3, 0.8]]);
  }
});

test('section 28: the depth never decides whether its own choice fits, nor how wide it is or where it lies, on random bands', () => {
  const random = randomSource(219);
  const seen = { full: 0, less: 0, off: 0 };
  for (let round = 0; round < 1500; round += 1) {
    const shape = random.pick(SHAPES);
    const standard = library.profiles.find(({ id }) => id === shape);
    const tuning = Object.fromEntries(['dome', 'inside', 'edge'].map((part) => {
      const range = standard[part] ?? { min: 0, max: 0 };
      return [part, Math.round(100 * range.min + random.next() * 100 * (range.max - range.min)) / 100];
    }));
    const [width, thickness] = [(20 + random.below(81)) / 10, (8 + random.below(23)) / 10];
    const place = random.pick(['edges', 'middle']);
    const id = random.pick(place === 'edges' ? ['bevel', 'step'] : ['groove', 'grooves']);
    const { width: wide, depth: range, level, place: spot } = library.details[place].find((choice) => choice.id === id);
    const value = { type: id, ...(level && { level: random.pick(level.options) }), width: Math.round(20 * wide.min + random.below(Math.round(20 * (wide.max - wide.min)) + 1)) / 20, ...(spot && { place: (25 + random.below(51)) / 100 }) };
    const beside = place === 'edges' ? {} : { edges: random.pick([NONE, beads(), bevel(), step(), raised(0.8, 0.6)]) };
    const asked = Array.from({ length: Math.round((range.max - range.min) * 20) + 1 }, (_, k) => Math.round(20 * range.min + k) / 20);
    const answers = asked.map((depth) => fit(shape, width, thickness, { ...beside, [place]: { ...value, depth } }, tuning));
    const name = `${shape} ${width} × ${thickness} ${JSON.stringify([tuning, beside, value])}`;
    const { [place]: { depth: most, under, ...rest }, leftOff: lost } = answers.at(-1);
    answers.forEach((answer, k) => {
      const { depth, under: left, ...others } = answer[place];
      assert.deepEqual([others, answer.leftOff], [rest, lost], name);
      if (rest.type === 'none') return void (seen.off += 1);
      // As deep as was asked for, up to what there is room for; and what stays under it is the rest.
      assert.equal(depth, Math.min(asked[k], most), name);
      if (under !== undefined) near(left + depth, under + most, 1e-6, name);
      seen[depth < asked[k] ? 'less' : 'full'] += 1;
    });
    // What is built goes on being built: nothing of it moves or shrinks any more.
    if (rest.type !== 'none') assert.deepEqual(fit(shape, width, thickness, { ...beside, [place]: { ...value, ...Object.fromEntries(Object.keys(value).map((key) => [key, answers.at(-1)[place][key]])), depth: most } }, tuning)[place], answers.at(-1)[place], name);
  }
  assert.ok(seen.full > 4000 && seen.less > 1500 && seen.off > 1500, JSON.stringify(seen));
});

test('section 33: the channel of a row of beads is half a bead deep', () => {
  assert.deepEqual(fit('flat', 5, 1.8, { edges: beads(0.6) }).edges, { type: 'beads', size: 0.6, depth: 0.3 });
  assert.deepEqual(fit('flat', 5, 1.8, { middle: beads(0.4) }).middle, { type: 'beads', size: 0.4, depth: 0.2, at: [0], under: 1.6 });
});

test('section 28: the metal is measured where there is least of it, at the end of a groove that lies farthest out', () => {
  // Rounded outside, 4.0 × 1.6: two grooves of 0.5 at 0.28 × 4 = 1.12 from the middle, so out to 1.37.
  const dome = 0.55 * 1.6;
  const metal = 1.6 - onArc(4, dome, 1.37);
  near(metal, 1.2286, 0.0001, 'the sum');
  const built = fit('d-shape', 4, 1.6, { middle: grooves() }).middle;
  // The outline has straight stretches of 0.16 mm, which lie up to 0.0012 mm inside the arc.
  near(built.depth, metal - 0.8, 0.0015, 'depth');
  assert.deepEqual([built.width, built.under, built.at], [0.5, 0.8, [-1.12, 1.12]]);
  // Rounded all round, 4.0 × 1.5: the inside curve takes its part too.
  const both = 1.5 - onArc(4, 0.36 * 1.5, 1.37) - onArc(4, 0.22 * 1.5, 1.37);
  near(both, 1.1038, 0.0001, 'the sum');
  near(fit('court', 4, 1.5, { middle: grooves() }).middle.depth, both - 0.8, 0.0015, 'depth');
  // And 4.0 × 1.3 leaves 1.0035 mm under the smallest pair of grooves: 0.3 deep is too much.
  near(1.3 - onArc(4, 0.36 * 1.3, 1.27) - onArc(4, 0.22 * 1.3, 1.27), 1.0035, 0.0001, 'the sum');
  assert.deepEqual(leftOff(fit('court', 4, 1.3, { middle: grooves() })), { middle: 'thin' });
  // A row of beads: the floor of its channel runs out to 0.55 of a bead from the middle.
  near(fit('d-shape', 4, 1.6, { middle: beads(0.6) }).middle.under, 1.6 - onArc(4, dome, 0.33) - 0.3, 0.0015, 'under the beads');
});

test('section 28: the metal is measured on the band as it is made, with its rounded edges', () => {
  // Flat, 2.5 × 1.8 with the largest rounding: 45 % of 1.8 is 0.81 mm. A groove of 0.65 at a quarter ends 0.95 from the middle.
  // The curve of section 16 from (1.25, 0.99) over the corner (1.25, 1.8) to (0.44, 1.8): x = 1.25 − 0.81 t², y = 1.8 − 0.81 (1 − t)².
  const t = Math.sqrt((1.25 - 0.95) / 0.81);
  const lower = 0.81 * (1 - t) ** 2;
  near(lower, 0.1241, 0.0001, 'the sum');
  const { under } = fit('flat', 2.5, 1.8, { middle: groove(0.65, 0.25) }, { edge: 1 }).middle;
  // The inside is rounded the same way. The seven straight stretches of such a curve lie up to 0.007 mm from it.
  near(under, 1.8 - 2 * lower - 0.5, 0.014, 'under the groove');
  // 2.4 mm thick with half the rounding: 0.02 + 0.5 × (1.08 − 0.02) = 0.55, so the curve begins at 0.7. A groove of 0.5 at 0.32 of
  // the width ends exactly there, on a point of the outline, and has all the metal under it.
  const touching = fit('flat', 2.5, 2.4, { middle: groove(0.5, 0.32) }, { edge: 0.5 }).middle;
  assert.deepEqual([touching.place, touching.under], [0.32, 1.9]);
});

// ── Smaller before nothing (section 28) ─────────────────────────────────────

test('section 28: a detail that has no room at its size gets the largest size that fits', () => {
  // The example of the slider: "This band has room for 0.35 mm." Beads of 0.5 reach 0.17 + 0.25 + 0.95 × 0.5 = 0.895 in from the
  // side, so 4.0 mm leaves 2.21. The two grooves lie at 0.22 of that, 0.4862; less 0.3 on the outside, twice that is 0.3724.
  const answer = fit('flat', 4, 1.6, { edges: beads(), middle: grooves() });
  assert.deepEqual(answer.edges, { type: 'beads', size: 0.5, depth: 0.25 });
  assert.deepEqual(answer.middle, { type: 'grooves', width: 0.35, depth: 0.35, at: [-0.6188, 0.6188], under: 1.25 });
  assert.deepEqual(answer.leftOff, []);
  // Without the beads: 0.88 − 0.3 = 0.58, so 1.16.
  assert.equal(fit('flat', 4, 1.6, { middle: grooves(1.2) }).middle.width, 1.15);
  assert.equal(fit('flat', 4, 1.6, { middle: grooves(1.1) }).middle.width, 1.1);
  // A bead line for want of metal: 1.0 mm less 0.8 is half a bead of 0.4; 1.1 mm takes one of 0.6.
  assert.deepEqual([1, 1.1].map((thickness) => fit('flat', 4, thickness, { middle: beads(0.6) }).middle.size), [0.4, 0.6]);
});

test('section 28: a groove off the middle moves towards the middle first, as far as it must', () => {
  const middle = (wish, edges = NONE, width = 2.5) => {
    const { width: wide, place, at } = fit('flat', width, 1.8, { edges, middle: wish }).middle;
    return [wide, place, ...at];
  };
  // On 2.5 mm a groove of 1.2 needs 0.3 + 0.6 = 0.9 to its middle: 0.36 of the width.
  assert.deepEqual(middle(groove(0.65, 0.25)), [0.65, 0.25, -0.625]);
  assert.deepEqual(middle(groove(1.2, 0.25)), [1.2, 0.36, -0.35]);
  assert.deepEqual(middle(groove(0.7, 0.75)), [0.7, 0.74, 0.6]);
  assert.deepEqual(middle(groove(1.2, 0.75)), [1.2, 0.64, 0.35]);
  assert.deepEqual(middle(groove(1.2, 0.45)), [1.2, 0.45, -0.125], 'where it has room it stays');
  // Between bevels of 1.1 on 3.5 mm lie 1.3 mm. 0.5 wide: (0.3 + 0.25) ÷ 1.3 = 0.423. 0.65 wide: 0.481.
  assert.deepEqual(middle(groove(0.5, 0.33), bevel(1.1), 3.5), [0.5, 0.43, -0.091]);
  assert.deepEqual(middle(groove(0.65, 0.33), bevel(1.1), 3.5), [0.65, 0.49, -0.013]);
  // Only then narrower: 1.3 − 0.6 = 0.7, in the middle.
  assert.deepEqual(middle(groove(1.2, 0.33), bevel(1.1), 3.5), [0.7, 0.5, 0]);
  assert.deepEqual(middle(groove(1.2, 0.67), bevel(1.1), 3.5), [0.7, 0.5, 0]);
});

test('section 28: for want of metal a groove gets shallower, then moves, then gets narrower', () => {
  // Rounded outside, 4.0 × 1.2. A groove of 0.4 in the middle has 1.2 less a hair at 0.2: 0.39 deep instead of 0.4.
  const metal = (width, x) => 1.2 - onArc(width, 0.55 * 1.2, x);
  const centred = fit('d-shape', 4, 1.2, { middle: groove(0.4) }).middle;
  near(centred.depth, metal(4, 0.2) - 0.8, 0.0015, 'depth');
  assert.deepEqual([centred.width, centred.place], [0.4, 0.5]);
  // 0.3 deep needs 1.1 mm. At 0.35 of 4.0 the groove ends at 0.8, at 0.34 at 0.84.
  near(metal(4, 0.8), 1.1034, 0.0001, 'the sum');
  near(metal(4, 0.84), 1.0933, 0.0001, 'the sum');
  const moved = fit('d-shape', 4, 1.2, { middle: groove(0.4, 0.25) }).middle;
  assert.deepEqual([moved.width, moved.place, moved.at], [0.4, 0.35, [-0.6]]);
  // 2.5 mm wide, in the middle: 1.05 ends at 0.525, 1.1 at 0.55.
  near(metal(2.5, 0.525), 1.106, 0.0001, 'the sum');
  near(metal(2.5, 0.55), 1.0966, 0.0001, 'the sum');
  assert.equal(fit('d-shape', 2.5, 1.2, { middle: groove(1.2) }).middle.width, 1.05);
});

test('section 28: the edges come first, then the middle, then the surface', () => {
  const answer = fit('flat', 2.5, 1.4, { edges: bevel(1.1), middle: groove(), surface: hammered() });
  assert.deepEqual(answer.edges, { type: 'bevel', width: 1.1, depth: 0.6 });
  assert.deepEqual([answer.middle, answer.surface], [NONE, POLISHED]);
  assert.deepEqual(answer.leftOff, [{ place: 'middle', reason: 'room' }, { place: 'surface', reason: 'thin' }]);
  // An edge that is left off takes no room.
  const free = fit('d-shape', 2.5, 1.3, { edges: bevel(1.1), middle: groove() });
  assert.deepEqual([leftOff(free), free.middle.width], [{ edges: 'side' }, 0.5]);
  // Everything at once that a small thin band has no place for.
  const none = fit('flat', 2, 1, { edges: beads(), middle: grooves(), surface: hammered() });
  assert.deepEqual(none, {
    edges: NONE, middle: NONE, surface: POLISHED, strips: [{ from: -1, to: 1, bright: true }], stops: false,
    leftOff: [{ place: 'edges', reason: 'narrow' }, { place: 'middle', reason: 'narrow' }, { place: 'surface', reason: 'thin' }],
  });
});

test('section 28: the design keeps what was asked for, and it shows again when there is room', () => {
  const wide = apply(firstDesign(library), ['setProfile', { profile: 'flat' }], ['setWidth', { width: 5 }],
    ['setEdges', { edges: beads(0.6) }], ['setMiddle', { middle: grooves(0.8) }], ['setSurface', { surface: matte() }]);
  const before = fitDetails(ringDesign(wide, 0), library);
  assert.deepEqual([before.edges.size, before.middle.width, before.leftOff], [0.6, 0.65, []]); // 5 − 2.08 = 2.92; 0.6424 − 0.3 = 0.3424, twice
  // Narrower: first smaller, then nothing. 4 − 2.08 = 1.92; 0.4224 − 0.3 = 0.1224: too little for the smallest.
  const narrow = apply(wide, ['setWidth', { width: 2.5 }]);
  assert.deepEqual(leftOff(fitDetails(ringDesign(narrow, 0), library)), { edges: 'narrow', middle: 'narrow' });
  assert.deepEqual(leftOff(fitDetails(ringDesign(apply(narrow, ['setWidth', { width: 4 }]), 0), library)), { middle: 'room' });
  assert.deepEqual([narrow.base.edges, narrow.base.middle], [beads(0.6), grooves(0.8)]);
  const again = apply(narrow, ['setWidth', { width: 5 }]);
  assert.equal(writeDesign(again), writeDesign(wide));
  assert.deepEqual(fitDetails(ringDesign(again, 0), library), before);
});

// ── What is bright and what carries the surface (section 27, D116) ──────────

/** The strips as text: "-2.5 bright -1.7 matte 1.7 bright 2.5". */
const strips = (answer) => answer.strips.reduce((text, { from, to, bright }, k) => {
  assert.equal(from, k === 0 ? -answer.strips.at(-1).to : answer.strips[k - 1].to, 'each begins where the one before it ends');
  return `${text} ${bright ? 'bright' : 'surface'} ${to}`;
}, String(answer.strips[0].from));
const bands = (details, width = 5) => strips(fit('flat', width, 1.8, details));

test('section 27: a surface stops at the lines, and the lines stay bright', () => {
  assert.equal(bands({ surface: matte() }), '-2.5 surface 2.5');
  // "Beads, bevels, steps and grooves stay polished"; beads of 0.5 reach 0.895 in from the side.
  assert.equal(bands({ surface: matte(), edges: bevel() }), '-2.5 bright -1.7 surface 1.7 bright 2.5');
  assert.equal(bands({ surface: matte(), edges: step(1.1) }), '-2.5 bright -1.4 surface 1.4 bright 2.5');
  assert.equal(bands({ surface: matte(), edges: beads() }), '-2.5 bright -1.605 surface 1.605 bright 2.5');
  // "Of a raised step the two edges stay bright and the surface lies on the lower part between them; the switch works as for a lowered step."
  assert.equal(bands({ surface: matte(), edges: raised(1.1) }), '-2.5 bright -1.4 surface 1.4 bright 2.5');
  assert.equal(bands({ surface: matte('all'), edges: raised(1.1) }), '-2.5 surface 2.5');
  // "A single groove in the middle and a bead line have the surface on both sides." The channel runs out to 0.95 × 0.5.
  assert.equal(bands({ surface: matte(), middle: groove() }), '-2.5 surface -0.25 bright 0.25 surface 2.5');
  assert.equal(bands({ surface: matte(), middle: beads() }), '-2.5 surface -0.475 bright 0.475 surface 2.5');
  // "so do the strips outside two grooves": at 0.28 × 5 = 1.4, 0.5 wide.
  assert.equal(bands({ surface: matte(), middle: grooves() }), '-2.5 bright -1.15 surface 1.15 bright 2.5');
  // "and the narrower side beside a groove that is off the middle": at 0.17 × 5 = 0.85.
  assert.equal(bands({ surface: matte(), middle: groove(0.5, 0.33) }), '-2.5 bright -0.6 surface 2.5');
  assert.equal(bands({ surface: matte(), middle: groove(0.5, 0.67) }), '-2.5 surface 0.6 bright 2.5');
  // Between bevels of 0.8 lie 3.4 mm: the groove at 0.17 × 3.4 = 0.578, the pair at 0.28 × 3.4 = 0.952.
  assert.equal(bands({ surface: matte(), edges: bevel(), middle: groove(0.5, 0.33) }), '-2.5 bright -0.328 surface 1.7 bright 2.5');
  assert.equal(bands({ surface: matte(), edges: bevel(), middle: grooves() }), '-2.5 bright -0.702 surface 0.702 bright 2.5');
  // It goes by where the groove is built: this one had to move to the middle.
  assert.equal(strips(fit('flat', 3.5, 1.8, { surface: matte(), edges: bevel(1.1), middle: groove(1.2, 0.33) })),
    '-1.75 bright -0.65 surface -0.35 bright 0.35 surface 0.65 bright 1.75');
});

test('section 27, "All of the outside": a fine surface covers all but the beads, a pattern leaves the lines as they are', () => {
  const fine = SURFACES.filter((id) => !['hammered', 'sparkle'].includes(id));
  assert.deepEqual(fine, ['matte', 'brushed', 'ice-matte', 'sandblasted']); // section 25
  const lines = [{ edges: bevel() }, { edges: step() }, { middle: groove() }, { middle: groove(0.5, 0.33) }, { middle: grooves() }, { edges: bevel(), middle: grooves() }];
  for (const type of fine) {
    const surface = { ...standardDetail(library, 'surface', type), where: 'all' };
    for (const details of lines) assert.equal(bands({ surface, ...details }), '-2.5 surface 2.5', type);
    // "Beads are always bright."
    assert.equal(bands({ surface, edges: beads() }), '-2.5 bright -1.605 surface 1.605 bright 2.5');
    assert.equal(bands({ surface, middle: beads() }), '-2.5 surface -0.475 bright 0.475 surface 2.5');
    assert.equal(bands({ surface, edges: beads(), middle: grooves() }), '-2.5 bright -1.605 surface 1.605 bright 2.5');
  }
  for (const type of ['hammered', 'sparkle']) {
    const surface = { ...standardDetail(library, 'surface', type), where: 'all' };
    assert.equal(bands({ surface, edges: bevel() }), '-2.5 bright -1.7 surface 1.7 bright 2.5');
    assert.equal(bands({ surface, middle: grooves() }), '-2.5 surface -1.65 bright -1.15 surface 1.15 bright 1.65 surface 2.5');
    assert.equal(bands({ surface, middle: groove(0.5, 0.33) }), '-2.5 surface -1.1 bright -0.6 surface 2.5');
    assert.equal(bands({ surface, edges: step(), middle: grooves() }),
      '-2.5 bright -1.7 surface -1.202 bright -0.702 surface 0.702 bright 1.202 surface 1.7 bright 2.5');
  }
});

test('a surface stops at something where "between" and "all" give another ring: neither at beads, nor a pattern at what it leaves as it is (D156)', () => {
  const stops = (details, width = 5) => ['between', 'all'].map((where) => fit('flat', width, 1.8, { ...details, surface: { ...details.surface, where } }).stops);
  const [yes, no] = [[true, true], [false, false]];
  for (const type of SURFACES) {
    const surface = standardDetail(library, 'surface', type);
    const isFine = !['hammered', 'sparkle'].includes(type);
    // What only a fine surface covers: a bevel, a step, a groove in the middle.
    for (const details of [{ edges: bevel() }, { edges: step() }, { edges: raised() }, { middle: groove() }, { edges: bevel(), middle: beads() }]) assert.deepEqual(stops({ surface, ...details }), isFine ? yes : no, type);
    // What every surface covers: the strips outside two grooves, and the narrower one beside a groove off the middle.
    for (const details of [{ middle: grooves() }, { middle: groove(0.5, 0.33) }, { edges: beads(), middle: grooves() }]) assert.deepEqual(stops({ surface, ...details }), yes, type);
    // What none covers, and a band with nothing to stop at.
    for (const details of [{}, { edges: beads() }, { middle: beads() }, { edges: beads(), middle: beads() }]) assert.deepEqual(stops({ surface, ...details }), no, type);
    // Nor at what is left off: a bevel needs 2.5 mm, and beads 3.0.
    assert.deepEqual(stops({ surface, edges: bevel() }, 2.4), no, type);
  }
  assert.deepEqual(stops({ surface: POLISHED, edges: bevel(), middle: grooves() }), no);
});

test('a detail that is left off has no strip of its own, and without a surface everything is bright', () => {
  assert.equal(bands({ surface: matte(), edges: beads() }, 2.5), '-1.25 surface 1.25');
  assert.equal(bands({ edges: bevel(), middle: grooves() }), '-2.5 bright 2.5');
  const thin = fit('flat', 5, 1.4, { surface: hammered(), edges: bevel() });
  assert.equal(strips(thin), '-2.5 bright 2.5');
});

// ── Every choice with every other ───────────────────────────────────────────

/** Every value of one place at the ends and the start of its settings; what has a depth at the ends of that and of its width, for there it goes wrong first. */
const valuesOf = (place) => library.details[place].flatMap((choice) => {
  let values = [{ type: choice.id }];
  for (const key of settingsOf(choice)) {
    const { options, min, start, max } = choice[key];
    const settings = options ?? (choice.depth?.start && key !== 'place' ? [min, max] : [min, start, max]);
    values = values.flatMap((value) => settings.map((setting) => ({ ...value, [key]: setting })));
  }
  return values;
});

/** The lengths of section 33 that a choice takes up along the band, in millimetres: an edge from the side, a line to each side of its own middle. */
const reachOf = ({ type, size, width }) => ({ none: 0, beads: 0.17 + size / 2 + 0.95 * size, bevel: width, step: width })[type];
const halfOf = ({ type, size, width }) => ({ none: 0, beads: 0.95 * size, groove: width / 2, grooves: width / 2 })[type];

const SLACK = 1e-7;

function checkAnswer(ring, answer, name) {
  const { width, thickness, profile } = ring;
  for (const place of PLACES) {
    const [wish, built] = [ring[place], answer[place]];
    const reasons = answer.leftOff.filter((detail) => detail.place === place);
    // Built, or left off with one reason.
    assert.equal(built.type, reasons.length === 0 ? wish.type : PLAIN[place], name);
    assert.ok(reasons.length < 2 && reasons.every(({ reason }) => ['ridge', 'side', 'narrow', 'room', 'thin'].includes(reason)), name);
    for (const key of ['size', 'width']) {
      if (built[key] === undefined) continue;
      // On a step of its slider, and never larger than was asked for.
      const setting = library.details[place].find(({ id }) => id === built.type)[key];
      assert.ok(built[key] >= setting.min && built[key] <= wish[key], name);
      assert.equal(Number((Math.round(built[key] / setting.step) * setting.step).toFixed(2)), built[key], name);
    }
  }
  // 0.3 mm between all that lies on the band, the two sides included.
  const { edges, middle, strips: parts } = answer;
  const reach = reachOf(edges);
  const half = halfOf(middle);
  const zones = [[-width / 2, reach - width / 2], ...(middle.at ?? []).map((x) => [x - half, x + half]), [width / 2 - reach, width / 2]];
  for (let k = 1; k < zones.length; k += 1) assert.ok(zones[k][0] - zones[k - 1][1] >= 0.3 - SLACK, `${name}: too close`);
  // Never less than 0.25 mm of side under a bevel or a step at the standard fine-tuning, nor 0.8 mm of metal under a line.
  // Between raised edges there is 0.8 mm as well, and a line there counts from the lower outside.
  const lower = edges.level === 'raised' ? edges.depth : 0;
  if (lower) {
    assert.ok(lower >= 0.3 && lower <= ring.edges.depth && edges.under >= 0.8, name);
    // Never more than the arcs leave at the wall, less the edge, and less the pattern where a strip that carries it comes up to there.
    const isAtWall = parts.some((part) => !part.bright && (Math.abs(part.from) >= width / 2 - edges.width - SLACK || part.to >= width / 2 - edges.width - SLACK));
    const bare = fitDetails({ ...ring, surface: { type: 'polished' } }, library).edges.under;
    near(edges.under, bare - (isAtWall ? DEEPEST[answer.surface.type] ?? 0 : 0), SLACK, name);
    const [inside, wall] = [Math.min(profile.inside * thickness, width / 2), width / 2 - edges.width];
    const dome = Math.min(profile.dome * thickness, profile.type === 'knife-edge' ? Infinity : width / 2, thickness - inside - 0.25);
    if (profile.type !== 'knife-edge') assert.ok(edges.under + lower + (isAtWall ? DEEPEST[answer.surface.type] ?? 0 : 0) <= thickness - onArc(width, dome, wall) - onArc(width, inside, wall) + SLACK, name);
  }
  // On a band with 0.6 mm of side there is room for 0.35. A lowered step that goes deeper leaves 0.8 mm of the thickness (D224).
  else if (edges.type === 'bevel' || edges.type === 'step') {
    assert.ok(edges.depth >= Math.min(0.35, ring.edges.depth) - SLACK && edges.depth <= ring.edges.depth, name);
    if (edges.type === 'step') assert.ok(edges.depth <= 0.35 || thickness - edges.depth >= 0.8 - SLACK, name);
  }
  if (middle.type !== 'none') {
    assert.ok(middle.under >= 0.8, name);
    if (middle.type !== 'beads') assert.ok(middle.depth >= 0.3 && middle.depth <= Math.min(ring.middle.depth, middle.width), name);
    const far = Math.max(...middle.at.map(Math.abs)) + (middle.type === 'beads' ? 0.55 * middle.size : half);
    const inside = Math.min(profile.inside * thickness, width / 2);
    const dome = Math.min(profile.dome * thickness, width / 2, thickness - inside - 0.25);
    // No more than the arcs leave: the rounded edges only take away.
    assert.ok(middle.under + middle.depth + lower <= thickness - onArc(width, dome, far) - onArc(width, inside, far) + SLACK, name);
  }
  // The strips cover the outside, change in turn, and none that carries the surface is a sliver.
  assert.deepEqual([parts[0].from, parts.at(-1).to], [-width / 2, width / 2], name);
  for (const [k, part] of parts.entries()) {
    assert.ok(part.to > part.from && (part.bright || part.to - part.from >= 0.3 - SLACK), name);
    if (k > 0) assert.ok(part.from === parts[k - 1].to && part.bright !== parts[k - 1].bright, name);
  }
  assert.equal(parts.some(({ bright }) => !bright), answer.surface.type !== 'polished', name);
}

test('every choice with every other, on every shape: what is built keeps the rules, and what is built fits as it is', () => {
  const [edges, middles, surfaces] = PLACES.map(valuesOf);
  // 1 + 3 beads + 4 bevels + 8 steps; 1 + 12 grooves + 4 pairs of them + 3 beads.
  assert.deepEqual([edges.length, middles.length, surfaces.length], [16, 20, 21]);
  const bandsOf = [[1.5, 0.8], [2.5, 1.1], [3, 2.1], [4, 1.5], [6.5, 2.5], [10, 3]];
  let k = 0;
  for (const shape of SHAPES) {
    for (const [width, thickness] of bandsOf) {
      for (const edge of edges) {
        for (const middle of middles) {
          // The surface has no say in the edges and the middle, so every third of them is enough here.
          k += 1;
          const surface = surfaces[(k * 5) % surfaces.length];
          const ring = ringOf(shape, width, thickness, { edges: edge, middle, surface });
          const name = `${shape} ${width} × ${thickness}, ${JSON.stringify([edge, middle, surface])}`;
          const answer = fitDetails(ring, library);
          checkAnswer(ring, answer, name);
          // What is built is a wish that fits: nothing of it moves or shrinks any more.
          const wish = (place) => Object.fromEntries(Object.entries(ring[place]).map(([key]) => [key, answer[place][key]]));
          const built = Object.fromEntries(PLACES.map((place) => [place, answer[place].type === ring[place].type ? wish(place) : answer[place]]));
          assert.deepEqual(fitDetails({ ...ring, ...built }, library), { ...answer, leftOff: [] }, name);
        }
      }
    }
  }
});

test('nothing smaller or nearer than it has to be: held against every size and every place, on random bands', () => {
  const random = randomSource(28);
  const tenth = (from, to) => (from + random.below(to - from + 1)) / 10;
  let [sure, smaller, moved, off] = [0, 0, 0, 0];
  for (let round = 0; round < 4000; round += 1) {
    const shape = random.pick(SHAPES.filter((id) => id !== 'knife-edge'));
    const standard = library.profiles.find(({ id }) => id === shape);
    const tuning = Object.fromEntries(['dome', 'inside', 'edge'].map((part) => {
      const range = standard[part] ?? { min: 0, max: 0 };
      return [part, Math.round(100 * range.min + random.next() * 100 * (range.max - range.min)) / 100];
    }));
    const [width, thickness] = [tenth(25, random.chance(0.7) ? 45 : 100), tenth(8, 30)];
    const type = random.pick(['groove', 'groove', 'grooves']);
    // No depth changes any of this, so it is drawn too.
    const wish = { type, width: (6 + random.below(19)) / 20, depth: (6 + random.below(5)) / 20, ...(type === 'groove' ? { place: (25 + random.below(51)) / 100 } : {}) };
    const ring = ringOf(shape, width, thickness, { edges: random.pick([NONE, beads(), bevel(), bevel(1.1), step(0.5)]), middle: wish }, tuning);
    const answer = fitDetails(ring, library);

    // The band of section 33 in whole hundredths of a micron, but for the metal.
    const inside = Math.min(tuning.inside * thickness, width / 2);
    const dome = Math.min(tuning.dome * thickness, width / 2, thickness - inside - 0.25);
    const free = width - 2 * reachOf(answer.edges);
    const rounding = 0.02 + tuning.edge * 0.45 * (thickness - dome - inside); // no corner reaches farther in than this (section 16)
    /** Whether a groove fits there by the tables: yes, no, or null where the outline as made has the last word. */
    const fits = (wide, place) => {
      if (width < (type === 'groove' ? 2.5 : 4)) return false;
      const x = Math.abs(place - 0.5) * free;
      if (free / 2 - x - wide / 2 < 0.3 - SLACK || (type === 'grooves' && 2 * x - wide < 0.3 - SLACK)) return false;
      const far = x + wide / 2;
      const spare = thickness - onArc(width, dome, far) - onArc(width, inside, far) - 1.1;
      if (spare < -SLACK) return false;
      return far < width / 2 - rounding && (spare > 0.004 || dome + inside === 0) ? true : null;
    };
    const places = type === 'grooves' ? [0.22] : Array.from({ length: Math.round(Math.abs(wish.place - 0.5) * 100) + 1 },
      (_, k) => Math.round(100 * wish.place + k * Math.sign(0.5 - wish.place)) / 100);
    const widths = Array.from({ length: Math.round((wish.width - 0.3) * 20) + 1 }, (_, k) => Math.round(20 * wish.width - k) / 20);
    const name = `${JSON.stringify(ring)} → ${JSON.stringify(answer.middle)}`;
    const built = answer.middle.type === 'none' ? null : { wide: answer.middle.width, place: type === 'grooves' ? 0.22 : answer.middle.place };
    if (built) assert.notEqual(fits(built.wide, built.place), false, name);
    // In the order of the document: the widest first, and at each width the nearest to its place.
    let certain = built === null || fits(built.wide, built.place) === true;
    search: for (const wide of widths) {
      for (const place of places) {
        if (built && wide === built.wide && place === built.place) break search;
        const verdict = fits(wide, place);
        assert.notEqual(verdict, true, `${name}: ${wide} at ${place} fits`);
        if (verdict === null) certain = false;
      }
    }
    if (certain) sure += 1;
    if (!built) off += 1;
    else if (built.wide < wish.width) smaller += 1;
    else if (type === 'groove' && built.place !== wish.place) moved += 1;
  }
  // The draw has enough of every kind, and the tables decide nearly all of it.
  assert.ok(sure > 3500 && smaller > 200 && moved > 200 && off > 200, JSON.stringify({ sure, smaller, moved, off }));
});

// ── The numbers are the library's ───────────────────────────────────────────

test('every limit and every figure is read from the library', () => {
  const answer = (change, ...band) => {
    const tuned = copyOf(library);
    change(tuned.rules, Object.fromEntries(PLACES.map((place) => [place, Object.fromEntries(tuned.details[place].map((choice) => [choice.id, choice]))])));
    return fitDetails(ringOf(...band), tuned);
  };
  const flat = (details, width = 5) => ['flat', width, 1.8, details];
  // The limits: each raised over the band, one at a time.
  const limits = (place, id) => (key, value) => (rules) => { rules.fits[place][id][key] = value; };
  for (const edges of [beads(), bevel(), step(), raised()]) {
    assert.deepEqual(leftOff(answer(limits('edges', edges.type)('width', 5.1), ...flat({ edges }))), { edges: 'narrow' });
    assert.deepEqual(leftOff(answer(limits('edges', edges.type)('side', 1.9), ...flat({ edges }))), { edges: 'side' });
  }
  for (const middle of [groove(), grooves(), beads()]) {
    assert.deepEqual(leftOff(answer(limits('middle', middle.type)('width', 5.1), ...flat({ middle }))), { middle: 'narrow' });
    assert.deepEqual(leftOff(answer((rules) => { rules.fits.under = 1.7; }, ...flat({ middle }))), { middle: 'thin' });
    assert.deepEqual(leftOff(answer(limits('middle', middle.type)('ridge', true), 'knife-edge', 10, 3, { middle })), {});
  }
  for (const type of ['hammered', 'sparkle']) {
    const surface = standardDetail(library, 'surface', type);
    assert.deepEqual(leftOff(answer(limits('surface', type)('thickness', 1.9), ...flat({ surface }))), { surface: 'thin' });
  }
  assert.deepEqual(leftOff(answer((rules) => { rules.fits.beside = 2.5; }, ...flat({ middle: groove() }))), { middle: 'narrow' });
  assert.equal(answer((rules) => { rules.side.least = 1.3; }, ...flat({ edges: bevel() })).edges.depth, 0.5);
  assert.equal(answer((rules) => { rules.lines.clear = 1.2; }, ...flat({ edges: bevel() })).edges.depth, 0.422); // 1.8 − 0.178 of rounding − 1.2
  // Between raised edges on 1.8 mm: 1.8 − 0.35 − 0.65 leaves 0.8 exactly (D141), and a hundredth more does not.
  for (const type of ['hammered', 'sparkle']) {
    const details = { edges: raised(), surface: standardDetail(library, 'surface', type) };
    const deeper = (depth) => answer((_, { surface }) => { surface[type].depth = depth; }, ...flat(details));
    assert.deepEqual([leftOff(deeper(0.65)), deeper(0.65).edges.under, leftOff(deeper(0.66))], [{}, 0.8, { surface: 'thin' }], type);
  }
  // How deep: the least there can be is the start of the slider.
  assert.deepEqual(leftOff(answer((rules) => { rules.fits.under = 1.51; }, ...flat({ edges: raised() }))), { edges: 'thin' }); // 1.8 − 1.51 = 0.29
  assert.equal(answer((rules, { edges }) => { rules.fits.under = 1.51; edges.step.depth.min = 0.29; }, ...flat({ edges: raised() })).edges.depth, 0.29);
  assert.deepEqual(leftOff(answer((rules) => { rules.fits.under = 1.51; }, ...flat({ middle: groove() }))), { middle: 'thin' });
  assert.equal(answer((rules, { middle }) => { rules.fits.under = 1.51; middle.groove.depth.min = 0.29; }, ...flat({ middle: groove() })).middle.depth, 0.29);
  assert.equal(answer((_, { middle }) => { middle.groove.depth.min = 0.4; }, ...flat({ middle: groove(0.3) })).middle.depth, 0.4);
  // And a lowered step goes as deep as it starts on any band, and further only where 0.8 mm stays (D224): 1.8 − 1.3 = 0.5, and 1.8 − 1.5 less than it starts at.
  const lowered = (under, start) => answer((rules, { edges }) => { rules.fits.under = under; edges.step.depth.start = start; }, ...flat({ edges: step(0.8, 'lowered', 0.6) })).edges.depth;
  assert.deepEqual([lowered(0.8, 0.35), lowered(1.3, 0.35), lowered(1.5, 0.35), lowered(1.5, 0.45)], [0.6, 0.5, 0.35, 0.45]);
  assert.deepEqual(answer((_, { middle }) => { middle.grooves.places = [0.3, 0.7]; }, ...flat({ middle: grooves() })).middle.at, [-1, 1]);
  // Beads that lie 0.1 farther in, and channels that end at one bead from the middle of the row: 0.27 + 0.25 + 0.5 = 1.02.
  assert.equal(strips(answer((_, { edges }) => { edges.beads.inset = 0.27; edges.beads.channel.rim = 1; }, ...flat({ edges: beads(), surface: matte() }))),
    '-2.5 bright -1.48 surface 1.48 bright 2.5');
  assert.equal(strips(answer((_, { middle }) => { middle.beads.channel.rim = 1; }, ...flat({ middle: beads(), surface: matte() }))),
    '-2.5 surface -0.5 bright 0.5 surface 2.5');
  // A floor that runs farther out reaches lower metal on a round band.
  const under = (floor) => answer((_, { middle }) => { middle.beads.channel.floor = floor; }, 'd-shape', 4, 1.6, { middle: beads(0.6) }).middle.under;
  near(under(0.9) - under(0.55), onArc(4, 0.88, 0.33) - onArc(4, 0.88, 0.54), 0.0015, 'metal');
  // Which surface is a pattern.
  assert.equal(strips(answer((_, { surface }) => { surface.matte.shaped = true; }, ...flat({ edges: bevel(), surface: matte('all') }))), '-2.5 bright -1.7 surface 1.7 bright 2.5');
});

// ── Making room (sections 28 and 32) ────────────────────────────────────────

/** A pair of equal rings. Without a thickness it follows; with one it is set by hand. */
const pairOf = (shape, width, thickness, details = {}) => apply(firstDesign(library), ['setProfile', { profile: shape }], ['setWidth', { width }],
  ...(thickness === undefined ? [] : [['setThickness', { thickness: 3 }], ['setThickness', { thickness }]]),
  ...PLACES.filter((place) => details[place]).map((place) => [`set${place[0].toUpperCase()}${place.slice(1)}`, { [place]: details[place] }]));
const both = (design, place, value) => makeRoom(design, null, place, value, library);
const wider = (value) => ({ property: 'width', value });
const thicker = (value) => ({ property: 'thickness', value });

test('makeRoom says nothing about a choice that fits, if need be smaller', () => {
  assert.equal(both(pairOf('court', 4), 'edges', beads()), null);
  assert.equal(both(pairOf('flat', 4, undefined, { edges: beads() }), 'middle', grooves(1.2)), null);
  assert.equal(both(pairOf('flat', 2.5), 'middle', groove(1.2, 0.25)), null);
  // Nor about taking a detail off, nor about a fine surface, on the smallest band there is.
  for (const place of PLACES) assert.equal(both(pairOf('knife-edge', 1.5, 0.8), place, { type: PLAIN[place] }), null);
  assert.equal(both(pairOf('knife-edge', 1.5, 0.8), 'surface', matte()), null);
});

test('makeRoom: the sentences of section 35', () => {
  // "Beads need a band of at least 3.0 mm. Make it 3.0 mm wide"
  assert.deepEqual(both(pairOf('court', 2.5), 'edges', beads()), { reason: 'narrow', change: wider(3) });
  // "Hammered needs a band of at least 1.5 mm thick. Make it 1.5 mm thick"
  assert.deepEqual(both(pairOf('court', 4, 1.2), 'surface', hammered()), { reason: 'thin', change: thicker(1.5) });
  // "There is no room left between the edges. Make it 3.0 mm wide": bevels of 0.85 leave 0.8 of 2.5 mm, and 1.3 of 3.0.
  assert.deepEqual(both(pairOf('flat', 2.5, undefined, { edges: bevel(0.85) }), 'middle', groove()), { reason: 'room', change: wider(3) });
  // "This shape has too little straight side for beads. Choose another shape": from 3.0 mm on a High dome that follows is all dome,
  // and at 6.0 mm no thickness up to 3.0 leaves more than 0.3 of side.
  assert.deepEqual(both(pairOf('half-round', 6), 'edges', beads()), { reason: 'side', change: null });
  // "The ridge leaves no room for a line in the middle. Choose another shape"
  for (const middle of [groove(), grooves(), beads()]) assert.deepEqual(both(pairOf('knife-edge', 4), 'middle', middle), { reason: 'ridge', change: null });
});

test('makeRoom: the smallest change in the steps of the slider, 0.5 mm of width or 0.1 mm of thickness', () => {
  // From any width to a mark of the slider.
  for (const width of [1.5, 2, 2.4, 2.7, 2.9]) assert.deepEqual(both(pairOf('court', width), 'edges', beads()), { reason: 'narrow', change: wider(3) }, width);
  for (const width of [2.5, 3.1, 3.9]) assert.deepEqual(both(pairOf('flat', width), 'middle', beads()), { reason: 'narrow', change: wider(4) }, width);
  // A Ridge of 4.0 mm needs 0.6 ÷ 0.24 = 2.5 mm of thickness, or 6.5 mm of width for the same thickness: 0.5 mm is less than 2.5.
  assert.deepEqual(both(pairOf('knife-edge', 4), 'edges', beads()), { reason: 'side', change: thicker(2.5) });
  // The dome of a High dome of 3.0 mm is 1.5 high: 2.1 leaves 0.6. One of 4.0 mm is 2.0 high: 2.6.
  assert.deepEqual(both(pairOf('half-round', 3), 'edges', bevel()), { reason: 'side', change: thicker(2.1) });
  assert.deepEqual(both(pairOf('half-round', 4), 'edges', bevel()), { reason: 'side', change: thicker(2.6) });
  // Counted in millimetres, not in steps. 4.0 × 2.3 by hand has 0.3 of side: 2.6 mm thick is 0.3 more, 3.0 mm wide 1.0 less.
  assert.deepEqual(both(pairOf('half-round', 4, 2.3), 'edges', beads()), { reason: 'side', change: thicker(2.6) });
  // 3.1 × 2.1 has 0.55. Either 2.2 mm thick, which leaves 0.65, or 3.0 mm wide, which leaves 0.6: between equals the thickness.
  assert.deepEqual(both(pairOf('half-round', 3.1, 2.1), 'edges', beads()), { reason: 'side', change: thicker(2.2) });
  // 0.8 mm under the smallest groove takes 1.1 mm, under the smallest beads 1.0.
  assert.deepEqual(both(pairOf('flat', 5, 0.8), 'middle', groove()), { reason: 'thin', change: thicker(1.1) });
  assert.deepEqual(both(pairOf('flat', 5, 0.8), 'middle', beads()), { reason: 'thin', change: thicker(1) });
  // Bevels of 1.1 leave 0.8 of 3.0 mm and 1.3 of 3.5: the first with room for a groove.
  assert.deepEqual(both(pairOf('flat', 2.5, undefined, { edges: bevel(1.1) }), 'middle', groove()), { reason: 'room', change: wider(3.5) });
});

test('makeRoom: a new width takes the thickness along where that follows, and only there', () => {
  // Ring A of 6.0 × 2.4 mm. With 2.4 set by hand a dome of 3.5 mm is 1.75 high and leaves 0.65; one of 4.0 leaves 0.4.
  assert.deepEqual(both(pairOf('half-round', 6, 2.4), 'edges', beads()), { reason: 'side', change: wider(3.5) });
  // Following, 3.5 mm goes with 1.8, which leaves 0.25.
  assert.equal(pairOf('half-round', 6).base.thickness, 2.4);
  assert.deepEqual(both(pairOf('half-round', 6), 'edges', beads()), { reason: 'side', change: null });
  // One change, not two: 2.0 × 1.0 mm by hand is too narrow and too thin for a groove. Following, the width mends both.
  assert.deepEqual(both(pairOf('flat', 2, 1), 'middle', groove()), { reason: 'narrow', change: null });
  assert.deepEqual(both(pairOf('flat', 2), 'middle', groove()), { reason: 'narrow', change: wider(2.5) });
});

test('makeRoom: too thin for a raised step leads to a button with a thickness', () => {
  // "A raised edge needs a band of at least 1.1 mm thick. Make it 1.1 mm thick"
  for (const thickness of [0.8, 0.9, 1]) assert.deepEqual(both(pairOf('flat', 4, thickness), 'edges', raised()), { reason: 'thin', change: thicker(1.1) }, thickness);
  assert.equal(both(pairOf('flat', 4, 1.1), 'edges', raised()), null);
  // Rounded all round, 4.0 mm wide, takes 1.7: see the limits of section 28 above. For one ring alone too.
  assert.deepEqual(both(pairOf('court', 4, 1.5), 'edges', raised()), { reason: 'thin', change: thicker(1.7) });
  assert.deepEqual(makeRoom(pairOf('court', 4, 1.5), 1, 'edges', raised(), library), { reason: 'thin', change: thicker(1.7) });
  // Too narrow, or too little side, is what it is for a lowered one.
  assert.deepEqual(both(pairOf('flat', 2), 'edges', raised()), { reason: 'narrow', change: wider(2.5) });
  assert.deepEqual(both(pairOf('half-round', 3), 'edges', raised()), { reason: 'side', change: thicker(2.1) });
  assert.deepEqual(both(pairOf('knife-edge', 4), 'edges', raised()), { reason: 'side', change: thicker(2.5) });
  // Together with a groove that is there: Flat with a soft inside, 4.0 × 1.2 mm. The edge itself fits from 1.3 mm. Cut 0.35 lower, the groove
  // asks for 0.35 + 0.3 + 0.8 mm = 1.45 in the middle: 1.5.
  assert.equal(fit('flat-court', 4, 1.3, { edges: raised() }).edges.type, 'step');
  assert.deepEqual(both(pairOf('flat-court', 4, 1.2, { middle: groove() }), 'edges', raised()), { reason: 'thin', change: thicker(1.5) });
  // And the other way round: a groove that comes to a raised edge that is there.
  assert.deepEqual(both(pairOf('flat', 4, 1.3, { edges: raised() }), 'middle', groove()), { reason: 'thin', change: thicker(1.5) });
});

test('makeRoom: how deep a raised step was asked for changes nothing for itself, and what it leaves for the rest', () => {
  for (const depth of [0.3, 0.35, 0.6]) assert.deepEqual(both(pairOf('flat', 4, 1), 'edges', raised(0.8, depth)), { reason: 'thin', change: thicker(1.1) }, String(depth));
  // Rounded all round, 4.0 × 1.5 mm, with a groove of 0.3 that is there. The edge itself fits from 1.7 mm. In the middle, 0.15 from the centre, the two curves
  // take next to nothing: 0.6 lower the groove asks for 0.6 + 0.3 + 0.8 = 1.7 and a hair, so for 1.8; and there the edge has room for 0.43 only.
  const line = { middle: groove(0.3) };
  assert.deepEqual([0.3, 0.35, 0.6].map((depth) => both(pairOf('court', 4, 1.5, line), 'edges', raised(0.8, depth)).change), [thicker(1.7), thicker(1.7), thicker(1.7)]);
  // Flat with a soft inside has the metal for a deep edge at once: 4.0 × 1.2 mm is too thin for any. With 0.35 the groove needs 1.5 (above), with 0.6 it is 1.8.
  assert.deepEqual([0.35, 0.6].map((depth) => both(pairOf('flat-court', 4, 1.2, { middle: groove() }), 'edges', raised(0.8, depth)).change), [thicker(1.5), thicker(1.8)]);
  // A groove that has to come back from under a deep edge: 0.6 + 0.3 + 0.8 = 1.7 on a flat band.
  assert.deepEqual(both(pairOf('flat', 4, 1.6, { edges: raised(0.8, 0.6) }), 'middle', groove()), { reason: 'thin', change: thicker(1.7) });
});

test('makeRoom: hammered and sparkle between raised edges lead to a button with a thickness, from either side', () => {
  // Rounded all round, 4.0 mm wide: a raised step from 1.7 mm, hammered between the edges from 1.9 and sparkle from 2.2 (section 28).
  const [plain, h, s] = [{}, { surface: hammered() }, { surface: sparkle() }];
  const band = (thickness, details) => pairOf('court', 4, thickness, details);
  // The surface comes to raised edges that are there.
  assert.deepEqual(both(band(1.7, { edges: raised() }), 'surface', hammered()), { reason: 'thin', change: thicker(1.9) });
  assert.deepEqual(both(band(1.7, { edges: raised() }), 'surface', sparkle()), { reason: 'thin', change: thicker(2.2) });
  assert.deepEqual(makeRoom(band(1.7, { edges: raised() }), 1, 'surface', sparkle(), library), { reason: 'thin', change: thicker(2.2) });
  assert.equal(both(band(1.9, { edges: raised() }), 'surface', hammered()), null);
  // Raised edges come to a surface that is there, on a band that is too thin for the edges themselves: the button keeps the surface.
  assert.deepEqual([plain, h, s].map((details) => both(band(1.5, details), 'edges', raised()).change), [thicker(1.7), thicker(1.9), thicker(2.2)]);
  // Where the edges fit themselves they are chosen: they come first. The surface is left off then, and the button of its note has the thickness.
  for (const [details, surface, thickness] of [[h, hammered(), 1.9], [s, sparkle(), 2.2]]) {
    assert.equal(both(band(1.8, details), 'edges', raised()), null);
    const chosen = apply(band(1.8, details), ['setEdges', { edges: raised() }]);
    assert.deepEqual(both(chosen, 'surface', surface), { reason: 'thin', change: thicker(thickness) });
  }
  // Two grooves keep it away from the edges, so it fits; on "All of the outside" it needs as much as without them.
  assert.equal(both(band(1.7, { edges: raised(0.5), middle: grooves(0.3) }), 'surface', sparkle()), null);
  assert.deepEqual(both(band(1.7, { edges: raised(0.5), middle: grooves(0.3) }), 'surface', sparkle('all')), { reason: 'thin', change: thicker(2.2) });
  // A lowered step costs a surface nothing.
  assert.equal(both(band(1.5, { edges: step() }), 'surface', sparkle()), null);
});

test('makeRoom: a wider band takes the thickness along to the suggestion for a raised step', () => {
  // Flat, 2.0 mm wide and following, is 1.5 mm thick. At 2.5 mm the suggestion with a raised step is 1.8, and a groove finds its metal there.
  const design = apply(pairOf('flat', 2, undefined, { middle: groove(0.3) }));
  const { change } = both(design, 'edges', raised(0.5));
  assert.deepEqual(change, wider(2.5));
  assert.equal(apply(design, ['setEdges', { edges: raised(0.5) }], ['setWidth', { width: 2.5 }]).base.thickness, 1.8);
});

test('makeRoom: together with everything else that is built', () => {
  // A High dome of 3.0 × 2.1 mm has 0.6 of side. At 4.0, which a bead line needs, it has 0.25 left: the beads on the edges would go.
  assert.deepEqual(both(pairOf('half-round', 3, 2.1), 'middle', beads()), { reason: 'narrow', change: wider(4) });
  assert.deepEqual(both(pairOf('half-round', 3, 2.1, { edges: beads() }), 'middle', beads()), { reason: 'narrow', change: null });
  // What is left off already does not stand in the way: two grooves need 4.0 mm, a bevel 2.5.
  assert.deepEqual(both(pairOf('flat', 2, undefined, { middle: grooves() }), 'edges', bevel()), { reason: 'narrow', change: wider(2.5) });
  // It is counted where it comes back. At 2.5 mm the bevel of 1.1 takes its place first, so a groove needs 3.5.
  assert.deepEqual(both(pairOf('flat', 2, undefined, { edges: bevel(1.1) }), 'middle', groove()), { reason: 'narrow', change: wider(3.5) });
  // What counts is what the band shows now. Beads that lie 0.5 in from the side reach 1.225, so 3.0 mm leaves 0.55 between them and
  // 3.5 mm 1.05. A groove that a wide bevel keeps off now does not ask for the 3.5; one that is there does.
  const deep = copyOf(library);
  deep.details.edges[1].inset = 0.5;
  const change = (width) => makeRoom(pairOf('flat', 2.5, undefined, { edges: bevel(width), middle: groove() }), null, 'edges', beads(), deep).change;
  assert.deepEqual([change(1.1), change(0.8)], [wider(3), wider(3.5)]);
  // Where the edges fit themselves they are chosen, also when they push out the middle: they come first.
  assert.equal(both(pairOf('flat', 2.5, undefined, { middle: groove() }), 'edges', bevel(1.1)), null);
});

test('makeRoom: for both rings by ring A, or for one ring alone', () => {
  // Ring B is 2.5 mm wide, ring A 4.0. "Only ring B has no room: … The button then changes ring B only."
  const design = apply(pairOf('court', 4), ['overrideRing', { ring: 1, property: 'width', value: 2.5 }]);
  assert.equal(both(design, 'edges', beads()), null);
  assert.equal(makeRoom(design, 0, 'edges', beads(), library), null);
  assert.deepEqual(makeRoom(design, 1, 'edges', beads(), library), { reason: 'narrow', change: wider(3) });
  // The base of 2.5, ring B its own 4.0.
  const other = apply(design, ['overrideRing', { ring: 0, property: 'width', value: 2.5 }], ['overrideRing', { ring: 1, property: 'width', value: 4 }]);
  assert.deepEqual(both(other, 'edges', beads()), { reason: 'narrow', change: wider(3) });
  assert.equal(makeRoom(other, 1, 'edges', beads(), library), null);
  // One ring of a pair that gets a width of its own no longer follows: 2.4 stays, where both rings together would take 1.8.
  const dome = pairOf('half-round', 6);
  assert.deepEqual([makeRoom(dome, 1, 'edges', beads(), library).change, both(dome, 'edges', beads()).change], [wider(3.5), null]);
  // A single ring is the whole design.
  const single = apply(dome, ['setRingCount', { count: 1 }]);
  assert.deepEqual([makeRoom(single, 0, 'edges', beads(), library).change, both(single, 'edges', beads()).change], [null, null]);
});

test('makeRoom for both rings costs ring B nothing', () => {
  // Ring A is a High dome of 5.0 × 2.1 mm. At 3.0 mm its dome is 1.5 high and leaves 0.6 of side for beads; at 5.0 mm it is 0.9 × 2.1
  // high, and no thickness up to 3.0 mm leaves more than 0.5 (section 33: 3.0 − 2.5). Ring B is flat, with a middle of its own.
  const dome = apply(pairOf('half-round', 5, 2.1), ['overrideRing', { ring: 1, property: 'profile', value: standardProfile(library, 'flat') }]);
  const with_ = (middle) => apply(dome, ['overrideRing', { ring: 1, property: 'middle', value: middle }]);
  assert.deepEqual(both(dome, 'edges', beads()), { reason: 'side', change: wider(3) });
  // Two grooves need 4.0 mm, and at 3.0 mm the beads leave a groove 0.3 mm: 3.0 − 2 × 0.895 = 1.21.
  assert.deepEqual(both(with_(grooves()), 'edges', beads()), { reason: 'side', change: null });
  assert.deepEqual(both(with_(groove()), 'edges', beads()), { reason: 'side', change: wider(3) });
  // Nothing is lost where ring B has a width of its own, or where the change is ring A's alone.
  assert.deepEqual(both(apply(with_(grooves()), ['overrideRing', { ring: 1, property: 'width', value: 6 }]), 'edges', beads()), { reason: 'side', change: wider(3) });
  assert.deepEqual(makeRoom(with_(grooves()), 0, 'edges', beads(), library), { reason: 'side', change: wider(3) });
});

test('makeRoom changes nothing, and what it says works as two operations in one step', () => {
  const design = pairOf('court', 2.5, undefined, { surface: matte() });
  const text = writeDesign(design);
  const { change } = both(design, 'edges', beads());
  assert.equal(writeDesign(design), text);
  const made = apply(design, ['setWidth', { width: change.value }], ['setEdges', { edges: beads() }]);
  assert.deepEqual([made.base.width, made.base.thickness, fitDetails(ringDesign(made, 0), library).leftOff], [3, 1.6, []]);
  // The same for a detail that the band had and lost: "They come back from 3.0 mm."
  const lost = apply(made, ['setWidth', { width: 2 }]);
  assert.deepEqual(both(lost, 'edges', lost.base.edges), { reason: 'narrow', change: wider(3) });
});

test('makeRoom against every width and every thickness', () => {
  const random = randomSource(32);
  const values = Object.fromEntries(PLACES.map((place) => [place, valuesOf(place)]));
  const widths = Array.from({ length: 18 }, (_, k) => (15 + 5 * k) / 10);
  const thicknesses = Array.from({ length: 23 }, (_, k) => (8 + k) / 10);
  const isBuilt = (design, index, place) => fitDetails(ringDesign(design, index), library)[place].type !== PLAIN[place];
  const seen = { null: 0, width: 0, thickness: 0, narrower: 0, none: 0 };
  for (let round = 0; round < 1200; round += 1) {
    let design = pairOf(random.pick(SHAPES), (15 + random.below(random.chance(0.6) ? 31 : 86)) / 10, random.chance(0.5) ? (8 + random.below(23)) / 10 : undefined,
      Object.fromEntries(PLACES.map((place) => [place, random.pick(values[place])])));
    if (random.chance(0.3)) design = apply(design, ['overrideRing', { ring: 1, property: 'width', value: (15 + random.below(86)) / 10 }]);
    if (random.chance(0.3)) design = apply(design, ['overrideRing', { ring: 1, property: 'profile', value: standardProfile(library, random.pick(SHAPES)) }]);
    if (random.chance(0.3)) design = apply(design, ['overrideRing', { ring: 1, property: 'middle', value: random.pick(values.middle) }]);
    const ring = random.pick([null, 0, 1]);
    const index = ring ?? 0;
    const place = random.pick(PLACES);
    const value = random.pick(values[place]);
    const set = (from, property, to) => (ring === null
      ? apply(from, [`set${property[0].toUpperCase()}${property.slice(1)}`, { [property]: to }])
      : apply(from, ['overrideRing', { ring, property, value: to }]));
    const chosen = set(design, place, value);
    const answer = makeRoom(design, ring, place, value, library);
    const name = `${writeDesign(design)} ring ${ring}, ${JSON.stringify(value)}: ${JSON.stringify(answer)}`;
    const [missing] = fitDetails(ringDesign(chosen, index), library).leftOff.filter((detail) => detail.place === place);
    if (!missing) {
      assert.equal(answer, null, name);
      seen.null += 1;
      continue;
    }
    assert.equal(answer.reason, missing.reason, name);
    // The choice and all that is built now; on the other ring what it has now, as far as the choice leaves it that.
    const keep = [0, 1].map((at) => PLACES.filter((one) => (at === index
      ? one === place || isBuilt(design, at, one)
      : isBuilt(chosen, at, one) && (one === place || isBuilt(design, at, one)))));
    const works = (property, to) => {
      const next = set(chosen, property, to);
      return keep.every((list, at) => list.every((one) => isBuilt(next, at, one)));
    };
    const present = ringDesign(design, index);
    // Every change that works, and the smallest of them in millimetres.
    const all = [
      ...thicknesses.filter((to) => works('thickness', to)).map((to) => ({ property: 'thickness', value: to })),
      ...widths.filter((to) => works('width', to)).map((to) => ({ property: 'width', value: to })),
    ].map((change) => ({ change, by: Math.round(10 * Math.abs(change.value - present[change.property])) }));
    const least = Math.min(...all.map(({ by }) => by));
    const best = all.filter(({ by }) => by === least).map(({ change }) => JSON.stringify(change));
    if (best.length === 0) assert.equal(answer.change, null, name);
    else assert.ok(best.includes(JSON.stringify(answer.change)), `${name}, not ${best}`);
    seen[answer.change?.property ?? 'none'] += 1;
    if (answer.change?.property === 'width' && answer.change.value < present.width) seen.narrower += 1;
  }
  assert.ok(Object.values(seen).every((count) => count > 0), JSON.stringify(seen));
});
