// The course of one run of the Ring guide: what the name of its branch says, which files it may change, and the
// file that keeps where it stands (docs/design/ring-guide.md, sections 12, 13 and 17 to 19). Only the tool
// writes that file.

import { factPath } from './facts.mjs';
import { LIMITS } from './limits.mjs';

export const RUNS = 'docs/guide/runs';
export const runPath = (run) => `${RUNS}/${run}.json`;
/** What a run needs and nobody else: briefs, reports, verdicts, fetched pages. It stays out of git. */
export const scratchOf = (run) => `.scratch/guide/${run}`;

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

/** What `npm run guide` makes. Nobody edits it by hand. */
export const isMade = (path) => /^(?:guide\/links\.json|sitemap\.xml|en\/guide\/.*|nl\/gids\/.*)$/.test(path);

/** The files of an article that people and agents write. */
export const isSource = (path, { id, theme }) => [`docs/guide/${id}/article.json`, `docs/guide/${id}/en.md`, `docs/guide/${id}/nl.md`, `guide/scenes/${id}.js`].includes(path)
  || (theme && path === factPath(theme))
  || (path.startsWith(`guide/pictures/${id}/`) && /^[\w-]+\.(?:webp|jpg|svg)$/.test(path.slice(`guide/pictures/${id}/`.length)));

/** Whether a run may change a file (section 17): its sources, what passed its check, its own file, and what is made. */
export const mayChange = (path, { id, run, theme }) => isSource(path, { id, theme }) || path === `docs/guide/${id}/check.json` || path === runPath(run) || isMade(path);

const COUNTS = () => ({ rounds: { en: 0, nl: 0 }, uncounted: 0, looks: 0, researcher: 0, starts: {}, idle: 0, tries: 0 });

export const newRun = ({ run, id }, now) => ({
  run,
  article: id,
  /** The theme whose fact file it writes in, from the plan on (section 18). */
  theme: null,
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
});

/** A run goes on at the owner's word: every count begins at zero. */
export function anew(run, now) {
  Object.assign(run, { state: 'open', why: null, last: now.toISOString(), worked: 0, wakes: [], counts: COUNTS(), waits: null });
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
