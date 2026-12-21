// Makes the first stills: the Classic pair as the page opens with it, one picture per
// layout, drawn by the app's own stage in the installed Chrome (design document,
// sections 1 and 19). A still is cut to the frame the camera fits and has a transparent
// background; its frame says where it lies in the stage.
//
//   node tools/stills.mjs [--out <folder>] [--quality 0.9]
//
// Writes still-<layout>.webp and stills.json (the size and the frame of each) to
// .scratch/stills/. Build step 8a decides where the shipped ones live and how
// index.html carries them. It exits with code 1 when a still is over its budget or a
// page reported a problem.

import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { launchChrome } from './chrome.mjs';
import { serve } from './serve.mjs';
import { LAYOUTS } from './shots.mjs';

// "First still at most 40 KB" (section 12, the table of budgets).
const BUDGET = 40_000;

const { values } = parseArgs({
  options: {
    out: { type: 'string' },
    quality: { type: 'string', default: '0.9' },
  },
});
const quality = Number(values.quality);
if (!(quality > 0 && quality <= 1)) throw new Error(`--quality is a number above 0 and at most 1, not "${values.quality}"`);
const out = values.out ? resolve(values.out) : fileURLToPath(new URL('../.scratch/stills/', import.meta.url));

// The page's module, not one of this tool's: written apart so that the import rules,
// which read the source, do not take it for one.
const APP = '/main.js';

// Runs in the page: the picture at rest, then the still of it as a WebP in base64.
const script = `(async () => {
  const { app } = await import(${JSON.stringify(APP)});
  await app.ready;
  await app.stage.whenStill();
  const { canvas, frame } = await app.stage.still();
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/webp', ${quality}));
  if (!blob || blob.type !== 'image/webp') throw new Error('This Chrome cannot write WebP');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = '';
  for (let at = 0; at < bytes.length; at += 8192) text += String.fromCharCode(...bytes.subarray(at, at + 8192));
  return { data: btoa(text), width: canvas.width, height: canvas.height, frame };
})()`;

const failures = [];
const made = {};

await mkdir(out, { recursive: true });
const server = await serve({ port: 0 });
try {
  const browser = await launchChrome();
  try {
    for (const [layout, screen] of Object.entries(LAYOUTS)) {
      // A still serves sharp screens too: it is made at two pixels to the CSS pixel at
      // the least, and the stage keeps it at 800 pixels wide at the most.
      const page = await browser.newPage({ ...screen, deviceScaleFactor: Math.max(2, screen.deviceScaleFactor) });
      try {
        await page.goto(server.url);
        const { data, width, height, frame } = await page.evaluate(script);
        const bytes = Buffer.from(data, 'base64');
        const file = `still-${layout}.webp`;
        await writeFile(join(out, file), bytes);
        made[layout] = { file, width, height, frame, bytes: bytes.length };
        console.log(`${file}  ${width} × ${height} px  ${bytes.length} bytes  frame ${frame.map((share) => share.toFixed(4)).join(' × ')}`);
        if (bytes.length > BUDGET) failures.push(`${file}: ${bytes.length} bytes, over the budget of ${BUDGET}`);
      } catch (error) {
        failures.push(`${layout}: ${error.message}`);
      }
      failures.push(...page.problems.map((problem) => `${layout}: ${problem}`));
      await page.close().catch(() => {});
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}

await writeFile(join(out, 'stills.json'), `${JSON.stringify(made, null, 2)}\n`);
console.log(`Stills in ${out}`);
if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n${failures.map((line) => `  ${line}`).join('\n')}`);
  process.exitCode = 1;
}
