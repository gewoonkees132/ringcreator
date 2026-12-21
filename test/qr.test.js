// The QR code of the share link (design document, section 18, "QR code", D68). The
// expected values come from ISO/IEC 18004 or are worked out here, not taken from the code.
// The reader below shares nothing with the encoder: it has its own tables, its own field
// arithmetic and its own map of the symbol.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomSource } from './helpers/random.js';
import { encodeQr, errorCorrection, penalty } from '../core/qr.js';

// ---- Tables of the standard, level L, versions 1 to 40 ----

/** Characters in byte mode (table 7). */
const CAPACITY = [
  17, 32, 53, 78, 106, 134, 154, 192, 230, 271, 321, 367, 425, 458, 520, 586, 644, 718, 792, 858,
  929, 1003, 1091, 1171, 1273, 1367, 1465, 1528, 1628, 1732, 1840, 1952, 2068, 2188, 2303, 2431, 2563, 2699, 2809, 2953,
];

/** All codewords of the symbol, data and error correction together (table 1). */
const CODEWORDS = [
  26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655, 733, 815, 901, 991, 1085,
  1156, 1258, 1364, 1474, 1588, 1706, 1828, 1921, 2051, 2185, 2323, 2465, 2611, 2761, 2876, 3034, 3196, 3362, 3532, 3706,
];

/** Blocks (table 9): number of blocks, data codewords in each, then the longer blocks. */
const BLOCKS = [
  [1, 19], [1, 34], [1, 55], [1, 80], [1, 108], [2, 68], [2, 78], [2, 97], [2, 116], [2, 68, 2, 69],
  [4, 81], [2, 92, 2, 93], [4, 107], [3, 115, 1, 116], [5, 87, 1, 88], [5, 98, 1, 99], [1, 107, 5, 108],
  [5, 120, 1, 121], [3, 113, 4, 114], [3, 107, 5, 108], [4, 116, 4, 117], [2, 111, 7, 112], [4, 121, 5, 122],
  [6, 117, 4, 118], [8, 106, 4, 107], [10, 114, 2, 115], [8, 122, 4, 123], [3, 117, 10, 118], [7, 116, 7, 117],
  [5, 115, 10, 116], [13, 115, 3, 116], [17, 115], [17, 115, 1, 116], [13, 115, 6, 116], [12, 121, 7, 122],
  [6, 121, 14, 122], [17, 122, 4, 123], [4, 122, 18, 123], [20, 117, 4, 118], [19, 118, 6, 119],
];

/** Rows and columns of the centres of the alignment patterns (annex E). */
const ALIGNMENT = [
  [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62],
  [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90],
  [6, 28, 50, 72, 94], [6, 26, 50, 74, 98], [6, 30, 54, 78, 102], [6, 28, 54, 80, 106], [6, 32, 58, 84, 110],
  [6, 30, 58, 86, 114], [6, 34, 62, 90, 118],
  [6, 26, 50, 74, 98, 122], [6, 30, 54, 78, 102, 126], [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134],
  [6, 34, 60, 86, 112, 138], [6, 30, 58, 86, 114, 142], [6, 34, 62, 90, 118, 146],
  [6, 30, 54, 78, 102, 126, 150], [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158],
  [6, 32, 58, 84, 110, 136, 162], [6, 26, 54, 82, 110, 138, 166], [6, 30, 58, 86, 114, 142, 170],
];

/** Format information for level L with masks 0 to 7, masked (annex C). */
const FORMATS = [
  '111011111000100', '111001011110011', '111110110101010', '111100010011101',
  '110011000101111', '110001100011000', '110110001000001', '110100101110110',
];

/** Version information for versions 7 to 40 (annex D). */
const VERSIONS = [
  0x07C94, 0x085BC, 0x09A99, 0x0A4D3, 0x0BBF6, 0x0C762, 0x0D847, 0x0E60D, 0x0F928, 0x10B78, 0x1145D, 0x12A17,
  0x13532, 0x149A6, 0x15683, 0x168C9, 0x177EC, 0x18EC4, 0x191E1, 0x1AFAB, 0x1B08E, 0x1CC1A, 0x1D33F, 0x1ED75,
  0x1F250, 0x209D5, 0x216F0, 0x228BA, 0x2379F, 0x24B0B, 0x2542E, 0x26A64, 0x27541, 0x28C69,
];

