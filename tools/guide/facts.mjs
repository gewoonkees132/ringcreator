// Reads and writes the facts of the Ring guide: docs/research/guide/<theme>.md (docs/design/ring-guide.md,
// section 6). One heading is one fact, and every line under it is a field.

/** The fields of a fact, in the order in which they stand. The tool writes a field in its place. */
export const FIELDS = ['Words', 'Source', 'Link', 'Opens at', 'Holds for', 'Strength', 'Searched', 'Read', 'Answers', 'Doubt', 'Failed', 'Dropped'];

const HEADING = /^## ([A-Z]{2}-\d+) · (.*)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const isDate = (text) => DATE.test(text) && new Date(`${text}T00:00:00Z`).toISOString().slice(0, 10) === text;

/** The day it is on this computer, as the facts write it. */
export const dayOf = (now) => new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

export const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

const unquote = (text) => text.replace(/^["“”„]([\s\S]*)["“”]$/, '$1');

/** `gold 1, 2, measure 3`: which questions of which articles a fact answers. Null when it cannot be read. */
function readAnswers(text) {
  const answers = [];
  let article = null;
  for (const part of text.split(',').map((piece) => piece.trim())) {
    const match = part.match(/^(?:([a-z][a-z0-9-]*)\s+)?(\d+)$/);
    if (!match || !(match[1] ?? article)) return null;
    article = match[1] ?? article;
    answers.push({ article, question: Number(match[2]) });
  }
  return answers;
}

/** `<address> · <what was looked for> · opened`: the last part is the tool's. */
function readPlace(text) {
  const parts = text.split(' · ').map((part) => part.trim());
  const state = parts.at(-1).match(/^(opened|did not open)\b/)?.[1];
  return { address: parts[0], note: parts.slice(1, state ? -1 : undefined).join(' · '), opened: state ? state === 'opened' : null };
}

/** `<something>, <why>`: a doubt or a date with its reason. */
function readReason(text) {
  const comma = text.indexOf(',');
  return comma < 0 ? { first: text.trim(), why: '' } : { first: text.slice(0, comma).trim(), why: text.slice(comma + 1).trim() };
}

/**
 * Reads a fact file.
 * @param {string} source
 * @returns {{ facts: object[], problems: { at: number, what: string }[] }} what cannot be read is a problem with its line
 */
export function readFacts(source) {
  const raw = linesOf(source);
  const facts = [];
  const problems = [];
  let fact = null;
  let field = null;
  raw.forEach((content, index) => {
    const at = index + 1;
    if (content.startsWith('#')) {
      field = null;
      const head = content.match(HEADING);
      if (head) {
        const kind = head[2].match(/^(Not proven|Not found): /)?.[1].toLowerCase() ?? 'fact';
        fact = { number: head[1], kind, statement: head[2].replace(/^(?:Not proven|Not found): /, '').trim(), at, fields: {}, searched: [] };
        facts.push(fact);
      } else if (!/^# /.test(content) || fact) {
        fact = null;
        problems.push({ at, what: `a fact begins with "## ME-1 · what it says", not with "${content.slice(0, 60)}"` });
      }
      return;
    }
    if (!fact || !content.trim()) { field = null; return; }
    const line = content.match(/^- ([A-Z][A-Za-z ]*):\s*(.*)$/);
    const place = content.match(/^\s+- (.*)$/);
    if (line) {
      field = line[1];
      if (!FIELDS.includes(field)) problems.push({ at, what: `${fact.number} has a line "${field}", which no fact has` });
      if (field in fact.fields) problems.push({ at, what: `${fact.number} has "${field}" twice` });
      fact.fields[field] = line[2].trim();
      if (field === 'Searched' && line[2].trim()) fact.searched.push(readPlace(line[2]));
    } else if (place && field === 'Searched') {
      fact.searched.push(readPlace(place[1]));
    } else if (/^\s+\S/.test(content) && field) {
      fact.fields[field] += ` ${content.trim()}`; // a long line that goes on
    } else {
      problems.push({ at, what: `${fact.number}: "${content.slice(0, 60)}" is no line of a fact` });
    }
  });
  for (const each of facts) {
    const { fields } = each;
    const reason = (name) => (name in fields ? readReason(fields[name]) : null);
    Object.assign(each, {
      words: 'Words' in fields ? unquote(fields.Words) : null,
      source: fields.Source ?? null,
      link: fields.Link ?? null,
      opens: fields['Opens at'] ?? null,
      holds: fields['Holds for'] ?? null,
      strength: fields.Strength?.split(',')[0].trim() ?? null,
      strengthLine: fields.Strength ?? null,
      read: fields.Read ?? null,
      answers: 'Answers' in fields ? readAnswers(fields.Answers) : [],
      doubt: reason('Doubt'),
      failed: fields.Failed ?? null,
      dropped: reason('Dropped'),
    });
  }
  return { facts, problems };
}

