// The beginning of a yearly check of the Ring guide (docs/design/ring-guide.md, section 20): every source of a theme that
// was not read lately is opened again, without an agent. What is still there word for word gets a new date. For the
// rest it is told apart whether the source, the fact or the line to the web is at fault.

import { parseFacts } from './article.mjs';
import { dayOf, daysBetween, factPath, pageOf, setField, setSearched } from './facts.mjs';
import { answer, fail, open, sleep } from './faults.mjs';
import { LIMITS } from './limits.mjs';
import { changedFacts, factsInUse } from './recheck.mjs';
import { addressesOf, confirmFacts, openAll, siteOf } from './sources.mjs';
import { readSum } from './sums.mjs';
import { commit, save } from './work.mjs';

const DAY = 86_400_000;
const since = (day, today) => daysBetween(day, today) * DAY;
/** The document by which a fact is counted: of a "Not found" the first place that was searched. */
const sourceOf = (fact) => pageOf(addressesOf(fact)[0] ?? '');

/** The facts of the theme as they are on `main`, by their number. */
const onMain = ({ repo, theme }) => new Map(parseFacts(repo.main.read(factPath(theme)) ?? '').facts.map((fact) => [fact.number, fact]));
/**
 * Whether a fact has other words or another address than on `main`, and was not found like that yet. An agent can break off before `confirm`,
 * and the `Read` that it left there says nothing of these words.
 */
const isLoose = ({ run }, was, fact) => !(was && readSum(was) === readSum(fact)) && run.confirmed[fact.number]?.sum !== readSum(fact);

/** The facts that a yearly check looks for again. What is with the researcher, was tried just now or failed a few days ago is not among them. */
function toOpen(ctx) {
  const { run, view, today } = ctx;
  const before = onMain(ctx);
  const failed = new Set(open(ctx).filter((item) => item.kind === 'fact').map((item) => item.id));
  const isTurn = (fact) => {
    if (isLoose(ctx, before.get(fact.number), fact)) return fact.failed !== today || run.sought[fact.number] !== readSum(fact);
    // One whose source shut while a checker read has a new date too.
    return fact.failed ? since(fact.failed, today) >= LIMITS.again : !(fact.read && since(fact.read, today) <= LIMITS.lately);
  };
  return [...view.facts.values()].filter((fact) => !fact.dropped && !failed.has(fact.number) && !run.tried[fact.number] && isTurn(fact));
}

/** Lists laid into one by turns: the first of each, then the second of each. */
const byTurns = (lists) => Array.from({ length: Math.max(0, ...lists.map((list) => list.length)) }, (_, row) => lists.flatMap((list) => list.slice(row, row + 1))).flat();
const groupsOf = (list, keyOf) => { const groups = new Map(); for (const each of list) groups.set(keyOf(each), [...(groups.get(keyOf(each)) ?? []), each]); return [...groups.values()]; };

/** These facts in slices of so many sources. The facts of one source stay together, and a slice has as many sites as it can. */
function slicesOf(facts) {
  const sources = byTurns(groupsOf(groupsOf(facts, sourceOf), ([fact]) => siteOf(addressesOf(fact)[0] ?? '')));
  return Array.from({ length: Math.ceil(sources.length / LIMITS.slice) }, (_, index) => sources.slice(index * LIMITS.slice, (index + 1) * LIMITS.slice).flat());
}

/**
 * What says that the line to the web is at fault, and not the sources, or null. It is not when half of them opened. Otherwise sources of
 * any theme that opened lately are tried too, first those of other sites than the ones that stay shut.
 */
async function faultOfLine({ repo, run, view, guide, today, web, isOnline }, pages) {
  const tried = groupsOf(Object.keys(run.tried).map((number) => view.facts.get(number)).filter(Boolean), sourceOf);
  const shut = tried.filter((facts) => !facts.some((fact) => run.tried[fact.number].opened));
  if (tried.length - shut.length >= tried.length * LIMITS.opened) return null;
  const own = new Set(tried.map(([fact]) => sourceOf(fact)));
  const sites = new Set(shut.map(([fact]) => siteOf(addressesOf(fact)[0] ?? '')));
  const lately = guide.themes.flatMap((theme) => parseFacts(repo.read(factPath(theme)) ?? '').facts).filter((fact) => !fact.dropped && fact.read && since(fact.read, today) <= LIMITS.lately && !own.has(sourceOf(fact)));
  const others = [...new Set(lately.map((fact) => addressesOf(fact)[0]).filter(Boolean))].sort((one, other) => sites.has(siteOf(one)) - sites.has(siteOf(other))).slice(0, tried.length);
  const most = 'most of the sources do not open';
  // Of one source, or two, that do not open it is no wonder that half of them did not (section 15).
  if (!others.length) return tried.length >= LIMITS.few || !isOnline ? `${most}, and there is no other source that opened lately to hold them against` : null;
  await openAll(others, { ...web, today }, pages);
  return others.filter((address) => pages.get(address).ok).length < others.length * LIMITS.opened ? `${most}, and neither do others that opened lately` : null;
}

