// Takes pictures of the running app in the installed Chrome: every shot of
// tools/shots.mjs at every layout. The screens are not unit-tested; these show the look.
//
//   node tools/screenshots.mjs [--out <folder>] [--only <text>] [--layout laptop|phone] [--headed]
//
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
    headed: { type: 'boolean', default: false },
  },
});
if (values.layout && !Object.hasOwn(LAYOUTS, values.layout)) {
  throw new Error(`No layout "${values.layout}": it is one of ${Object.keys(LAYOUTS).join(', ')}`);
}
const shots = SHOTS.filter((shot) => shot.name.includes(values.only));
if (!shots.length) throw new Error(`No shot has "${values.only}" in its name`);
const layouts = values.layout ? [values.layout] : Object.keys(LAYOUTS);
const out = values.out ? resolve(values.out) : fileURLToPath(new URL('../.scratch/screenshots/', import.meta.url));

// The page's module, not one of this tool's: written apart so that the import rules,
// which read the source, do not take it for one.
const APP = '/main.js';

// Runs in the page: wait for the app, set up the shot, wait for the picture at rest.
const script = (prepare) => `(async () => {
  const { app } = await import(${JSON.stringify(APP)});
  await app.ready;
  await (async () => {
${prepare}
  })();
  await app.stage.whenStill();
})()`;

const failures = [];

async function take(browser, url, shot, layout) {
  const name = `${shot.name}-${layout}`;
  const began = Date.now();
  let page;
  let failed = false;
  try {
    page = await browser.newPage(LAYOUTS[layout]);
    await page.goto(url + (shot.query ?? ''));
    await page.evaluate(script(shot.prepare));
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
    for (const shot of shots) for (const layout of layouts) await take(browser, server.url, shot, layout);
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
