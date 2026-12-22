// The grain of a surface: a height picture that is laid over the metal and repeats (design
// document, section 34). It is for the screen only, no file has it. The numbers of each
// surface are in library/finishes.json, those they share in library/rules.json.

import { findFinish } from './library.js';
import { PI, dcos, dsin } from './math.js';

const REACH = 3; // how many standard deviations lie between the middle and either end of the range

/** Numbers from 0 to 1 that look like chance and are the same every time: mulberry32, in whole numbers only. */
function chance(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Adds up strokes, each from nothing to its own height and back. What leaves the picture on one side comes in on the other. */
function addStrokes(heights, dots, perMm, { count, length: [shortest, longest], spread }, next) {
  // A stroke goes by one dot at a time, so it is never further out than that.
  const inside = (place) => (place >= dots ? place - dots : place < 0 ? (place + dots) % dots : place);
  for (let stroke = 0; stroke < count; stroke += 1) {
    const angle = ((next() - 0.5) * spread * PI) / 180;
    const [cos, sin] = [dcos(angle), dsin(angle)];
    const steps = Math.max(1, Math.round((shortest + next() * (longest - shortest)) * perMm));
    let [x, y] = [next() * dots, next() * dots];
    const height = next() - 0.5;
    for (let step = 0; step < steps; step += 1) {
      const share = (step + 0.5) / steps;
      heights[Math.floor(y) * dots + Math.floor(x)] += height * 4 * share * (1 - share);
      x = inside(x + cos);
      y = inside(y + sin);
    }
  }
}

/** Turns every dot into a soft one, `width` dots across. It works along the rows and turns the picture over; the second time does the columns and turns it back. */
function soften(heights, dots, width) {
  const reach = Math.ceil(width / 2) - 1;
  if (reach < 1) return heights;
  const weights = Float64Array.from({ length: 2 * reach + 1 }, (_, k) => {
    const share = (k - reach) / (width / 2);
    return (1 - share * share) * (1 - share * share);
  });
  const line = new Float64Array(dots + 2 * reach); // a row, with the other side of the picture at both ends
  let from = heights;
  for (let pass = 0; pass < 2; pass += 1) {
    const to = new Float32Array(from.length);
    for (let row = 0; row < dots; row += 1) {
      const own = from.subarray(row * dots, (row + 1) * dots);
      line.set(own.subarray(dots - reach));
      line.set(own, reach);
      line.set(own.subarray(0, reach), reach + dots);
      for (let x = 0; x < dots; x += 1) {
        let sum = 0;
        for (let k = 0; k < weights.length; k += 1) sum += line[x + k] * weights[k];
        to[x * dots + row] = sum;
      }
    }
    from = to;
  }
  return from;
}

/** The heights as bytes that use the whole range. They go as far up as down, so what no stroke has touched is the middle of it. */
function toBytes(heights) {
  let squares = 0;
  for (let dot = 0; dot < heights.length; dot += 1) squares += heights[dot] * heights[dot];
  const scale = 127.5 / (REACH * Math.sqrt(squares / heights.length));
  const bytes = new Uint8ClampedArray(heights.length); // it rounds, and ends at 0 and 255 by itself
  for (let dot = 0; dot < heights.length; dot += 1) bytes[dot] = 127.5 + heights[dot] * scale;
  return new Uint8Array(bytes.buffer);
}

/**
 * Draws the grain of a surface.
 * @param {string} id the surface; it throws for one without a grain
 * @param {number} [seed] another number gives another picture of the same kind
 * @returns {Uint8Array} the heights, row by row, from 0 (deep) to 255 (high). The picture is
 *   `rules.grain.dots` dots in square, covers `rules.grain.tile` millimetres in square and
 *   repeats without a seam. Lines that run one way run along the rows
 */
export function drawGrain(id, library, seed = 1) {
  const grain = findFinish(library, id)?.grain;
  if (!grain) throw new RangeError(`A surface without a grain: ${id}`);
  const { dots, tile } = library.rules.grain;
  const next = chance(seed);
  const heights = new Float32Array(dots * dots);
  if (grain.strokes) addStrokes(heights, dots, dots / tile, grain.strokes, next);
  else for (let dot = 0; dot < heights.length; dot += 1) heights[dot] = next() - 0.5;
  return toBytes(soften(heights, dots, (grain.size * dots) / tile));
}
