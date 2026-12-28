// The course of one run of the Ring guide: what the name of its branch says, which files it may change, and the
// file that keeps where it stands (docs/design/ring-guide.md, sections 12, 13 and 17 to 19). Only the tool
// writes that file.

import { articlePath, readJson } from './article.mjs';
import { factPath } from './facts.mjs';
import { LIMITS } from './limits.mjs';

export const RUNS = 'docs/guide/runs';
export const runPath = (run) => `${RUNS}/${run}.json`;
/** What a run needs and nobody else: briefs, reports, verdicts, fetched pages. It stays out of git. */
export const scratchOf = (run) => `.scratch/guide/${run}`;

/** How the tool is called from this checkout: in a trial with the branch that stands in the place of `main`. */
export const toolOf = ({ onto }) => `${onto === 'main' ? '' : `GUIDE_MAIN=${onto} `}node tools/guide.mjs`;

const NAME = '[a-z0-9]+(?:-[a-z0-9]+)*';
const DAY = '\\d{4}-\\d{2}-\\d{2}';

/**
 * What the name of a branch says: `guide/karat` and later `guide/karat-2` make an article, `guide/recheck-metals-2027-09-27`
 * checks a theme again, `guide/withdraw-karat-2027-03-01` takes an article back.
 * @returns {{ kind: 'article'|'recheck'|'withdraw', run: string, id?: string, theme?: string } | null}
 */
export function runOf(branch) {
  const run = branch?.match(new RegExp(`^guide/(${NAME})$`))?.[1];
  if (!run) return null;
  const recheck = run.match(new RegExp(`^recheck-(${NAME})-${DAY}$`));
  if (recheck) return { kind: 'recheck', run, theme: recheck[1] };
  const withdraw = run.match(new RegExp(`^withdraw-(${NAME})-${DAY}$`));
  if (withdraw) return { kind: 'withdraw', run, id: withdraw[1] };
  return { kind: 'article', run, id: run.replace(/-\d+$/, '') };
}

/** The run of the branch that is checked out, `{ name }`, or `{ why }` when a command has nothing to do here. */
export function runHere(repo, command) {
  const name = runOf(repo.branch);
  return name ? { name } : { why: `\`${command}\` works on the branch of a run, guide/<id>, and this is ${repo.branch || 'no branch'}` };
}

/** The runs that took an article back, `{ run, file }` each. The day at the end of their names puts the newest last. */
export const backsOf = (files, id) => files.list(RUNS).map((file) => runOf(`guide/${file.replace(/\.json$/, '')}`)).filter((name) => name?.kind === 'withdraw' && name.id === id)
  .map(({ run }) => ({ run, file: readJson(files, runPath(run)) }));
/** The file of the newest of them, or null. */
export const backOf = (files, id) => backsOf(files, id).at(-1)?.file ?? null;

/**
 * The run on this computer that is taking an article back, `{ branch, files }`, or null. After its merge it goes on until the site shows
 * it, and its branch goes with that. One whose article was brought back since says nothing any more.
 */
export function withdrawalOf(repo, id) {
  const newest = readJson(repo.main, articlePath(id))?.status === 'withdrawn' ? backsOf(repo.main, id).at(-1)?.run : null;
  return repo.others().findLast(({ branch }) => {
    const name = runOf(branch);
    return name?.kind === 'withdraw' && name.id === id && (name.run === newest || !repo.main.exists(runPath(name.run)));
  }) ?? null;
}

/** What `npm run guide` makes. Nobody edits it by hand. */
export const isMade = (path) => /^(?:guide\/links\.json|sitemap\.xml|en\/guide\/.*|nl\/gids\/.*)$/.test(path);

/** A picture of an article: a file of its own folder, with nothing below that. */
const isPicture = (path, id) => path.startsWith(`guide/pictures/${id}/`) && /^[\w-]+\.(?:webp|jpg|svg)$/.test(path.slice(`guide/pictures/${id}/`.length));
/** What everybody reads of an article, and what passed its check. */
const isRead = (path, id) => ['en.md', 'nl.md', 'check.json'].some((name) => path === `docs/guide/${id}/${name}`) || isPicture(path, id);

/**
 * Whether a run may change a file (section 17). Each kind of run has its own file and what is made; beside that an article has
 * its sources, a recheck the facts of its theme with what the `articles` on it show, and a withdrawal the plan.
 * @param {string} path
 * @param {{ kind: string, run: string, id?: string, theme?: object|string|null, articles?: string[] }} of
 */
export function mayChange(path, { kind, run, id, theme = null, articles = [] }) {
  if (path === runPath(run) || isMade(path)) return true;
  if (kind === 'withdraw') return path === `docs/guide/${id}/article.json`;
  if (theme && path === factPath(theme)) return true;
  if (kind === 'recheck') return articles.some((each) => isRead(path, each));
  return isRead(path, id) || path === `docs/guide/${id}/article.json` || path === `guide/scenes/${id}.js`;
}

