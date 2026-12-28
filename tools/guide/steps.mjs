// The steps of a run of the Ring guide (docs/design/ring-guide.md, sections 12 and 19): each finds out whether it is
// done, and hands out what is left to an agent or names a command, as long as the limits let it.

import { checkPath, factsUnder } from './article.mjs';
import { answersTo, readable, usedElsewhere } from './check.mjs';
import { factReasons, textReasons } from './commands.mjs';
import { checkerBrief, correctionBrief, lookBrief, researcherBrief, sceneBrief, writerBrief } from './briefs.mjs';
import { daysBetween, factPath } from './facts.mjs';
import { answer, fail, giveUpOn, historyOf, isHere, open, sleep, stop } from './faults.mjs';
import { LIMITS } from './limits.mjs';
import { hasOlderRings, lookSum, makesStills, readShots, refusedStills, sceneProblems, writeCheck } from './look.mjs';
import { deal, itemsOf, makeReading, missing } from './reading.mjs';
import { changedFacts } from './recheck.mjs';
import { scratchOf } from './runs.mjs';
import { confirmFacts } from './sources.mjs';
import { digest } from './sums.mjs';
import { noteFaults, workOf } from './takein.mjs';
import { commit, MINUTES, save, wordsFor } from './work.mjs';

export const STEPS = {
  1: 'the plan', 2: 'the research', 3: 'the English text', 4: 'the check of the English text', 5: 'the Dutch text', 6: 'the check of the Dutch text',
  7: 'the scene', 8: 'the look', 9: 'the gate', 10: 'the merge', 11: 'the live page',
};
export const AGENTS = { 2: 'guide-researcher', 3: 'guide-writer', 4: 'guide-checker', 5: 'guide-writer', 6: 'guide-checker', 7: 'guide-scene', 8: 'guide-checker' };
export const LANGUAGE = { 3: 'en', 4: 'en', 5: 'nl', 6: 'nl' };
const DAY = 86_400_000;

// ── Handing out ─────────────────────────────────────────────────────────────

/** In a recheck: which of its articles a step is for. */
const ofArticle = ({ run, id }) => (run.articles && id ? { article: id } : {});
/** The name of a step, as `next` says it. */
const named = (ctx, step) => `Step ${step} of 11, ${STEPS[step]}${ofArticle(ctx).article ? ` of ${ctx.id}` : ''}.`;

/** Gives a step to its agent, when the limits let it. */
export function hand(ctx, step, { brief, reasons = [], more = {} }) {
  const { repo, run, now } = ctx;
  const { counts } = run;
  const { starts } = ctx.own.counts;
  const agent = AGENTS[step];
  if (run.worked >= LIMITS.work) return stop(ctx, 'it has worked for 48 hours', reasons);
  if (agent === 'guide-checker') {
    if (counts.uncounted >= LIMITS.uncounted) return sleep(ctx, step, `two readings in a row did not count (${run.readings.at(-1)?.why ?? 'no checker answered'})`);
  } else {
    if (counts.idle >= LIMITS.idle) return sleep(ctx, step, `the agent ${agent} was started twice and changed nothing`);
    if (step === 2 && counts.researcher >= LIMITS.researcher) return stop(ctx, `the researcher has started ${LIMITS.researcher} times in this run`, reasons);
    if ((starts[step] ?? 0) >= LIMITS.inRow) {
      const why = `${agent} has started ${LIMITS.inRow} times in a row, and ${STEPS[step]} is not done`;
      return step === 2 ? stop(ctx, why, reasons) : giveUpOn(ctx, why, reasons);
    }
    if (step === 2) counts.researcher += 1;
    starts[step] = (starts[step] ?? 0) + 1;
  }
  run.handouts += 1;
  const n = run.handouts;
  const folder = scratchOf(run.run);
  const handed = { n, step, ...ofArticle(ctx), agent, at: now.toISOString(), brief: `${folder}/brief-${n}.md`, report: `${folder}/report-${n}.txt`, ...(agent === 'guide-checker' ? { verdicts: `${folder}/verdicts-${n}.txt` } : {}), ...more };
  repo.write(handed.brief, brief(handed));
  if (repo.exists(handed.report)) repo.remove(handed.report);
  // What the checkers before this one wrote was taken in. A fresh one must not come upon it.
  for (const file of repo.list(folder)) if (file.startsWith('verdicts-')) repo.remove(`${folder}/${file}`);
  run.handed = { ...handed, before: workOf(ctx) };
  run.steps.push({ at: now.toISOString(), step, ...ofArticle(ctx), agent });
  save(ctx);
  return answer(ctx, 'agent', step, [
    `${named(ctx, step)} This is start ${n} of the run.`,
    `Start the agent \`${agent}\`, in the foreground, with these words and no others:`,
    '',
    `Read \`${handed.brief}\` and do what it asks.`,
    '',
    `When it is done, run \`${ctx.tool} next\`.`,
  ], { agent, brief: handed.brief });
}

