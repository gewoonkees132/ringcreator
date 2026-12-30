// What can be set on a choice, as its slider shows it (design document, sections 27, 28 and 35):
// where the thumb stands, which part is grey, what the line under it says, and what a screen
// reader hears. The bands are those of section 28, worked out beside each test.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLibrary } from './helpers/library.js';
import { say } from '../core/describe.js';
import { firstDesign, ringDesign } from '../core/design.js';
import { builtOf, fitDetails, innerPart } from '../core/details.js';
import { PLACES, settingsOf, standardDetail } from '../core/library.js';
import { applyOperation } from '../core/ops.js';
import { thinRemark } from '../ui/values/measure.js';
import { askedAt, settingScale, settingsShown } from '../ui/values/setting.js';
import { nextMark, snap } from '../ui/controls/marks.js';

const library = loadLibrary();
const [en, nl] = ['en', 'nl'].map((language) => JSON.parse(readFileSync(new URL(`../i18n/${language}.json`, import.meta.url), 'utf8')));
const apply = (design, ...steps) => steps.reduce((now, [name, args]) => applyOperation(now, name, args, library).design, design);

const beads = (size = 0.5) => ({ type: 'beads', size });
const bevel = (width = 0.8, depth = 0.6) => ({ type: 'bevel', width, depth });
const step = (width = 0.8, depth = 0.35, level = 'lowered') => ({ type: 'step', level, width, depth });
const raised = (width, depth) => step(width, depth, 'raised');
const groove = (width = 0.5, place = 0.5, depth = 0.5) => ({ type: 'groove', width, depth, place });
const grooves = (width = 0.5, depth = 0.5) => ({ type: 'grooves', width, depth });

/** A Flat ring of a width, 1.8 mm thick, or a ring of another shape. */
const ringOf = (width, details = {}, shape = 'flat', thickness = 1.8) => ({
  ...ringDesign(apply(firstDesign(library, 1), ['setProfile', { profile: shape }], ['setWidth', { width }], ['setThickness', { thickness }]), 0), ...details,
});
const scale = (ring, place, key, words = en) => settingScale(ring, place, key, library, words);
const pick = (state, ...keys) => Object.fromEntries(keys.map((key) => [key, state[key]]));

test('section 27, the table: every slider with its range, its step, its marks and their names', () => {
  const rows = [
    [{ edges: beads() }, 'edges', 'size', 'Size', 'Maat', 0.4, 0.6, 0.05, 'small 0.4 · medium 0.5 · large 0.6', 'klein 0.4 · middel 0.5 · groot 0.6'],
    [{ edges: bevel() }, 'edges', 'width', 'Width', 'Breedte', 0.5, 1.1, 0.05, 'small 0.5 · medium 0.8 · large 1.1', 'klein 0.5 · middel 0.8 · groot 1.1'],
    [{ edges: step() }, 'edges', 'width', 'Width', 'Breedte', 0.5, 1.1, 0.05, 'small 0.5 · medium 0.8 · large 1.1', 'klein 0.5 · middel 0.8 · groot 1.1'],
    [{ middle: groove() }, 'middle', 'width', 'Width', 'Breedte', 0.3, 1.2, 0.05, 'fine 0.5 · medium 0.8 · wide 1.2', 'fijn 0.5 · middel 0.8 · breed 1.2'],
    [{ edges: bevel() }, 'edges', 'depth', 'Depth', 'Diepte', 0.3, 1, 0.05, 'shallow 0.3 · medium 0.6 · deep 1', 'ondiep 0.3 · middel 0.6 · diep 1'],
    ...['lowered', 'raised'].map((level) => [{ edges: step(0.8, 0.35, level) }, 'edges', 'depth', 'Depth', 'Diepte', 0.3, 0.6, 0.05, 'shallow 0.35 · medium 0.45 · deep 0.6', 'ondiep 0.35 · middel 0.45 · diep 0.6']),
    ...[groove(), grooves()].map((middle) => [{ middle }, 'middle', 'depth', 'Depth', 'Diepte', 0.3, 0.5, 0.05, 'shallow 0.3 · medium 0.4 · deep 0.5', 'ondiep 0.3 · middel 0.4 · diep 0.5']),
    [{ middle: groove() }, 'middle', 'place', 'Place', 'Plek', 0.25, 0.75, 0.01, 'one third 0.33 · middle 0.5 · two thirds 0.67', 'een derde 0.33 · midden 0.5 · twee derde 0.67'],
    [{ middle: grooves() }, 'middle', 'width', 'Width', 'Breedte', 0.3, 1.2, 0.05, 'fine 0.5 · medium 0.8 · wide 1.2', 'fijn 0.5 · middel 0.8 · breed 1.2'],
    [{ middle: beads() }, 'middle', 'size', 'Size', 'Maat', 0.4, 0.6, 0.05, 'small 0.4 · medium 0.5 · large 0.6', 'klein 0.4 · middel 0.5 · groot 0.6'],
  ];
  for (const [details, place, key, name, naam, min, max, by, marks, merken] of rows) {
    // On 8.0 mm all of them have room for their largest size.
    for (const [words, title, list] of [[en, name, marks], [nl, naam, merken]]) {
      const state = scale(ringOf(8, details), place, key, words);
      assert.deepEqual(pick(state, 'name', 'min', 'max', 'step', 'mark', 'low', 'cap', 'hint', 'disabled'),
        { name: title, min, max, step: by, mark: by, low: min, cap: max, hint: null, disabled: false });
      assert.equal(state.names.map(({ at, text }) => `${text} ${at}`).join(' · '), list);
    }
  }
});

