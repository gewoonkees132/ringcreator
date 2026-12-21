// Tests of core/sizes.js. Expected values come from design document section 5 or are
// worked out by hand in the comments.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary } from './helpers/library.js';
import {
  sizeIn, parseSize, stepSize, snapToGrid, circumference, averageSize, systemForLanguage,
  meanOfReadings, printedSizes, sizeAsShown, stripMarks,
} from '../core/sizes.js';

const library = loadLibrary();
const PI = 3.141592653589793;

test('document examples: 17.5 mm and 20.0 mm in the four systems', () => {
  // 17.5/25.4 = 0.688976. US (0.688976-0.458)/0.032 = 7.218 -> quarter 7.25. UK (0.688976-0.474)/0.008 = 26.87 -> 27.
  // UK step 27: A=0, A½=1 ... H=14, H½=15, I=16, J=17 ... O=27.
  assert.deepEqual(sizeIn(17.5, 'nl', library), { text: '17,5', over: false });
  assert.deepEqual(sizeIn(17.5, 'eu', library), { text: '55', over: false }); // pi*17.5 = 54.98
  assert.deepEqual(sizeIn(17.5, 'us', library), { text: '7¼', over: false });
  assert.deepEqual(sizeIn(17.5, 'uk', library), { text: 'O', over: false });
  // 20/25.4 = 0.787402. US (0.329402)/0.032 = 10.29 -> 10.25. UK 0.313402/0.008 = 39.18 -> 39.
  // Step 39: T = 2*19-1 = 37 (one letter, I, has no half before it), T½ = 38, U = 39.
  assert.equal(sizeIn(20, 'us', library).text, '10¼');
  assert.equal(sizeIn(20, 'uk', library).text, 'U');
  assert.equal(sizeIn(20, 'eu', library).text, '63'); // pi*20 = 62.83
});

test('Dutch: nearest quarter, a tie goes up, comma, one decimal or two', () => {
  assert.equal(sizeIn(18, 'nl', library).text, '18,0');
  assert.equal(sizeIn(17.25, 'nl', library).text, '17,25');
  assert.equal(sizeIn(17.125, 'nl', library).text, '17,25'); // 17.125/0.25 = 68.5, up to 69
  assert.equal(sizeIn(17.1, 'nl', library).text, '17,0'); // 68.4 -> 68 -> 17.0
  assert.equal(sizeIn(17.12, 'nl', library).text, '17,0');
});

test('US: whole, quarter, half and three-quarter writing', () => {
  // size 7 -> d = (7*0.032+0.458)*25.4 = 0.682*25.4 = 17.3228
  assert.equal(sizeIn(17.32, 'us', library).text, '7');
  // size 8 -> 18.1356 -> 18.14
  assert.equal(sizeIn(18.14, 'us', library).text, '8');
  // 10.5 -> 0.794*25.4 = 20.1676
  assert.equal(sizeIn(20.17, 'us', library).text, '10½');
  // 7.75 -> (0.248+0.458)*25.4 = 17.9324
  assert.equal(sizeIn(17.93, 'us', library).text, '7¾');
});

test('UK: Z½ is 22.0 mm, over Z½ from 22.1 mm', () => {
  // step 49 -> (0.474 + 49*0.008)*25.4 = 0.866*25.4 = 21.9964
  assert.deepEqual(sizeIn(22, 'uk', library), { text: 'Z½', over: false });
  assert.deepEqual(sizeIn(22.1, 'uk', library), { text: 'Z½', over: true });
  assert.deepEqual(sizeIn(24, 'uk', library), { text: 'Z½', over: true });
  // I has no half: step 16 = I, 17 = J. 16 -> (0.474+0.128)*25.4 = 15.2908
  assert.equal(sizeIn(15.29, 'uk', library).text, 'I');
  // step 15 = H½: (0.474+0.12)*25.4 = 15.0876
  assert.equal(sizeIn(15.09, 'uk', library).text, 'H½');
  // step 46 = X½? X: L=23, one noHalf before -> 45; X½ = 46; Y = 47; Z = 48
  assert.equal(sizeIn((0.474 + 46 * 0.008) * 25.4, 'uk', library).text, 'X½');
  assert.equal(sizeIn((0.474 + 47 * 0.008) * 25.4, 'uk', library).text, 'Y');
  assert.equal(sizeIn((0.474 + 48 * 0.008) * 25.4, 'uk', library).text, 'Z');
});

