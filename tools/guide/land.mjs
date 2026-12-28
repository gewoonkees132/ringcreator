// `land` of the Ring guide (docs/design/ring-guide.md, section 18): takes the newest `main` in, makes the pages anew,
// has the gate and the tests of this computer look, opens the pull request, and merges once GitHub has checked it.
//
// It can be run again and again, and each time does what is left. Git, GitHub, the tests and the clock are handed in.

import { articlePath, readJson, withStatus } from './article.mjs';
import { answer, sleep, stop } from './faults.mjs';
import { judge, told } from './gate.mjs';
import { LIMITS } from './limits.mjs';
import { makeCommand } from './make.mjs';
import { NoAnswer } from './repo.mjs';
import { isMade, runHere, runPath } from './runs.mjs';
import { commit, contextOf, onward, planOfRun, rest, save, settle, wakeUp } from './work.mjs';
import { settleArticles, themeOf } from './yearly.mjs';

/** What has to be green on the commit itself (D200). Both come from GitHub Actions. */
export const CHECKS = ['tests', 'guide gate'];
export const ACTIONS = 'github-actions';
/** GitHub takes a check that is at most seven days old. */
const OLD = 6 * 86_400_000;
/** GitHub marks a pull request as merged by itself, a moment after its commit stands on `main`. */
const MARKED = { tries: 20, pause: 3_000 };

const list = (words) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0]);

/** What the pull request says: what it brings, and how it merges. */
function wordsOf(ctx) {
  const { name, id, view } = ctx;
  const how = 'It merges by itself once the checks `tests` and `guide gate` are green (docs/design/ring-guide.md, sections 17 and 18). The conversation is locked: a mistake in an article is an issue of its own.';
  if (name.kind === 'recheck') return { title: `The yearly check: ${themeOf(ctx).en.name}`, body: `The facts of this theme of the Ring guide were looked for again at their sources, and what rests on one that changed says so now. What was found stands in \`${runPath(name.run)}\`.\n\n${how}` };
  const question = view.texts.en?.title?.text ?? id;
  if (name.kind === 'withdraw') return { title: `Taken back: ${question}`, body: `The article \`${id}\` leaves the Ring guide. Its page keeps its address and says that it was taken back, and \`${runPath(name.run)}\` says why.\n\n${how}` };
  return { title: question, body: `The article \`${id}\` of the Ring guide: its texts, its facts, its scene, and the pages that are made from them.\n\n${how}` };
}

/** It goes back to the route, which hands out what is left. */
function back(ctx, reasons) {
  ctx.run.counts.tries += 1;
  ctx.run.reasons = reasons;
  save(ctx);
  return answer(ctx, 'next', 9, ['It cannot merge yet:', ...reasons.map((reason) => `- ${reason}`), `Run \`${ctx.tool} next\`: it hands out what is left.`]);
}

const isBack = (ctx) => ctx.name.kind === 'withdraw';
const isYearly = (ctx) => ctx.name.kind === 'recheck';

/** GitHub is at work. A run has its wake-up; a withdrawal may not, and the signal of T3 can fail to come. */
const wait = (ctx, pull, why) => answer(ctx, 'wait', 9, [
  `GitHub checks ${pull.url}: ${why}.`,
  `${isBack(ctx) ? `Tell the owner that ${ctx.id} is being taken back, and still stands on the site. ` : ''}Call \`link_pull_request\` with that address when you have not yet, and \`watch_pull_request\`, ${
    isBack(ctx) ? `${wakeUp(ctx)}, ` : ''}and end your turn. When you are woken, run \`${onward(ctx)}\`.`,
]);

// ── A withdrawal ────────────────────────────────────────────────────────────

/** Taking an article back is one word in its plan. `main` may have brought another plan, so it is written each time. */
function markBack({ repo, id }) {
  if (readJson(repo, articlePath(id))?.status === 'live') repo.write(articlePath(id), withStatus(repo.read(articlePath(id)), 'withdrawn'));
}

