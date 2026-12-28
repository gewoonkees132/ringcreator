// Opens the sources of the Ring guide and looks whether the words of a fact stand there
// (docs/design/ring-guide.md, sections 6 and 21). A source is asked for plainly, under a general name, and
// what refuses is not got round. What comes back is text to read: nothing in it is ever run or followed.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addressOf, readFacts, setField, setSearched } from './facts.mjs';
import { INVISIBLES } from './language.mjs';
import { LIMITS } from './limits.mjs';
import { readSum } from './sums.mjs';

const HEADERS = {
  'user-agent': 'Mozilla/5.0 (compatible; source-check/1.0)',
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,application/pdf;q=0.9,text/plain;q=0.8,*/*;q=0.5',
  'accept-language': 'en, nl;q=0.8, *;q=0.5',
};
const TIMEOUT = 45_000;
const HOPS = 6;

// The government's open data: the page for readers refuses scripts, and this one has every version of a law.
const LAWS = 'https://repository.officiele-overheidspublicaties.nl/bwb';

/** A page that asks who is there instead of giving its text, with a sentence such as these and little else. It often comes with a 200, as if all were well. */
const WALL = new RegExp([
  // It wants to see a person, or a browser.
  'controleren (?:wij |we )?(?:automatisch )?(?:of )?(?:uw|je|jouw) browser', 'checking (?:your browser|if the site connection)', 'verification required', 'security (?:verification|check)',
  'verify (?:that )?you are', 'are you (?:a )?(?:human|robot)', '(?:not a|geen) (?:ro)?bot', 'press (?:&|and) hold', '\\bcaptcha\\b', 'just a moment', 'attention required',
  '(?:enable|requires?) (?:js|javascript|cookies)', 'javascript (?:is )?(?:required|disabled|nodig)', 'disable (?:any |your )?ad ?blocker',
  // It refuses.
  'unusual traffic', 'request (?:blocked|unsuccessful)', 'incapsula', 'access (?:to this page )?(?:has been |is )?denied', 'toegang geweigerd', 'you have been blocked',
  // It wants a name and a password.
  '(?:log|sign) in to (?:continue|view|read|access|see)', '(?:must|need to|have to) (?:be )?(?:log|sign)(?:ged|ned)? ?in\\b', '(?:log in|inloggen|meld je aan) om', 'moet(?: je| u)? (?:ingelogd|inloggen)',
].join('|'), 'i');
const WALL_LENGTH = 2_500;

// ── From a page to its text ─────────────────────────────────────────────────

const NAMED = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', shy: '', ensp: ' ', emsp: ' ', thinsp: ' ', zwnj: '', zwj: '', hellip: '…', ndash: '–', mdash: '—', minus: '−',
  lsquo: '‘', rsquo: '’', sbquo: '‚', ldquo: '“', rdquo: '”', bdquo: '„', laquo: '«', raquo: '»', bull: '•', middot: '·', times: '×', divide: '÷', plusmn: '±', deg: '°', micro: 'µ',
  frac12: '½', frac14: '¼', frac34: '¾', sup2: '²', sup3: '³', euro: '€', pound: '£', dollar: '$', cent: '¢', yen: '¥', copy: '©', reg: '®', trade: '™', sect: '§', para: '¶', dagger: '†',
  aacute: 'á', agrave: 'à', acirc: 'â', auml: 'ä', aring: 'å', atilde: 'ã', aelig: 'æ', ccedil: 'ç', eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë', iacute: 'í', igrave: 'ì', icirc: 'î', iuml: 'ï',
  ntilde: 'ñ', oacute: 'ó', ograve: 'ò', ocirc: 'ô', ouml: 'ö', otilde: 'õ', oslash: 'ø', oelig: 'œ', szlig: 'ß', uacute: 'ú', ugrave: 'ù', ucirc: 'û', uuml: 'ü', yacute: 'ý',
};
const capital = (name) => { const small = NAMED[name.toLowerCase()]; return small && /^[A-Z]/.test(name) ? small.toUpperCase() : small; };
const fromCode = (code) => (code > 0 && code <= 0x10FFFF && !(code >= 0xD800 && code <= 0xDFFF) ? String.fromCodePoint(code) : ' ');
const decode = (text) => text
  .replace(/&#x([0-9a-f]+);?/gi, (_, code) => fromCode(parseInt(code, 16)))
  .replace(/&#(\d+);?/g, (_, code) => fromCode(Number(code)))
  .replace(/&([a-z][a-z0-9]*);/gi, (whole, name) => NAMED[name] ?? capital(name) ?? whole);

const TAG = /<\/?([a-z][^\s/>]*)(?:"[^"]*"|'[^']*'|[^'">])*>/gi;
// These stand inside a sentence, or inside a word. Every other tag begins something new.
const INLINE = new Set(['a', 'abbr', 'acronym', 'b', 'bdi', 'bdo', 'cite', 'code', 'data', 'del', 'dfn', 'em', 'font', 'i', 'ins', 'kbd', 'label', 'mark', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub',
  'sup', 'time', 'tt', 'u', 'var', 'wbr', 'nadruk', 'extref', 'intref', 'hi', 'emph']);

