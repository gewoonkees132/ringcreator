// The app as it looks, before and after: every picture of tools/shots.mjs, taken of both on this computer and
// held against each other. On a busy computer two pictures of the same app can differ, or not come at all. So
// what differs is taken again, one at a time, and counts only when no picture of before is like one of now.

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findChrome } from '../../tools/chrome.mjs';
import { ROOT, SCRATCH, appOf, checkoutOf, commitOf, wordsOf } from './checkout.mjs';
import { readPng, writePng } from './png.mjs';
import { inParallel, workersHere } from './pool.mjs';

export const about = 'the app looks as it did before, on every screen: slow, 720 pictures of each';
export const usage = '[--only <text>] [--may <text>] [--before <commit>] [--browsers 4]';
export const options = { only: { type: 'string', default: '' }, may: { type: 'string', multiple: true, default: [] }, before: { type: 'string' }, browsers: { type: 'string' } };

const PORT = 8037; // the same for both, because the address is in the code on a sheet
const MOST_BROWSERS = 4;
const PATIENCE = '90'; // seconds: on a laptop with four browsers a ring with sparkle took more than 30
const LOOKS = 3; // how often a picture is taken at the most before it counts as changed

const importOf = (root, path) => import(pathToFileURL(join(root, path)).href);
/** The names of all pictures of a checkout, such as step-width-laptop. Those with `?speed` show how fast the app was, so no two are alike. */
async function namesOf(root, only) {
  const { LAYOUTS, SHOTS } = await importOf(root, 'tools/shots.mjs');
  return SHOTS.filter(({ query = '' }) => !query.includes('speed')).flatMap((shot) => Object.keys(shot.layouts ?? LAYOUTS).map((layout) => `${shot.name}-${layout}`)).filter((name) => name.includes(only));
}

/** Takes these pictures of a checkout, with today's tool. @returns {Promise<Map<string, string>>} what went wrong, by picture */
async function take(root, names, out, { day, browsers }) {
  const wrong = new Map();
  if (!names.length) return wrong;
  mkdirSync(out, { recursive: true });
  const { serve } = await importOf(root, 'tools/serve.mjs');
  const server = await serve({ port: PORT });
  try {
    await Promise.all(Array.from({ length: Math.min(browsers, names.length) }, (_, k) => new Promise((done, failed) => {
      const mine = names.filter((_, n) => n % browsers === k);
      const child = spawn(process.execPath, [join(ROOT, 'tools/screenshots.mjs'), '--of', root, '--at', server.url, '--day', day, '--calm', '--out', out, '--names', mine.join()], { stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, CHROME_TIMEOUT: PATIENCE } });
      let said = '';
      child.stderr.on('data', (data) => { said += data; });
      child.once('error', failed);
      child.once('exit', () => {
        for (const [, name, what] of said.matchAll(/^ {2}(\S+): (.*)$/gm)) if (mine.includes(name)) wrong.set(name, what);
        done();
      });
    })));
  } finally {
    await server.close();
  }
  for (const name of names) if (!wrong.has(name) && !existsSync(join(out, `${name}.png`))) wrong.set(name, 'no picture came');
  return wrong;
}

const STEPS = [4, 10, 25, 40, 80]; // of 255, by how much the colour that differs most does
/** How far two pictures differ: how many pixels by more than each of STEPS. */
export function compare(a, b) {
  if (a.width !== b.width || a.height !== b.height) return STEPS.map(() => Infinity);
  const counts = STEPS.map(() => 0);
  for (let p = 0; p < a.pixels.length; p += 3) {
    const most = Math.max(Math.abs(a.pixels[p] - b.pixels[p]), Math.abs(a.pixels[p + 1] - b.pixels[p + 1]), Math.abs(a.pixels[p + 2] - b.pixels[p + 2]));
    for (let k = 0; k < STEPS.length && most > STEPS[k]; k += 1) counts[k] += 1;
  }
  return counts;
}

