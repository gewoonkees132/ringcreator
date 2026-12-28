// `due` of the Ring guide (docs/design/ring-guide.md, section 20): what the thread of the yearly check calls every
// Monday. It goes on with the check that is under way in this checkout, or begins one for the theme that needs it most,
// from the newest `main`. When none does, it says which theme comes up next, and it always names the runs that lie still.

import { articlesOn, parseFacts, readJson } from './article.mjs';
import { dayOf, daysBetween, factPath, isUnfoundFor } from './facts.mjs';
import { LIMITS } from './limits.mjs';
import { notesPath } from './live.mjs';
import { factsInUse } from './recheck.mjs';
import { holders, newRun, runOf, runPath, scratchOf, toolOf } from './runs.mjs';
import { quietRuns } from './status.mjs';
import { offFirst, settle } from './work.mjs';

const DAY = 86_400_000;
const GUIDE = 'docs/guide/guide.json';
const later = (day, by) => new Date(Date.parse(`${day}T00:00:00Z`) + by).toISOString().slice(0, 10);

/**
 * What of a theme needs a yearly check first: a doubt, a fact that was not found, or the one that was read longest ago. What counts are
 * the facts under the lines of its live articles, with a doubt about what was not found for one of them. One that the check itself did not
 * find counts by that day alone, however long ago it was read: before its time the check would pass it over.
 * @returns {{ theme: object, why: string, after: string, isTrouble: boolean, read: string } | null} it is due on the days after `after`
 */
function needOf(theme, { files, guide, today }) {
  const articles = articlesOn(files, theme, guide);
  const used = factsInUse(files, articles);
  const all = parseFacts(files.read(factPath(theme)) ?? '').facts;
  const facts = all.filter((fact) => used.has(fact.number) && fact.read);
  if (!facts.length) return null;
  const byAge = facts.toSorted((one, other) => (one.read < other.read ? -1 : one.read > other.read ? 1 : 0));
  const found = byAge.filter((fact) => !fact.failed);
  const needs = [
    ...all.filter((fact) => fact.doubt && !fact.dropped && (used.has(fact.number) || isUnfoundFor(fact, articles))).map((fact) => ({ why: `${fact.number} is in doubt: ${fact.doubt.why}`, after: '', isTrouble: true })),
    ...facts.filter((fact) => fact.failed).map((fact) => ({ why: `${fact.number} was not found on ${fact.failed}`, after: later(fact.failed, LIMITS.again - DAY), isTrouble: true })),
    ...found.slice(0, 1).map((fact) => ({ why: `${fact.number} was read on ${fact.read}`, after: later(fact.read, LIMITS.due), isTrouble: false })),
  ];
  // Of what is due trouble comes first; when nothing is, what comes up soonest.
  return { theme, read: (found[0] ?? byAge[0]).read, ...(needs.find((need) => need.after < today) ?? needs.reduce((one, other) => (other.after < one.after ? other : one))) };
}

/** First what is in doubt or was not found, and then what was read longest ago. */
const byNeed = (one, other) => other.isTrouble - one.isTrouble || (one.read < other.read ? -1 : one.read > other.read ? 1 : 0);

/** The yearly check that is under way in this checkout, with what there is to do for it, or null when there is none. */
function underWay({ repo, name, tool }) {
  if (name?.kind !== 'recheck') return null;
  const run = readJson(repo, runPath(name.run));
  if (repo.main.exists(runPath(name.run))) {
    if (readJson(repo, notesPath(name.run))?.over) return null;
    return { kind: 'open', lines: [`The yearly check ${name.run} is on main, and its pages were not seen on the site yet. Run \`${tool} next\`: it says what is left.`] };
  }
  if (run?.state === 'given up') return null;
  if (run?.state === 'stopped') {
    return { kind: 'stopped', lines: [...offFirst({ repo, run, tool }), `The yearly check ${name.run} is stopped: ${run.why}. It keeps this checkout, and no other one begins here before the owner has answered. Tell the owner once more what it needs, and end.`] };
  }
  return { kind: 'open', lines: [`The yearly check ${name.run} is under way here. Run \`${tool} next\`: it goes on with it. When this thread has no wake-up for it, make the one of section 13 first.`] };
}

/** The yearly checks on the other branches of this computer that are not over, `{ run, folder, isStopped }` each. */
const checksOf = (repo) => repo.others().flatMap(({ branch, files, folder }) => {
  const name = runOf(branch);
  const state = name?.kind === 'recheck' && !repo.main.exists(runPath(name.run)) ? readJson(files, runPath(name.run))?.state : null;
  return ['open', 'stopped'].includes(state) ? [{ branch, run: name.run, folder, isStopped: state === 'stopped' }] : [];
});

