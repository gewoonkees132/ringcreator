// Ring sizes: the design stores an inside diameter in millimetres; this module shows it
// in the four systems (Dutch, EU, US, UK) and reads it back (design document, section 5).
// Every number comes from library.sizes. Pure functions.

import { PI } from './math.js';

const HALF = '½';
const QUARTERS = ['', '¼', '½', '¾'];

const roundHalfUp = (x) => Math.floor(x + 0.5);
const round2 = (d) => Math.round(d * 100) / 100;

function systemOf(systemId, library) {
  const system = library.sizes.systems.find((s) => s.id === systemId);
  if (!system) throw new RangeError(`Unknown size system: ${systemId}`);
  return system;
}

const clamp = (d, library) => Math.min(library.sizes.diameter.max, Math.max(library.sizes.diameter.min, d));

/** The UK scale as a list of labels: index = step k (A = 0, A½ = 1 ... Z½ = last). */
function ukScale(system) {
  const scale = [];
  for (const letter of system.letters) {
    scale.push(letter);
    if (!system.noHalf.includes(letter)) scale.push(letter + HALF);
  }
  return scale;
}

const ukStepOf = (d, system) => roundHalfUp((d / system.inch - system.zero) / system.perStep);
const ukDiameter = (k, system) => round2((system.zero + k * system.perStep) * system.inch);
const usSizeOf = (d, system) => roundHalfUp(((d / system.inch - system.zero) / system.perSize) / system.step) * system.step;
const usDiameter = (size, system) => round2((size * system.perSize + system.zero) * system.inch);

function nlText(grid) {
  const two = grid.toFixed(2);
  return (two.endsWith('0') ? grid.toFixed(1) : two).replace('.', ',');
}

function usText(size) {
  const quarters = roundHalfUp(size * 4);
  const whole = Math.floor(quarters / 4);
  return `${whole}${QUARTERS[quarters - whole * 4]}`;
}

/** Nearest quarter millimetre (a tie goes up), kept within the range. */
export function snapToGrid(diameter, library) {
  const grid = library.sizes.diameter.grid;
  return clamp(roundHalfUp(diameter / grid) * grid, library);
}

/**
 * The diameter as a file carries it, in its name or in raised digits: with at least one decimal
 * and always a decimal point, "17.5", "20.0", "18.14". Words on the screen are core/describe.js's.
 */
export const sizeInFile = (diameter) => (Number.isInteger(diameter) ? `${diameter}.0` : String(diameter));

/** The circumference in millimetres, not rounded. */
export function circumference(diameter) {
  return PI * diameter;
}

/** The average diameter for ring 0 (A) or ring 1 (B). */
export function averageSize(ringIndex, library) {
  return library.sizes.average[ringIndex];
}

/**
 * The size as shown in a system, without the system's name.
 * @returns {{ text: string, over: boolean }} over is true for a UK size past Z½
 */
export function sizeIn(diameter, systemId, library) {
  const system = systemOf(systemId, library);
  switch (system.kind) {
    case 'diameter':
      return { text: nlText(roundHalfUp(diameter / system.step) * system.step), over: false };
    case 'circumference':
      return { text: String(roundHalfUp(circumference(diameter) / system.step) * system.step), over: false };
    case 'scale':
      return { text: usText(usSizeOf(diameter, system)), over: false };
    default: {
      const scale = ukScale(system);
      const k = Math.max(0, ukStepOf(diameter, system));
      return k >= scale.length ? { text: scale[scale.length - 1], over: k > scale.length - 1 } : { text: scale[k], over: false };
    }
  }
}

function withNote(diameter, library) {
  const { min, max } = library.sizes.diameter;
  if (diameter < min) return { diameter: min, note: 'size-min' };
  if (diameter > max) return { diameter: max, note: 'size-max' };
  return { diameter, note: null };
}

const NUMBER = /^(\d+(?:[.,]\d*)?|[.,]\d+)$/;
const readNumber = (text) => Number(text.replace(',', '.'));

/**
 * Reads a typed size in a system.
 * @returns {{ diameter: number, note: null | 'size-min' | 'size-max' } | null} null when the text is no size
 */
