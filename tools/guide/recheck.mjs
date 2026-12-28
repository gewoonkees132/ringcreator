// What the yearly check may change in the text of a live article (docs/design/ring-guide.md, sections 17 and 20): the
// lines on a fact that changed, and what stands there for these alone. Everything else stays as it is on `main`. And
// when so much of it has changed that the article goes off the site.

import { factsUnder, parseFacts, parseText, readArticle, textPath } from './article.mjs';
import { drawnAs, quoted, TELLERS, WORDLESS } from './check.mjs';
import { documentOf, factPath } from './facts.mjs';
import { gapsBetween } from './gaps.mjs';
import { LANGUAGE_NAMES } from './language.mjs';
import { LIMITS } from './limits.mjs';
import { factSum, linesOf } from './sums.mjs';
import { laidOut } from './text.mjs';

const LANGUAGES = ['en', 'nl'];

/** The facts under the lines of these articles, in either language: number to the names of the articles. What was not found is under none. */
export function factsInUse(files, articles) {
  const used = new Map();
  for (const id of articles) for (const language of LANGUAGES) {
    const source = files.read(textPath(id, language));
    if (source !== null) for (const number of factsUnder(parseText(source, language).lines)) used.set(number, (used.get(number) ?? new Set()).add(id));
  }
  return used;
}

/** The facts that are new in a recheck while no line of these articles rests on them: it brings what a line needs, and nothing more. */
export function needless({ files, main, theme, articles }) {
  const [before, now] = [main, files].map((each) => parseFacts(each.read(factPath(theme)) ?? '').facts);
  const known = new Set(before.map(({ number }) => number));
  const used = factsInUse(files, articles);
  return now.filter(({ number, dropped }) => !dropped && !known.has(number) && !used.has(number));
}

/** The facts that say something else than before, are new, or fell, and the documents they come from. A new date changes nothing. */
export function changedFacts(old, now) {
  const [before, after] = [old, now].map((source) => new Map(parseFacts(source ?? '').facts.map((fact) => [fact.number, fact])));
  const sumOf = (fact) => (fact && !fact.dropped ? factSum(fact) : null);
  const numbers = new Set([...before.keys(), ...after.keys()].filter((number) => sumOf(before.get(number)) !== sumOf(after.get(number))));
  const documents = new Set([...numbers].flatMap((number) => [before.get(number), after.get(number)]).filter((fact) => fact?.link).map(documentOf));
  return { numbers, documents };
}

/**
 * The doubts of `main` that somebody took out while both facts still stand. Only the tool does that, once the checkers of an article let both
 * of them stand: then the run has the older one under `cleared`.
 * @returns {{ number: string, at: number, doubt: { first: string, why: string } }[]}
 */
export function lostDoubts(old, now, cleared) {
  const facts = new Map(parseFacts(now ?? '').facts.map((fact) => [fact.number, fact]));
  return parseFacts(old ?? '').facts.flatMap(({ number, doubt, dropped }) => {
    const is = facts.get(number);
    const stands = doubt && !dropped && is && !is.dropped && !is.doubt && !facts.get(doubt.first)?.dropped;
    return stands && !cleared.includes(number) ? [{ number, at: is.at, doubt }] : [];
  });
}

const formOf = (block) => `${block.type} ${block.ordered ?? block.level ?? block.file ?? ''}`;

/**
 * Every line of an article in one language in its order, with what it stands in: its block, a piece of that such as an item of a list, and
 * its part of the page, which is the sections or a block with a place of its own. A row of the sources has the `document` it stands for.
 */
function placesIn(view, language) {
  const text = view.texts[language];
  const { sections } = laidOut(text);
  const places = [text.title, text.description].filter(Boolean).map((line) => ({ line, block: line, piece: line, part: line, form: 'top', document: null }));
  const walk = (blocks, round) => {
    for (const block of blocks) {
      if (block.blocks) { walk(block.blocks, block); continue; }
      const pieces = block.items ?? [linesOf(block)];
      for (const piece of pieces) for (const line of piece) {
        places.push({
          line, block, piece, part: sections.includes(block) ? sections : round ?? block, form: `${round ? `${round.type} > ` : ''}${formOf(block)}`,
          document: line.kind === 'source' ? documentOf(view.facts.get(line.key) ?? { link: line.key }) : null,
        });
      }
    }
  };
  walk(text.blocks, null);
  return places;
}

const isHeading = ({ line }) => line.kind === 'heading';
/** Two lines with this name are one and the same. */
const nameOf = ({ form, line }) => JSON.stringify([form, line.kind, line.key ?? null, line.name ?? null, line.text, line.mark?.text ?? null]);
/** What can take the place of what. A row of the scene keeps its key, because the module goes by it, but for the value that is marked on a slider; a row of the sources keeps its document. */
const sortOf = ({ form, line, document }) => JSON.stringify([form, line.kind, document ?? (/^\d/.test(line.key ?? '') ? 'a value' : line.key ?? null)]);
/** The fact with the licence of a museum picture: the file carries its number. */
const licenceOf = (block) => block.file?.match(/^([A-Z]{2}-\d+)\.webp$/)?.[1] ?? null;

