// What the tests of the Ring guide share: facts and texts that keep every rule of docs/design/ring-guide.md,
// so that a test can break one thing and see that one thing refused, and a repository that lives in memory.

import { readFileSync } from 'node:fs';
import { isMade } from '../../tools/guide/runs.mjs';
import { digest } from '../../tools/guide/sums.mjs';

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

const every = (html, pattern) => [...html.matchAll(pattern)].map((match) => match[1]);

/** What of a page the content security policy refuses: whatever stands in the page itself, and what comes from another site. */
export const inTheClear = (html) => [
  ...every(html, /(<script(?![^>]*\bsrc=)|<style|\sstyle=|\son[a-z]+=)/g),
  ...every(html, /<(?:script|img|source|link rel="(?:stylesheet|preload|icon)")[^>]*?\b(?:src|srcset|href)="((?!\/(?!\/))[^"]*)"/g),
];

/** The links of these pages that lead nowhere: not to a page, a place on one, a file of the site, one of the sources, or the project's issues. */
export function strayLinks(pages, sources) {
  const known = new Set([...sources, GUIDE.issues]);
  const leads = (address, html) => {
    const [path, place] = address.replace(GUIDE.site, '').split('#');
    const target = path === '' ? html : pages.get(`${path.slice(1)}index.html`);
    return known.has(address) || /^\/(?:\?.*|icon\.svg|(?:guide|vendor|ui)\/.*)?$/.test(path) || Boolean(target && (!place || target.includes(`id="${place}"`)));
  };
  return [...pages].filter(([path]) => path.endsWith('.html')).flatMap(([path, html]) => every(html, /\bhref="([^"]*)"/g).map((address) => address.replaceAll('&amp;', '&')).filter((address) => !leads(address, html)).map((address) => `${path} links to ${address}`));
}

/** docs/guide/guide.json as it stands: the five themes and their addresses. */
export const GUIDE = JSON.parse(read('docs/guide/guide.json'));

export const TODAY = '2026-12-28';

/** One fact as section 6 writes it. A field that is null is left out; any other key is a line of its own. */
export function fact(number, fields = {}) {
  const {
    statement = `What ${number} says`,
    words = `The words of ${number} as they stand in the source`,
    source = `Document ${number} · The museum of ${number}`,
    link = `https://example.org/${number.toLowerCase()}`,
    opens = null,
    holds = 'everywhere',
    strength = 'first-hand, study',
    searched = null,
    read: date = TODAY,
    answers = null,
    extra = [],
  } = fields;
  return [
    `## ${number} · ${statement}`,
    ...(words === null ? [] : [`- Words: "${words}"`]),
    ...(source === null ? [] : [`- Source: ${source}`]),
    ...(link === null ? [] : [`- Link: ${link}`]),
    ...(opens === null ? [] : [`- Opens at: ${opens}`]),
    ...(holds === null ? [] : [`- Holds for: ${holds}`]),
    ...(strength === null ? [] : [`- Strength: ${strength}`]),
    ...(searched === null ? [] : ['- Searched:', ...searched.map((place) => `  - ${place}`)]),
    ...(date === null ? [] : [`- Read: ${date}`]),
    ...(answers === null ? [] : [`- Answers: ${answers}`]),
    ...extra.map((line) => `- ${line}`),
  ].join('\n');
}

/** A question without an answer: no words, no source, only where was looked. */
export const notFound = (number, fields = {}) => fact(number, {
  statement: 'Not found: how many rings are sold', words: null, source: null, link: null, holds: null, strength: null,
  searched: ['https://example.org/figures · the yearly figures · opened'], ...fields,
});

/** A story that people tell: the words of someone who tells it, and the places that should have it and do not. */
export const notProven = (number, fields = {}) => fact(number, {
  statement: 'Not proven: a vein runs from the ring finger to the heart', strength: 'second-hand, a newspaper',
  searched: ['https://example.org/anatomy · an atlas of the hand · opened'], ...fields,
});

export const factFile = (facts, title = 'Metals') => `# Facts · ${title}\n\n${facts.join('\n\n')}\n`;

