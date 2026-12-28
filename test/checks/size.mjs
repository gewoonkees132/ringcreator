// How much a first visit downloads of the app's own files, against the limits of the owner (design document,
// section 34): 270 KB of code (D146), and 40 KB of data and styles (D144). Counted as at the reviews of M1
// and M2: every file by itself, with Brotli at the level Cloudflare uses, and a KB of 1,000 bytes. The words
// are the Dutch ones, which are longer. The 3D library, the font and the first still have a limit of their own.

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
import { ROOT, checkoutOf, commitOf, wordsOf } from './checkout.mjs';

export const about = 'what a first visit downloads, against the limits of 270 and 40 KB';
export const usage = '[--before <commit>]';
export const options = { before: { type: 'string' } };

const LEVEL = 5; // of Brotli
const CODE = ['core', 'render', 'store', 'ui', 'worker', 'main.js', 'boot.js'];
const DATA = ['library', 'i18n/nl.json', 'app.css', 'print.css', 'index.html'];
const PARTS = [{ name: 'code', limit: 270, from: CODE, ending: '.js' }, { name: 'data and styles', limit: 40, from: DATA, ending: '' }];

/** The files below these places, with what each of them takes. @returns {Map<string, number>} bytes */
function weigh(root, { from, ending }) {
  const found = new Map();
  const walk = (path) => {
    if (statSync(join(root, path)).isDirectory()) for (const name of readdirSync(join(root, path)).sort()) walk(`${path}/${name}`);
    else if (path.endsWith(ending)) found.set(path, brotliCompressSync(readFileSync(join(root, path)), { params: { [constants.BROTLI_PARAM_QUALITY]: LEVEL } }).length);
  };
  from.forEach(walk);
  return found;
}

const sum = (files) => [...files.values()].reduce((total, bytes) => total + bytes, 0);
const kb = (bytes) => (bytes / 1000).toFixed(1);

export async function run({ before }, say) {
  const commit = commitOf(before);
  const old = checkoutOf(commit);
  let isGood = true;
  for (const part of PARTS) {
    const [now, was] = [weigh(ROOT, part), weigh(old, part)];
    const [total, more] = [sum(now), sum(now) - sum(was)];
    const room = 1000 * part.limit - total;
    isGood &&= room >= 0;
    say(`${part.name}: ${kb(total)} KB of ${part.limit}, ${room >= 0 ? `${kb(room)} KB left` : `${kb(-room)} KB TOO MUCH`}${more ? `, ${more > 0 ? '+' : '−'}${kb(Math.abs(more))} KB` : ', as before'}`);
    const changed = [...new Set([...now.keys(), ...was.keys()])].map((path) => [path, (now.get(path) ?? 0) - (was.get(path) ?? 0)]).filter(([, bytes]) => bytes);
    for (const [path, bytes] of changed.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 8)) say(`    ${bytes > 0 ? '+' : '−'}${Math.abs(bytes)} bytes  ${path}`);
  }
  say(`Before is ${wordsOf(commit)}.`);
  return isGood;
}