export function prepare() {
  const read = (path) => (existsSync(path) ? readPng(readFileSync(path)) : null);
  return ({ was, is }) => { const [a, b] = [was, is].map(read); return a && b ? compare(a, b) : null; };
}

// Measured on 28 December 2026: with nothing else to do this computer makes the same picture every time. A changed word is more than this.
const STRONG = 30; // pixels that differ by more than 40 of 255
const FAINT = 300; // pixels that differ by more than 10 of 255
const CLEAR = 3000; // pixels that differ by more than 40 of 255, taken in peace: that needs no other look
const isOther = (counts) => counts === null || counts[3] > STRONG || counts[1] > FAINT;

/** A patch that is a sixth lighter has to be seen, and a hair of light on an edge must not. */
function provesItself() {
  const grey = () => ({ width: 300, height: 300, pixels: new Uint8Array(3 * 300 * 300).fill(120) });
  const [patch, hair] = [grey(), grey()];
  for (let y = 100; y < 106; y += 1) patch.pixels.fill(163, 3 * (300 * y + 100), 3 * (300 * y + 106));
  hair.pixels.fill(135, 3 * 300 * 50, 3 * (300 * 50 + 250));
  if (!isOther(compare(grey(), patch)) || isOther(compare(grey(), hair)) || isOther(compare(grey(), grey()))) throw new Error('This check no longer tells a changed picture from one that is the same.');
}

/** Before, now, and where they differ, beside each other. */
function sideBySide(was, is) {
  const [width, height, GAP] = [Math.max(was.width, is.width), Math.max(was.height, is.height), 12];
  const out = { width: 3 * width + 2 * GAP, height, pixels: new Uint8Array(3 * (3 * width + 2 * GAP) * height).fill(255) };
  const put = (picture, from) => { for (let y = 0; y < picture.height; y += 1) out.pixels.set(picture.pixels.subarray(3 * y * picture.width, 3 * (y + 1) * picture.width), 3 * (y * out.width + from)); };
  put(was, 0);
  put(is, width + GAP);
  if (was.width === is.width && was.height === is.height) {
    const apart = { width, height, pixels: is.pixels.map((value, p) => 255 - Math.min(255, 4 * Math.abs(value - was.pixels[p]))) };
    put(apart, 2 * (width + GAP));
  }
  return out;
}

