// What a table of the Ring guide draws (docs/design/ring-guide.md, section 7, D209): the figure of a cell, and why it
// cannot be drawn. How a column is shown, text.mjs reads in the second line of the table; how it looks, pages.mjs says.

import { LANGUAGES } from './language.mjs';
import { loneNumber, numberWord } from './numbers.mjs';
import { HOLE, plain, readFigures } from './text.mjs';

/**
 * What stands between the two figures of a range, with the unit of the first in front: "20 to 30", "2 mm to about 4 mm", "100–170".
 * "Between 2 and 4" is one by what stands before it, too.
 */
const RANGE = Object.fromEntries(Object.entries({ en: ['(?:up\\s)?to', 'between', 'and'], nl: ['tot(?:\\sen\\smet)?|t/m|à', 'tussen', 'en'] }).map(([language, [to, between, and]]) => {
  const loose = `(?:${LANGUAGES[language].loose.source}\\s+)*`;
  const after = (word) => new RegExp(`^(.*?)\\s(?:${word})\\s${loose}$`, 'iu');
  return [language, { dash: /^(.*?)\s?[-–]\s?$/u, to: after(to), between: new RegExp(`(?<!\\p{L})${between}\\s${loose}$`, 'iu'), and: after(and) }];
}));

/** Whether the two figures of a cell are the ends of one range: nothing parts them but a unit, and that comes again behind the second one. */
function isRange(holes, language) {
  const { dash, to, between, and } = RANGE[language];
  const [before, middle, behind] = holes.split(HOLE);
  const [, unit] = middle.match(dash) ?? middle.match(to) ?? (between.test(before) ? middle.match(and) : null) ?? [];
  return unit !== undefined && behind.trim().toLowerCase().startsWith(unit.trim().toLowerCase());
}

/** The parts of a mixture may be rounded, each by itself: so much may they be from 100 together. */
const ROUNDED = 1;

/** How many parts a whole has in the units that a head or a cell names, in either language. */
const WHOLES = [[100, '%', 'per\\s?cent|percentages?|procent|hundredths?|honderdsten?'], [24, null, '[kc]arats?|karaats?'], [1000, '‰', 'thousandths?|per\\s?mille?|promille|duizendsten?']]
  .map(([whole, sign, words]) => [whole, new RegExp(`${sign ? `${sign}|` : ''}(?<!\\p{L})(?:${words})(?!\\p{L})`, 'iu')]);
const wholesIn = (text) => WHOLES.filter(([, unit]) => unit.test(text)).map(([whole]) => whole);

/**
 * The figure of a cell that is drawn.
 * @param {string} cell
 * @param {'en'|'nl'} language
 * @returns {{ from: number, to: number } | { problem: string } | null} the same twice for one figure, and null for a cell without any, such as "none"
 */
