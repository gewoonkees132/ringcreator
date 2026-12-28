// `status` of the Ring guide (docs/design/ring-guide.md, sections 8, 11 and 18): a line for each article on
// `main`, and one for each run that is not over, on this branch and on the others of this computer.

import { articlePath, articlesIn, checkPath, factsUnder, readArticle, readJson } from './article.mjs';
import { notesPath } from './live.mjs';
import { hasOlderRings, makesStills } from './look.mjs';
import { because, STEPS } from './next.mjs';
import { ago, backOf, runOf, runPath, runsOn, scratchOf } from './runs.mjs';

/** The day on which the source that was read longest ago was read: the date on the page (section 8). */
function lastChecked(view) {
  const under = factsUnder([...(view.texts.en?.lines ?? []), ...(view.texts.nl?.lines ?? [])]);
  return [...under].map((number) => view.facts.get(number)?.read).filter(Boolean).sort()[0] ?? null;
}

function linesOfArticle({ id, article }, files, guide) {
  if (article.status !== 'live') {
    const back = backOf(files, id);
    return [`${id} · taken back${back?.began ? ` on ${back.began.slice(0, 10)}` : ''}${because(back)}`];
  }
  const view = readArticle(id, files, guide);
  const checked = lastChecked(view);
  const lines = [[id, 'live', ...(checked ? [`its sources were last checked on ${checked}`] : []), `${guide.site}/en/guide/${article.address?.en}/`].join(' · ')];
  // The app may drop a design or a note without asking the guide: then a button or a link falls back (section 8).
  const designs = readJson(files, 'library/designs.json')?.designs;
  const notes = readJson(files, 'library/facts.json');
  if (designs && !designs.some((design) => design.id === article.design)) lines.push(`${id} · the app no longer has the starting design "${article.design}": its button goes to the normal Start`);
  for (const name of article.facts ?? []) if (notes && !notes.some((note) => note.id === name)) lines.push(`${id} · the app no longer has the info note "${name}": the link in it fell away`);
  if (makesStills(view) && hasOlderRings(files, readJson(files, checkPath(id)))) lines.push(`${id} · its stills are older than the rings of the app: a new run makes them anew`);
  return lines;
}

function lineOfRun({ run, kind, id, file }, now) {
  if (!file) return `${run} · not begun`;
  if (kind === 'withdraw') return `${run} · takes ${id} back${because(file)} · begun ${ago(file.began, now)} ago, last tried ${ago(file.last, now)} ago`;
  if (file.state === 'stopped') return `${run} · stopped ${ago(file.last, now)} ago: ${file.why}`;
  if (file.waits) return `${run} · waits before step ${file.waits.step}, ${STEPS[file.waits.step]}, for ${file.waits.whom}: ${ago(file.waits.since ?? file.last, now)}`;
  const { step, at } = file.steps?.at(-1) ?? { step: 1, at: file.began ?? file.last };
  return `${run} · step ${step}, ${STEPS[step]} · given out ${ago(at, now)} ago`;
}

/** A run on `main` is over once its pages were seen on the site. `live` keeps that in the worktree of the run, so as far as this computer knows. */
function linesOfUnseen({ branch, files }, main, now) {
  const name = runOf(branch);
  if (!name?.id || !main.exists(runPath(name.run)) || !files.list(scratchOf(name.run)).length) return [];
  const [isBack, isLive] = [name.kind === 'withdraw', readJson(main, articlePath(name.id))?.status === 'live'];
  const notes = readJson(files, notesPath(name.run));
  // Where the article is something else by now than what this run made of it, a later run says how it stands.
  if (notes?.over || isBack === isLive) return [];
  const what = isBack ? `takes ${name.id} back${because(readJson(main, runPath(name.run)))}` : `step 11, ${STEPS[11]}`;
  return [`${name.run} · ${what} · on main, and not seen on the site yet: ${notes?.last ? `last looked ${ago(notes.last, now)} ago` : 'nobody has looked'}`];
}

/** @param {{ repo: object, now: Date }} call */
export function statusCommand({ repo, now }) {
  const guide = readJson(repo.main, 'docs/guide/guide.json') ?? readJson(repo, 'docs/guide/guide.json');
  const articles = articlesIn(repo.main).flatMap((each) => linesOfArticle(each, repo.main, guide));
  const branches = [{ branch: repo.branch, files: repo }, ...repo.others()];
  const runs = [...runsOn(repo, branches).map((run) => lineOfRun(run, now)), ...branches.flatMap((each) => linesOfUnseen(each, repo.main, now))];
  return { ok: true, lines: [...(articles.length ? articles : ['There is no article on main']), ...(runs.length ? runs : ['There is no open run'])] };
}
