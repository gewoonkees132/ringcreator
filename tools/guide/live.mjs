// `live` of the Ring guide (docs/design/ring-guide.md, sections 12, 18 and 19): whether the pages of a run that has
// merged stand on the site as `main` has them, and open there without a problem. After a yearly check these are the pages
// of every live article of its theme. It keeps no more than when it first looked, and the looks that found something
// wrong. Git, GitHub, the site, Chrome and the clock are handed in.

import { LAYOUTS } from '../shots.mjs';
import { articlePath, articlesOn, readJson } from './article.mjs';
import { answer } from './faults.mjs';
import { LIMITS } from './limits.mjs';
import { placeOf } from './pages.mjs';
import { NoAnswer } from './repo.mjs';
import { backOf, runHere, runPath, scratchOf } from './runs.mjs';
import { because, contextOf, onward, quotable, rest, wakeUpGoes } from './work.mjs';

/** The check that Cloudflare gives a commit on `main` once it stands on the site. */
const DEPLOY = { name: 'Workers Builds: ringcreator', app: 'cloudflare-workers-and-pages' };
/** One command waits so long at most, and asks this often. */
const WAIT = 9 * 60_000;
const PAUSE = 20_000;
/** So many looks may find something wrong, and so long lies between two of them: a site is not the same everywhere at once. */
const LOOKS = 3;
const APART = 2.5 * 60_000;
const LANGUAGES = ['en', 'nl'];
const SCREENS = { laptop: LAYOUTS.laptop, phone: LAYOUTS.phone };

/** What only the 3D of a page fetches, and what the page, three.js and Chrome say when that does not work. */
const OF_SCENE = /https?:\/\/[^\s/]+\/(?:guide\/scene\.js|guide\/scenes\/|render\/|core\/|library\/|vendor\/three-)|in the place of its 3D|\bTHREE\.|WebGL/;
/** Whether a problem that Chrome reported is one of the scene, and not of the page round it. */
export const isOfScene = (problem) => OF_SCENE.test(problem);

/** What `live` keeps of a run: when it looked first and last, and what was wrong. `over` says that nothing is left to look at. */
export const notesPath = (run) => `${scratchOf(run)}/live.json`;

/**
 * The pages of these articles, and with them everything on `main` that shows them. `id` is the article to which a page belongs, and
 * null for an overview and the sitemap; `moves` says that a page has a scene.
 */
function pagesOf({ guide, name, repo: { main } }, articles) {
  const own = articles.flatMap(({ id, article }) => LANGUAGES.map((language) => ({ id, place: placeOf(language, article.address[language]), moves: name.kind !== 'withdraw' && Boolean(article.scene) })));
  const themes = guide.themes.filter((theme) => theme.id === name.theme || articles.some(({ article }) => article.theme === theme.id));
  const lists = [...LANGUAGES.flatMap((language) => [placeOf(language), ...themes.map((theme) => placeOf(language, theme[language].address))]), '/sitemap.xml'].map((place) => ({ id: null, place }));
  const files = [...own, ...lists].map((page) => ({ ...page, path: `${page.place.slice(1)}${page.place.endsWith('/') ? 'index.html' : ''}` }));
  return { own, files: files.filter(({ path }) => main.exists(path)) };
}

/** Which of these files the site gives otherwise than `main` has them: `{ id, place, what }` each. */
async function differences({ guide: { site }, repo: { main } }, files, web) {
  const said = await Promise.all(files.map(async ({ id, place, path }) => {
    const address = site + place;
    let given;
    try {
      const response = await web.fetch(address, { redirect: 'manual', headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(30_000) });
      given = { status: response.status, bytes: Buffer.from(await response.arrayBuffer()) };
    } catch (error) { throw new NoAnswer(`${address}: ${error.cause?.message ?? error.message}`); }
    if (given.status !== 200) return { id, place, what: `${address} answers with ${given.status}` };
    return main.readBytes(path).equals(given.bytes) ? null : { id, place, what: `${address} is not what main has` };
  }));
  return said.filter(Boolean);
}

