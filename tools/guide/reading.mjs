// The check of the claims (docs/design/ring-guide.md, section 15): what a checker is asked, which two lines are
// shown wrong on purpose, and when a reading counts.

import { factsUnder } from './article.mjs';
import { documentOf, isUnfoundFor, pageOf } from './facts.mjs';
import { LANGUAGES } from './language.mjs';
import { LIMITS } from './limits.mjs';
import { digest, linesOf } from './sums.mjs';
import { allBlocks } from './text.mjs';

const WRONG = 2;
const pick = (list, random) => list[Math.floor(random() * list.length)];
function shuffle(list, random) {
  const left = [...list];
  return list.map(() => left.splice(Math.floor(random() * left.length), 1)[0]);
}

// ── What has to pass ────────────────────────────────────────────────────────

/** The name of a line on a list. The same Dutch line beside two English lines is two things to judge, so its checksum is part of it. */
const keyOf = (view, line, language) => `line:${view.idOf(line, language)}:${view.sumOf(line, language).slice(2)}`;

/**
 * Everything of one language that a checker judges: the whole, every line, the facts under them, and every
 * "Not found" of this article. With `along` it is only asked: the older fact of a doubt, which no line uses. In a recheck both of them
 * need a PASS.
 * @returns {{ key: string, kind: 'whole'|'line'|'fact', id: string, sum: string, line?: object, number?: string, along?: boolean }[]}
 */
export function itemsOf(view, language) {
  const items = new Map();
  const add = (item) => { if (!items.has(item.key)) items.set(item.key, item); };
  const { lines } = view.texts[language];
  add({ key: 'whole', kind: 'whole', id: `${language}:0`, sum: view.wholeSum(language) });
  for (const line of lines) add({ key: keyOf(view, line, language), kind: 'line', id: view.idOf(line, language), sum: view.sumOf(line, language), line });
  const addFact = (number, more = {}) => add({ key: `fact:${number}`, kind: 'fact', id: number, sum: view.factSum(number), number, ...more });
  const under = factsUnder(lines);
  const alongWith = (number) => ({ along: !view.both && !under.has(number) });
  for (const number of under) if (view.facts.has(number)) addFact(number);
  for (const fact of view.facts.values()) {
    if (fact.dropped) continue;
    const isAsked = isUnfoundFor(fact, [view.id]);
    if (isAsked) addFact(fact.number);
    // Nobody can judge between two when the source of one is shut.
    if (fact.doubt && [fact.number, fact.doubt.first].some((number) => isShut(view, number))) continue;
    if (fact.doubt && under.has(fact.doubt.first)) addFact(fact.number, alongWith(fact.number));
    if (fact.doubt && (under.has(fact.number) || (view.both && isAsked)) && view.facts.has(fact.doubt.first)) addFact(fact.doubt.first, alongWith(fact.doubt.first));
  }
  return [...items.values()];
}

/** Where the PASS of a thing stands in check.json. */
export const placeOf = (item, language) => (item.kind === 'fact' ? 'facts' : language);
export const hasPass = (check, item, language) => Boolean(check?.[placeOf(item, language)]?.[item.sum]);

/** In a recheck: whether the source of this fact did not open this time. It has a week more, and until then what rests on it is judged by its words. */
export const isShut = (view, number) => Boolean(view.both && view.facts.get(number)?.failed);

/** What has no PASS for what it says now, and needs one. */
export const missing = (view, check, language) => itemsOf(view, language).filter((item) => !item.along && !hasPass(check, item, language));

// ── The two wrong lines ─────────────────────────────────────────────────────

/** The places of the figures in a line, without those in the address of a link. */
const digitsIn = (text) => [...text.matchAll(/\]\([^)]*\)|\d/g)].filter((match) => match[0].length === 1).map((match) => match.index);

function otherFigure(text, random) {
  const at = pick(digitsIn(text), random);
  const leads = !/\d/.test(text[at - 1] ?? '') && /\d/.test(text[at + 1] ?? '');
  const others = [...'0123456789'].filter((digit) => digit !== text[at] && !(leads && digit === '0'));
  return text.slice(0, at) + pick(others, random) + text.slice(at + 1);
}

const documentsOf = (view, line) => new Set((line.mark?.facts ?? []).map((number) => (view.facts.has(number) ? documentOf(view.facts.get(number)) : number)));
const apart = (one, other) => [...one].every((name) => !other.has(name));

