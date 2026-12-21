// The QR code of the share link, for the printed A4 sheet (design document, section 18,
// "QR code", D68): ISO/IEC 18004, Model 2, byte mode, error correction level L. Only whole
// numbers are used: the same text gives the same modules in every engine.

/** Error correction codewords in each block at level L, for versions 1 to 40 (table 9). */
const EC_PER_BLOCK = [
  7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28,
  28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
];

/** Number of blocks the data is spread over at level L, for versions 1 to 40 (table 9). */
const BLOCK_COUNT = [
  1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8,
  8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25,
];

/** The conditions of the eight masks (table 10): a data module at row r, column c changes colour. */
const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => (r * c) % 2 + (r * c) % 3 === 0,
  (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0,
  (r, c) => ((r + c) % 2 + (r * c) % 3) % 2 === 0,
];

/**
 * Makes the QR code of a text.
 * @param {string} text at most 2,953 bytes in UTF-8
 * @param {{ mask?: number }} [options] mask: 0 to 7 to set the mask; without it the one with
 *   the lowest penalty is taken, the lowest number on a tie
 * @returns {{ version: number, size: number, mask: number, modules: Uint8Array }} modules:
 *   size × size, row by row, 1 = dark, without the light margin that belongs round it
 */
export function encodeQr(text, { mask } = {}) {
  if (mask !== undefined && !(Number.isInteger(mask) && mask >= 0 && mask < 8)) {
    throw new RangeError('A mask is a whole number from 0 to 7');
  }
  const bytes = new TextEncoder().encode(text);
  let version = 1;
  while (version <= 40 && bytes.length > byteCapacity(version)) version += 1;
  if (version > 40) throw new RangeError(`A QR code holds 2,953 bytes, this text has ${bytes.length}`);

  const { size, modules, fixed } = drawPatterns(version);
  placeCodewords(size, modules, fixed, interleave(version, dataCodewords(version, bytes)));
  if (mask !== undefined) return { version, size, mask, modules: applyMask(size, modules, fixed, mask) };

  let best = null;
  let lowest = Infinity;
  for (let number = 0; number < 8; number++) {
    const masked = applyMask(size, modules, fixed, number);
    const score = penalty(masked, size);
    if (score < lowest) {
      lowest = score;
      best = { version, size, mask: number, modules: masked };
    }
  }
  return best;
}

// ---- How much goes in ----

/** The rows, and also the columns, of the centres of the alignment patterns. */
function alignmentCentres(version) {
  if (version === 1) return [];
  // The first is at 6 and the last at size − 7. The others count back from the last in equal,
  // even steps; what is left over goes in the first gap. The step is the average gap rounded
  // to an even number, in the way that gives the table of annex E for all 40 versions.
  const count = Math.floor(version / 7) + 2;
  const step = 2 * Math.floor((8 * version + 3 * count + 5) / (4 * count - 4));
  const centres = [6];
  for (let i = count - 2; i >= 0; i--) centres.push(4 * version + 10 - i * step);
  return centres;
}

/** Codewords in the whole symbol: the modules no pattern takes, in eights. */
function codewordCount(version) {
  const size = 17 + 4 * version;
  let free = size * size;
  free -= 3 * 64; // finder patterns with their separators
  free -= 2 * (size - 16); // timing patterns between them
  free -= 2 * 15 + 1; // format information, twice, and the dark module
  if (version >= 2) {
    const perSide = alignmentCentres(version).length;
    free -= 25 * (perSide * perSide - 3); // none on the three finder patterns
    free += 5 * 2 * (perSide - 2); // those on a timing pattern share five modules with it
  }
  if (version >= 7) free -= 2 * 18; // version information, twice
  return Math.floor(free / 8);
}

/** Codewords for data: all but those for error correction. */
const dataCount = (version) => codewordCount(version) - EC_PER_BLOCK[version - 1] * BLOCK_COUNT[version - 1];

/** Bits of the length field in byte mode. */
const lengthBits = (version) => (version < 10 ? 8 : 16);

/** Bytes of text that fit after the mode (4 bits) and the length. */
const byteCapacity = (version) => Math.floor((8 * dataCount(version) - 4 - lengthBits(version)) / 8);

// ---- Codewords ----

