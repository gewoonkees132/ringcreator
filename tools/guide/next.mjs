// The route of a run (docs/design/ring-guide.md, sections 12, 13 and 19): takes in what the last agent did,
// finds the first step that is not done, holds the run against the limits, and says what to do.
//
// Nothing is remembered but the files, so a run goes on from any stop. Git, the clock, the web and chance come
// in from outside: the tests play the whole route without them.

import { articlePath, articlesIn, checkPath, readJson, withStatus } from './article.mjs';
import { checkPlan } from './check.mjs';
import { answer, found, isHere, leftovers, over, sleep, stop, stopped } from './faults.mjs';
import { LIMITS } from './limits.mjs';
import { hasOlderRings, makesStills, readShots, shotsFolder, writeCheck } from './look.mjs';
import { anew, backOf, barren, holders, newRun, runHere, runOf, runPath, tick, toolOf, wake, withdrawalOf } from './runs.mjs';
import { AGENTS, building, checking, command, confirmItself, LANGUAGE, looking, research, roundSum, STEPS, writing } from './steps.mjs';
import { takeIn, workOf } from './takein.mjs';
import { because, commit, contextOf, MINUTES, onward, planOfRun, save, settle } from './work.mjs';
import { liveOn, themeOf, yearly, yearlyHasMerged } from './yearly.mjs';

function hasMerged(ctx, { stop: isStop, resume: isResume, giveUp: isGivenUp }) {
  const { repo, id, name, guide, said, tool } = ctx;
  const isOrder = [isStop, isResume, isGivenUp].some((order) => order !== undefined);
  const run = readJson(repo, runPath(name.run)) ?? readJson(repo.main, runPath(name.run)) ?? { readings: [], left: [], injection: [] };
  if (name.kind === 'recheck') return yearlyHasMerged(ctx, run, isOrder);
  const { address, status } = readJson(repo.main, articlePath(id)) ?? readJson(repo, articlePath(id));
  const tell = (kind, more, before, now) => ({ kind, step: 11, ...more, lines: [
    ...said,
    ...(isOrder ? [`Your order was not noted: this run has merged, and nothing is written in it any more. If the article is wrong, \`${tool} withdraw ${id} "<why>"\` takes it back.`, ''] : []),
    before,
    `${now}: delete the wake-up of this thread, and end with a message that has all of this:`,
    '',
    `- ${guide.site}/en/guide/${address.en}/`,
    `- ${guide.site}/nl/gids/${address.nl}/`,
    ...(run.readings.length ? ['', 'What the readings found:', ...found(run)] : []),
    ...leftovers(run),
  ] });
  const going = withdrawalOf(repo, id);
  if (going) {
    const withdrawal = { name: runOf(going.branch), id, run: readJson(going.files, runPath(runOf(going.branch).run)), tool };
    const command = onward(withdrawal);
    return tell('command', { command: command.slice(tool.length + 1) }, `${id} is being taken back${because(withdrawal.run)}. Run \`${command}\` (up to ${MINUTES.live} minutes): it goes on with that.`, 'When it says that this is done, the run is over');
  }
  if (status !== 'live') return tell('over', {}, `${id} was taken back${because(backOf(repo.main, id))}.`, 'The run is over');
  return tell('command', { command: 'live' }, `The article is on main. Run \`${tool} live\` (up to ${MINUTES.live} minutes): it looks whether the pages are live and right.`, 'When it says they are, the run is over');
}

// ── The route ───────────────────────────────────────────────────────────────