test('an unknown system is a RangeError naming it', () => {
  assert.throws(() => sizeIn(17.5, 'jp', library), (e) => e instanceof RangeError && /jp/.test(e.message));
  assert.throws(() => parseSize('7', 'jp', library), RangeError);
  assert.throws(() => stepSize(17.5, 'jp', 1, library), RangeError);
});

test('parseSize: Dutch', () => {
  assert.deepEqual(parseSize('17,5', 'nl', library), { diameter: 17.5, note: null });
  assert.deepEqual(parseSize(' 17.5 ', 'nl', library), { diameter: 17.5, note: null });
  assert.deepEqual(parseSize('17,125', 'nl', library), { diameter: 17.25, note: null }); // tie up
  assert.deepEqual(parseSize('17,1', 'nl', library), { diameter: 17, note: null });
  assert.deepEqual(parseSize('30', 'nl', library), { diameter: 24, note: 'size-max' });
  assert.deepEqual(parseSize('10', 'nl', library), { diameter: 14, note: 'size-min' });
});

test('parseSize: EU', () => {
  // 55/pi = 17.5070 -> 17.51
  assert.deepEqual(parseSize('55', 'eu', library), { diameter: 17.51, note: null });
  // 100/pi = 31.83 -> above range
  assert.deepEqual(parseSize('100', 'eu', library), { diameter: 24, note: 'size-max' });
  assert.deepEqual(parseSize('30', 'eu', library), { diameter: 14, note: 'size-min' });
});

test('parseSize: US, every spelling', () => {
  // 8 -> 0.714*25.4 = 18.1356 -> 18.14 (US 8 stays US 8)
  for (const t of ['8', '8.0', '8,0', ' 8 ']) assert.deepEqual(parseSize(t, 'us', library), { diameter: 18.14, note: null });
  // 7.25 -> (0.232+0.458)*25.4 = 0.69*25.4 = 17.526 -> 17.53
  for (const t of ['7.25', '7,25', '7¼', '7 1/4', '7 ¼']) assert.deepEqual(parseSize(t, 'us', library), { diameter: 17.53, note: null });
  // 7.5 -> 0.698*25.4 = 17.7292 -> 17.73
  for (const t of ['7.5', '7½', '7 1/2']) assert.deepEqual(parseSize(t, 'us', library), { diameter: 17.73, note: null });
  assert.equal(parseSize('7¾', 'us', library).diameter, 17.93); // 0.706*25.4 = 17.9324
  assert.deepEqual(parseSize('20', 'us', library), { diameter: 24, note: 'size-max' });
  assert.deepEqual(parseSize('0', 'us', library), { diameter: 14, note: 'size-min' });
});

test('parseSize: UK', () => {
  // O = step 27 -> 0.69*25.4 = 17.526 -> 17.53
  for (const t of ['O', 'o', ' O ']) assert.deepEqual(parseSize(t, 'uk', library), { diameter: 17.53, note: null });
  // O½ = step 28 -> 0.698*25.4 = 17.7292 -> 17.73
  for (const t of ['O½', 'o½', 'O 1/2', 'o1/2', 'O.5', 'O .5', 'O ½']) assert.deepEqual(parseSize(t, 'uk', library), { diameter: 17.73, note: null });
  // I½ is J (step 17 -> 0.61*25.4 = 15.494 -> 15.49); Y½ is Z (step 48 -> 0.858*25.4 = 21.7932 -> 21.79)
  assert.deepEqual(parseSize('I½', 'uk', library), { diameter: 15.49, note: null });
  assert.deepEqual(parseSize('i1/2', 'uk', library), parseSize('J', 'uk', library));
  assert.deepEqual(parseSize('Y½', 'uk', library), { diameter: 21.79, note: null });
  assert.deepEqual(parseSize('Y½', 'uk', library), parseSize('Z', 'uk', library));
  // Z½ = 22.00
  assert.deepEqual(parseSize('Z½', 'uk', library), { diameter: 22, note: null });
  // A = step 0 -> 0.474*25.4 = 12.04 -> below 14
  assert.deepEqual(parseSize('A', 'uk', library), { diameter: 14, note: 'size-min' });
});

