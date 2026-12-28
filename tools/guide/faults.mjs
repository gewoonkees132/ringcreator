// What failed in a run of the Ring guide and what answers it (docs/design/ring-guide.md, section 12, "Going back"), and
// how a run stops, sleeps or ends with what is left.

import { textPath } from './article.mjs';
import { gapsBetween } from './gaps.mjs';
import { LIMITS } from './limits.mjs';
import { pictureFolder, scenePath } from './look.mjs';
import { barren } from './runs.mjs';
import { digest } from './sums.mjs';
import { commit, NAMES, offFirst, rest, save, wakeUpGoes } from './work.mjs';

const countOf = (list, name) => list.filter((each) => each === name).length;

/** Which line came in the place of which other one: the names that both lists have are the fixed points. A line that only moved is still itself. */
export function followed(old, now) {
  const isFewer = (name, before, after) => countOf(after, name) < countOf(before, name);
  const pairs = new Map();
  for (const { gone, come } of gapsBetween(old, now)) {
    const fresh = come.map((at) => now[at]).filter((name) => isFewer(name, now, old));
    gone.map((at) => old[at]).filter((name) => isFewer(name, old, now)).forEach((name, index) => { if (fresh[index]) pairs.set(name, fresh[index]); });
  }
  return pairs;
}

export const namesIn = (ctx, language) => (ctx.view.texts[language]?.lines ?? []).map((line) => ctx.view.idOf(line, language));
export const heirs = (ctx, language) => followed(ctx.own.lines[language] ?? [], namesIn(ctx, language));
export const textSum = ({ repo, id }, language) => digest(repo.read(textPath(id, language)) ?? '');
export const sceneWork = ({ repo, id, check }) => digest([repo.read(scenePath(id)), repo.list(pictureFolder(id)).map((file) => digest(repo.readBytes(`${pictureFolder(id)}/${file}`) ?? '')), check.stills ?? null]);

/** Whether something that failed is of the article in hand. A fact is of all that rest on it. */
export const isHere = ({ id }, item) => item.kind === 'fact' || (item.article ?? id) === id;

/**
 * Notes that something did not pass. What failed before, in this form or another, counts on: once for every round. Of a fact only this form
 * counts, because nobody has looked for the words of another one yet.
 * What the writer said for it stays with it, because the owner hears both sides.
 */
export function fail(ctx, item) {
  const { run } = ctx;
  const round = run.round?.n ?? null;
  const pairs = item.kind === 'line' ? heirs(ctx, item.language) : new Map();
  const isSame = (other) => other.kind === item.kind && isHere(ctx, other) && (other.id === item.id || pairs.get(other.id) === item.id);
  const before = run.failed.filter(isSame);
  const here = before.find((other) => round !== null && other.round === round);
  const times = here ? here.times : Math.max(0, ...before.filter((other) => item.kind !== 'fact' || other.sum === item.sum).map((other) => other.times)) + 1;
  const why = here?.verdict === item.verdict && here.why !== item.why ? `${here.why}; ${item.why}` : item.why;
  const argued = [...new Set(before.flatMap((other) => [...(other.argued ?? []), ...(other.keep ? [other.keep.why] : [])]))];
  run.failed = run.failed.filter((other) => !isSame(other));
  run.failed.push({ ...item, ...(run.articles && item.kind !== 'fact' ? { article: ctx.id } : {}), why, ...(argued.length ? { argued } : {}), round, times, at: ctx.now.toISOString() });
}

/** What would stop the run of an article takes that article back in a recheck, and the others go on (section 20). Gives what `next` answers with. */
export function giveUpOn(ctx, why, reasons) {
  if (!ctx.run.articles) return stop(ctx, why, reasons);
  ctx.own.back ??= why;
  return 'again';
}

/** What answers something that failed, or null while nothing does. */
function answerOf(ctx, item) {
  const { run, view } = ctx;
  if (item.owner) return 'the owner answered it';
  if (item.kind === 'fact') {
    const fact = view.facts.get(item.id);
    if (!fact || fact.dropped) return 'the fact fell';
    if (view.factSum(item.id) !== item.sum) return 'the fact was changed since';
    // A recheck is there to end a doubt.
    if (fact.doubt && !run.articles) return 'the fact is in doubt now';
    return item.verdict === 'UNREACHABLE' && run.confirmed[item.id]?.at >= item.at ? 'the tool opened its source again since' : null;
  }
  if (item.keep) return `the writer stands by it: ${item.keep.why}`;
  if (item.kind === 'line') {
    if (!namesIn(ctx, item.language).includes(item.id)) return 'the line was changed since';
    // Only the English line beside it was in doubt. When that one stayed as it is and passed again, there is nothing to change here.
    return item.beside && namesIn(ctx, 'en').includes(item.beside) && !run.failed.some((other) => isHere(ctx, other) && other.id === item.beside) ? 'the English line beside it was read again, and it passed' : null;
  }
  if (item.who === 'scene') return sceneWork(ctx) === item.sum ? null : 'the scene was changed since';
  if (item.who === 'template') return null;
  return textSum(ctx, item.language) === item.sum ? null : 'the text was changed since';
}

