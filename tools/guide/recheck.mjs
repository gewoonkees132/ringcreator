// What the yearly check may change in the text of a live article (docs/design/ring-guide.md, sections 17 and 20): the
// lines on a fact that changed, and what stands there for these alone. Everything else stays as it is on `main`.

import { parseFacts, textPath } from './article.mjs';
import { drawnAs, quoted } from './check.mjs';
import { documentOf } from './facts.mjs';
import { gapsBetween } from './gaps.mjs';
import { factSum, linesOf } from './sums.mjs';
import { laidOut } from './text.mjs';

/** The facts that say something else than before, are new, or fell, and the documents they come from. A new date changes nothing. */
export function changedFacts(old, now) {
  const [before, after] = [old, now].map((source) => new Map(parseFacts(source ?? '').facts.map((fact) => [fact.number, fact])));
  const sumOf = (fact) => (fact && !fact.dropped ? factSum(fact) : null);
  const numbers = new Set([...before.keys(), ...after.keys()].filter((number) => sumOf(before.get(number)) !== sumOf(after.get(number))));
  const documents = new Set([...numbers].flatMap((number) => [before.get(number), after.get(number)]).filter((fact) => fact?.link).map(documentOf));
  return { numbers, documents };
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
/** What can take the place of what. A row of the scene keeps its key, because the module goes by it, and a row of the sources its document. */
const sortOf = ({ form, line, document }) => JSON.stringify([form, line.kind, document ?? line.key ?? null]);

/** What stands under a heading on the page: up to the next one that is as high, whatever has a place of its own in between. */
function under(places, at) {
  const { part, block } = places[at];
  const after = places.flatMap((place, index) => (index > at && place.part === part ? [index] : []));
  const end = after.findIndex((index) => isHeading(places[index]) && places[index].block.level <= block.level);
  return end < 0 ? after : after.slice(0, end);
}

/**
 * What differs from the text on `main` without a fact that changed.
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
  const rests = ({ line, document }) => (document !== null ? changed.documents.has(document) || !hasRow(now, document) : (line.mark?.facts ?? []).some((number) => changed.numbers.has(number)));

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
      if (at !== undefined) away.delete(at);
      else if (now[index].document === null || hasRow(old, now[index].document)) say(now[index].line, `${quoted(now[index].line)} is new, and a recheck adds nothing`);
    }
  }

  // A line on no fact goes along with its paragraph or item, and a heading with everything under it, with whatever rests on no fact there.
  const isAway = (at) => away.has(at);
  const along = new Set();
  const wholes = [...old.flatMap((place, at) => (isHeading(place) ? [[at, ...under(old, at)]] : [])), ...groups('block'), ...pieces];
  for (const whole of wholes) if (whole.every(isAway) && whole.some((at) => rests(old[at]))) for (const at of whole) if (isHeading(old[at]) || isBare(at)) along.add(at);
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
  return reasons;
}