test('the thumb stands at what is built, the track beyond it is grey, and one line says why (section 28)', () => {
  // The example of section 28: 4.0 mm with beads of 0.5 along both edges has room for two grooves of 0.35 mm.
  const ring = ringOf(4, { edges: beads(), middle: grooves() }, 'flat', 1.6);
  assert.deepEqual(pick(scale(ring, 'middle', 'width'), 'value', 'text', 'unit', 'low', 'cap', 'hint', 'spoken'), {
    value: 0.35, text: '0.35', unit: 'mm', low: 0.3, cap: 0.35, hint: 'This band has room for 0.35 mm.', spoken: '0.35 mm. This band has room for 0.35 mm.',
  });
  assert.deepEqual(pick(scale(ring, 'middle', 'width', nl), 'text', 'hint', 'spoken'), {
    text: '0,35', hint: 'Op deze ring is plaats voor 0,35 mm.', spoken: '0,35 mm. Op deze ring is plaats voor 0,35 mm.',
  });
  // Under the end the thumb is where it was put. The grey part and its line stay, and are not spoken there.
  const finer = scale(ringOf(4, { edges: beads(), middle: grooves(0.3) }, 'flat', 1.6), 'middle', 'width');
  assert.deepEqual(pick(finer, 'value', 'cap', 'hint', 'spoken'), { value: 0.3, cap: 0.35, hint: 'This band has room for 0.35 mm.', spoken: '0.3 mm' });
  // A band of 3.0 mm has room for the largest beads and the widest bevel: 3.0 − 2 × 1.04 and 3.0 − 2 × 1.1 leave more than 0.3.
  assert.equal(scale(ringOf(3, { edges: beads() }), 'edges', 'size').hint, null);
  assert.equal(scale(ringOf(3, { edges: bevel() }), 'edges', 'width').hint, null);
});

test('a depth ends where the band does, also between two steps, and one line says why (section 28)', () => {
  // "On a court of 4.0 × 1.7 mm that is 0.46 mm at the most": 0.714 of side less 0.25. A bevel starts at 0.6, so it stands there from the start.
  const court = (edges, thickness = 1.7) => scale(ringOf(4, { edges }, 'court', thickness), 'edges', 'depth');
  assert.deepEqual(pick(court(bevel()), 'value', 'text', 'unit', 'low', 'cap', 'hint', 'end', 'spoken', 'disabled'), {
    value: 0.464, text: '0.46', unit: 'mm', low: 0.3, cap: 0.464, hint: 'This band has room for 0.46 mm.', end: 'This band has room for 0.46 mm.', spoken: '0.46 mm. This band has room for 0.46 mm.', disabled: false,
  });
  assert.equal(scale(ringOf(4, { edges: bevel() }, 'court', 1.7), 'edges', 'depth', nl).spoken, '0,46 mm. Op deze ring is plaats voor 0,46 mm.');
  // Under the end the thumb is where it was put, and the line stays under the grey part.
  assert.deepEqual(pick(court(step(0.8, 0.4)), 'value', 'cap', 'hint', 'end', 'spoken'), { value: 0.4, cap: 0.464, hint: 'This band has room for 0.46 mm.', end: null, spoken: '0.4 mm' });
  // Raised, 1.8 mm thick: "to 0.43". A slider counts in ten-thousandths, so that its thumb and its end are the same.
  const { value, cap } = court(raised(0.8, 0.6), 1.8);
  assert.ok(value === cap && Math.abs(value - 0.43) < 0.005 && Number(value.toFixed(4)) === value, String(value));
  // A flat band has room for all of it.
  assert.deepEqual(pick(scale(ringOf(5, { edges: step(0.8, 0.45) }), 'edges', 'depth'), 'value', 'cap', 'hint', 'spoken'), { value: 0.45, cap: 0.6, hint: null, spoken: '0.45 mm, medium' });
});

