// Reads the text of an article of the Ring guide: en.md or nl.md (docs/design/ring-guide.md, section 7).
//
// A text falls apart in blocks, and the blocks in lines. A line is what is checked as one: a sentence, a
// heading, a row of a table, a caption, a label. It carries the mark that stands behind it: the facts it
// rests on, the sum it was worked out with, or [app].

import { LANGUAGES } from './language.mjs';
import { numbersIn } from './numbers.mjs';

const TEXT_BLOCKS = new Set(['answer', 'local', 'questions']);
const ROW_BLOCKS = new Set(['scene', 'picture', 'sources']);
/** What a picture has beside its file. Any other row of it is a figure, which a picture in 3D is built with. */
const PICTURE_LINES = new Set(['alt', 'under', 'caption', 'credit']);
/** Whether a file is a picture in 3D, which `stills` makes: no drawing, and not from a museum, whose pictures are named after a fact. */
export const isIn3D = (file) => /\.webp$/.test(file) && !/^[A-Z]{2}-\d+\.webp$/.test(file);
/** A figure that a scene or a picture is built with goes there as a number, and 1,064 would be 1.064 there: so it has the decimal sign of its language, and none for thousands. */
const NUMBER = Object.fromEntries(Object.entries(LANGUAGES).map(([language, { decimal }]) => [language, new RegExp(`^\\d+(?:[${decimal}]\\d+)?$`)]));
/** Why these words are no such figure, or null when they are one. `other` says what else could have stood there. */
const notFigure = (text, language, other) => (NUMBER[language].test(text) ? null
  : /^\d[\d.,]*$/.test(text) ? `a figure has a ${language === 'nl' ? 'comma' : 'point'} before its decimals and no sign for thousands, as in 1064 or ${language === 'nl' ? '37,5' : '37.5'}, and not "${text}"` : other);

/** The colours in which a table can draw (D209). */
export const COLOURS = ['gold', 'rose', 'white', 'silver', 'copper', 'platinum', 'palladium', 'other'];
/** What the second line of a table says of a column: its words, `bar 0-200 gold`, `ring 24 gold` or `part gold`. */
const DASHES = /^:?-+:?$/;
const DRAWN = /^(bar|ring|part)(?:\s+(\d+(?:\.\d+)?)(?:\s?[-–]\s?(\d+(?:\.\d+)?))?)?(?:\s+(\p{L}+))?$/u;
/** A ring is cut in so many parts at the most: that is a share in thousandths, as a hallmark has it. */
const PARTS = 1000;