export const open = (ctx) => ctx.run.failed.filter((item) => isHere(ctx, item) && !answerOf(ctx, item));

/** What was found of each thing before, for the list of the next reading. */
export function historyOf(ctx, language) {
  const history = new Map();
  const pairs = heirs(ctx, language);
  const names = new Set(namesIn(ctx, language));
  for (const item of ctx.run.failed.filter((each) => isHere(ctx, each))) {
    const answer = answerOf(ctx, item);
    const said = [`earlier: ${item.verdict}: ${item.why}`];
    if (item.kind === 'fact') history.set(item.id, [...said, ...(answer ? [answer] : [])]);
    else if (item.language !== language) continue;
    else if (item.kind === 'whole') history.set('whole', [...said, ...(answer ? [answer] : [])]);
    else if (item.kind === 'line' && names.has(item.id)) history.set(item.id, [...said, ...(answer ? [answer] : [])]);
    else if (item.kind === 'line' && pairs.has(item.id)) history.set(pairs.get(item.id), [...said, `the line then was: "${item.text}"`]);
  }
  return history;
}

// ── What the tool answers ───────────────────────────────────────────────────

export const answer = (ctx, kind, step, lines, more = {}) => ({ kind, step, ...more, lines: [...ctx.said, ...lines] });

/** What the agents left and what pages asked of them, for the last message. */
export const leftovers = (run) => [
  ...(run.left.length ? ['', 'What the agents left:', ...run.left.map((each) => `- step ${each.step}: ${each.what}`)] : []),
  ...(run.injection.length ? ['', 'Pages that asked something of an agent (nothing of them was used):', ...run.injection.map((each) => `- ${each.what}`)] : []),
];

/** What each reading found, for the last message. */
export const found = (run) => run.readings.map((reading) => {
  const name = `Reading ${reading.n}, ${reading.article ? `${reading.article}, ` : ''}${reading.look ? 'the look' : `${NAMES[reading.language]}, part ${reading.part} of ${reading.of}`}`;
  if (!reading.counts) return `- ${name}: did not count, because ${reading.why}`;
  if (reading.look) return `- ${name}: ${reading.failed.length ? `${reading.failed.length} faults` : 'nothing left'}`;
  return `- ${name}: ${reading.passed} of ${reading.asked} passed; the two wrong lines were found`;
});

export function stopped(ctx) {
  const { run } = ctx;
  const items = run.failed.filter((item) => item.kind === 'fact' ? !answerOf(ctx, item) : !run.articles?.[item.article]?.back);
  return answer(ctx, 'stopped', null, [
    `The run ${run.run} is stopped: ${run.why}.`,
    ...offFirst(ctx).flatMap((line) => ['', line]),
    ...(run.reasons?.length ? ['', 'What the tool still says:', ...run.reasons.map((reason) => `- ${reason}`)] : []),
    ...(items.length ? ['', 'What is left, and what both sides say:', ...items.flatMap((item) => {
      const said = answerOf(item.article ? ctx.about(item.article) : ctx, item);
      return [`- ${item.article ? `${item.article}, ` : ''}${item.id}${item.text ? ` "${item.text}"` : item.picture ? ` ${item.picture}` : ''}`, `  the checker: ${item.verdict}, ${item.why}${item.times > 1 ? ` (${item.times} times)` : ''}`, ...(item.argued ?? []).map((why) => `  the writer, before that: ${why}`), ...(said ? [`  ${said}`] : [])];
    })] : []),
    ...leftovers(run),
    '',
    `Now: ${wakeUpGoes(ctx)}, send one PushNotification, and end with a message that has all of the above and your recommendation.`,
    'Only the answer of the owner moves this run:',
    `  ${ctx.tool} next --resume <step> "<the owner's words>"`,
    `  ${ctx.tool} next --give-up "<the owner's words>"`,
  ]);
}

/** Ends the run for now: the reason goes into the run file, and that file is committed so that other threads see it. */
export function stop(ctx, why, reasons = []) {
  Object.assign(ctx.run, { state: 'stopped', why, reasons, round: null, handed: null });
  commit(ctx, { notes: `it stopped, because ${why}` });
  return stopped(ctx);
}

export const over = (ctx) => answer(ctx, 'over', null, [`The run ${ctx.run.run} was given up: ${ctx.run.why}.`, ...offFirst(ctx), `It is over: ${wakeUpGoes(ctx)}. The branch stays.`]);

/** Nothing can be done now. The next wake-up tries again, three times at most. */
export function sleep(ctx, step, why) {
  if (barren(ctx.run) >= LIMITS.wakes) return stop(ctx, `${why}, and three wake-ups brought no new commit`, ctx.run.reasons);
  save(ctx);
  return answer(ctx, 'wake', step, [`The run waits: ${why}.`, rest(ctx)]);
}
