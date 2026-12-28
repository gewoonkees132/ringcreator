// The gate of the Ring guide (docs/design/ring-guide.md, section 17): whether a change may go to `main` without a
// person. On GitHub it runs from `main`, so with the tool and the rules of `main`. It reads the change out of git,
// file by file, and runs none of it.

import { isDeepStrictEqual } from 'node:util';
import { articlePath, articlesIn, articlesOn, checkPath, readArticle, readJson, textPath } from './article.mjs';
import { checkArticle, checkPlan, quoted, readable } from './check.mjs';
import { factReasons } from './commands.mjs';
import { dayOf, factPath } from './facts.mjs';
import { hasOlderRings, lookSum, makesStills, sceneProblems, shownSum } from './look.mjs';
import { outOfDate } from './make.mjs';
import { missing } from './reading.mjs';
import { lostDoubts, needless, strayIn } from './recheck.mjs';
import { mayChange, runOf, runPath } from './runs.mjs';

const GUIDE = 'docs/guide/guide.json';
/**
 * What belongs to the runs, beside the fact files: everything in docs/guide/ but the words of the template, the scenes and the pictures. Also
 * such a folder itself, because a link in its place would bring all of it at once.
 */
const OF_RUNS = /^(?:docs\/guide\/(?!(?:guide\.json|how\.(?:en|nl)\.md)$)|guide\/(?:scenes|pictures)(?:\/|$))/;
const LANGUAGES = ['en', 'nl'];
/** How git has a file: an ordinary one, and one that is gone. A link, a program or another repository has another mode. */
const [ORDINARY, GONE] = ['100644', '000000'];
/** A list that nobody reads to its end says nothing. */
const SAID = 30;
export const told = (reasons) => [...reasons.slice(0, SAID), ...(reasons.length > SAID ? [`and ${reasons.length - SAID} more`] : [])];

/** What has no PASS for what it says now. */
function unread(view, check) {
  return LANGUAGES.filter((language) => view.texts[language]).flatMap((language) => missing(view, check, language).map((item) => {
    const file = textPath(view.id, language);
    if (item.kind === 'fact') return `${item.number} has no PASS`;
    return item.kind === 'whole' ? `${file}, the text as a whole, has no PASS` : `${file}:${item.line.at}: ${quoted(item.line)} has no PASS`;
  }));
}

/** What is not right in what a visitor sees: the scene, its stills, the pictures, and the look at the pages. */
function unseen(view, files, check) {
  return [
    ...sceneProblems(view, files, check).map((what) => `${view.id}: ${what}`),
    ...(makesStills(view) && hasOlderRings(files, check) ? [`${view.id}: the stills are older than the rings of the app`] : []),
    ...(check.look?.[lookSum(view, files)] ? [] : [`${view.id}: the look has no PASS for the texts, the scene, the pictures and the template as they are now`]),
  ];
}

/** An article keeps the fact file on which it rests on `main`. */
const movedFrom = (home, { id, theme }) => (home && theme && home.id !== theme.id
  ? [readable({ file: articlePath(id), at: 1, what: `it rests on ${factPath(home)} on main, and here on ${factPath(theme)}: an article keeps its fact file` })] : []);

/** What keeps an article of a run off `main`. All of it is something that `next` hands out. */
function ofArticle({ name, files, main, guide, run, today }) {
  const { id } = name;
  const view = readArticle(id, files, guide, { theme: run?.theme });
  const before = readJson(main, articlePath(id));
  const home = before && readArticle(id, main, guide).theme;
  const others = articlesIn(main).filter((other) => other.id !== id);
  const taken = Object.fromEntries(LANGUAGES.map((language) => [language, others.map(({ article }) => article.address?.[language])]));
  const library = { designs: readJson(main, 'library/designs.json'), facts: readJson(main, 'library/facts.json') };
  const reasons = checkPlan({ id, article: view.article, guide, library, taken, before: before?.questions ?? [], asked: run?.asked ?? 0 });
  if (!view.article) return reasons.map(readable);
  const check = readJson(files, checkPath(id)) ?? {};
  const say = (what) => readable({ file: articlePath(id), at: 1, what });
  return [
    ...(view.article.status === 'live' ? [] : [say(`its status is "${view.article.status}", and this branch brings a live article: \`withdraw\` takes one back`)]),
    ...(before?.status === 'withdrawn' && !run?.back ? [say('it was taken back on main, and nothing says that all of it was read and seen again: `next` sees to that')] : []),
    ...movedFrom(home, view),
    ...Object.entries(view.article.waits ?? {}).map(([step, whom]) => say(`it still waits before step ${step} for ${whom}`)),
    ...reasons.map(readable),
    ...(view.theme ? factReasons({ repo: { ...files, main }, theme: view.theme, run, id, today }).map(readable) : []),
    ...checkArticle({ id, files, guide, today, main, own: true, theme: run?.theme }).map(readable),
    ...unread(view, check),
    ...unseen(view, files, check),
  ];
}

