// `picture` of the Ring guide (docs/design/ring-guide.md, sections 6, 11, 19 and 21): fetches a museum picture
// whose licence is a fact, and saves it anew. Chrome reads the file, in its sandbox, and writes another one, so
// that nothing hidden in it comes along.

import { launchChrome } from '../chrome.mjs';
import { articlePath, readJson } from './article.mjs';
import { factPath, readFacts } from './facts.mjs';
import { LIMITS } from './limits.mjs';
import { pictureFolder } from './look.mjs';
import { runOf } from './runs.mjs';
import { openPicture } from './sources.mjs';

const THEME = 'history';
/** The longest side in pixels, and how sharp: the first that is light enough is taken *(starting values)*. */
const SIZES = [1600, 1200, 900];
const QUALITIES = [0.85, 0.75, 0.65, 0.5];

/** A picture, written anew as WebP. Throws when Chrome cannot read it. */
export async function toWebp(bytes) {
  const browser = await launchChrome();
  try {
    const page = await browser.newPage({ width: 100, height: 100 });
    const data = await page.evaluate(`(async () => {
      const file = await fetch('data:application/octet-stream;base64,${Buffer.from(bytes).toString('base64')}');
      const picture = await createImageBitmap(await file.blob());
      let last = null;
      tries: for (const size of ${JSON.stringify(SIZES)}) for (const quality of ${JSON.stringify(QUALITIES)}) {
        const scale = Math.min(1, size / Math.max(picture.width, picture.height));
        const canvas = new OffscreenCanvas(Math.max(1, Math.round(picture.width * scale)), Math.max(1, Math.round(picture.height * scale)));
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(picture, 0, 0, canvas.width, canvas.height);
        last = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/webp', quality })).arrayBuffer());
        if (last.length <= ${LIMITS.picture}) break tries;
      }
      let text = '';
      for (let at = 0; at < last.length; at += 8192) text += String.fromCharCode(...last.subarray(at, at + 8192));
      return btoa(text);
    })()`);
    return Buffer.from(data, 'base64');
  } finally {
    await browser.close();
  }
}

/**
 * `picture <fact> <address>`.
 * @param {{ repo: object, number: string, address: string, web: object, toWebp?: (bytes: Buffer) => Promise<Buffer> }} call
 */
export async function pictureCommand({ repo, number, address, web, toWebp: convert = toWebp }) {
  const refuse = (...lines) => ({ ok: false, lines });
  const name = runOf(repo.branch);
  if (name?.kind !== 'article') return refuse('`picture` works on the branch of an article, guide/<id>');
  if (readJson(repo, articlePath(name.id))?.theme !== THEME) return refuse('A museum picture is for history and customs only (D173)');
  const fact = readFacts(repo.read(factPath(THEME)) ?? '').facts.find((each) => each.number === number);
  if (!fact) return refuse(`There is no fact ${number} in ${factPath(THEME)}: the licence of the picture comes first, from the museum itself`);
  if (fact.dropped) return refuse(`${number} was dropped: ${fact.dropped.why}`);
  if (fact.kind !== 'fact') return refuse(`${number} is no licence: it says that something was not ${fact.kind.slice(4)}`);
  if (!fact.read) return refuse(`${number} was not read at its source yet: \`confirm ${number}\` comes first`);
  const folder = pictureFolder(name.id);
  const file = `${number}.webp`;
  const others = repo.list(folder).filter((each) => /^[A-Z]{2}-\d+\.webp$/.test(each) && each !== file);
  if (others.length >= LIMITS.pictures) return refuse(`${folder}/ has ${others.length} museum pictures, and an article has at most four`);
  const answer = await openPicture(address, web);
  if (!answer.ok) return refuse(`${address}: ${answer.why}`);
  let bytes;
  try { bytes = await convert(answer.bytes); } catch (error) { return refuse(`${address} could not be read as a picture: ${error.message.split('\n')[0]}`); }
  if (bytes.length > LIMITS.picture) return refuse(`${address} is ${Math.ceil(bytes.length / 1_000)} KB as WebP, and at most ${LIMITS.picture / 1_000} KB may go on a page: take a smaller one`);
  repo.write(`${folder}/${file}`, bytes);
  return { ok: true, lines: [`${folder}/${file}, ${Math.ceil(bytes.length / 1_000)} KB. In the text the block \`picture\` names it as \`${file}\`, and its credit rests on ${number}`] };
}
