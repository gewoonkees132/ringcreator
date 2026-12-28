// Makes ui/stills/share.jpg: the picture a chat or a social site shows with a link to the app
// (the og:image of index.html). It is the first still for a laptop, with the name above it,
// on the paper of the app. Make it again after tools/stills.mjs, and look at it.
//
//   node tools/share-picture.mjs

import { writeFile } from 'node:fs/promises';
import { launchChrome } from './chrome.mjs';
import { serve } from './serve.mjs';

const server = await serve({ port: 0 });
try {
  const browser = await launchChrome();
  try {
    const page = await browser.newPage({ width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
    await page.goto(new URL('tools/share-picture.html', server.url).href);
    await page.evaluate('document.fonts.ready.then(() => Promise.all([...document.images].map((image) => image.decode()))).then(() => true)');
    const { data } = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
    const bytes = Buffer.from(data, 'base64');
    await writeFile(new URL('../ui/stills/share.jpg', import.meta.url), bytes);
    console.log(`ui/stills/share.jpg  ${bytes.length} bytes`);
    if (page.problems.length) throw new Error(page.problems.join('\n'));
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