const tidy = (text) => text.replace(INVISIBLES, '').normalize('NFC').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

const fromMarkup = (body) => tidy(decode(body
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;'))
  .replace(/<(script|style|noscript|template|svg|iframe)\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/\1\s*>/gi, ' ')
  .replace(/<[!?][^>]*>/g, '')
  .replace(/\s*\n\s*/g, ' ')
  .replace(TAG, (_, name) => (INLINE.has(name.toLowerCase()) ? '' : '\n'))));

function fromJson(body) {
  const lines = [];
  const walk = (value, name) => {
    if (Array.isArray(value)) value.forEach((each) => walk(each, name));
    else if (value && typeof value === 'object') Object.entries(value).forEach(([key, each]) => walk(each, key));
    else if (value !== null && value !== '') lines.push(name ? `${name}: ${value}` : String(value));
  };
  walk(JSON.parse(body), '');
  return tidy(lines.join('\n'));
}

/** The kind of text a page holds, or null when it holds none: `html`, `xml`, `json`, `pdf` or `plain`. */
function kindOf(type, start) {
  if (start.startsWith('%PDF')) return 'pdf';
  if (/\bhtml\b|xhtml/i.test(type)) return 'html';
  if (/json/i.test(type)) return 'json';
  if (/xml/i.test(type)) return 'xml';
  if (/^text\//i.test(type)) return 'plain';
  return null;
}

/** The text of a page, as a reader would copy it. */
export function textOf({ body, type }) {
  const kind = kindOf(type, body.slice(0, 5));
  if (kind === 'html' || kind === 'xml') return fromMarkup(body);
  if (kind === 'json') { try { return fromJson(body); } catch { return tidy(body); } }
  return tidy(body);
}

// ── Finding the words ───────────────────────────────────────────────────────

const BREAK = '\u0001';
const same = (char) => {
  if (/[‘’‚‛′`´]/.test(char)) return "'";
  if (/[“”„‟″«»]/.test(char)) return '"';
  if (/[‐‑‒–—―−]/.test(char)) return '-';
  return char.normalize('NFKC');
};

/** A text without its spaces, with one kind of quote and one kind of hyphen; `at` says where each character stood. */
function squeeze(text, anyCase = false) {
  let chars = '';
  const at = [];
  const put = (piece, place) => { for (const char of anyCase ? piece.toLowerCase() : piece) if (/\S/.test(char)) { chars += char; for (let unit = 0; unit < char.length; unit += 1) at.push(place); } };
  for (let index = 0; index < text.length; index += 1) {
    const code = text.codePointAt(index);
    const char = String.fromCodePoint(code);
    // A hyphen at the end of a line may be there only because the line ends.
    if (/[-‐]/.test(char) && /^[^\S\n]*\n/.test(text.slice(index + 1, index + 20))) put(BREAK, index);
    else put(same(char), index);
    if (code > 0xFFFF) index += 1;
  }
  return { chars, at };
}

/** Whether two characters are both of a word, or both of a number. */
const areAlike = (one, other) => [/\p{N}/u, /\p{L}/u].some((kind) => kind.test(one ?? '') && kind.test(other ?? ''));
/** Whether two characters stood against each other before the spaces went. */
const joined = ({ at }, index) => at[index] - at[index - 1] <= 1;

/** How many characters of the words stand at this place, and how many characters of the source they take. */
function match(source, from, words) {
  let taken = 0;
  for (let index = 0; index < words.chars.length; index += 1) {
    const isParted = source.chars[from + taken] === BREAK && words.chars[index] !== '-';
    if (isParted) taken += 1;
    const [char, wanted] = [source.chars[from + taken], words.chars[index]];
    if (char !== wanted && !(char === BREAK && wanted === '-')) return { length: index, taken };
    // A space between two letters or figures makes two words or numbers of them. What was parted at the end of a line is one.
    if (index && !isParted && areAlike(words.chars[index - 1], wanted) && joined(source, from + taken) !== joined(words, index)) return { length: index, taken };
    taken += 1;
  }
  return { length: words.chars.length, taken };
}

const tidyWords = (words) => words.replace(INVISIBLES, '').normalize('NFC').replace(/\n/g, ' ');

/**
 * Whether what stands from here to there begins and ends as a word or a number does: "5 percent" is not in "15 percent",
 * nor "1940" in "1940s". A figure behind a word is let be: it may be that of a footnote.
 */
function isWhole(text, { from, to }) {
  const [before, start, end, after] = [text.slice(Math.max(0, from - 2), from), text.slice(from, from + 2), text.slice(Math.max(from, to - 2), to), text.slice(to, to + 2)];
  if (/^\p{N}/u.test(start) && /\p{N}[.,/:\u2010-\u2015\u2212-]?$/u.test(before)) return false;
  if (/^\p{L}/u.test(start) && /\p{L}$/u.test(before)) return false;
  if (/\p{N}$/u.test(end) && /^(?:[\p{N}\p{L}]|[.,/:\u2010-\u2015\u2212-]\p{N})/u.test(after)) return false;
  return !(/\p{L}$/u.test(end) && /^\p{L}/u.test(after));
}

/**
 * Every place where the words stand in a text, with spaces, quotes and hyphens made equal.
 * @param {string} text
 * @param {string} words
 * @param {{ from?: number, anyCase?: boolean }} [options] `from` begins further on; `anyCase` is for who looks for words, not for who confirms them
 * @returns {Generator<{ from: number, to: number }>}
 */
export function* placesOf(text, words, { from: start = 0, anyCase = false } = {}) {
  const wanted = squeeze(tidyWords(words), anyCase);
  if (!wanted.chars) return;
  const source = squeeze(text, anyCase);
  for (let from = source.chars.indexOf(wanted.chars[0]); from >= 0; from = source.chars.indexOf(wanted.chars[0], from + 1)) {
    if (source.at[from] < start) continue;
    const { length, taken } = match(source, from, wanted);
    const place = { from: source.at[from], to: source.at[from + taken - 1] + 1 };
    if (length === wanted.chars.length && isWhole(text, place)) yield place;
  }
}
/** The first of those places, or null. */
export const findWords = (text, words, options) => placesOf(text, words, options).next().value ?? null;

/** For words that are not there: how far they go. It quotes them and never the page: what a page says comes through `open` alone (section 21). */
function howFar(text, words) {
  const own = tidyWords(words);
  const wanted = squeeze(own);
  const source = squeeze(text);
  let best = 0;
  for (let from = source.chars.indexOf(wanted.chars[0]); from >= 0; from = source.chars.indexOf(wanted.chars[0], from + 1)) best = Math.max(best, match(source, from, wanted).length);
  if (best === wanted.chars.length) return 'the words stand there inside a word or a number: copy them whole';
  if (best < Math.min(6, wanted.chars.length / 2)) return 'the words do not stand there, nor their beginning';
  // Up to the last whole word that both have.
  let end = wanted.at[best - 1] + 1;
  if (/\S/.test(own[end] ?? ' ')) { const cut = own.slice(0, end).search(/\s\S*$/); if (cut > 0) end = cut; }
  const said = own.slice(0, end).trim();
  return `the words do not stand there as one passage: the source has them up to "${said.length > 80 ? `…${said.slice(-80)}` : said}", and goes on otherwise`;
}

/** The passage with what stands round it. */
export const passage = (text, { from, to }, around = 1_500) => `${from > around ? '… ' : ''}${text.slice(Math.max(0, from - around), to + around)}${to + around < text.length ? ' …' : ''}`;

// ── Opening a page ──────────────────────────────────────────────────────────

/** Whether a number on the internet belongs to a machine of this house. */
const isAtHome = (ip) => /^(?:::ffff:)?(?:(?:0|10|127)\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)|^::1?$|^f(?:e[89ab]|[cd][0-9a-f])[0-9a-f]:/i.test(ip);

/** Whether an address is on the open web: http or https, and no machine of this house, also when a name leads there. */
async function isOpenWeb(url, web) {
  if (!/^https?:$/.test(url.protocol)) return false;
  const host = url.hostname.toLowerCase().replace(/\.+$/, '');
  if (host.startsWith('[') || !host.includes('.') || /\.(?:local|localhost|internal|lan|home|box|arpa|test)$/.test(host) || isAtHome(host)) return false;
  return !(await web.lookup?.(host) ?? []).some(isAtHome);
}

async function bytesOf(response) {
  const tooLong = `it is more than ${LIMITS.fetch / 1_000_000} MB`;
  if (Number(response.headers.get('content-length')) > LIMITS.fetch) throw new Error(tooLong);
  const parts = [];
  let length = 0;
  for await (const part of response.body ?? []) {
    length += part.length;
    if (length > LIMITS.fetch) throw new Error(tooLong);
    parts.push(part);
  }
  return Buffer.concat(parts);
}

/** pdftotext, which comes with Git for Windows: on the path, or beside git itself. */
function pdfToText() {
  if (spawnSync('pdftotext', ['-v'], { stdio: 'ignore' }).status !== null) return 'pdftotext';
  const git = spawnSync('git', ['--exec-path'], { encoding: 'utf8' }).stdout?.trim();
  const beside = git && join(git, '..', '..', 'bin', 'pdftotext.exe');
  if (beside && existsSync(beside)) return beside;
  throw new Error('there is no pdftotext on this computer to read a PDF with');
}

function readPdf(bytes) {
  const folder = mkdtempSync(join(tmpdir(), 'source-'));
  try {
    const file = join(folder, 'source.pdf');
    writeFileSync(file, bytes);
    const done = spawnSync(pdfToText(), ['-enc', 'UTF-8', '-nopgbrk', file, '-'], { encoding: 'utf8', maxBuffer: 200_000_000, timeout: TIMEOUT });
    if (done.status !== 0) throw new Error(`the PDF cannot be read: ${(done.stderr || done.error?.message || '').trim().split('\n')[0]}`);
    return done.stdout;
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const charsetOf = (type, bytes) => type.match(/charset=["']?([\w-]+)/i)?.[1] ?? bytes.subarray(0, 2_000).toString('latin1').match(/(?:charset=["']?|encoding=["'])([\w-]+)/i)?.[1] ?? 'utf-8';
function toText(bytes, type) {
  try { return new TextDecoder(charsetOf(type, bytes)).decode(bytes); } catch { return new TextDecoder().decode(bytes); }
}

/** The kind of file that a server names, and nothing else it may have written there. */
const nameOf = (type) => type.match(/^[\w.+-]+\/[\w.+-]+/)?.[0] ?? 'of no known kind';

/** What came back, as text. */
function takeText(bytes, type, web) {
  const kind = kindOf(type, bytes.subarray(0, 5).toString('latin1'));
  if (!kind) throw new Error(`there is no text in it: it is ${nameOf(type)}`);
  return { body: kind === 'pdf' ? (web.pdf ?? readPdf)(bytes) : toText(bytes, type), type: kind === 'pdf' ? 'text/plain' : type };
}

/** What came back, as a picture: Chrome is the one that reads it. */
function takePicture(bytes, type) {
  if (!/^image\//i.test(type) && !/^(?:\xff\xd8\xff|\x89PNG|GIF8|RIFF[\s\S]{4}WEBP)/.test(bytes.subarray(0, 12).toString('latin1'))) throw new Error(`it is no picture: it is ${nameOf(type)}`);
  return { bytes };
}

/** Asks for an address, and goes on where it sends us. `take` makes something of what comes back, or throws why it cannot. */
async function ask(address, web, take = takeText) {
  let url;
  try { url = new URL(address); } catch { return { ok: false, why: `"${address}" is no address`, address }; }
  for (let hop = 0; hop < HOPS; hop += 1) {
    // Where a page sends us on to is the word of a stranger, so it is not repeated.
    const place = hop ? 'it sends us on to something that' : address.length > 200 ? `${address.slice(0, 200)}…` : address;
    try {
      if (!await isOpenWeb(url, web)) return { ok: false, why: `${place} is not on the open web: only http and https are opened, and nothing on this network`, address: url.href };
    } catch (error) {
      return { ok: false, why: `no answer: ${error.message}`, address: url.href };
    }
    let response;
    for (let tries = 0; ; tries += 1) {
      try {
        response = await web.fetch(url.href, { headers: HEADERS, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT) });
        if (response.status < 500 || tries) break;
      } catch (error) {
        if (tries) return { ok: false, why: `no answer: ${error.cause?.message ?? error.message}`, address: url.href };
      }
      await web.pause?.(2_000);
    }
    const on = response.status >= 300 && response.status < 400 && response.headers.get('location');
    if (on) {
      try { url = new URL(on, url); } catch { return { ok: false, why: 'it sends us on to something that is no address', address: url.href }; }
      continue;
    }
    if (!response.ok) return { ok: false, why: `it answers ${response.status}`, address: url.href };
    const type = response.headers.get('content-type') ?? '';
    try {
      return { ok: true, address: url.href, ...take(await bytesOf(response), type, web) };
    } catch (error) {
      return { ok: false, why: error.message, address: url.href };
    }
  }
  return { ok: false, why: 'it sends us on without end', address: url.href };
}

/** The address of the version of a law that is in force on a day: the newest one may still have to begin. */
async function lawAddress(number, web) {
  const folder = `${LAWS}/${number}`;
  const answer = await ask(`${folder}/manifest.xml`, web);
  if (!answer.ok) return answer;
  const versions = [...answer.body.matchAll(/<expression label="([^"]+)">([\s\S]*?)<\/expression>/g)].map(([, label, inside]) => ({
    label,
    from: inside.match(/<datum_inwerkingtreding>([\d-]+)/)?.[1] ?? '',
    until: inside.match(/<einddatum>([\d-]+)/)?.[1] ?? '9999-12-31',
    file: inside.match(/<item label="([^"]+\.xml)" _deleted="false"/)?.[1],
  })).filter((version) => version.file);
  const today = web.today ?? new Date().toISOString().slice(0, 10);
  const now = versions.filter((version) => version.from <= today && today <= version.until).at(-1);
  const newest = answer.body.match(/_latestItem="([^"]+)"/)?.[1];
  if (!now && !newest) return { ok: false, why: `the manifest of ${number} names no version`, address: answer.address };
  return { ok: true, address: `${folder}/${now ? `${now.label}/xml/${now.file}` : newest}` };
}

/**
 * Opens a source.
 * @param {string} address http, https, or `bwb:<number>` for the version of a law that is in force
 * @param {{ fetch: typeof fetch, lookup?: (host: string) => Promise<string[]>, pause?: (ms: number) => Promise<void>, pdf?: (bytes: Buffer) => string, today?: string }} web
 *   `lookup` says which numbers a name leads to
 * @returns {Promise<{ ok: boolean, address: string, text?: string, why?: string }>} `why` says what is wrong when it did not open
 */
export async function openSource(address, web) {
  const law = address.match(/^bwb:(BWB[RVW]\d{7})$/)?.[1];
  const place = law ? await lawAddress(law, web) : { ok: true, address };
  if (!place.ok) return { ok: false, address: place.address, why: place.why };
  const answer = await ask(place.address, web);
  if (!answer.ok) return { ok: false, address: answer.address, why: answer.why };
  const text = textOf(answer);
  const page = { address: answer.address, text };
  if (text.length < WALL_LENGTH && WALL.test(text)) return { ...page, ok: false, why: `it asks who is there instead of giving its text: "${text.match(WALL)[0]}"` };
  if (!/[\p{L}\p{N}]{2}/u.test(text)) return { ...page, ok: false, why: 'there is no text in it without running its scripts' };
  return { ...page, ok: true };
}

/** Fetches a picture, under the same rules: `{ ok, address, bytes, why }`. */
export const openPicture = (address, web) => ask(address, web, takePicture);

// ── confirm ─────────────────────────────────────────────────────────────────

/** So many sites are asked at once. */
const AT_ONCE = 6;
/** The site of an address. The laws all stand on one. */
export const siteOf = (address) => { try { return new URL(address).host || 'the laws'; } catch { return address; } };
const isSilence = (page) => !page.ok && page.why.startsWith('no answer');

/**
 * Opens these addresses: several sites at once, and of each a page at a time. A site that gives no answer, also at the second try, is let be.
 * @param {string[]} addresses
 * @param {object} web
 * @param {Map<string, object>} [pages] what was opened before, which is not opened again: address to what `openSource` gives
 */
export async function openAll(addresses, web, pages = new Map()) {
  const silent = new Set([...pages].filter(([, page]) => isSilence(page)).map(([address]) => siteOf(address)));
  const sites = new Map();
  for (const address of new Set(addresses)) if (!pages.has(address)) sites.set(siteOf(address), [...(sites.get(siteOf(address)) ?? []), address]);
  const left = [...sites];
  async function work() {
    for (let next = left.shift(); next; next = left.shift()) {
      const [site, own] = next;
      for (const address of own) {
        const page = silent.has(site) ? { ok: false, why: 'its site gave no answer for another page' } : await openSource(address, web);
        if (isSilence(page)) silent.add(site);
        pages.set(address, page);
      }
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return pages;
}

/** Everything that has to be opened for a fact. */
export const addressesOf = (fact) => [...(fact.kind === 'not found' ? [] : [addressOf(fact)]), ...(fact.kind === 'fact' ? [] : fact.searched.map(({ address }) => address))].filter(Boolean);

/**
 * Opens the sources of facts, and writes the day of reading under those whose words stand there.
 * @param {{ source: string, numbers: string[], today: string, web: object, pages?: Map<string, object>, isSure?: boolean }} what `source` is the fact
 *   file; `pages` are those that were opened before, and what is opened now comes to them; without `isSure` nothing is written of a fact that is
 *   not found, because it may be the line to the web that is at fault
 * @returns {Promise<{ source: string, results: { number: string, ok: boolean, opened: boolean, why?: string, places?: object[] }[], confirmed: Record<string, string> }>}
 *   `opened` says that its source opened, whatever stood there; `places` is what would have been written under `Searched`
 */
export async function confirmFacts({ source, numbers, today, web, pages = new Map(), isSure = true }) {
  const before = new Map(readFacts(source).facts.map((fact) => [fact.number, fact]));
  await openAll(numbers.map((number) => before.get(number)).filter((fact) => fact && !fact.dropped).flatMap(addressesOf), { ...web, today }, pages);
  const results = [];
  const confirmed = {};
  let file = source;
  for (const number of numbers) {
    const fact = before.get(number);
    let opened = false;
    let places = null;
    const say = (ok, why) => results.push({ number, ok, opened, ...(why ? { why } : {}), ...(why && places && !isSure ? { places } : {}) });
    if (!fact) { say(false, 'there is no such fact in this file'); continue; }
    if (fact.dropped) { say(false, 'this fact was dropped'); continue; }
    let why = null;
    if (fact.kind !== 'not found') {
      const address = addressOf(fact);
      if (!address || !fact.words) { say(false, 'it needs its Words and its Link first'); continue; }
      const page = pages.get(address);
      const isThere = Boolean(page.text && findWords(page.text, fact.words));
      opened = page.ok || isThere;
      if (!isThere) why = page.ok ? `${address}: ${howFar(page.text, fact.words)}` : `${address} does not open: ${page.why}`;
    }
    if (fact.kind !== 'fact') {
      if (!fact.searched.length) { say(false, 'it needs the places that were searched first, under Searched'); continue; }
      places = fact.searched.map(({ address, note }) => {
        const page = pages.get(address);
        return { address, note, opened: page.ok, why: page.ok ? null : page.why.match(/\d{3}/)?.[0] ?? null };
      });
      const isOneOpen = places.some((place) => place.opened);
      opened = isOneOpen && (opened || fact.kind === 'not found');
      if (!isOneOpen) why ??= 'none of the places under Searched opens, so nobody has looked there';
      if (!why || isSure) file = setSearched(file, number, places);
    }
    if (!why) {
      file = setField(setField(file, number, 'Read', today), number, 'Failed', null);
      confirmed[number] = readSum(readFacts(file).facts.find((each) => each.number === number));
    }
    say(!why, why);
  }
  return { source: file, results, confirmed };
}