/** Names a command that the lead runs. `lines` is what is said of it, when that is something else than of the others. */
export function command(ctx, step, what, lines = null) {
  const { repo, run, tool } = ctx;
  if (run.worked >= LIMITS.work) return stop(ctx, 'it has worked for 48 hours');
  const [name] = what.split(' ');
  // The last try may still be with GitHub: that one is seen through.
  if (name === 'land' && run.counts.tries >= LIMITS.tries && run.pushed !== repo.head()) return sleep(ctx, step, `it tried to merge ${LIMITS.tries} times`);
  if (name !== 'land') {
    if (run.counts.idle >= LIMITS.idle) return sleep(ctx, step, `\`${what}\` was named twice, and it brought nothing`);
    run.handed = { step, ...ofArticle(ctx), command: what, at: ctx.now.toISOString(), before: workOf(ctx) };
  }
  run.steps.push({ at: ctx.now.toISOString(), step, ...ofArticle(ctx), command: what });
  save(ctx);
  return answer(ctx, 'command', step, lines ?? [named(ctx, step), `Run \`${tool} ${what}\` (up to ${MINUTES[name]} minutes), and then \`${tool} next\`.`], { command: what });
}

// ── The steps ───────────────────────────────────────────────────────────────

/** The facts this article rests on or was given: those that answer its questions, and those under its lines. */
function ownFacts(view) {
  const under = factsUnder([...(view.texts.en?.lines ?? []), ...(view.texts.nl?.lines ?? [])]);
  return [...view.facts.values()].filter((fact) => !fact.dropped && (under.has(fact.number) || fact.answers?.some((each) => each.article === view.id)));
}

/** The facts of an article that were read too long ago. */
function tooOld({ run, view, today }) {
  const failed = new Set(run.failed.filter((item) => item.kind === 'fact').map((item) => item.id));
  return ownFacts(view).filter((fact) => fact.read && !fact.doubt && daysBetween(fact.read, today) * DAY > LIMITS.fresh && !failed.has(fact.number)).map((fact) => fact.number);
}

/** Opens by itself what was read too long ago, and what a checker could not reach for the first time. True when there was something to open. */
export async function confirmItself(ctx) {
  const { repo, run, view, today, now, web, theme } = ctx;
  // A recheck has opened what is old before it comes here.
  const old = run.articles ? [] : tooOld(ctx);
  const untried = open(ctx).filter((item) => item.kind === 'fact' && item.verdict === 'UNREACHABLE' && !item.tried);
  const shaky = untried.filter((item) => item.times < 2);
  // The second time it goes to the researcher. But in a recheck a fact that is as on `main` has a week more when its source is shut, so there the
  // tool looks for that, and for nothing else.
  const changed = run.articles ? changedFacts(repo.main.read(factPath(theme)), view.factSource).numbers : null;
  const again = changed ? untried.filter((item) => item.times >= 2 && !changed.has(item.id)) : [];
  const numbers = [...new Set([...old, ...shaky.map((item) => item.id)])];
  if (!numbers.length && !again.length) return false;
  const pages = new Map();
  const looked = await confirmFacts({ source: view.factSource, numbers: again.map((item) => item.id), today, web, pages });
  for (const { number, opened } of looked.results) again.find((item) => item.id === number).opened = opened;
  const { source, results, confirmed } = await confirmFacts({ source: view.factSource, numbers, today, web, pages });
  if (source !== view.factSource) repo.write(factPath(theme), source);
  for (const item of [...shaky, ...again]) item.tried = true;
  for (const [number, sum] of Object.entries(confirmed)) run.confirmed[number] = { sum, at: now.toISOString() };
  for (const { number, ok, opened, why } of results) {
    if (ok) continue;
    const item = shaky.find((each) => each.id === number);
    const said = `. The tool tried it too: ${why}`;
    if (item) Object.assign(item, { why: `${item.why.replace(said, '')}${said}`, opened });
    else { fail(ctx, { id: number, kind: 'fact', sum: view.factSum(number), verdict: 'UNREACHABLE', why }); run.failed.at(-1).tried = true; }
  }
  commit(ctx);
  return true;
}