const NAMES = ['Alma', 'Bram', 'Cato', 'Daan', 'Elin', 'Floor', 'Gijs', 'Hanna', 'Ivo', 'Juna', 'Koen', 'Lotte',
  'Milan', 'Noor', 'Olaf', 'Pien', 'Quin', 'Roos', 'Sem', 'Tess', 'Ugo', 'Vera', 'Wout', 'Yara'];
const SENTENCES = {
  en: [
    '{n} wears a ring in which the gold is mixed with silver and copper, so that it keeps its shape.',
    'The jeweller of {n} melts the metals together, rolls them flat and bends the strip into a ring.',
    'On the inside of the ring of {n} stands a small stamp that tells how much gold is in it.',
    '{n} noticed that a polished ring shows fine scratches sooner than a ring with a matt surface does.',
    'A softer ring bends when {n} lifts a heavy box with it, and a harder ring stays round.',
    'The colour of the ring of {n} comes from the copper that was added to the yellow gold.',
    'When {n} takes the ring to a workshop, the scratches are polished away and a little metal goes with them.',
  ],
  nl: [
    '{n} draagt een ring waarin het goud is gemengd met zilver en koper, zodat hij zijn vorm houdt.',
    'De juwelier van {n} smelt de metalen samen, walst ze plat en buigt de strip tot een ring.',
    'Aan de binnenkant van de ring van {n} staat een klein stempel dat vertelt hoeveel goud erin zit.',
    '{n} merkte dat een gepolijste ring eerder fijne krassen laat zien dan een ring met een mat oppervlak.',
    'Een zachtere ring buigt als {n} er een zware doos mee tilt, en een hardere ring blijft rond.',
    'De kleur van de ring van {n} komt van het koper dat bij het gele goud is gedaan.',
    'Als {n} de ring naar een werkplaats brengt, worden de krassen weggepolijst en gaat er wat metaal mee.',
  ],
};
/** The same sentence in both languages; every number gives another one. */
export const sentence = (language, number) => SENTENCES[language][number % 7].replaceAll('{n}', NAMES[number % 24]);

const WORDS = {
  en: { title: 'Which gold fits your ring?', section: 'What it does in daily life', try: 'You can try this [in the app](app).', question: 'Does it matter for the stamp?',
    metal: 'Metal', hardness: 'Hardness, in HV', gold: 'Pure gold', alloy: 'An alloy', range: '20 to 30', ring: 'Ring', parts: 'Parts of gold' },
  nl: { title: 'Welk goud past bij je ring?', section: 'Wat het doet in het dagelijks leven', try: 'Dit kun je [in de app](app) proberen.', question: 'Maakt het uit voor het stempel?',
    metal: 'Metaal', hardness: 'Hardheid, in HV', gold: 'Zuiver goud', alloy: 'Een legering', range: '20 tot 30', ring: 'Ring', parts: 'Delen goud' },
};
const SECTIONS = ['a', 'b', 'c', 'd'];

/**
 * A text of about 900 words that keeps every rule of section 7: an answer of two sentences, a scene with two
 * positions, four sections, one link to the app, two tables that draw their figures at the end of the last, a
 * follow-up question and a line for every source.
 * @param {{ facts?: string[], sentences?: string[] }} [options] the facts the lines rest on, in turn
 */
export function goodText(language, { facts = ['ME-1', 'ME-2', 'ME-3', 'ME-4', 'ME-5', 'ME-6'], perSection = 10 } = {}) {
  const words = WORDS[language];
  let at = 0;
  const line = () => { at += 1; return `${sentence(language, at)} [${facts[at % facts.length]}]`; };
  return [
    `title: ${words.title}`,
    `description: ${line()}`,
    '',
    '::: answer', line(), line(), ':::', '',
    '::: scene', `alt: ${line()}`, `share-14: ${language === 'nl' ? '58,5' : '58.5'} [${facts[0]}]`,
    `ring: ${language === 'nl' ? 'De ring' : 'The ring'} | ${line()}`, `gold: ${language === 'nl' ? 'Het goud' : 'The gold'} | ${line()}`,
    `label-rest: ${language === 'nl' ? 'Andere metalen' : 'Other metals'} [${facts[0]}]`, ':::', '',
    ...SECTIONS.flatMap((letter, index) => [
      `## ${words.section} ${letter}`,
      ...Array.from({ length: perSection }, line),
      ...(index === 0 ? [words.try] : []),
      '',
    ]),
    '::: picture', 'none: Here it would tell a reader nothing.', ':::', '',
    `| ${words.metal} | ${words.hardness} |`, '|---|bar 0-200 gold|', `| ${words.gold} | ${words.range} [${facts[0]}] |`, `| ${words.alloy} | 150 [${facts[1]}] |`, '',
    `| ${words.ring} | ${words.parts} |`, '|---|ring 24 gold|', `| ${words.alloy} | 18 [${facts[0]}] |`, '',
    '::: questions', `### ${words.question}`, line(), ':::', '',
    '::: sources', ...facts.map((number) => `${number}: ${language === 'nl' ? 'Wat bron' : 'What source'} ${number} ${language === 'nl' ? 'laat zien' : 'shows'}.`), ':::', '',
  ].join('\n');
}

