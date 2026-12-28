// The route of a run (docs/design/ring-guide.md, sections 12, 13 and 19): takes in what the last agent did,
// finds the first step that is not done, holds the run against the limits, and says what to do.
//
// Nothing is remembered but the files, so a run goes on from any stop. Git, the clock, the web and chance come
// in from outside: the tests play the whole route without them.

import { articlePath, articlesIn, checkPath, factsUnder, readArticle, readJson, textPath, withStatus } from './article.mjs';
import { answersTo, checkArticle, checkPlan, readable, usedElsewhere } from './check.mjs';
import { factReasons, readLog } from './commands.mjs';
import { checkerBrief, lookBrief, researcherBrief, sceneBrief, writerBrief } from './briefs.mjs';
import { dayOf, daysBetween, factPath } from './facts.mjs';
import { gapsBetween } from './gaps.mjs';
import { INVISIBLES } from './language.mjs';
import { LIMITS } from './limits.mjs';
import { hasOlderRings, lookSum, makesStills, pictureFolder, readShots, scenePath, sceneProblems, shotsFolder, writeCheck } from './look.mjs';
import { deal, hasPass, itemsOf, judge, makeReading, missing, placeOf } from './reading.mjs';
import { anew, backOf, barren, holders, mayChange, newRun, runHere, runOf, runPath, scratchOf, tick, toolOf, wake, withdrawalOf } from './runs.mjs';
import { confirmFacts } from './sources.mjs';
import { digest } from './sums.mjs';

export const STEPS = {
  1: 'the plan', 2: 'the research', 3: 'the English text', 4: 'the check of the English text', 5: 'the Dutch text', 6: 'the check of the Dutch text',
  7: 'the scene', 8: 'the look', 9: 'the gate', 10: 'the merge', 11: 'the live page',
};
const AGENTS = { 2: 'guide-researcher', 3: 'guide-writer', 4: 'guide-checker', 5: 'guide-writer', 6: 'guide-checker', 7: 'guide-scene', 8: 'guide-checker' };
const LANGUAGE = { 3: 'en', 4: 'en', 5: 'nl', 6: 'nl' };
const NAMES = { en: 'English', nl: 'Dutch' };
/** What may take minutes, and how many. */
const MINUTES = { stills: 2, shots: 10, land: 10, live: 10 };
const DAY = 86_400_000;

// ── What `next` works with, and `land` too ─────────────────────────────────

export function contextOf({ repo, name, now, random, web }) {
  const guide = readJson(repo, 'docs/guide/guide.json');
  const { id } = name;
  const paths = [articlePath(id), textPath(id, 'en'), textPath(id, 'nl'), ...guide.themes.map(factPath)];
  let read = null;
  return {
    repo, name, now, random, web, guide, id,
    tool: toolOf(repo),
    today: dayOf(now),
    said: [],
    run: null,
    /** The article as the files have it at this moment. */
    get view() {
      const theme = this.run?.theme ?? null;
      const sources = [theme, ...paths.map((path) => repo.read(path))];
      if (!read || sources.some((source, index) => source !== read.sources[index])) read = { sources, view: readArticle(id, repo, guide, { theme }) };
      return read.view;
    },
    get check() { return readJson(repo, checkPath(id)) ?? {}; },
    get theme() { return this.view.theme; },
  };
}