test('a groove that is narrower than the slider goes ends its depth itself, and the line says so (section 28)', () => {
  const depth = (middle, thickness = 1.8, words = en) => pick(scale(ringOf(5, { middle }, 'flat', thickness), 'middle', 'depth', words), 'value', 'cap', 'hint', 'end', 'disabled');
  const line = 'A groove is never deeper than it is wide.';
  assert.deepEqual(depth(groove(0.4)), { value: 0.4, cap: 0.4, hint: line, end: line, disabled: false });
  assert.deepEqual(depth(grooves(0.45, 0.35), 1.8, nl), { value: 0.35, cap: 0.45, hint: 'Een groef is nooit dieper dan breed.', end: null, disabled: false });
  // The narrowest has one depth only.
  assert.deepEqual(depth(groove(0.3)), { value: 0.3, cap: 0.3, hint: line, end: line, disabled: true });
  // Where the band has less room than that, it is the band: 1.2 less 0.8.
  assert.deepEqual(depth(groove(0.5), 1.2), { value: 0.4, cap: 0.4, hint: 'This band has room for 0.4 mm.', end: 'This band has room for 0.4 mm.', disabled: false });
  // A bevel that is as deep as it is wide where the side ends it has the line of the band: 0.8 of side less 0.25 is 0.55.
  assert.deepEqual(pick(scale(ringOf(4, { edges: bevel(0.55, 1) }, 'flat', 0.8), 'edges', 'depth'), 'cap', 'hint'), { cap: 0.55, hint: 'This band has room for 0.55 mm.' });
});

test('a slider that ends between two steps asks for the next one there, so that all there is room for is built (section 27)', () => {
  const scaleOf = (depth) => scale(ringOf(4, { edges: bevel(0.8, depth) }, 'court', 1.7), 'edges', 'depth');
  const built = (asked) => scaleOf(asked).value;
  const state = scaleOf(0.45);
  // With a drag to the end, and with a key: 0.464 has to be asked for as 0.5.
  for (const to of [snap(1, state), snap(0.47, state), nextMark(0.45, 1, state), nextMark(0.45, Infinity, state)]) {
    assert.equal(to, 0.464);
    assert.ok(Math.abs(askedAt(to, state) - 0.5) < 1e-9);
    assert.equal(built(Number(askedAt(to, state).toFixed(2))), 0.464);
  }
  // The same where a name lies beside the end: Rounded outside of 6.5 × 1.9 mm has 0.45 × 1.9 = 0.855 of side, so room for 0.605, next to the 0.6 that is called medium.
  const beside = scale(ringOf(6.5, { edges: bevel(0.8, 0.8) }, 'd-shape', 1.9), 'edges', 'depth');
  assert.deepEqual([beside.value, snap(beside.cap, beside), Number(askedAt(snap(beside.cap, beside), beside).toFixed(2))], [0.605, 0.605, 0.65]);
  // Back from there to a step, and every step is asked for as it is.
  assert.equal(nextMark(0.464, -1, state), 0.45);
  for (let k = 6; k <= 20; k += 1) assert.ok(Math.abs(askedAt(k / 20, state) - k / 20) < 1e-9, String(k / 20));
  for (let k = 25; k <= 75; k += 1) assert.ok(Math.abs(askedAt(k / 100, { step: 0.01 }) - k / 100) < 1e-9, String(k / 100));
});

