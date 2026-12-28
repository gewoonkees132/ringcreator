// `stills` and `shots` of the Ring guide (docs/design/ring-guide.md, sections 9, 11 and 16): the pictures of a scene that
// stand on the pages, and the photographs by which the pages are judged. What Chrome does for them stands in camera.mjs;
// here is what is asked of it, and what is wrong with what it saw.

import { LAYOUTS } from '../shots.mjs';
import { articlesIn, readArticle, readJson, textPath } from './article.mjs';
import { readable } from './check.mjs';
import { dayOf } from './facts.mjs';
import { LIMITS } from './limits.mjs';
import { GROUND, drawingProblems, hasModule, makesStills, moduleProblems, noteRefusal, noteShots, noteStills, pictureFolder, picturesIn3D, sceneData, scenePath, shotsFolder } from './look.mjs';
import { openIn } from './make.mjs';
import { pagesOf, placeOf } from './pages.mjs';
import { allBlocks } from './text.mjs';
import { weightOf } from './weight.mjs';

const refuse = (...lines) => ({ ok: false, lines });
const kb = (bytes) => `${Math.ceil(bytes / 1_000)} KB`;

/** So many lines of a problem are told: a shader that is wrong is printed whole. */
const TOLD = 4;
/**
 * A problem on one line, with the place it comes from: in the scene, or else where it was thrown. The address of the server
 * that ran for this look says nothing to a reader: only the path does.
 */
function said(problem, id) {
  const lines = problem.replaceAll(/http:\/\/localhost:\d+\/?/g, '').split('\n').map((line) => line.trim()).filter(Boolean);
  const places = lines.filter((line) => /^at\s/.test(line));
  const place = places.find((line) => line.includes(scenePath(id))) ?? places[0];
  return [...lines.filter((line) => !places.includes(line)).slice(0, TOLD), ...(place ? [place] : [])].join(' ');
}

/** The article, or why there is nothing to photograph. */
function find(repo, id) {
  if (!articlesIn(repo).some((each) => each.id === id)) return { why: `There is no article "${id}" here: there are ${articlesIn(repo).map((each) => each.id).join(', ') || 'none'}` };
  return { view: readArticle(id, repo, readJson(repo, 'docs/guide/guide.json')) };
}
const sceneBlock = (view) => allBlocks(view.texts.en?.blocks ?? []).find((block) => block.type === 'scene') ?? null;

// ── stills ──────────────────────────────────────────────────────────────────

/** The largest size at which a picture stands on the page, and the pixels of the screen it is meant for. */
const SHAPES = [
  { name: 'laptop.webp', type: 'image/webp', width: 644, height: 368, ratio: 2, behind: GROUND, most: LIMITS.still },
  { name: 'phone.webp', type: 'image/webp', width: 420, height: 240, ratio: 2.625, behind: GROUND, most: LIMITS.still },
  { name: 'share.jpg', type: 'image/jpeg', width: 1200, height: 630, ratio: 1, behind: GROUND, most: LIMITS.picture },
];
/** A picture in 3D is as wide as the text on a laptop, for a sharp screen. How high it is, its module says. */
const IN_3D = { type: 'image/webp', width: 660, ratio: 2, behind: GROUND, shape: LIMITS.shape, most: LIMITS.still };
const QUALITIES = [0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5];

/**
 * `stills <id>`: laptop.webp, phone.webp and share.jpg, made by the scene itself in its first position, and the pictures in 3D
 * that the text names, which the same module makes.
 * @param {{ repo: object, id: string, openCamera: (files: (path: string) => string|Buffer|null) => Promise<object> }} call
 */
export async function stillsCommand({ repo, id, openCamera }) {
  const { view, why } = find(repo, id);
  if (why) return refuse(why);
  if (!makesStills(view)) return refuse(`"${id}" has no scene, and its text names no picture in 3D: a drawing is a file that you make yourself`);
  const { scene = null } = view.article;
  const block = scene && sceneBlock(view);
  if (scene && !block) return refuse(`The English text of "${id}" has no block "scene", and that says what the positions are`);
  const wrong = moduleProblems(repo, id);
  if (wrong.length) return refuse(...wrong);
  /** The route hears of what is wrong with the scene. What Chrome cannot do says nothing of that. */
  const fault = (...lines) => { noteRefusal({ repo, id, why: lines.join(' ') }); return refuse(...lines); };

  const shapes = scene ? SHAPES : [];
  const pictures = picturesIn3D(view).map(({ name, file, figures }) => ({ name: file, picture: name, figures, ...IN_3D }));
  const camera = await openCamera((path) => repo.readBytes(path));
  let seen;
  try {
    seen = await camera.still({ id, control: scene, ...(block ? sceneData(block) : { keys: [], figures: {} }), shapes, pictures, qualities: QUALITIES });
  } catch (error) {
    return refuse(`Chrome could not make the stills, so nothing was changed: ${said(error.message, id)}`);
  } finally { await camera.close(); }
  if (seen.stopped) return fault(`${seen.at ? `The picture ${seen.at} did not come about` : 'The scene did not start'}: ${said(seen.stopped, id)}`);
  if (seen.problems.length) return fault('The stills are not good, and nothing was changed:', ...seen.problems.map((problem) => said(problem, id)));

  const chosen = [...shapes, ...pictures].map(({ name, most }) => {
    const { kinds } = seen.pictures.find((picture) => picture.name === name);
    return { name, most, least: kinds.at(-1), kind: kinds.find(({ bytes }) => bytes.length <= most) };
  });
  const heavy = chosen.filter(({ kind }) => !kind);
  if (heavy.length) return fault(...heavy.map(({ name, most, least }) => `${name} is ${kb(least.bytes.length)} at the lowest quality, and at most ${kb(most)}: show less in it, or something smoother`));
  for (const { name, kind } of chosen) repo.write(`${pictureFolder(id)}/${name}`, kind.bytes);
  noteStills({ repo, id });
  return { ok: true, lines: chosen.map(({ name, kind }) => `made ${pictureFolder(id)}/${name}, ${kb(kind.bytes.length)}, quality ${kind.quality}`) };
}