test('parseSize: text that is not a size', () => {
  for (const s of ['nl', 'eu', 'us', 'uk']) {
    for (const t of ['', '   ', 'abc!', '7x', '1e3', '-5', '7,2,5']) assert.equal(parseSize(t, s, library), null, `${s} "${t}"`);
  }
  assert.equal(parseSize('AA', 'uk', library), null);
  assert.equal(parseSize('O¼', 'uk', library), null);
  assert.equal(parseSize('7', 'uk', library), null);
  assert.equal(parseSize('O', 'us', library), null);
  assert.equal(parseSize('9'.repeat(400), 'eu', library), null); // not finite
});

test('stepSize: Dutch moves on the 0.25 grid', () => {
  assert.equal(stepSize(17.5, 'nl', 1, library), 17.75);
  assert.equal(stepSize(17.5, 'nl', -1, library), 17.25);
  // Every system steps from the size it shows, so one press always changes the number
  // on screen by one size: 17.6 mm shows as 17,5.
  assert.equal(stepSize(17.6, 'nl', 1, library), 17.75);
  assert.equal(stepSize(17.6, 'nl', -1, library), 17.25);
  assert.equal(stepSize(24, 'nl', 1, library), 24);
  assert.equal(stepSize(14, 'nl', -1, library), 14);
});

test('stepSize: EU from 17.5 mm (shows 55): up 56, down 54', () => {
  assert.equal(stepSize(17.5, 'eu', 1, library), 17.83); // 56/pi = 17.8254
  assert.equal(stepSize(17.5, 'eu', -1, library), 17.19); // 54/pi = 17.1887
  assert.equal(stepSize(parseSize('55', 'eu', library).diameter, 'eu', 1, library), 17.83); // exactly on 55
  assert.equal(stepSize(24, 'eu', 1, library), 24); // 76/pi = 24.19, kept in range
  assert.equal(stepSize(14, 'eu', -1, library), 14);
});

test('stepSize: US and UK', () => {
  assert.equal(stepSize(17.5, 'us', 1, library), 17.73); // 7¼ -> 7½ = 17.7292
  assert.equal(stepSize(17.5, 'us', -1, library), 17.32); // 7 = 17.3228
  assert.equal(stepSize(17.5, 'uk', 1, library), 17.73); // O -> O½: step 28 = 0.698*25.4
  assert.equal(stepSize(17.5, 'uk', -1, library), 17.32); // N½: step 26 = 0.682*25.4
  // Never past Z½ (22.0)
  assert.equal(stepSize(22, 'uk', 1, library), 22);
  // Over Z½ there is no larger UK size: + leaves the ring as it is, − goes to Z½.
  assert.equal(stepSize(23, 'uk', 1, library), 23);
  assert.equal(stepSize(23, 'uk', -1, library), 22);
  // From I (step 16) down is H½ (step 15), up is J (step 17)
  assert.equal(stepSize(15.29, 'uk', -1, library), 15.09);
  assert.equal(stepSize(15.29, 'uk', 1, library), 15.49);
  assert.equal(stepSize(14, 'uk', -1, library), 14); // 14 mm is step 10 (J); step 9 = 13.87, kept at 14
});

test('snapToGrid, circumference, averageSize', () => {
  assert.equal(snapToGrid(17.125, library), 17.25);
  assert.equal(snapToGrid(17.1, library), 17);
  assert.equal(snapToGrid(30, library), 24);
  assert.equal(snapToGrid(3, library), 14);
  assert.equal(circumference(10), PI * 10);
  assert.equal(averageSize(0, library), 17.5);
  assert.equal(averageSize(1, library), 20);
});

test('systemForLanguage', () => {
  assert.equal(systemForLanguage('en-US', library), 'us');
  assert.equal(systemForLanguage('en-CA', library), 'us');
  assert.equal(systemForLanguage('EN-gb', library), 'uk');
  for (const t of ['en-IE', 'en-AU', 'en-NZ', 'en-ZA']) assert.equal(systemForLanguage(t, library), 'uk');
  for (const t of ['en', 'nl', 'nl-NL', 'de', undefined]) assert.equal(systemForLanguage(t, library), 'nl');
});