export function research(ctx) {
  const { repo, run, view, id, today, theme } = ctx;
  const questions = view.article.questions.map((question, index) => ({ n: index + 1, question })).filter(({ n }) => !answersTo(view, n).some((fact) => fact.read && !fact.doubt));
  const failed = open(ctx).filter((item) => item.kind === 'fact');
  const reasons = factReasons({ repo, theme, run, id, today });
  const words = wordsFor(ctx, 2);
  if (!questions.length && !failed.length && !reasons.length && !words.length) return null;
  const fixed = [...usedElsewhere(repo.main, { article: id, theme }).keys()].filter((number) => view.facts.has(number));
  return hand(ctx, 2, { reasons: [...reasons.map(readable), ...questions.map(({ n, question }) => `question ${n} has no answer: ${question}`)], brief: (handed) => researcherBrief({ ...plain(ctx), view, theme }, handed, { questions, failed, reasons, words, fixed }) });
}

/** The getters of the context, read out once. */
export const plain = (ctx) => ({ repo: ctx.repo, run: ctx.run, guide: ctx.guide });

export function writing(ctx, step) {
  const { repo, view, id, name, guide, today, theme } = ctx;
  const language = LANGUAGE[step];
  const reasons = textReasons({ repo, guide, name, id, theme, today, language: language === 'en' ? 'en' : null });
  const failed = open(ctx).filter((item) => item.language === language && (item.kind !== 'look' || item.repairs === 'text'));
  const words = wordsFor(ctx, step);
  if (!reasons.length && !failed.length && !words.length) return null;
  const brief = name.kind === 'recheck' ? correctionBrief : writerBrief;
  return hand(ctx, step, { reasons: reasons.map(readable), brief: (handed) => brief({ ...plain(ctx), view, theme }, handed, { language, reasons, failed, words }) });
}

export const roundSum = (view, language) => digest(itemsOf(view, language).map((item) => item.sum));

export function checking(ctx, step) {
  const { repo, run, view, random, id } = ctx;
  const language = LANGUAGE[step];
  const words = wordsFor(ctx, step);
  if (!run.round) {
    if (!missing(view, ctx.check, language).length) {
      if (!words.length) return null;
      // The owner has a word for this checker, and there is nothing left to read: then all of the text is read again.
      repo.write(checkPath(id), writeCheck({ ...ctx.check, [language]: {} }));
    }
    const parts = deal({ view, check: ctx.check, language, random, asked: (item) => run.judged.includes(item.sum) });
    run.rounds += 1;
    run.round = { n: run.rounds, ...ofArticle(ctx), language, sum: roundSum(view, language), parts: parts.length, keys: parts, read: [], left: 0 };
  }
  const { parts, keys, read } = run.round;
  const part = keys.findIndex((_, index) => !read.includes(index + 1)) + 1;
  const reading = makeReading({ view, language, keys: keys[part - 1], part, of: parts, random, history: historyOf(ctx, language) });
  return hand(ctx, step, { more: { record: reading.record, language }, brief: (handed) => checkerBrief({ ...plain(ctx), view }, handed, { language, reading: reading.text, words }) });
}

export function building(ctx) {
  const { repo, run, view, check, id } = ctx;
  const problems = sceneProblems(view, repo, check);
  // The app may change while a run is under way. The scene is still right then, so its stills are only made anew: it is for
  // the builder when that brought nothing.
  const isOlder = makesStills(view) && hasOlderRings(repo, check);
  const refused = refusedStills(view, repo);
  if (isOlder && !problems.length && (run.counts.idle || refused)) problems.push(`the stills are older than the rings of the app: \`stills ${id}\` makes them anew${refused ? `, and it said: ${refused}` : ''}`);
  const shots = readShots(view, repo);
  const faults = shots?.faults.filter((fault) => fault.who === 'scene') ?? [];
  const failed = open(ctx).filter((item) => item.kind === 'look' && item.who === 'scene');
  const words = wordsFor(ctx, 7);
  if (problems.length || faults.length || failed.length || words.length) {
    return hand(ctx, 7, { reasons: [...problems, ...faults.map((fault) => `${fault.picture}: ${fault.what}`)], brief: (handed) => sceneBrief({ ...plain(ctx), view }, handed, { problems, faults, failed, words }) });
  }
  if (isOlder) return command(ctx, 7, `stills ${id}`);
  return shots ? null : command(ctx, 7, `shots ${id}`);
}

/** The pictures are there and the scene is right: what else `shots` found goes to its repairer, and then a checker looks. */
export function looking(ctx) {
  const { repo, run, view, check } = ctx;
  const shots = readShots(view, repo);
  if (shots.faults.length) { noteFaults(ctx, shots.faults, { n: `script-${run.handouts}`, byScript: true }); return 'again'; }
  const sum = lookSum(view, repo);
  if (check.look?.[sum]) return null;
  return hand(ctx, 8, { more: { sum }, brief: (handed) => lookBrief({ ...plain(ctx), view }, handed, { pictures: shots.pictures, words: wordsFor(ctx, 8), earlier: run.failed.filter((item) => item.kind === 'look' && isHere(ctx, item)) }) });
}