/** What Chrome says of the pages, article by article: what is wrong, and what only a reader misses who wants the 3D. */
async function sights({ guide: { site } }, own, openCamera) {
  if (!own.length) return { wrong: [], notes: [] };
  const camera = await openCamera(null, { site }).catch((error) => { throw new NoAnswer(`Chrome does not start: ${error.message}`); });
  const seen = [];
  try {
    for (const id of new Set(own.map((page) => page.id))) {
      seen.push(...await Promise.all(own.filter((page) => page.id === id).flatMap(({ place, moves }) => Object.entries(SCREENS).map(async ([device, screen]) => {
        const page = `${site}${place}`;
        try { return { id, page, device, moves, sight: await camera.photograph({ name: device, place: place.slice(1), screen, moves, takes: [] }) }; } catch (error) {
          // What the page itself said before it got stuck makes it wrong. A Chrome without 3D makes only the scene complain.
          const problems = (error.problems ?? []).filter((problem) => !isOfScene(problem));
          return problems.length ? { id, page, device, stuck: [...problems, `it does not come to rest: ${error.message}`] } : { unseen: error.message };
        }
      }))));
    }
  } finally { await camera.close(); }

  const [wrong, notes] = [new Map(), []];
  for (const { id, page, device, moves, stuck, sight } of seen.filter(({ unseen }) => unseen === undefined)) {
    const say = (list) => { for (const problem of list) wrong.set(`${page} on the ${device}: ${problem}`, id); };
    if (stuck) { say(stuck); continue; }
    const { problems, scene, stays } = sight;
    const isWithout = moves && (!scene || scene.stopped !== null);
    // Where the picture stands in the place of the scene, a problem of the scene is none of the page. Any other one still is.
    const isMissed = isWithout && (Boolean(scene) || stays);
    const ofScene = isMissed ? problems.filter(isOfScene) : [];
    say(problems.filter((problem) => !ofScene.includes(problem)));
    if (isMissed) notes.push(`${page}: the scene ${scene ? `stopped in the position ${scene.stopped}` : 'did not start'} on the ${device}${ofScene.length ? ` (${ofScene.join(' ')})` : ''}, and the picture stands in its place`);
    else if (isWithout) say(['neither the scene nor its picture is there']);
  }
  // One that is wrong is wrong, whatever became of the others. That all are right can only be said of what was seen.
  const blind = seen.find(({ unseen }) => unseen !== undefined);
  if (blind && !wrong.size) throw new NoAnswer(`Chrome cannot look: ${blind.unseen}`);
  return { wrong: [...wrong].map(([what, id]) => ({ id, what })), notes };
}

/**
 * What is wrong on the site now, and what only a reader misses who wants the 3D. What is not as `main` has it is wrong without a look
 * at it, and for the run of an article that is enough. After a yearly check another article, or an overview, may be the one at fault:
 * so there Chrome opens the pages that are as `main` has them all the same. When it cannot, what was found without it still stands.
 */
async function faults(ctx, { own, files }, web, openCamera) {
  const other = await differences(ctx, files, web);
  if (other.length && ctx.name.kind !== 'recheck') return { wrong: other, notes: [] };
  try {
    const { wrong, notes } = await sights(ctx, own.filter(({ place }) => !other.some((each) => each.place === place)), openCamera);
    return { wrong: [...other, ...wrong], notes };
  } catch (error) {
    if (!(error instanceof NoAnswer) || !other.length) throw error;
    return { wrong: other, notes: [], blind: error.message };
  }
}

/** How it stands when a run is not live yet: with a deploy that is late or failed, with something wrong on the site, or when nobody can see it now. */
const NOT_YET = {
  deploy: { now: 'It is on main, and not on the site yet', end: 'It is on main, and after twelve hours it was not seen on the site', stands: ' The old site still stands, and nothing is broken.' },
  wrong: { now: 'It is on main, and the site is not right yet', end: 'It is on main, and after twelve hours the site is still not right', stands: '' },
  unseen: { now: 'Whether it is on the site cannot be seen now', end: 'It is on main, and after twelve hours it was not seen on the site', stands: '' },
};

/**
 * Looks whether a run that has merged is live.
 * @param {{ repo: object, hub: object, web: { fetch: Function }, clock: { now: () => Date, pause: (ms: number) => Promise<void> }, openCamera: Function }} call
 *   `hub` is what `gitHub` in hub.mjs gives
 * @returns {Promise<{ kind: string, step: number|null, lines: string[] }>} `kind` is `live` when all is right; `look` when it has to be called
 *   again; `wake` when it cannot be seen yet; `withdraw` when an article has to go; `over` when only the owner can go on; or `wrong`
 */