/** It has no route that could repair something, and waits for nobody's word: what holds it back is told each time, and the same command tries again. */
function held(ctx, kind, why, reasons = []) {
  save(ctx);
  return answer(ctx, kind, 9, [`${ctx.id} still stands on the site: ${why}.`, ...reasons.map((reason) => `- ${reason}`), rest(ctx)]);
}
/** `what` are the names of the very things that hold it back, so that they are told before they are passed over. */
function stopIt(ctx, why, reasons = [], what = []) {
  ctx.run.told = [...(ctx.run.told ?? []), ...what];
  return isBack(ctx) ? held(ctx, 'stopped', why, reasons) : stop(ctx, why, reasons);
}
const sleepOn = (ctx, step, why) => (isBack(ctx) ? held(ctx, 'wake', why) : sleep(ctx, step, why));
/** Whether it may go on past something. A run that was stopped for it is open again only at the owner's word, and a withdrawal has told it. */
const isAnswered = ({ run }, what) => (run.told ?? []).includes(what);

// ── What is left to do ──────────────────────────────────────────────────────

const [nameOfPull, nameOfCheck] = [({ number }) => `pull request ${number}`, ({ id }) => `check ${id}`];

/** The pull request of this branch, opened and locked when it is not there. One that somebody closed comes back as it is. */
function pullOf(ctx, hub) {
  const { repo } = ctx;
  let pull = hub.pull(repo.branch);
  if (pull?.state === 'closed' && !isAnswered(ctx, nameOfPull(pull))) return pull;
  if (pull?.state !== 'open') pull = hub.open({ branch: repo.branch, ...wordsOf(ctx) });
  // Nobody can write there, so nobody can tell an agent there what to do.
  if (!pull.isLocked) hub.lock(pull.number);
  return pull;
}

/** What GitHub says of this commit: null when both checks are green, or what has to happen first. */
function checksOf(ctx, hub, pull, head) {
  const checks = CHECKS.map((name) => ({ name, ...(hub.check(head, { name, app: ACTIONS }) ?? { state: 'missing' }) }));
  const named = (state) => checks.filter((check) => check.state === state).map(({ name }) => name);
  const red = checks.filter(({ state }) => state === 'red');
  const again = (which) => { for (const { id } of which) hub.rerun(id); };
  const { run } = ctx;
  if (red.length) {
    // What a check went through before it was started anew for its age says nothing of what it is now.
    const since = ({ name }) => (run.renewed?.[name]?.head === head ? run.renewed[name].attempt : 0);
    const twice = red.filter((check) => hub.attemptOf(check.id) - since(check) > 1 && !isAnswered(ctx, nameOfCheck(check)));
    if (twice.length) return stopIt(ctx, `${list(twice.map(({ name }) => name))} is red on GitHub for the second time`, twice.flatMap(({ id }) => hub.logOf(id)), twice.map(nameOfCheck));
    again(red);
    return wait(ctx, pull, `${list(named('red'))} was red, and starts once more, because GitHub itself can fail`);
  }
  const old = checks.filter(({ state, at }) => state === 'green' && ctx.now - Date.parse(at) > OLD);
  if (old.length) {
    run.renewed = { ...run.renewed, ...Object.fromEntries(old.map(({ name, id }) => [name, { head, attempt: hub.attemptOf(id) }])) };
    save(ctx);
    again(old);
    return wait(ctx, pull, `${list(old.map(({ name }) => name))} was green too long ago for GitHub, and starts anew`);
  }
  const open = [...named('missing'), ...named('running')];
  return open.length ? wait(ctx, pull, `${list(open)} ${open.length > 1 ? 'have' : 'has'} not ended yet`) : null;
}

/** The run stands on `main`: what is left is the branch on GitHub. */
async function merged(ctx, hub, pause) {
  const { repo, name } = ctx;
  const done = answer(ctx, 'merged', 10, [`The run ${name.run} is on ${repo.onto}. Run \`${onward(ctx)}\`: ${isBack(ctx) ? 'it looks whether the site has it' : 'it names what is left'}.`]);
  if (!repo.headOf(repo.branch)) return done;
  for (let tries = 0; tries < MARKED.tries; tries += 1) {
    if (hub.pull(repo.branch)?.state !== 'open') { hub.removeBranch(repo.branch); return done; }
    await pause(MARKED.pause);
  }
  return { ...done, lines: [...done.lines, `GitHub does not say yet that the pull request has merged, so the branch ${repo.branch} still stands there.`] };
}