/** What a recheck changed that it may not, and what of its articles nobody has read or seen since. */
function ofRecheck({ files, main, guide, run, today, theme, articles }) {
  const file = factPath(theme);
  const facts = [
    ...factReasons({ repo: { ...files, main }, theme, run, id: null, today }),
    ...lostDoubts(main.read(file), files.read(file), run?.cleared ?? []).map(({ number, at, doubt }) => ({ file, at, what: `${number} was in doubt on main (${doubt.first}, ${doubt.why}), and no checker let both of them stand: only the tool takes a Doubt out` })),
    ...needless({ files, main, theme, articles }).map(({ number, at }) => ({ file, at, what: `${number} is new, and no line rests on it: a recheck brings what a line needs, and nothing more` })),
  ].map(readable);
  return [...facts, ...articles.flatMap((id) => {
    const [before, view] = [main, files].map((each) => readArticle(id, each, guide));
    const check = readJson(files, checkPath(id)) ?? {};
    return [
      ...movedFrom(theme, view),
      ...strayIn({ id, files, main, guide, theme }).map(readable),
      ...unread(view, check),
      // Only a date may have changed. Then nobody has to look at the article again.
      ...(shownSum(before, main) === shownSum(view, files) ? [] : unseen(view, files, check)),
    ];
  })];
}

/** Taking an article back changes its status, and nothing else needs to be right: that may be why it goes. */
function ofWithdrawal({ name: { id }, files, main }) {
  const [before, after] = [main, files].map((each) => readJson(each, articlePath(id)));
  if (!before) return [`there is no article ${id} on main`];
  if (before.status !== 'live') return [`the article ${id} was taken back already`];
  if (after?.status === 'live') return [`the article ${id} is still live, and this branch is there to take it back`];
  return isDeepStrictEqual(after, { ...before, status: 'withdrawn' }) ? [] : [`only the status changes in ${articlePath(id)}, to "withdrawn"`];
}

/** What is wrong with the file of the run: by it everyone sees that a run has merged, and what `confirm` found. */
function ofRunFile({ name, files, main, run }) {
  const path = runPath(name.run);
  if (main.exists(path)) return [`the run ${name.run} has merged already: a later one has a branch of its own`];
  if (!files.exists(path)) return [`${path} is not in the change`];
  if (run?.run !== name.run) return [`${path} is not the file of this run`];
  return run.state === 'open' ? [] : [`the run ${name.run} is ${run.state}`];
}

/** An address on `main` was shared and found. It stays, also under the notice that an article was taken back. */
function ofAddresses({ files, main }) {
  const said = (article) => LANGUAGES.map((language) => article?.address?.[language]).join(' · ');
  return articlesIn(main).flatMap(({ id, article }) => {
    const now = readJson(files, articlePath(id));
    if (!files.exists(articlePath(id))) return [`the article ${id} is on main, and here it is gone`];
    return said(now) === said(article) ? [] : [`the article ${id} has the address ${said(article)} on main, and a live address never changes`];
  });
}

/** What the tool of `main` would make of these sources, held against what the change brings. */
function ofPages({ files, today }) {
  const { changed, gone, open } = outOfDate(files, today);
  return [...open, ...[...changed.keys()].map((path) => `${path} is not what \`npm run guide\` makes`), ...gone.map((path) => `${path} is nothing that \`npm run guide\` makes`)];
}

