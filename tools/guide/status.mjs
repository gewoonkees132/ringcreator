// `status` of the Ring guide (docs/design/ring-guide.md, sections 8, 11 and 18): a line for each article on
// `main`, and one for each run that is not over, on this branch and on the others of this computer.

import { articlesIn, checkPath, factsUnder, readArticle, readJson } from './article.mjs';
import { hasOlderRings } from './look.mjs';
import { STEPS } from './next.mjs';
import { ago, runsOn } from './runs.mjs';

/** The day on which the source that was read longest ago was read: the date on the page (section 8). */
function lastChecked(view) {
  const under = factsUnder([...(view.texts.en?.lines ?? []), ...(view.texts.nl?.lines ?? [])]);
  return [...under].map((number) => view.facts.get(number)?.read).filter(Boolean).sort()[0] ?? null;
}

function linesOfArticle({ id, article }, files, guide) {
  if (article.status !== 'live') return [`${id} · taken back`];
  const checked = lastChecked(readArticle(id, files, guide));
  const lines = [[id, 'live', ...(checked ? [`its sources were last checked on ${checked}`] : []), `${guide.site}/en/guide/${article.address?.en}/`].join(' · ')];
  // The app may drop a design or a note without asking the guide: then a button or a link falls back (section 8).
  const designs = readJson(files, 'library/designs.json')?.designs;
  const notes = readJson(files, 'library/facts.json');
  if (designs && !designs.some((design) => design.id === article.design)) lines.push(`${id} · the app no longer has the starting design "${article.design}": its button goes to the normal Start`);
  for (const name of article.facts ?? []) if (notes && !notes.some((note) => note.id === name)) lines.push(`${id} · the app no longer has the info note "${name}": the link in it fell away`);
  if (article.scene && hasOlderRings(files, readJson(files, checkPath(id)))) lines.push(`${id} · its stills are older than the rings of the app: a new run makes them anew`);
  return lines;
}

function lineOfRun({ run, file }, now) {
  if (!file) return `${run} · not begun`;
  if (file.state === 'stopped') return `${run} · stopped ${ago(file.last, now)} ago: ${file.why}`;
  if (file.waits) return `${run} · waits before step ${file.waits.step}, ${STEPS[file.waits.step]}, for ${file.waits.whom}: ${ago(file.waits.since ?? file.last, now)}`;
  const { step, at } = file.steps?.at(-1) ?? { step: 1, at: file.began ?? file.last };
  return `${run} · step ${step}, ${STEPS[step]} · given out ${ago(at, now)} ago`;
}

/** @param {{ repo: object, now: Date }} call */
export function statusCommand({ repo, now }) {
  const guide = readJson(repo.main, 'docs/guide/guide.json') ?? readJson(repo, 'docs/guide/guide.json');
  const articles = articlesIn(repo.main).flatMap((each) => linesOfArticle(each, repo.main, guide));
  const runs = runsOn(repo, [{ branch: repo.branch, files: repo }, ...repo.others()]).map((run) => lineOfRun(run, now));
  return { ok: true, lines: [...(articles.length ? articles : ['There is no article on main']), ...(runs.length ? runs : ['There is no open run'])] };
}
