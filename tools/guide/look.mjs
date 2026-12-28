// The scene of an article and the pictures of its pages (docs/design/ring-guide.md, sections 9, 12 and 16):
// which stills belong to which scene, and what the look was given for.

import { checkPath, factsUnder, readArticle, readJson, textPath } from './article.mjs';
import { documentOf } from './facts.mjs';
import { LIMITS } from './limits.mjs';
import { digest } from './sums.mjs';
import { allBlocks, isIn3D } from './text.mjs';

export const STILLS = ['laptop.webp', 'phone.webp', 'share.jpg'];
export const scenePath = (id) => `guide/scenes/${id}.js`;
export const pictureFolder = (id) => `guide/pictures/${id}`;
/** What the pages share: when one of these changes, an article that a run changes is looked at again. */
export const TEMPLATE = ['guide/guide.css', 'guide/page.js', 'guide/scene.js', 'docs/guide/guide.json', 'tools/guide/pages.mjs', 'tools/guide/drawn.mjs'];
/** Where `shots` puts its pictures and what it found. */
export const shotsFolder = (id) => `.scratch/guide/shots/${id}`;

/** What a file holds. A text is the same with either kind of line end: git keeps one, and a disk may have the other. */
function bytes(files, path) {
  const content = files.readBytes(path);
  if (content === null) return null;
  return digest(/\.(?:js|mjs|css|json|svg)$/.test(path) ? content.toString('utf8').replace(/\r\n/g, '\n') : content);
}
const rowsOf = (view, type) => ['en', 'nl'].map((language) => (view.texts[language] ? allBlocks(view.texts[language].blocks).filter((block) => block.type === type).flatMap((block) => block.rows) : []));

/** What a scene gets from its block in the text: the keys of its positions, and its figures. A picture in 3D gets its figures the same way. */
export function sceneData(block) {
  const rows = (kind) => block.rows.filter((row) => row.kind === kind);
  return { keys: rows('position').map((row) => row.key), figures: Object.fromEntries(rows('figure').map((row) => [row.key, Number(row.text.replace(',', '.'))])) };
}

/** A picture that `picture` fetched from a museum: it carries the number of the fact with its licence. */
const isOfMuseum = (name) => /^[A-Z]{2}-\d+\.webp$/.test(name);
/** The pictures of a text, as it asks for them: what each shows, its caption, the names under it and the figures it gets. */
export function picturesInText(view) {
  const { blocks } = view.texts.en ?? view.texts.nl ?? { blocks: [] };
  return allBlocks(blocks).filter((block) => block.type === 'picture' && block.file).map((block) => {
    const { file } = block;
    const row = (key) => block.rows.find((each) => each.key === key)?.text ?? null;
    return { name: file.replace(/\.\w+$/, ''), file, isIn3D: isIn3D(file), isOfMuseum: isOfMuseum(file), shows: row('alt'), caption: row('caption'), names: row('under')?.split(' | ') ?? [], figures: sceneData(block).figures };
  });
}
/** Those that the scene builder makes. */
export const picturesToMake = (view) => picturesInText(view).filter((picture) => !picture.isOfMuseum);
/** Those of them that `stills` makes with the module of the article (D209). */
export const picturesIn3D = (view) => picturesToMake(view).filter((picture) => picture.isIn3D);
/** The files that `stills` makes: of the scene, and the pictures in 3D. */
const stillsOf = (view) => [...(view.article?.scene ? STILLS : []), ...picturesIn3D(view).map(({ file }) => file)];
/** Whether an article has something that `stills` makes: a scene, or a picture in 3D without one. */
export const makesStills = (view) => stillsOf(view).length > 0;

/**
 * The scene that a still shows: the module, how it is steered, and its figures and positions. Of a picture in 3D its figures, and
 * how many things stand in it: other words with it make no other picture.
 */
export function sceneSum(view, files) {
  const pictures = picturesIn3D(view).map(({ file, figures, names }) => [file, figures, names.length]);
  return `1:${digest(['scene', view.article?.scene ?? null, bytes(files, scenePath(view.id)),
    rowsOf(view, 'scene').map((rows) => rows.filter((row) => row.kind === 'position' || row.kind === 'figure').map((row) => [row.key, row.kind === 'figure' ? row.text : null])),
    ...(pictures.length ? [pictures] : [])])}`;
}

