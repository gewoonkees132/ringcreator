// The scene of an article and the pictures of its pages (docs/design/ring-guide.md, sections 9, 12 and 16):
// which stills belong to which scene, and what the look was given for.

import { checkPath, readArticle, readJson } from './article.mjs';
import { digest } from './sums.mjs';
import { allBlocks } from './text.mjs';

export const STILLS = ['laptop.webp', 'phone.webp', 'share.jpg'];
export const scenePath = (id) => `guide/scenes/${id}.js`;
export const pictureFolder = (id) => `guide/pictures/${id}`;
/** What the pages share: when one of these changes, an article that a run changes is looked at again. */
export const TEMPLATE = ['guide/guide.css', 'guide/page.js', 'guide/scene.js', 'docs/guide/guide.json', 'tools/guide/pages.mjs'];
/** Where `shots` puts its pictures and what it found. */
export const shotsFolder = (id) => `.scratch/guide/shots/${id}`;

/** What a file holds. A text is the same with either kind of line end: git keeps one, and a disk may have the other. */
function bytes(files, path) {
  const content = files.readBytes(path);
  if (content === null) return null;
  return digest(/\.(?:js|mjs|css|json|svg)$/.test(path) ? content.toString('utf8').replace(/\r\n/g, '\n') : content);
}
const rowsOf = (view, type) => ['en', 'nl'].map((language) => (view.texts[language] ? allBlocks(view.texts[language].blocks).filter((block) => block.type === type).flatMap((block) => block.rows) : []));

/** The scene that a still shows: the module, how it is steered, and its figures and positions. */
export const sceneSum = (view, files) => `1:${digest(['scene', view.article?.scene ?? null, bytes(files, scenePath(view.id)),
  rowsOf(view, 'scene').map((rows) => rows.filter((row) => row.kind === 'position' || row.kind === 'figure').map((row) => [row.key, row.kind === 'figure' ? row.text : null]))])}`;

/** What the look is given for: the texts, the scene, the pictures and the template. */
export const lookSum = (view, files) => `1:${digest(['look', ['en', 'nl'].map((language) => (view.texts[language] ? view.wholeSum(language) : null)), sceneSum(view, files),
  files.list(pictureFolder(view.id)).map((name) => [name, bytes(files, `${pictureFolder(view.id)}/${name}`)]), TEMPLATE.map((path) => bytes(files, path))])}`;

/** The files that the `picture` blocks of the texts name. */
const named = (view) => [...new Set(rowsOf(view, 'picture').flat().filter((row) => row.kind === 'file').map((row) => row.text))];
/** The same without those of a museum: `picture` fetches these. */
const drawings = (view) => named(view).filter((name) => !/^[A-Z]{2}-\d+\.webp$/.test(name));
/** Every picture that the pages of an article show. */
export const picturesOf = (view) => [...(view.article.scene ? STILLS : []), ...named(view)].map((name) => `${pictureFolder(view.id)}/${name}`);

/** What the scene builder still has to make. */
export function sceneProblems(view, files, check) {
  const problems = [];
  const has = (name) => files.exists(`${pictureFolder(view.id)}/${name}`);
  for (const name of drawings(view)) if (!has(name)) problems.push(`the text has a picture ${name}, and it is not in ${pictureFolder(view.id)}/`);
  if (!view.article?.scene) return problems;
  if (!files.exists(scenePath(view.id))) problems.push(`there is no scene in ${scenePath(view.id)}`);
  const missing = STILLS.filter((name) => !has(name));
  if (missing.length) problems.push(`the stills ${missing.join(', ')} are not there: \`stills ${view.id}\` makes them`);
  else if (check?.stills !== sceneSum(view, files)) problems.push(`the stills are of another scene or other figures: \`stills ${view.id}\` makes them anew`);
  return problems;
}

/** What `shots` found for the pages as they are now, or null when it has to photograph them again. */
export function readShots(view, files) {
  const shots = readJson(files, `${shotsFolder(view.id)}/shots.json`);
  return shots?.sum === lookSum(view, files) ? shots : null;
}

const viewOf = (repo, id) => readArticle(id, repo, readJson(repo, 'docs/guide/guide.json'));

/** `stills` calls this once it has made the stills: they belong to the scene as it is now. */
export function noteStills({ repo, id }) {
  const check = readJson(repo, checkPath(id)) ?? {};
  repo.write(checkPath(id), writeCheck({ ...check, stills: sceneSum(viewOf(repo, id), repo) }));
}

/** `shots` calls this with its pictures and faults: `{ picture, who: 'scene'|'text'|'template', what }`. */
export function noteShots({ repo, id, pictures, faults }) {
  repo.write(`${shotsFolder(id)}/shots.json`, `${JSON.stringify({ sum: lookSum(viewOf(repo, id), repo), pictures, faults }, null, 2)}\n`);
}

/** check.json as it is written: a PASS a line, in one order, so that a change shows what passed. */
export function writeCheck({ facts = {}, en = {}, nl = {}, look = {}, stills = null }) {
  const sorted = (passes) => Object.fromEntries(Object.entries(passes).sort(([one], [other]) => (one < other ? -1 : 1)));
  return `${JSON.stringify({ facts: sorted(facts), en: sorted(en), nl: sorted(nl), look: sorted(look), stills }, null, 2)}\n`;
}