// ── shots ───────────────────────────────────────────────────────────────────

const LAPTOP = LAYOUTS.laptop;
/** The review phone. Twice as sharp as the page is enough to look at, and keeps the pictures small. */
const PHONE = { ...LAYOUTS.phone, deviceScaleFactor: 2 };
const SMALL = { width: 320, height: 640, deviceScaleFactor: 2, mobile: true };
/** The narrowest of the usual phones. From here on a table has to have room: on a smaller screen it slides sideways. */
const NARROW = { width: 360, height: 800, deviceScaleFactor: 2, mobile: true };

/** What is asked for each language. A page without a scene has only the first four, and no positions. */
const ORDERS = [
  { name: 'laptop', screen: LAPTOP, takes: ['positions', 'page'] },
  { name: 'phone', screen: PHONE, takes: ['positions', 'sheet'] },
  { name: 'small', screen: SMALL, takes: ['sheet'] },
  // It looks like the phone, or like the small screen, so there is no picture of it.
  { name: 'narrow', screen: NARROW, takes: [] },
  { name: 'phone-without-javascript', screen: PHONE, without: 'javascript', takes: ['window'] },
  { name: 'laptop-without-3d', screen: LAPTOP, without: '3d', takes: ['window'] },
  // It looks like the one without JavaScript, so there is no picture of it.
  { name: 'phone-saving-data', screen: PHONE, without: 'data', takes: [] },
];
const WITHOUT = { javascript: 'without JavaScript', '3d': 'without 3D', data: 'while the browser saves data' };

/** Letters have room round them: so much of a label may lie outside, or over another one, and so much of a table outside its room. */
const SPARE = 1;

/** What is wrong with the labels of one position. */
function labelFaults({ labels }, stage) {
  const outside = labels.filter(({ left, top, right, bottom }) => left < -SPARE || top < -SPARE || right > stage.width + SPARE || bottom > stage.height + SPARE);
  const pairs = labels.flatMap((one, index) => labels.slice(index + 1).map((other) => [one, other]))
    .filter(([one, other]) => Math.min(one.right, other.right) - Math.max(one.left, other.left) > SPARE && Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top) > SPARE);
  return [...outside.map(({ words }) => `the label "${words}" stands outside the picture`), ...pairs.map(([one, other]) => `the labels "${one.words}" and "${other.words}" lie over each other`)];
}

/** These positions in words. A slider has many, and then the first and the last say enough. */
function named(positions) {
  if (positions.length > 5) return `${positions.length} positions from ${positions[0]} to ${positions.at(-1)}`;
  const last = positions.at(-1);
  return positions.length === 1 ? `the position ${last}` : `the positions ${positions.slice(0, -1).join(', ')} and ${last}`;
}

/**
 * What is wrong with what Chrome saw of one page.
 * @returns {{ picture: string, who: 'scene'|'text'|'template', what: string }[]}
 */
