// The route of a yearly check of the Ring guide (docs/design/ring-guide.md, section 20): the facts of a theme first, then
// one live article after the other, then all of them together to `main`. An article that cannot be put right goes off the
// site, and the others go on.

import { articlesOn, checkPath, parseFacts, readArticle, readJson, textPath } from './article.mjs';
import { readable } from './check.mjs';
import { factReasons } from './commands.mjs';
import { rereadingBrief } from './briefs.mjs';
import { factPath, isUnfoundFor, setField } from './facts.mjs';
import { answer, found, giveUpOn, leftovers, open, stop } from './faults.mjs';
import { hasOlderRings, makesStills, pictureFaults, pictureFolder, picturesOf, readShots, refusalPath, refusedStills, shotsFolder, shownSum, stillsProblems, writeCheck } from './look.mjs';
import { LIMITS } from './limits.mjs';
import { needed, notThere, opening } from './opening.mjs';
import { isShut } from './reading.mjs';
import { changedFacts, factsInUse, lostDoubts, needless, otherLines, strayIn, tooMuch } from './recheck.mjs';
import { backOf, holders, newArticle, withdrawalOf } from './runs.mjs';
import { checking, command, confirmItself, hand, looking, plain, roundSum, writing } from './steps.mjs';
import { factSum } from './sums.mjs';
import { noteFaults } from './takein.mjs';
import { because, commit, MINUTES, offCommand, save, wakeUpGoes, wordsFor } from './work.mjs';

const LANGUAGES = ['en', 'nl'];
/** More turns than any run has things to do. */
const TURNS = 200;

// ── What the run goes by ────────────────────────────────────────────────────

export const themeOf = ({ guide, name }) => guide.themes.find((theme) => theme.id === name.theme);
/** The articles of the theme that are live, whatever this run made of them. */
export const liveOn = (ctx) => articlesOn(ctx.repo.main, themeOf(ctx), ctx.guide);
const inHand = ({ run }, live) => live.filter((id) => !run.articles[id].back);

/** What this run changed of an article becomes again what it is on `main`: the run has given it up, or it is off the site already. */
export function putBack({ repo, run }, id) {
  const folder = pictureFolder(id);
  const pictures = new Set([repo, repo.main].flatMap((files) => files.list(folder)));
  for (const path of [textPath(id, 'en'), textPath(id, 'nl'), checkPath(id), ...[...pictures].map((name) => `${folder}/${name}`)]) {
    const [was, is] = [repo.main, repo].map((files) => files.readBytes(path));
    if (was === null && is !== null) repo.remove(path);
    else if (was !== null && !(is && was.equals(is))) repo.write(path, was);
  }
  for (const list of ['failed', 'words']) run[list] = run[list].filter((each) => each.article !== id);
  if (run.round?.article === id) run.round = null;
}

/** The articles that are live now, and all others as they are on `main`. */
export function settleArticles(ctx) {
  const { run } = ctx;
  const live = liveOn(ctx);
  for (const id of live) run.articles[id] ??= newArticle();
  for (const id of Object.keys(run.articles)) if (run.articles[id].back || !live.includes(id)) putBack(ctx, id);
  return live;
}

/**
 * Names the command that takes an article off the site. The run does not wait for it, because the other articles can go on. When nothing
 * else is left (`isLast`), it does.
 */