/**
 * Judges a change.
 * @param {{ branch: string|null, change: { files: object, changed: { path: string, mode: string }[], hasMain: boolean }, main: object, now: Date }} what
 * @returns {{ name: object|null, reasons: { what: string, own: boolean }[] }} `name` is what the branch says of its run, and null for any
 *   other branch; `own` marks what `next` can bring in order
 */
export function judge({ branch, change: { files, changed, hasMain }, main, now }) {
  const guide = readJson(main, GUIDE);
  const name = runOf(branch);
  const reasons = new Map();
  const add = (list, own = false) => { for (const what of list) if (!reasons.has(what)) reasons.set(what, own); };
  const done = () => ({ name, reasons: [...reasons].map(([what, own]) => ({ what, own })) });

  if (!name) {
    const isOfRuns = (path) => OF_RUNS.test(path) || guide.themes.some((theme) => path === factPath(theme));
    add(changed.filter(({ path }) => isOfRuns(path)).map(({ path }) => `${path} belongs to the runs of the articles, and changes on their branches alone`));
    return done();
  }

  const today = dayOf(now);
  const run = readJson(files, runPath(name.run));
  const theme = name.kind === 'recheck' ? guide.themes.find((each) => each.id === name.theme) : name.kind === 'article' ? readArticle(name.id, files, guide, { theme: run?.theme }).theme : null;
  if (name.kind === 'recheck' && !theme) { add([`there is no theme "${name.theme}"`]); return done(); }
  const articles = name.kind === 'recheck' ? articlesOn(main, theme, guide) : [];
  const what = { name, files, main, guide, run, today, theme, articles };
  const isOurs = (path) => mayChange(path, { ...name, theme, articles });
  add(changed.filter(({ path }) => !isOurs(path)).map(({ path }) => `${path} is not on the list of ${branch}`));
  add(changed.filter(({ path, mode }) => isOurs(path) && mode !== ORDINARY && mode !== GONE).map(({ path, mode }) => `${path} is no ordinary file: git has it as ${mode}`));
  if (!hasMain) add(['the newest main is not in it: `land` brings that in']);
  // Without these the rest would be held against something else than what goes to `main`.
  if (reasons.size) return done();

  add(ofRunFile(what));
  add(ofAddresses(what));
  if (name.kind === 'article') add(ofArticle(what), true);
  else if (name.kind === 'recheck') add(ofRecheck(what), true);
  else add(ofWithdrawal(what));
  add(ofPages(what));
  return done();
}

/**
 * `gate <branch> <commit>`: without words the last commit of this checkout. A check stands on the commit, whatever branch the pull request
 * goes to. So one that goes to another branch than `main` is judged for `main` too, as soon as the newest `main` is in it: without that
 * the rule of GitHub never lets it on `main`.
 * @param {{ repo: object, own?: object, branch?: string|null, commit?: string, now: Date }} call `own` is the same checkout with the real `main`,
 *   when `repo` has another branch in its place
 */
export function gateCommand({ repo, own = repo, branch = repo.branch, commit, now }) {
  const change = repo.change(commit);
  if (!change) return { ok: false, lines: [`There is no commit ${commit} here`] };
  const real = own === repo ? null : own.change(commit);
  const goals = [{ onto: repo.onto, main: repo.main, change }, ...(real?.hasMain ? [{ onto: own.onto, main: own.main, change: real }] : [])];
  const called = branch ?? 'This change';
  const said = goals.map(({ onto, ...goal }) => {
    const { name, reasons } = judge({ branch, ...goal, now });
    if (reasons.length) return { ok: false, lines: [`${called} may not go to ${onto}:`, ...told(reasons.map(({ what }) => `- ${what}`))] };
    return { ok: true, lines: [name ? `${called} may go to ${onto}` : `${called} is not an article, and touches no source of one: the rules of the project hold`] };
  });
  return { ok: said.every(({ ok }) => ok), lines: [...new Set(said.flatMap(({ lines }) => lines))] };
}