test('the note on a thin band names the thickness from which it is no longer thin, so one press on its button is enough (section 28)', () => {
  const noteOn = (ring, words = en) => thinRemark({ library, words: { all: words, t: (key, values) => say(words, key, values) }, ring: () => ring, built: () => builtOf(ring, library) });
  const court = (thickness, edges = raised(0.8, 0.6)) => ringOf(4, { edges }, 'court', thickness);
  // Rounded all round of 4.0 mm wide with an edge of 0.60: a thicker band has room for a deeper edge, and 2.0 mm is the first that is enough (test/rules.test.js).
  for (const thickness of [1.7, 1.8, 1.9]) {
    assert.deepEqual(pick(noteOn(court(thickness)), 'title', 'text', 'limit'), { title: 'Thin', text: 'With this raised edge, a ring under 2.0 mm can bend out of shape with daily wear.', limit: 2 });
  }
  assert.equal(noteOn(court(1.7), nl).text, 'Met deze verhoogde rand kan een ring onder 2,0 mm bij dagelijks dragen vervormen.');
  assert.equal(noteOn(court(2)), null);
  // Without a raised edge, or with one that is left off, it is the 1.5 mm of D56 and its sentence.
  for (const edges of [step(0.8, 0.6), raised(0.8, 0.6)]) assert.deepEqual(pick(noteOn(court(1.4, edges)), 'text', 'limit'), { text: 'A ring under 1.5 mm can bend out of shape with daily wear.', limit: 1.5 });
  assert.equal(noteOn(court(1.6)), null);
  // One that is back at 1.5 mm counts already, so that the press that brings it back is enough: Flat of 1.0 mm.
  assert.deepEqual(pick(noteOn(ringOf(4, { edges: raised() }, 'flat', 1)), 'text', 'limit'), { text: 'With this raised edge, a ring under 1.8 mm can bend out of shape with daily wear.', limit: 1.8 });
});

test('a slider says its value with its unit, and the name of the mark it stands at', () => {
  const says = (details, place, key, words = en) => scale(ringOf(5, details), place, key, words).spoken;
  assert.equal(says({ middle: groove(0.5) }, 'middle', 'width'), '0.5 mm, fine');
  assert.equal(says({ middle: groove(0.8) }, 'middle', 'width', nl), '0,8 mm, middel');
  assert.equal(says({ middle: groove(0.65) }, 'middle', 'width'), '0.65 mm');
  assert.equal(says({ edges: beads(0.6) }, 'edges', 'size', nl), '0,6 mm, groot');
  assert.equal(says({ edges: bevel(1.05) }, 'edges', 'width', nl), '1,05 mm');
  assert.equal(says({ edges: bevel(0.8, 1) }, 'edges', 'depth'), '1.0 mm, deep');
  assert.equal(says({ middle: groove(0.5, 0.5, 0.45) }, 'middle', 'depth', nl), '0,45 mm');
  assert.equal(says({ middle: groove(0.5, 0.33) }, 'middle', 'place'), 'one third');
  assert.equal(says({ middle: groove(0.5, 0.5) }, 'middle', 'place', nl), 'midden');
  // Between two marks a place is measured from the left side: 0.4 of 5.0 mm, and with bevels of 0.8 it is 0.8 + 0.4 × 3.4 = 2.16.
  assert.equal(says({ middle: groove(0.5, 0.4) }, 'middle', 'place'), '2.0 mm from the left');
  assert.equal(says({ edges: bevel(), middle: groove(0.5, 0.4) }, 'middle', 'place', nl), '2,16 mm van links');
});

test('beside the slider stands the size, or for a place its mark or its measure', () => {
  const beside = (details, key, words = en) => { const { text, unit } = scale(ringOf(5, { middle: details }), 'middle', key, words); return `${text}|${unit}`; };
  assert.equal(beside(groove(0.5), 'width'), '0.5|mm');
  assert.equal(beside(groove(0.55), 'width', nl), '0,55|mm');
  assert.equal(beside(groove(0.5, 0.67), 'place'), 'two thirds|');
  assert.equal(beside(groove(0.5, 0.67), 'place', nl), 'twee derde|');
  assert.equal(beside(groove(0.5, 0.4), 'place'), '2.0|mm');
});