function takeBack(ctx, id, { isLast }) {
  const { run, tool, now } = ctx;
  const own = run.articles[id];
  const what = offCommand(run, id);
  const why = own.told ? `${id} still stands on the site, and has to go. The same command does what is left.` : `${id} goes off the site, because the yearly check gave it up: ${own.back}.`;
  own.told = now.toISOString();
  if (isLast) {
    return command(ctx.about(id), 10, what, [`${id} has to be off the site before the rest can merge.`,
      `Run \`${tool} ${what}\` (up to ${MINUTES.withdraw} minutes), and do what it says. When it has merged, run \`${tool} next\`.`]);
  }
  run.steps.push({ at: now.toISOString(), step: 10, article: id, command: what });
  save(ctx);
  return answer(ctx, 'command', 10, [why,
    `Run \`${tool} ${what}\` (up to ${MINUTES.withdraw} minutes). When it says to link or to watch a pull request, do that, and tell the owner that ${id} is taken back. But do not end your turn for it: run \`${tool} next\`, because the rest of the check goes on.`], { command: what });
}
/** Whether that has to be named now: at once, and then again after some minutes, because what GitHub has checked nobody else brings to `main`. */
function hasToGo({ repo, run, now }, id) {
  const { back, told } = run.articles[id];
  return Boolean(back) && (told ? now - Date.parse(told) >= LIMITS.tell : !withdrawalOf(repo, id));
}

// ── Step 2: the facts ───────────────────────────────────────────────────────

/** A doubt that an agent took out by hand comes back: nobody has judged between its two facts. */
function keepDoubts({ repo, run, theme }) {
  const [was, is] = [repo.main, repo].map((files) => files.read(factPath(theme)));
  const lost = lostDoubts(was, is, run.cleared);
  if (lost.length) repo.write(factPath(theme), lost.reduce((source, { number, doubt }) => setField(source, number, 'Doubt', `${doubt.first}, ${doubt.why}`), is));
}

/** A doubt is over when one of its two facts fell, or when the checkers of an article let both of them stand in this run. That one may be off the site by now. */
function endDoubts(ctx, articles) {
  const { repo, run, view, theme } = ctx;
  const { facts } = view;
  let source = view.factSource;
  for (const { number, doubt, dropped } of facts.values()) {
    if (!doubt || dropped) continue;
    const passes = articles.includes(run.doubts[number]) ? readJson(repo, checkPath(run.doubts[number]))?.facts : null;
    const isCleared = passes && facts.has(doubt.first) && [number, doubt.first].every((each) => passes[view.factSum(each)]);
    if (isCleared) run.cleared.push(number);
    if (isCleared || facts.get(doubt.first)?.dropped) source = setField(source, number, 'Doubt', null);
  }
  if (source !== view.factSource) repo.write(factPath(theme), source);
}

/**
 * A source can shut while a checker reads. A fact that is as on `main` passed there, and has the same time then as one that did not open this
 * morning: nobody looks for another source, what rests on it is judged by its words, and a doubt about it waits.
 */
function giveTime(ctx, articles) {
  const { repo, run, view, theme } = ctx;
  const { numbers: changed } = changedFacts(repo.main.read(factPath(theme)), view.factSource);
  const shut = open(ctx).filter(({ id, kind, opened }) => kind === 'fact' && opened === false && !changed.has(id) && !view.facts.get(id).failed);
  if (!shut.length) return;
  for (const id of articles) {
    const [was, is] = [repo.main, repo].map((files) => readJson(files, checkPath(id)) ?? {});
    const passed = shut.map((item) => view.factSum(item.id)).filter((sum) => was.facts?.[sum]).map((sum) => [sum, was.facts[sum]]);
    if (passed.length) repo.write(checkPath(id), writeCheck({ ...is, facts: { ...Object.fromEntries(passed), ...is.facts } }));
  }
  let source = view.factSource;
  for (const item of shut) {
    source = notThere(ctx, source, view.facts.get(item.id));
    run.failed = run.failed.filter((other) => other !== item);
    for (const number of Object.keys(run.doubts)) if ([number, view.facts.get(number)?.doubt?.first].includes(item.id)) delete run.doubts[number];
  }
  repo.write(factPath(theme), source);
}

/**
 * What only an article needed that goes off the site is for nobody any more. What was not found gets its day, as every fact on which no
 * live article rests. What a checker did not let stand falls: nobody will put it right, and nobody may rest on it.
 */
