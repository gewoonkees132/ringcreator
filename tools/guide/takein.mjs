// Takes in what an agent of the Ring guide did (docs/design/ring-guide.md, sections 14 to 16): its report, the verdicts of
// a reading and the answers of a look. Who repairs what did not pass is noted with it.

import { articlePath, checkPath, readJson, textPath } from './article.mjs';
import { readLog } from './commands.mjs';
import { factPath } from './facts.mjs';
import { fail, giveUpOn, heirs, isHere, namesIn, sceneWork, textSum } from './faults.mjs';
import { INVISIBLES } from './language.mjs';
import { LIMITS } from './limits.mjs';
import { refusalPath, shotsFolder, writeCheck } from './look.mjs';
import { isShut, itemsOf, judge, placeOf } from './reading.mjs';
import { digest } from './sums.mjs';
import { heard, NAMES, wordsFor } from './work.mjs';

/** Everything an agent can do that brings the run on: when this stays the same, the start changed nothing. */
export function workOf(ctx) {
  const { repo, run, id, theme } = ctx;
  return digest([repo.read(articlePath(id)), repo.read(textPath(id, 'en')), repo.read(textPath(id, 'nl')), theme ? repo.read(factPath(theme)) : null, sceneWork(ctx),
    repo.read(`${shotsFolder(id)}/shots.json`), repo.read(refusalPath(id)), run.confirmed, run.failed.map((item) => item.keep ?? null)]);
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
  if (run.articles) return 'it was needed, and a recheck adds no question';
  const article = readJson(repo, articlePath(id));
  if (!article?.questions) return 'it was needed, and there was no plan to put it in';
  if (question.length > LIMITS.said) return 'it was needed, and it is too long for a question';
  if (article.questions.some((each) => each.trim().toLowerCase() === question.toLowerCase())) return 'it was needed, and the plan has this question already';
  article.questions.push(question);
  run.asked += 1;
  repo.write(articlePath(id), `${JSON.stringify(article, null, 2)}\n`);
  return null;
}

/**
 * Notes what passed, takes back what a later reading doubts, and forgets the PASS of lines and facts that are no longer there. A Dutch line
 * is known by the English one beside it. As long as the two texts are not alike none has one, and then no PASS of the Dutch text is forgotten.
 */
function pass(ctx, passed, doubted) {
  const { view, check, today, repo, id } = ctx;
  for (const { place, sum } of passed) check[place] = { ...check[place], [sum]: today };
  for (const { place, sum } of doubted) delete check[place]?.[sum];
  const now = { facts: new Set(), en: new Set(), nl: new Set() };
  for (const language of ['en', 'nl']) if (view.texts[language]) for (const item of itemsOf(view, language)) now[placeOf(item, language)].add(item.sum);
  for (const place of ['facts', 'en', ...(view.differs ? [] : ['nl'])]) check[place] = Object.fromEntries(Object.entries(check[place] ?? {}).filter(([sum]) => now[place].has(sum)));
  repo.write(checkPath(id), writeCheck(check));
}