test('a place ends on both sides where the groove has no room further out', () => {
  // 1.2 mm wide on 2.5 mm: 0.3 + 0.6 = 0.9 from each side, so from 0.36 to 0.64.
  const ends = (at, words = en) => pick(scale(ringOf(2.5, { middle: groove(1.2, at) }), 'middle', 'place', words), 'value', 'low', 'cap', 'hint', 'spoken', 'disabled');
  const line = 'There is no room for this groove further out.';
  // Asked for one third, it had to move. The thumb is at the end, and the line is spoken there.
  assert.deepEqual(ends(0.33), { value: 0.36, low: 0.36, cap: 0.64, hint: line, spoken: `0.9 mm from the left. ${line}`, disabled: false });
  assert.deepEqual(ends(0.67), { value: 0.64, low: 0.36, cap: 0.64, hint: line, spoken: `1.6 mm from the left. ${line}`, disabled: false });
  assert.deepEqual(ends(0.5), { value: 0.5, low: 0.36, cap: 0.64, hint: line, spoken: 'middle', disabled: false });
  assert.equal(ends(0.33, nl).spoken, '0,9 mm van links. Verder naar buiten is geen plaats voor deze groef.');
  // Bevels of 1.1 on 3.5 mm leave 1.3: a groove of 0.7 fits in the middle only. That slider has nowhere to go.
  const stuck = scale(ringOf(3.5, { edges: bevel(1.1), middle: groove(1.2, 0.33) }), 'middle', 'place');
  assert.deepEqual(pick(stuck, 'value', 'low', 'cap', 'disabled'), { value: 0.5, low: 0.5, cap: 0.5, disabled: true });
  assert.deepEqual(pick(scale(ringOf(3.5, { edges: bevel(1.1), middle: groove(1.2, 0.33) }), 'middle', 'width'), 'value', 'cap', 'disabled'), { value: 0.7, cap: 0.7, disabled: false });
});

test('every value between the two ends of a slider is built as it is, and none beyond them is', () => {
  const rings = [];
  for (const { id } of library.profiles) for (const width of [2.5, 3, 4, 6.5]) for (const thickness of [1.1, 1.6, 2.5]) {
    for (const details of [{ edges: beads(0.6) }, { edges: step(1.1), middle: groove(1.2, 0.25) }, { edges: raised(1.1, 0.6), middle: groove(0.8, 0.33, 0.4) }, { edges: bevel(0.5, 1), middle: groove(0.4, 0.5) }, { edges: step(0.8, 0.6) }, { middle: groove(0.8, 0.7) }, { middle: grooves(1.2) }, { edges: beads(), middle: beads(0.6) }]) {
      rings.push(ringOf(width, details, id, thickness));
    }
  }
  let count = 0;
  for (const ring of rings) for (const place of ['edges', 'middle']) {
    const built = fitDetails(ring, library);
    for (const key of settingsShown({ ...ring, ...built }, place, library).filter((one) => one !== 'level')) {
      const { min, max, step: by, low, cap, value } = scale(ring, place, key);
      const name = `${ring.profile.type} ${ring.width} × ${ring.thickness} ${JSON.stringify(ring[place])} ${key}`;
      // In ten-thousandths, as far as a thumb can tell.
      const near = (one, other) => Math.abs(one - other) <= 5e-5;
      assert.ok(near(value, built[place][key]), name);
      assert.ok(low <= value && value <= cap, name);
      for (let k = 0; k <= Math.round((max - min) / by); k += 1) {
        const at = Number((min + k * by).toFixed(2));
        const shown = fitDetails({ ...ring, [place]: { ...ring[place], [key]: at } }, library)[place][key];
        assert.ok(near(shown, Math.max(low, Math.min(cap, at))), `${name} at ${at}`);
        count += 1;
      }
    }
  }
  assert.ok(count > 5000, String(count));
});

test('which settings show: those of the choice as it is built (section 27)', () => {
  const surface = { type: 'brushed', direction: 'along', where: 'between' };
  const shown = (details, width = 5) => PLACES.map((place) => settingsShown(builtOf(ringOf(width, details), library), place, library).join(' '));
  assert.deepEqual(shown({}), ['', '', '']);
  assert.deepEqual(shown({ edges: beads(), middle: groove() }), ['size', 'width depth place', '']);
  assert.deepEqual(shown({ edges: bevel(), middle: grooves() }), ['width depth', 'width depth', '']);
  assert.deepEqual(shown({ edges: step(), middle: beads(), surface }), ['level width depth', 'size', 'direction where']);
  assert.deepEqual(shown({ surface }), ['', '', 'direction']);
  // Left off: nothing to set on it, and no edge to stop at. A bevel needs a band of 2.5 mm.
  assert.deepEqual(shown({ edges: bevel(), surface }, 2.4), ['', '', 'direction']);
});