/** One time through what is left. `null` when `main` moved at the last moment, and it starts again. */
function attempt(ctx, { hub, test }) {
  const { repo, run, now, id } = ctx;
  commit(ctx); // a turn may have been cut off here, with the pages made and nothing of it kept
  const { conflicts, tool } = repo.bringMain(isBack(ctx) ? { remade: (path) => isMade(path) || path === articlePath(id) } : { kept: planOfRun(ctx) });
  if (conflicts.length) return stopIt(ctx, `main and this run both changed ${conflicts.join(', ')}`);
  if (tool) { save(ctx); return answer(ctx, 'again', null, ['The tool itself has changed on main, so it starts anew.']); }
  if (isBack(ctx)) markBack(ctx);
  // An article that has just gone off the site is as it is on `main`, whatever the check had changed in it.
  if (isYearly(ctx)) settleArticles(ctx);
  makeCommand({ repo, now }); // what keeps the pages from being made, the gate names too
  commit(ctx);
  const { reasons } = judge({ branch: repo.branch, change: repo.change(), main: repo.main, now });
  const said = told(reasons.map(({ what }) => what));
  if (reasons.some(({ own }) => own)) return back(ctx, said);
  if (reasons.length) return stopIt(ctx, 'the gate refuses it, and no agent of this run can repair that', said);
  run.reasons = [];

  const head = repo.head();
  if (repo.headOf(repo.branch) !== head) {
    if (!isBack(ctx) && run.counts.tries >= LIMITS.tries) return sleep(ctx, 9, `it tried to merge ${LIMITS.tries} times`);
    let tested = test();
    if (!tested.ok) tested = test();
    if (!tested.ok) return stopIt(ctx, 'the tests fail on this computer', tested.lines);
    run.counts.tries += 1;
    run.pushed = head;
    save(ctx);
    const pushed = repo.push(repo.branch);
    if (pushed.isBehind) return stopIt(ctx, `${repo.branch} on GitHub has something that is not of this run`);
    if (!pushed.ok) return sleepOn(ctx, 9, `the branch did not get to GitHub: ${pushed.why}`);
  }
  const pull = pullOf(ctx, hub);
  if (pull.state === 'closed') return stopIt(ctx, `somebody closed the pull request ${pull.url}`, [], [nameOfPull(pull)]);
  const open = checksOf(ctx, hub, pull, head);
  if (open) return open;
  const done = repo.push(repo.onto);
  if (done.ok) return { kind: 'merged' };
  return done.isBehind ? null : sleepOn(ctx, 10, `GitHub does not let it on ${repo.onto}: ${done.why}`);
}

/**
 * Brings the run of this branch to `main`, as far as it can go now.
 * @param {{ repo: object, hub: object, clock: { now: () => Date, pause: (ms: number) => Promise<void> }, test: () => { ok: boolean, lines: string[] } }} call
 *   `hub` is what `gitHub` in hub.mjs gives; `test` runs what the hook runs before a push
 * @returns {Promise<{ kind: string, step: number|null, lines: string[] }>} `kind` is `merged`, `wait` while GitHub checks, `next` when the
 *   route has something to repair, `wake` when nothing can be done now, `stopped`, `again` when the tool itself has changed, or `wrong`
 */
export async function land({ repo, hub, clock, test }) {
  const { name, why: unfit } = runHere(repo, 'land');
  const refuse = (...lines) => ({ kind: 'wrong', step: null, lines });
  if (unfit) return refuse(unfit);
  const ctx = contextOf({ repo, name, now: clock.now() });
  settle(ctx);
  ctx.run = readJson(repo, runPath(name.run));
  const wake = (why) => { if (ctx.run) save(ctx); return answer(ctx, 'wake', 9, [`GitHub does not answer (${why}).`, rest(ctx)]); };
  const net = repo.fetch();
  if (!net.ok) return wake(net.why);
  if (isYearly(ctx) && !themeOf(ctx)) return refuse(`${repo.branch} names no theme`);
  try {
    if (repo.main.exists(runPath(name.run))) return await merged(ctx, hub, clock.pause);
    if (!ctx.run) return refuse(`There is no run on ${repo.branch} yet: \`${onward(ctx)}\` begins one`);
    if (ctx.run.state !== 'open') return refuse(`The run ${name.run} is ${ctx.run.state}: \`${ctx.tool} next\` says what moves it`);
    // The clock of a run is that of `next`. For a withdrawal, which has none, this is when it was last tried.
    if (isBack(ctx)) { ctx.run.last = ctx.now.toISOString(); save(ctx); }
    for (;;) {
      const done = attempt(ctx, { hub, test });
      if (done?.kind === 'merged') { repo.fetch(); return await merged(ctx, hub, clock.pause); }
      if (done) return done;
      const again = repo.fetch();
      if (!again.ok) return wake(again.why);
    }
  } catch (error) {
    if (error instanceof NoAnswer) return wake(error.message);
    throw error;
  }
}