/** What stands under a heading on the page: up to the next one that is as high, whatever has a place of its own in between. */
function under(places, at) {
  const { part, block } = places[at];
  const after = places.flatMap((place, index) => (index > at && place.part === part ? [index] : []));
  const end = after.findIndex((index) => isHeading(places[index]) && places[index].block.level <= block.level);
  return end < 0 ? after : after.slice(0, end);
}

/**
 * What differs from the text on `main` without a fact that changed, and what came to rest on a fact that nobody can look up now.
 * @param {{ id: string, before: object, after: object, language: 'en'|'nl', changed: { numbers: Set<string>, documents: Set<string> } }} what
 *   `before` and `after` are the article on `main` and in the change, as `readArticle` gives them
 * @returns {{ file: string, at: number, what: string }[]}
 */
export function strayChanges({ id, before, after, language, changed }) {
  const file = textPath(id, language);
  const reasons = [];
  const say = (line, what) => reasons.push({ file, at: line.at, what });
  const [old, now] = [before, after].map((view) => placesIn(view, language));
  /** The rows of the sources follow the text: `check` asks for one for each document that something rests on, and for no other. */
  const hasRow = (places, document) => places.some((place) => place.document === document);
  const isOn = ({ line }) => (line.mark?.facts ?? []).some((number) => changed.numbers.has(number));
  /** The scenes and pictures in which a figure or a name rests on a fact that changed. */
  const shaken = new Set(old.filter((place) => Object.hasOwn(WORDLESS, place.line.kind) && isOn(place)).map(({ block }) => block));
  /** The words beside a figure say whose it is, so they follow it. */
  const rests = (place) => (place.document !== null ? changed.documents.has(place.document) || !hasRow(now, place.document) : isOn(place) || (shaken.has(place.block) && TELLERS[place.block.type].includes(place.line.kind)));

  const gaps = gapsBetween(old.map(nameOf), now.map(nameOf));
  const gone = new Set(gaps.flatMap((gap) => gap.gone));
  const come = new Set(gaps.flatMap((gap) => gap.come));
  const isBare = (at) => !old[at].line.mark?.facts.length;
  /** The lines that share something: a block, or a piece of one. */
  const groups = (key) => [...new Set(old.map((place) => place[key]))].map((own) => old.flatMap((place, at) => (place[key] === own ? [at] : [])));
  const pieces = groups('piece');
  /** How unlikely it is that a line was this one before. It may have changed at all; it kept its mark; and what stood beside it did not fall with it. */
  const unlikely = (at, index) => (rests(old[at]) ? 0 : 4) + (old[at].line.mark?.text === now[index].line.mark?.text ? 0 : 2)
    + (pieces.find((piece) => piece.includes(at)).some((other) => gone.has(other) && isBare(other)) ? 1 : 0);
  /** What went without anything in its place. */
  const away = new Set(gone);
  for (const gap of gaps) {
    for (const index of gap.come) {
      const [at] = gap.gone.filter((each) => away.has(each) && sortOf(old[each]) === sortOf(now[index])).sort((one, other) => unlikely(one, index) - unlikely(other, index));
      const { line, document } = now[index];
      if (at !== undefined) away.delete(at);
      // The row that a document had can be of another one now, because the fact after which it is named has another source.
      else if (document === null || (hasRow(old, document) && !changed.documents.has(document))) say(line, `${quoted(line)} is new, and a recheck adds nothing`);
    }
  }

  // A line on no fact goes along with its paragraph or item, and a heading with everything under it, with whatever rests on no fact there.
  const isAway = (at) => away.has(at);
  const along = new Set();
  const wholes = [...old.flatMap((place, at) => (isHeading(place) ? [[at, ...under(old, at)]] : [])), ...groups('block'), ...pieces];
  for (const whole of wholes) if (whole.every(isAway) && whole.some((at) => rests(old[at]))) for (const at of whole) if (isHeading(old[at]) || isBare(at)) along.add(at);
  // A picture goes as a whole: one of a museum with its licence, and one in 3D with a figure or a name of it.
  for (const whole of groups('block')) {
    const { block } = old[whole[0]];
    if (block.type === 'picture' && whole.every(isAway) && (changed.numbers.has(licenceOf(block)) || shaken.has(block))) for (const at of whole) along.add(at);
  }
  for (const at of gone) {
    if (rests(old[at]) || along.has(at)) continue;
    const { line } = old[at];
    say(line, isAway(at) && isHeading(old[at]) ? `the heading ${quoted(line)} is gone, and something still stood under it` : `${quoted(line)} does not rest on a fact that changed, so it stays as it is on main`);
  }

  // What stays keeps its paragraph or item, also where something between two of them went or came, and so does a line that was corrected in its place.
  const [left, right] = [old.map((_, at) => at).filter((at) => !gone.has(at)), now.map((_, at) => at).filter((at) => !come.has(at))];
  const inPlace = gaps.filter((gap) => gap.gone.map((at) => sortOf(old[at])).join() === gap.come.map((index) => sortOf(now[index])).join());
  const pairs = [...left.map((at, index) => [at, right[index]]), ...inPlace.flatMap((gap) => gap.gone.map((at, index) => [at, gap.come[index]]))].sort(([one], [other]) => one - other);
  const isTogether = (one, other) => `${one.block === other.block} ${one.piece === other.piece}`;
  pairs.slice(1).forEach(([at, there], index) => {
    const [ahead, here] = pairs[index];
    if (isTogether(old[ahead], old[at]) !== isTogether(now[here], now[there])) say(now[there].line, `${quoted(now[there].line)} stands in another paragraph or item than on main`);
  });

  // Why 3D has nothing to show for a table is on no line either, and goes by the rows under it.
  const reasonsIn = (view, places) => {
    const { blocks } = view.texts[language];
    return blocks.flatMap((block, index) => {
      if (!block.none) return [];
      const next = blocks.findIndex((each, at) => at > index && each.type === 'heading');
      const tables = blocks.slice(index, next < 0 ? undefined : next).filter((each) => each.type === 'table');
      return [{ why: block.none, at: block.at, isFree: places.some((place) => tables.includes(place.block) && rests(place)) }];
    });
  };
  const [were, are] = [reasonsIn(before, old), reasonsIn(after, now)];
  for (const [own, others, what] of [[were, are, 'is not there any more'], [are, were, 'is new']]) {
    for (const { why, at, isFree } of own) {
      if (!isFree && !others.some((other) => other.why === why)) say({ at }, `why 3D has nothing to show ("${why}") ${what}, and no row under it rests on a fact that changed`);
    }
  }

  // How a table draws its figures is on none of its lines. It follows the rows: a corrected figure may lie outside the scale.
  for (const [table, was] of new Map(pairs.filter(([at]) => old[at].block.type === 'table').map(([at, there]) => [now[there].block, old[at].block]))) {
    if (drawnAs(table) === drawnAs(was) || [...old.filter(({ block }) => block === was), ...now.filter(({ block }) => block === table)].some(rests)) continue;
    say(table.lines[0], `the table draws ${drawnAs(table)} here and ${drawnAs(was)} on main, and none of its rows rests on a fact that changed`);
  }

  // What this article rested on already has passed in it, and has its time. Of another fact whose source is shut its checkers could say nothing.
  const had = factsUnder(LANGUAGES.flatMap((each) => before.texts[each]?.lines ?? []));
  for (const line of after.texts[language].lines) {
    const shut = (line.mark?.facts ?? []).filter((number) => after.facts.get(number)?.failed && !had.has(number));
    if (shut.length) say(line, `${quoted(line)} came to rest on ${shut.map((number) => `${number}, whose source did not open on ${after.facts.get(number).failed}`).join(', and on ')}: take another fact, or let the line go`);
  }
  return reasons;
}