test('a raised step that is left off keeps its switch where a lowered one would be built, and nothing else', () => {
  const shown = (edges, width, shape, thickness) => {
    const wish = ringOf(width, { edges }, shape, thickness);
    return settingsShown(builtOf(wish, library), 'edges', library, wish);
  };
  // Rounded all round, 4.0 mm wide, has room for a raised step from 1.7 mm thick, which is the suggested thickness; Flat from 1.1 (section 28).
  assert.deepEqual(shown(raised(), 4, 'court', 1.7), ['level', 'width', 'depth']);
  assert.deepEqual(shown(raised(), 4, 'court', 1.6), ['level']);
  assert.deepEqual(shown(raised(), 5, 'flat', 1), ['level']);
  // Where a lowered one does not fit either there is nothing to switch to: under 2.5 mm wide, and on a High dome with too little side.
  assert.deepEqual(shown(raised(), 2.4, 'flat', 1.8), []);
  assert.deepEqual(shown(raised(), 2.4, 'flat', 1), []);
  assert.deepEqual(shown(raised(), 4, 'half-round', 1.8), []);
  // Nor for anything else that is left off.
  for (const edges of [step(), bevel(), beads()]) assert.deepEqual(shown(edges, 2.4, 'flat', 1.8), []);
});

const isPattern = (type) => ['hammered', 'sparkle'].includes(type);
const SURFACES = library.details.surface.filter(({ id }) => id !== 'polished').map(({ id }) => standardDetail(library, 'surface', id));
const showsWhere = (built) => settingsShown(built, 'surface', library).includes('where');

test('"Where" shows under a fine surface with a bevel, a step or a groove, and under a pattern with two grooves or one off the middle (section 27, D156)', () => {
  const edges = { none: { type: 'none' }, beads: beads(), bevel: bevel(), step: step() };
  const middles = { none: { type: 'none' }, 'groove in the middle': groove(), 'groove off the middle': groove(0.5, 0.33), 'two grooves': grooves(), 'bead line': beads() };
  // "under a fine surface with a bevel, a step or a groove, and under hammered and sparkle with two grooves or a groove off the middle"
  const says = (edge, middle, type) => (isPattern(type) ? ['groove off the middle', 'two grooves'].includes(middle) : ['bevel', 'step'].includes(edge) || middle.includes('groove'));
  let count = 0;
  for (const [edge, one] of Object.entries(edges)) for (const [middle, two] of Object.entries(middles)) for (const surface of SURFACES) for (const where of ['between', 'all']) {
    const shows = showsWhere(builtOf(ringOf(7, { edges: one, middle: two, surface: { ...surface, where } }), library));
    assert.equal(shows, says(edge, middle, surface.type), `${surface.type}, ${where}: edges ${edge}, middle ${middle}`);
    count += shows ? 1 : 0;
  }
  // Of the 20 pairs of lines 16 under each of the four fine surfaces: all but none, beads, a bead line and both. 8 under each pattern. In both positions.
  assert.equal(count, 2 * (4 * 16 + 2 * 8));
});

test('on every shape "Where" shows exactly where its two positions give another ring, also where a line got smaller, had to move or is left off (D156)', () => {
  const edges = [{ type: 'none' }, beads(0.6), bevel(1.1), step(0.5)];
  const middles = [{ type: 'none' }, groove(), groove(1.2, 0.25), groove(0.3, 0.51), grooves(1.2), beads(0.4)];
  const seen = { shown: 0, hidden: 0 };
  for (const { id: shape } of library.profiles) for (const [width, thickness] of [[2, 1.2], [2.5, 1.1], [3.2, 1.5], [4.5, 1.6], [6.5, 2.5], [10, 3]]) {
    const band = ringOf(width, {}, shape, thickness);
    for (const one of edges) for (const two of middles) for (const surface of SURFACES) {
      const [between, all] = ['between', 'all'].map((where) => builtOf({ ...band, edges: one, middle: two, surface: { ...surface, where } }, library));
      const differs = JSON.stringify(between.strips) !== JSON.stringify(all.strips);
      const name = `${shape} ${width} × ${thickness} ${JSON.stringify([one, two, surface.type])}`;
      assert.deepEqual([between, all].map(showsWhere), [differs, differs], name);
      seen[differs ? 'shown' : 'hidden'] += 1;
    }
  }
  assert.ok(seen.shown > 1000 && seen.hidden > 1000, JSON.stringify(seen));
});