const FACT = /^[A-Z]{2}-\d+$/;
/** Something in square brackets that is not the words of a link. */
const BRACKETS = /\[([^[\]]*)\](?!\()/g;
/** A link in a line: its words, and where it goes. */
export const LINK = /\[([^[\]]*)\]\(([^()\s]*)\)/g;

/** A decimal comma in a sum is a point, and a comma that parts thousands goes, so that both languages have the same mark. */
const sumOf = (text, language) => (language === 'en' ? text.replace(/(?<=\d),(?=\d{3}(?!\d))/g, '') : text).replace(/(?<=\d),(?=\d)/g, '.');

/**
 * What stands between the brackets of a mark: `ME-1, ME-2`, `app`, or `= 75 / 58.5 = 1.28; ME-1`.
 * @returns {{ app: boolean, sum: string|null, facts: string[], text: string } | null} null when it is no mark
 */
export function readMark(inside, language) {
  const [first, second, ...more] = inside.split(';').map((part) => part.trim());
  const isSum = first.startsWith('=');
  if (more.length || isSum !== (second !== undefined)) return null;
  const sum = isSum ? sumOf(first.slice(1).trim(), language) : null;
  const names = (isSum ? second : first).split(',').map((name) => name.trim());
  if (!names.every((name) => name === 'app' || FACT.test(name))) return null;
  const facts = names.filter((name) => name !== 'app');
  if (isSum && !facts.length) return null;
  return { app: names.includes('app'), sum, facts, text: `${isSum ? `= ${sum}; ` : ''}${names.join(', ')}` };
}

/** The words as a reader sees them: a link without its address, italics without their stars. */
export const plain = (text) => text.replace(LINK, '$1').replace(/\*([^*]+)\*/g, '$1');

/** Where the links of a line go: `app`, `guide:<id>`. */
export const linksIn = (text) => [...text.matchAll(LINK)].map((match) => match[2]);

export const wordsIn = (text) => plain(text).split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

/** Where a line names decades: "the 1940s", "the forties", "jaren veertig en vijftig", "de vijftiger jaren". */
const DECADES = Object.fromEntries(Object.entries(LANGUAGES).map(([language, { decades }]) => {
  const names = Object.keys(decades).join('|');
  const one = `['’]?(?:(?:\\d\\d)?\\d0|${names})`;
  return [language, language === 'en'
    ? new RegExp(`\\b(?:\\d\\d)?\\d0['’]?s\\b|\\b(?:${names})\\b`, 'gi')
    : new RegExp(`\\bjaren\\s+${one}\\b(?:\\s*(?:,|-|–|en|of|tot|t/m)\\s*${one}\\b)*|\\b(?:${names})er\\s+jaren\\b`, 'gi')];
}));

/** A half and its like, as one character. */
const SIGNS = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅕': 0.2, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 };
const SIGN = `[${Object.keys(SIGNS).join('')}]`;
/** The first figure in a text, as it is written: "58.5", "1,200", "17½". */
export const firstFigure = (text) => text.match(new RegExp(`\\d+(?:[.,]\\d+)*(?:\\s?${SIGN})?|${SIGN}`))?.[0] ?? null;

/** What stands in the place of a figure in the `holes` of `readFigures`: no text has it. */
export const HOLE = '\0';

/** The figures of a line, the line with a hole for each of them, and the line without them. */
export function readFigures(text, language) {
  const { thousands, decimal, decades, scales } = LANGUAGES[language];
  const figures = [];
  const keep = (value) => { figures.push(value); return HOLE; };
  const left = plain(text).replace(DECADES[language], (match) => {
    for (const [name] of match.matchAll(new RegExp(`(?:\\d\\d)?\\d0|${Object.keys(decades).join('|')}`, 'gi'))) keep(`${decades[name.toLowerCase()] ?? name}s`);
    return HOLE;
  });
  const number = new RegExp(`(\\d{1,3}(?:[${thousands}]\\d{3})+(?:[${decimal}]\\d+)?|\\d+(?:[${decimal}]\\d+)?)?(?:\\s?(${SIGN}))?(?:\\s(${Object.keys(scales).join('|')})(?!\\p{L}))?`, 'giu');
  const holes = left.replace(number, (whole, figure, sign, scale) => {
    if (!figure && !sign) return whole;
    const value = (figure ? Number(figure.replaceAll(thousands, '').replace(decimal, '.')) : 0) + (SIGNS[sign] ?? 0);
    return keep(String(Math.round(value * (scales[scale?.toLowerCase()] ?? 1) * 1e6) / 1e6));
  });
  return { figures, holes, rest: holes.replaceAll(HOLE, ' ') };
}

/**
 * The figures of a line as numbers, in their order, so that both languages can be laid side by side: 1.200 in
 * Dutch is 1,200 in English, and 2 million is 2,000,000. A decade keeps its century where that is written: "1940s",
 * and "40s" for "jaren veertig".
 */
export const figuresOf = (text, language) => readFigures(text, language).figures;

/** Whether two figures say the same. A decade may leave out its century, and the 1500s are the 16th century. */
function alike(one, other) {
  const [short, long] = [one, other].sort((left, right) => left.length - right.length);
  return one === other || (/^\d0s$/.test(short) && /^\d{4}s$/.test(long) && long.endsWith(short)) || (/^\d\d00s$/.test(long) && short === String(Number(long.slice(0, 2)) + 1));
}

/**
 * The figures of an English and a Dutch line that the other one has not. A number that one writes in figures the
 * other may write in words: "16th" and "zestiende", "75%" and "three quarters". What both write in words is left to
 * the checker.
 */
export function figuresApart(en, nl) {
  const sides = { en: readFigures(en, 'en'), nl: readFigures(nl, 'nl') };
  const words = Object.fromEntries(Object.entries(sides).map(([language, { rest }]) => [language, numbersIn(rest, language).flatMap(({ value }) => (value < 1 ? [value, value * 100] : [value])).map(String)]));
  const apart = (own, other) => [...new Set(sides[own].figures)].filter((figure) => ![...sides[other].figures, ...words[other]].some((each) => alike(figure, each)));
  return { en: apart('en', 'nl'), nl: apart('nl', 'en') };
}

const ENDS = /[.!?…]+["'”’)»]*(?=\s+(?:["'“‘«(*[]*[\p{Lu}\p{N}]|["“«(]*['’‘]\p{Ll}\s+\p{Lu}))/gu;