/** What stands between double quotes in a command: a shell does nothing with it. */
export const quotable = (text) => text.replace(/["`$\\]/g, "'").replace(/\s+/g, ' ');
/** The command with which the run of a branch goes on: its route, or the same command again for one that takes an article back. */
export const onward = ({ name, id, run, tool }) => (name.kind === 'withdraw' ? `${tool} withdraw ${id} "${quotable(run?.why ?? '<why>')}"` : `${tool} next`);
/** The wake-up of a thread that takes an article back. By these words the tool knows the command again once it is over (section 18). */
export const wakeUp = (ctx) => `make a wake-up with \`schedule_task\` that runs \`${onward(ctx)}\`, when this thread has none with these very words`;
/** What a thread does while nothing can be done. One that takes an article back may have no wake-up, and a mistake stands on the site meanwhile. */
export const rest = (ctx) => (ctx.name.kind === 'withdraw' ? `Tell the owner what holds it back, ${wakeUp(ctx)}, and end your turn.` : 'End your turn. The wake-up of this thread goes on from here.');
/** Why an article was taken back, as the run says that did it. */
export const because = (back) => (back?.why ? `, because ${back.why}` : '');

/** A turn can break off while it takes `main` in. */
export const settle = ({ repo, said }) => { if (repo.settle()) said.push('A merge with main stood open here. It was undone, and is done again as a whole.'); };

export const save = ({ repo, run }) => repo.write(runPath(run.run), `${JSON.stringify(run, null, 2)}\n`);
const stamp = (now) => now.toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-');

const WORK = [[/\/article\.json$/, 'the plan'], [/^docs\/research\//, 'the facts'], [/\/en\.md$/, 'the English text'], [/\/nl\.md$/, 'the Dutch text'],
  [/^guide\/(?:scenes|pictures)\//, 'the scene and its pictures'], [/\/check\.json$/, 'what passed its check']];

/** Commits what changed on the list of this branch, and puts the rest aside. The notes of the run go along; alone they are no reason. */
export function commit(ctx, { notes = null } = {}) {
  const { repo, run, name } = ctx;
  const changes = repo.changes();
  const isOurs = (path) => mayChange(path, { ...name, theme: run.theme });
  const strange = changes.filter((path) => !isOurs(path));
  if (strange.length) {
    const folder = `.scratch/guide/aside/${stamp(ctx.now)}`;
    repo.putAside(strange, folder);
    ctx.said.push(`Not of this run, so put aside in ${folder}/: ${strange.join(', ')}`);
  }
  const work = changes.filter((path) => isOurs(path) && path !== runPath(run.run));
  if (!work.length && !notes) return;
  if (work.length) run.commits += 1;
  save(ctx);
  const what = [...new Set(work.map((path) => WORK.find(([pattern]) => pattern.test(path))?.[1] ?? 'what the tool made'))];
  const list = name.kind === 'withdraw' ? `${name.id} is taken back${because(run)}` : what.length > 1 ? `${what.slice(0, -1).join(', ')} and ${what.at(-1)}` : what[0];
  repo.commit([...work, runPath(run.run)], `Ring guide, ${run.run}: ${[list, notes].filter(Boolean).join('; ')}`);
}

// ── What failed, and what answers it (section 12, "Going back") ─────────────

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

const namesIn = (ctx, language) => (ctx.view.texts[language]?.lines ?? []).map((line) => ctx.view.idOf(line, language));
const heirs = (ctx, language) => followed(ctx.run.lines[language] ?? [], namesIn(ctx, language));
const textSum = ({ repo, id }, language) => digest(repo.read(textPath(id, language)) ?? '');
const sceneWork = ({ repo, id, check }) => digest([repo.read(scenePath(id)), repo.list(pictureFolder(id)).map((file) => digest(repo.readBytes(`${pictureFolder(id)}/${file}`) ?? '')), check.stills ?? null]);

/**
 * Notes that something did not pass. What failed before, in this form or another, counts on: once for every round.
 * What the writer said for it stays with it, because the owner hears both sides.
 */
function fail(ctx, item) {
  const { run } = ctx;
  const round = run.round?.n ?? null;
  const pairs = item.kind === 'line' ? heirs(ctx, item.language) : new Map();
  const isSame = (other) => other.kind === item.kind && (other.id === item.id || pairs.get(other.id) === item.id);
  const before = run.failed.filter(isSame);
  const here = before.find((other) => round !== null && other.round === round);
  const times = here ? here.times : Math.max(0, ...before.map((other) => other.times)) + 1;
  const why = here?.verdict === item.verdict && here.why !== item.why ? `${here.why}; ${item.why}` : item.why;
  const argued = [...new Set(before.flatMap((other) => [...(other.argued ?? []), ...(other.keep ? [other.keep.why] : [])]))];
  run.failed = run.failed.filter((other) => !isSame(other));
  run.failed.push({ ...item, why, ...(argued.length ? { argued } : {}), round, times, at: ctx.now.toISOString() });
}

/** What answers something that failed, or null while nothing does. */
function answerOf(ctx, item) {
  const { run, view } = ctx;
  if (item.owner) return 'the owner answered it';
  if (item.kind === 'fact') {
    const fact = view.facts.get(item.id);
    if (!fact || fact.dropped) return 'the fact fell';
    if (view.factSum(item.id) !== item.sum) return 'the fact was changed since';
    if (fact.doubt) return 'the fact is in doubt now';
    return item.verdict === 'UNREACHABLE' && run.confirmed[item.id]?.at >= item.at ? 'the tool opened its source again since' : null;
  }
  if (item.keep) return `the writer stands by it: ${item.keep.why}`;
  if (item.kind === 'line') {
    if (!namesIn(ctx, item.language).includes(item.id)) return 'the line was changed since';
    // Only the English line beside it was in doubt. When that one stayed as it is and passed again, there is nothing to change here.
    return item.beside && namesIn(ctx, 'en').includes(item.beside) && !run.failed.some((other) => other.id === item.beside) ? 'the English line beside it was read again, and it passed' : null;
  }
  if (item.who === 'scene') return sceneWork(ctx) === item.sum ? null : 'the scene was changed since';
  if (item.who === 'template') return null;
  return textSum(ctx, item.language) === item.sum ? null : 'the text was changed since';
}

const open = (ctx) => ctx.run.failed.filter((item) => !answerOf(ctx, item));

/** What was found of each thing before, for the list of the next reading. */
function historyOf(ctx, language) {
  const history = new Map();
  const pairs = heirs(ctx, language);
  const names = new Set(namesIn(ctx, language));
  for (const item of ctx.run.failed) {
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

// ── Taking in what an agent did ─────────────────────────────────────────────

/** Everything an agent can do that brings the run on: when this stays the same, the start changed nothing. */
function workOf(ctx) {
  const { repo, run, id, theme } = ctx;
  return digest([repo.read(articlePath(id)), repo.read(textPath(id, 'en')), repo.read(textPath(id, 'nl')), theme ? repo.read(factPath(theme)) : null, sceneWork(ctx),
    repo.read(`${shotsFolder(id)}/shots.json`), run.confirmed, run.failed.map((item) => item.keep ?? null)]);
}

/** The lines of a report: `need:`, `left:` and `injection:`. Anything else in it is not read. */
export const readReport = (text) => (text ?? '').split(/\r?\n/).slice(0, LIMITS.report).flatMap((line) => {
  const match = line.replace(INVISIBLES, '').match(/^\s*(?:- )?(need|left|injection):\s*(\S.*?)\s*$/i);
  return match ? [{ kind: match[1].toLowerCase(), what: match[2].length > LIMITS.said ? `${match[2].slice(0, LIMITS.said)}…` : match[2] }] : [];
});

/** Whether an agent came to its end: then the last line of its report is `done`. */
const isDone = (report) => /^\W*done\W*$/i.test((report ?? '').trimEnd().split(/\r?\n/).at(-1));

/** Makes a question of a `need:`. Gives the reason when it does not, and null when it does. */
function addQuestion(ctx, question) {
  const { repo, id, run } = ctx;
  const article = readJson(repo, articlePath(id));
  if (!article?.questions) return 'it was needed, and there was no plan to put it in';
  if (question.length > LIMITS.said) return 'it was needed, and it is too long for a question';
  if (article.questions.some((each) => each.trim().toLowerCase() === question.toLowerCase())) return 'it was needed, and the plan has this question already';
  article.questions.push(question);
  run.asked += 1;
  repo.write(articlePath(id), `${JSON.stringify(article, null, 2)}\n`);
  return null;
}

/** Notes what passed, takes back what a later reading doubts, and forgets the PASS of lines and facts that are no longer there. */
function pass(ctx, passed, doubted) {
  const { view, check, today, repo, id } = ctx;
  for (const { place, sum } of passed) check[place] = { ...check[place], [sum]: today };
  for (const { place, sum } of doubted) delete check[place]?.[sum];
  const now = { facts: new Set(), en: new Set(), nl: new Set() };
  for (const language of ['en', 'nl']) if (view.texts[language]) for (const item of itemsOf(view, language)) now[placeOf(item, language)].add(item.sum);
  for (const place of ['facts', 'en', 'nl']) check[place] = Object.fromEntries(Object.entries(check[place] ?? {}).filter(([sum]) => now[place].has(sum)));
  repo.write(checkPath(id), writeCheck(check));
}

/** A reading came back: whether it counts, what passed, and who repairs what did not. */
function takeReading(ctx, handed) {
  const { repo, run, view } = ctx;
  const { record } = handed;
  const { language } = record;
  const opened = readLog(repo).filter((each) => each.at >= handed.at);
  const judged = judge({ record, verdicts: repo.read(handed.verdicts), opened, view, isOnline: ctx.isOnline });
  const items = new Map(itemsOf(view, language).map((item) => [item.key, item]));
  const failed = judged.results.filter((result) => result.verdict !== 'PASS');
  run.readings.push({
    n: handed.n, at: ctx.now.toISOString(), language, part: record.part, of: record.of, asked: judged.results.length,
    wrong: judged.wrong.map(({ key, verdict }) => ({ text: items.get(key)?.line?.text ?? key, verdict })),
    counts: judged.counts, ...(judged.why ? { why: judged.why } : {}),
    ...(judged.counts ? { passed: judged.results.length - failed.length, failed: failed.map(({ key, verdict, why }) => ({ what: items.get(key)?.line?.text ?? key, verdict, why })) } : {}),
  });
  if (!judged.counts) { run.counts.uncounted += 1; return; }
  run.counts.uncounted = 0;
  if (!run.round) return;
  run.round.read.push(record.part);

  const pairs = heirs(ctx, language);
  const [passed, doubted] = [[], []];
  // What failed in this round stays failed until the next one, whatever another part of it says.
  const isOfNow = (other) => other.round === run.round.n;
  const failFact = (number, verdict, why) => {
    fail(ctx, { id: number, kind: 'fact', sum: view.factSum(number), verdict, why });
    doubted.push({ place: 'facts', sum: view.factSum(number) });
  };
  for (const result of judged.results) {
    const item = items.get(result.key);
    if (item?.along) run.judged.push(result.sum);
    if (result.verdict === 'PASS') {
      if (item?.kind === 'fact' && run.failed.some((other) => other.id === item.id && isOfNow(other))) continue;
      passed.push({ place: placeOf(result, language), sum: result.sum });
      if (item) run.failed = run.failed.filter((other) => isOfNow(other) || !(other.kind === item.kind && (other.id === item.id || (item.kind === 'line' && pairs.get(other.id) === item.id))));
      continue;
    }
    if (!item || item.along) continue;
    run.round.left += 1;
    const { verdict, why } = result;
    if (item.kind === 'fact') { failFact(item.id, verdict, why); continue; }
    const under = verdict === 'UNREACHABLE' ? (item.line?.mark?.facts ?? []).filter((number) => view.facts.has(number)) : [];
    if (under.length) {
      // What did not open is not for the writer: the facts under the line go to the researcher.
      for (const number of under) if (!run.failed.some((other) => other.id === number && isOfNow(other))) failFact(number, verdict, why);
      continue;
    }
    const line = (where, id, text, reason, more = {}) => fail(ctx, { id, kind: item.kind, language: where, text, sum: textSum(ctx, where), verdict, why: reason, ...more });
    // What is wrong in the English loses its PASS, so that a fresh checker reads it, also when the writer stands by it.
    const english = language === 'nl' && why.match(/^English:\s*(.*)$/i);
    if (english && item.kind === 'whole') {
      line('en', 'en:0', null, `seen from the Dutch: ${english[1]}`);
      doubted.push({ place: 'en', sum: view.wholeSum('en') });
      continue;
    }
    if (english && view.beside.get(item.line)) {
      const beside = view.beside.get(item.line);
      const id = view.idOf(beside, 'en');
      line('en', id, beside.text, `seen from the Dutch: ${english[1]}`);
      line('nl', item.id, item.line.text, `the English line beside it was wrong (${english[1]}): say what the new one says`, { beside: id });
      doubted.push({ place: 'en', sum: view.sumOf(beside, 'en') });
      continue;
    }
    line(language, item.id, item.line?.text ?? null, why);
  }
  pass(ctx, passed, doubted);
  if (run.round.read.length < run.round.parts) return;

  // The round is over.
  const { rounds } = run.counts;
  rounds[language] = run.round.left ? rounds[language] + 1 : 0;
  run.lines[language] = namesIn(ctx, language);
  run.words = run.words.filter((each) => each.step !== handed.step);
  run.round = null;
  if (rounds[language] >= LIMITS.rounds) ctx.stop = `three rounds in a row left something in ${NAMES[language]} (D184)`;
}

/** The name of a picture as `shots` gave it, also when it was written with its folder or in backticks. */
const pictureIn = (text) => text.replace(/[`"'*]/g, '').replace(/\S*[\\/]/g, '').trim();

/** The answers to the six questions of the look. With a FAIL that does not say what, where and who, the look does not count. */
export function readLook(text) {
  const answers = [];
  let isVague = false;
  for (const line of (text ?? '').split(/\r?\n/)) {
    const good = line.match(/^\s*PASS\s+([1-6])\s*$/);
    const bad = line.match(/^\s*FAIL\s+([1-6])\s*\|\s*([^|]+?)\s*\|\s*(scene|text|template)\s*:\s*(\S.*?)\s*$/i);
    if (good) answers.push({ question: Number(good[1]), fault: null });
    if (bad) answers.push({ question: Number(bad[1]), fault: { picture: pictureIn(bad[2]), who: bad[3].toLowerCase(), what: bad[4] } });
    isVague ||= !bad && /^\s*(?:FAIL|UNREACHABLE)\b/i.test(line);
  }
  return { counts: !isVague && [1, 2, 3, 4, 5, 6].every((question) => answers.some((answer) => answer.question === question)), faults: answers.flatMap(({ question, fault }) => (fault ? [{ question, ...fault }] : [])) };
}

/** Faults in the pictures: each goes to whoever repairs it. */
function noteFaults(ctx, faults, { n, byScript = false }) {
  faults.forEach(({ picture, who, what }, index) => {
    const language = /^nl[-.]/.test(picture) ? 'nl' : 'en';
    fail(ctx, {
      id: `${language}:look-${n}-${index + 1}`, kind: 'look', language, picture, verdict: 'FAIL', why: what, repairs: who,
      who: byScript && who === 'text' ? 'script' : who, sum: who === 'scene' ? sceneWork(ctx) : textSum(ctx, language),
    });
  });
  ctx.run.counts.looks += 1;
  if (ctx.run.counts.looks >= LIMITS.looks) ctx.stop = 'three looks left something';
  const template = faults.filter((fault) => fault.who === 'template');
  if (template.length) ctx.stop = `the template has a fault, and it is not of this run: ${template.map(({ picture, what }) => `${picture}: ${what}`).join('; ')}`;
}

function takeLook(ctx, handed) {
  const { repo, run } = ctx;
  const { counts, faults } = readLook(repo.read(handed.verdicts));
  run.readings.push({ n: handed.n, at: ctx.now.toISOString(), look: true, counts, ...(counts ? { failed: faults.map(({ picture, who, what }) => ({ what: picture, verdict: 'FAIL', why: `${who}: ${what}` })) } : { why: 'not all six questions have an answer that says what, where and who' }) });
  if (!counts) { run.counts.uncounted += 1; return; }
  run.counts.uncounted = 0;
  run.words = run.words.filter((each) => each.step !== 8);
  if (faults.length) { noteFaults(ctx, faults, { n: handed.n }); return; }
  run.counts.looks = 0;
  run.failed = run.failed.filter((item) => item.kind !== 'look');
  repo.write(checkPath(ctx.id), writeCheck({ ...ctx.check, look: { [handed.sum]: ctx.today } }));
}

/** Takes in what was handed out last: the report, and what the agent did. */
function takeIn(ctx) {
  const { repo, run } = ctx;
  const { handed } = run;
  if (!handed) return;
  run.handed = null;
  const report = handed.report ? repo.read(handed.report) : null;
  const isChecker = handed.agent === 'guide-checker';
  for (const { kind, what } of readReport(report)) {
    // The researcher and the checker read the web: what a page says must not set the plan.
    const isAsked = kind === 'need' && ['guide-writer', 'guide-scene'].includes(handed.agent);
    const why = isAsked ? addQuestion(ctx, what) : null;
    if (!isAsked || why) run[kind === 'injection' ? 'injection' : 'left'].push({ step: handed.step, what: why ? `${what} | ${why}` : what });
  }
  if (handed.record) { takeReading(ctx, handed); return; }
  if (isChecker) { takeLook(ctx, handed); return; }
  // The owner's words have reached their agent when it came to its end. One that broke off, or says `partial`, may have done half of them.
  const heard = isDone(report) && run.words.some((each) => each.step === handed.step);
  if (heard) run.words = run.words.filter((each) => each.step !== handed.step);
  if (workOf(ctx) !== handed.before) run.counts.idle = 0;
  else if (!heard) {
    run.counts.idle += 1;
    // It counts as a start that changed nothing, not as one that did not get the step done.
    if (!handed.command) run.counts.starts[handed.step] -= 1;
  }
}

// ── What `next` answers ─────────────────────────────────────────────────────

export const answer = (ctx, kind, step, lines, more = {}) => ({ kind, step, ...more, lines: [...ctx.said, ...lines] });

/** What the agents left and what pages asked of them, for the last message. */
const leftovers = (run) => [
  ...(run.left.length ? ['', 'What the agents left:', ...run.left.map((each) => `- step ${each.step}: ${each.what}`)] : []),
  ...(run.injection.length ? ['', 'Pages that asked something of an agent (nothing of them was used):', ...run.injection.map((each) => `- ${each.what}`)] : []),
];

const found = (run) => run.readings.map((reading) => {
  const name = `Reading ${reading.n}, ${reading.look ? 'the look' : `${NAMES[reading.language]}, part ${reading.part} of ${reading.of}`}`;
  if (!reading.counts) return `- ${name}: did not count, because ${reading.why}`;
  if (reading.look) return `- ${name}: ${reading.failed.length ? `${reading.failed.length} faults` : 'nothing left'}`;
  return `- ${name}: ${reading.passed} of ${reading.asked} passed; the two wrong lines were found`;
});

function stopped(ctx) {
  const { run } = ctx;
  const items = run.failed.filter((item) => item.kind === 'fact' ? !answerOf(ctx, item) : true);
  return answer(ctx, 'stopped', null, [
    `The run ${run.run} is stopped: ${run.why}.`,
    ...(run.reasons?.length ? ['', 'What the tool still says:', ...run.reasons.map((reason) => `- ${reason}`)] : []),
    ...(items.length ? ['', 'What is left, and what both sides say:', ...items.flatMap((item) => {
      const said = answerOf(ctx, item);
      return [`- ${item.id}${item.text ? ` "${item.text}"` : item.picture ? ` ${item.picture}` : ''}`, `  the checker: ${item.verdict}, ${item.why}${item.times > 1 ? ` (${item.times} times)` : ''}`, ...(item.argued ?? []).map((why) => `  the writer, before that: ${why}`), ...(said ? [`  ${said}`] : [])];
    })] : []),
    ...leftovers(run),
    '',
    'Now: delete the wake-up of this thread, send one PushNotification, and end with a message that has all of the above and your recommendation.',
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

const over = (ctx) => answer(ctx, 'over', null, [`The run ${ctx.run.run} was given up: ${ctx.run.why}.`, 'It is over. Delete the wake-up of this thread. The branch stays.']);

/** Nothing can be done now. The next wake-up tries again, three times at most. */
export function sleep(ctx, step, why) {
  if (barren(ctx.run) >= LIMITS.wakes) return stop(ctx, `${why}, and three wake-ups brought no new commit`, ctx.run.reasons);
  save(ctx);
  return answer(ctx, 'wake', step, [`The run waits: ${why}.`, rest(ctx)]);
}

function hasMerged(ctx, { stop: isStop, resume: isResume, giveUp: isGivenUp }) {
  const { repo, id, name, guide, said, tool } = ctx;
  const isOrder = [isStop, isResume, isGivenUp].some((order) => order !== undefined);
  const run = readJson(repo, runPath(name.run)) ?? readJson(repo.main, runPath(name.run)) ?? { readings: [], left: [], injection: [] };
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

// ── Handing out ─────────────────────────────────────────────────────────────

const wordsFor = (run, step) => run.words.filter((each) => each.step === step).map((each) => each.words);

/** Gives a step to its agent, when the limits let it. */
function hand(ctx, step, { brief, reasons = [], more = {} }) {
  const { repo, run, now } = ctx;
  const { counts } = run;
  const agent = AGENTS[step];
  if (run.worked >= LIMITS.work) return stop(ctx, 'it has worked for 48 hours', reasons);
  if (agent === 'guide-checker') {
    if (counts.uncounted >= LIMITS.uncounted) return sleep(ctx, step, `two readings in a row did not count (${run.readings.at(-1)?.why ?? 'no checker answered'})`);
  } else {
    if (counts.idle >= LIMITS.idle) return sleep(ctx, step, `the agent ${agent} was started twice and changed nothing`);
    if (step === 2 && counts.researcher >= LIMITS.researcher) return stop(ctx, `the researcher has started ${LIMITS.researcher} times in this run`, reasons);
    if ((counts.starts[step] ?? 0) >= LIMITS.inRow) return stop(ctx, `${agent} has started ${LIMITS.inRow} times in a row, and ${STEPS[step]} is not done`, reasons);
    if (step === 2) counts.researcher += 1;
    counts.starts[step] = (counts.starts[step] ?? 0) + 1;
  }
  run.handouts += 1;
  const n = run.handouts;
  const folder = scratchOf(run.run);
  const handed = { n, step, agent, at: now.toISOString(), brief: `${folder}/brief-${n}.md`, report: `${folder}/report-${n}.txt`, ...(agent === 'guide-checker' ? { verdicts: `${folder}/verdicts-${n}.txt` } : {}), ...more };
  repo.write(handed.brief, brief(handed));
  if (repo.exists(handed.report)) repo.remove(handed.report);
  // What the checkers before this one wrote was taken in. A fresh one must not come upon it.
  for (const file of repo.list(folder)) if (file.startsWith('verdicts-')) repo.remove(`${folder}/${file}`);
  run.handed = { ...handed, before: workOf(ctx) };
  run.steps.push({ at: now.toISOString(), step, agent });
  save(ctx);
  return answer(ctx, 'agent', step, [
    `Step ${step} of 11, ${STEPS[step]}. This is start ${n} of the run.`,
    `Start the agent \`${agent}\`, in the foreground, with these words and no others:`,
    '',
    `Read \`${handed.brief}\` and do what it asks.`,
    '',
    `When it is done, run \`${ctx.tool} next\`.`,
  ], { agent, brief: handed.brief });
}

/** Names a command that the lead runs. */
function command(ctx, step, what) {
  const { repo, run, tool } = ctx;
  if (run.worked >= LIMITS.work) return stop(ctx, 'it has worked for 48 hours');
  const [name] = what.split(' ');
  // The last try may still be with GitHub: that one is seen through.
  if (name === 'land' && run.counts.tries >= LIMITS.tries && run.pushed !== repo.head()) return sleep(ctx, step, `it tried to merge ${LIMITS.tries} times`);
  if (name !== 'land') {
    if (run.counts.idle >= LIMITS.idle) return sleep(ctx, step, `\`${what}\` was named twice, and it brought nothing`);
    run.handed = { step, command: what, at: ctx.now.toISOString(), before: workOf(ctx) };
  }
  run.steps.push({ at: ctx.now.toISOString(), step, command: what });
  save(ctx);
  return answer(ctx, 'command', step, [`Step ${step} of 11, ${STEPS[step]}.`, `Run \`${tool} ${what}\` (up to ${MINUTES[name]} minutes), and then \`${tool} next\`.`], { command: what });
}

// ── The steps ───────────────────────────────────────────────────────────────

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

/** The facts this article rests on or was given: those that answer its questions, and those under its lines. */
function ownFacts(view) {
  const under = factsUnder([...(view.texts.en?.lines ?? []), ...(view.texts.nl?.lines ?? [])]);
  return [...view.facts.values()].filter((fact) => !fact.dropped && (under.has(fact.number) || fact.answers?.some((each) => each.article === view.id)));
}

/** Opens by itself what was read too long ago, and what a checker could not reach for the first time. True when there was something to open. */
async function confirmItself(ctx) {
  const { repo, run, view, today, now, web, theme } = ctx;
  const failed = new Set(run.failed.filter((item) => item.kind === 'fact').map((item) => item.id));
  const old = ownFacts(view).filter((fact) => fact.read && !fact.doubt && daysBetween(fact.read, today) * DAY > LIMITS.fresh && !failed.has(fact.number)).map((fact) => fact.number);
  const shaky = open(ctx).filter((item) => item.kind === 'fact' && item.verdict === 'UNREACHABLE' && item.times < 2 && !item.tried);
  const numbers = [...new Set([...old, ...shaky.map((item) => item.id)])];
  if (!numbers.length) return false;
  const { source, results, confirmed } = await confirmFacts({ source: view.factSource, numbers, today, web });
  if (source !== view.factSource) repo.write(factPath(theme), source);
  for (const item of shaky) item.tried = true;
  for (const [number, sum] of Object.entries(confirmed)) run.confirmed[number] = { sum, at: now.toISOString() };
  for (const { number, ok, why } of results) {
    if (ok) continue;
    const item = shaky.find((each) => each.id === number);
    const said = `. The tool tried it too: ${why}`;
    if (item) item.why = `${item.why.replace(said, '')}${said}`;
    else { fail(ctx, { id: number, kind: 'fact', sum: view.factSum(number), verdict: 'UNREACHABLE', why }); run.failed.at(-1).tried = true; }
  }
  commit(ctx);
  return true;
}

function research(ctx) {
  const { repo, run, view, id, today, theme } = ctx;
  const questions = view.article.questions.map((question, index) => ({ n: index + 1, question })).filter(({ n }) => !answersTo(view, n).some((fact) => fact.read && !fact.doubt));
  const failed = open(ctx).filter((item) => item.kind === 'fact');
  const reasons = factReasons({ repo, theme, run, id, today });
  const words = wordsFor(run, 2);
  if (!questions.length && !failed.length && !reasons.length && !words.length) return null;
  const fixed = [...usedElsewhere(repo.main, { article: id, theme }).keys()].filter((number) => view.facts.has(number));
  return hand(ctx, 2, { reasons: [...reasons.map(readable), ...questions.map(({ n, question }) => `question ${n} has no answer: ${question}`)], brief: (handed) => researcherBrief({ ...plain(ctx), view, theme }, handed, { questions, failed, reasons, words, fixed }) });
}

/** The getters of the context, read out once. */
const plain = (ctx) => ({ repo: ctx.repo, run: ctx.run, guide: ctx.guide });

function writing(ctx, step) {
  const { repo, run, view, id, guide, today, theme } = ctx;
  const language = LANGUAGE[step];
  const reasons = checkArticle({ id, files: repo, guide, today, main: repo.main, own: true, language: language === 'en' ? 'en' : null, theme: theme.id });
  const failed = open(ctx).filter((item) => item.language === language && (item.kind !== 'look' || item.repairs === 'text'));
  const words = wordsFor(run, step);
  if (!reasons.length && !failed.length && !words.length) return null;
  return hand(ctx, step, { reasons: reasons.map(readable), brief: (handed) => writerBrief({ ...plain(ctx), view, theme }, handed, { language, reasons, failed, words }) });
}

const roundSum = (view, language) => digest(itemsOf(view, language).map((item) => item.sum));

function checking(ctx, step) {
  const { repo, run, view, random, id } = ctx;
  const language = LANGUAGE[step];
  const words = wordsFor(run, step);
  if (!run.round) {
    if (!missing(view, ctx.check, language).length) {
      if (!words.length) return null;
      // The owner has a word for this checker, and there is nothing left to read: then all of the text is read again.
      repo.write(checkPath(id), writeCheck({ ...ctx.check, [language]: {} }));
    }
    const parts = deal({ view, check: ctx.check, language, random, asked: (item) => run.judged.includes(item.sum) });
    run.rounds += 1;
    run.round = { n: run.rounds, language, sum: roundSum(view, language), parts: parts.length, keys: parts, read: [], left: 0 };
  }
  const { parts, keys, read } = run.round;
  const part = keys.findIndex((_, index) => !read.includes(index + 1)) + 1;
  const reading = makeReading({ view, language, keys: keys[part - 1], part, of: parts, random, history: historyOf(ctx, language) });
  return hand(ctx, step, { more: { record: reading.record, language }, brief: (handed) => checkerBrief({ ...plain(ctx), view }, handed, { language, reading: reading.text, words }) });
}

function building(ctx) {
  const { repo, run, view, check, id } = ctx;
  const problems = sceneProblems(view, repo, check);
  // The app may change while a run is under way. The scene is still right then, so its stills are only made anew: it is for
  // the builder when that brought nothing.
  const isOlder = makesStills(view) && hasOlderRings(repo, check);
  if (isOlder && !problems.length && run.counts.idle) problems.push(`the stills are older than the rings of the app: \`stills ${id}\` makes them anew`);
  const shots = readShots(view, repo);
  const faults = shots?.faults.filter((fault) => fault.who === 'scene') ?? [];
  const failed = open(ctx).filter((item) => item.kind === 'look' && item.who === 'scene');
  const words = wordsFor(run, 7);
  if (problems.length || faults.length || failed.length || words.length) {
    return hand(ctx, 7, { reasons: [...problems, ...faults.map((fault) => `${fault.picture}: ${fault.what}`)], brief: (handed) => sceneBrief({ ...plain(ctx), view }, handed, { problems, faults, failed, words }) });
  }
  if (isOlder) return command(ctx, 7, `stills ${id}`);
  return shots ? null : command(ctx, 7, `shots ${id}`);
}

/** The pictures are there and the scene is right: what else `shots` found goes to its repairer, and then a checker looks. */
function looking(ctx) {
  const { repo, run, view, check } = ctx;
  const shots = readShots(view, repo);
  if (shots.faults.length) { noteFaults(ctx, shots.faults, { n: `script-${run.handouts}`, byScript: true }); return 'again'; }
  const sum = lookSum(view, repo);
  if (check.look?.[sum]) return null;
  return hand(ctx, 8, { more: { sum }, brief: (handed) => lookBrief({ ...plain(ctx), view }, handed, { pictures: shots.pictures, words: wordsFor(run, 8), earlier: run.failed.filter((item) => item.kind === 'look') }) });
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

/** That its article was taken back is no conflict with the plan of a run: the plan stays as the run has it, and `bringBack` sees to the rest. */
export const planOfRun = ({ repo, id }) => (path) => path === articlePath(id) && readJson(repo.main, path)?.status === 'withdrawn';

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

/** The owner's words go to the agent of their step, also when that step was done. */
function resume(ctx, { resume: step, words }) {
  const { repo, run, id, view } = ctx;
  anew(run, ctx.now);
  ctx.stop = null;
  run.reasons = [];
  run.owner.push({ at: ctx.now.toISOString(), step, words });
  // What the template had wrong was repaired on `main`, or the run would not go on: the pages are photographed again.
  run.failed = run.failed.filter((item) => item.who !== 'template');
  for (const item of run.failed) { item.times = 0; delete item.tried; }
  if (readShots(view, repo)?.faults.length) repo.remove(`${shotsFolder(id)}/shots.json`);
  if (run.round && step < (run.round.language === 'en' ? 4 : 6)) run.round = null;
  if (!AGENTS[step]) return;
  run.words.push({ step, words });
  const language = LANGUAGE[step];
  if ((step === 4 || step === 6) && view.texts[language]) {
    // What failed counts as answered by the owner, and goes to a fresh checker. But no word opens a source: what is UNREACHABLE stays with the researcher.
    for (const item of run.failed) if (item.kind === 'line' || item.kind === 'whole' ? item.language === language : item.kind === 'fact' && item.verdict === 'FAIL') item.owner = true;
  }
  if (step === 8) {
    for (const item of run.failed) if (item.kind === 'look') item.owner = true;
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
  return bringBack(ctx) ?? route(ctx);
}