/**
 * The same for one article of a recheck, as its files are now.
 * @param {{ id: string, files: object, main: object, guide: object, theme: object, languages?: string[] }} what
 */
export function strayIn({ id, files, main, guide, theme, languages = LANGUAGES }) {
  const changed = changedFacts(main.read(factPath(theme)), files.read(factPath(theme)));
  const [before, after] = [main, files].map((each) => readArticle(id, each, guide));
  return languages.filter((language) => before.texts[language] && after.texts[language]).flatMap((language) => strayChanges({ id, before, after, language, changed }));
}

/** The lines with which a text answers its title. */
export const answerIn = (text) => (text.blocks.find((block) => block.type === 'answer')?.blocks ?? []).flatMap((block) => block.lines ?? []);
/** The lines in which an article says something, without the rows of its sources. */
const saidIn = (view, language) => view.texts[language].lines.filter((line) => line.kind !== 'source').map((line) => JSON.stringify([line.name ?? null, line.text]));

/** How many lines of a text went or say something else, and of how many. Another fact under the same words is no other line. */
export function otherLines(before, after, language) {
  const [was, is] = [before, after].map((view) => saidIn(view, language));
  for (const line of is) { const at = was.indexOf(line); if (at >= 0) was.splice(at, 1); }
  return { count: was.length, of: saidIn(before, language).length };
}

/** Why an article goes off the site after what became of its lines, or null when it stays (section 20). */
export function tooMuch(before, after) {
  for (const language of LANGUAGES) {
    if (!before.texts[language] || !after.texts[language]) continue;
    if (answerIn(after.texts[language]).length < answerIn(before.texts[language]).length) return `a line of its answer fell in the ${LANGUAGE_NAMES[language]} text`;
    const { count, of } = otherLines(before, after, language);
    if (count > of * LIMITS.other) return `${count} of its ${of} lines in ${LANGUAGE_NAMES[language]} went or say something else, and that is more than a quarter`;
  }
  return null;
}