export async function live({ repo, hub, web, clock, openCamera }) {
  const { name, why: unfit } = runHere(repo, 'live');
  const refuse = (...lines) => ({ kind: 'wrong', step: null, lines });
  if (unfit) return refuse(unfit);
  const [isBack, isYearly] = [name.kind === 'withdraw', name.kind === 'recheck'];
  const begun = clock.now();
  const ctx = contextOf({ repo, name, now: begun });
  const { id, guide, tool } = ctx;
  ctx.run = readJson(repo.main, runPath(name.run));

  const notes = { since: begun.toISOString(), looks: [], ...readJson(repo, notesPath(name.run)), last: begun.toISOString() };
  const keep = () => repo.write(notesPath(name.run), `${JSON.stringify(notes, null, 2)}\n`);
  keep();
  const say = (kind, ...lines) => answer(ctx, kind, 11, lines);
  /** The branch on GitHub goes, when `land` could not take it away yet. */
  function tidy() {
    try {
      if (repo.headOf(repo.branch) && hub.pull(repo.branch)?.state !== 'open') hub.removeBranch(repo.branch);
    } catch (error) { if (!(error instanceof NoAnswer)) throw error; }
  }
  /** Nothing is left to look at. */
  function end(kind, ...lines) {
    notes.over = true;
    keep();
    tidy();
    return say(kind, ...lines);
  }
  const last = `The run ends here: ${wakeUpGoes(ctx)}. End with a message to the owner that has all of this.`;

  /** The next wake-up looks again. A deploy that is late or failed breaks nothing on the site: the old one stands. But an article that has to go stands there too. */
  function later(why, how = 'unseen') {
    if (isBack) return say('wake', `${id} is taken back on main, and ${how === 'deploy' ? 'still stands on the site' : 'whether the site shows that cannot be seen now'}: ${why}.`, rest(ctx));
    const { now, end: atLast, stands } = NOT_YET[how];
    if (clock.now() - Date.parse(notes.since) >= LIMITS.live) return end('over', `${atLast}: ${why}.${stands}`, last);
    return say('wake', `${now}: ${why}.${stands}`, rest(ctx));
  }

  try {
    for (;;) {
      const net = repo.fetch();
      if (!net.ok) return later(`GitHub does not answer (${net.why})`);
      ctx.run = readJson(repo.main, runPath(name.run));
      if (!ctx.run) return refuse(`The run ${name.run} has not merged: \`${onward(ctx)}\` goes on with it`);
      const articles = (isYearly ? articlesOn(repo.main, guide.themes.find((theme) => theme.id === name.theme), guide) : [id]).map((each) => ({ id: each, article: readJson(repo.main, articlePath(each)) }));
      if (!isYearly) {
        const [{ article }] = articles;
        if (isBack && article.status === 'live') return end('over', `This is over: a later run brought ${id} back. A wake-up that was for it can go.`);
        if (!isBack && article.status !== 'live') return end('over', `${id} was taken back${because(backOf(repo.main, id))}.`, last);
      }

      const deploy = hub.check(repo.main.commit(), DEPLOY)?.state;
      if (deploy === 'red') return later('the deploy failed', 'deploy');
      const look = notes.looks.at(-1);
      const pause = deploy !== 'green' ? PAUSE : look ? Math.max(0, Date.parse(look.at) + APART - clock.now()) : 0;
      if (pause && WAIT - (clock.now() - begun) >= pause) { await clock.pause(pause); continue; }
      if (deploy !== 'green') return later('the deploy is not done', 'deploy');
      if (pause) return say('look', `The pages were not right in look ${notes.looks.length} of ${LOOKS}:`, ...look.wrong.map((each) => `- ${each}`), `Run \`${isBack ? onward(ctx) : `${tool} live`}\` once more. It waits by itself until it is time to look again.`);

      const pages = pagesOf(ctx, articles);
      const { wrong: found, notes: missed, blind } = await faults(ctx, pages, web, openCamera);
      if (!found.length) {
        notes.looks = [];
        return end('live', isBack ? `${id} is taken back: its page says so, and nothing leads to it any more.` : 'The pages are live and right:', ...pages.own.map(({ place }) => `- ${guide.site}${place}`),
          ...missed.map((each) => `This goes into your last message: ${each}.`), isBack ? `Tell the owner that it was taken back${because(ctx.run)}. A wake-up that was for it can go.` : 'The run is over.');
      }
      const wrong = found.map(({ what }) => what);
      notes.looks.push({ at: clock.now().toISOString(), wrong, ids: [...new Set(found.flatMap((one) => one.id ?? []))] });
      keep();
      if (notes.looks.length < LOOKS) continue;
      const said = `The pages were not right in ${LOOKS} looks, some minutes apart:`;
      const list = wrong.map((each) => `- ${each}`);
      if (isBack) {
        // It ends when the site shows it, and not before: the next call begins to count anew.
        notes.looks = [];
        keep();
        return say('wake', `${id} is taken back on main, and the site does not show that as it should. ${said}`, ...list, rest(ctx));
      }
      tidy();
      const back = (each, what) => `  ${tool} withdraw ${each} "${quotable(`the pages of the run ${name.run} were not right on the site: ${what}`)}"`;
      if (isYearly) {
        // What an overview or the sitemap has wrong is no fault of an article, and neither is what came and went: its own page was wrong each time.
        const guilty = found.filter((one, index) => one.id && notes.looks.every(({ ids = [] }) => ids.includes(one.id)) && found.findIndex((other) => other.id === one.id) === index);
        // The next call looks at what is left, and begins to count anew.
        notes.looks = [];
        keep();
        if (!guilty.length) return later([...wrong, ...(blind ? [blind] : [])].join('; '), 'wrong');
        return say('withdraw', said, ...list, 'Take these articles back at once, and tell the owner, with all of this. The others stay:', ...guilty.map((one) => back(one.id, one.what)), `Then run \`${tool} live\` once more: it looks at the rest.`);
      }
      return say('withdraw', said, ...list, 'Take the article back at once, and tell the owner, with all of this:', back(id, wrong[0]));
    }
  } catch (error) {
    if (error instanceof NoAnswer) return later(error.message);
    throw error;
  }
}