function letGo(ctx, articles) {
  const { repo, run, view, theme, today } = ctx;
  const isNeeded = needed(ctx, articles);
  let source = view.factSource;
  for (const item of open(ctx).filter(({ id }) => !isNeeded.has(id))) {
    source = item.verdict === 'UNREACHABLE' ? notThere(ctx, source, view.facts.get(item.id)) : setField(source, item.id, 'Dropped', `${today}, a checker did not let it stand: ${item.why}`);
    run.failed = run.failed.filter((other) => other !== item);
  }
  if (source !== view.factSource) repo.write(factPath(theme), source);
}

/** What is not found any more, or did not pass, goes to the researcher. */
function researching(ctx, articles) {
  const { repo, run, view, theme, today } = ctx;
  const failed = open(ctx);
  const reasons = factReasons({ repo, theme, run, id: null, today });
  const words = wordsFor(ctx, 2);
  if (!failed.length && !reasons.length && !words.length) return null;
  return hand(ctx, 2, { reasons: reasons.map(readable), brief: (handed) => rereadingBrief({ ...plain(ctx), view, theme }, handed, { articles, failed, reasons, words }) });
}

// ── Steps 3 to 8: one article ───────────────────────────────────────────────

/**
 * The first article that rests on one of the two facts of a doubt, or asked for what was not found, has both of them read again, whatever
 * they passed before. With a source that is shut nobody can do that, and the doubt waits.
 */
function takeDoubts(ctx, articles) {
  const { repo, run, id, view, check } = ctx;
  const used = new Set([...factsInUse(repo, [id]).keys(), ...[...view.facts.values()].filter((fact) => isUnfoundFor(fact, [id])).map(({ number }) => number)]);
  for (const { number, doubt, dropped } of view.facts.values()) {
    if (!doubt || dropped || articles.includes(run.doubts[number]) || !(used.has(number) || used.has(doubt.first)) || [number, doubt.first].some((each) => isShut(view, each))) continue;
    run.doubts[number] = id;
    for (const each of [number, doubt.first]) if (view.facts.has(each)) delete check.facts?.[view.factSum(each)];
    repo.write(checkPath(id), writeCheck(check));
  }
}

/**
 * Steps 7 and 8, for an article that looks otherwise than on `main`. Nobody repairs a scene here. But a computer can fail to draw one, and
 * a checker can be wrong about it: what `stills`, `shots` or the look has against a scene counts once the same one finds something twice.
 * A fault in the template stops the run before that, because a scene may only look wrong for it.
 */
function seeing(ctx, before) {
  const { repo, run, view, check, id, own } = ctx;
  if (shownSum(before, repo.main) === shownSum(view, repo) && !wordsFor(ctx, 8).length) return null;
  const folder = pictureFolder(id);
  const shown = picturesOf(view);
  for (const name of repo.list(folder)) if (!shown.includes(`${folder}/${name}`)) repo.remove(`${folder}/${name}`);
  const notRight = (why) => giveUpOn(ctx, `its scene is not right any more, and a yearly check does not touch the module: ${why}`);
  const [problem] = pictureFaults(view, repo);
  if (problem) return notRight(problem);
  const isOld = makesStills(view) && (stillsProblems(view, repo, check).length > 0 || hasOlderRings(repo, check));
  const shots = readShots(view, repo);
  const template = shots?.faults.filter(({ who }) => who === 'template') ?? [];
  if (template.length) { noteFaults(ctx, template, { n: `script-${run.handouts}`, byScript: true }); return 'again'; }
  const seen = open(ctx).filter((item) => item.who === 'scene' && !item.again);
  const against = [
    ['stills', isOld ? refusedStills(view, repo) : null],
    ['shots', shots?.faults.find(({ who }) => who === 'scene')?.what],
    ['the look', seen[0]?.why],
  ].filter(([, why]) => why);
  const twice = against.find(([by]) => own.counts.scene.includes(by));
  if (twice) return notRight(twice[1]);
  if (against.length) {
    own.counts.scene.push(...against.map(([by]) => by));
    for (const item of seen) item.again = true;
    for (const path of [refusalPath(id), `${shotsFolder(id)}/shots.json`]) if (repo.exists(path)) repo.remove(path);
    return 'again';
  }
  if (isOld) return command(ctx, 7, `stills ${id}`);
  return shots ? looking(ctx) : command(ctx, 7, `shots ${id}`);
}

