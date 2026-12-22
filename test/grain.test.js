// The grain of a surface (design document, section 34): "a height picture of 1,024 × 1,024
// dots that covers 8 × 8 mm of metal and repeats". What is expected comes from that section
// and from the numbers in library/finishes.json, not from a picture that was made.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyOf, loadLibrary } from './helpers/library.js';
import { drawGrain } from '../core/grain.js';

const library = loadLibrary();
const { dots, tile } = library.rules.grain;
const withGrain = library.finishes.filter(({ grain }) => grain).map(({ id }) => id);
const pictures = Object.fromEntries(withGrain.map((id) => [id, drawGrain(id, library)]));
const near = (value, expected, within, message) => assert.ok(Math.abs(value - expected) <= within, `${message ?? ''} ${value}, not ${expected} ± ${within}`);

/** The height at a dot, with the picture going on past its edges. */
const at = (picture, x, y) => picture[((y + dots) % dots) * dots + ((x + dots) % dots)];

/** How much the dots of one column differ from those of the next, on average, for every column (and so for rows). */
function changes(picture, way) {
  return Array.from({ length: dots }, (_, a) => {
    let sum = 0;
    for (let b = 0; b < dots; b += 1) {
      sum += way === 'along' ? Math.abs(at(picture, a + 1, b) - at(picture, a, b)) : Math.abs(at(picture, b, a + 1) - at(picture, b, a));
    }
    return sum / dots;
  });
}
const mean = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;

/** How alike the heights are at this distance: 1 for the same, 0 for no relation. */
function likeness(picture, dx, dy) {
  let [sum, squares, products] = [0, 0, 0];
  for (const value of picture) {
    sum += value;
    squares += value * value;
  }
  const middle = sum / picture.length;
  for (let y = 0; y < dots; y += 1) for (let x = 0; x < dots; x += 1) products += at(picture, x, y) * at(picture, x + dx, y + dy);
  return (products / picture.length - middle * middle) / (squares / picture.length - middle * middle);
}

/** A library in which a grain has other numbers. */
function tuned(id, numbers) {
  const other = copyOf(library);
  Object.assign(other.finishes.find((finish) => finish.id === id).grain, numbers);
  return other;
}

test('section 34: brushed, ice matte and sandblasted have a grain, the other four have none', () => {
  assert.deepEqual(withGrain, ['brushed', 'ice-matte', 'sandblasted']);
  assert.throws(() => drawGrain('matte', library), RangeError);
  assert.throws(() => drawGrain('velvet', library), RangeError);
});

test('it is a height picture of 1,024 × 1,024 dots, a byte each, that covers 8 × 8 mm', () => {
  assert.deepEqual([dots, tile], [1024, 8]);
  for (const id of withGrain) {
    assert.ok(pictures[id] instanceof Uint8Array, id);
    assert.equal(pictures[id].length, 1024 * 1024, id);
  }
});