/**
 * The facts that these articles need: those they rest on, with each of them the other one of its doubt, because whoever judges the one needs
 * both, and what is new in this run, as long as one of them loses a fact for which it can have been written.
 */
export function needed(ctx, articles) {
  const { repo, view, theme } = ctx;
  const used = new Set(factsInUse(repo, articles).keys());
  for (const { number, doubt, dropped } of view.facts.values()) if (doubt && !dropped && (used.has(number) || used.has(doubt.first))) used.add(number).add(doubt.first);
  const before = onMain(ctx);
  const rested = factsInUse(repo.main, articles);
  const shaken = [...changedFacts(repo.main.read(factPath(theme)), view.factSource).numbers, ...open(ctx).map(({ id }) => id)];
  if (shaken.some((number) => rested.has(number))) for (const number of view.facts.keys()) if (!before.has(number)) used.add(number);
  return used;
}

/** A fact that is not found has until the next check to come back. The second time it falls, when no live article rests on it. */
export function notThere({ run, today }, source, fact) {
  const { number, failed } = fact;
  if (failed && failed !== today) return setField(setField(source, number, 'Failed', null), number, 'Dropped', `${today}, the yearly check did not find it for the second time, and no live article rests on it`);
  run.sought[number] = readSum(fact);
  return setField(source, number, 'Failed', today);
}

/** What becomes of the facts that were not found. One that was never found as it is now says nothing yet, so that has no time to wait. */
function judge(ctx, articles) {
  const { repo, run, view, theme } = ctx;
  const [isNeeded, before] = [needed(ctx, articles), onMain(ctx)];
  let source = view.factSource;
  for (const [number, { ok, opened, why, places }] of Object.entries(run.tried)) {
    if (ok) continue;
    const fact = view.facts.get(number);
    if (places) source = setSearched(source, number, places);
    if (isNeeded.has(number) && (opened || fact.failed || !fact.read || isLoose(ctx, before.get(number), fact))) {
      fail(ctx, { id: number, kind: 'fact', sum: view.factSum(number), verdict: 'UNREACHABLE', why });
      run.failed.at(-1).tried = true; // the tool has just done so
    } else source = notThere(ctx, source, fact);
  }
  if (source !== view.factSource) repo.write(factPath(theme), source);
}

/**
 * Opens what has to be opened. It can take more than one call.
 * @param {object} ctx the run, about no article
 * @param {string[]} articles the live articles that the run has not given up
 * @returns {Promise<object|null>} what `next` answers with while this is not done
 */
export async function opening(ctx, articles) {
  const { repo, run, now, web, theme, tool } = ctx;
  const today = dayOf(now);
  const pages = new Map();
  const slices = slicesOf(toOpen(ctx));
  if (!slices.length && !Object.keys(run.tried).length) return null;
  while (slices.length) {
    // Of what is not found nothing is written before it is known that the line to the web is not at fault.
    const { source, results, confirmed } = await confirmFacts({ source: repo.read(factPath(theme)), numbers: slices.shift().map((fact) => fact.number), today, web, pages, isSure: false });
    repo.write(factPath(theme), source);
    for (const [number, sum] of Object.entries(confirmed)) run.confirmed[number] = { sum, at: now.toISOString() };
    for (const { number, ok, opened, why = null, places = null } of results) run.tried[number] = { ok, opened: ok || opened, why, places };
    save(ctx);
    if (slices.length && web.isLate?.()) {
      const [done, left] = [Object.keys(run.tried).length, slices.flat().length];
      return answer(ctx, 'command', 2, [`Step 2 of 11, the research: the sources of the theme are opened again. ${done} facts are done, and ${left} are left.`, `Run \`${tool} next\` once more (up to 10 minutes): it goes on with them.`], { command: 'next' });
    }
  }
  const why = await faultOfLine(ctx, pages);
  if (why) {
    run.tried = {};
    commit(ctx);
    return sleep(ctx, 2, `${why}, so the line to the web may be at fault. Nothing was noted of those that did not open`);
  }
  judge(ctx, articles);
  run.tried = {};
  commit(ctx);
  return null;
}