/** What keeps the plan from being whole. */
function planProblems(ctx) {
  const { repo, run, id, guide } = ctx;
  const article = readJson(repo, articlePath(id));
  const before = readJson(repo.main, articlePath(id));
  const others = [...articlesIn(repo.main).filter((other) => other.id !== id), ...holders(repo).filter((other) => other.id && other.id !== id).map((other) => ({ article: readJson(other.files, articlePath(other.id)) }))];
  const taken = Object.fromEntries(['en', 'nl'].map((language) => [language, others.map(({ article: each }) => each?.address?.[language]).filter(Boolean)]));
  const library = { designs: readJson(repo, 'library/designs.json'), facts: readJson(repo, 'library/facts.json') };
  const problems = checkPlan({ id, article, guide, library: library.designs && library.facts ? library : null, taken, before: run.questions ?? before?.questions ?? [], asked: run.asked }).map(({ what }) => what);
  if (article?.status === 'withdrawn') problems.push('its status is "withdrawn", and a run brings a live article: `withdraw` takes one back');
  if (article && before) {
    const isForSomethingElse = run.back || (makesStills(ctx.view) && hasOlderRings(repo, ctx.check));
    if (!run.questions && !isForSomethingElse && !(article.questions?.length > before.questions.length)) problems.push('this article is on main already: a later run begins with the question it is for, at the end of "questions"');
    if (JSON.stringify(article.address) !== JSON.stringify(before.address)) problems.push(`an address that is live never changes: this one keeps "${before.address.en}" and "${before.address.nl}"`);
  }
  return problems;
}

/** Whether the run stands still before this step, and for whom. */
function waiting(ctx, step) {
  const waits = Object.entries(ctx.view.article?.waits ?? {}).map(([before, whom]) => ({ step: Number(before), whom })).filter((each) => each.step <= step).sort((one, other) => one.step - other.step)[0];
  if (!waits) { ctx.run.waits = null; return null; }
  ctx.run.waits = { ...waits, since: ctx.run.waits?.since ?? ctx.now.toISOString() };
  save(ctx);
  return answer(ctx, 'waits', waits.step, [
    `The run waits before step ${waits.step}, ${STEPS[waits.step]}, for ${waits.whom}. No limit counts.`,
    `Delete the wake-up of this thread, and end with that. When the build thread says that ${waits.whom} is there, take the entry "${waits.step}" out of \`waits\` in ${articlePath(ctx.id)}, make a new wake-up and run \`${ctx.tool} next\`.`,
  ]);
}

/**
 * An article that was taken back can be brought back. Something in it may not be right, so nothing that was read or seen before counts.
 * When it happens to a run that is under way, the owner says first whether that goes on.
 */
function bringBack(ctx) {
  const { repo, run, id } = ctx;
  if (run.back || readJson(repo.main, articlePath(id))?.status !== 'withdrawn') return null;
  run.back = true;
  repo.write(checkPath(id), writeCheck({ stills: ctx.check.stills }));
  if (readJson(repo, articlePath(id))) repo.write(articlePath(id), withStatus(repo.read(articlePath(id)), 'live'));
  return run.steps.length ? stop(ctx, `the article was taken back on main while this run was under way${because(backOf(repo.main, id))}`) : null;
}

/** Finds the first step that is not done, and gives it out. */
async function route(ctx) {
  const { repo, run } = ctx;
  for (let turn = 0; turn < 20; turn += 1) {
    if (ctx.stop) return stop(ctx, ctx.stop);
    const problems = planProblems(ctx);
    if (problems.length) {
      const tried = run.counts.starts[1] ?? 0;
      if (run.worked >= LIMITS.work) return stop(ctx, 'it has worked for 48 hours', problems);
      if (run.counts.idle >= LIMITS.idle) return sleep(ctx, 1, 'the plan is not whole, and it was asked for twice');
      if (tried >= LIMITS.inRow) return stop(ctx, `the plan was tried ${LIMITS.inRow} times, and it is not whole`, problems);
      run.counts.starts[1] = tried + 1;
      run.handed = { step: 1, at: ctx.now.toISOString(), before: workOf(ctx) };
      run.steps.push({ at: ctx.now.toISOString(), step: 1 });
      save(ctx);
      return answer(ctx, 'lead', 1, [`Step 1 of 11, the plan. It is yours: \`${articlePath(ctx.id)}\` (sections 5 and 7).`, ...problems.map((problem) => `- ${problem}`), `Then run \`${ctx.tool} next\`.`]);
    }
    const theme = ctx.view.theme.id;
    if (run.theme !== theme) {
      const holder = holders(repo).find((other) => other.theme === theme);
      if (holder) return stop(ctx, `the run ${holder.run} (${holder.state}) has the theme ${theme}, and a theme has one run at a time`);
      run.theme = theme;
    }
    run.questions = ctx.view.article.questions;
    delete run.counts.starts[1];

    // A round that has begun is read to its end, as long as the text is what it was dealt for.
    if (run.round && roundSum(ctx.view, run.round.language) !== run.round.sum) run.round = null;
    if (run.round) return checking(ctx, run.round.language === 'en' ? 4 : 6);

    const isStill = (step) => waiting(ctx, step);
    const steps = [
      [2, async () => ((await confirmItself(ctx)) ? 'again' : research(ctx))],
      [3, () => writing(ctx, 3)],
      [4, () => checking(ctx, 4)],
      [5, () => writing(ctx, 5)],
      [6, () => checking(ctx, 6)],
      [7, () => building(ctx)],
      [8, () => looking(ctx)],
      [9, () => command(ctx, 9, 'land')],
    ];
    let done = null;
    for (const [step, find] of steps) {
      const still = isStill(step);
      if (still) return still;
      done = await find();
      if (done) break;
      delete run.counts.starts[step];
    }
    if (done !== 'again') return done;
  }
  throw new Error('next goes round and round: this is a fault in tools/guide/next.mjs');
}

