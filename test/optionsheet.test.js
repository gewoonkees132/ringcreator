// The cross-section on page 2 of the sheet (design document, sections 30 and 35): the sizes on it, the
// outline it is drawn with, and the thick line for the surface. The expected millimetres are worked out
// here from sections 27 and 33. The page itself is judged by eye and printed to PDF.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { NONE, beads, bevel, groove, grooves, raised, step } from './helpers/lines.js';
import { firstDesign } from '../core/design.js';
import { builtOf, builtRing, pictureRing, spanAt } from '../core/details.js';
import { standardProfile } from '../core/library.js';
import { applyOperation } from '../core/ops.js';
import { optionRows, optionSections } from '../core/options.js';
import { formatParts } from '../core/describe.js';
import { buildOutline, ringOf } from '../core/profile.js';
import { sizesOnCut } from '../ui/draw.js';
import { levelNames, sectionHeads, sectionOutline, sectionSizes, surfaceStretches } from '../ui/optionsheet.js';

const library = loadLibrary();
const [en, nl] = ['en', 'nl'].map((language) => JSON.parse(readFileSync(new URL(`../i18n/${language}.json`, import.meta.url), 'utf8')));
const near = (actual, expected, tolerance, what) => assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual}, not ${expected}`);

/** A ring as it is asked for; Flat of 4.0 × 1.7 mm unless said otherwise: its side is all of its thickness. */
const wish = ({ shape = 'flat', width = 4, thickness = 1.7, edges = NONE, middle = NONE, surface = { type: 'polished', where: 'between' } }) => (
  { profile: standardProfile(library, shape), width, thickness, metal: 'gold-yellow-14k', edges, middle, surface });
const builtWith = (values) => builtOf(wish(values), library);
const outlineOf = (values) => sectionOutline(pictureRing({ ...wish(values), surface: { type: 'polished' } }, 17.5, library), library);

// ── The sizes ───────────────────────────────────────────────────────────────

test('the sizes on the cross-section: which there are, where they stand and what they measure, in both languages', () => {
  // [the side of the drawing, the words, from x, to x, from y, to y]; the height along the finger is not told.
  const check = (values, english, dutch) => {
    const ring = builtWith(values);
    const sizes = sectionSizes(ring, library, en);
    assert.deepEqual(sizes.map(({ at, words }) => [at, words.join(' ')]), english.map(([at, words]) => [at, words]));
    assert.deepEqual(sectionSizes(ring, library, nl).map(({ words }) => words.join(' ')), dutch);
    english.forEach(([, words, ...places], index) => {
      const { from, to } = sizes[index];
      places.forEach((place, k) => { if (place !== null) near([from.x, to.x, from.y, to.y][k], place, 1e-9, words); });
    });
  };
  // A bevel from the side at −2 to −1.2, 0.6 deep: of the 1.7 of side 1.1 is left.
  check({ edges: bevel(0.8) }, [['above', 'bevel 0.8', -2, -1.2], ['left', 'side 1.1', -2, -2, 1.1, 0]], ['schuine rand 0,8', 'zijkant 1,1']);
  check({ edges: step(1.1) }, [['above', 'lowered edge 1.1', -2, -0.9], ['left', 'side 1.35', -2, -2, 1.35, 0]], ['verlaagde rand 1,1', 'zijkant 1,35']);
  // Between raised edges the outside lies 0.35 lower: 1.35 is left there, measured at the wall.
  check({ edges: raised(0.8) }, [['above', 'raised edge 0.8', -2, -1.2], ['left', '1.35 left underneath', -1.2, -1.2, 1.35, 0]], ['verhoogde rand 0,8', '1,35 blijft eronder']);
  // Beads begin 0.17 mm from the side, and leave the side as it is.
  check({ edges: beads(0.6) }, [['above', 'beads 0.6', -1.83, -1.23], ['left', 'side 1.7', -2, -2, 1.7, 0]], ['bolletjes 0,6', 'zijkant 1,7']);
  // The middle of the groove at 0.33 × 4 = 1.32 from the left: from −1.08 to −0.28. Under its 0.5 mm of depth 1.2 is left.
  check({ middle: groove(0.8, 0.33) },
    [['above', 'groove 0.8 × 0.5', -1.08, -0.28], ['right', '1.2 left underneath', null, null, 1.2, 0], ['below', '1.32 from the left', -2, -0.68]],
    ['groef 0,8 × 0,5', '1,2 blijft eronder', '1,32 van links']);
  // In the middle no place is told: page 2 says "in the middle".
  check({ middle: groove(0.35) }, [['above', 'groove 0.35 × 0.35', -0.175, 0.175], ['right', '1.35 left underneath', null, null, 1.35, 0]], ['groef 0,35 × 0,35', '1,35 blijft eronder']);
  // Two grooves at 0.22 × 4 = 0.88 from either side: the left one from −1.37 to −0.87.
  check({ middle: grooves(0.5) },
    [['above', 'two grooves 0.5 × 0.5', -1.37, -0.87], ['right', '1.2 left underneath', null, null, 1.2, 0], ['below', '0.88 from the left', -2, -1.12]],
    ['twee groeven 0,5 × 0,5', '1,2 blijft eronder', '0,88 van links']);
  // The channel of a bead line is half a bead deep.
  check({ middle: beads(0.5) }, [['above', 'bead line 0.5', -0.25, 0.25], ['right', '1.45 left underneath', null, null, 1.45, 0]], ['rij bolletjes 0,5', '1,45 blijft eronder']);
  // All of them, from the edges to the middle.
  assert.deepEqual(sectionSizes(builtWith({ width: 6, edges: bevel(), middle: groove(0.5, 0.67) }), library, en).map(({ at }) => at), ['above', 'left', 'above', 'right', 'below']);
  assert.deepEqual(sectionSizes(builtWith({}), library, en), []);
});

const EDGES = [NONE, bevel(0.75), step(0.55), raised(0.7), beads(0.45)];
const MIDDLES = [NONE, groove(0.4), groove(0.65, 0.3), groove(0.3, 0.72), grooves(0.35), beads(0.55)];
/** Every edge with every middle, on two bands of each shape. */
function* everyRing() {
  for (const { id: shape } of library.profiles) for (const [width, thickness] of [[7.3, 2.6], [3.4, 1.3]]) for (const edges of EDGES) for (const middle of MIDDLES) yield { shape, width, thickness, edges, middle };
}

test('over every combination the drawing says what the table says, and every line on it is as long as it says', () => {
  const figures = (text) => [...text.matchAll(/\d+\.\d+/g)].map(([figure]) => Number(figure));
  let count = 0;
  for (const { shape, ...values } of everyRing()) {
    const steps = [['setProfile', { profile: shape }], ...['Width', 'Thickness', 'Edges', 'Middle'].map((name) => [`set${name}`, { [name.toLowerCase()]: values[name.toLowerCase()] }])];
    const design = steps.reduce((now, [name, args]) => applyOperation(now, name, args, library).design, firstDesign(library, 1));
    const ring = builtRing(design, 0, library);
    const row = Object.fromEntries(optionRows(design, library, en).map((one) => [one.place, one]));
    const said = `${shape} ${JSON.stringify(values)}`;
    const drawn = sectionSizes(ring, library, en).map((size) => ({ ...size, told: size.words.join(' '), sizes: figures(size.words.join(' ')) }));
    const at = (side) => drawn.filter((size) => size.at === side);

    const [edge, line] = [row.edges && at('above').shift(), row.middle && at('above').pop()];
    assert.equal(at('above').length, [edge, line].filter(Boolean).length, said);
    if (edge) {
      assert.equal(edge.sizes[0], figures(row.edges.lines[0])[0], `${said}: the edge`);
      // The side is what page 1 says, less what the table says that a bevel or a step takes of it: a goldsmith can do the sum.
      const before = Number(formatParts(sizesOnCut(ringOf(design, 0), library), en).side);
      const depth = ring.edges.type === 'beads' ? 0 : figures(row.edges.lines[0])[1];
      if (ring.edges.level === 'raised') near(at('left')[0].sizes[0], ring.edges.under, 0.0051, `${said}: left between the edges`);
      else near(at('left')[0].sizes[0], before - depth, 1e-9, `${said}: the side`);
    }
    if (line) {
      assert.deepEqual(line.sizes, figures(row.middle.lines[0]).slice(0, line.sizes.length), `${said}: the line`);
      assert.equal(line.sizes.length, ring.middle.type === 'beads' ? 1 : 2, said);
      near(at('right')[0].sizes[0], ring.middle.under, 0.0051, `${said}: left underneath`);
      const place = figures(row.middle.about);
      assert.deepEqual(at('below').flatMap(({ sizes }) => sizes), place, `${said}: its place`);
    }
    for (const { at: side, sizes, from, to, told } of drawn) {
      // Of the side four figures are rounded, and of the others one or two.
      near(['left', 'right'].includes(side) ? from.y - to.y : to.x - from.x, sizes[0], side === 'left' ? 0.0151 : 0.0101, `${said}: the line at "${told}"`);
    }
    count += 1;
  }
  assert.equal(count, 6 * 2 * 5 * 6);
});

// ── The outline ─────────────────────────────────────────────────────────────

const pointsOf = ({ count, points }) => Array.from({ length: count }, (_, k) => [points[2 * k], points[2 * k + 1]]);
/** How far a point lies from a closed line. */
const distance = ([x, y], line) => Math.min(...line.map(([ax, ay], k) => {
  const [bx, by] = line[(k + 1) % line.length];
  const [dx, dy] = [bx - ax, by - ay];
  const along = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - along * dx, y - ay - along * dy);
}));

test('over every combination the outline has the edges and the line as deep and as wide as the table says', () => {
  for (const values of everyRing()) {
    const said = JSON.stringify(values);
    const { edges, middle, width } = builtWith(values);
    const [outline, plain] = [outlineOf(values), buildOutline(wish(values), 'rest', library)];
    /** How far the outside lies under the plain band at x. */
    const cut = (x) => spanAt(plain, x)[1] - spanAt(outline, x)[1];
    const half = width / 2;
    const lower = edges.level === 'raised' ? edges.depth : 0; // how much lower everything between raised edges lies
    /** The deepest point between two places, square to the plain band: on a dome that is not straight down. */
    const deepest = (from, to) => Math.max(...pointsOf(outline).filter(([x, y]) => x > from && x < to && y > (spanAt(plain, x)[0] + spanAt(plain, x)[1]) / 2).map((point) => distance(point, pointsOf(plain))));
    /** A row of beads, as section 33 has it. */
    const row = ({ size, depth }, x) => {
      near(cut(x), lower, 0.012, `${said}: the top of a half ball is level with the band`);
      near(deepest(x - 0.95 * size, x + 0.95 * size), lower + depth, 0.012 + lower / 20, `${said}: the channel beside it, half a bead deep`);
    };
    for (const side of [-1, 1]) {
      if (edges.type === 'bevel') {
        near(cut(side * (half - edges.width / 2)), edges.depth / 2, 0.05, `${said}: halfway the bevel`);
        near(cut(side * (half - edges.width - 0.1)), 0, 0.01, `${said}: beside the bevel`);
      } else if (edges.type === 'step') {
        near(cut(side * (half - edges.width / 2)), edges.depth - lower, 0.01, `${said}: the step`);
        near(cut(side * (half - edges.width - 0.1)), lower, 0.01, `${said}: beside the step`);
      } else if (edges.type === 'beads') row(edges, side * (half - 0.17 - edges.size / 2));
    }
    for (const x of middle.at ?? []) {
      if (middle.type === 'beads') row(middle, x);
      else {
        near(cut(x), lower + middle.depth, 0.01, `${said}: the floor of a groove`);
        for (const side of [-1, 1]) near(cut(x + side * (middle.width / 2 + 0.05)), lower, 0.02, `${said}: beside a groove`);
      }
    }
    // Everything else is the plain band: the inside, and the width.
    for (const x of [-0.8, -0.3, 0, 0.3, 0.8]) near(spanAt(outline, x * half)[0], spanAt(plain, x * half)[0], 1e-3, `${said}: the inside`);
  }
});

// ── The surface ─────────────────────────────────────────────────────────────

test('the thick line lies on the outline, over every strip that has the surface and over nothing else', () => {
  let count = 0;
  for (const values of everyRing()) {
    for (const surface of ['matte', 'sparkle'].flatMap((type) => ['between', 'all'].map((where) => ({ type, where })))) {
      const { strips } = builtWith({ ...values, surface });
      const said = JSON.stringify([values, surface]);
      const outline = outlineOf(values);
      const covered = strips.filter(({ bright }) => !bright);
      const lines = surfaceStretches(outline, strips, library);
      assert.equal(lines.length, covered.length, said);
      lines.forEach((points, index) => {
        const { from, to } = covered[index];
        const across = points.map(([x]) => x);
        const [left, right] = [Math.min(...across), Math.max(...across)];
        // It ends where the light of the surface ends in the picture: on the rounding, at most a corner's length from the strip's end.
        assert.ok(left > from - 0.01 && right < to + 0.01, `${said}: ${left} to ${right} within ${from} to ${to}`);
        assert.ok(left < from + 0.25 && right > to - 0.25, `${said}: ${left} to ${right} covers ${from} to ${to}`);
        for (let k = 1; k < across.length; k += 1) assert.ok(across[k] <= across[k - 1] + 1e-9, `${said}: one way along the outside`);
      });
      count += covered.length;
    }
  }
  assert.ok(count > 1000, `${count} strips`);
  assert.deepEqual(surfaceStretches(outlineOf({}), builtWith({}).strips, library), [], 'polished has none');
});

// ── What stands over it ─────────────────────────────────────────────────────

test('over two cross-sections stand two heads of one height, so that the drawings are level: a ring without a name keeps the line of the other one\'s', () => {
  const change = (design, name, args) => applyOperation(design, name, args, library).design;
  // A groove on both rings, and ring B wider: a drawing of each.
  const grooved = change(firstDesign(library), 'setMiddle', { middle: groove() });
  const two = change(grooved, 'overrideRing', { ring: 1, property: 'width', value: 5 });
  const named = (design, ...names) => names.reduce((now, name, ring) => change(now, 'setName', { ring, name }), design);
  const heads = (design, words = en) => sectionHeads(design, optionSections(design, library), words).map(({ letter, name }) => [letter, name]);
  const line = '\u00a0'; // it is as high as a name, and shows nothing
  assert.deepEqual(heads(named(two, 'Sam', 'Robin')), [['Ring A', 'Sam'], ['Ring B', 'Robin']]);
  assert.deepEqual(heads(named(two, '', 'Bo')), [['Ring A', line], ['Ring B', 'Bo']]);
  assert.deepEqual(heads(named(two, 'Bo', '')), [['Ring A', 'Bo'], ['Ring B', line]]);
  assert.deepEqual(heads(two), [['Ring A', ''], ['Ring B', '']]);
  // One drawing has none beside it: that of the two rings (the style sheet writes its head in capitals), of the only one with a detail, and of a single ring.
  assert.deepEqual([en, nl].map((words) => heads(named(grooved, 'Sam', ''), words)), [[['both rings', '']], [['beide ringen', '']]]);
  const onlyB = named(change(firstDesign(library), 'overrideRing', { ring: 1, property: 'middle', value: groove() }), 'Sam', '');
  assert.deepEqual(heads(onlyB), [['Ring B', '']]);
  const single = change(firstDesign(library, 1), 'setMiddle', { middle: groove() });
  assert.deepEqual([heads(single), heads(named(single, 'Sam'))], [[['Ring A', '']], [['Ring A', 'Sam']]]);
});

test('beside a ring with a name, one without keeps the line of it, on both pages', () => {
  const line = '\u00a0';
  assert.deepEqual(levelNames(['Sam', 'Robin']), ['Sam', 'Robin']);
  assert.deepEqual(levelNames(['Sam', '']), ['Sam', line]);
  assert.deepEqual(levelNames(['', 'Bo']), [line, 'Bo']);
  // Without a name on the page there is no line to keep.
  assert.deepEqual([levelNames(['', '']), levelNames([''])], [['', ''], ['']]);
});