/** In a recheck: which of its articles something is about. */
const ofArticle = ({ article }) => (article ? { article } : {});
/** The run stops once this has been taken in. A recheck gives up on this article alone. */
const end = (ctx, why) => { if (ctx.run.articles) giveUpOn(ctx, why); else ctx.halt(why); };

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
    n: handed.n, at: ctx.now.toISOString(), ...ofArticle(handed), language, part: record.part, of: record.of, asked: judged.results.length,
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
      if (item) run.failed = run.failed.filter((other) => isOfNow(other) || !isHere(ctx, other) || !(other.kind === item.kind && (other.id === item.id || (item.kind === 'line' && pairs.get(other.id) === item.id))));
      continue;
    }
    if (!item || item.along) continue;
    run.round.left += 1;
    const { verdict, why } = result;
    if (item.kind === 'fact') { failFact(item.id, verdict, why); continue; }
    const under = verdict === 'UNREACHABLE' ? (item.line?.mark?.facts ?? []).filter((number) => view.facts.has(number)) : [];
    if (under.length) {
      // Its fact has a week more, and the line is read by its words. Whoever did not do that has said nothing, and a fresh checker gets the line.
      if (under.some((number) => isShut(view, number))) continue;
      // What did not open is not for the writer: the facts under the line go to the researcher, and of these those alone whose source stayed shut.
      const closed = under.filter((number) => result.closed.includes(number));
      for (const number of closed.length ? closed : under) if (!run.failed.some((other) => other.id === number && isOfNow(other))) failFact(number, verdict, why);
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
  const { rounds } = ctx.own.counts;
  rounds[language] = run.round.left ? rounds[language] + 1 : 0;
  ctx.own.lines[language] = namesIn(ctx, language);
  heard(ctx, handed.step);
  run.round = null;
  if (rounds[language] >= LIMITS.rounds) end(ctx, `three rounds in a row left something in ${NAMES[language]} (D184)`);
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
export function noteFaults(ctx, faults, { n, byScript = false }) {
  faults.forEach(({ picture, who, what }, index) => {
    const language = /^nl[-.]/.test(picture) ? 'nl' : 'en';
    fail(ctx, {
      id: `${language}:look-${n}-${index + 1}`, kind: 'look', language, picture, verdict: 'FAIL', why: what, repairs: who,
      who: byScript && who === 'text' ? 'script' : who, sum: who === 'scene' ? sceneWork(ctx) : textSum(ctx, language),
    });
  });
  // One in the template is not of this article, so that look does not count among its three.
  const template = faults.filter((fault) => fault.who === 'template');
  if (template.length) { ctx.halt(`the template has a fault, and it is not of this run: ${template.map(({ picture, what }) => `${picture}: ${what}`).join('; ')}`); return; }
  const { counts } = ctx.own;
  counts.looks += 1;
  if (counts.looks >= LIMITS.looks) end(ctx, 'three looks left something');
}

function takeLook(ctx, handed) {
  const { repo, run } = ctx;
  const { counts, faults } = readLook(repo.read(handed.verdicts));
  run.readings.push({ n: handed.n, at: ctx.now.toISOString(), ...ofArticle(handed), look: true, counts, ...(counts ? { failed: faults.map(({ picture, who, what }) => ({ what: picture, verdict: 'FAIL', why: `${who}: ${what}` })) } : { why: 'not all six questions have an answer that says what, where and who' }) });
  if (!counts) { run.counts.uncounted += 1; return; }
  run.counts.uncounted = 0;
  heard(ctx, 8);
  if (faults.length) { noteFaults(ctx, faults, { n: handed.n }); return; }
  ctx.own.counts.looks = 0;
  if (run.articles) ctx.own.counts.scene = [];
  run.failed = run.failed.filter((item) => item.kind !== 'look' || !isHere(ctx, item));
  repo.write(checkPath(ctx.id), writeCheck({ ...ctx.check, look: { [handed.sum]: ctx.today } }));
}

/** Takes in what was handed out last: the report, and what the agent did. */
export function takeIn(whole) {
  const { repo, run } = whole;
  const { handed } = run;
  if (!handed) return;
  run.handed = null;
  const ctx = handed.article ? whole.about(handed.article) : whole;
  const report = handed.report ? repo.read(handed.report) : null;
  const isChecker = handed.agent === 'guide-checker';
  for (const { kind, what } of readReport(report)) {
    // The researcher and the checker read the web: what a page says must not set the plan.
    const isAsked = kind === 'need' && ['guide-writer', 'guide-scene'].includes(handed.agent);
    const why = isAsked ? addQuestion(ctx, what) : null;
    if (!isAsked || why) run[kind === 'injection' ? 'injection' : 'left'].push({ step: handed.step, ...ofArticle(handed), what: why ? `${what} | ${why}` : what });
  }
  if (handed.record) { takeReading(ctx, handed); return; }
  if (isChecker) { takeLook(ctx, handed); return; }
  // The owner's words have reached their agent when it came to its end. One that broke off, or says `partial`, may have done half of them.
  const isHeard = isDone(report) && wordsFor(ctx, handed.step).length > 0;
  if (isHeard) heard(ctx, handed.step);
  if (workOf(ctx) !== handed.before) run.counts.idle = 0;
  else if (!isHeard) {
    run.counts.idle += 1;
    // It counts as a start that changed nothing, not as one that did not get the step done. But whoever came to the end of a brief about one
    // article of a recheck, and found nothing there that they could change, says something of that article: the others need not stop for it.
    if (!handed.command && !(handed.article && isDone(report))) ctx.own.counts.starts[handed.step] -= 1;
  }
}