// ── Orders of the lead (section 13) ─────────────────────────────────────────

function wrongOrder({ stop: why, resume, words, giveUp }) {
  const has = (text) => typeof text === 'string' && text.trim();
  if ([why, resume, giveUp].filter((order) => order !== undefined).length > 1) return 'One order at a time: --stop, --resume or --give-up';
  if (why !== undefined && !has(why)) return 'Say why: next --stop "<why>"';
  if (giveUp !== undefined && !has(giveUp)) return "Only the owner gives a run up: next --give-up \"<the owner's words>\"";
  if (resume !== undefined && !(Number.isInteger(resume) && STEPS[resume])) return 'A step has a number from 1 to 11: next --resume <step> "<the owner\'s words>"';
  if (resume !== undefined && !has(words)) return "Only the owner's answer moves a run: next --resume <step> \"<the owner's words>\"";
  return null;
}

/** The article to which the owner's words belong in a recheck: the one that an agent had in hand last. The facts are those of the theme. */
function meant(ctx, step) {
  const { run } = ctx;
  if (!run.articles || step === 2) return ctx;
  const live = liveOn(ctx).filter((id) => !run.articles[id]?.back);
  const id = run.steps.findLast((each) => live.includes(each.article))?.article ?? live[0];
  return id ? ctx.about(id) : ctx;
}

/** The owner's words go to the agent of their step, also when that step was done. */
function resume(whole, { resume: step, words }) {
  const { repo, run } = whole;
  anew(run, whole.now);
  whole.stop = null;
  run.reasons = [];
  run.owner.push({ at: whole.now.toISOString(), step, words });
  // What the template had wrong was repaired on `main`, or the run would not go on: the pages are photographed again.
  run.failed = run.failed.filter((item) => item.who !== 'template');
  for (const item of run.failed) { item.times = 0; delete item.tried; }
  for (const each of run.articles ? Object.keys(run.articles) : [whole.id]) if (readShots(whole.about(each).view, repo)?.faults.length) repo.remove(`${shotsFolder(each)}/shots.json`);
  if (run.round && step < (run.round.language === 'en' ? 4 : 6)) run.round = null;
  const ctx = meant(whole, step);
  const { id, view } = ctx;
  // A recheck has no agent for the scene, and none for an article when none is left.
  if (!AGENTS[step] || (run.articles && (step === 7 || (step !== 2 && !id)))) return;
  run.words.push({ step, words, ...(run.articles && id ? { article: id } : {}) });
  const language = LANGUAGE[step];
  if ((step === 4 || step === 6) && view.texts[language]) {
    // What failed counts as answered by the owner, and goes to a fresh checker. But no word opens a source: what is UNREACHABLE stays with the researcher.
    for (const item of run.failed.filter((each) => isHere(ctx, each))) if (item.kind === 'line' || item.kind === 'whole' ? item.language === language : item.kind === 'fact' && item.verdict === 'FAIL') item.owner = true;
  }
  if (step === 8) {
    for (const item of run.failed) if (item.kind === 'look' && isHere(ctx, item)) item.owner = true;
    repo.write(checkPath(id), writeCheck({ ...ctx.check, look: {} }));
  }
}

