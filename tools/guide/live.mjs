// `live` of the Ring guide (docs/design/ring-guide.md, sections 12, 18 and 19): whether the pages of a run that has
// merged stand on the site as `main` has them, and open there without a problem. It keeps no more than when it first
// looked, and the looks that found something wrong. Git, GitHub, the site, Chrome and the clock are handed in.

import { LAYOUTS } from '../shots.mjs';
import { articlePath, readJson } from './article.mjs';
import { LIMITS } from './limits.mjs';
import { answer, because, contextOf, onward, quotable, rest } from './next.mjs';
import { placeOf } from './pages.mjs';
import { NoAnswer } from './repo.mjs';
import { backOf, runHere, runPath, scratchOf } from './runs.mjs';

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

/** The pages of the article, and with them everything on `main` that shows it. */
function pagesOf({ guide, repo: { main } }, article) {
  const own = LANGUAGES.map((language) => placeOf(language, article.address[language]));
  const theme = guide.themes.find((each) => each.id === article.theme);
  const lists = [...LANGUAGES.flatMap((language) => [placeOf(language), placeOf(language, theme[language].address)]), '/sitemap.xml'];
  const files = [...own, ...lists].map((place) => ({ place, path: `${place.slice(1)}${place.endsWith('/') ? 'index.html' : ''}` }));
  return { own, files: files.filter(({ path }) => main.exists(path)) };
}

/** Which of these files the site gives otherwise than `main` has them. */
async function differences({ guide: { site }, repo: { main } }, files, web) {
  const said = await Promise.all(files.map(async ({ place, path }) => {
    const address = site + place;
    let given;
    try {
      const response = await web.fetch(address, { redirect: 'manual', headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(30_000) });
      given = { status: response.status, bytes: Buffer.from(await response.arrayBuffer()) };
    } catch (error) { throw new NoAnswer(`${address}: ${error.cause?.message ?? error.message}`); }
    if (given.status !== 200) return `${address} answers with ${given.status}`;
    return main.readBytes(path).equals(given.bytes) ? null : `${address} is not what main has`;
  }));
  return said.filter(Boolean);
}

/** What Chrome says of the pages: what is wrong, and what only a reader misses who wants the 3D. */
async function sights({ guide: { site } }, places, { moves, openCamera }) {
  const camera = await openCamera(null, { site }).catch((error) => { throw new NoAnswer(`Chrome does not start: ${error.message}`); });
  let seen;
  try {
    seen = await Promise.all(places.flatMap((place) => Object.entries(SCREENS).map(async ([device, screen]) => {
      const page = `${site}${place}`;
      try { return { page, device, sight: await camera.photograph({ name: device, place: place.slice(1), screen, moves, takes: [] }) }; } catch (error) {
        // What the page itself said before it got stuck makes it wrong. A Chrome without 3D makes only the scene complain.
        const own = (error.problems ?? []).filter((problem) => !isOfScene(problem));
        return own.length ? { page, device, stuck: [...own, `it does not come to rest: ${error.message}`] } : { unseen: error.message };
      }
    })));
  } finally { await camera.close(); }

  const [wrong, notes] = [[], []];
  for (const { page, device, stuck, sight } of seen.filter(({ unseen }) => unseen === undefined)) {
    if (stuck) { wrong.push(...stuck.map((problem) => `${page} on the ${device}: ${problem}`)); continue; }
    const { problems, scene, stays } = sight;
    const isWithout = moves && (!scene || scene.stopped !== null);
    // Where the picture stands in the place of the scene, a problem of the scene is none of the page. Any other one still is.
    const isMissed = isWithout && (Boolean(scene) || stays);
    const ofScene = isMissed ? problems.filter(isOfScene) : [];
    wrong.push(...problems.filter((problem) => !ofScene.includes(problem)).map((problem) => `${page} on the ${device}: ${problem}`));
    if (isMissed) notes.push(`${page}: the scene ${scene ? `stopped in the position ${scene.stopped}` : 'did not start'} on the ${device}${ofScene.length ? ` (${ofScene.join(' ')})` : ''}, and the picture stands in its place`);
    else if (isWithout) wrong.push(`${page} on the ${device}: neither the scene nor its picture is there`);
  }
  // One that is wrong is wrong, whatever became of the others. That all are right can only be said of what was seen.
  const blind = seen.find(({ unseen }) => unseen !== undefined);
  if (blind && !wrong.length) throw new NoAnswer(`Chrome cannot look: ${blind.unseen}`);
  return { wrong: [...new Set(wrong)], notes };
}