/** Whether one of these articles asked for something that was not found. It stands under no line of theirs, and they need it all the same (section 6). */
export const isUnfoundFor = (fact, articles) => fact.kind === 'not found' && !fact.dropped && Boolean(fact.answers?.some(({ article }) => articles.includes(article)));

/** The address that a script opens for a fact: the open copy where there is one. */
export const addressOf = (fact) => fact.opens ?? fact.link;

/** An address without the place in the page, and without what only says how it is reached: http or https, with or without www. */
export const pageOf = (address) => address.replace(/^https?:\/\/(?:www\.)?/i, '').replace(/#.*$/, '').replace(/\/$/, '');

/** The document a fact comes from. */
export const documentOf = (fact) => pageOf(fact.link ?? '');

/** Who publishes the source: what stands behind the last dot of `Source`. */
export const publisherOf = (fact) => (fact.source ?? '').split(' · ').at(-1).trim();

export const themeOfNumber = (number, guide) => guide.themes.find((theme) => theme.facts === number.slice(0, 2)) ?? null;
export const factPath = (theme) => `docs/research/guide/${theme.id ?? theme}.md`;

const linesOf = (source) => source.replace(/\r\n?/g, '\n').split('\n');

/** The lines of one fact in the file: from its heading up to the next one. */
function placeOf(raw, number) {
  const start = raw.findIndex((content) => content.match(HEADING)?.[1] === number);
  if (start < 0) return null;
  let end = raw.findIndex((content, index) => index > start && content.startsWith('#'));
  if (end < 0) end = raw.length;
  while (end > start + 1 && !raw[end - 1].trim()) end -= 1;
  return { start, end };
}

/** Sets a field of a fact, or takes it out when the value is null. The rest of the file stays as it is. */
export function setField(source, number, name, value) {
  const raw = linesOf(source);
  const place = placeOf(raw, number);
  if (!place) throw new Error(`There is no fact ${number}`);
  const nameAt = (index) => raw[index].match(/^- ([A-Z][A-Za-z ]*):/)?.[1];
  let from = -1;
  for (let index = place.start + 1; index < place.end; index += 1) if (nameAt(index) === name) from = index;
  if (from >= 0) {
    let to = from + 1;
    while (to < place.end && !nameAt(to)) to += 1;
    raw.splice(from, to - from, ...(value === null ? [] : [`- ${name}: ${value}`]));
  } else if (value !== null) {
    // Behind the last field that comes before it.
    let to = place.start + 1;
    for (let index = place.start + 1; index < place.end; index += 1) {
      const other = nameAt(index);
      if (other === undefined || FIELDS.indexOf(other) < FIELDS.indexOf(name)) to = index + 1;
    }
    raw.splice(to, 0, `- ${name}: ${value}`);
  }
  return raw.join('\n');
}

/** Notes of the places that were searched whether each of them opened: `{ address, note, opened, why }`. */
export function setSearched(source, number, places) {
  const raw = linesOf(source);
  const { start, end } = placeOf(raw, number);
  const from = raw.findIndex((content, index) => index > start && index < end && /^- Searched:/.test(content));
  let to = from + 1;
  while (to < end && !/^- /.test(raw[to])) to += 1;
  const lines = places.map(({ address, note, opened, why }) => `  - ${[address, note, opened ? 'opened' : `did not open${why ? ` (${why})` : ''}`].filter(Boolean).join(' · ')}`);
  raw.splice(from, to - from, '- Searched:', ...lines);
  return raw.join('\n');
}

/** The first number of a theme that no fact has. */
export function nextNumber(facts, prefix) {
  const used = facts.filter((fact) => fact.number.startsWith(`${prefix}-`)).map((fact) => Number(fact.number.slice(3)));
  return `${prefix}-${Math.max(0, ...used) + 1}`;
}