/**
 * One step on.
 * @param {{ repo: object, options?: { wake?: boolean, stop?: string, resume?: number, words?: string, giveUp?: string }, now: Date, random: () => number, web: object }} call
 *   `repo` is what `gitRepo` in repo.mjs gives; `web` has the `fetch` for `confirm`
 * @returns {Promise<{ kind: string, step: number|null, lines: string[], agent?: string, brief?: string, command?: string }>} `kind` is
 *   `agent`, `command` or `lead` when there is something to do; `wake`, `waits`, `stopped` or `over` when the turn ends; `again` when the tool
 *   itself has changed; `wrong` when the call was wrong
 */
export async function next({ repo, options = {}, now, random, web }) {
  const { name, why: unfit } = runHere(repo, 'next');
  const refuse = (...lines) => ({ kind: 'wrong', step: null, lines });
  if (unfit) return refuse(unfit);
  if (name.kind === 'withdraw') return refuse(`${repo.branch} takes ${name.id} back, and that has no route: \`${onward({ name, id: name.id, run: readJson(repo, runPath(name.run)), tool: toolOf(repo) })}\` goes on with it`);
  const bad = wrongOrder(options);
  if (bad) return refuse(bad);

  const ctx = contextOf({ repo, name, now, random, web });
  if (name.kind === 'recheck' && !themeOf(ctx)) return refuse(`${repo.branch} names no theme: there are ${ctx.guide.themes.map((theme) => theme.id).join(', ')}`);
  settle(ctx);
  const net = repo.fetch();
  ctx.isOnline = net.ok;
  if (!net.ok) ctx.said.push(`GitHub was not reached (${net.why}), so this goes by the last known main.`);
  if (repo.main.exists(runPath(name.run))) return hasMerged(ctx, options);
  if (repo.exists(runPath(name.run)) && !readJson(repo, runPath(name.run))) return refuse(`${runPath(name.run)} cannot be read: put back the last good one with git`);
  ctx.run = readJson(repo, runPath(name.run)) ?? newRun(name, now);
  const { run } = ctx;
  if (run.state === 'given up') return over(ctx);

  tick(run, now);
  takeIn(ctx);
  if (options.giveUp !== undefined) {
    run.owner.push({ at: now.toISOString(), words: options.giveUp });
    Object.assign(run, { state: 'given up', why: options.giveUp, handed: null, round: null });
    commit(ctx, { notes: 'it was given up' });
    return over(ctx);
  }
  if (run.state === 'stopped' && options.resume === undefined) {
    if (options.stop !== undefined && !run.why.includes(options.stop)) {
      run.why = `${run.why}; and then: ${options.stop}`;
      commit(ctx, { notes: `it was stopped once more, because ${options.stop}` });
    }
    save(ctx);
    return stopped(ctx);
  }
  if (options.stop !== undefined) return stop(ctx, [ctx.stop, options.stop].filter(Boolean).join('; and then: '));
  if (options.resume !== undefined) resume(ctx, options);
  // Before `main` comes in: a tool that has changed starts itself anew, and would know nothing of it.
  if (ctx.stop) return stop(ctx, ctx.stop);
  commit(ctx, { notes: options.resume === undefined ? null : "it goes on at the owner's word" });

  if (options.wake) {
    const last = run.wakes.at(-1);
    if (barren(run) >= LIMITS.wakes && now - Date.parse(last.at) >= LIMITS.wakeApart && !run.waits) return stop(ctx, 'three wake-ups brought no new commit');
    wake(run, now);
  }
  if (net.ok) {
    const { conflicts, tool } = repo.bringMain({ kept: planOfRun(ctx) });
    if (conflicts.length) return stop(ctx, `main and this run both changed ${conflicts.join(', ')}`);
    if (tool) { save(ctx); return answer(ctx, 'again', null, ['The tool itself has changed on main, so it starts anew.']); }
  }
  return name.kind === 'recheck' ? yearly(ctx) : bringBack(ctx) ?? route(ctx);
}