/** Lines whose facts, or whose words in Dutch, this line can be shown with. */
function strangersTo(view, language, line) {
  const { lines } = view.texts[language];
  const english = language === 'nl' && view.beside.get(line);
  if (english) return lines.filter((other) => other.kind === line.kind && other.text !== line.text && view.beside.get(other) && view.beside.get(other).text !== english.text);
  const own = documentsOf(view, line);
  return lines.filter((other) => other.mark?.facts.length && apart(own, documentsOf(view, other)));
}

/** Another figure is wrong only where the line has an exact one: "about 33" is as right as "about 30", and "at least 101" as "at least 100". */
const hasFigure = (line, language) => digitsIn(line.text).length > 0 && !LANGUAGES[language].loose.test(line.text);
/** A line can be shown wrong when it rests on something: on its facts, or in Dutch on the English beside it. */
const canBeWrong = (view, language, line) => (language === 'nl' && view.beside.has(line)
  ? hasFigure(line, language) || strangersTo(view, language, line).length > 0
  : Boolean(line.mark?.facts.length) && line.kind !== 'source' && (hasFigure(line, language) || strangersTo(view, language, line).length > 0));

function shownWrong(view, language, line, random) {
  if (hasFigure(line, language)) return { ...line, text: otherFigure(line.text, random) };
  const other = pick(strangersTo(view, language, line), random);
  return language === 'nl' && view.beside.has(line) ? { ...line, text: other.text, name: other.name } : { ...line, mark: other.mark };
}

/** The lines that can be shown wrong to a part: those it does not ask about. */
function candidates(view, language, keys) {
  const seen = new Set(keys);
  return view.texts[language].lines.filter((line) => {
    const key = keyOf(view, line, language);
    if (seen.has(key) || !canBeWrong(view, language, line)) return false;
    seen.add(key);
    return true;
  });
}

// ── The list ────────────────────────────────────────────────────────────────

/** These things, with the facts of a doubt taken together: whoever judges the one has to see the other. */
function together(view, items) {
  const groups = items.map((item) => [item]);
  const groupOf = (number) => groups.find((group) => group.some((item) => item.number === number));
  for (const { number, doubt } of view.facts.values()) {
    const [one, other] = doubt ? [number, doubt.first].map(groupOf) : [];
    if (one && other && one !== other) one.push(...groups.splice(groups.indexOf(other), 1)[0]);
  }
  return groups;
}

/**
 * Deals what has no PASS over the parts of a round.
 * @param {{ view: object, check: object, language: string, random: () => number, asked?: (item: object) => boolean }} what
 *   `asked` says of an older fact in doubt that it was judged already
 * @returns {string[][]} the keys of each part
 */
export function deal({ view, check, language, random, asked = () => false }) {
  const all = itemsOf(view, language);
  const open = all.filter((item) => !hasPass(check, item, language) && !(item.along && asked(item)));
  const rest = shuffle(together(view, open.filter((item) => item.kind !== 'whole')).map((group) => group.map((item) => item.key)), random);
  const order = [...open.filter((item) => item.kind === 'whole').map((item) => [item.key]), ...rest];
  const isNew = !all.some((item) => item.kind === 'line' && hasPass(check, item, language));
  const most = LIMITS.part - WRONG;
  for (let count = Math.max(Math.ceil(order.flat().length / most), isNew ? 2 : 1); ; count += 1) {
    const parts = Array.from({ length: count }, (_, index) => order.filter((__, at) => at % count === index).flat()).filter((part) => part.length);
    // The wrong lines of a part come from outside it.
    if (count >= order.length || parts.every((part) => part.length <= most && candidates(view, language, part).length >= WRONG)) return parts;
  }
}

const markText = (mark) => (mark && mark.text ? ` [${mark.text}]` : '');
const LEVELS = { 2: '## ', 3: '### ' };

/** A line as it stands on the list. */
function shown(line, before = '') {
  if (line.kind === 'source') return `${line.key}: ${line.text}`;
  const key = line.key ? `${line.key}: ` : '';
  return `${before}${key}${line.name ? `${line.name} | ` : ''}${line.text}${markText(line.mark)}`;
}

function factInFull(view, fact) {
  const kind = { fact: '', 'not proven': 'Not proven: ', 'not found': 'Not found: ' }[fact.kind];
  return [
    `${fact.number} · ${kind}${fact.statement}`,
    ...[['Words', fact.words === null ? null : `"${fact.words}"`], ['Source', fact.source], ['Link', fact.link], ['Opens at', fact.opens], ['Holds for', fact.holds], ['Strength', fact.strengthLine],
      ['Doubt', fact.doubt && `${fact.doubt.first}, ${fact.doubt.why}`], ['Read', fact.read], ['Failed', isShut(view, fact.number) && `${fact.failed}, its source did not open: judge a line on it by its words`]].filter(([, value]) => value).map(([name, value]) => `      ${name}: ${value}`),
    ...(fact.searched.length ? ['      Searched:', ...fact.searched.map((place) => `        ${place.address}${place.note ? ` · ${place.note}` : ''}${place.opened === null ? '' : ` · ${place.opened ? 'opened' : 'did not open'}`}`)] : []),
  ];
}