const COUNTS = () => ({ rounds: { en: 0, nl: 0 }, uncounted: 0, looks: 0, researcher: 0, starts: {}, idle: 0, tries: 0 });
/** What a recheck counts for each article by itself (section 19). `scene` says who found a fault in its scene once: `stills`, `shots` or the look. */
const OWN_COUNTS = () => ({ rounds: { en: 0, nl: 0 }, looks: 0, starts: {}, scene: [] });
/** What a recheck keeps of one article. `back` is why it gives the article up, and `told` when the lead heard last of the command that takes it off the site. */
export const newArticle = () => ({ counts: OWN_COUNTS(), lines: {}, back: null, told: null });

export const newRun = ({ run, id = null, kind, theme = null }, now) => ({
  run,
  article: id,
  /** The theme whose fact file it writes in: that of a recheck, and in the run of an article from the plan on (section 18). */
  theme,
  state: 'open',
  why: null,
  began: now.toISOString(),
  last: now.toISOString(),
  /** Milliseconds; the time between two calls counts for two hours at most. */
  worked: 0,
  commits: 0,
  counts: COUNTS(),
  wakes: [],
  /** Who it stands still for, and before which step. */
  waits: null,
  /** The questions of the plan as they were accepted, and how many came up on the way. */
  questions: null,
  asked: 0,
  /** Whether it brings back an article that was taken back. Then nothing that was read or seen before counts. */
  back: false,
  /** What `land` keeps: the commit that it brought to GitHub last; for each check that was started anew for its age the commit, and how often it had run by then; and what it has stopped for or told already. */
  pushed: null,
  renewed: {},
  told: [],
  /** What `confirm` found: number to `{ sum, at }`. */
  confirmed: {},
  /** What did not pass a check: see `answerOf` in next.mjs for what counts as an answer to it. */
  failed: [],
  /** The older facts in doubt that were judged once in this run. */
  judged: [],
  /** How many rounds there were, and the one under way: which parts it has, and which of them have been read. */
  rounds: 0,
  round: null,
  /** The names of the lines as they were at the end of the last round, for each language. */
  lines: {},
  /** What was handed out last and has not come back. */
  handed: null,
  handouts: 0,
  steps: [],
  readings: [],
  left: [],
  injection: [],
  /** Every word of the owner, and those that have not reached their agent yet. */
  owner: [],
  words: [],
  ...(kind === 'recheck' ? {
    /** Its articles, each as `newArticle` makes it. */
    articles: {},
    /** What came of the sources that it opened, number to `{ ok, opened, why, places }`, until it has looked at all of them. */
    tried: {},
    /** What was not found today and has its time, number to the words and the address for which was looked: others may be there. */
    sought: {},
    /** The older fact of each doubt, and the article whose checkers judge it. The doubts that are over because they let both facts stand are in `cleared`. */
    doubts: {},
    cleared: [],
    /** Why it was due, and what it found, in lines for the last message. */
    due: null,
    found: [],
  } : {}),
});

/** A run goes on at the owner's word: every count begins at zero. */
export function anew(run, now) {
  Object.assign(run, { state: 'open', why: null, last: now.toISOString(), worked: 0, wakes: [], counts: COUNTS(), waits: null });
  for (const article of Object.values(run.articles ?? {})) article.counts = OWN_COUNTS();
}

/** Lets the clock run. While a run waits for somebody no time counts; `last` of a run that stopped stays the moment it did. */
export function tick(run, now) {
  if (run.state !== 'open') return;
  if (!run.waits) run.worked += Math.min(Math.max(now - Date.parse(run.last), 0), LIMITS.gap);
  run.last = now.toISOString();
}

/** How many wake-ups in a row brought no commit, up to now. */
export const barren = (run) => { let count = 0; while (count < run.wakes.length && run.wakes.at(-1 - count).commits === run.commits) count += 1; return count; };

/** Notes a wake-up, when it is at least an hour after the one before. */
export function wake(run, now) {
  const last = run.wakes.at(-1);
  if (!last || now - Date.parse(last.at) >= LIMITS.wakeApart) run.wakes.push({ at: now.toISOString(), commits: run.commits });
  Object.assign(run.counts, { uncounted: 0, idle: 0, tries: 0 });
}

/** The runs of these branches that have not merged and were not given up. `file` is null for one that has not begun. */
export function runsOn(repo, branches) {
  return branches.flatMap(({ branch, files }) => {
    const name = runOf(branch);
    if (!name || repo.main.exists(runPath(name.run))) return [];
    let file = null;
    try { file = JSON.parse(files.read(runPath(name.run))); } catch { /* it has not begun */ }
    return file?.state === 'given up' ? [] : [{ ...name, state: file?.state ?? null, theme: file?.theme ?? null, files, file }];
  });
}

/** The runs on the other branches of this computer that hold a theme. */
export const holders = (repo) => runsOn(repo, repo.others()).filter((run) => run.file);

/** `3 hours`, `2 days`: how long ago something was. */
export function ago(from, now) {
  const minutes = Math.max(0, Math.round((now - Date.parse(from)) / 60_000));
  const say = (count, unit) => `${count} ${unit}${count === 1 ? '' : 's'}`;
  if (minutes < 60) return say(minutes, 'minute');
  if (minutes < 48 * 60) return say(Math.round(minutes / 60), 'hour');
  return say(Math.round(minutes / 1_440), 'day');
}