/** What is left to do for one article, or null when it may go to `main` as it is. */
function correcting(ctx, articles) {
  const { repo, id, guide, theme, own } = ctx;
  takeDoubts(ctx, articles);
  const before = readArticle(id, repo.main, guide);
  // What a writer may not change comes back first. Only then is it known what the article loses.
  const much = strayIn({ id, files: repo, main: repo.main, guide, theme }).length ? null : tooMuch(before, ctx.view);
  if (much) return giveUpOn(ctx, much);
  for (const [step, find] of [[3, writing], [4, checking], [5, writing], [6, checking]]) {
    const done = find(ctx, step);
    if (done) return done;
    delete own.counts.starts[step];
  }
  return seeing(ctx, before);
}

// ── The end ─────────────────────────────────────────────────────────────────

/** What the check found, for the last message: the facts as they were on `main` are no longer there then. */
function findings(ctx, live) {
  const { repo, run, view, theme, guide } = ctx;
  const before = new Map(parseFacts(repo.main.read(factPath(theme)) ?? '').facts.map((fact) => [fact.number, fact]));
  // An article that went off the site meanwhile has its texts on `main` all the same, and it may have gone for one of these.
  const rests = [factsInUse(repo.main, Object.keys(run.articles)), factsInUse(repo, live)];
  const on = (number) => ` · ${[...new Set(rests.flatMap((used) => [...(used.get(number) ?? [])]))].join(', ') || 'no live article rests on it'}`;
  // No theme comes up for a fact on which nothing rests.
  const used = factsInUse(repo.main, live);
  const again = (number) => (used.has(number) ? ', and is looked for once more next Monday' : '. No live article rests on it, so it is looked for again when this theme has its next turn, and falls when it is not there then either');
  const lines = [];
  let same = 0;
  for (const fact of view.facts.values()) {
    const was = before.get(fact.number);
    if ((was ?? fact).dropped) continue;
    if (!was) lines.push(`${fact.number} is new: ${fact.statement}${on(fact.number)}`);
    else if (fact.dropped) lines.push(`${fact.number} fell, because ${fact.dropped.why}. It said: ${was.statement}${on(fact.number)}`);
    else if (factSum(was) !== factSum(fact)) lines.push(`${fact.number} was corrected${was.statement === fact.statement ? `, and still says: ${fact.statement}` : `. It said: ${was.statement}. It says now: ${fact.statement}`}${on(fact.number)}`);
    else if (fact.failed) lines.push(`${fact.number} was not found${again(fact.number)}: ${fact.statement}${used.has(fact.number) ? on(fact.number) : ''}`);
    else if (fact.read !== was.read) same += 1;
  }
  const texts = live.filter((id) => !run.articles[id].back).flatMap((id) => {
    const [was, is] = [repo.main, repo].map((files) => readArticle(id, files, guide));
    const { count, of } = otherLines(was, is, 'en');
    const dutch = otherLines(was, is, 'nl');
    return count || dutch.count ? [`${id} says something else in ${count} of its ${of} lines, and in ${dutch.count} of ${dutch.of} in Dutch`] : [];
  });
  return [`${same} facts stand in their sources as they did`, ...lines, ...texts];
}

function ending(ctx, live) {
  const { repo, run, view, theme, today } = ctx;
  const gone = live.find((id) => run.articles[id].back);
  if (gone) return takeBack(ctx, gone, { isLast: true });
  // The researcher wrote it for a line that did without it in the end.
  const idle = needless({ files: repo, main: repo.main, theme, articles: live });
  if (idle.length) {
    repo.write(factPath(theme), idle.reduce((source, { number }) => setField(source, number, 'Dropped', `${today}, no line rests on it`), view.factSource));
    return 'again';
  }
  const now = findings(ctx, live);
  if (JSON.stringify(now) !== JSON.stringify(run.found)) {
    run.found = now;
    commit(ctx, { notes: 'what it found' });
  }
  return command(ctx, 9, 'land');
}