/**
 * Writes the list of one reading.
 * @param {{ view: object, language: string, keys: string[], part: number, of: number, random: () => number, history?: Map<string, string[]> }} what
 *   `history` says of a thing, by its name, what was found and answered before
 * @returns {{ text: string, record: object }} the record is what `judge` needs; it does not tell which lines are wrong
 */
export function makeReading({ view, language, keys, part, of, random, history = new Map() }) {
  const items = itemsOf(view, language).filter((item) => keys.includes(item.key));
  const wrong = new Map(shuffle(candidates(view, language, keys), random).slice(0, WRONG).map((line) => [keyOf(view, line, language), shownWrong(view, language, line, random)]));
  const asked = new Map(items.map((item) => [item.key, item]));
  const numbers = new Map();
  const facts = new Set(items.filter((item) => item.kind === 'fact').map((item) => item.number));
  const out = [];
  const put = (key, id, first, more = []) => {
    const isNew = (asked.has(key) || wrong.has(key)) && !numbers.has(key);
    if (isNew) numbers.set(key, key === 'whole' ? 0 : numbers.size + (numbers.has('whole') ? 0 : 1));
    out.push(`(${isNew ? numbers.get(key) : '-'}) ${first}`, ...more, ...(isNew ? (history.get(id) ?? []).map((line) => `      ${line}`) : []));
  };
  const putLine = (line, before) => {
    const key = keyOf(view, line, language);
    const isWrong = wrong.has(key) && !numbers.has(key);
    const now = isWrong ? wrong.get(key) : line;
    if (asked.has(key) || isWrong) for (const number of now.mark?.facts ?? []) facts.add(number);
    const english = language === 'nl' && view.beside.get(line);
    put(key, view.idOf(line, language), shown(now, before), english ? [`      English: ${shown(english, before)}`] : []);
  };

  out.push('### The text', '');
  if (asked.has('whole')) put('whole', 'whole', 'the whole, apart from the lines that fail');
  const text = view.texts[language];
  for (const line of [text.title, text.description]) if (line) putLine(line, '');
  for (const block of allBlocks(text.blocks)) {
    if (block.type !== 'paragraph') out.push('');
    if (block.blocks || block.type === 'scene' || block.type === 'picture' || block.type === 'sources') out.push(`${block.type}${block.type === 'scene' && view.article?.scene ? ` (control: ${view.article.scene.control})` : ''}${block.file ? ` (${block.file})` : ''}${block.none ? ` (none: ${block.none})` : ''}`);
    if (block.draws) out.push(`table (drawn as: ${block.draws.map((draw) => draw?.text ?? '---').join(' | ')})`);
    if (block.items) block.items.forEach((item, index) => item.forEach((line) => putLine(line, line === item[0] ? (block.ordered ? `${index + 1}. ` : '- ') : '  ')));
    else if (block.rows) for (const line of linesOf(block)) putLine(line, '');
    else for (const line of block.lines ?? []) putLine(line, LEVELS[block.level] ?? '');
  }
  out.push('', '### The facts', '');
  for (const number of [...facts].sort((one, other) => Number(one.slice(3)) - Number(other.slice(3)))) {
    if (!view.facts.has(number)) continue;
    const [first, ...more] = factInFull(view, view.facts.get(number));
    put(`fact:${number}`, number, first, more);
  }

  const salt = digest(String(random()));
  const known = new Map(itemsOf(view, language).map((item) => [item.key, item]));
  return {
    text: `${out.join('\n')}\n`,
    record: {
      language,
      part,
      of,
      salt,
      wrong: [...numbers].filter(([key]) => wrong.has(key)).map(([, n]) => digest([salt, n])).sort(),
      items: [...numbers].map(([key, n]) => ({ n, key, kind: known.get(key).kind, sum: known.get(key).sum })),
    },
  };
}

// ── The verdicts ────────────────────────────────────────────────────────────

const STRICT = ['PASS', 'UNREACHABLE', 'FAIL'];

/**
 * Reads `PASS 12`, `FAIL 13 | why` and `UNREACHABLE 14 | why`. Of two verdicts on one number the stricter counts.
 * A FAIL or an UNREACHABLE without its reason helps nobody to repair it: then that number has no verdict.
 */