/** Modules left over after the last codeword (table 1). */
function remainderBits(version) {
  if (version >= 2 && version <= 6) return 7;
  if (version >= 14 && version <= 20) return 3;
  if (version >= 21 && version <= 27) return 4;
  if (version >= 28 && version <= 34) return 3;
  return 0;
}

/** The mask conditions (table 10): i is the row, j the column. */
const MASKS = [
  (i, j) => (i + j) % 2 === 0,
  (i) => i % 2 === 0,
  (i, j) => j % 3 === 0,
  (i, j) => (i + j) % 3 === 0,
  (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
  (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0,
  (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0,
  (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2 === 0,
];

// ---- The independent reader ----

/** The rows of the symbol as strings of 0 and 1. */
function rowsOf({ size, modules }) {
  const rows = [];
  for (let r = 0; r < size; r++) rows.push(modules.subarray(r * size, (r + 1) * size).join(''));
  return rows;
}

/** The modules at a list of [row, column], as a string. */
const bitsAt = (rows, places) => places.map(([r, c]) => rows[r][c]).join('');

/** Both copies of the format information, most significant bit first (figure 25). */
function readFormats(rows) {
  const n = rows.length;
  const first = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  const second = [[n - 1, 8], [n - 2, 8], [n - 3, 8], [n - 4, 8], [n - 5, 8], [n - 6, 8], [n - 7, 8],
    [8, n - 8], [8, n - 7], [8, n - 6], [8, n - 5], [8, n - 4], [8, n - 3], [8, n - 2], [8, n - 1]];
  return [bitsAt(rows, first), bitsAt(rows, second)];
}

/** Both copies of the version information, most significant bit first (figures 26, 27). */
function readVersions(rows) {
  const n = rows.length;
  const topRight = [];
  for (let r = 5; r >= 0; r--) for (let c = n - 9; c >= n - 11; c--) topRight.push([r, c]);
  return [bitsAt(rows, topRight), bitsAt(rows, topRight.map(([r, c]) => [c, r]))];
}

/** Whether a module holds no data: worked out from the figures of the standard. */
function isFunction(version, r, c) {
  const n = 17 + 4 * version;
  if (r <= 8 && c <= 8) return true; // finder, separator, format information
  if (r <= 8 && c >= n - 8) return true;
  if (r >= n - 8 && c <= 8) return true;
  if (r === 6 || c === 6) return true;
  if (version >= 7 && ((r <= 5 && c >= n - 11) || (c <= 5 && r >= n - 11))) return true;
  const near = (x) => ALIGNMENT[version - 1].find((centre) => Math.abs(centre - x) <= 2);
  const row = near(r);
  const column = near(c);
  if (row === undefined || column === undefined) return false;
  const last = n - 7;
  return !((row === 6 && column === 6) || (row === 6 && column === last) || (row === last && column === 6));
}

/** Product in the field of 256 elements, x^8 + x^4 + x^3 + x^2 + 1: bit by bit, no tables. */
function times(a, b) {
  let product = 0;
  for (let bit = 0; bit < 8; bit++) {
    if ((b >> bit) & 1) product ^= a << bit;
  }
  for (let bit = 14; bit >= 8; bit--) {
    if ((product >> bit) & 1) product ^= 0b100011101 << (bit - 8);
  }
  return product;
}

/** The codeword polynomial at 2^0, 2^1, ...: all zero when the block is without error. */
function syndromes(block, count) {
  const values = [];
  let root = 1;
  for (let i = 0; i < count; i++) {
    values.push(block.reduce((sum, codeword) => times(sum, root) ^ codeword, 0));
    root = times(root, 2);
  }
  return values;
}

/** Reads a symbol back, and fails when anything in it is not as the standard says. */
function read(symbol) {
  const rows = rowsOf(symbol);
  const n = rows.length;
  const version = (n - 17) / 4;
  if (version >= 7) {
    for (const bits of readVersions(rows)) assert.equal(parseInt(bits, 2), VERSIONS[version - 7], 'version information');
  }
  const [format, again] = readFormats(rows);
  assert.equal(format, again, 'the two copies of the format information');
  const mask = FORMATS.indexOf(format);
  assert.ok(mask >= 0, `format information ${format}`);

  // The zigzag: two columns at a time from the right, up and down in turn, past column 6.
  let bits = '';
  let up = true;
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < n; k++) {
      const r = up ? n - 1 - k : k;
      for (const c of [right, right - 1]) {
        if (!isFunction(version, r, c)) bits += Number(rows[r][c]) ^ Number(MASKS[mask](r, c));
      }
    }
    up = !up;
  }
  const total = CODEWORDS[version - 1];
  assert.equal(bits.length, 8 * total + remainderBits(version), 'number of data modules');
  assert.match(bits.slice(8 * total), /^0*$/, 'remainder bits');
  const stream = Array.from({ length: total }, (_, i) => parseInt(bits.slice(8 * i, 8 * i + 8), 2));

  // Undo the interleaving: the k-th data codeword of every block that has one, in turn.
  const [shorts, shortLength, longs = 0, longLength = 0] = BLOCKS[version - 1];
  const lengths = [...Array(shorts).fill(shortLength), ...Array(longs).fill(longLength)];
  const dataCount = lengths.reduce((a, b) => a + b);
  const ecCount = (total - dataCount) / lengths.length;
  const blocks = lengths.map(() => []);
  let at = 0;
  for (let k = 0; k < Math.max(shortLength, longLength); k++) {
    for (let b = 0; b < blocks.length; b++) if (k < lengths[b]) blocks[b].push(stream[at++]);
  }
  const data = blocks.flat();
  for (let k = 0; k < ecCount; k++) for (const block of blocks) block.push(stream[at++]);
  assert.equal(at, total);
  for (const block of blocks) {
    assert.ok(syndromes(block, ecCount).every((value) => value === 0), 'a block is not a Reed-Solomon codeword');
  }

  // The segment: byte mode, length, bytes, terminator, then EC and 11 in turn.
  const content = data.map((codeword) => codeword.toString(2).padStart(8, '0')).join('');
  assert.equal(content.slice(0, 4), '0100', 'byte mode');
  const start = version < 10 ? 12 : 20;
  const length = parseInt(content.slice(4, start), 2);
  const end = start + 8 * length;
  const bytes = Uint8Array.from({ length }, (_, i) => parseInt(content.slice(start + 8 * i, start + 8 * i + 8), 2));
  assert.equal(content.slice(end, end + 4), '0000', 'terminator');
  data.slice((end + 4) / 8).forEach((pad, i) => assert.equal(pad, i % 2 === 0 ? 0xEC : 0x11, 'pad bytes'));
  return { version, mask, data, text: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) };
}

// ---- The penalty, written a second time ----

/** The four rules (table 11) on strings, where the encoder counts on the modules. */
function scoreOf(rows) {
  const n = rows.length;
  const columns = rows.map((_, c) => rows.map((row) => row[c]).join(''));
  let score = 0;
  for (const line of [...rows, ...columns]) {
    // Rule 1: a run of five gives 3, each module more gives 1.
    for (const [run] of line.matchAll(/0{5,}|1{5,}/g)) score += run.length - 2;
    // Rule 3: outside the symbol it is light. The look-ahead finds patterns that overlap.
    const wide = `0000${line}0000`;
    score += 40 * [...wide.matchAll(/(?=(?<=0000)1011101|1011101(?=0000))/g)].length;
  }
  // Rule 2: every square of two by two in one colour, overlapping ones too.
  for (let r = 1; r < n; r++) {
    for (let c = 1; c < n; c++) {
      const square = rows[r - 1].slice(c - 1, c + 1) + rows[r].slice(c - 1, c + 1);
      if (square === '0000' || square === '1111') score += 3;
    }
  }
  // Rule 4: 10 for every whole 5% that the share of dark modules lies from 50%.
  const dark = rows.join('').replaceAll('0', '').length;
  for (let k = 1; Math.abs(100 * dark - 50 * n * n) >= 5 * k * n * n; k++) score += 10;
  return score;
}

// ---- Texts ----

const BASE64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const letters = (random, count) => Array.from({ length: count }, () => random.pick(BASE64URL)).join('');

/** A text of exactly so many bytes in UTF-8, with characters of one to four bytes. */
function mixedText(random, bytes) {
  let text = '';
  for (let left = bytes; left > 0;) {
    const size = 1 + random.below(Math.min(4, left));
    text += ['', random.pick(BASE64URL), random.pick('éëßΩж'), random.pick('€漢字ﬁ'), '💍'][size];
    left -= size;
  }
  return text;
}

// ---- Tests ----

test('the tables of the standard above agree with each other', () => {
  for (let v = 1; v <= 40; v++) {
    const [shorts, shortLength, longs = 0, longLength = 0] = BLOCKS[v - 1];
    const data = shorts * shortLength + longs * longLength;
    // Mode and length take 12 bits, or 20 from version 10: with the text in whole bytes, 2 or 3.
    assert.equal(data - (v < 10 ? 2 : 3), CAPACITY[v - 1], `version ${v}`);
    assert.equal((CODEWORDS[v - 1] - data) % (shorts + longs), 0, `version ${v}`);
  }
});

test('error correction codewords: the worked example of the standard (01234567 in 1-M)', () => {
  const data = [0x10, 0x20, 0x0C, 0x56, 0x61, 0x80, 0xEC, 0x11, 0xEC, 0x11, 0xEC, 0x11, 0xEC, 0x11, 0xEC, 0x11];
  assert.deepEqual([...errorCorrection(data, 10)], [0xA5, 0x24, 0xD4, 0xC1, 0xED, 0x36, 0xC7, 0x87, 0x2C, 0x55]);
});

test('format information: level L with each mask, at both places', () => {
  for (const text of ['A', 'A'.repeat(200)]) {
    for (let mask = 0; mask < 8; mask++) {
      const symbol = encodeQr(text, { mask });
      assert.equal(symbol.mask, mask);
      assert.deepEqual(readFormats(rowsOf(symbol)), [FORMATS[mask], FORMATS[mask]], `mask ${mask}`);
    }
  }
});

test('version information: versions 7 to 40, at both places', () => {
  assert.deepEqual(readVersions(rowsOf(encodeQr('A'.repeat(154), { mask: 0 }))), ['000111110010010100', '000111110010010100']);
  for (let v = 7; v <= 40; v++) {
    const bits = VERSIONS[v - 7].toString(2).padStart(18, '0');
    assert.deepEqual(readVersions(rowsOf(encodeQr('A'.repeat(CAPACITY[v - 1]), { mask: 0 }))), [bits, bits], `version ${v}`);
  }
});

test('the smallest version that holds the text, at every border', () => {
  for (const [bytes, version] of [[0, 1], [17, 1], [18, 2], [230, 9], [231, 10], [271, 10], [272, 11], [321, 11],
    [322, 12], [458, 14], [459, 15], [520, 15], [521, 16], [2809, 39], [2810, 40], [2953, 40]]) {
    const symbol = encodeQr('x'.repeat(bytes), { mask: 0 });
    assert.equal(symbol.version, version, `${bytes} bytes`);
    assert.equal(symbol.size, 17 + 4 * version);
  }
  for (let v = 1; v < 40; v++) {
    assert.equal(encodeQr('x'.repeat(CAPACITY[v - 1]), { mask: 0 }).version, v);
    assert.equal(encodeQr('x'.repeat(CAPACITY[v - 1] + 1), { mask: 0 }).version, v + 1);
  }
  // Bytes count, not characters: é takes two.
  assert.equal(encodeQr('é'.repeat(8) + 'x').version, 1);
  assert.equal(encodeQr('é'.repeat(9)).version, 2);
});

test('a text that does not fit version 40, or a mask that does not exist, is refused', () => {
  assert.throws(() => encodeQr('x'.repeat(2954)), RangeError);
  assert.throws(() => encodeQr('é'.repeat(1477)), RangeError); // 2,954 bytes
  for (const mask of [-1, 8, 1.5, '3', null]) assert.throws(() => encodeQr('x', { mask }), RangeError);
});

test('the result: a Uint8Array of zeros and ones, the same every time', () => {
  const symbol = encodeQr('https://example.org/');
  assert.deepEqual(Object.keys(symbol), ['version', 'size', 'mask', 'modules']);
  assert.ok(symbol.modules instanceof Uint8Array);
  assert.equal(symbol.modules.length, symbol.size * symbol.size);
  assert.ok(symbol.modules.every((module) => module === 0 || module === 1));
  assert.deepEqual(encodeQr('https://example.org/'), symbol);
});

test('finder, separator, timing and alignment patterns and the dark module', () => {
  const FINDER = ['1111111', '1000001', '1011101', '1011101', '1011101', '1000001', '1111111'];
  const SQUARE = ['11111', '10001', '10101', '10001', '11111'];
  // Version 1 has no alignment pattern, 2 has one, 7 has version information too. The rest
  // are the ones where a rule for the alignment positions is easily wrong.
  for (const version of [1, 2, 7, 14, 32, 36, 37, 38, 39, 40]) {
    const label = `version ${version}`;
    const rows = rowsOf(encodeQr('A'.repeat(CAPACITY[version - 1]), { mask: 1 }));
    const n = 17 + 4 * version;
    const part = (r, c, height, width) => rows.slice(r, r + height).map((row) => row.slice(c, c + width));
    // Each finder with its light separator, on the sides that face the symbol.
    assert.deepEqual(part(0, 0, 8, 8), [...FINDER.map((row) => `${row}0`), '00000000'], label);
    assert.deepEqual(part(0, n - 8, 8, 8), [...FINDER.map((row) => `0${row}`), '00000000'], label);
    assert.deepEqual(part(n - 8, 0, 8, 8), ['00000000', ...FINDER.map((row) => `${row}0`)], label);
    for (let i = 8; i <= n - 9; i++) {
      const colour = i % 2 === 0 ? '1' : '0';
      assert.equal(rows[6][i], colour, `${label}: timing row at ${i}`);
      assert.equal(rows[i][6], colour, `${label}: timing column at ${i}`);
    }
    assert.equal(rows[n - 8][8], '1', `${label}: the dark module`);
    const centres = ALIGNMENT[version - 1];
    const last = n - 7;
    let count = 0;
    for (const r of centres) {
      for (const c of centres) {
        if ((r === 6 && c === 6) || (r === 6 && c === last) || (r === last && c === 6)) continue;
        assert.deepEqual(part(r - 2, c - 2, 5, 5), SQUARE, `${label}: alignment pattern at ${r}, ${c}`);
        count += 1;
      }
    }
    assert.equal(count, { 1: 0, 2: 1, 7: 6, 14: 13 }[version] ?? (version < 35 ? 33 : 46), label);
  }
});

test('the data codewords of a short text, worked out by hand', () => {
  // 0100 (bytes), 00000010 (two), 01001000 (H), 01101001 (i), 0000 (end):
  // 0100 0000 | 0010 0100 | 1000 0110 | 1001 0000, then EC and 11 up to 19 codewords.
  const { data, version } = read(encodeQr('Hi'));
  assert.equal(version, 1);
  assert.deepEqual(data, [0x40, 0x24, 0x86, 0x90, 0xEC, 0x11, 0xEC, 0x11, 0xEC, 0x11, 0xEC, 0x11, 0xEC, 0x11, 0xEC,
    0x11, 0xEC, 0x11, 0xEC]);
});

test('every version gives its text back', () => {
  const random = randomSource(68);
  for (let version = 1; version <= 40; version++) {
    const most = CAPACITY[version - 1];
    const least = version === 1 ? 0 : CAPACITY[version - 2] + 1;
    // Full, one short of full, as empty as the version gets, and something in between.
    for (const bytes of [most, most - 1, least, least + random.below(most - least + 1)]) {
      const text = mixedText(random, bytes);
      const symbol = encodeQr(text);
      const back = read(symbol);
      assert.equal(back.text, text, `version ${version}, ${bytes} bytes`);
      assert.equal(back.version, version, `${bytes} bytes`);
      assert.equal(symbol.version, version);
      assert.equal(symbol.mask, back.mask);
    }
  }
});

test('each of the eight masks gives the text back', () => {
  const text = letters(randomSource(8), 300);
  for (let mask = 0; mask < 8; mask++) {
    const back = read(encodeQr(text, { mask }));
    assert.equal(back.mask, mask);
    assert.equal(back.text, text);
  }
});

test('a share link gives itself back', () => {
  const random = randomSource(18);
  // 43 characters in front: 313 bytes go in version 11 (321), 503 in version 15 (520).
  const front = 'https://ringcreator.example.workers.dev/#z.';
  assert.equal(front.length, 43);
  for (const [count, version] of [[270, 11], [460, 15]]) {
    for (let i = 0; i < 5; i++) {
      const link = front + letters(random, count);
      const back = read(encodeQr(link));
      assert.equal(back.text, link);
      assert.equal(back.version, version);
    }
  }
});

test('the penalty of two small squares, worked out by hand', () => {
  const both = (rows) => [penalty(Uint8Array.from(rows.join(''), Number), rows.length), scoreOf(rows)];
  const LIGHT = '0000000';
  // All light, 7 by 7. Rule 1: 14 lines of 7, each 3 + 2 = 70. Rule 2: 36 squares × 3 = 108.
  // Rule 3: nothing. Rule 4: 0% dark, ten steps of 5% from 50% = 100.
  assert.deepEqual(both(Array(7).fill(LIGHT)), [278, 278]);
  // The finder's 1:1:3:1:1 across the whole top row. Rule 1: 6 light rows × 5, 5 columns with
  // 6 light × 4, 2 columns with 7 light × 5 = 60. Rule 2: 5 × 6 squares × 3 = 90. Rule 3: light
  // outside the symbol on both sides, one pattern = 40. Rule 4: 5 of 49 is 10.2%, 39.8 from
  // 50, seven whole steps = 70.
  assert.deepEqual(both(['1011101', ...Array(6).fill(LIGHT)]), [260, 260]);
  // The same down the first column: rows and columns count alike.
  assert.deepEqual(both(['1', '0', '1', '1', '1', '0', '1'].map((first) => `${first}000000`)), [260, 260]);
});

test('the mask has the lowest penalty of the eight, the lowest number on a tie', () => {
  const random = randomSource(3);
  const chosen = new Set();
  let ties = 0;
  const texts = Array.from({ length: 400 }, () => letters(random, 1 + random.below(60)));
  for (let version = 5; version <= 40; version += 5) texts.push(letters(random, CAPACITY[version - 1]));
  for (const text of texts) {
    const scores = [0, 1, 2, 3, 4, 5, 6, 7].map((mask) => {
      const symbol = encodeQr(text, { mask });
      const score = scoreOf(rowsOf(symbol));
      assert.equal(penalty(symbol.modules, symbol.size), score, `mask ${mask} of ${text}`);
      return score;
    });
    const lowest = Math.min(...scores);
    const symbol = encodeQr(text);
    assert.equal(symbol.mask, scores.indexOf(lowest), `${text}: ${scores}`);
    assert.deepEqual(symbol, encodeQr(text, { mask: symbol.mask }));
    chosen.add(symbol.mask);
    if (scores.indexOf(lowest) !== scores.lastIndexOf(lowest)) ties += 1;
  }
  assert.equal(chosen.size, 8, 'the texts together reach every mask');
  assert.ok(ties > 0, 'a tie occurs among the texts');
});