export function parseSize(text, systemId, library) {
  const system = systemOf(systemId, library);
  const t = String(text).trim();
  if (t === '') return null;
  let diameter;
  if (system.kind === 'diameter' || system.kind === 'circumference') {
    if (!NUMBER.test(t)) return null;
    const n = readNumber(t);
    if (!Number.isFinite(n)) return null;
    diameter = system.kind === 'diameter'
      ? roundHalfUp(n / library.sizes.diameter.grid) * library.sizes.diameter.grid
      : round2(n / PI);
  } else if (system.kind === 'scale') {
    let n;
    const fraction = /^(\d*)\s*(?:([¼½¾])|(\d)\/(\d))$/.exec(t);
    if (NUMBER.test(t)) n = readNumber(t);
    else if (fraction) {
      const whole = fraction[1] === '' ? 0 : Number(fraction[1]);
      let part;
      if (fraction[2]) part = QUARTERS.indexOf(fraction[2]) / 4;
      else if (fraction[3] + '/' + fraction[4] === '1/4') part = 0.25;
      else if (fraction[3] + '/' + fraction[4] === '1/2') part = 0.5;
      else if (fraction[3] + '/' + fraction[4] === '3/4') part = 0.75;
      else return null;
      if (fraction[1] === '' && fraction[2] === undefined) return null; // a bare "1/2"
      n = whole + part;
    } else return null;
    if (!Number.isFinite(n)) return null;
    diameter = usDiameter(n, system);
  } else {
    const m = /^([A-Za-z])\s*(½|1\/2|\.5)?$/.exec(t);
    if (!m) return null;
    let letter = m[1].toUpperCase();
    let half = m[2] !== undefined;
    const L = system.letters.indexOf(letter);
    if (L < 0) return null;
    if (half && system.noHalf.includes(letter)) { // no I½ or Y½: the next size up
      letter = system.letters[L + 1];
      half = false;
    }
    const k = ukScale(system).indexOf(half ? letter + HALF : letter);
    diameter = ukDiameter(k, system);
  }
  return withNote(diameter, library);
}

/**
 * The diameter of the next size down (-1) or up (+1) in a system, for the − and + buttons.
 * Starts from the size shown for the diameter, so one press changes the number on screen
 * by one size. Dutch moves on the 0.25 mm grid; the other systems give the exact diameter
 * of the new size, rounded to 0.01 mm. The result stays within the range.
 */
export function stepSize(diameter, systemId, direction, library) {
  const system = systemOf(systemId, library);
  const dir = direction < 0 ? -1 : 1;
  let next;
  if (system.kind === 'diameter') {
    next = (roundHalfUp(diameter / system.step) + dir) * system.step;
  } else if (system.kind === 'circumference') {
    const shown = roundHalfUp(circumference(diameter) / system.step) * system.step;
    next = round2((shown + dir * system.step) / PI);
  } else if (system.kind === 'scale') {
    next = usDiameter(usSizeOf(diameter, system) + dir * system.step, system);
  } else {
    const last = ukScale(system).length - 1;
    const k = ukStepOf(diameter, system);
    // Over Z½ there is no larger size to go to: + leaves the ring as it is, − goes to Z½.
    if (k > last) next = dir > 0 ? diameter : ukDiameter(last, system);
    else next = ukDiameter(Math.min(last, Math.max(0, k + dir)), system);
  }
  return clamp(next, library);
}

/**
 * The exact diameter of the size a system shows for a diameter: what "Use this size" stores.
 * EU 55 is 17.51 mm, also where the ring was 17.5 mm before. Over Z½ there is no UK size, so
 * the diameter stays.
 */
export function sizeAsShown(diameter, systemId, library) {
  const { text, over } = sizeIn(diameter, systemId, library);
  return over ? diameter : parseSize(text, systemId, library).diameter;
}

/**
 * Two readings of a ruler across the inside of a ring: their mean on the 0.25 mm grid.
 * @returns {{ diameter: number, note: null | 'size-min' | 'size-max', differ: boolean }}
 *   `differ` is true when the two are so far apart that the ring has to be measured again;
 *   the note tells that the mean lies beyond the range
 */
export function meanOfReadings(first, second, library) {
  // In whole hundredths, so that 18.1 and 17.1 are exactly 1 mm apart.
  const [a, b] = [Math.round(first * 100), Math.round(second * 100)];
  const mean = (a + b) / 200;
  return {
    diameter: snapToGrid(mean, library),
    note: withNote(mean, library).note,
    differ: Math.abs(a - b) > library.sizes.ruler.differ * 100,
  };
}

/** The sizes on the printed sheet, as inside diameters. */
export function printedSizes(library) {
  const { from, to, step } = library.sizes.print;
  return Array.from({ length: Math.round((to - from) / step) + 1 }, (_, k) => from + k * step);
}

/** The scale of the paper strip: every printed size with its distance from the slot, π × d. */
export function stripMarks(library) {
  return printedSizes(library).map((diameter) => ({ diameter, at: circumference(diameter) }));
}

/**
 * The system id for a browser language tag, compared without regard to case.
 */
export function systemForLanguage(languageTag, library) {
  const wanted = String(languageTag ?? '').toLowerCase();
  for (const [tag, id] of Object.entries(library.sizes.systemByLanguage)) {
    if (tag.toLowerCase() === wanted) return id;
  }
  return library.sizes.defaultSystem;
}
