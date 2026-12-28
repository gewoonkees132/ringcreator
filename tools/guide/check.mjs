// Holds the facts and the texts of the Ring guide against the rules of docs/design/ring-guide.md, sections 6,
// 7 and 19. Every reason is one line that says where it is, what is wrong and what would be right.

import { articlePath, articlesIn, factsUnder, howPath, parseText, plansIn, readArticle, readHow, readJson, textPath } from './article.mjs';
import { drawnProblems } from './drawn.mjs';
import { daysBetween, documentOf, factPath, isDate, publisherOf, readFacts } from './facts.mjs';
import { ADDRESS, HTML, INVISIBLE, LANGUAGES, LANGUAGE_NAMES, moneyIn, NAME_ENDING, TRADE } from './language.mjs';
import { LIMITS } from './limits.mjs';
import { numberWord } from './numbers.mjs';
import { factSum, linesOf, readSum } from './sums.mjs';
import { allBlocks, figuresApart, firstFigure, isIn3D, laidOut, linksIn, plain, sentencesOf, wordsIn } from './text.mjs';

const DAY = 86_400_000;
const STRENGTHS = ['first-hand', 'second-hand', 'seller'];
/** A picture that `picture` fetched from a museum carries the number of the fact with its licence. */
const MUSEUM = /^([A-Z]{2}-\d+)\.webp$/;
const PICTURE = /^[a-z0-9][a-z0-9-]*\.(?:webp|svg)$/;
/** These stand in the same folder, and `stills` makes them of the scene. */
const OF_THE_SCENE = ['laptop.webp', 'phone.webp'];

// ── The facts (section 6) ───────────────────────────────────────────────────

const isAddress = (text) => { try { return /^https?:$/.test(new URL(text).protocol) && !/\s/.test(text); } catch { return false; } };