export const QUESTIONS = ['How much gold is in it?', 'Does it bend?', 'Which one scratches sooner?', 'Where does the colour come from?',
  'What does the stamp say?', 'Can it be polished?'];

/** The plan of the article above. */
export const plan = (changes = {}) => ({
  theme: 'metals',
  status: 'live',
  address: { en: 'which-gold-fits', nl: 'welk-goud-past' },
  design: 'classic',
  facts: ['metal.gold-yellow-14k'],
  scene: { control: 'switch' },
  questions: [...QUESTIONS],
  ...changes,
});

/** Six facts, one for each question of the article `id`. */
export const factsFor = (id = 'gold', changes = {}) => QUESTIONS.map((_, index) => fact(`ME-${index + 1}`, { answers: `${id} ${index + 1}`, ...changes[`ME-${index + 1}`] }));

/** The two texts of the page "How we make these articles", as short as they can be. */
export const HOW = {
  'docs/guide/how.en.md': 'title: How we make these articles\ndescription: How it goes. [app]\n\n## Who writes\nThey are written with AI. [app] Tell us [about a mistake](issues).\n',
  'docs/guide/how.nl.md': 'title: Hoe we deze artikelen maken\ndescription: Hoe het gaat. [app]\n\n## Wie schrijft\nZe zijn met AI geschreven. [app] Meld ons [een fout](issues).\n',
};