/** What draws the rings of a still: the small stage, and of the app the light, the metals and the shape of a ring. */
const RINGS = {
  code: ['guide/scene.js', 'core/band.js', 'core/borders.js', 'core/details.js', 'core/grain.js', 'core/pattern.js', 'core/profile.js', 'core/relief.js', 'core/suggest.js',
    'render/blend.js', 'render/cutface.js', 'render/materials.js', 'render/shadows.js', 'render/tent.js'],
  data: {
    'library/scene.json': ({ renderer, tent, tents, shadows, cut }) => [renderer, tent, tents, shadows, cut],
    'library/metals.json': (metals) => metals.map(({ id, colour, tent }) => [id, colour, tent]),
    'library/finishes.json': (finishes) => finishes,
    'library/details.json': (details) => details,
    'library/profiles.json': (profiles) => profiles,
    'library/sizes.json': ({ average }) => average,
    'library/designs.json': ({ designs }) => designs.map(({ tags, own, ...look }) => look),
    'library/rules.json': ({ suggestion, fits, edge, ridge, outline, lines, relief, mesh, grain }) => [suggestion, fits, edge, ridge, outline, lines, relief, mesh, grain],
  },
};
/** The ground on which every still stands, that of the page (--tent in guide/guide.css): a transparent one takes half of the file. */
export const GROUND = '#FDFCFA';
/** The rings of the app as they are now, and the ground they stand on: when these change, a still is older than its scene. */
export const ringSum = (files, ground = GROUND) => `1:${digest(['rings', RINGS.code.map((path) => bytes(files, path)),
  Object.entries(RINGS.data).map(([path, partOf]) => { const data = readJson(files, path); return data && partOf(data); }), ground])}`;

/** What is kept of the stills that were made: which scene they are of, which rings of the app, and the files themselves. */
export const stillsMade = (view, files) => ({ scene: sceneSum(view, files), rings: ringSum(files), files: Object.fromEntries(stillsOf(view).map((name) => [name, bytes(files, `${pictureFolder(view.id)}/${name}`)])) });

/** What the look is given for: the texts with their facts, the scene, the pictures and the template. */
export const lookSum = (view, files) => `1:${digest(['look', ['en', 'nl'].map((language) => (view.texts[language] ? view.wholeSum(language) : null)), sceneSum(view, files),
  files.list(pictureFolder(view.id)).map((name) => [name, bytes(files, `${pictureFolder(view.id)}/${name}`)]), TEMPLATE.map((path) => bytes(files, path))])}`;

/**
 * What an article shows, whatever the template around it: its lines, its scene, its pictures, and the names of its sources with the numbers
 * that they have on the page. When this is the same, nobody has to look again: a day, an address or a quotation is no picture.
 */
export function shownSum(view, files) {
  const shown = ['en', 'nl'].map((language) => {
    const facts = [...factsUnder(view.texts[language]?.lines ?? [])].map((number) => view.facts.get(number)).filter(Boolean);
    const documents = [...new Set(facts.map(documentOf))];
    return [files.read(textPath(view.id, language))?.replace(/\r\n/g, '\n') ?? null, facts.map((fact) => [fact.source, documents.indexOf(documentOf(fact))])];
  });
  return digest([shown, sceneSum(view, files), files.list(pictureFolder(view.id)).map((name) => [name, bytes(files, `${pictureFolder(view.id)}/${name}`)])]);
}

/** The files that the `picture` blocks of the texts name. */
const named = (view) => [...new Set(rowsOf(view, 'picture').flat().filter((row) => row.kind === 'file').map((row) => row.text))];
/** Every picture that the pages of an article show. */
export const picturesOf = (view) => [...(view.article.scene ? STILLS : []), ...named(view)].map((name) => `${pictureFolder(view.id)}/${name}`);

/** What stands in the folder of an article and may not go on the site with it: what is too heavy, too many, or on no page (sections 9 and 19). */
export function pictureProblems(view, files) {
  const folder = pictureFolder(view.id);
  const names = files.list(folder);
  const shown = picturesOf(view);
  const museum = names.filter(isOfMuseum);
  return [
    ...(museum.length > LIMITS.pictures ? [`there are ${museum.length} museum pictures in ${folder}/, and at most ${LIMITS.pictures}`] : []),
    ...names.map((name) => `${folder}/${name}`).filter((path) => !shown.includes(path)).map((path) => `${path} is on no page: take it away`),
    ...names.flatMap((name) => {
      const size = files.readBytes(`${folder}/${name}`)?.length ?? 0;
      const most = isOfMuseum(name) || name === 'share.jpg' ? LIMITS.picture : LIMITS.still;
      return size > most ? [`${folder}/${name} is ${Math.ceil(size / 1_000)} KB, and at most ${most / 1_000} KB`] : [];
    }),
  ];
}