// ── The route ───────────────────────────────────────────────────────────────

/** One time from the beginning: what is left to do, or 'again' when the tool did something itself. */
async function once(ctx) {
  const { repo, run } = ctx;
  const live = settleArticles(ctx);
  // It stands on the site as long as nobody takes it back, so this comes before everything else.
  const gone = live.find((id) => hasToGo(ctx, id));
  if (gone) return takeBack(ctx, gone, { isLast: false });
  const articles = inHand(ctx, live);

  // A round that has begun is read to its end, as long as the text is what it was dealt for.
  if (run.round) {
    const at = ctx.about(run.round.article);
    if (roundSum(at.view, run.round.language) === run.round.sum) return checking(at, run.round.language === 'en' ? 4 : 6);
    run.round = null;
  }

  keepDoubts(ctx);
  const wait = await opening(ctx, articles);
  if (wait) return wait;
  if (await confirmItself(ctx)) return 'again';
  giveTime(ctx, articles);
  // A doubt goes with a fact that falls here.
  letGo(ctx, articles);
  endDoubts(ctx, articles);
  const research = researching(ctx, articles);
  if (research) return research;
  delete run.counts.starts[2];
  for (const id of articles) {
    const done = correcting(ctx.about(id), articles);
    if (done) return done;
  }
  return ending(ctx, live);
}

/** Finds the first thing that is not done in a yearly check, and gives it out. */
export async function yearly(ctx) {
  const { repo, run } = ctx;
  if (!run.steps.length) {
    const holder = holders(repo).find((other) => other.theme === run.theme);
    if (holder) return stop(ctx, `the run ${holder.run} (${holder.state}) has the theme ${run.theme}, and a theme has one run at a time`);
  }
  for (let turn = 0; turn < TURNS; turn += 1) {
    if (ctx.stop) return stop(ctx, ctx.stop);
    const done = await once(ctx);
    if (done !== 'again') return done;
  }
  throw new Error('next goes round and round: this is a fault in tools/guide/yearly.mjs');
}

/** What is left once a yearly check stands on `main`, with everything that the last message has. */
export function yearlyHasMerged(ctx, run, isOrder) {
  const { repo, guide, said, tool, name } = ctx;
  const live = liveOn(ctx);
  // The run gave it up, `live` found its page wrong after the merge, or the owner took it back.
  const back = Object.keys(run.articles ?? {}).filter((id) => run.articles[id].back || !live.includes(id));
  const going = back.filter((id) => run.articles[id].back && withdrawalOf(repo, id));
  const theme = themeOf(ctx);
  return { kind: 'command', step: 11, command: 'live', lines: [
    ...said,
    ...(isOrder ? [`Your order was not noted: this run has merged, and nothing is written in it any more. If an article is wrong, \`${tool} withdraw <id> "<why>"\` takes it back.`, ''] : []),
    `The yearly check of the theme ${theme.en.name} is on main. Run \`${tool} live\` (up to ${MINUTES.live} minutes): it looks whether the pages of its articles are live and right.`,
    ...going.map((id) => `Taking ${id} back is not over yet: \`${tool} ${offCommand(run, id)}\` goes on with that, until it says that it is done.`),
    `When that is so, the run is over: ${wakeUpGoes(ctx)}. End with a message to the owner that has all of this:`,
    '',
    ...live.flatMap((id) => { const { article } = readArticle(id, repo.main, guide); return [`- ${guide.site}/en/guide/${article.address.en}/`, `- ${guide.site}/nl/gids/${article.address.nl}/`]; }),
    '',
    `What the yearly check found (${name.run}):`,
    ...(run.found ?? []).map((line) => `- ${line}`),
    ...back.map((id) => `- ${id} was taken back${run.articles[id].back ? `: ${run.articles[id].back}` : because(backOf(repo.main, id))}`),
    ...(run.readings.length ? ['', 'What the readings found:', ...found(run)] : []),
    ...leftovers(run),
  ] };
}