export async function run({ before, only, may, browsers }, say) {
  provesItself();
  const commit = commitOf(before);
  const old = checkoutOf(commit);
  const [namesBefore, names] = await Promise.all([old, ROOT].map((root) => namesOf(root, only)));
  if (!names.length) throw new Error(`No picture has "${only}" in its name.`);
  const both = names.filter((name) => namesBefore.includes(name));
  const { mark, day } = appOf(commit);
  const settings = { day, browsers: Number(browsers) || Math.min(MOST_BROWSERS, workersHere()) };

  // Those of before are kept: they hang on the app of then, and on the Chrome of this computer.
  const { size, mtimeMs } = statSync(findChrome());
  const kept = join(tmpdir(), 'ringcreator-checks', `pictures-${mark}-${createHash('sha256').update(`${size} ${mtimeMs} calm`).digest('hex').slice(0, 8)}`);
  // A set is hundreds of megabytes: one of another app goes after a week.
  const home = join(tmpdir(), 'ringcreator-checks');
  for (const name of readdirSync(home)) {
    const other = join(home, name);
    if (name.startsWith('pictures-') && other !== kept && Date.now() - statSync(other).mtimeMs > 7 * 24 * 60 * 60 * 1000) rmSync(other, { recursive: true, force: true });
  }
  const folder = join(SCRATCH, 'pictures');
  rmSync(folder, { recursive: true, force: true });
  const pathOf = (place, name) => join(place, `${name}.png`);
  const missing = both.filter((name) => !existsSync(pathOf(kept, name)));
  say(`Before is ${wordsOf(commit)}. ${missing.length ? `Taking ${missing.length} pictures of it, which are kept for the next time.` : 'Its pictures were kept.'}`);
  const wrong = { was: await take(old, missing, kept, settings), is: new Map() };
  say(`Taking ${names.length} pictures of now.`);
  const now = join(folder, 'now');
  wrong.is = await take(ROOT, names, now, settings);

  // Every look adds a picture of before and one of now. What is alike in any of them has not changed.
  const looks = [{ was: kept, is: now }];
  const changed = [];
  const judge = async (some) => {
    const pairs = some.filter((name) => both.includes(name)).flatMap((name) => looks.flatMap((a) => looks.map((b) => ({ name, was: pathOf(a.was, name), is: pathOf(b.is, name), isPeace: a === b && a !== looks[0] }))));
    const answers = await inParallel(import.meta.url, null, pairs);
    const [alike, clear] = [new Set(), new Set()];
    pairs.forEach(({ name, isPeace }, k) => {
      if (!isOther(answers[k])) alike.add(name);
      else if (isPeace && answers[k]?.[3] > CLEAR) clear.add(name);
    });
    const left = some.filter((name) => wrong.was.has(name) || wrong.is.has(name) || (both.includes(name) && !alike.has(name)));
    changed.push(...left.filter((name) => clear.has(name) && !wrong.is.has(name)));
    return left.filter((name) => !changed.includes(name));
  };
  let left = await judge(names);
  while (left.length && looks.length < LOOKS) {
    say(`${left.length} are not alike, or something went wrong: looking again, one at a time.`);
    const look = { was: join(folder, `before ${looks.length + 1}`), is: join(folder, `now ${looks.length + 1}`) };
    looks.push(look);
    const older = left.filter((name) => both.includes(name));
    for (const [side, root, some] of [['was', old, older], ['is', ROOT, left]]) {
      for (const name of some) wrong[side].delete(name);
      for (const [name, what] of await take(root, some, look[side], { ...settings, browsers: 1 })) wrong[side].set(name, what);
    }
    // What was taken in peace is the better one to keep.
    for (const name of older) if (!wrong.was.has(name)) copyFileSync(pathOf(look.was, name), pathOf(kept, name));
    left = await judge(left);
  }
  const isThere = (side, name) => looks.some((look) => existsSync(pathOf(look[side], name)));
  changed.push(...left.filter((name) => both.includes(name) && !wrong.is.has(name) && isThere('was', name)));
  const failed = [...[...wrong.is].map(([name, what]) => `${name}: ${what}`), ...[...wrong.was].filter(([name]) => !isThere('was', name)).map(([name, what]) => `${name}, before: ${what}`)];
  for (const name of wrong.was.keys()) rmSync(pathOf(kept, name), { force: true });
  mkdirSync(join(folder, 'changed'), { recursive: true });
  for (const name of changed) {
    const [was, is] = ['was', 'is'].map((side) => readPng(readFileSync(looks.map((look) => pathOf(look[side], name)).findLast(existsSync))));
    writeFileSync(pathOf(join(folder, 'changed'), name), writePng(sideBySide(was, is)));
  }

  const list = (title, some) => { if (some.length) say(`${title}\n    ${some.slice(0, 60).join('\n    ')}${some.length > 60 ? `\n    … and ${some.length - 60} more` : ''}`); };
  const isMeant = (name) => may.some((text) => name.includes(text));
  const strange = changed.filter((name) => !isMeant(name));
  say(`${both.length - changed.length - failed.length} of ${both.length} pictures are as before.`);
  list(`${changed.length - strange.length} changed as they may, with ${may.join(' or ')} in their name:`, changed.filter(isMeant));
  list(`${strange.length} changed:`, strange);
  list('Only now, so look at them:', names.filter((name) => !namesBefore.includes(name)));
  list('Not there any more:', namesBefore.filter((name) => !names.includes(name)));
  list(`Went wrong, every time:`, failed);
  if (changed.length) say(`Before, now and the difference stand beside each other in ${join(folder, 'changed')}.`);
  return !strange.length && !failed.length;
}