/** The text as data codewords: mode, length, bytes, terminator, padding. */
function dataCodewords(version, bytes) {
  const data = new Uint8Array(dataCount(version));
  const head = lengthBits(version) === 8 ? [bytes.length] : [bytes.length >> 8, bytes.length & 255];
  // The mode takes half a codeword, so every byte after it lies across two. The terminator
  // 0000 fills the last half: there is always room for it, and it ends on a whole codeword.
  let at = 0;
  data[0] = 0b0100 << 4; // byte mode
  for (const part of [head, bytes]) {
    for (const byte of part) {
      data[at++] |= byte >> 4;
      data[at] = (byte & 15) << 4;
    }
  }
  at += 1;
  for (let pad = 0xEC; at < data.length; pad ^= 0xEC ^ 0x11) data[at++] = pad;
  return data;
}

/** Product in the field of 256 elements with x^8 + x^4 + x^3 + x^2 + 1. */
function multiply(a, b) {
  let product = 0;
  for (let bit = 7; bit >= 0; bit--) {
    product = (product << 1) ^ ((product >> 7) * 0x11D);
    product ^= ((b >> bit) & 1) * a;
  }
  return product;
}

/**
 * The Reed-Solomon codewords of a block: what is left of data × x^count after division by
 * the generator (x − 1)(x − 2)(x − 4)...
 * @param {ArrayLike<number>} data the data codewords of the block
 * @param {number} count the number of error correction codewords
 * @returns {Uint8Array}
 */
export function errorCorrection(data, count) {
  // The generator without its first term, which is 1; the highest power first.
  const generator = new Uint8Array(count);
  generator[count - 1] = 1;
  let root = 1;
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < count; j++) {
      generator[j] = multiply(generator[j], root) ^ (j + 1 < count ? generator[j + 1] : 0);
    }
    root = multiply(root, 2);
  }
  const rest = new Uint8Array(count);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rest[0];
    rest.copyWithin(0, 1);
    rest[count - 1] = 0;
    for (let j = 0; j < count; j++) rest[j] ^= multiply(generator[j], factor);
  }
  return rest;
}

/** Cuts the data into blocks, adds the error correction, and takes a codeword of each in turn. */
function interleave(version, data) {
  const blockCount = BLOCK_COUNT[version - 1];
  const ecCount = EC_PER_BLOCK[version - 1];
  const shortLength = Math.floor(data.length / blockCount);
  const shorts = blockCount - data.length % blockCount; // the later blocks are one longer
  const blocks = [];
  for (let b = 0, from = 0; b < blockCount; b++) {
    const part = data.subarray(from, from + shortLength + (b < shorts ? 0 : 1));
    blocks.push({ part, ec: errorCorrection(part, ecCount) });
    from += part.length;
  }
  const result = new Uint8Array(codewordCount(version));
  let at = 0;
  for (let i = 0; i <= shortLength; i++) {
    for (const { part } of blocks) if (i < part.length) result[at++] = part[i];
  }
  for (let i = 0; i < ecCount; i++) {
    for (const { ec } of blocks) result[at++] = ec[i];
  }
  return result;
}

// ---- The symbol ----

/** A value followed by its BCH check bits: what is left after division by the generator. */
function withCheckBits(value, generator, checkBits) {
  let rest = value << checkBits;
  while (rest >> checkBits) rest ^= generator << (Math.clz32(generator) - Math.clz32(rest));
  return (value << checkBits) | rest;
}

/** The symbol without data and format information; `fixed` marks what holds no data. */
function drawPatterns(version) {
  const size = 17 + 4 * version;
  const modules = new Uint8Array(size * size);
  const fixed = new Uint8Array(size * size);
  const set = (r, c, dark) => {
    modules[r * size + c] = dark ? 1 : 0;
    fixed[r * size + c] = 1;
  };
  // Timing patterns. The finder patterns are drawn over their ends.
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  // Finder patterns, as rings round the centre: ring 2 is light, and so is ring 4, the
  // separator, as far as it lies in the symbol.
  for (const [row, column] of [[3, 3], [3, size - 4], [size - 4, 3]]) {
    for (let r = Math.max(0, row - 4); r <= Math.min(size - 1, row + 4); r++) {
      for (let c = Math.max(0, column - 4); c <= Math.min(size - 1, column + 4); c++) {
        const ring = Math.max(Math.abs(r - row), Math.abs(c - column));
        set(r, c, ring !== 2 && ring !== 4);
      }
    }
  }
  const centres = alignmentCentres(version);
  const last = size - 7;
  for (const row of centres) {
    for (const column of centres) {
      // Not on the three finder patterns.
      if ((row === 6 && (column === 6 || column === last)) || (row === last && column === 6)) continue;
      for (let r = row - 2; r <= row + 2; r++) {
        for (let c = column - 2; c <= column + 2; c++) {
          set(r, c, Math.max(Math.abs(r - row), Math.abs(c - column)) !== 1);
        }
      }
    }
  }
  if (version >= 7) {
    // x^12 + x^11 + x^10 + x^9 + x^8 + x^5 + x^2 + 1; the lowest bit in the top left corner.
    const bits = withCheckBits(version, 0x1F25, 12);
    for (let i = 0; i < 18; i++) {
      const long = Math.floor(i / 3);
      const short = size - 11 + i % 3;
      set(long, short, (bits >> i) & 1);
      set(short, long, (bits >> i) & 1);
    }
  }
  drawFormat(size, set, 0); // keeps the places; applyMask writes the mask that is used
  return { size, modules, fixed };
}

