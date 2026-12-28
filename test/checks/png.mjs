// Reads and writes the pictures of Chrome with nothing but Node: PNG with 8 bits a colour, not interlaced.

import { deflateSync, inflateSync } from 'node:zlib';

const MARK = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** @returns {{width: number, height: number, pixels: Uint8Array}} three bytes a pixel, without what shines through */
export function readPng(file) {
  if (!file.subarray(0, 8).equals(MARK)) throw new Error('This is no PNG');
  const parts = [];
  let [width, height, depth, colours, interlaced] = [0, 0, 0, 0, 0];
  for (let at = 8; at < file.length;) {
    const long = file.readUInt32BE(at);
    const name = file.toString('latin1', at + 4, at + 8);
    const data = file.subarray(at + 8, at + 8 + long);
    if (name === 'IHDR') [width, height, depth, colours, interlaced] = [data.readUInt32BE(0), data.readUInt32BE(4), data[8], data[9], data[12]];
    if (name === 'IDAT') parts.push(data);
    at += 12 + long;
  }
  const each = { 2: 3, 6: 4 }[colours];
  if (depth !== 8 || !each || interlaced) throw new Error(`This PNG is of a kind that Chrome does not make: ${depth} bits, colours ${colours}`);
  const raw = inflateSync(Buffer.concat(parts));
  const row = width * each;
  const pixels = new Uint8Array(3 * width * height);
  let above = new Uint8Array(row);
  for (let y = 0; y < height; y += 1) {
    const kind = raw[y * (row + 1)];
    const line = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1));
    for (let x = 0; x < row; x += 1) {
      const [left, up, corner] = [x >= each ? line[x - each] : 0, above[x], x >= each ? above[x - each] : 0];
      if (kind === 1) line[x] += left;
      else if (kind === 2) line[x] += up;
      else if (kind === 3) line[x] += (left + up) >> 1;
      else if (kind === 4) {
        const guess = left + up - corner;
        const [a, b, c] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
        line[x] += a <= b && a <= c ? left : b <= c ? up : corner;
      }
    }
    for (let x = 0; x < width; x += 1) for (let k = 0; k < 3; k += 1) pixels[3 * (y * width + x) + k] = line[each * x + k];
    above = line;
  }
  return { width, height, pixels };
}

const SUMS = Uint32Array.from({ length: 256 }, (_, n) => { let sum = n; for (let k = 0; k < 8; k += 1) sum = sum & 1 ? 0xedb88320 ^ (sum >>> 1) : sum >>> 1; return sum; });
function chunk(name, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(name, 4, 'latin1');
  out.set(data, 8);
  let sum = 0xffffffff;
  for (let at = 4; at < 8 + data.length; at += 1) sum = SUMS[(sum ^ out[at]) & 255] ^ (sum >>> 8);
  out.writeUInt32BE((sum ^ 0xffffffff) >>> 0, 8 + data.length);
  return out;
}

export function writePng({ width, height, pixels }) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.alloc(height * (3 * width + 1));
  for (let y = 0; y < height; y += 1) raw.set(pixels.subarray(3 * y * width, 3 * (y + 1) * width), y * (3 * width + 1) + 1);
  return Buffer.concat([MARK, chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