test('the first position of "Where" names what the surface covers there, and is not there where the switch does not show (sections 27 and 35, D156)', () => {
  const part = (details, width = 5) => innerPart(builtOf(ringOf(width, { surface: { type: 'matte', where: 'between' }, ...details }), library));
  // "Where one groove is the only detail, the first position reads "One side of the line", or "Both sides of the line" when it is in the middle."
  for (const place of [0.25, 0.33, 0.49, 0.51, 0.67]) assert.equal(part({ middle: groove(0.5, place) }), 'line');
  assert.equal(part({ middle: groove() }), 'sides');
  // Beside an edge, and with two grooves, it is the switch of section 27: "Between the edges".
  for (const middle of [groove(), groove(0.5, 0.33), grooves(), beads(), { type: 'none' }]) assert.equal(part({ middle, edges: bevel() }), 'between');
  assert.equal(part({ middle: groove(), edges: beads() }), 'between');
  assert.equal(part({ middle: grooves() }), 'between');
  for (const details of [{}, { middle: beads() }, { edges: beads() }, { edges: beads(), middle: beads() }]) assert.equal(part(details), null);
  // Under a pattern a groove in the middle and a bevel stay as they are.
  const hammered = standardDetail(library, 'surface', 'hammered');
  assert.deepEqual([{ middle: groove() }, { edges: bevel() }, { middle: groove(0.5, 0.67) }, { edges: bevel(), middle: groove(0.5, 0.67) }].map((details) => part({ surface: hammered, ...details })), [null, null, 'line', 'between']);
  assert.equal(part({ surface: { type: 'polished' }, edges: bevel(), middle: grooves() }), null);
  // It goes by what is built: beads that have no room leave the groove alone.
  assert.deepEqual([groove(0.5, 0.33), groove()].map((middle) => part({ edges: beads(), middle }, 2.5)), ['line', 'sides']);
});

test('what was chosen under "Where" stays in the design while the switch does not show, and counts again when it does (D156)', () => {
  const now = (design) => { const built = builtOf(ringDesign(design, 0), library); return [showsWhere(built), built.surface.where, built.strips.some(({ bright }) => bright)]; };
  const chosen = apply(firstDesign(library), ['setWidth', { width: 5 }], ['setEdges', { edges: bevel() }], ['setSurface', { surface: { type: 'matte', where: 'all' } }]);
  assert.deepEqual(now(chosen), [true, 'all', false]);
  const without = apply(chosen, ['setEdges', { edges: beads() }]);
  assert.deepEqual(now(without), [false, 'all', true]);
  assert.deepEqual(now(apply(without, ['setEdges', { edges: bevel(0.5) }])), [true, 'all', false]);
});

test('a slider under Surface needs no more than its place in the library: the size of hammered marks (phase 6)', () => {
  const state = scale(ringOf(5, { surface: standardDetail(library, 'surface', 'hammered') }), 'surface', 'size');
  assert.deepEqual(pick(state, 'name', 'value', 'text', 'unit', 'min', 'max', 'low', 'cap', 'hint', 'spoken'),
    { name: 'Size', value: 1.25, text: '1.25', unit: 'mm', min: 1, max: 1.6, low: 1, cap: 1.6, hint: null, spoken: '1.25 mm, medium' });
  // Every number that can be set on a choice has marks, so every slider can be made.
  for (const place of PLACES) for (const choice of library.details[place]) for (const key of settingsOf(choice)) {
    if (!choice[key].options) assert.ok(choice[key].marks.length === 3, `${place}.${choice.id}.${key}`);
  }
});

test('on the ruler two names lie a finger apart, and there is a line for every 0.05', () => {
  for (const [details, place, key] of [[{ edges: beads() }, 'edges', 'size'], [{ edges: bevel() }, 'edges', 'width'], [{ middle: groove() }, 'middle', 'width'], [{ middle: groove() }, 'middle', 'place']]) {
    const { names, pixels, every } = scale(ringOf(8, details), place, key);
    const apart = names.slice(1).map(({ at }, k) => (at - names[k].at) * pixels);
    assert.ok(Math.min(...apart) >= 44 && Math.min(...apart) < 60, `${key}: ${apart}`);
    assert.equal(every, 0.05);
  }
});