function checkWords(words) {
  const reasons = [];
  const count = words.split(/\s+/).filter(Boolean).length;
  if (!count) reasons.push('has no words in its Words');
  if (count > LIMITS.quote) reasons.push(`has ${count} words of the source, and at most ${LIMITS.quote} may be copied`);
  if (ADDRESS.test(words) || /\]\(/.test(words)) reasons.push('has a link in its Words: they are plain text');
  if (/<\/?[a-z!][^>]*>|\*\*|__|`|&(?:[a-z]+|#\d+);|\*[^*\s](?:[^*]*[^*\s])?\*|(?<!\w)_[^_\s](?:[^_]*[^_\s])?_(?!\w)/i.test(words)) reasons.push('has markup in its Words: they are plain text');
  return reasons;
}

/** What is wrong with one fact by itself. */
function checkFact(fact, numbers) {
  const reasons = [];
  if (fact.dropped) {
    if (!isDate(fact.dropped.first) || !fact.dropped.why) reasons.push('is "Dropped: <date>, <why>"');
    return [...reasons, ...(fact.words === null ? [] : checkWords(fact.words))];
  }
  if (!fact.statement) reasons.push('says nothing in its heading');
  if (fact.kind !== 'not found') {
    if (fact.words === null) reasons.push('has no Words: the words of the source, in its own language');
    else reasons.push(...checkWords(fact.words));
    if (!fact.source || !fact.source.includes(' · ')) reasons.push('has no Source: "what it is · who publishes it"');
    if (!fact.link || !isAddress(fact.link)) reasons.push('has no Link with http or https');
    if (fact.opens !== null && !/^bwb:BWB[RVW]\d{7}$/.test(fact.opens) && !isAddress(fact.opens)) reasons.push('has an "Opens at" that is neither an address nor bwb:<number>');
    if (!fact.holds) reasons.push('has no "Holds for": the country, or everywhere');
    if (!STRENGTHS.includes(fact.strength) || !/^[^,]+,\s*\S/.test(fact.strengthLine ?? '')) reasons.push(`has no whole Strength: it is one of ${STRENGTHS.join(', ')}, with what it is behind a comma, as in "first-hand, law"`);
  }
  if (fact.kind !== 'fact') {
    if (!fact.searched.length) reasons.push('has no Searched: the places that should have it, one line each');
    for (const place of fact.searched) {
      if (!isAddress(place.address)) reasons.push(`has "${place.address}" under Searched, which is no address`);
      else if (!place.note) reasons.push(`has ${place.address} under Searched without what was looked for: "<address> · <what was looked for>"`);
    }
    const other = ['Words', 'Source', 'Link', 'Opens at', 'Holds for', 'Strength'].filter((name) => name in fact.fields);
    if (fact.kind === 'not found' && other.length) reasons.push(`has ${other.join(', ')}, and nothing was found: a "Not found" has the places that were searched alone`);
  } else if ('Searched' in fact.fields) {
    reasons.push('has a Searched, which is for "Not proven" and "Not found"');
  }
  if (fact.read !== null && !isDate(fact.read)) reasons.push('has a Read that is no date: `confirm` writes it');
  if (fact.answers === null) reasons.push('has Answers that cannot be read: "gold 1, 2" names the questions 1 and 2 of the article gold');
  if (fact.doubt) {
    if (!/^[A-Z]{2}-\d+$/.test(fact.doubt.first) || !fact.doubt.why) reasons.push('has a Doubt that is not "Doubt: <the number of the newer fact>, <why>"');
    else if (!numbers.has(fact.doubt.first)) reasons.push(`has a Doubt that names ${fact.doubt.first}, and there is no such fact`);
    else if (numbers.get(fact.doubt.first).dropped) reasons.push(`has a Doubt that names ${fact.doubt.first}, and that one was dropped: take the Doubt out, and this fact stands again`);
  }
  if (fact.failed !== null && !isDate(fact.failed)) reasons.push('has a Failed that is no date: the tool writes it');
  return reasons;
}

/**
 * The facts of a theme that live articles have their PASS for: number to the names of those articles, without the one named. What was
 * not found for an article is judged with it, though none of its lines says so.
 */
export function usedElsewhere(files, { article, theme }) {
  const used = new Map();
  const note = (number, id) => used.set(number, new Set([...(used.get(number) ?? []), id]));
  const others = articlesIn(files).filter((other) => other.id !== article && other.article.status === 'live').map(({ id }) => id);
  for (const id of others) {
    for (const language of ['en', 'nl']) {
      const source = files.read(textPath(id, language));
      if (source !== null) for (const number of factsUnder(parseText(source, language).lines)) note(number, id);
    }
  }
  for (const fact of readFacts(files.read(factPath(theme)) ?? '').facts) {
    if (fact.kind === 'not found' && !fact.dropped) for (const { article: id } of fact.answers ?? []) if (others.includes(id)) note(fact.number, id);
  }
  return used;
}

/**
 * Holds a fact file against section 6.
 * @param {{ source: string, theme: object, today: string, main?: object, article?: string, questions?: number, confirmed?: Record<string, string> }} what
 *   `main` is the state of `main`; `article` is the one whose run this is, with so many `questions` in its plan, and null in a recheck; `confirmed` is what `confirm` noted in the run
 * @returns {{ file: string, at: number, what: string }[]}
 */
export function checkFacts({ source, theme, today, main = null, article = null, questions = null, confirmed = null }) {
  const file = factPath(theme);
  const { facts, problems } = readFacts(source);
  const reasons = problems.map((problem) => ({ file, ...problem }));
  const say = (at, what) => reasons.push({ file, at, what });
  source.replace(/\r\n?/g, '\n').split('\n').forEach((content, index) => {
    if (INVISIBLE.test(content)) say(index + 1, `there is an invisible or direction-changing character in this line (U+${content.match(INVISIBLE)[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')})`);
  });
  const numbers = new Map();
  for (const fact of facts) {
    if (numbers.has(fact.number)) say(fact.at, `${fact.number} stands here twice: every fact has a number of its own`);
    numbers.set(fact.number, fact);
    if (!fact.number.startsWith(`${theme.facts}-`)) say(fact.at, `${fact.number} is in the file of ${theme.facts}-: the facts of another theme are written down again here`);
  }
  for (const fact of facts) {
    for (const reason of checkFact(fact, numbers)) say(fact.at, `${fact.number} ${reason}`);
    if (fact.read && isDate(fact.read) && daysBetween(today, fact.read) > 1) say(fact.at, `${fact.number} was read on ${fact.read}, which has not come yet`);
    for (const answer of fact.answers ?? []) {
      if (questions !== null && !fact.dropped && answer.article === article && !(answer.question >= 1 && answer.question <= questions)) say(fact.at, `${fact.number} answers question ${answer.question} of ${article}, and the plan has ${questions}`);
    }
  }
  if (!main) return reasons;

  // What one change brings: a run of an article, or a recheck of a theme.
  const before = new Map(readFacts(main.read(file) ?? '').facts.map((fact) => [fact.number, fact]));
  for (const number of before.keys()) if (!numbers.has(number)) say(1, `${number} is gone: numbers stay. A fact that falls keeps its heading and gets "Dropped: <date>, <why>"`);
  const added = facts.filter((fact) => !before.has(fact.number));
  const most = Math.max(LIMITS.newFacts, LIMITS.factsPerQuestion * questions);
  if (added.length > most) say(added[most].at, `there are ${added.length} new facts, and one change brings at most ${most}`);
  // A recheck may correct what other articles rest on: it checks them all again.
  if (article) for (const [number, articles] of usedElsewhere(main, { article, theme })) {
    const [was, is] = [before.get(number), numbers.get(number)];
    if (was && is && (factSum(was) !== factSum(is) || (is.dropped && !was.dropped))) {
      say(is.at, `${number} was changed, and the live article ${[...articles].join(', ')} rests on it: put it back, write a new fact, and put "Doubt: <the new number>, <why>" under this one`);
    }
  }
  if (confirmed) {
    for (const fact of facts) {
      if (!fact.read || fact.dropped) continue;
      const was = before.get(fact.number);
      const sum = readSum(fact);
      if (!(was && readSum(was) === sum) && confirmed[fact.number] !== sum) say(fact.at, `${fact.number} has a Read that the tool did not write for these words and this address: run \`confirm ${fact.number}\``);
    }
  }
  return reasons;
}

// ── A sum of our own ────────────────────────────────────────────────────────

/** Works out `75 / 58.5`. Null when it is no sum. */
function workOut(text) {
  const tokens = text.replace(/[×·]/g, '*').replace(/[÷:]/g, '/').replace(/[−–]/g, '-').replace(/π|\bpi\b/gi, String(Math.PI)).match(/\d+(?:\.\d+)?|[-+*/()]|\S/g) ?? [];
  let at = 0;
  const value = () => {
    if (tokens[at] === '-') { at += 1; return -value(); }
    if (tokens[at] === '(') { at += 1; const inside = sum(); if (tokens[at] !== ')') return NaN; at += 1; return inside; }
    const token = tokens[at];
    at += 1;
    return /^\d/.test(token ?? '') ? Number(token) : NaN;
  };
  const product = () => { let left = value(); while (tokens[at] === '*' || tokens[at] === '/') { const by = tokens[at]; at += 1; left = by === '*' ? left * value() : left / value(); } return left; };
  function sum() { let left = product(); while (tokens[at] === '+' || tokens[at] === '-') { const by = tokens[at]; at += 1; left = by === '+' ? left + product() : left - product(); } return left; }
  const result = sum();
  return at === tokens.length && Number.isFinite(result) ? result : null;
}

/** What is wrong with `75 / 58.5 = 1.28`, or null. The answer is rounded as it is written. */
function checkSum(text) {
  const [sum, answer, ...more] = text.split('=').map((part) => part.trim());
  // A figure by itself is no sum: "80 = 80" would say of any number that we worked it out.
  const value = /[\d)]\s*[-+*/×·÷:−–]/.test(sum) ? workOut(sum) : null;
  if (more.length || value === null || !/^-?\d+(?:\.\d+)?$/.test(answer ?? '')) return `"${text}" is no sum: write it as 75 / 58.5 = 1.28`;
  const places = answer.split('.')[1]?.length ?? 0;
  if (Math.abs(value - Number(answer)) <= 0.5 * 10 ** -places + 1e-9) return null;
  return `the sum ${text} is not right: it gives ${value.toFixed(places)}${/\d\.\d{3}(?!\d)/.test(text) ? '. A point in a sum is a decimal point: there is no point between thousands' : ''}`;
}

// ── A text (section 7) ──────────────────────────────────────────────────────

/** What does not stand between the title and the sources, so that it does not count as words of the article. */
const BESIDE = new Set(['title', 'description', 'alt', 'source']);
/** Where a name of a source stands between the reader and the text. The rows of a table are there to be compared, and the scene names whose its figures are. */
const NAMES_SOURCES = new Set(['sentence', 'heading', 'caption']);
/** What has no words, or no room for them, and how a reason says so. */
export const WORDLESS = { figure: 'A figure cannot', under: 'A name under a picture cannot', label: 'A label has no room to' };
/** What says whose they are: a sentence of the scene, or the caption of the picture. */
export const TELLERS = { scene: ['position', 'note', 'label'], picture: ['caption'] };
/** The words of a text as they are counted: what stands between two spaces, without what stands round it. */
const bare = (text) => plain(text).toLowerCase().replace(/[‘’]/g, "'").replace(/[‐‑–]/g, '-').split(/\s+/).map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')).filter(Boolean);
const spoken = (line) => `${line.name ? `${line.name} ` : ''}${line.text}`;
/** A line as a reason names it. */
export const quoted = (line) => { const text = `${line.name ? `${line.name} | ` : ''}${line.text}`; return `"${text.length > 70 ? `${text.slice(0, 67)}…` : text}"`; };

/** Every stretch of words that is one longer than a text may share with a source. */
const stretchesOf = (words) => words.slice(LIMITS.shared).map((_, from) => words.slice(from, from + LIMITS.shared + 1).join(' '));

/** What of a line without a mark says something about the world: a figure, a number word, a word such as "most". A question may have them. */
function claimIn(line, language) {
  const pieces = sentencesOf(plain(spoken(line)), language).map((each) => each.text).filter((text) => !/\?["'”’)»]*$/.test(text));
  if (line.kind === 'position' && /^\d/.test(line.key)) pieces.unshift(line.key);
  for (const text of pieces) {
    const found = firstFigure(text) ?? numberWord(text, language) ?? text.match(LANGUAGES[language].claims)?.[0];
    if (found) return found;
  }
  return null;
}

/**
 * Whether a line names who publishes a source. "Blue Nile" is enough for bluenile.com, "Goud en Zoon" for Goud & Zoon B.V.,
 * and "Van der Veen" for Van der Veen Juweliers.
 */
function isNamed(publisher, text) {
  const name = publisher.replace(NAME_ENDING, '');
  const short = name.replace(TRADE, '').trim();
  const pattern = (each) => each.split(/\s*(?:&|\+|(?<!\p{L})(?:and|en)(?!\p{L}))\s*/iu).map((part) => (part.match(/[\p{L}\p{N}]/gu) ?? []).join('[^\\p{L}\\p{N}]*')).join('\\s*(?:&|\\+|and|en)\\s*');
  return [name, short].some((each) => (each.match(/[\p{L}\p{N}]/gu) ?? []).length > 1 && new RegExp(`(?<![\\p{L}\\p{N}])${pattern(each)}(?:['’]?s)?(?![\\p{L}\\p{N}])`, 'iu').test(text));
}

/** What is wrong with the lines of one language. */
function checkText(view, language, { guide, files, main, today, own }) {
  const text = view.texts[language];
  const file = textPath(view.id, language);
  const rules = LANGUAGES[language];
  const reasons = text.problems.map((problem) => ({ file, ...problem }));
  const say = (at, what) => reasons.push({ file, at, what });
  const { lines, blocks } = text;

  files.read(file).replace(/\r\n?/g, '\n').split('\n').forEach((content, index) => {
    if (INVISIBLE.test(content)) say(index + 1, 'there is an invisible or direction-changing character in this line');
    if (HTML.test(content)) say(index + 1, `HTML has no place in a text: "${content.match(HTML)[0]}"`);
    if (ADDRESS.test(content)) say(index + 1, `an address is not written out in a text: "${content.slice(content.search(ADDRESS)).match(/^\S+/)[0]}"`);
  });

  // What an article is made of.
  const only = (type) => blocks.filter((block) => block.type === type);
  const [answer] = only('answer');
  const [scene] = only('scene');
  const [sources] = only('sources');
  if (!text.title) say(1, 'there is no title: the first line is "title: <the question>"');
  if (!text.description) say(1, 'there is no description: one sentence for the search result');
  else if (sentencesOf(plain(text.description.text), language).length > 1) say(text.description.at, 'the description is one sentence, and here are more');
  for (const type of ['answer', 'scene', 'questions', 'sources']) if (only(type).length > 1) say(only(type)[1].at, `there is more than one block "${type}"`);
  if (!answer) say(1, 'there is no block "answer" with the two or three sentences that answer the title');
  else if (blocks[0] !== answer) say(answer.at, 'the block "answer" comes first');
  if (!sources) say(1, 'there is no block "sources" with a line for every source');
  else if (blocks.at(-1) !== sources) say(sources.at, 'the block "sources" comes last');
  const planned = view.article?.scene;
  if (planned && !scene) say(1, 'the plan has a scene, and there is no block "scene"');
  if (!planned && scene) say(scene.at, 'the plan has no scene: a block "picture" stands in its place');
  if (!planned && !scene && !laidOut(text).scene) say(1, 'without a scene there is a block "picture" in its place');
  if (scene) {
    const positions = scene.rows.filter((row) => row.kind === 'position');
    if (!scene.rows.some((row) => row.kind === 'alt')) say(scene.at, 'the scene has no "alt": what the still picture shows');
    if (planned?.control === 'slider') {
      if (!positions.length) say(scene.at, 'the slider has no position: the value that is marked, as in "4.5: Name | Sentence"');
      for (const row of positions) {
        if (!(Number(row.key) >= planned.min && Number(row.key) <= planned.max)) say(row.at, `on a slider a position is a value from ${planned.min} to ${planned.max}, not "${row.key}"`);
        else if (!isStep(Number(row.key), planned)) say(row.at, `"${row.key}" lies between two steps of the slider, which has them every ${planned.step} from ${planned.min}: nobody can put it there`);
      }
    } else if (planned && positions.length < 2) {
      say(scene.at, `a control needs at least two positions ("ring: Name | The sentence under it."), and there is ${positions.length}`);
    }
  }
  only('picture').forEach((block, index, all) => {
    checkPicture(block);
    if (block.file && all.findIndex((each) => each.file === block.file) < index) say(block.at, `${block.file} stands there twice: a picture has one place`);
  });
  // On the page: what stands behind the scene in the text stands under the heading before it there, and why there is no picture stands nowhere.
  const { sections: inSections, questions } = laidOut(text);
  for (const list of [inSections.filter((block) => !block.none), questions?.blocks ?? []]) {
    list.forEach((block, index) => { if (block.type === 'heading' && (list[index + 1] ?? block).type === 'heading') say(block.at, `there is nothing under the heading ${quoted(block.lines[0])}`); });
  }
  for (const block of blocks) if (['local', 'questions'].includes(block.type) && !block.blocks.length) say(block.at, `there is nothing in the block "${block.type}"`);
  for (const table of allBlocks(blocks).filter((block) => block.type === 'table')) {
    if (table.rows.length < 2) say(table.at, 'the table has a head, and no row under it');
    table.rows.forEach(({ cells, line }, row) => {
      if (cells.some((cell, column) => !cell && (row || column))) say(line.at, `there is an empty cell in the row ${quoted(line)}: a column that has nothing to say in most rows goes, and in one row it says so in a word`);
    });
    for (const { at, what } of drawnProblems(table, language)) say(at, what);
  }

  function checkPicture(block) {
    const row = (key) => block.rows.find((each) => each.key === key);
    if (block.none) {
      if (block.rows.length > 1) say(block.at, '"none" stands alone: it says why 3D has nothing to show here, and then there is no picture');
      return;
    }
    if (!block.file) { say(block.at, 'a picture has no "file"'); return; }
    if (!row('alt')) say(block.at, 'a picture has no "alt": what it shows');
    if (OF_THE_SCENE.includes(block.file)) say(block.at, `${block.file} is a still of the scene: a picture has a name of its own`);
    if (row('under') && !isIn3D(block.file)) say(row('under').at, 'names under a picture are for one in 3D, a .webp that `stills` makes: there the things stand equally far apart');
    if (row('under')) {
      const names = row('under').text.split(' | ');
      if (names.length < LIMITS.under.least || names.length > LIMITS.under.most) say(row('under').at, `under a picture stand ${LIMITS.under.least} to ${LIMITS.under.most} names, and here ${names.length}`);
      if (names.some((name) => !name)) say(row('under').at, 'there is an empty name under this picture');
    }
    const figure = block.rows.find((each) => each.kind === 'figure');
    if (figure && !isIn3D(block.file)) say(figure.at, `figures are for a picture in 3D, which is built with them, and ${block.file} is none`);
    for (const each of block.rows) if (['under', 'figure'].includes(each.kind) && each.mark?.facts.length && !row('caption')) say(each.at, `the sources of ${each.kind === 'under' ? 'these names' : 'this figure'} stand behind the caption on the page, and this picture has none: give it one`);
    const museum = block.file.match(MUSEUM)?.[1];
    if (!museum) {
      if (!PICTURE.test(block.file)) say(block.at, `the file of a picture is a name such as drawing.webp in guide/pictures/${view.id}/, not "${block.file}"`);
      if (row('credit')) say(block.at, 'a credit is for the picture of a museum, whose file `picture` names after the fact of its licence');
      return;
    }
    if (view.article?.theme !== 'history' && view.theme?.id !== 'history') say(block.at, 'a museum picture is for history and customs only');
    if (!files.exists(`guide/pictures/${view.id}/${block.file}`)) say(block.at, `the picture ${block.file} is not there: \`picture ${museum} <address>\` fetches it`);
    if (!row('credit')) say(block.at, `a museum picture has a "credit" with the fact of its licence: credit: <the museum, the licence> [${museum}]`);
    else if (!row('credit').mark?.facts.includes(museum)) say(row('credit').at, `the credit of ${block.file} rests on the fact of its licence, which is ${museum}`);
  }

  // The marks.
  const prefixes = new Set();
  const copied = new Map([...view.facts.values()].flatMap((fact) => stretchesOf(bare(fact.words ?? '')).map((stretch) => [stretch, fact.number])));
  /** The sentences that name a source, or have to. */
  const naming = [];
  /** A row → what stands above it: the sentence right before its table, and the head. There a table names a source once for all its rows. */
  const above = new Map();
  allBlocks(blocks).filter((block) => !block.blocks).forEach((block, index, list) => {
    if (block.type !== 'table') return;
    // The picture that belongs with the table may stand between the two.
    const before = list.slice(0, index).findLast((each) => each.type !== 'picture');
    const last = before?.type === 'paragraph' ? before.lines.at(-1) : null;
    block.lines.forEach((line, row) => above.set(line, [last, row ? block.lines[0] : null].map((each) => (each ? plain(each.text) : '')).join('\n')));
  });
  const nameOf = (number) => documentOf(view.facts.get(number) ?? { link: number });
  /** A line that cannot say whose it is → those that can. */
  const told = new Map(blocks.filter((block) => Object.hasOwn(TELLERS, block.type)).flatMap(({ type, rows }) => {
    const tellers = rows.filter((row) => TELLERS[type].includes(row.kind));
    return rows.filter((row) => Object.hasOwn(WORDLESS, row.kind)).map((row) => [row, { tellers, where: type === 'scene' ? 'no sentence of the scene on the same source says it' : 'its caption does not say it on the same source' }]);
  }));
  lines.forEach((line, index) => {
    const { mark } = line;
    const said = plain(spoken(line));
    const money = moneyIn(said, language);
    if (money) say(line.at, `there is an amount of money ("${money}") in ${quoted(line)}: prices never stand in a text`);
    const stretch = stretchesOf(bare(spoken(line))).find((each) => copied.has(each));
    if (stretch) say(line.at, `"${stretch} …" stands in the words of ${copied.get(stretch)}: those stay in the fact file, so say it in your own words`);
    if (!mark) {
      const found = claimIn(line, language);
      // "A ring of 14 kar. Gold": a word that is cut short takes the end of the sentence with it.
      const cut = line.kind === 'sentence' && lines[index + 1]?.kind === 'sentence' && lines[index + 1].mark && line.text.match(/(?<!\p{L})(\p{L}{1,3})\.$/u)?.[1];
      if (found) say(line.at, `"${found}" stands in a line without a mark: ${quoted(line)}. Name the fact it rests on, or take it out${cut ? `. When the sentence goes on behind "${cut}.", write the word out` : ''}`);
      return;
    }
    if (mark.sum !== null) { const wrong = checkSum(mark.sum); if (wrong) say(line.at, wrong); }
    const under = [];
    for (const number of mark.facts) {
      prefixes.add(number.slice(0, 2));
      const fact = view.facts.get(number);
      if (!fact) { if (number.startsWith(`${view.theme?.facts}-`)) say(line.at, `${number}: there is no such fact in ${factPath(view.theme)}`); continue; }
      if (fact.dropped) say(line.at, `${number} was dropped (${fact.dropped.why}): take the line out, or rest it on another fact`);
      else if (fact.kind === 'not found') say(line.at, `${number} is "Not found": nothing rests on it, and the text leaves it out`);
      else if (!fact.read) say(line.at, `${number} has not been read at its source: \`confirm\` does that`);
      under.push(fact);
    }
    if (line.kind === 'source') return; // it is about the source itself
    // A story beside a fact does not back it, and neither does a shop.
    const facts = under.filter((fact) => fact.kind === 'fact' && !fact.dropped);
    const sellers = facts.filter((fact) => fact.strength === 'seller');
    const others = facts.filter((fact) => fact.strength !== 'seller');
    const borrowed = others.length && under.length === mark.facts.length && others.every((fact) => fact.strength === 'second-hand') && new Set(others.map(documentOf)).size === 1 ? others[0] : null;
    if (told.has(line)) {
      const { tellers, where } = told.get(line);
      // To rest on that source is not enough: beside another one a sentence needs no name for itself.
      const saysWhose = (words, fact) => isNamed(publisherOf(fact), words) || (fact === borrowed && rules.whose.test(words));
      const isTold = (fact) => tellers.some((teller) => teller.mark?.facts.some((number) => nameOf(number) === documentOf(fact)) && saysWhose(plain(spoken(teller)), fact));
      for (const fact of [borrowed, ...sellers]) if (fact && !isTold(fact)) say(line.at, `${fact.number} is ${fact.strength === 'seller' ? 'of a seller' : 'second-hand and nothing else backs it'}. ${WORDLESS[line.kind]} say whose it is, and ${where}`);
      return;
    }
    const isOpen = (fact) => !isNamed(publisherOf(fact), above.get(line) ?? '');
    const once = line.kind === 'row' ? '. A table can say it once for all its rows: with that name in its head, or in the sentence right before it' : '';
    if (NAMES_SOURCES.has(line.kind) && (borrowed || sellers.length || rules.whose.test(said) || facts.some((fact) => isNamed(publisherOf(fact), said)))) naming.push(line);
    if (borrowed && isOpen(borrowed) && !rules.whose.test(said) && !isNamed(publisherOf(borrowed), said)) {
      say(line.at, `${borrowed.number} is second-hand and nothing else backs it, so the line says whose it is ("${rules.whoseWords} …", or the name of ${publisherOf(borrowed)}): ${quoted(line)}${once}`);
    }
    for (const fact of sellers.filter(isOpen)) if (!isNamed(publisherOf(fact), said)) say(line.at, `${fact.number} is of a seller, so the line names it (${publisherOf(fact).replace(NAME_ENDING, '')}): ${quoted(line)}${once}`);
  });
  if (prefixes.size > 1) say(1, `the marks come from two fact files (${[...prefixes].map((prefix) => `${prefix}-`).join(', ')}): an article rests on one`);
  for (const prefix of prefixes) {
    if (!guide.themes.some((theme) => theme.facts === prefix)) say(1, `no theme has facts that begin with ${prefix}-`);
    else if (prefixes.size === 1 && prefix !== view.theme?.facts) say(1, `the marks are of ${prefix}-, and this article rests on ${factPath(view.theme)}: what it needs from another theme is written down again there`);
  }
  for (const number of factsUnder(lines)) {
    const fact = view.facts.get(number);
    const on = lines.filter((line) => line.mark?.facts.includes(number) && line.kind !== 'source');
    if (fact?.kind === 'not proven' && on.length && !on.some((line) => rules.proof.some((pattern) => pattern.test(plain(spoken(line)))))) say(on[0].at, `${number} is not proven, and no line on it says so ("${rules.proofWords}")`);
  }

  // Its size. What stands in a table or with a picture is there to be looked at, and does not count as words (D210).
  const toSee = new Set(allBlocks(blocks).filter((block) => ['table', 'picture'].includes(block.type)).flatMap(linesOf));
  const words = lines.filter((line) => !BESIDE.has(line.kind) && !toSee.has(line)).reduce((sum, line) => sum + wordsIn(spoken(line)), 0);
  const sections = lines.filter((line) => line.kind === 'heading' && blocks.some((block) => [block, ...(block.type === 'local' ? block.blocks : [])].some((each) => each.level === 2 && each.lines?.includes(line)))).length;
  const links = lines.flatMap((line) => linksIn(line.text)).filter((target) => target === 'app').length;
  if (words > LIMITS.words.most) say(1, `there are ${words} words between the title and the sources, and at most ${LIMITS.words.most}`);
  if (sections > LIMITS.sections.most) say(1, `there are ${sections} sections, and at most ${LIMITS.sections.most}`);
  if (links > LIMITS.linksToApp) say(1, `there are ${links} links to the app in the text, and there may be one: the button follows by itself`);
  if (answer) {
    const count = answer.blocks.flatMap((block) => block.lines ?? []).length;
    const other = answer.blocks.find((block) => block.type !== 'paragraph');
    if (other) say(other.at, `the answer has sentences alone, and here is a ${other.type}`);
    if (count < LIMITS.answer.least || count > LIMITS.answer.most) say(answer.at, `the answer has ${count} sentence${count === 1 ? '' : 's'}, and it has ${LIMITS.answer.least} or ${LIMITS.answer.most}`);
  }

  // One line for every document.
  const used = new Map([...factsUnder(lines.filter((line) => line.kind !== 'source'))].filter((number) => view.facts.has(number)).map((number) => [nameOf(number), number]));
  const named = new Map();
  for (const row of sources?.rows ?? []) {
    if (!view.facts.has(row.key)) continue; // said above
    const name = nameOf(row.key);
    if (named.has(name)) say(row.at, `${row.key} is of the same document as ${named.get(name)}, and a document has one line in sources`);
    else named.set(name, row.key);
    if (!used.has(name)) say(row.at, `${row.key} has a line in sources, and nothing in the text rests on that document`);
  }
  for (const [name, number] of used) if (!named.has(name)) say(sources?.at ?? 1, `${number} has no line in sources that says what its document shows`);

  // Links to other articles.
  for (const line of lines) {
    for (const target of linksIn(line.text)) {
      if (!target.startsWith('guide:')) continue;
      const id = target.slice(6);
      const other = readJson(main ?? files, articlePath(id)) ?? readJson(files, articlePath(id));
      if (id === view.id) say(line.at, `the link ${target} goes to this very article`);
      else if (!other) say(line.at, `the link ${target} goes to an article that is not there`);
      else if (own && other.status !== 'live') say(line.at, `the link ${target} goes to an article that was taken back`);
    }
  }

  if (!own) return reasons;
  if (words < LIMITS.words.least) say(1, `there are ${words} words between the title and the sources, and at least ${LIMITS.words.least}`);
  if (sections < LIMITS.sections.least) say(1, `there are ${sections} sections, and at least ${LIMITS.sections.least}`);
  if (!links) say(1, 'there is no link to the app in the text: [words](app), where the reader can act on it');
  // What can be shown, is shown (D209).
  const visuals = inSections.filter((block) => block.file || block.draws).length;
  if (visuals < LIMITS.visuals) say(1, `there ${visuals === 1 ? 'is 1 picture or table that draws something' : `are ${visuals} pictures or tables that draw something`} in the sections, and at least ${LIMITS.visuals}`);
  const parts = [[]];
  for (const block of inSections) if (block.type === 'heading') parts.push([block]); else parts.at(-1).push(block);
  for (const part of parts) {
    const first = part.findIndex((block) => block.none || isIn3D(block.file ?? ''));
    // In a part for one language and among the questions stands no picture, so a table there needs none.
    for (const table of part.filter((block, index) => block.type === 'table' && blocks.includes(block) && (first < 0 || index < first))) {
      say(table.at, 'this table has nothing in 3D above it in its section: put a picture in 3D there (file: <name>.webp), or say why 3D has nothing to show (none: <why>)');
    }
  }
  if (naming.length > LIMITS.naming) {
    say(naming[LIMITS.naming].at, `there are ${naming.length} sentences that name a source, and at most ${LIMITS.naming} (they begin on line ${[...new Set(naming.map(({ at }) => at))].join(', ')}). What is generally known stands there without a name, with a second source behind it: \`need:\` asks for one. What only one source or one shop says stays when the reader needs it, and goes out otherwise`);
  }
  for (const number of factsUnder(lines)) {
    const fact = view.facts.get(number);
    if (!fact || fact.dropped) continue;
    const { at } = lines.find((line) => line.mark?.facts.includes(number));
    if (fact.read && isDate(fact.read) && daysBetween(fact.read, today) * DAY > LIMITS.fresh) say(at, `${number} was read ${daysBetween(fact.read, today)} days ago, and at most ${LIMITS.fresh / DAY}: \`confirm\` opens it again`);
    if (fact.doubt) say(at, `${number} is in doubt (${fact.doubt.why}): ${fact.doubt.first} goes in its place`);
  }
  return reasons;
}

/** "the Netherlands", "the Netherlands, since 2020": no other country with it. */
const DUTCH_ONLY = /^(?:only\s+)?the netherlands(?:\s+only|,?\s+(?:since|from|until|as of|before|after|in|under|by)\b(?:(?!\band\b)[^,;])*)?$/i;

/** Facts and stories that answer a question of the plan, and that no line uses. */
function checkUse(view, languages, today) {
  const reasons = [];
  const used = factsUnder(languages.flatMap((language) => view.texts[language]?.lines.filter((line) => line.kind !== 'source') ?? []));
  const file = textPath(view.id, languages.at(-1));
  // What holds for the Netherlands alone may stand in the Dutch text only, and that comes later.
  const waits = (fact) => !languages.includes('nl') && DUTCH_ONLY.test(fact.holds ?? '');
  (view.article?.questions ?? []).forEach((question, index) => {
    const facts = answersTo(view, index + 1).filter((fact) => fact.kind !== 'not found' && fact.read && !fact.doubt);
    const open = facts.filter((fact) => !used.has(fact.number));
    if (facts.length && open.length === facts.length && !facts.every(waits)) reasons.push({ file, at: 1, what: `question ${index + 1} ("${question}") has an answer in ${facts.map((fact) => fact.number).join(', ')}, and no line uses it` });
    else for (const fact of open) if (fact.kind === 'not proven' && !waits(fact)) reasons.push({ file, at: 1, what: `${fact.number} is a story without proof (question ${index + 1}), and no line tells it: say that no proof was found` });
  });
  return reasons;
}

/** The facts that say they answer a question of this article, without the dropped ones. */
export const answersTo = (view, question) => [...view.facts.values()].filter((fact) => !fact.dropped && fact.answers?.some((answer) => answer.article === view.id && answer.question === question));

/** What a mark rests on: in which order its facts stand says nothing. */
const marked = (mark) => (mark ? JSON.stringify([mark.app, mark.sum, [...new Set(mark.facts)].sort()]) : '');

/** The second line of a table, as it would be written. */
export const drawnAs = ({ rows, draws }) => `|${rows[0].cells.map((_, column) => draws?.[column]?.text ?? '---').join('|')}|`;

/** The figures that one of two lines has and the other has not. Of a row, and of the names under a picture, cell by cell: under another head a figure says something else. */
function apartIn(nl, en) {
  if (!['row', 'under'].includes(nl.kind)) return figuresApart(spoken(en), spoken(nl));
  const [here, there] = [nl, en].map((line) => line.text.split(' | '));
  const cells = here.map((cell, index) => ({ ...figuresApart(there[index] ?? '', cell), cell: index + 1 }));
  return cells.find((cell) => cell.en.length || cell.nl.length) ?? cells[0];
}

/** Where the Dutch text differs from the English one. */
function checkBeside(view) {
  const file = textPath(view.id, 'nl');
  if (view.differs) {
    const { en, nl } = view.differs;
    const name = (block, language) => (block ? `${block.type} (${language}.md:${block.at})` : 'nothing');
    const keys = (block, language) => block.rows.filter((row) => !view.isLocal(row, language)).map((row) => row.key).join(', ');
    const hasKeys = en?.type === nl?.type && ['scene', 'picture', 'sources'].includes(en?.type);
    const isDrawnOtherwise = en?.type === 'table' && nl?.type === 'table' && drawnAs(en) !== drawnAs(nl);
    const why = hasKeys && keys(en, 'en') !== keys(nl, 'nl') ? `there the rows are ${keys(en, 'en')}, and here ${keys(nl, 'nl')}. A row has the same key in both languages`
      : hasKeys ? 'a row is of another kind, or another file or another number of names is there'
        : isDrawnOtherwise ? `the second line of the table is not the same: there it is ${drawnAs(en)}, and here ${drawnAs(nl)}`
          : en?.type === nl?.type ? 'they have another number of sentences, rows or items' : 'they are not the same';
    return [{ file, at: nl?.at ?? 1, what: `the blocks of both languages are the same, sentence for sentence, and here the English has ${name(en, 'en')} and the Dutch ${name(nl, 'nl')}: ${why}. What only one language has stands in a block "local"` }];
  }
  const reasons = [];
  // What a checker says of a line is kept under its own words, so one Dutch line cannot stand for two English ones.
  const first = new Map();
  for (const line of view.texts.nl.lines) {
    const id = view.idOf(line, 'nl');
    if (!first.has(id)) first.set(id, line);
    else if (view.sumOf(first.get(id), 'nl') !== view.sumOf(line, 'nl')) reasons.push({ file, at: line.at, what: `"${line.text}" stands here twice (also in nl.md:${first.get(id).at}), and the English lines beside the two differ: say each of them as its English line does` });
  }
  for (const [nl, en] of view.beside) {
    const say = (what) => reasons.push({ file, at: nl.at, what });
    if (marked(nl.mark) !== marked(en.mark)) say(`the marks differ from the English line (en.md:${en.at}): [${nl.mark?.text ?? ''}] and [${en.mark?.text ?? ''}]`);
    const apart = apartIn(nl, en);
    if (apart.en.length || apart.nl.length) say(`the figures differ from the English line (en.md:${en.at})${apart.cell ? ` in cell ${apart.cell}` : ''}: ${apart.nl.join(', ') || 'none'} here, and ${apart.en.join(', ') || 'none'} there`);
  }
  return reasons;
}

/**
 * Holds the texts of an article against section 7.
 * @param {{ id: string, files: object, guide: object, today: string, main?: object, own?: boolean, language?: 'en'|'nl', theme?: string }} what
 *   `own` is on the branch of the article itself; `language` looks at one text only; `theme` is the one whose facts its run rests on
 * @returns {{ file: string, at: number, what: string }[]}
 */
export function checkArticle({ id, files, guide, today, main = null, own = false, language = null, theme = null }) {
  const view = readArticle(id, files, guide, { theme });
  if (!view.article) return [{ file: articlePath(id), at: 1, what: 'there is no plan here that can be read' }];
  const languages = language ? [language] : ['en', 'nl'];
  const reasons = [];
  for (const each of languages) {
    if (view.texts[each]) reasons.push(...checkText(view, each, { guide, files, main, today, own }));
    else reasons.push({ file: textPath(id, each), at: 1, what: `there is no ${LANGUAGE_NAMES[each]} text yet` });
  }
  if (!language && view.texts.en && view.texts.nl) reasons.push(...checkBeside(view));
  if (own && view.texts[languages.at(-1)]) reasons.push(...checkUse(view, languages, today));
  return reasons;
}

// ── The plan (section 7) ────────────────────────────────────────────────────

const PLAN = ['theme', 'status', 'address', 'design', 'facts', 'scene', 'questions', 'waits'];
const CONTROLS = ['switch', 'steps', 'moments', 'slider'];
const ADDRESS_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Whether a slider can stand at this value: not to the last digit, because a computer makes 1.8000000000000003 of 1.5 and three times 0.1. */
const isStep = (value, { min, step }) => Math.abs((value - min) / step - Math.round((value - min) / step)) < 1e-6;

/**
 * Holds article.json against section 7.
 * @param {{ id: string, article: object|null, guide: object, library: object|null, taken: { en: string[], nl: string[] }, before?: string[], asked?: number }} what
 *   `library` is null where the app may not hold an article back; `before` are the questions as they stood; `asked` is how many of them came up on the way
 */
export function checkPlan({ id, article, guide, library, taken, before = [], asked = 0 }) {
  const file = articlePath(id);
  const reasons = [];
  const say = (what) => reasons.push({ file, at: 1, what });
  if (!article || typeof article !== 'object') { say('it is not there, or it is no JSON'); return reasons; }
  if (!ADDRESS_NAME.test(id) || /-\d+$/.test(id) || /^(?:recheck|withdraw)-/.test(id)) say(`"${id}" cannot be the name of an article: small letters and hyphens, no number at its end`);
  for (const key of Object.keys(article)) if (!PLAN.includes(key)) say(`"${key}" is no part of a plan: it has ${PLAN.join(', ')}`);
  if (!guide.themes.some((theme) => theme.id === article.theme)) say(`the theme is one of ${guide.themes.map((theme) => theme.id).join(', ')}, not "${article.theme}"`);
  if (!['live', 'withdrawn'].includes(article.status)) say(`the status is live or withdrawn, not "${article.status}"`);
  for (const language of ['en', 'nl']) {
    const address = article.address?.[language];
    if (!ADDRESS_NAME.test(address ?? '')) say(`the ${LANGUAGE_NAMES[language]} address is made of small letters, figures and hyphens, not "${address}"`);
    else if (taken[language].includes(address)) say(`the address "${address}" is taken by another article`);
    else if (guide.themes.some((theme) => theme[language].address === address)) say(`the address "${address}" is kept for the page of a theme`);
    else if (guide.how[language] === address) say(`the address "${address}" is that of the page on how the articles are made`);
  }
  if (library && !library.designs.designs.some((design) => design.id === article.design)) say(`the app has no starting design "${article.design}": it has ${library.designs.designs.map((design) => design.id).join(', ')}`);
  if (!Array.isArray(article.facts)) say('"facts" is the list of the info notes in the app that link here, or []');
  else if (library) for (const name of article.facts) if (!library.facts.some((fact) => fact.id === name)) say(`the app has no info note "${name}" (library/facts.json)`);
  if (article.scene !== undefined) {
    const { control, ...rest } = article.scene ?? {};
    if (!CONTROLS.includes(control)) say(`the control of the scene is one of ${CONTROLS.join(', ')}, not "${control}"`);
    if (control === 'slider') {
      const missing = ['min', 'max', 'step', 'start'].filter((key) => typeof rest[key] !== 'number');
      if (missing.length) say(`a slider has ${missing.join(' and ')} as a number too`);
      else if (!(rest.min < rest.max && rest.step > 0 && rest.start >= rest.min && rest.start <= rest.max)) say('the slider runs from min to max, and start lies between them');
      else {
        for (const value of new Set([rest.start, rest.max])) if (!isStep(value, rest)) say(`${value} lies between two steps of the slider, which has them every ${rest.step} from ${rest.min}: nobody can put it there`);
        const steps = Math.round((rest.max - rest.min) / rest.step);
        if (steps > LIMITS.steps) say(`the slider has ${steps} steps, and at most ${LIMITS.steps}`);
      }
    }
  }
  const { questions } = article;
  if (!Array.isArray(questions) || questions.some((question) => typeof question !== 'string' || !question.trim())) say('"questions" is a list of what the reader wants to know');
  else {
    const most = Math.max(LIMITS.questions.most, before.length) + asked + (before.length ? 1 : 0);
    if (questions.length < LIMITS.questions.least) say(`there are ${questions.length} questions, and at least ${LIMITS.questions.least}`);
    if (!before.length && questions.length > most) say(`there are ${questions.length} questions, and at most ${most}`);
    if (new Set(questions.map((question) => question.trim().toLowerCase())).size < questions.length) say('a question stands there twice');
    before.forEach((question, index) => { if (questions[index] !== question) say(`question ${index + 1} was "${question}": the facts name the questions by their number, so new ones come at the end`); });
  }
  if (article.waits !== undefined) {
    const entries = Object.entries(article.waits ?? {});
    if (!entries.every(([step, whom]) => /^(?:[2-9]|1[01])$/.test(step) && typeof whom === 'string' && whom.trim())) say('"waits" names a step from 2 to 11, and for whom the run stands still before it');
  }
  return reasons;
}

// ── Everything ──────────────────────────────────────────────────────────────

/** What is wrong with the two texts of "How we make these articles" (section 8). */
const checkHow = (files) => ['en', 'nl'].flatMap((language) => {
  const text = readHow(files, language);
  const reasons = !text ? [{ at: 1, what: 'it is not there' }] : [
    ...text.problems,
    ...['title', 'description'].filter((key) => !text[key]).map((key) => ({ at: 1, what: `there is no ${key}` })),
    ...text.lines.flatMap((line) => linksIn(line.text).filter((target) => target.startsWith('guide:') && !files.exists(articlePath(target.slice(6)))).map((target) => ({ at: line.at, what: `the link ${target} goes to an article that is not there` }))),
  ];
  return reasons.map((reason) => ({ file: howPath(language), ...reason }));
});

/**
 * Holds everything that is in the hands of no run: every fact file, every plan, the texts of the live articles, and
 * those of "How we make these articles". The texts of an article that was taken back may rest on a fact that has fallen.
 * @param {{ files: object, guide: object, today: string }} what
 */
export function checkAll({ files, guide, today }) {
  const plans = plansIn(files);
  const themes = guide.themes.filter((theme) => files.exists(factPath(theme)));
  return [
    ...themes.flatMap((theme) => checkFacts({ source: files.read(factPath(theme)), theme, today })),
    ...plans.flatMap(({ id, article }) => {
      const others = plans.filter((other) => other.id !== id);
      const taken = Object.fromEntries(['en', 'nl'].map((language) => [language, others.map((other) => other.article?.address?.[language])]));
      // Which of the questions came up on the way only its run knows, and that has counted them.
      return [...checkPlan({ id, article, guide, library: null, taken, asked: Infinity }), ...(article && article.status !== 'withdrawn' ? checkArticle({ id, files, guide, today }) : [])];
    }),
    ...checkHow(files),
  ];
}

export const readable = ({ file, at, what }) => `${file}:${at}: ${what}`;