/** Why nothing can begin in this checkout, or null. */
function occupied(repo, name) {
  if (name?.kind === 'recheck') return null; // it is over, or this is not asked
  const what = name ? `the run ${name.run} is` : [repo.onto, 'main'].includes(repo.branch) ? `${repo.branch} is` : null;
  if (what) return `${what} checked out here`;
  const changes = repo.changes();
  if (changes.length) return `there are changes here that are not committed (${changes.slice(0, 3).join(', ')}${changes.length > 3 ? ' and more' : ''})`;
  return repo.change().changed.length ? `${repo.branch ?? 'this checkout'} has commits of its own` : null;
}

/**
 * @param {{ repo: object, now: Date }} call
 * @returns {{ kind: string, step: null, lines: string[] }} `kind` is `begun` or `open` when there is something to do; `stopped`, `none` or `wait` when
 *   there is not; `again` when the tool itself is another one now; `wrong` when this is no checkout for it
 */
export function due({ repo, now }) {
  const said = [];
  const tool = toolOf(repo);
  const quiet = () => { const lines = quietRuns({ repo, now }); return lines.length ? ['', 'Runs that lie still. The owner hears of them too:', ...lines.map((line) => `- ${line}`)] : []; };
  const say = (kind, ...lines) => ({ kind, step: null, lines: [...said, ...lines, ...(kind === 'wrong' ? [] : quiet())] });

  settle({ repo, said });
  const net = repo.fetch();
  const name = runOf(repo.branch);
  const own = underWay({ repo, name, tool });
  if (own) return say(own.kind, ...own.lines);
  const why = occupied(repo, name);
  if (why) return say('wrong', `\`due\` wants a checkout on which nothing else is at work, and ${why}. The thread "Ring guide · yearly check" has one of its own.`);
  if (!net.ok) return say('wait', `GitHub does not answer (${net.why}), so nothing begins. Next Monday it looks again.`);

  // One theme comes after the other, wherever the check of the one is at work.
  const checks = checksOf(repo);
  const other = checks.find(({ folder }) => folder !== null);
  if (other) return say('none', `The yearly check ${other.run} is under way in another checkout, ${other.folder}${other.isStopped ? ', and waits there for the owner' : ''}. No other one begins before it is over.`);
  // What is left here of a check that is over is nothing that anybody misses.
  const left = repo.changes();
  if (left.length) repo.putAside(left, `${scratchOf(name.run)}/left`);
  // One whose worktree is gone goes on here.
  const [lost] = checks;
  const again = () => say('again', 'The tool itself is another one there, so it starts anew.');
  if (lost) {
    said.push(`${lost.branch} was checked out nowhere, and this checkout goes on with it.`);
    return repo.goTo(lost.branch).tool ? again() : due({ repo, now });
  }
  if (repo.goTo(null).tool) return again();

  const guide = readJson(repo, GUIDE);
  const today = dayOf(now);
  const needs = guide.themes.map((theme) => needOf(theme, { files: repo.main, guide, today })).filter(Boolean).sort(byNeed);
  if (!needs.length) return say('none', 'There is no live article yet, so there is nothing to check.');
  const held = new Map(holders(repo).map((run) => [run.theme, run]));
  const isDue = (need) => need.after < today;
  const passed = needs.filter((need) => isDue(need) && held.has(need.theme.id)).map((need) => `${need.theme.en.name} is due too, and the run ${held.get(need.theme.id).run} has that theme (${need.why}). It has its turn once that one is over.`);
  const next = needs.find((need) => isDue(need) && !held.has(need.theme.id));
  if (!next) {
    const soon = needs.filter((need) => !isDue(need)).sort((one, other) => (one.after < other.after ? -1 : 1))[0];
    return say('none', passed.length ? 'Nothing can begin now.' : 'Nothing is due.', ...passed, ...(soon ? [`The next theme is ${soon.theme.en.name}: ${soon.why}, so it comes up on the first Monday after ${soon.after}.`] : []));
  }

  // A theme can have two checks on one day, and one that was given up keeps its branch.
  let day = today;
  const branches = new Set(repo.others().map(({ branch }) => branch));
  const branchOf = () => `guide/recheck-${next.theme.id}-${day}`;
  while (branches.has(branchOf()) || repo.main.exists(runPath(runOf(branchOf()).run))) day = later(day, DAY);
  repo.goTo(branchOf());
  const { run } = runOf(repo.branch);
  const reason = next.isTrouble ? next.why : `${next.why}, ${daysBetween(next.read, today)} days ago`;
  repo.write(runPath(run), `${JSON.stringify({ ...newRun(runOf(repo.branch), now), due: reason }, null, 2)}\n`);
  return say('begun', `The yearly check of the theme ${next.theme.en.name} begins here, on the branch ${repo.branch}: ${reason}.`,
    `First make the wake-up of section 13 for this run. Then run \`${tool} next\` (up to 10 minutes: it opens the sources of the theme), and go on as sections 12, 13 and 20 say.`, ...passed);
}