export function spanOf(cell, language) {
  const text = plain(cell);
  const { figures, holes, rest } = readFigures(text, language);
  const { loose, denies } = LANGUAGES[language];
  const word = numberWord(rest, language) ?? (figures.length ? null : loneNumber(rest.replace(new RegExp(loose.source, 'giu'), ''), language));
  if (word) return { problem: `"${word}" is a number in words: write it in figures` };
  if (figures.some((figure) => figure.endsWith('s'))) return { problem: `"${text}" names a decade: write it as in 1940 to 1949` };
  const [from, to = from, ...more] = figures.map(Number);
  if (from === undefined) return null;
  const denied = rest.match(denies)?.[0];
  if (denied) return { problem: `"${text}" has "${denied}" beside its figure, and the drawing would show the figure alone` };
  if (/(?:^|[\s(])[-−–]$/.test(holes.split(HOLE)[0])) return { problem: `"${text}" lies below 0, and a table draws nothing there` };
  if (more.length) return { problem: `"${text}" has ${figures.length} figures: a cell that is drawn has one, or a range such as 130 to 180` };
  if (figures.length === 1) return { from, to };
  if (!isRange(holes, language)) return { problem: `"${text}" has two figures and is no range: a cell that is drawn has one, or a range such as 130 to 180` };
  return from < to ? { from, to } : { problem: `"${text}" runs down: the smaller figure comes first` };
}

/**
 * Why a table cannot draw what its second line asks.
 * @param {{ at: number, draws?: (object|null)[], rows: { cells: string[], line: object }[] }} table as text.mjs reads it
 * @param {'en'|'nl'} language
 * @returns {{ at: number, what: string }[]}
 */
export function drawnProblems({ at, draws, rows: [head, ...rows] }, language) {
  if (!draws || draws.length !== head.cells.length) return [];
  const problems = [];
  const say = (where, what) => problems.push({ at: where, what });
  const inRow = ({ line }) => `in the row "${line.text}"`;
  /** The figures of a column, without the cells that have none. */
  const spans = draws.map((draw, column) => (draw ? rows.map((row) => ({ row, cell: row.cells[column] ?? '', span: spanOf(row.cells[column] ?? '', language) })).filter(({ span }) => span) : []));

  draws.forEach((draw, column) => {
    if (!draw) return;
    const name = head.cells[column];
    const isWrong = new Set();
    const wrong = (each, what) => { isWrong.add(each); say(each.row.line.at, `${what}: ${inRow(each.row)}`); };
    /** A ring has as many parts as a whole has in the unit that stands there: that of the cell, or else that of the head. */
    const misfit = (text) => { const wholes = draw.kind === 'ring' ? wholesIn(text) : []; return wholes.length && !wholes.includes(draw.of) ? `"${text}" has ${wholes.join(' or ')} parts to a whole, and its ring has ${draw.of}` : null; };
    if (misfit(name)) say(at, misfit(name));
    for (const each of spans[column]) {
      const { cell, span } = each;
      if (span.problem) wrong(each, span.problem);
      else if (misfit(cell)) wrong(each, misfit(cell));
      else if (draw.kind === 'bar' && (span.from < draw.low || span.to > draw.high)) wrong(each, `"${cell}" lies outside the scale of ${draw.low} to ${draw.high}`);
      else if (draw.kind !== 'bar' && span.from !== span.to) wrong(each, `a ring shows one figure, and "${cell}" is a range`);
      else if (draw.kind === 'ring' && span.to > draw.of) wrong(each, `"${cell}" is more than the ${draw.of} parts of the ring`);
    }
    if (!spans[column].length) say(at, `there is no figure under "${name}", so the table draws nothing there: its second line has ---`);
    if (draw.kind !== 'bar' || isWrong.size || !spans[column].length) return;
    // A scale with half of it empty makes every bar small. A bar on a scale from 0 begins there, so only the upper half can be.
    const middle = (draw.low + draw.high) / 2;
    const [least, most] = [Math.min(...spans[column].map(({ span }) => span.from)), Math.max(...spans[column].map(({ span }) => span.to))];
    const empty = (half, end) => say(at, `nothing under "${name}" comes into the ${half} half of the scale of ${draw.low} to ${draw.high}: let the scale ${end}`);
    if (most < middle) empty('upper', `end nearer to ${most}`);
    if (draw.low && least > middle) empty('lower', `begin nearer to ${least}`);
  });

  const parts = draws.flatMap((draw, column) => (draw?.kind === 'part' ? [column] : []));
  if (parts.length === 1) say(at, 'one "part" column by itself is no mixture: the others stand beside it, and one share alone is "ring 100 gold"');
  if (parts.some((column, index) => index && column !== parts[index - 1] + 1)) say(at, 'the "part" columns stand beside each other');
  if (parts.includes(0)) say(at, 'the first column names the rows, and the ring of their parts stands before those names: it is no "part" itself');
  else if (parts.length && draws[0]) say(at, 'the ring of the parts stands before the first column, so that one draws nothing itself: its second line has ---');
  parts.map((column) => draws[column].text).filter((text, index, all) => all.indexOf(text) < index).forEach((text) => say(at, `"${text}" stands there twice`));
  if (parts.length > 1 && !parts.flatMap((column) => spans[column]).some(({ span }) => span.problem)) {
    for (const row of rows) {
      const own = parts.flatMap((column) => spans[column].filter((each) => each.row === row).map(({ span }) => span.to));
      const sum = Math.round(own.reduce((all, share) => all + share, 0) * 1e6) / 1e6;
      if (own.length && Math.abs(sum - 100) > ROUNDED) say(row.line.at, `the parts ${inRow(row)} are ${sum} together, and not 100`);
    }
  }
  return problems;
}