/** Cuts a piece of text into sentences: `[{ text, from }]`, with the place where each begins. */
export function sentencesOf(text, language) {
  const { abbreviations, numbered, endings, openers } = LANGUAGES[language];
  // Words in italics are one term: *Pt. 950*.
  const terms = [...text.matchAll(/\*[^*\n]+\*/g)].map((match) => [match.index, match.index + match[0].length]);
  const cuts = [];
  for (const match of text.matchAll(ENDS)) {
    const end = match.index + match[0].length;
    if (terms.some(([first, last]) => match.index > first && end < last)) continue;
    if (match[0] === '.') {
      // "J. Howard", "the U.S. Mint", "c. 1650", "26 Dec. 1948": the full stop belongs to the word, and not in "1064 °C. The".
      const before = text.slice(0, match.index);
      const next = text.slice(end).trimStart();
      const word = before.match(/[\p{L}.]+$/u)?.[0] ?? '';
      if (/^(?:\p{Lu}\.)*\p{Lu}$/u.test(word) || endings.has(word.toLowerCase())) {
        if (!/°\s?\p{Lu}$/u.test(before) && !openers.has(next.match(/^\p{L}+(?=\s)/u)?.[0])) continue;
      } else if (abbreviations.has(word.toLowerCase()) || (numbered.has(word.toLowerCase()) && /^\d/.test(next))) continue;
    }
    cuts.push(end);
  }
  const sentences = [];
  let from = 0;
  for (const to of [...cuts, text.length]) {
    const piece = text.slice(from, to);
    if (piece.trim()) sentences.push({ text: piece.trim().replace(/\s+/g, ' '), from: from + piece.length - piece.trimStart().length });
    from = to;
  }
  return sentences;
}

/**
 * How a column of a table is shown, from its cell in the second line (section 7, D209).
 * @returns {{ draw: object|null, problem?: string }} no `draw` for a column that shows its words
 */
function drawOf(cell) {
  if (DASHES.test(cell)) return { draw: null };
  const [, kind, first, last, colour = null] = cell.match(DRAWN) ?? [];
  const isWhole = { bar: last !== undefined, ring: first !== undefined && last === undefined, part: first === undefined }[kind];
  const no = (problem) => ({ draw: null, problem });
  if (!isWhole) return no(`"${cell}" does not say how a column is shown: it is ---, or as in "bar 0-200 gold", "ring 24 gold" or "part gold"`);
  if (colour && !COLOURS.includes(colour)) return no(`a table has no colour "${colour}": it has ${COLOURS.join(', ')}`);
  const [low, high] = [first, last].map(Number);
  const text = (...words) => [kind, ...words, colour].filter((word) => word !== null).join(' ');
  if (kind === 'part') return colour ? { draw: { kind, colour, text: text() } } : no('a part has its metal, as in "part gold"');
  if (kind === 'bar') return low < high ? { draw: { kind, low, high, colour, text: text(`${low}-${high}`) } } : no(`a scale runs from the smaller figure to the larger one, not "${cell}"`);
  return Number.isInteger(low) && low >= 2 && low <= PARTS ? { draw: { kind, of: low, colour, text: text(low) } } : no(`a ring has 2 to ${PARTS} parts, not "${cell}"`);
}

/** Whether these cells are the second line of a table: it has a cell of dashes, or no cell that is anything else than a drawing. */
const isSecondLine = (cells) => cells.some((cell) => /^:?-{3,}:?$/.test(cell)) || cells.every((cell) => DASHES.test(cell) || DRAWN.test(cell));