function faultsIn({ order, sight, id }) {
  const { name, screen, without, moves } = order;
  const file = (own) => `${own}.png`;
  // Every fault names a picture that shows it, and there is none of a page that saves data, or of the narrowest phone.
  const [first = file(name.replace(/saving-data$/, 'without-javascript').replace(/narrow$/, 'small-page-1'))] = sight.pictures.map((picture) => file(picture.name));
  const faults = [];
  const say = (picture, who, what) => faults.push({ picture, who, what });
  /** The stage and the page have run other scenes. So what goes wrong while this one runs is looked for in this one. */
  function whose(text) {
    if ([scenePath(id), `${pictureFolder(id)}/`].some((path) => text.includes(path))) return 'scene';
    const isOfTheSite = /^(?:request failed|security error):/.test(text) || text.includes('imported module: guide/scene.js');
    return moves && !without && !isOfTheSite ? 'scene' : 'template';
  }
  const problems = sight.problems.map((problem) => said(problem, id));
  const why = problems.length ? `: ${problems.join(' ')}` : '';

  if (sight.wide > screen.width) say(first, 'template', `the page is ${sight.wide} px wide, and the window ${screen.width}`);
  const whole = sight.pictures.map((picture) => file(picture.name)).find((each) => /-page-\d+\.png$/.test(each)) ?? first;
  for (const { head, wider } of screen.width < NARROW.width || without ? [] : sight.tables) {
    if (wider > SPARE) say(whole, 'text', `the table "${head}" is ${wider} px wider than its room on a screen of ${screen.width} px, so that its last column is cut off: shorter words in its head or its cells, or a column less`);
  }
  // The first problem is the cause, and what comes after it follows from that.
  if (moves && !without && !sight.scene) say(first, whose(problems[0] ?? ''), `the scene did not start within ten seconds${why}`);
  else if ((sight.scene?.stopped ?? null) !== null) say(first, whose(problems[0] ?? ''), `the scene stopped in the position ${sight.scene.stopped}${why}`);
  else for (const problem of problems) say(first, whose(problem), problem);
  if (moves && without && !sight.stays) say(first, 'template', `${WITHOUT[without]} the picture and the list of its positions have to stay, and they do not`);
  const fetched = without === 'data' ? sight.asked.filter((path) => path === 'guide/scene.js' || path.startsWith('guide/scenes/') || path.startsWith('vendor/three')) : [];
  if (fetched.length) say(first, 'template', `the browser saves data, and the page asks for ${fetched.join(', ')} all the same`);
  if (sight.scene) {
    const { positions, stage, drawn } = sight.scene;
    // What is wrong in a position without a picture of its own, as on a small screen or between the marks of a slider.
    const unseen = new Map();
    for (const each of positions) {
      const own = `${name}-${each.position}`;
      const isTaken = sight.pictures.some((picture) => picture.name === own);
      for (const what of labelFaults(each, stage)) if (isTaken) say(file(own), 'scene', what); else unseen.set(what, [...(unseen.get(what) ?? []), each.position]);
    }
    for (const [what, where] of unseen) say(first, 'scene', `in ${named(where)} ${what}`);
    if (drawn) say(first, 'template', `something is drawn ${drawn} times in half a second at rest`);
  }
  return faults;
}

/**
 * `shots <id>`: the pages as they would be made now, on every screen and in both languages.
 * @param {{ repo: object, id: string, now: Date, openCamera: (files: (path: string) => string|Buffer|null) => Promise<object> }} call
 */
export async function shotsCommand({ repo, id, now, openCamera }) {
  const { view, why } = find(repo, id);
  if (why) return refuse(why);
  // In a yearly check the texts of another article may still rest on a fact that has changed: that one has its own turn.
  const ofOthers = articlesIn(repo).filter((each) => each.id !== id).flatMap((each) => ['en', 'nl'].map((language) => textPath(each.id, language)));
  const open = openIn(repo, dayOf(now)).filter(({ file }) => !ofOthers.includes(file)).map(readable);
  if (open.length) return refuse('There is no page to photograph. First this has to be put right:', ...open);

  const pages = pagesOf(repo);
  const moves = Boolean(view.article.scene);
  const orders = ['en', 'nl'].flatMap((language) => ORDERS.filter(({ without }) => moves || !without)
    .map(({ name, takes, ...order }) => ({ ...order, name: `${language}-${name}`, place: placeOf(language, view.article.address[language]).slice(1), moves, takes: takes.filter((what) => moves || what !== 'positions') })));

  const camera = await openCamera((path) => pages.get(path) ?? repo.readBytes(path));
  let sights;
  try {
    sights = await Promise.all(orders.map(async (order) => {
      try { return { order, sight: await camera.photograph(order) }; } catch (error) { return { order, failed: error.message }; }
    }));
  } finally { await camera.close(); }
  const failed = sights.filter((each) => each.failed);
  if (failed.length) return refuse('Chrome could not take these pictures, so there is nothing to look at:', ...failed.map(({ order, failed: reason }) => `${order.name}: ${reason}`));

  const folder = shotsFolder(id);
  for (const name of repo.list(folder)) repo.remove(`${folder}/${name}`);
  const pictures = sights.flatMap(({ sight }) => sight.pictures).map(({ name, bytes }) => { repo.write(`${folder}/${name}.png`, bytes); return `${name}.png`; });
  const faults = [
    ...[...(hasModule(view, repo) ? moduleProblems(repo, id) : []), ...drawingProblems(view, repo)].map((what) => ({ picture: pictures[0], who: 'scene', what })),
    ...['en', 'nl'].flatMap((language) => {
      const path = `${placeOf(language, view.article.address[language]).slice(1)}index.html`;
      const weight = weightOf(path, pages.get(path), repo);
      return weight > LIMITS.page ? [{ picture: `${language}-laptop-page-1.png`, who: 'template', what: `a visitor waits for ${kb(weight)} before the page is there, and at most ${kb(LIMITS.page)}` }] : [];
    }),
    ...sights.flatMap((each) => faultsIn({ ...each, id })),
  ];
  noteShots({ repo, id, pictures, faults });
  return { ok: !faults.length, lines: [`${pictures.length} pictures in ${folder}/`, ...(faults.length ? faults.map(({ picture, who, what }) => `${picture} · ${who} · ${what}`) : ['Nothing is wrong that a script can see. Open every picture yourself'])] };
}
