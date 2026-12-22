// Makes the first stills: the Classic pair as the page opens with it, one picture per
// layout, drawn by the app's own stage in the installed Chrome (design document,
// sections 2 "The first second" and 18). A still is cut to the frame the camera fits and
// has a transparent background. index.html shows it until the 3D is there.
//
//   node tools/stills.mjs [--out <folder>] [--quality 0.9]
//
// Writes laptop.webp and phone.webp to ui/stills/, and to test/fixtures/stills.json what
// they were made from: test/page.test.js fails once that has changed, and then the stills
// have to be made again and committed. It exits with code 1 when a still is over its budget
// or a page reported a problem.

import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { firstDesign, ringDesign } from '../core/design.js';
import { findMetal } from '../core/library.js';
import { launchChrome } from './chrome.mjs';
import { loadLibrary, loadScene } from './load-library.mjs';
import { serve } from './serve.mjs';
import { LAYOUTS } from './shots.mjs';

// "First still at most 40 KB" (section 12, the table of budgets).
const BUDGET = 40_000;

/**
 * What the picture depends on, as a checksum: the scene, and the Classic pair with its
 * metal and surface. The code of the stage is not in it.
 */
export function madeFrom() {
  const library = loadLibrary();
  const design = firstDesign(library);
  const looks = design.rings.map((_, index) => ringDesign(design, index));
  const parts = [loadScene(), design, looks.map((look) => findMetal(library, look.metal)),
    library.finishes, library.rules.edge, library.rules.outline];
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

async function main() {
  const { values } = parseArgs({
    options: {
      out: { type: 'string' },
      quality: { type: 'string', default: '0.9' },
    },
  });
  const quality = Number(values.quality);
  if (!(quality > 0 && quality <= 1)) throw new Error(`--quality is a number above 0 and at most 1, not "${values.quality}"`);
  const out = values.out ? resolve(values.out) : fileURLToPath(new URL('../ui/stills/', import.meta.url));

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
          const file = `${layout}.webp`;
          await writeFile(join(out, file), bytes);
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

  if (!values.out) await writeFile(new URL('../test/fixtures/stills.json', import.meta.url), `${JSON.stringify({ madeFrom: madeFrom() }, null, 2)}\n`);
  console.log(`Stills in ${out}`);
  if (failures.length) {
    console.error(`\n${failures.length} problem(s):\n${failures.map((line) => `  ${line}`).join('\n')}`);
    process.exitCode = 1;
  }
}

if (import.meta.main) await main();