// So that one strength in library/finishes.json means the same for every surface.
test('the heights lie round the middle of their range, and three standard deviations reach either end', () => {
  for (const id of withGrain) {
    const picture = pictures[id];
    let [sum, squares, low, high] = [0, 0, 255, 0];
    for (const value of picture) {
      sum += value;
      squares += value * value;
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
    const middle = sum / picture.length;
    near(middle, 127.5, 5, `${id}, the middle:`);
    near(Math.sqrt(squares / picture.length - middle * middle), 127.5 / 3, 1, `${id}, one standard deviation:`);
    assert.ok(low < 20 && high > 235, `${id}: from ${low} to ${high}`);
  }
});

// "covers 8 × 8 mm of metal and repeats": the last column meets the first as any two
// neighbours meet, and so do the last row and the first.
test('the grain repeats without a seam, round the ring and across it', () => {
  for (const id of withGrain) {
    for (const way of ['along', 'across']) {
      const all = changes(pictures[id], way);
      const seam = all.pop(); // from the last to the first
      const [least, most] = [Math.min(...all), Math.max(...all)];
      assert.ok(seam >= least && seam <= most, `${id}, ${way}: ${seam} at the seam, ${least} to ${most} elsewhere`);
    }
  }
});

/** One line in a picture of 2 mm, 256 dots in square, for some of the places chance puts it: the dots, rows and columns it covers, and how far each dot of a line that does not lean is from the middle of the range. */
function* oneLine(lines, strokes) {
  const small = tuned('brushed', { size: 0.008, strokes: { count: 1, length: [1, 1], spread: 0, ...strokes } });
  small.rules.grain = { dots: 256, tile: 2 };
  for (let seed = 1; seed <= lines; seed += 1) {
    const picture = drawGrain('brushed', small, seed);
    const times = new Uint32Array(256);
    for (const value of picture) times[value] += 1;
    const empty = times.indexOf(Math.max(...times)); // nearly all of the picture
    const line = [...picture.keys()].filter((k) => picture[k] !== empty);
    const next = (k) => (k % 256 === 255 ? k - 255 : k + 1); // round the edge of the picture
    const heights = [];
    for (let k = line.find((one) => !line.some((other) => next(other) === one)); heights.length < line.length; k = next(k)) heights.push(Math.abs(picture[k] - empty));
    yield { dots: line.length, rows: new Set(line.map((k) => Math.floor(k / 256))), columns: new Set(line.map((k) => k % 256)), heights };
  }
}

test('a scratch that reaches the edge of the picture goes on at the other side', () => {
  // 1 mm is 128 of the 256 dots. Wherever chance puts the line, all of it is there, and about
  // half of the lines cross the edge.
  let crossed = 0;
  for (const line of oneLine(40)) {
    assert.deepEqual([line.dots, line.rows.size], [128, 1], 'one line lies in one row');
    if (line.columns.has(0) && line.columns.has(255)) crossed += 1;
  }
  assert.ok(crossed >= 10 && crossed <= 30, `${crossed} of 40 lines cross the edge`);
});

test('a line comes up out of the metal and goes back into it: it has no blunt ends', () => {
  // Along a line of 128 dots the height goes as 4 s (1 − s) × H, with s from 0 to 1. The mean of its
  // square is 8/15 H², so in a picture of 65,536 dots one standard deviation is
  // √(128 × 8/15 / 65,536) H = 0.0323 H, and three of them are 127.5. The first dots, at s = 0.5, 1.5
  // and 2.5 of 128, then lie 20.5, 61.0 and 100.9 from the middle; the fourth is at the end of the range.
  for (const { heights } of oneLine(10)) {
    for (const fromAnEnd of [heights, [...heights].reverse()]) {
      [20.5, 61, 100.9, 127.5].forEach((expected, k) => near(fromAnEnd[k], expected, 1.1, `dot ${k + 1} of the line:`));
    }
  }
});

test('the lines lean by chance, at most half of the spread to either side', () => {
  // A line of 128 dots that leans 20° climbs 128 × sin 20° = 43.8 dots, so it lies in 45 rows at
  // the most; one that leans 10° climbs 22.2. Of so many lines there are always some beyond half.
  let [steepest, crossed] = [0, 0];
  for (const { rows, columns } of oneLine(120, { spread: 40 })) {
    steepest = Math.max(steepest, rows.size);
    // It goes on straight, over the edges at the top and the bottom as well.
    near(Math.hypot(rows.size, columns.size), 128, 2.5, 'the length of a line that leans:');
    if (rows.has(0) && rows.has(255)) crossed += 1;
  }
  assert.ok(steepest <= 45 && steepest > 23, `the steepest line lies in ${steepest} rows`);
  assert.ok(crossed >= 4, `${crossed} lines cross the top or the bottom`);
});

test('the lines are as long as chance makes them, between the two lengths of the library', () => {
  // 0.25 and 1 mm are 32 and 128 dots. Of 40 lines some are near either end.
  const dotsLong = [...oneLine(40, { length: [0.25, 1] })].map((line) => line.dots);
  const [shortest, longest] = [Math.min(...dotsLong), Math.max(...dotsLong)];
  assert.ok(shortest >= 32 && shortest < 48 && longest <= 128 && longest > 112, `from ${shortest} to ${longest} dots`);
});

test('brushed has lines that run one way; ice matte and sandblasted look the same in every direction', () => {
  const ratio = (id) => mean(changes(pictures[id], 'across')) / mean(changes(pictures[id], 'along'));
  assert.ok(ratio('brushed') > 3, `brushed changes ${ratio('brushed')} times as much across the lines as along them`);
  near(ratio('ice-matte'), 1, 0.05, 'ice matte:');
  near(ratio('sandblasted'), 1, 0.05, 'sandblasted:');
  // At a slant too: as alike at 3 dots right and 4 up as at 5 dots right.
  for (const id of ['ice-matte', 'sandblasted']) {
    const straight = likeness(pictures[id], 5, 0);
    for (const [dx, dy] of [[0, 5], [3, 4], [4, -3], [-3, 4]]) near(likeness(pictures[id], dx, dy), straight, 0.05, `${id} at ${dx}, ${dy}:`);
  }
});

test('the grain has the size the library gives it, in millimetres', () => {
  for (const id of ['sandblasted']) {
    // Two dots share nothing once they lie further apart than one grain is wide.
    for (const size of [0.04, 0.08, 0.16]) {
      const picture = drawGrain(id, tuned(id, { size }));
      const width = Math.round((size / tile) * dots);
      near(likeness(picture, width + 1, 0), 0, 0.03, `${size} mm, a grain further:`);
      near(likeness(picture, 0, width + 1), 0, 0.03, `${size} mm, a grain higher:`);
      assert.ok(likeness(picture, Math.floor(width / 4), 0) > 0.5, `${size} mm: a quarter of a grain further is the same grain`);
    }
  }
});

test('the same surface gives the same picture, byte for byte, and each surface its own', () => {
  for (const id of withGrain) assert.equal(Buffer.compare(drawGrain(id, library), pictures[id]), 0, id);
  assert.notEqual(Buffer.compare(pictures['ice-matte'], pictures.sandblasted), 0);
});