/**
 * Looks whether a run that has merged is live.
 * @param {{ repo: object, hub: object, web: { fetch: Function }, clock: { now: () => Date, pause: (ms: number) => Promise<void> }, openCamera: Function }} call
 *   `hub` is what `gitHub` in hub.mjs gives
 * @returns {Promise<{ kind: string, step: number|null, lines: string[] }>} `kind` is `live` when all is right; `look` when it has to be called
 *   again; `wake` when it cannot be seen yet; `withdraw` when the article has to go; `over` when only the owner can go on; or `wrong`
 */
export async function live({ repo, hub, web, clock, openCamera }) {
  const { name, why: unfit } = runHere(repo, 'live');
  const refuse = (...lines) => ({ kind: 'wrong', step: null, lines });
  if (unfit) return refuse(unfit);
  const isBack = name.kind === 'withdraw';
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
  const last = 'The run ends here: delete the wake-up of this thread, and end with a message to the owner that has all of this.';

  /** It cannot be seen now. A deploy that is late or failed breaks nothing on the site: the old one stands. But an article that has to go stands there too. */
  function later(why, isDeploy = false) {
    if (isBack) return say('wake', `${id} is taken back on main, and ${isDeploy ? 'still stands on the site' : 'whether the site shows that cannot be seen now'}: ${why}.`, rest(ctx));
    const stands = isDeploy ? ' The old site still stands, and nothing is broken.' : '';
    if (clock.now() - Date.parse(notes.since) >= LIMITS.live) return end('over', `It is on main, and after twelve hours it was not seen on the site: ${why}.${stands}`, last);
    return say('wake', `${isDeploy ? 'It is on main, and not on the site yet' : 'Whether it is on the site cannot be seen now'}: ${why}.${stands}`, rest(ctx));
  }

  try {
    for (;;) {
      const net = repo.fetch();
      if (!net.ok) return later(`GitHub does not answer (${net.why})`);
      ctx.run = readJson(repo.main, runPath(name.run));
      if (!ctx.run) return refuse(`The run ${name.run} has not merged: \`${onward(ctx)}\` goes on with it`);
      const article = readJson(repo.main, articlePath(id));
      if (isBack && article.status === 'live') return end('over', `This is over: a later run brought ${id} back. A wake-up that was for it can go.`);
      if (!isBack && article.status !== 'live') return end('over', `${id} was taken back${because(backOf(repo.main, id))}.`, last);

      const deploy = hub.check(repo.main.commit(), DEPLOY)?.state;
      if (deploy === 'red') return later('the deploy failed', true);
      const look = notes.looks.at(-1);
      const pause = deploy !== 'green' ? PAUSE : look ? Math.max(0, Date.parse(look.at) + APART - clock.now()) : 0;
      if (pause && WAIT - (clock.now() - begun) >= pause) { await clock.pause(pause); continue; }
      if (deploy !== 'green') return later('the deploy is not done', true);
      if (pause) return say('look', `The pages were not right in look ${notes.looks.length} of ${LOOKS}:`, ...look.wrong.map((each) => `- ${each}`), `Run \`${isBack ? onward(ctx) : `${tool} live`}\` once more. It waits by itself until it is time to look again.`);

      const { own, files } = pagesOf(ctx, article);
      const other = await differences(ctx, files, web);
      const { wrong, notes: missed } = other.length ? { wrong: other } : await sights(ctx, own, { moves: !isBack && Boolean(article.scene), openCamera });
      if (!wrong.length) {
        notes.looks = [];
        return end('live', isBack ? `${id} is taken back: its page says so, and nothing leads to it any more.` : 'The pages are live and right:', ...own.map((place) => `- ${guide.site}${place}`),
          ...missed.map((each) => `This goes into your last message: ${each}.`), isBack ? `Tell the owner that it was taken back${because(ctx.run)}. A wake-up that was for it can go.` : 'The run is over.');
      }
      notes.looks.push({ at: clock.now().toISOString(), wrong });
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
      return say('withdraw', said, ...list, 'Take the article back at once, and tell the owner, with all of this:', `  ${tool} withdraw ${id} "${quotable(`the pages of the run ${name.run} were not right on the site: ${wrong[0]}`)}"`);
    }
  } catch (error) {
    if (error instanceof NoAnswer) return later(error.message);
    throw error;
  }
}