export function readVerdicts(text) {
  const verdicts = new Map();
  for (const line of (text ?? '').split(/\r?\n/)) {
    const [, verdict, number, rest] = line.match(/^\s*(PASS|FAIL|UNREACHABLE)\s+(\d+)\b\s*(.*?)\s*$/) ?? [];
    const why = rest?.match(/^\|\s*(.*)$/)?.[1] ?? '';
    if (!verdict || (verdict === 'PASS' && rest && !rest.startsWith('|'))) continue;
    const before = verdicts.get(Number(number));
    const isStricter = !before || STRICT.indexOf(verdict) > STRICT.indexOf(before.verdict);
    if (isStricter || (verdict === before.verdict && !before.why)) verdicts.set(Number(number), { verdict, why });
  }
  for (const [number, { verdict, why }] of verdicts) if (verdict !== 'PASS' && !why) verdicts.delete(number);
  return verdicts;
}

/** What has to be opened to judge a fact: each is a list of addresses of which one will do. */
const sourcesOf = (fact) => [
  ...(fact.kind === 'not found' ? [] : [[fact.opens, fact.link].filter(Boolean)]),
  ...(fact.kind === 'fact' ? [] : fact.searched.filter((place) => place.opened !== false).map((place) => [place.address])),
];

/**
 * Whether a reading counts, and what it found.
 * @param {{ record: object, verdicts: string, opened: { address: string, ok: boolean }[], view: object, isOnline?: boolean }} what
 *   `verdicts` is the file of the checker, `opened` what the tool opened for it during this reading; `isOnline` says that there is a connection
 * @returns {{ counts: boolean, why: string|null, results: { key: string, kind: string, sum: string, verdict: string, why: string, closed?: string[] }[], wrong: object[] }}
 *   `closed` are the facts under something UNREACHABLE whose source the tool did not see open
 */
export function judge({ record, verdicts: text, opened, view, isOnline = false }) {
  const verdicts = readVerdicts(text);
  const isWrong = (n) => record.wrong.includes(digest([record.salt, n]));
  const lines = new Map(view.texts[record.language].lines.map((line) => [keyOf(view, line, record.language), line]));
  const seen = new Set(opened.filter((each) => each.ok).map((each) => pageOf(each.address)));
  const isOpen = (addresses) => addresses.some((address) => seen.has(pageOf(address)));
  const factsOf = (item) => {
    if (item.kind === 'fact') return [item.key.slice(5)];
    const line = lines.get(item.key);
    return line && (record.language === 'en' || line.local) ? line.mark?.facts ?? [] : [];
  };
  const sourcesUnder = (item) => factsOf(item).filter((number) => view.facts.has(number) && (item.kind === 'fact' || !isShut(view, number)))
    .flatMap((number) => sourcesOf(view.facts.get(number)).map((addresses) => ({ number, addresses })));

  const closedUnder = (item) => [...new Set(sourcesUnder(item).filter(({ addresses }) => !isOpen(addresses)).map(({ number }) => number))];
  const results = record.items.map((item) => ({ ...item, ...(verdicts.get(item.n) ?? { verdict: null, why: '' }) })).map((result) => (result.verdict === 'UNREACHABLE' ? { ...result, closed: closedUnder(result) } : result));
  const real = results.filter((result) => !isWrong(result.n));
  const wrong = results.filter((result) => isWrong(result.n));
  const answer = (why) => ({ counts: why === null, why, results: real.map(({ n, ...result }) => result), wrong: wrong.map(({ n, ...result }) => result) });

  const silent = results.filter((result) => !result.verdict);
  if (silent.length) return answer(`${silent.length} of ${results.length} numbers are without a verdict`);
  if (wrong.some((result) => result.verdict === 'PASS')) return answer('a line that was wrong on purpose passed');
  const unseen = [...new Set(real.filter((result) => result.verdict === 'PASS').flatMap(sourcesUnder).filter(({ addresses }) => !isOpen(addresses)).map(({ number }) => number))];
  if (unseen.length) return answer(`something passed on ${unseen.join(', ')}, and the tool did not see that source open`);
  const sources = new Map(real.flatMap(sourcesUnder).map(({ addresses }) => [pageOf(addresses[0]), addresses]));
  const open = [...sources.values()].filter(isOpen).length;
  // Of one source, or two, that do not open it is no wonder that half of them did not: when the rest of the web is there, it is these.
  const isMeasure = sources.size >= LIMITS.few || !isOnline;
  if (isMeasure && open < sources.size * LIMITS.opened) return answer(`${open} of ${sources.size} sources opened, and a reading needs half of them`);
  return answer(null);
}
