// `npm run guide` (docs/design/ring-guide.md, sections 8, 11 and 20): brings the pages, the overviews, the links of
// the info notes and the sitemap up to date with the articles, and takes away what is no longer made. As long as
// something is not whole it leaves everything as it is, so that a broken file never takes a page off the site.

import { articlesIn, readArticle, readJson } from './article.mjs';
import { checkAll, readable } from './check.mjs';
import { dayOf, daysBetween, factPath, readFacts } from './facts.mjs';
import { LIMITS } from './limits.mjs';
import { picturesOf } from './look.mjs';
import { pagesOf, sizeOf } from './pages.mjs';
import { factsInUse } from './recheck.mjs';
import { isMade } from './runs.mjs';

const DAY = 86_400_000;
const guideOf = (files) => readJson(files, 'docs/guide/guide.json');

const liveIn = (files) => articlesIn(files).filter(({ article }) => article.status === 'live').map(({ id }) => id);

/** What the pages of the live articles show, and what is not there or no picture. */
function missingPictures(files, guide) {
  return liveIn(files).flatMap((id) => picturesOf(readArticle(id, files, guide)))
    .filter((path) => !sizeOf(files.readBytes(path)))
    .map((path) => ({ file: path, at: 1, what: 'a page shows this picture, and it is not there or cannot be read' }));
}

/** What has to be put right before a page can be made, as `check` gives its reasons. */
export function openIn(files, today) {
  const guide = guideOf(files);
  return [...checkAll({ files, guide, today }), ...missingPictures(files, guide)];
}

/** Every file below a folder. A folder without one, as may be left on a disk, is nothing. */
const below = (files, folder) => files.list(folder).map((name) => `${folder}/${name}`)
  .flatMap((path) => (files.list(path).length ? below(files, path) : files.readBytes(path) === null ? [] : [path]));

/**
 * Where the pages differ from what the articles ask for.
 * @param {object} files
 * @param {string} today
 * @returns {{ changed: Map<string, string>, gone: string[], open: string[] }} `open` is what has to be put right before anything is made
 */
export function outOfDate(files, today) {
  const open = openIn(files, today).map(readable);
  if (open.length) return { changed: new Map(), gone: [], open };
  const made = pagesOf(files);
  return {
    changed: new Map([...made].filter(([path, content]) => files.read(path) !== content)),
    gone: [...below(files, 'en/guide'), ...below(files, 'nl/gids')].filter((path) => isMade(path) && !made.has(path)),
    open,
  };
}

/** The facts under live articles that the yearly check should have read again long ago. */
function oldFacts(files, today) {
  const used = factsInUse(files, liveIn(files));
  return guideOf(files).themes.flatMap((theme) => readFacts(files.read(factPath(theme)) ?? '').facts)
    .filter((fact) => used.has(fact.number) && fact.read && daysBetween(fact.read, today) * DAY > LIMITS.old);
}

/** @param {{ repo: object, now: Date }} call */
export function makeCommand({ repo, now }) {
  const today = dayOf(now);
  const { changed, gone, open } = outOfDate(repo, today);
  if (open.length) return { ok: false, lines: ['Nothing was made, and every page is as it was. First this has to be put right:', ...open] };
  for (const [path, content] of changed) repo.write(path, content);
  for (const path of gone) repo.remove(path);
  const old = oldFacts(repo, today);
  return {
    ok: true,
    lines: [
      ...(changed.size || gone.length ? [] : ['There is nothing to change: the pages are those of the articles']),
      ...[...changed.keys()].sort().map((path) => `made ${path}`),
      ...gone.map((path) => `took away ${path}`),
      ...(old.length ? [`These facts were read more than ${LIMITS.old / DAY} days ago, so the yearly check did not come by: ${old.map((fact) => fact.number).join(', ')}`] : []),
    ],
  };
}