/** What Markdown knows and a text of the guide does not have: within a line, and as a line. */
const STRAY = /\*+|`+|__|~~|==|\]\(|(?<![\p{L}\p{N}])_[^_\s](?:[^_]*[^_\s])?_(?![\p{L}\p{N}])/u;
const STRAY_LINE = /^(?:>|[+*]\s|(?:-{3,}|\*{3,}|_{3,}|=+)\s*$)/;
const NESTED = /^\s+(?:[-+*]|\d+\.)\s/;

/**
 * Reads a text.
 * @param {string} source
 * @param {'en'|'nl'} language
 * @param {{ issues?: boolean }} [may] whether a link may go to `issues`, where mistakes are reported: only on the page of D181
 * @returns {{ title: object|null, description: object|null, blocks: object[], lines: object[], problems: { at: number, what: string }[] }}
 */
export function readText(source, language, { issues = false } = {}) {
  const raw = source.replace(/\r\n?/g, '\n').split('\n');
  const lines = [];
  const problems = [];
  const blocks = [];
  const top = { title: null, description: null };
  /** The block that is open between `::: name` and `:::`. */
  let open = null;
  const wrong = (at, what) => problems.push({ at, what });

  const line = (kind, text, at, mark = null, more = {}) => {
    const whole = { kind, text, mark, at, local: open?.type === 'local', ...more };
    lines.push(whole);
    inline(text, at);
    if (more.name) inline(more.name, at);
    return whole;
  };

  /** What a line may hold beside words: a link to the app or to another article, and italics. */
  function inline(text, at) {
    for (const target of linksIn(text)) {
      if (target !== 'app' && !/^guide:[a-z0-9-]+$/.test(target) && !(issues && target === 'issues')) wrong(at, `a link goes to the app or to another article, not to "${target}": [words](app) or [words](guide:<id>)`);
    }
    const stray = text.match(/!\[/) ?? plain(text).match(STRAY);
    if (stray) unknown(at, stray[0]);
  }
  const unknown = (at, what) => wrong(at, `"${what}" is no part of a text: it has links, *italics*, lists with - or 1., and tables`);

  /** The mark at the end of something that is one line: a heading, a row, a caption. */
  function oneLine(value, at) {
    const marks = [...value.matchAll(BRACKETS)];
    if (!marks.length) return { text: value.trim(), mark: null };
    const last = marks.at(-1);
    const mark = readMark(last[1], language);
    if (marks.length > 1 || value.slice(last.index + last[0].length).trim()) wrong(at, 'this is one line, so it has one mark, at its end');
    else if (!mark) wrong(at, `"${last[0]}" is no mark: write [ME-1], [ME-1, ME-2], [= 75 / 58.5 = 1.28; ME-1] or [app]`);
    return { text: value.slice(0, marks[0].index).trim(), mark };
  }

  /** The sentences of a paragraph or of an item, each with the mark behind it. */
  function sentences(text, at) {
    const found = [];
    const placeOf = (offset) => at + (text.slice(0, offset).match(/\n/g)?.length ?? 0);
    const read = (from, to, mark) => {
      const piece = text.slice(from, to);
      if (/^\s*[.,;:!?]/.test(piece)) wrong(placeOf(from), 'a mark stands behind the full stop of its sentence, not in front of it');
      const parts = sentencesOf(piece, language);
      parts.forEach((part, index) => found.push(line('sentence', part.text, placeOf(from + part.from), index === parts.length - 1 ? mark : null)));
      if (mark && !parts.length) wrong(placeOf(to), `there is nothing before the mark [${mark.text}] that it could belong to`);
    };
    let from = 0;
    for (const match of text.matchAll(BRACKETS)) {
      const mark = readMark(match[1], language);
      if (!mark) wrong(placeOf(match.index), `"${match[0]}" is no mark: write [ME-1], [ME-1, ME-2], [= 75 / 58.5 = 1.28; ME-1] or [app]`);
      const goesOn = /^\s*[^\s.,;:!?]/.test(text.slice(match.index + match[0].length));
      if (goesOn && !/[.!?…]["'”’)»*]*\s*$/.test(text.slice(from, match.index)) && text.slice(from, match.index).trim()) {
        wrong(placeOf(match.index), `the mark ${match[0]} stands behind the end of its sentence, and here the sentence goes on`);
      }
      read(from, match.index, mark);
      from = match.index + match[0].length;
    }
    if (text.slice(from).trim()) read(from, text.length, null);
    return found;
  }

  function sceneRow(key, value, at) {
    const { text, mark } = oneLine(value, at);
    if (text.includes('|')) {
      const [name, sentence, ...more] = text.split('|').map((part) => part.trim());
      if (!name || !sentence || more.length) wrong(at, `the position "${key}" is a name and a sentence: ${key}: Name | The sentence under it.`);
      return line('position', sentence ?? '', at, mark, { key, name });
    }
    if (key === 'alt' || key === 'note') return line(key, text, at, mark, { key });
    if (key.startsWith('label-')) return line('label', text, at, mark, { key });
    const why = notFigure(text, language, `"${key}" is neither a position (${key}: Name | Sentence), nor a label (label-${key}: words), nor a figure`);
    if (why) wrong(at, why);
    return line('figure', text, at, mark, { key });
  }

  function pictureRow(key, value, at) {
    const { text, mark } = oneLine(value, at);
    // The names under a picture stand with one space on either side of their bars, however they are written.
    if (key === 'under') return line(key, text.split('|').map((name) => name.trim()).join(' | '), at, mark, { key });
    if (PICTURE_LINES.has(key)) return line(key, text, at, mark, { key });
    const why = notFigure(text, language, `a picture has file, ${[...PICTURE_LINES].join(', ')} and figures as in "limit: 37.5", and no "${key}"`);
    if (why) wrong(at, why);
    return line('figure', text, at, mark, { key });
  }

  function row(block, content, at) {
    const colon = content.indexOf(':');
    const key = content.slice(0, colon).trim();
    const value = content.slice(colon + 1).trim();
    if (colon < 1 || !value || !/^[\w.-]+$/.test(key)) { wrong(at, `a line of the block ${block.type} is "key: value", not "${content.slice(0, 60)}"`); return; }
    if (block.rows.some((other) => other.key === key)) wrong(at, `"${key}" stands twice in the block ${block.type}`);
    if (block.type === 'scene') block.rows.push(sceneRow(key, value, at));
    else if (block.type === 'sources') {
      if (!FACT.test(key)) wrong(at, `a source is named by one of its facts, not by "${key}"`);
      const { text, mark } = oneLine(value, at);
      if (mark) wrong(at, `the line of ${key} needs no mark: it rests on ${key}`);
      block.rows.push(line('source', text, at, { app: false, sum: null, facts: [key], text: key }, { key }));
    } else if (key === 'file' || key === 'none') {
      // No lines: the name of a file, and why 3D has nothing to show for a table. The second stands on no page.
      block.rows.push({ kind: key, key, text: value, at });
      block[key] = value;
    } else block.rows.push(pictureRow(key, value, at));
  }

  const target = () => (open ? open.blocks : blocks);
  let index = 0;
  /** Takes the lines that follow for as long as they pass, and gives them as one text. */
  const take = (passes) => { const from = index; while (index < raw.length && passes(raw[index])) index += 1; return raw.slice(from, index); };
  const starts = (content) => /^(?:#|:::|- |\d+\. |\|)/.test(content) || STRAY_LINE.test(content) || NESTED.test(content);

  while (index < raw.length) {
    const at = index + 1;
    const content = raw[index];
    const fence = content.match(/^:::\s*(.*?)\s*$/);
    const head = content.match(/^(#+)\s+(.*)$/);
    const field = content.match(/^(title|description):\s*(.*)$/);
    if (fence) {
      index += 1;
      if (!fence[1]) {
        if (!open) wrong(at, 'a block is closed here that was never opened');
        open = null;
      } else if (open) {
        wrong(at, `the block ${open.type} is still open here: close it with ::: first`);
      } else if (TEXT_BLOCKS.has(fence[1])) {
        open = { type: fence[1], at, blocks: [] };
        blocks.push(open);
      } else if (ROW_BLOCKS.has(fence[1])) {
        open = { type: fence[1], at, rows: [] };
        blocks.push(open);
      } else {
        wrong(at, `there is no block "${fence[1]}": it is one of ${[...TEXT_BLOCKS, ...ROW_BLOCKS].join(', ')}`);
      }
    } else if (open?.rows) {
      index += 1;
      if (content.trim()) row(open, content, at);
    } else if (!content.trim()) {
      index += 1;
    } else if (STRAY_LINE.test(content)) {
      index += 1;
      unknown(at, content.match(STRAY_LINE)[0].trim());
    } else if (NESTED.test(content)) {
      index += 1;
      wrong(at, `"${content.trim().slice(0, 60)}" is a list inside a list, and that is no part of a text: a list has one level`);
    } else if (field && !blocks.length && !open) {
      index += 1;
      if (top[field[1]]) wrong(at, `the ${field[1]} stands twice`);
      const { text, mark } = oneLine(field[2], at);
      top[field[1]] = line(field[1], text, at, mark, { key: field[1] });
    } else if (head) {
      index += 1;
      const level = head[1].length;
      const inQuestions = open?.type === 'questions';
      if (level !== (inQuestions ? 3 : 2)) wrong(at, inQuestions ? 'a question in the block questions begins with ###' : 'a section begins with ##; ### is for the block questions');
      const { text, mark } = oneLine(head[2], at);
      target().push({ type: 'heading', at, level, lines: [line('heading', text, at, mark)] });
    } else if (/^(?:- |\d+\. )/.test(content)) {
      const ordered = !content.startsWith('- ');
      const items = [];
      while (index < raw.length && /^(?:- |\d+\. )/.test(raw[index])) {
        const itemAt = index + 1;
        const first = raw[index].replace(/^(?:- |\d+\. )/, '');
        index += 1;
        items.push(sentences([first, ...take((next) => next.trim() && !starts(next))].join('\n'), itemAt));
      }
      target().push({ type: 'list', at, ordered, items, lines: items.flat() });
    } else if (content.startsWith('|')) {
      const rows = [];
      let draws = null;
      take((next) => next.startsWith('|')).forEach((text, offset) => {
        const cells = text.replace(/^\||\|\s*$/g, '').split('|').map((cell) => cell.trim());
        if (offset === 1 && isSecondLine(cells)) {
          const columns = cells.map(drawOf);
          for (const { problem } of columns) if (problem) wrong(at + offset, problem);
          if (columns.some(({ draw }) => draw)) draws = columns.map(({ draw }) => draw);
          if (draws && cells.length !== rows[0].cells.length) wrong(at + offset, `the second line is for ${cells.length} columns, and the table has ${rows[0].cells.length}`);
          return;
        }
        const { text: last, mark } = oneLine(cells.at(-1), at + offset);
        cells[cells.length - 1] = last;
        rows.push({ cells, line: line('row', cells.join(' | '), at + offset, mark) });
        if (cells.length !== rows[0].cells.length) wrong(at + offset, `this row has ${cells.length} cells, and the first has ${rows[0].cells.length}`);
      });
      target().push({ type: 'table', at, rows, ...(draws && { draws }), lines: rows.map((each) => each.line) });
    } else {
      if (content.startsWith('#')) wrong(at, `a heading has a space behind its #: "${content.slice(0, 60)}"`);
      index += 1;
      target().push({ type: 'paragraph', at, lines: sentences([content, ...take((next) => next.trim() && !starts(next))].join('\n'), at) });
    }
  }
  if (open) wrong(open.at, `the block ${open.type} is not closed`);
  return { ...top, blocks, lines, problems };
}

/**
 * Where the template puts the blocks of a text (D166): the answer, the scene or the first picture, the follow-up questions and the
 * sources have places of their own, or are null, and the rest are the sections. What only one language has stands between those like the rest.
 */
export function laidOut({ blocks }) {
  const only = (type) => blocks.find((block) => block.type === type) ?? null;
  const [answer, questions, sources] = ['answer', 'questions', 'sources'].map(only);
  // A block that says why there is no picture is none.
  const scene = only('scene') ?? blocks.find((block) => block.type === 'picture' && !block.none) ?? null;
  const sections = blocks.filter((block) => ![answer, scene, questions, sources].includes(block)).flatMap((block) => (block.type === 'local' ? block.blocks : [block]));
  return { answer, scene, sections, questions, sources };
}

/** All blocks in their order, those inside `answer`, `local` and `questions` as well. */
export const allBlocks = (blocks) => blocks.flatMap((block) => [block, ...(block.blocks ? allBlocks(block.blocks) : [])]);