/** A lossy WebP of this size: the head is all that a size needs (RFC 9649). */
export function webp(width, height) {
  const bytes = Buffer.alloc(32);
  bytes.write('RIFF', 0, 'latin1');
  bytes.writeUInt32LE(24, 4);
  bytes.write('WEBPVP8 ', 8, 'latin1');
  bytes.set([0x9D, 0x01, 0x2A], 23);
  bytes.writeUInt16LE(width, 26);
  bytes.writeUInt16LE(height, 28);
  return bytes;
}
/** The first parts of a JPEG of 1200 × 630, up to the head of its frame. */
export const JPEG = Buffer.from('ffd8ffe000040000ffc0000b08027604b001011100', 'hex');
/** A drawing of this size. */
export const svg = (width, height, inside = '<path d="M10 10h80v20z" fill="#5C5853"/>') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${inside}</svg>\n`;
/** A text with a picture in 3D in the place where the good one says why it has none: its file, what it shows, what stands under it and a figure for it. */
export const withPicture = (language, text = goodText(language)) => text.replace(/::: picture\nnone: .*\n:::/, language === 'nl'
  ? '::: picture\nfile: colours.webp\nalt: Ringen op een rij, van lichter naar donkerder. [ME-1]\nlimit: 37,5 [ME-2]\nunder: Veel zilver | Veel koper [ME-1]\ncaption: Wat koper met de kleur doet. [ME-1]\n:::'
  : '::: picture\nfile: colours.webp\nalt: Rings in a row, from paler to darker. [ME-1]\nlimit: 37.5 [ME-2]\nunder: Much silver | Much copper [ME-1]\ncaption: What copper does to the colour. [ME-1]\n:::');
/** The three pictures of a scene (section 9). */
export const stills = (id) => ({ [`guide/pictures/${id}/laptop.webp`]: webp(1320, 744), [`guide/pictures/${id}/phone.webp`]: webp(1082, 620), [`guide/pictures/${id}/share.jpg`]: JPEG });

/** The files of a whole article that is not checked yet. */
export function articleFiles(id = 'gold', { article = plan(), facts = factsFor(id), en = goodText('en'), nl = goodText('nl') } = {}) {
  return {
    'docs/guide/guide.json': JSON.stringify(GUIDE),
    'docs/research/guide/metals.md': factFile(facts),
    [`docs/guide/${id}/article.json`]: `${JSON.stringify(article, null, 2)}\n`,
    ...(en === null ? {} : { [`docs/guide/${id}/en.md`]: en }),
    ...(nl === null ? {} : { [`docs/guide/${id}/nl.md`]: nl }),
  };
}

/** Files that can only be read: a state of the repository, such as the one of `main`. */
export function filesOf(files) {
  const map = files instanceof Map ? files : new Map(Object.entries(files));
  return {
    read: (path) => map.get(path)?.toString() ?? null,
    readBytes: (path) => (map.has(path) ? Buffer.from(map.get(path)) : null),
    exists: (path) => map.has(path),
    list: (folder) => [...new Set([...map.keys()].filter((path) => path.startsWith(`${folder}/`)).map((path) => path.slice(folder.length + 1).split('/')[0]))].sort(),
  };
}

// ── A repository in memory ──────────────────────────────────────────────────

const same = (one, other) => (one === undefined || other === undefined ? one === other : Buffer.compare(Buffer.from(one), Buffer.from(other)) === 0);
const readerOf = (map) => ({
  read: (path) => { const content = map().get(path); return content === undefined ? null : content.toString(); },
  readBytes: (path) => { const content = map().get(path); return content === undefined ? null : Buffer.from(content); },
  exists: (path) => map().has(path),
  list: (folder) => [...new Set([...map().keys()].filter((path) => path.startsWith(`${folder}/`)).map((path) => path.slice(folder.length + 1).split('/')[0]))].sort(),
});

/**
 * What `next` and `land` know of git, without git: the files on disk, the last commit of the branch, `main`, and the branches on GitHub.
 * @param {{ branch?: string, main?: Record<string, string>, files?: Record<string, string>, others?: object[] }} [options]
 *   `files` are on the branch already; `others` are the runs on other branches, `{ branch, files }`
 */
export function memoryRepo({ branch = 'guide/gold', main = {}, files = {}, others = [] } = {}) {
  /** `base` is `main` as it was when the branch last took it in; `modes` are the files that are something else than an ordinary one. */
  const state = { main: new Map(Object.entries(main)), base: new Map(Object.entries(main)), modes: new Map(), offline: false, tool: false, github: new Map(), rule: () => null };
  state.head = new Map([...state.main, ...Object.entries(files)]);
  state.disk = new Map(state.head);
  const commits = [];
  const changes = () => [...new Set([...state.head.keys(), ...state.disk.keys()])].filter((path) => !path.startsWith('.scratch/') && !same(state.head.get(path), state.disk.get(path))).sort();
  const put = (map, path, content) => (content === undefined ? map.delete(path) : map.set(path, content));
  /** A commit goes by what is in it. */
  const nameOf = (map) => digest([...map].sort(([one], [other]) => (one < other ? -1 : 1)).map(([path, content]) => [path, digest(Buffer.from(content))]));
  const OF_TOOL = /^tools\/guide(?:\.mjs$|\/)/;
  let here = branch;
  return {
    get branch() { return here; },
    state,
    commits,
    ...readerOf(() => state.disk),
    main: { ...readerOf(() => state.main), commit: () => nameOf(state.main) },
    onto: 'main',
    head: () => nameOf(state.head),
    headOf: (name) => state.github.get(name) ?? null,
    push(name) {
      if (state.offline) return { ok: false, isBehind: false, why: 'no connection' };
      if (name !== 'main') { state.github.set(name, nameOf(state.head)); return { ok: true }; }
      if (nameOf(state.base) !== nameOf(state.main)) return { ok: false, isBehind: true, why: '[rejected] (fetch first)' };
      const why = state.rule(nameOf(state.head));
      if (why) return { ok: false, isBehind: false, why };
      state.main = new Map(state.head);
      state.base = new Map(state.head);
      return { ok: true };
    },
    write: (path, content) => state.disk.set(path, content),
    remove: (path) => state.disk.delete(path),
    append: (path, content) => state.disk.set(path, `${state.disk.get(path) ?? ''}${content}`),
    changes,
    fetch: () => (state.offline ? { ok: false, why: 'no connection' } : { ok: true }),
    commit(paths, message) {
      for (const path of paths) put(state.head, path, state.disk.get(path));
      commits.push({ message, paths: [...paths].sort() });
    },
    putAside(paths, folder) {
      for (const path of paths) {
        if (state.disk.has(path)) state.disk.set(`${folder}/${path}`, state.disk.get(path));
        put(state.disk, path, state.head.get(path));
      }
    },
    settle: () => false,
    bringMain({ remade = isMade, kept = () => false } = {}) {
      const moved = [...new Set([...state.main.keys(), ...state.base.keys()])].filter((path) => !same(state.main.get(path), state.base.get(path)));
      const lost = moved.filter((path) => !same(state.disk.get(path), state.head.get(path)));
      if (lost.length) throw new Error(`main cannot be merged: your local changes to ${lost.join(', ')} would be overwritten`);
      const both = moved.filter((path) => !same(state.head.get(path), state.base.get(path)) && !same(state.head.get(path), state.main.get(path)));
      const conflicts = both.filter((path) => !remade(path) && !kept(path));
      if (conflicts.length) return { moved: true, conflicts, tool: false };
      for (const path of moved) if (!(both.includes(path) && kept(path))) { put(state.head, path, state.main.get(path)); put(state.disk, path, state.main.get(path)); }
      state.base = new Map(state.main);
      return { moved: moved.length > 0, conflicts, tool: moved.some((path) => OF_TOOL.test(path)) };
    },
    goTo(name = null) {
      if (changes().length) throw new Error(`your local changes to ${changes().join(', ')} would be overwritten`);
      const [before, there] = [state.head, others.find((other) => other.branch === name)];
      if (there) others.splice(others.indexOf(there), 1);
      if (here) others.push({ branch: here, files: before, folder: null });
      state.head = new Map(there ? there.files instanceof Map ? there.files : Object.entries(there.files) : state.main);
      state.base = new Map(state.main);
      state.disk = new Map([...state.head, ...[...state.disk].filter(([path]) => path.startsWith('.scratch/'))]);
      here = name;
      return { tool: [...new Set([...before.keys(), ...state.head.keys()])].some((path) => OF_TOOL.test(path) && !same(before.get(path), state.head.get(path))) };
    },
    // `folder` is null for a branch that is checked out nowhere.
    others: () => others.map((other) => ({ branch: other.branch, files: filesOf(other.files), folder: other.folder === undefined ? `/elsewhere/${other.branch}` : other.folder })),
    change() {
      const { head, base, modes } = state;
      const paths = (one, other) => [...new Set([...one.keys(), ...other.keys()])].filter((path) => !same(one.get(path), other.get(path)) || modes.has(path)).sort();
      return { files: filesOf(head), changed: paths(base, head).map((path) => ({ path, mode: head.has(path) ? modes.get(path) ?? '100644' : '000000' })), hasMain: !paths(base, state.main).filter((path) => !modes.has(path)).length };
    },
  };
}

/** Numbers between 0 and 1 that look random and are the same every time (mulberry32). */
export function randomFrom(seed) {
  let at = seed >>> 0;
  return () => {
    at = (at + 0x6D2B79F5) >>> 0;
    let value = Math.imul(at ^ (at >>> 15), 1 | at);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** The numbered things on the list of a reading, as a checker sees them: `{ n, text, english, fact }`. */
export function numbered(list) {
  const found = [];
  for (const line of list.split('\n')) {
    const match = line.match(/^\s*\((\d+)\) (.*)$/);
    if (match) found.push({ n: Number(match[1]), text: match[2], english: null, fact: match[2].match(/^([A-Z]{2}-\d+) · /)?.[1] ?? null });
    const english = line.match(/^\s*English: (.*)$/);
    if (english && found.length && found.at(-1).open !== false) found.at(-1).english = english[1];
    if (/^\s*\(-\) /.test(line) && found.length) found.at(-1).open = false;
  }
  return found;
}
