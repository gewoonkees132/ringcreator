// Whole articles of the Ring guide for the tests of what comes after the look (docs/design/ring-guide.md, sections 17
// and 18): every line, every fact and the look have their PASS, the pages are made, and the file of the run is there.

import { articlePath, checkPath, readArticle, textPath } from '../../tools/guide/article.mjs';
import { factPath, readFacts } from '../../tools/guide/facts.mjs';
import { lookSum, makesStills, ringSum, scenePath, sceneSum, writeCheck } from '../../tools/guide/look.mjs';
import { makeCommand } from '../../tools/guide/make.mjs';
import { itemsOf, placeOf } from '../../tools/guide/reading.mjs';
import { newRun, runOf, runPath } from '../../tools/guide/runs.mjs';
import { readSum } from '../../tools/guide/sums.mjs';
import { factFile, factsFor, goodText, memoryRepo, plan, stills, GUIDE, TODAY } from './guide.js';
import { COMMON } from './guide-run.js';

/** The module of a scene, as small as it can be. */
export const SCENE = 'export async function build() {\n  return { show() {}, labels: [] };\n}\n';

/** Everything of an article has its PASS for what is there now, as if checkers had read it. */
export function passAll(repo, id = 'gold') {
  const view = readArticle(id, repo, GUIDE);
  const passes = { facts: {}, en: {}, nl: {} };
  for (const language of ['en', 'nl']) for (const item of itemsOf(view, language)) passes[placeOf(item, language)][item.sum] = TODAY;
  repo.write(checkPath(id), writeCheck({ ...passes, look: { [lookSum(view, repo)]: TODAY }, stills: makesStills(view) ? { scene: sceneSum(view, repo), rings: ringSum(repo) } : null }));
  return repo;
}

/** The file of an open run in which `confirm` found every fact as it stands now. */
export function runFile(repo, run) {
  const facts = GUIDE.themes.flatMap((theme) => readFacts(repo.read(factPath(theme)) ?? '').facts).filter((fact) => fact.read);
  const at = `${TODAY}T08:00:00.000Z`;
  return `${JSON.stringify({ ...newRun(runOf(`guide/${run}`), new Date(at)), confirmed: Object.fromEntries(facts.map((fact) => [fact.number, { sum: readSum(fact), at }])) }, null, 2)}\n`;
}

/** The files of a repository with one article in it, whole and live. */
export function liveFiles({ id = 'gold', article = plan(), theme = 'metals', facts = factsFor(id), en = goodText('en'), nl = goodText('nl'), pictures = {} } = {}) {
  const repo = memoryRepo({ branch: `guide/${id}`, main: COMMON, files: {
    [factPath(theme)]: factFile(facts), [articlePath(id)]: `${JSON.stringify(article, null, 2)}\n`, [textPath(id, 'en')]: en, [textPath(id, 'nl')]: nl, [scenePath(id)]: SCENE, ...stills(id), ...pictures,
  } });
  repo.write(runPath(id), runFile(repo, id));
  passAll(repo, id);
  const { ok, lines } = makeCommand({ repo, now: new Date(`${TODAY}T09:00:00Z`) });
  if (!ok) throw new Error(lines.join('\n'));
  return Object.fromEntries(repo.state.disk);
}

/** The run that takes `gold` back, and what stands on `main` once it has merged. */
export const BACK = 'withdraw-gold-2026-12-28';
export function backFiles(files, why = 'the figure for 18 karat was wrong') {
  const repo = memoryRepo({ branch: `guide/${BACK}`, main: files });
  repo.write(articlePath('gold'), JSON.stringify({ ...JSON.parse(repo.read(articlePath('gold'))), status: 'withdrawn' }));
  repo.write(runPath(BACK), JSON.stringify({ ...newRun(runOf(`guide/${BACK}`), new Date(`${TODAY}T10:00:00Z`)), why }));
  const { ok, lines } = makeCommand({ repo, now: new Date(`${TODAY}T10:00:00Z`) });
  if (!ok) throw new Error(lines.join('\n'));
  return Object.fromEntries(repo.state.disk);
}

/** A text in which every line with this mark alone is another one: `change` gets the line without its mark, and how many came before it. */
export const changeText = (text, mark, change) => { let index = 0; return text.replace(new RegExp(`^(.*?)( \\[${mark}\\])$`, 'gm'), (_, words, end) => { index += 1; return `${change(words, index - 1)}${end}`; }); };