/** What a drawing is made of. */
const SHAPES = new Set(['svg', 'g', 'defs', 'symbol', 'use', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'clipPath', 'mask', 'marker', 'pattern', 'linearGradient', 'radialGradient', 'stop']);
const TAG = /<\/?([\p{L}_][\p{L}\p{N}_:.-]*)((?:"[^"]*"|'[^']*'|[^"'<>])*)>/gu;

/** The first thing in a drawing that is no shape: words, a style, a script, another file. Null when there is nothing of the kind. */
function strangeIn(source) {
  const drawing = source.replace(/^\uFEFF?\s*<\?xml\s[^?]*\?>/, '').replace(/<!--[\s\S]*?-->/g, '');
  const declared = drawing.match(/<[!?][^\s>[]*/)?.[0];
  if (declared) return declared;
  for (const [, name, attributes] of drawing.matchAll(TAG)) {
    if (!SHAPES.has(name)) return `<${name}>`;
    const acts = attributes.match(/(?<![\w:-])(?:style|src|on\w+)\s*=/i)?.[0];
    if (acts) return acts.replace(/\s/g, '');
    for (const [, own, inside] of attributes.matchAll(/(?<![\w-])(?:\w+:)?href\s*=\s*["']([^"']*)|url\(\s*["']?([^"')]*)/gi)) if (!(own ?? inside).startsWith('#')) return own ?? inside;
  }
  return drawing.replace(TAG, ' ').trim().slice(0, 40) || null;
}

/** Drawings with something else in them than shapes: nobody would have checked it (section 16). */
export const drawingProblems = (view, files) => picturesToMake(view).flatMap(({ file }) => {
  const path = `${pictureFolder(view.id)}/${file}`;
  const strange = file.endsWith('.svg') ? strangeIn(files.read(path) ?? '') : null;
  return strange === null ? [] : [`${path} has \`${strange}\` in it, and a drawing has nothing but shapes, with their colours as attributes: words stand in the text, where they are checked`];
});

/** What a scene gets from the stage and nowhere else, or has no business with: it goes live without a person who read it. */
const OUTSIDE = ['document', 'window', 'globalThis', 'self', 'location', 'history', 'screen', 'navigator', 'performance', 'crypto', 'console', 'localStorage', 'sessionStorage', 'indexedDB', 'caches',
  'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'Worker', 'SharedWorker', 'Image', 'Audio', 'OffscreenCanvas', 'createImageBitmap', 'eval', 'Function', 'Date',
  'setTimeout', 'setInterval', 'requestAnimationFrame', 'requestIdleCallback', 'queueMicrotask', 'addEventListener', 'removeEventListener', 'dispatchEvent', '\\w+Observer',
  'matchMedia', 'getComputedStyle', 'innerWidth', 'innerHeight', 'outerWidth', 'outerHeight', 'devicePixelRatio', 'visualViewport', 'alert', 'confirm', 'prompt'].join('|');
/** The same in three.js and in the language itself, wherever it stands: what fetches, and what is another thing every time. */
const RESTLESS = 'rand(?:om|Float|Int)\\w*|\\w*Loader|LoadingManager|Clock|Timer';
/** One of these, but not as the name of a property. */
const FOREIGN = new RegExp(`(?<![.\\w$])(?!(?<=[{,]\\s*)\\w+\\s*:)(?:${OUTSIDE})\\b|\\b(?:${RESTLESS})\\b`);
/** The code alone: a comment, or a name between quotes, does nothing. */
const codeOf = (source) => source.replace(/\/\/.*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, (all) => (all.startsWith('/') ? ' ' : "''"));

/** What keeps the module of a scene off the page (sections 9 and 19). */
export function moduleProblems(files, id) {
  const path = scenePath(id);
  const content = files.readBytes(path);
  if (content === null) return [`there is no scene in ${path}`];
  const code = codeOf(content.toString('utf8'));
  const foreign = code.match(FOREIGN)?.[0];
  return [
    ...(content.length > LIMITS.scene ? [`${path} is ${Math.ceil(content.length / 1_000)} KB, and at most ${LIMITS.scene / 1_000} KB`] : []),
    ...(/\bimport\b|\bexport\b[^;=()]*\bfrom\b/.test(code) ? [`${path} imports nothing: three.js and the parts of the app come with the stage`] : []),
    ...(foreign ? [`${path} uses \`${foreign}\`, and a scene gets everything from the stage: it says how things stand, and the stage and the page do the rest. Something of its own gets another name`] : []),
  ];
}

/** Whether the stills are of this scene, but of rings that the app draws differently by now. */
export const hasOlderRings = (files, check) => Boolean(check?.stills) && check.stills.rings !== ringSum(files);

/** Whether an article has a module: it makes something with it, or one stands there all the same, and would go on the site. */
export const hasModule = (view, files) => makesStills(view) || files.exists(scenePath(view.id));

/** What is wrong with the module, the drawings and the folder of an article. No `stills` puts that right. */
export function pictureFaults(view, files) {
  const folder = pictureFolder(view.id);
  const missing = picturesToMake(view).filter(({ isIn3D: isMade, file }) => !isMade && !files.exists(`${folder}/${file}`));
  return [
    ...missing.map(({ file }) => `the text has a picture ${file}, and it is not in ${folder}/`),
    ...(view.article ? pictureProblems(view, files) : []),
    ...drawingProblems(view, files),
    ...(hasModule(view, files) ? moduleProblems(files, view.id) : []),
  ];
}

/** Why `stills` has to make its files anew. When the app draws its rings differently by now, `hasOlderRings` says so. */
export function stillsProblems(view, files, check) {
  if (!makesStills(view)) return [];
  const [folder, names] = [pictureFolder(view.id), stillsOf(view)];
  const gone = names.filter((name) => !files.exists(`${folder}/${name}`));
  if (gone.length) return [`the stills ${gone.join(', ')} are not there: \`stills ${view.id}\` makes them`];
  if (check?.stills?.scene !== sceneSum(view, files)) return [`the stills are of another scene, or of other figures or names: \`stills ${view.id}\` makes them anew`];
  // What an earlier version of the tool noted has no list of the files.
  const made = check.stills.files;
  return made ? names.filter((name) => made[name] !== bytes(files, `${folder}/${name}`)).map((name) => `${folder}/${name} is not the file that \`stills ${view.id}\` made: that makes it anew`) : [];
}

/** What the scene builder still has to make. */
export const sceneProblems = (view, files, check) => [...pictureFaults(view, files), ...stillsProblems(view, files, check)];

/** What `shots` found for the pages as they are now, or null when it has to photograph them again. */
export function readShots(view, files) {
  const shots = readJson(files, `${shotsFolder(view.id)}/shots.json`);
  return shots?.sum === lookSum(view, files) ? shots : null;
}

const viewOf = (repo, id) => readArticle(id, repo, readJson(repo, 'docs/guide/guide.json'));
/** Where `stills` says why it did not make them. */
export const refusalPath = (id) => `${shotsFolder(id)}/stills.json`;
/** What a still is made of: the scene, and the rings of the app. */
const stillSum = (view, files) => digest([sceneSum(view, files), ringSum(files)]);

/** `stills` calls this once it has made the stills: they belong to the scene and to the rings of the app as they are now. */
export function noteStills({ repo, id }) {
  const check = readJson(repo, checkPath(id)) ?? {};
  repo.write(checkPath(id), writeCheck({ ...check, stills: stillsMade(viewOf(repo, id), repo) }));
  if (repo.exists(refusalPath(id))) repo.remove(refusalPath(id));
}
/** And this when the module does not let it make them. */
export const noteRefusal = ({ repo, id, why }) => repo.write(refusalPath(id), `${JSON.stringify({ sum: stillSum(viewOf(repo, id), repo), why }, null, 2)}\n`);
/** What was wrong when `stills` last tried it with this scene and these rings, or null. */
export function refusedStills(view, files) {
  const refusal = readJson(files, refusalPath(view.id));
  return refusal?.sum === stillSum(view, files) ? refusal.why : null;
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