/** Writes level and mask at both places, and the dark module. */
function drawFormat(size, set, mask) {
  // Level L is 01. x^10 + x^8 + x^5 + x^4 + x^2 + x + 1, and a fixed pattern over the result.
  const bits = withCheckBits((0b01 << 3) | mask, 0x537, 10) ^ 0x5412;
  for (let i = 0; i < 15; i++) {
    const dark = (bits >> i) & 1;
    // Round the top left finder pattern, from the top down and then to the left, past the
    // timing patterns in row 6 and column 6.
    if (i < 8) set(i < 6 ? i : i + 1, 8, dark);
    else set(8, i === 8 ? 7 : 14 - i, dark);
    // Under the top right one, from the right, and then beside the bottom left one, down.
    if (i < 8) set(8, size - 1 - i, dark);
    else set(size - 15 + i, 8, dark);
  }
  set(size - 8, 8, 1); // the dark module
}

/**
 * Writes the codewords, the highest bit first: two columns at a time from the right, up and
 * down in turn. The few modules left over at the end stay light, before the mask.
 */
function placeCodewords(size, modules, fixed, codewords) {
  let bit = 0;
  let up = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5; // the timing column is no part of a pair
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (let c = right; c >= right - 1; c--) {
        const at = r * size + c;
        if (fixed[at] || bit >= 8 * codewords.length) continue;
        modules[at] = (codewords[bit >> 3] >> (7 - (bit & 7))) & 1;
        bit += 1;
      }
    }
    up = !up;
  }
}

/** A copy with the mask over the data and its number in the format information. */
function applyMask(size, modules, fixed, mask) {
  const masked = modules.slice();
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const at = r * size + c;
      if (!fixed[at] && MASKS[mask](r, c)) masked[at] ^= 1;
    }
  }
  drawFormat(size, (r, c, dark) => { masked[r * size + c] = dark; }, mask);
  return masked;
}

/**
 * The penalty of a finished symbol by the four rules of the standard (table 11).
 * @param {Uint8Array} modules size × size, row by row, 1 = dark
 * @param {number} size
 * @returns {number}
 */
export function penalty(modules, size) {
  let score = 0;
  let dark = 0;
  // Rules 1 and 3 look along a line: every row, then every column.
  const scoreLine = (from, step) => {
    let run = 0;
    let colour = -1;
    let seen = 0; // the last 15 modules as bits; it starts light, as outside the symbol
    for (let i = 0; i < size + 4; i++) {
      const module = i < size ? modules[from + i * step] : 0;
      // Rule 3: dark, light, 3 dark, light, dark, with 4 light before it or after it. It
      // counts once, also with light on both sides.
      seen = ((seen << 1) | module) & 0x7FFF;
      if (((seen >> 4) & 0x7F) === 0b1011101 && (seen >> 11 === 0 || (seen & 15) === 0)) score += 40;
      if (i >= size) continue;
      // Rule 1: 3 for five of one colour in a row, and 1 for each one more.
      run = module === colour ? run + 1 : 1;
      colour = module;
      if (run === 5) score += 3;
      else if (run > 5) score += 1;
    }
  };
  for (let i = 0; i < size; i++) {
    scoreLine(i * size, 1);
    scoreLine(i, size);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const at = r * size + c;
      const module = modules[at];
      dark += module;
      // Rule 2: 3 for each square of two by two in one colour; they may overlap.
      if (r > 0 && c > 0 && module === modules[at - 1] && module === modules[at - size]
        && module === modules[at - size - 1]) score += 3;
    }
  }
  // Rule 4: 10 for each whole 5% between the share of dark modules and 50%.
  const total = size * size;
  return score + 10 * Math.floor(Math.abs(20 * dark - 10 * total) / total);
}
