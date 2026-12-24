// Takes pictures of the running app in the installed Chrome: every shot of
// tools/shots.mjs at every layout. The screens are not unit-tested; these show the look.
//
//   node tools/screenshots.mjs [--out <folder>] [--only <text>] [--layout laptop|phone] [--part 2/6] [--headed]
//
// All of them take minutes. Six runs side by side, --part 1/6 to 6/6, share them evenly.
// The pictures go to .scratch/screenshots/. It exits with code 1 when a shot failed or
// a page reported a problem.

import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { launchChrome } from './chrome.mjs';
import { serve } from './serve.mjs';
import { LAYOUTS, SHOTS } from './shots.mjs';

const { values } = parseArgs({
  options: {
    out: { type: 'string' },
    only: { type: 'string', default: '' },
    layout: { type: 'string' },
    part: { type: 'string', default: '1/1' },
    headed: { type: 'boolean', default: false },
  },
});
if (values.layout && !Object.hasOwn(LAYOUTS, values.layout)) {
  throw new Error(`No layout "${values.layout}": it is one of ${Object.keys(LAYOUTS).join(', ')}`);
}
const shots = SHOTS.filter((shot) => shot.name.includes(values.only));
if (!shots.length) throw new Error(`No shot has "${values.only}" in its name`);
// A shot with windows of its own is taken in those, unless one layout is asked for.
const layoutsOf = (shot) => (values.layout ? [[values.layout, LAYOUTS[values.layout]]] : Object.entries(shot.layouts ?? LAYOUTS));
const [part, parts] = values.part.split('/').map(Number);
if (!(Number.isInteger(part) && part >= 1 && part <= parts)) throw new Error(`No part "${values.part}": write 1/6 to 6/6`);
const pictures = shots.flatMap((shot) => layoutsOf(shot).map(([layout, size]) => [shot, layout, size]))
  .filter((_, index) => index % parts === part - 1);
const out = values.out ? resolve(values.out) : fileURLToPath(new URL('../.scratch/screenshots/', import.meta.url));

// The page's module, not one of this tool's: written apart so that the import rules,
// which read the source, do not take it for one.
const APP = '/main.js';

// Runs in the page: wait for the app, set up the shot, wait for the picture at rest.
const script = ({ prepare, language = 'en', still = true }) => `(async () => {
  const { app } = await import(${JSON.stringify(APP)});
  await app.ready;
  await app.model.setLanguage(${JSON.stringify(language)});
  await (async () => {
${prepare}
  })();
  await document.fonts.ready;
  // The small pictures on the cards come one per frame.
  const bare = () => [...document.querySelectorAll('.card-picture:empty, .row-picture:empty')].some((slot) => slot.offsetParent);
  while (bare()) await new Promise((done) => { setTimeout(done, 20); });
  ${still ? 'await app.stage.whenStill();' : ''}
})()`;

const failures = [];

async function take(browser, url, shot, layout, size) {
  const name = `${shot.name}-${layout}`;
  const began = Date.now();
  let page;
  let failed = false;
  try {
    page = await browser.newPage(size);
    await page.goto(url + (shot.query ?? ''));
    await page.evaluate(script(shot));
    if (shot.media) await page.send('Emulation.setEmulatedMedia', { media: shot.media });
    await page.screenshot(join(out, `${name}.png`));
    console.log(`${name}.png  ${Date.now() - began} ms`);
  } catch (error) {
    failed = true;
    failures.push(`${name}: ${error.message}`);
    console.log(`${name}  failed after ${Date.now() - began} ms`);
  }
  failures.push(...(page?.problems ?? []).map((problem) => `${name}: ${problem}`));
  // A page that failed may not answer any more; that is already listed.
  await page?.close().catch((error) => { if (!failed) failures.push(`${name}: ${error.message}`); });
}

await mkdir(out, { recursive: true });
const server = await serve({ port: 0 });
try {
  const browser = await launchChrome({ headless: !values.headed });
  try {
    for (const picture of pictures) await take(browser, server.url, ...picture);
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}

console.log(`Pictures in ${out}`);
if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n${failures.map((line) => `  ${line}`).join('\n')}`);
  process.exitCode = 1;
}