test('both ways: every size that exists in 14-24 mm comes back as the same text', () => {
  for (const system of ['nl', 'eu', 'us', 'uk']) {
    let count = 0;
    for (let d = 14; d <= 24.0001; d += 0.01) {
      const diameter = Math.round(d * 100) / 100;
      const { text } = sizeIn(diameter, system, library);
      const back = parseSize(text, system, library);
      assert.ok(back, `${system} ${text}`);
      assert.equal(sizeIn(back.diameter, system, library).text, text, `${system} ${diameter} -> ${text}`);
      count++;
    }
    assert.ok(count > 1000);
  }
});

// ── The ways of measuring (section 5, "Find my size") ───────────────────────

test('ruler: the mean of two readings, rounded to 0.25 mm', () => {
  // (17.4 + 17.8) / 2 = 17.6, which is nearer to 17.5 than to 17.75.
  assert.deepEqual(meanOfReadings(17.4, 17.8, library), { diameter: 17.5, note: null, differ: false });
  // (17 + 18) / 2 = 17.5
  assert.deepEqual(meanOfReadings(17, 18, library), { diameter: 17.5, note: null, differ: false });
  // (17.1 + 17.15) / 2 = 17.125, halfway between 17.0 and 17.25: "Take the larger one."
  assert.equal(meanOfReadings(17.1, 17.15, library).diameter, 17.25);
  assert.equal(meanOfReadings(17.15, 17.1, library).diameter, 17.25);
});

test('ruler: more than 1 mm apart asks to measure once more, exactly 1 mm does not', () => {
  assert.equal(meanOfReadings(17, 18.1, library).differ, true);
  assert.equal(meanOfReadings(18.1, 17, library).differ, true);
  // Every pair exactly 1 mm apart, in tenths: a binary fraction must not make it more.
  for (let tenth = 140; tenth <= 230; tenth += 1) {
    assert.equal(meanOfReadings(tenth / 10, (tenth + 10) / 10, library).differ, false, `${tenth / 10}`);
    assert.equal(meanOfReadings(tenth / 10, (tenth + 11) / 10, library).differ, true, `${tenth / 10}`);
  }
});

test('ruler: a mean beyond the range stays at its end, and says so', () => {
  assert.deepEqual(meanOfReadings(25, 25.5, library), { diameter: 24, note: 'size-max', differ: false });
  assert.deepEqual(meanOfReadings(13, 13, library), { diameter: 14, note: 'size-min', differ: false });
  // 13.9 rounds to 14.0 on the grid, but it was measured under the range.
  assert.deepEqual(meanOfReadings(13.9, 13.9, library), { diameter: 14, note: 'size-min', differ: false });
});

test('printed sheet: 21 circles, 14.0 to 24.0 mm in steps of 0.5 (section 6)', () => {
  const sizes = printedSizes(library);
  assert.equal(sizes.length, 21);
  assert.deepEqual(sizes.slice(0, 4), [14, 14.5, 15, 15.5]);
  assert.equal(sizes[7], 17.5);
  assert.equal(sizes[20], 24);
});

test('printed strip: the mark for size d stands pi x d from the slot (section 6)', () => {
  const marks = stripMarks(library);
  assert.deepEqual(marks.map((mark) => mark.diameter), printedSizes(library));
  const at = (d) => marks.find((mark) => mark.diameter === d).at;
  // 14 x 3.14159265 = 43.98230; 17.5 x 3.14159265 = 54.97787; 24 x 3.14159265 = 75.39822
  assert.ok(Math.abs(at(14) - 43.9823) < 0.0001);
  assert.ok(Math.abs(at(17.5) - 54.97787) < 0.0001);
  assert.ok(Math.abs(at(24) - 75.39822) < 0.0001);
});

test('a known size: the exact diameter of the size that is shown', () => {
  // 17.5 mm shows as EU 55, and EU 55 is 55 / pi = 17.507 mm.
  assert.equal(sizeAsShown(17.5, 'eu', library), 17.51);
  assert.equal(sizeAsShown(17.5, 'nl', library), 17.5);
  assert.equal(sizeAsShown(17.51, 'nl', library), 17.5);
  // US 8 is (8 x 0.032 + 0.458) x 25.4 = 18.1356 mm, and stays US 8.
  assert.equal(sizeAsShown(18.14, 'us', library), 18.14);
  // Over Z½ there is no UK size to be exact about: the diameter stays.
  assert.equal(sizeAsShown(23, 'uk', library), 23);
});
