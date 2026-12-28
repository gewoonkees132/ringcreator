// The pages of the Ring guide (docs/design/ring-guide.md, sections 5, 7, 8, 10, 11 and 18): what `npm run guide`
// makes of the articles. The numbers of the sources, the days and the orders below were worked out by hand from
// section 8, not read off a page.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brotliCompressSync, constants } from 'node:zlib';
import { readArticle } from '../tools/guide/article.mjs';
import { makeCommand, outOfDate } from '../tools/guide/make.mjs';
import { pagesOf, sizeOf } from '../tools/guide/pages.mjs';
import { itemsOf, placeOf } from '../tools/guide/reading.mjs';
import { weightOf } from '../tools/guide/weight.mjs';
import { fact, factFile, filesOf, inTheClear, memoryRepo, plan, stills, strayLinks, webp, GUIDE, HOW, JPEG } from './helpers/guide.js';

const SITE = 'https://ring-creator.com';

// ── A small site ────────────────────────────────────────────────────────────

/** Ten facts. ME-1 and ME-7 stand in one document, and every other fact in one of its own. */
const FACTS = factFile([
  fact('ME-1', { source: 'Law on Hallmarks 2019, article 1 · The government', link: 'https://www.example.org/law#one', read: '2026-12-24' }),
  fact('ME-2', { source: 'Alloys of gold · The refiner <Oro & Sons>', link: 'https://example.org/alloys?a=1&b=2', read: '2026-12-20' }),
  fact('ME-3', { source: 'How rings wear · A museum', read: '2026-12-28' }),
  fact('ME-4', { source: 'What copper does · A study', read: '2026-12-26' }),
  fact('ME-5', { source: 'Stamps in rings · An office', read: '2026-12-27' }),
  fact('ME-6', { source: 'The leopard · A hall', read: '2026-12-25' }),
  fact('ME-7', { source: 'Law on Hallmarks 2019, article 7 · The government', link: 'http://example.org/law', read: '2026-12-23' }),
  // Nothing rests on this one, so the day it was read says nothing about the page.
  fact('ME-8', { read: '2026-01-02' }),
  fact('ME-9', { source: 'Waar het stempel staat · Een kantoor', read: '2026-12-19' }),
]);

const EN = `title: Which gold fits?
description: Gold differs in "what" is mixed with it. [ME-2]

::: answer
Take the harder gold for daily wear. [ME-2] It holds 58.5% gold. [ME-1, ME-2]
:::

::: scene
alt: Two rings side by side. [app]
note: The colours are not exact. [app]
share: 58.5 [ME-1]
ring: The ring | This is what you see. [ME-3]
gold: The gold | The rest turns grey. [ME-1]
label-rest: Other metals [ME-1]
:::

## What is in it [ME-4]
Gold is soft. [ME-4] Copper makes it harder. [ME-4] That mixture is an *alloy*. [ME-2]

- Silver makes it paler. [ME-4]
- Copper makes it redder. [ME-2, ME-4]

| | 14 karat | 18 karat [ME-1] |
|---|---|---|
| Gold | 58.5% | 75% [ME-1] |
| Stamp | 585 | 750 [ME-7] |

You can try it [in the app](app).

::: local
In Britain the stamp is a leopard. [ME-6]
:::

## Where the stamp stands
1. Take the ring off. [app]
2. Look on the inside. [ME-5]

::: questions
### Does it bend?
A thin ring does. [ME-3] Is x < y & y > z?
:::

::: sources
ME-1: What the stamp stands for.
ME-2: What is mixed with gold.
ME-3: What years of wear do.
ME-4: What copper does.
ME-5: Where the stamp stands.
ME-6: What stamp Britain has.
:::
`;

const NL = `title: Welk goud past?
description: Goud verschilt in "wat" ermee gemengd is. [ME-2]

::: answer
Neem het hardere goud voor elke dag. [ME-2] Er zit 58,5% goud in. [ME-1, ME-2]
:::

::: scene
alt: Twee ringen naast elkaar. [app]
note: De kleuren zijn niet precies. [app]
share: 58,5 [ME-1]
ring: De ring | Dit is wat je ziet. [ME-3]
gold: Het goud | De rest wordt grijs. [ME-1]
label-rest: Andere metalen [ME-1]
:::

## Wat erin zit [ME-4]
Goud is zacht. [ME-4] Koper maakt het harder. [ME-4] Dat mengsel is een *legering*. [ME-2]

- Zilver maakt het bleker. [ME-4]
- Koper maakt het roder. [ME-2, ME-4]

| | 14 karaat | 18 karaat [ME-1] |
|---|---|---|
| Goud | 58,5% | 75% [ME-1] |
| Stempel | 585 | 750 [ME-7] |

Je kunt het [in de app](app) proberen.

::: local
In Nederland staat het stempel binnenin. [ME-9]
:::

## Waar het stempel staat
1. Doe de ring af. [app]
2. Kijk aan de binnenkant. [ME-5]

::: questions
### Buigt het?
Een dunne ring wel. [ME-3] Is x < y & y > z?
:::

::: sources
ME-1: Waar het stempel voor staat.
ME-2: Wat er met goud gemengd is.
ME-3: Wat jaren dragen doet.
ME-4: Wat koper doet.
ME-5: Waar het stempel staat.
ME-9: Waar het stempel in Nederland staat.
:::
`;

/** The same with a link to another article, which has to be there. */
const LINKED = { en: EN.replace('[in the app](app).', '[in the app](app), or read about [the *stamp*](guide:stamp).'), nl: NL.replace('[in de app](app) proberen.', '[in de app](app) proberen, of lees over [het *stempel*](guide:stamp).') };
/** One change in both languages: `change(text, language)`. */
const both = (change) => ({ en: change(EN, 'en'), nl: change(NL, 'nl') });

const START = { 'docs/guide/guide.json': JSON.stringify(GUIDE), ...HOW, 'docs/research/guide/metals.md': FACTS };

/** The same text under another title, for articles of which only the place counts. */
const titled = (text, title) => text.replace(/^title: .*$/m, `title: ${title}`);

/** The files of an article: `theme`, `status`, `en`, `nl`, `title`, and `passed`, the days on which its lines passed. */
function article(id, { theme = 'metals', status = 'live', title = null, en = EN, nl = NL, passed = ['2026-12-28'], scene = { control: 'switch' }, facts = [], files = stills(id) } = {}) {
  const own = {
    [`docs/guide/${id}/article.json`]: JSON.stringify(plan({ theme, status, address: { en: `${id}-en`, nl: `${id}-nl` }, facts, ...(scene ? { scene } : { scene: undefined }) })),
    ...(en === null ? {} : { [`docs/guide/${id}/en.md`]: title ? titled(en, title) : en }),
    ...(nl === null ? {} : { [`docs/guide/${id}/nl.md`]: title ? titled(nl, `${title} (nl)`) : nl }),
    ...files,
  };
  const view = readArticle(id, filesOf({ ...START, ...own }), GUIDE);
  const check = { facts: {}, en: {}, nl: {} };
  let at = 0;
  for (const language of ['en', 'nl']) if (view.texts[language]) for (const item of itemsOf(view, language)) check[placeOf(item, language)][item.sum] = passed[Math.min(at++, passed.length - 1)];
  // A PASS of a line that has changed since says nothing about the page.
  check.en['1:gone'] = '2027-05-05';
  return { ...own, [`docs/guide/${id}/check.json`]: JSON.stringify(check) };
}

const site = (...articles) => filesOf(Object.assign({}, START, ...articles));
const made = (...articles) => pagesOf(site(...articles));
const STAMP = article('stamp', { theme: 'history', title: 'What does the stamp say?', passed: ['2026-12-20'] });
const page = (language = 'en', ...more) => made(article('gold'), STAMP, ...more).get(language === 'en' ? 'en/guide/gold-en/index.html' : 'nl/gids/gold-nl/index.html');

/** What a reader sees of a piece of HTML: the words, with the numbers of sources as ^1,2^. */
const seen = (html) => html.replace(/<sup[^>]*>([\s\S]*?)<\/sup>/g, (_, inside) => `^${[...inside.matchAll(/>(\d+)</g)].map((match) => match[1]).join()}^`).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');
/** The inside of the first element that opens like this, up to its own end. */
function inside(html, opening) {
  const from = html.indexOf(opening);
  assert.ok(from >= 0, `${opening} is not there`);
  const name = opening.match(/^<(\w+)/)[1];
  let deep = 0;
  for (const tag of html.slice(from).matchAll(new RegExp(`<(/?)${name}\\b[^>]*>`, 'g'))) {
    deep += tag[1] ? -1 : 1;
    if (!deep) return html.slice(from, from + tag.index + tag[0].length);
  }
  throw new Error(`${opening} has no end`);
}
/** The elements that stand directly in this one, each by its own opening tag. */
function children(html) {
  const found = [];
  const single = /^<(?:img|source|link|meta|br|path|circle)\b/;
  let deep = 0;
  for (const [tag] of html.matchAll(/<\/?\w+\b[^>]*>/g)) {
    if (tag.startsWith('</')) { deep -= 1; continue; }
    if (deep === 1) found.push(tag);
    if (!single.test(tag)) deep += 1;
  }
  return found;
}
const every = (html, pattern) => [...html.matchAll(pattern)].map((match) => match[1]);
const hrefs = (html) => every(html, /\bhref="([^"]*)"/g).map((address) => address.replaceAll('&amp;', '&'));

// ── Which pages there are ───────────────────────────────────────────────────

test('without an article there is no page: only a sitemap with the app, and no links for its info notes', () => {
  const files = made();
  assert.deepEqual([...files.keys()].sort(), ['guide/links.json', 'sitemap.xml']);
  assert.equal(files.get('guide/links.json'), '{}\n');
  assert.equal(files.get('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}/</loc></url>\n</urlset>\n`);
});

test('an article is a page in each language, and with the first one come the overviews and "How we make these articles"', () => {
  assert.deepEqual([...made(article('gold')).keys()].sort(), [
    'en/guide/gold-en/index.html', 'en/guide/how-we-make-these-articles/index.html', 'en/guide/index.html', 'guide/links.json',
    'nl/gids/gold-nl/index.html', 'nl/gids/hoe-we-deze-artikelen-maken/index.html', 'nl/gids/index.html', 'sitemap.xml',
  ]);
});

test('the same sources give the same bytes, whatever the order in which they were found', () => {
  const files = [article('gold'), STAMP, article('width', { theme: 'choosing' })];
  const one = made(...files);
  const other = made(...files.reverse());
  assert.deepEqual([...one].sort(), [...other].sort());
  for (const content of one.values()) assert.ok(content.endsWith('\n') && !content.includes('\r'));
});

// ── The order and the words of a page ───────────────────────────────────────

test('a page has the order of D166', () => {
  const html = page();
  const order = ['<nav class="path"', '<h1', 'class="answer"', '<figure class="scene"', 'Sources last checked on', 'How we make these articles', '<h2>What is in it', '<h2>Where the stamp stands', 'Does it bend?', 'class="button"', '<h2>Read next', '<h2>Sources'];
  const at = order.map((mark) => { assert.ok(html.includes(mark), mark); return html.indexOf(mark); });
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
});

test('every page has one shape: an opening, and sections of a heading with what belongs to it', () => {
  // So the stylesheet can put each heading beside its section, and the scene beside the answer (D204).
  const pages = made(article('gold'), STAMP, day('a', 'metals', '2026-12-01'), article('b', { title: 'b', status: 'withdrawn' }));
  for (const [path, html] of pages) {
    if (!path.endsWith('.html')) continue;
    const main = inside(html, '<main');
    const [first] = children(main.replace(/^<main>\s*<article>/, '<main>'));
    assert.match(first, /^<div class="opening(?: with-scene)?">$/, path);
    assert.equal(first.includes('with-scene'), main.includes('<figure class="scene"'), path);
    for (const match of main.matchAll(/<section\b[^>]*>/g)) {
      const own = children(inside(main.slice(match.index), match[0]));
      assert.equal(own.length, 2, `${path}: ${own.join(' ')}`);
      assert.equal(own[0], '<h2>', path);
    }
  }
  // The opening of an article: the path, the question, the answer, the scene, and the day beside the page of D181.
  assert.deepEqual(children(inside(page(), '<div class="opening')).map((tag) => tag.match(/^<(\w+)(?: class="(\w+)")?/).slice(1).filter(Boolean).join('.')), ['nav.path', 'h1', 'div.answer', 'figure.scene', 'p.checked']);
});

test('what a text says before its first heading has a section without one', () => {
  const html = page('en', article('gold', { en: EN.replace('## What is in it', 'Two metals are never the same. [ME-4]\n\n## What is in it'), nl: NL.replace('## Wat erin zit', 'Twee metalen zijn nooit hetzelfde. [ME-4]\n\n## Wat erin zit') }));
  const [first] = [...html.matchAll(/<section[^>]*>/g)].map((match) => inside(html.slice(match.index), match[0]));
  assert.deepEqual(children(first), ['<div class="text">']);
  assert.equal(seen(first), 'Two metals are never the same.^4^');
});

test('a heading that only one language has gets a section like any other', () => {
  const html = page('en', article('gold', { en: EN.replace('::: local\n', '::: local\n## The leopard [ME-6]\n') }));
  const heads = [...html.matchAll(/<section[^>]*>/g)].map((match) => seen(inside(inside(html.slice(match.index), match[0]), '<h2')));
  assert.deepEqual(heads, ['What is in it^4^', 'The leopard^5^', 'Where the stamp stands', 'More questions', 'Read next', 'Sources']);
});

test('the follow-up questions come behind the sections, wherever the text has them, and what stands behind them belongs to the section before', () => {
  const early = (text) => { const [questions] = text.match(/::: questions[\s\S]*?\n:::\n\n/); return text.replace(questions, '').replace(/^::: local$/m, () => `${questions}::: local`); };
  const files = article('gold', both(early));
  const html = page('en', files);
  const sections = [...html.matchAll(/<section[^>]*>/g)].map((match) => inside(html.slice(match.index), match[0]));
  assert.deepEqual(sections.map((each) => seen(inside(each, '<h2'))), ['What is in it^4^', 'Where the stamp stands', 'More questions', 'Read next', 'Sources']);
  assert.ok(seen(sections[0]).endsWith('In Britain the stamp is a leopard.^5^'));
  assert.equal(html, page('en', article('gold')));
});

test('the head of the page has the name, the guide and the other language, and the path names the theme', () => {
  const html = page();
  const head = inside(html, '<header');
  assert.deepEqual(hrefs(head), ['/', '/en/guide/', '/nl/gids/gold-nl/']);
  assert.equal(seen(head).replace(/\W+/g, ' '), 'Ringcreator Ring guide EN NL');
  const path = inside(html, '<nav class="path"');
  assert.equal(seen(path), 'Ring guide › Metals');
  // The theme has no page of its own yet, so it goes to its place in the overview.
  assert.deepEqual(hrefs(path), ['/en/guide/', '/en/guide/#metals']);
  assert.ok(made(article('gold')).get('en/guide/index.html').includes('id="metals"'));
  const dutch = page('nl');
  assert.deepEqual(hrefs(inside(dutch, '<header')), ['/', '/nl/gids/', '/en/guide/gold-en/']);
  assert.equal(seen(inside(dutch, '<nav class="path"')), 'Ringengids › Metalen');
});

test('every block of a text stands on the page: paragraphs, lists, a table, a local part, questions', () => {
  const html = page();
  assert.equal(seen(inside(html, '<h1')), 'Which gold fits?');
  const sections = [...html.matchAll(/<section[^>]*>/g)].map((match) => inside(html.slice(match.index), match[0]));
  const [first, second, questions] = sections;
  assert.equal(seen(inside(first, '<h2')), 'What is in it^4^');
  assert.deepEqual(every(first, /<li>([\s\S]*?)<\/li>/g).map(seen), ['Silver makes it paler.^4^', 'Copper makes it redder.^1,4^']);
  assert.ok(first.includes('<ul>') && second.includes('<ol>'));
  assert.ok(first.includes('That mixture is an <em>alloy</em>.'));
  assert.deepEqual(every(first, /<th scope="col"[^>]*>([\s\S]*?)<\/th>/g).map(seen), ['14 karat', '18 karat^2^']);
  assert.deepEqual(every(first, /<th scope="row"[^>]*>([\s\S]*?)<\/th>/g).map(seen), ['Gold', 'Stamp']);
  assert.ok(seen(first).endsWith('In Britain the stamp is a leopard.^5^'));
  assert.equal(seen(inside(questions, '<h2')), 'More questions');
  assert.equal(seen(inside(questions, '<h3')), 'Does it bend?');
  assert.ok(seen(page('nl')).includes('In Nederland staat het stempel binnenin.'));
  assert.equal(seen(page('nl')).includes('Britain'), false);
});

/**
 * The page of an article with these rows in the place of its table, in both languages. Its facts come from as many documents.
 * By then ME-2 has the number 1, ME-1 has 2, ME-3 has 3 and ME-4 has 4, and the others follow as the rows show them.
 */
const withTable = (rows, language = 'en') => {
  const numbers = Array.from({ length: 9 }, (_, index) => `ME-${index + 1}`);
  const text = (source) => source.replace(/^\| \|[\s\S]*?\n\n/m, `${rows.map((row) => `| ${row} |`).join('\n')}\n\n`)
    .replace(/^::: sources[\s\S]*/m, `::: sources\n${numbers.map((number) => `${number}: What it shows.`).join('\n')}\n:::\n`);
  return made(article('gold', { en: text(EN), nl: text(NL) }), { 'docs/research/guide/metals.md': factFile(numbers.map((number) => fact(number))) }).get(language === 'en' ? 'en/guide/gold-en/index.html' : 'nl/gids/gold-nl/index.html');
};

test('a row of source numbers stays whole, and one of more than six breaks only where three or more stand on both sides', () => {
  const together = (count) => {
    const facts = Array.from({ length: count }, (_, index) => `ME-${index + 1}`).join(', ');
    const [, isLong, row] = withTable(['Gold | Ring', '---|---', `soft | bends [${facts}]`]).match(/>bends<sup class="refs( long)?">([\s\S]*?)<\/sup>/);
    const groups = row.replace(/<[^>]+>/g, '').split(' ').map((group) => group.split('\u00a0').length);
    return isLong ? groups : groups.length;
  };
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(together), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([7, 8, 9].map(together), [[3, 4], [3, 5], [3, 3, 3]]);
});

test('in a table a short bracket stays whole, and so does a short cell where the table has the room', () => {
  // A cell that stays on one line stands between < and > here, and a space at which nothing breaks is a ~.
  const cells = (...rows) => [...inside(withTable(rows), '<table').matchAll(/<t[hd]( [^>]*)?>([\s\S]*?)<\/t[hd]>/g)]
    .map(([, attributes = '', own]) => { const text = own.replace(/<sup[\s\S]*<\/sup>/, '').replaceAll('\u00a0', '~'); return attributes.includes(' class="whole"') ? `<${text}>` : text; });
  assert.deepEqual(cells('Country | Karat (% gold) | Good to know', '---|---|---', 'United Kingdom | 9 (37.5) | It needs a hallmark above a certain weight. [ME-1]', 'Belgium | 8 (over 33.3) | For *each* one. [ME-2]'), [
    'Country', '<Karat (%~gold)>', '<Good to know>',
    '<United Kingdom>', '<9 (37.5)>', 'It needs a hallmark above a certain weight.',
    'Belgium', '<8 (over 33.3)>', '<For <em>each</em> one.>',
  ]);
  // Of 20 characters a cell is short, and of 21 not any more. Of 10 with its brackets a bracket is.
  assert.deepEqual(cells('Four words of twenty | This is of twenty-one', '---|---', 'a (ten long) | a (eleven ch) [ME-1]'), ['<Four words of twenty>', 'This is of twenty-one', '<a (ten~long)>', '<a (eleven ch)>']);
  // The room is 64 characters: here 20 and 20, and 18 with three source numbers, which count for two each. With one more nothing is held.
  // The names of the rows still are, because beside the longest words of the others, 6 and 8 and the 6 of the numbers, there is room.
  const three = (last) => cells(`Four words of twenty | Four words of twenty | ${last} [ME-1, ME-2, ME-3]`, '---|---|---', 'a b | c | d');
  assert.deepEqual(three('eighteen and marks'), ['<Four words of twenty>', '<Four words of twenty>', '<eighteen and marks>', '<a b>', 'c', 'd']);
  assert.deepEqual(three('these nineteen long'), ['<Four words of twenty>', 'Four words of twenty', 'these nineteen long', '<a b>', 'c', 'd']);
  // 20 and 44 are 64: with a word of 45 beside them the names break too.
  const names = (word) => cells(`Four words of twenty | ${word} is long`, '---|---', 'a b | c [ME-1]');
  assert.deepEqual([44, 45].map((count) => names('x'.repeat(count)).filter((cell) => /^<?(?:Four|a b)/.test(cell))), [['<Four words of twenty>', '<a b>'], ['Four words of twenty', 'a b']]);
  // Of a cell that may break the longest word counts: 30 and 14 and 20 are 64 again.
  const long = (word) => cells(`${word} is long | fourteen of it | Four words of twenty`, '---|---|---', 'a | b | c')[1];
  assert.deepEqual([30, 31].map((count) => long('x'.repeat(count))), ['<fourteen of it>', 'fourteen of it']);
  // Of a row of nine source numbers three stay with the word, and six are never parted: 18 and 6, and 12 and 12, are 24, beside 20 and 20.
  const last = (words, count) => cells('Four words of twenty | Four words of twenty | x', '---|---|---', `a | b | ${words} [${Array.from({ length: count }, (_, index) => `ME-${index + 1}`).join(', ')}]`)[1];
  assert.deepEqual([last('eighteen and marks', 9), last('these nineteen long', 9), last('twelve in it', 6), last('thirteen here', 6)], ['<Four words of twenty>', 'Four words of twenty', '<Four words of twenty>', 'Four words of twenty']);
  // After the first three the next five of eight stay together, and take ten characters, also under a word of one: 20 and 34 and 10 are 64.
  const five = (first) => cells(`Four words of twenty | ${first} | x`, '---|---|---', `a | b | 9 [${Array.from({ length: 8 }, (_, index) => `ME-${index + 1}`).join(', ')}]`)[0];
  assert.deepEqual([34, 35].map((count) => five('x'.repeat(count))), ['<Four words of twenty>', 'Four words of twenty']);
});

test('a figure stays with the unit behind it, and a day with its month, wherever a text runs on; in the title and in a table the room decides', () => {
  const held = (text) => text.replaceAll('~', '\u00a0');
  const change = (text, language) => text
    .replace(/^title: .*$/m, language === 'en' ? 'title: Is 14 karat gold hard?' : 'title: Is 14 karaat goud hard?')
    .replace(/(It holds|Er zit) 58[.,]5%[^.]*\./, language === 'en' ? 'A 14 karat ring of 1.5 mm holds 58.5 percent gold, 3 grams, in 24 parts, at 120 HV, since 1 July 2020 and for 5 couples.' : 'Een ring van 14 karaat van 1,5 mm heeft 58,5 procent goud, 3 gram, in 24 delen, bij 120 HV, sinds 1 juli 2020 en voor 5 stellen.')
    .replace(/^\| (?:Stamp|Stempel) .*$/m, language === 'en' ? '| 9 karat | 37.5 percent | 1 July [ME-7] |' : '| 9 karaat | 37,5 procent | 1 juli [ME-7] |')
    .replace(/^(note: )[^[]*/m, language === 'en' ? '$1In 18 karat it is paler. ' : '$1In 18 karaat is het bleker. ');
  const [en, nl] = ['en', 'nl'].map((language) => { const { en: one, nl: other } = both(change); return made(article('gold', { en: one, nl: other }), STAMP).get(language === 'en' ? 'en/guide/gold-en/index.html' : 'nl/gids/gold-nl/index.html'); });
  assert.ok(en.includes(held('A 14~karat ring of 1.5~mm holds 58.5~percent gold, 3~grams, in 24~parts, at 120~HV, since 1~July 2020 and for 5 couples.')), inside(en, '<div class="answer"'));
  assert.ok(nl.includes(held('Een ring van 14~karaat van 1,5~mm heeft 58,5~procent goud, 3~gram, in 24~delen, bij 120~HV, sinds 1~juli 2020 en voor 5 stellen.')), inside(nl, '<div class="answer"'));
  assert.ok(en.includes(held('In 18~karat it is paler.')) && nl.includes(held('In 18~karaat is het bleker.')));
  assert.match(en, /<h1>Is 14 karat gold hard\?/);
  assert.deepEqual(rowsIn(en)[1].map((cell) => cell.replace(/<sup[\s\S]*/, '')), ['9 karat', '37.5 percent', '1 July']);
  // The day on the page has its month beside it as well.
  assert.ok(en.includes(held('on 19~December 2026')) && nl.includes(held('op 19~december 2026')), seen(inside(en, '<p class="checked"')));
});

test('without the 3D the positions of the scene stand below its picture as a list, with the note', () => {
  const figure = inside(page(), '<figure class="scene"');
  assert.deepEqual(every(figure, /<li[^>]*>([\s\S]*?)<\/li>/g).map(seen), ['The ring This is what you see.^3^', 'The gold The rest turns grey.^2^']);
  assert.ok(seen(figure).endsWith('The colours are not exact.'));
  const [img] = figure.match(/<img[^>]*>/);
  assert.match(img, / src="\/guide\/pictures\/gold\/phone\.webp"/);
  assert.match(img, / alt="Two rings side by side\."/);
  const [laptop] = figure.match(/<source[^>]*>/);
  assert.match(laptop, / media="\(min-width: 900px\)"/);
  assert.match(laptop, / srcset="\/guide\/pictures\/gold\/laptop\.webp"/);
  // With its size the picture takes its place before it is loaded.
  for (const tag of [img, laptop]) assert.match(tag, / width="\d+" height="\d+"/);
  // For the scene, once it runs: its figures, the words of its labels, and what the control is for.
  assert.match(figure, /data-scene="gold"/);
  assert.deepEqual(['en', 'nl'].map((language) => page(language).match(/<ul class="positions" aria-label="([^"]*)"/)[1]), [GUIDE.words.en.positions, GUIDE.words.nl.positions]);
  assert.deepEqual(JSON.parse(figure.match(/data-figures="([^"]*)"/)[1].replaceAll('&quot;', '"')), { share: 58.5 });
  assert.ok(figure.includes('data-label="rest"') && seen(figure).includes('Other metals'));
  assert.deepEqual(JSON.parse(inside(page('nl'), '<figure class="scene"').match(/data-figures="([^"]*)"/)[1].replaceAll('&quot;', '"')), { share: 58.5 });
});

test('beside a slider stand two buttons, and the page has their names; other controls have none', () => {
  const slider = (text) => text.replace(/^ring: /m, '4.5: ').replace(/^gold: /m, '8: ');
  const files = article('gold', { scene: { control: 'slider', min: 2, max: 10, step: 0.5, start: 4 }, en: slider(EN), nl: slider(NL) });
  const names = (html) => [html.match(/ data-less="([^"]*)"/)?.[1] ?? null, html.match(/ data-more="([^"]*)"/)?.[1] ?? null];
  assert.deepEqual([names(page('en', files)), names(page('nl', files)), names(page())], [['Less', 'More'], ['Minder', 'Meer'], [null, null]]);
  assert.deepEqual([GUIDE.words.en.less, GUIDE.words.nl.more], ['Less', 'Meer']);
});

test('a page with a scene loads the script that starts it, and no other page loads anything', () => {
  const scripts = (html) => every(html, /(<script[\s\S]*?<\/script>)/g);
  const picture = (text) => text.replace(/::: scene[\s\S]*?\n:::/, '::: picture\nfile: strip.webp\nalt: A strip. [app]\ncaption: A strip becomes a ring. [ME-3]\n:::');
  const pages = made(article('gold'), article('strip', { scene: null, en: picture(EN), nl: picture(NL), files: { 'guide/pictures/strip/strip.webp': webp(1200, 500) } }), article('old', { status: 'withdrawn' }));
  const own = ['en/guide/gold-en/index.html', 'nl/gids/gold-nl/index.html'];
  for (const [path, html] of pages) if (path.endsWith('.html')) assert.deepEqual(scripts(html), own.includes(path) ? ['<script type="module" src="/guide/page.js"></script>'] : [], path);
  assert.ok(own.every((path) => pages.has(path)), [...pages.keys()].join(' '));
});

test('a picture in the place of a scene has its caption and its credit, and its own size', () => {
  const picture = (language) => (language === 'en' ? EN : NL).replace(/::: scene[\s\S]*?\n:::/, '::: picture\nfile: strip.webp\nalt: A strip <bent>. [app]\ncaption: A strip becomes a ring. [ME-3]\ncredit: Drawing: Ringcreator\n:::');
  const html = page('en', article('gold', { scene: null, en: picture('en'), nl: picture('nl'), files: { 'guide/pictures/gold/strip.webp': webp(1200, 500) } }));
  const figure = inside(html, '<figure');
  assert.match(figure, /<img src="\/guide\/pictures\/gold\/strip\.webp" alt="A strip &lt;bent&gt;\." width="1200" height="500"/);
  assert.equal(seen(figure), 'A strip becomes a ring.^3^ Drawing: Ringcreator');
});

test('without a scene the first picture of the text stands beside the answer, and the numbers of the sources follow it there', () => {
  const later = (text) => text.replace(/::: scene[\s\S]*?\n:::\n\n/, '').replace(/^::: local$/m, '::: picture\nfile: strip.webp\nalt: A strip. [app]\ncaption: A strip becomes a ring. [ME-5]\n:::\n\n::: local');
  const html = page('en', article('gold', { scene: null, ...both(later), files: { 'guide/pictures/gold/strip.webp': webp(1200, 500) } }));
  const opening = inside(html, '<div class="opening');
  assert.deepEqual(children(opening).at(-2), '<figure class="picture">');
  // ME-2 and ME-1 in the answer, then ME-5 under the picture, then ME-4 in the first heading.
  assert.equal(seen(inside(opening, '<figure')), 'A strip becomes a ring.^3^');
  assert.equal(seen(inside(html, '<section')).startsWith('What is in it^4^'), true);
});

test('the first picture is there at once, and the others wait until a reader comes near', () => {
  // D171: the picture does not wait for a script either.
  assert.equal(/<img[^>]*>/.exec(inside(page(), '<figure class="scene"'))[0].includes('loading'), false);
  const picture = (text) => text.replace(/::: scene[\s\S]*?\n:::/, '::: picture\nfile: strip.webp\nalt: A strip. [app]\n:::');
  const files = article('gold', { scene: null, ...both(picture), files: { 'guide/pictures/gold/strip.webp': webp(1200, 500) } });
  assert.equal(/<img[^>]*>/.exec(page('en', files))[0].includes('loading'), false);
  const overview = made(day('a', 'metals', '2026-12-01'), day('b', 'size', '2026-12-03')).get('en/guide/index.html');
  assert.deepEqual([...overview.matchAll(/<img[^>]*>/g)].map(([tag]) => tag.includes('loading="lazy"')), [false, true]);
});

test('the size of a picture is read from its first bytes', () => {
  assert.deepEqual(sizeOf(webp(1320, 744)), { width: 1320, height: 744 });
  // Without loss: 14 bits for the width less one, and 14 for the height less one, behind a byte 2F. 300 × 200: 299 | 199 << 14.
  const lossless = Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBPVP8L\0\0\0\0\x2f', 'latin1'), Buffer.alloc(8)]);
  lossless.writeUInt32LE(299 + 199 * 16_384, 21);
  assert.deepEqual(sizeOf(lossless), { width: 300, height: 200 });
  // With more than a picture in it: 24 bits each, less one, behind the four bytes of its flags.
  const extended = Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBPVP8X\0\0\0\0\0\0\0\0', 'latin1'), Buffer.alloc(8)]);
  extended.writeUIntLE(1_199, 24, 3);
  extended.writeUIntLE(499, 27, 3);
  assert.deepEqual(sizeOf(extended), { width: 1200, height: 500 });
  assert.deepEqual(sizeOf(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 210.5">')), { width: 640, height: 210.5 });
  // A JPEG holds them in the head of its frame: FF C0, the length, the depth, the height and the width.
  assert.deepEqual(sizeOf(JPEG), { width: 1200, height: 630 });
  assert.equal(sizeOf(Buffer.from('nothing')), null);
});

test('what a text holds cannot become part of the page itself', () => {
  const html = page();
  assert.ok(html.includes('Is x &lt; y &amp; y &gt; z?'));
  assert.ok(html.includes('<meta name="description" content="Gold differs in &quot;what&quot; is mixed with it.">'));
  assert.ok(seen(inside(html, '<section class="sources"')).includes('The refiner <Oro & Sons>'));
  assert.ok(html.includes('href="https://example.org/alloys?a=1&amp;b=2"'));
  // The same in a title, the name of a position and a caption, on the page itself, in its head and in the lists of other pages.
  const sharp = (text) => text.replace(/^title: .*$/m, 'title: Is <b>14</b> "less" & soft?').replace(/^ring: .*$/m, 'ring: The <i>ring</i> | A & B. [ME-3]').replace(/^::: local$/m, '::: picture\nfile: a.webp\nalt: A "ring". [ME-4]\ncaption: A <u>ring</u>. [ME-5]\n:::\n\n::: local');
  const files = [article('gold', { ...both(sharp), files: { ...stills('gold'), 'guide/pictures/gold/a.webp': webp(1000, 640) } }), STAMP];
  const title = 'Is &lt;b&gt;14&lt;/b&gt; &quot;less&quot; &amp; soft?';
  const own = made(...files).get('en/guide/gold-en/index.html');
  for (const part of [`<title>${title} · Ringcreator</title>`, `<meta property="og:title" content="${title}">`, `<h1>${title}</h1>`, '<b>The &lt;i&gt;ring&lt;/i&gt;</b> A &amp; B.', 'A &lt;u&gt;ring&lt;/u&gt;.', 'alt="A &quot;ring&quot;."']) assert.ok(own.includes(part), part);
  for (const other of ['en/guide/index.html', 'en/guide/stamp-en/index.html']) assert.ok(made(...files).get(other).includes(`<span class="title">${title}</span>`), other);
});

// ── Sources, the day, links ─────────────────────────────────────────────────

// ── What a table draws ──────────────────────────────────────────────────────

/** The rows of a table on a page, and the cells of each as HTML. */
const rowsIn = (html) => every(inside(html, '<tbody'), /<tr[^>]*>([\s\S]*?)<\/tr>/g).map((row) => [...row.matchAll(/<(t[hd])\b[^>]*>([\s\S]*?)<\/\1>/g)].map((match) => match[2]));
/** The shapes in a piece of HTML, each with its attributes. */
const shapes = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b([^>]*)>`, 'g'))].map(([, own]) => Object.fromEntries([...own.matchAll(/([\w-]+)="([^"]*)"/g)].map((match) => [match[1], match[2]])));
/** The bar of a cell: its colour, where it begins and how long it is. The pale track under it and the light on it are not the bar. */
const barIn = (cell) => shapes(cell, 'rect').filter((each) => !['base', 'shine'].includes(each.class)).map((each) => [each.class ?? 'grey', each.x, each.width]);
/** The blue lines of a cell, from and to. An end stands upright, so it begins and ends at one place. */
const linesIn = (cell) => shapes(cell, 'line').map((each) => [each.x1, each.x2]);

test('a bar stands on the scale of its column: from 0 to its figure, and a range from the one to the other with a measure above it', () => {
  // On a scale of 0 to 200, 150 is 75 percent of the way, 20 to 30 are 10 to 15, and 130 to 180 are 65 to 90.
  const html = withTable(['Metal | Hardness, in HV', '---|bar 0-200 gold', 'Pure gold | 20 to 30 [ME-1]', '18 karat | 130 to about 180 [ME-2, ME-3]', 'One mixture | about 150 [ME-4]', 'Another | nobody knows [ME-5]']);
  const cells = rowsIn(html).map(([, cell]) => cell);
  assert.deepEqual(cells.map(barIn), [[['gold', '10%', '5%']], [['gold', '65%', '25%']], [['gold', '0%', '75%']], []]);
  assert.deepEqual(cells.map(linesIn), [[['10%', '15%'], ['10%', '10%'], ['15%', '15%']], [['65%', '90%'], ['65%', '65%'], ['90%', '90%']], [], []]);
  // The words and their sources say the same, so the drawing is for the eye alone. Without a figure there is none.
  assert.deepEqual(cells.map((cell) => cell.match(/^([\s\S]*?)(<svg[^>]*>|$)/).slice(1)).map(([words, drawing]) => [seen(words), drawing.includes('aria-hidden="true"')]), [['20 to 30^2^', true], ['130 to about 180^1,3^', true], ['about 150^4^', true], ['nobody knows^5^', false]]);
  // The first column names the rows and draws nothing.
  assert.ok(rowsIn(html).every(([name]) => !name.includes('<svg')));
});

test('the ends of a scale stand once under its column, in the figures of the language', () => {
  const foot = (rows, language) => [...inside(withTable(rows, language), '<table').matchAll(/<tfoot([^>]*)>([\s\S]*?)<\/tfoot>/g)].map(([, own, row]) => [own.trim(), ...every(row, /<td[^>]*>([\s\S]*?)<\/td>/g).map(seen)]);
  const rows = ['Ring | Width, in mm | Kind | Year', '---|bar 0-2.5|---|bar 1920-1960', 'One | 2 | plain | 1926 [ME-1]', 'Two | 1.5 | flat | 1950 [ME-2]'];
  assert.deepEqual(foot(rows), [['aria-hidden="true"', '', '0 2.5', '', '1920 1960']]);
  assert.deepEqual(foot(rows, 'nl'), [['aria-hidden="true"', '', '0 2,5', '', '1920 1960']]);
  assert.deepEqual(foot(['Ring | Kind', '---|---', 'One | plain [ME-1]']), []);
});

test('on a scale that does not begin at 0 one figure is a point, and a column without a colour is grey', () => {
  // From 1920 to 1960 are 40 years: 1926 is 15 percent of the way, and 1929 to 1939 are 22.5 to 47.5.
  const [point, range] = rowsIn(withTable(['What | When', '---|bar 1920-1960', 'A campaign | 1926 [ME-1]', 'Hard years | 1929 to 1939 [ME-2]'])).map(([, cell]) => cell);
  assert.deepEqual([barIn(point), shapes(point, 'circle').map((each) => [each.class ?? 'grey', each.cx]), linesIn(point)], [[], [['grey', '15%']], [['15%', '15%']]]);
  assert.deepEqual([barIn(range), shapes(range, 'circle')], [[['grey', '22.5%', '25%']], []]);
});

/** The way round a ring through the middle of its band, of which the radius is 19 of the 48 px. */
const ROUND = 2 * Math.PI * 19;
/** What a ring shows: each part with its colour, from and to in percent of the way round, begun at the top. */
const partsIn = (cell) => shapes(cell, 'circle').filter((each) => !['rest', 'cuts'].includes(each.class)).map((each) => {
  const from = 0 - Number(each['stroke-dashoffset'] ?? 0);
  const to = from + Number(each['stroke-dasharray']?.split(' ')[0] ?? ROUND);
  return [each.class ?? 'grey', ...[from, to].map((at) => Math.round((100 * at) / ROUND))];
});
const has = (cell, name) => shapes(cell, 'circle').filter((each) => each.class === name);

test('a ring shows its share before the figure, on a pale whole, and is cut into its parts when there are at most 24', () => {
  // 18 of 24 parts are 75 percent, 6 are 25, and 15 of 100 are 15.
  const table = (...rows) => rowsIn(withTable(['Name | Share', ...rows]));
  const [some, few, all, none] = table('---|ring 24 gold', 'One | 18 [ME-1]', 'Two | 6 [ME-2]', 'Three | 24 [ME-3]', 'Four | none [ME-4]').map(([, cell]) => cell);
  assert.deepEqual([some, few, all, none].map(partsIn), [[['gold', 0, 75]], [['gold', 0, 25]], [['gold', 0, 100]], []]);
  assert.deepEqual([some, few, all, none].map((cell) => [has(cell, 'rest').length, seen(cell)]), [[1, '18^2^'], [1, '6^1^'], [1, '24^3^'], [0, 'none^4^']]);
  assert.ok(some.indexOf('<svg') < some.indexOf('18') && some.includes('aria-hidden="true"'));
  // Each of the 24 parts has its cut of 1 px: together they are the whole way round.
  const [cut, between] = has(some, 'cuts')[0]['stroke-dasharray'].split(' ').map(Number);
  assert.deepEqual([cut, Math.round((cut + between) * 24 * 10) / 10], [1, 119.4]);
  // A ring of 100 parts has no cuts, and a ring without a colour is grey.
  const [[, hundred]] = table('---|ring 100', 'One | 15% [ME-1]', 'Two | 80% [ME-2]');
  assert.deepEqual([partsIn(hundred), has(hundred, 'cuts').length], [[['grey', 0, 15]], 0]);
});

test('a mixture is one ring before the name of its row, in which each metal has its share, and its head has a dot in the same colour', () => {
  // 75, 12.5 and 12.5: the parts end at 75, at 87.5 and at 100 percent, less half a pixel on either side of each cut.
  const html = withTable(['Colour | Gold, % | Silver, % | Copper, % | Hardness, in HV', '---|part gold|part silver|part copper|bar 0-200 gold', 'yellow | 75 | 12.5 | 12.5 | 150 [ME-1]', 'red | 75 | none | 25 | 165 [ME-2]', 'pure | 99.9 | none | none | 30 [ME-3]', 'unknown | none | none | none | 100 [ME-4]']);
  const rows = rowsIn(html);
  assert.deepEqual(rows.map(([name]) => partsIn(name)), [[['gold', 0, 75], ['silver', 75, 87], ['copper', 88, 100]], [['gold', 0, 75], ['copper', 75, 100]], [['gold', 0, 100]], []]);
  assert.deepEqual(rows.map((row) => row.map((cell) => seen(cell)).join(' | ')), ['yellow | 75 | 12.5 | 12.5 | 150^2^', 'red | 75 | none | 25 | 165^1^', 'pure | 99.9 | none | none | 30^3^', 'unknown | none | none | none | 100^4^']);
  // The cells of the shares have their figures alone, and there is no pale whole: the parts are the whole.
  assert.ok(rows.every((row) => row.slice(1, 4).every((cell) => !cell.includes('<svg'))) && rows.every(([name]) => !has(name, 'rest').length));
  assert.deepEqual(every(inside(html, '<thead'), /<th [^>]*>([\s\S]*?)<\/th>/g).map((head) => [head.match(/^<span class="dot (\w+)"><\/span>/)?.[1] ?? null, seen(head)]), [[null, 'Colour'], ['gold', 'Gold, %'], ['silver', 'Silver, %'], ['copper', 'Copper, %'], [null, 'Hardness, in HV']]);
  // A part as small as half a percent is still there: a cut takes at most half of what it stands in.
  const [[tiny]] = rowsIn(withTable(['Kind | Gold, % | Other, %', '---|part gold|part other', 'one | 99.5 | 0.5 [ME-1]']));
  const [, small] = shapes(tiny, 'circle');
  assert.ok(Number(small['stroke-dasharray'].split(' ')[0]) > 0.0024 * ROUND, small['stroke-dasharray']);
});

test('in a table of at most six rows a ring is 48 px and stands in a high row, and in a longer one it is 26 px without cuts', () => {
  const table = (count) => inside(withTable(['Country | Karat', '---|ring 24 gold', ...Array.from({ length: count }, (_, index) => `Land ${index} | 14 [ME-${index % 9 + 1}]`)]), '<table');
  const look = (html) => [...new Set(shapes(html, 'svg').map((each) => `${each.width} ${each.height} ${each.viewBox}`)), ...new Set(every(html, /<tr( class="[^"]*")?>/g).slice(1)), has(html, 'cuts').length];
  assert.deepEqual(look(table(6)), ['48 48 0 0 48 48', ' class="tall"', 6]);
  assert.deepEqual(look(table(7)), ['26 26 0 0 48 48', undefined, 0]);
  // Of a mixture the row says so: there the ring stands before a name, and on a phone above it.
  const mixture = (count) => inside(withTable(['Kind | Gold, % | Other, %', '---|part gold|part other', ...Array.from({ length: count }, (_, index) => `kind ${index} | 75 | 25 [ME-1]`)]), '<table');
  assert.deepEqual([look(mixture(6))[1], look(mixture(7))[1]], [' class="tall mixed"', undefined]);
});

test('a drawing takes its room in the 64 characters of a table: a ring 8 of them, or 5 in a longer one, a bar 12 at the least, and a dot 2', () => {
  /** Whether the short cells stay on one line, with one or two cells of 20 characters before the drawn one: that of the second column, because the first has the names. */
  const isWhole = (rows, cell = 'td') => withTable(rows).includes(`<${cell} class="whole">Four words of twenty`);
  const row = (last) => `Four words of twenty | Four words of twenty | ${last}`;
  const filled = (count, last) => Array.from({ length: count }, () => row(last));
  // 20 and 20, and 14 with a source number (2) and the ring (8) are 64. With one more nothing is held.
  assert.deepEqual(['fourteen of 18', 'fifteen, or 18.'].map((last) => isWhole([row('a'), '---|---|ring 24 gold', row(`${last} [ME-1]`)])), [true, false]);
  assert.deepEqual(['seventeen, or 181', 'an eighteen, or 18'].map((last) => isWhole([row('a'), '---|---|ring 1000 gold', ...filled(7, `${last} [ME-1]`)])), [true, false]);
  // Two bars of 12 and two cells of 20 are 64, however short their figures are.
  const bars = (first) => isWhole([`${first} | Four words of twenty | a | b`, '---|---|bar 0-9|bar 0-9', `${first} | Four words of twenty | 5 | 6 [ME-1]`]);
  assert.deepEqual([bars('Four words of twenty'), bars('twenty-one-letters-xx')], [true, false]);
  // The heads of the parts have their dots: 20 and the ring of the row (8), and twice 16 and 2, are 64.
  const parts = (head) => isWhole([`Four words of twenty | ${head} | sixteen-letters.`, '---|part gold|part silver', 'Four words of twenty | 75 | 25 [ME-1]'], 'th scope="col"');
  assert.deepEqual([parts('sixteen-letters.'), parts('seventeen-letters')], [true, false]);
});

test('the head of a part stays on one line with its dot when it has at most 12 characters, also in a table without room to hold other cells', () => {
  const heads = (name, first) => [...inside(withTable([`${first} | ${name} | Rest, %`, '---|part gold|part other', `${first} | 75 | 25 [ME-1]`]), '<thead').matchAll(/<th ([^>]*)>([\s\S]*?)<\/th>/g)]
    .map(([, own, head]) => [head.replace(/<[^>]+>/g, '').replaceAll('\u00a0', '~'), own.includes('class="whole"')])[1];
  for (const first of ['Kind', 'x'.repeat(60)]) assert.deepEqual(['Gold, %', 'Palladium, %'].map((name) => heads(name, first)), [['Gold,~%', true], ['Palladium,~%', true]], first);
  assert.deepEqual(heads('Palladium in %', 'x'.repeat(60)), ['Palladium in %', false]);
});

test('the names under a picture stand in its caption in their order, the sources of names and figures behind the caption, and a reason for no picture stands nowhere', () => {
  const picture = (text) => text.replace(/^::: local$/m, '::: picture\nfile: a.webp\nlimit: 37.5 [ME-3]\nalt: A row of rings. [ME-4]\ncaption: What more copper does. [ME-5]\nunder: Much silver | Alike | Much copper [ME-8]\n:::\n\n::: picture\nnone: A word has no shape.\n:::\n\n::: local').replace(/(ME-5: .*\n)/, '$1ME-8: Something else.\n');
  const html = page('en', article('gold', { en: picture(EN), nl: picture(NL), files: { ...stills('gold'), 'guide/pictures/gold/a.webp': webp(1320, 344) } }));
  const figure = inside(html, '<figure class="picture"');
  assert.deepEqual(every(inside(figure, '<ul class="names"'), /<li>([\s\S]*?)<\/li>/g), ['Much silver', 'Alike', 'Much copper']);
  // Before it ME-3 has 3 from the scene and ME-4 has 4. The names come first, so ME-8 is 5 and ME-5 is 6.
  assert.equal(seen(inside(figure, '<span class="caption"')), 'What more copper does.^3,5,6^');
  assert.ok(figure.indexOf('<ul class="names"') < figure.indexOf('<span class="caption"') && figure.includes('width="1320" height="344"'));
  assert.equal(html.includes('has no shape'), false);
  assert.equal(every(html, /(<figure class="picture")/g).length, 1);
  assert.equal(inside(page(), '<main').includes('class="names"'), false);
});

test('sources are numbered as the text first uses them, one number for a document, once behind lines in a row', () => {
  const html = page();
  // ME-2 is 1, ME-1 is 2 and so is ME-7, which stands in the same document, ME-3 is 3, ME-4 is 4, ME-6 is 5, ME-5 is 6.
  assert.equal(seen(inside(html, '<div class="answer"')), 'Take the harder gold for daily wear.^1^ It holds 58.5% gold.^1,2^');
  assert.ok(seen(html).includes('Gold is soft. Copper makes it harder.^4^ That mixture is an alloy.^1^'));
  assert.deepEqual(every(html, /<tr>([\s\S]*?)<\/tr>/g).map(seen), ['14 karat18 karat^2^', 'Gold58.5%75%^2^', 'Stamp585750^2^']);
  assert.ok(seen(html).includes('Take the ring off. Look on the inside.^6^'));
  const items = page('en', article('gold', both((text, language) => (language === 'en' ? text.replace('- Silver makes it paler. [ME-4]', '- Silver makes it paler. [ME-4] Copper does not. [ME-4]') : text.replace('- Zilver maakt het bleker. [ME-4]', '- Zilver maakt het bleker. [ME-4] Koper niet. [ME-4]')))));
  assert.ok(seen(items).includes('Silver makes it paler. Copper does not.^4^ Copper makes it redder.^1,4^'), seen(items));
  const list = inside(html, '<section class="sources"');
  assert.deepEqual(every(list, /<li id="source-(\d+)"/g), ['1', '2', '3', '4', '5', '6']);
  for (const number of every(html, /href="#source-(\d+)"/g)) assert.ok(list.includes(`id="source-${number}"`));
  // The local line of the Dutch page is another one, and so are the numbers behind it.
  assert.ok(seen(page('nl')).includes('In Nederland staat het stempel binnenin.^5^'));
});

test('the numbers follow the page: what a scene says stands above its note, and a caption above a credit, whatever their order in the text', () => {
  const scene = (text) => text.replace(/^note: (.*) \[app\]$/m, 'note: $1 [ME-5]');
  const html = page('en', article('gold', { en: scene(EN), nl: scene(NL) }));
  assert.ok(seen(inside(html, '<figure class="scene"')).endsWith('This is what you see.^3^ The gold The rest turns grey.^2^ The colours are not exact.^4^'), seen(inside(html, '<figure class="scene"')));
  const picture = (text) => text.replace(/^::: local$/m, '::: picture\nfile: a.webp\nalt: A ring. [ME-4]\ncredit: Bram. [ME-8]\ncaption: A ring on a table. [ME-5]\n:::\n\n::: local').replace(/(ME-5: .*\n)/, '$1ME-8: Something else.\n');
  const drawn = page('en', article('gold', { en: picture(EN), nl: picture(NL), files: { ...stills('gold'), 'guide/pictures/gold/a.webp': webp(1000, 640) } }));
  assert.equal(seen(inside(drawn, '<figure class="picture"')), 'A ring on a table.^5^ Bram.^6^');
});

test('a source has its name with its address, who publishes it, and what it shows', () => {
  const rows = every(inside(page(), '<section class="sources"'), /<li[^>]*>([\s\S]*?)<\/li>/g);
  assert.equal(seen(rows[0]), 'Alloys of gold · The refiner <Oro & Sons> What is mixed with gold.');
  // The dot stays with the name, so that no line begins with it.
  assert.ok(rows[0].includes('Alloys of gold</a>\u00a0· The refiner'), rows[0]);
  // Two facts of one law: the name is what their names begin with together.
  assert.equal(seen(rows[1]), 'Law on Hallmarks 2019 · The government What the stamp stands for.');
  assert.deepEqual(hrefs(rows[1]), ['https://www.example.org/law#one']);
});

test('the name of a document ends where a part of it ends, in every name of its facts', () => {
  const name = (one, other = one, language = 'en') => {
    const facts = FACTS.replace('Law on Hallmarks 2019, article 1 ·', `${one} ·`).replace('Law on Hallmarks 2019, article 7 ·', `${other} ·`);
    const [, second] = every(inside(page(language, { 'docs/research/guide/metals.md': facts }), '<section class="sources"'), /<li[^>]*>[\s\S]*?<a [^>]*>([\s\S]*?)<\/a>/g);
    return second;
  };
  // Not "article 1", which would be wrong for the second fact.
  assert.equal(name('Law on Hallmarks 2019, article 1', 'Law on Hallmarks 2019, article 12'), 'Law on Hallmarks 2019');
  assert.equal(name('Fibel, table of alloys, row 1: hardness', 'Fibel, table of alloys, row 2'), 'Fibel, table of alloys');
  assert.equal(name('About gold', 'About gold, the table'), 'About gold');
  assert.equal(name('About gold (2019)', 'About gold: the table'), 'About gold');
  assert.equal(name('Ring rolling'), 'Ring rolling');
  // Where they share no whole part, it is the first of them.
  assert.equal(name('Gold weighs more', 'Gold wears less'), 'Gold weighs more');
  // Of more than 120 characters it ends at its colon. The words before it here are 30 with their space.
  const long = (count) => `Stock list 2023, rows 1 to 3: ${'x'.repeat(count - 30)}`;
  assert.deepEqual([long(120), long(121)].map((each) => name(each)), [long(120), 'Stock list 2023, rows 1 to 3']);
  // The names of the facts are in English, also on the Dutch page, and there too a day stays with its month.
  for (const language of ['en', 'nl']) assert.equal(name('Profile, 21 July 2019', 'Profile, 21 July 2019', language), 'Profile, 21\u00a0July 2019');
});

test('a document that only the description or the alt text rests on comes last in the list', () => {
  const text = (source) => source.replace('mixed with it. [ME-2]', 'mixed with it. [ME-8]').replace('ermee gemengd is. [ME-2]', 'ermee gemengd is. [ME-8]').replace(/(ME-5: .*\n)/, '$1ME-8: Something else.\n');
  const rows = every(inside(page('en', article('gold', { en: text(EN), nl: text(NL) })), '<section class="sources"'), /<li id="source-(\d+)"[^>]*>[\s\S]*?<\/li>/g);
  assert.deepEqual(rows, ['1', '2', '3', '4', '5', '6', '7']);
  assert.match(inside(page('en', article('gold', { en: text(EN), nl: text(NL) })), '<li id="source-7"'), /Something else\./);
});

test('the day on the page is that of the source that was read longest ago, in both languages', () => {
  // ME-9 stands in the Dutch text only, and both pages are one article.
  assert.ok(seen(page()).includes('Sources last checked on 19 December 2026'));
  assert.ok(seen(page('nl')).includes('Bronnen laatst nagekeken op 19 december 2026'));
});

test('links in the text go to the app and to the other article in the same language', () => {
  const [en, nl] = ['en', 'nl'].map((language) => page(language, article('gold', LINKED)));
  assert.ok(en.includes('<a href="/">in the app</a>') && nl.includes('<a href="/">in de app</a>'));
  assert.ok(en.includes('<a href="/en/guide/stamp-en/">the <em>stamp</em></a>'));
  assert.ok(nl.includes('<a href="/nl/gids/stamp-nl/">het <em>stempel</em></a>'));
});

test('the button goes to the normal Start, and once the app knows the starting design in its address, to that one', () => {
  const button = (html) => html.match(/<a class="button" href="([^"]*)"/)[1].replaceAll('&amp;', '&');
  assert.equal(button(page()), '/');
  assert.equal(seen(page().match(/<a class="button"[\s\S]*?<\/a>/)[0]), 'Design your wedding rings');
  const open = { 'docs/guide/guide.json': JSON.stringify({ ...GUIDE, design: true }) };
  assert.equal(button(page('en', open)), '/?design=classic&language=en');
  assert.equal(button(page('nl', open)), '/?design=classic&language=nl');
  assert.ok(page('en', open).includes('<a href="/?design=classic&amp;language=en">in the app</a>'));
});

// ── Lists of articles ───────────────────────────────────────────────────────

const next = (html) => every(inside(html, '<section class="next"'), /<li>([\s\S]*?)<\/li>/g).map((item) => every(item, /<span class="title">([\s\S]*?)<\/span>/g)[0]);
const day = (id, theme, ...passed) => article(id, { theme, title: id, passed });

test('read next: the same theme first, then the themes after it in turn, the newest first by the day its last line passed', () => {
  // The day of `c` is that of its last line. A PASS of a line that is gone does not count.
  const files = [day('a', 'metals', '2026-12-01'), day('b', 'metals', '2026-12-05'), day('c', 'metals', '2026-11-01', '2026-12-09', '2026-11-02'), day('d', 'size', '2026-12-31'), day('e', 'making', '2026-12-30')];
  const pages = made(...files);
  assert.deepEqual(next(pages.get('en/guide/a-en/index.html')), ['c', 'b', 'd']);
  assert.deepEqual(next(pages.get('en/guide/c-en/index.html')), ['b', 'a', 'd']);
  // Behind the last theme comes the first one again.
  assert.deepEqual(next(pages.get('en/guide/d-en/index.html')), ['e', 'c', 'b']);
  assert.deepEqual(next(pages.get('nl/gids/e-nl/index.html')), ['c (nl)', 'b (nl)', 'a (nl)']);
});

test('read next has as many as there are, each with its still and its theme, and is not there when there is nothing else', () => {
  assert.deepEqual(next(page()), ['What does the stamp say?']);
  const [item] = every(inside(page(), '<section class="next"'), /<li>([\s\S]*?)<\/li>/g);
  assert.match(item, /<img src="\/guide\/pictures\/stamp\/phone\.webp" alt="" width="1082" height="620" loading="lazy">/);
  assert.equal(seen(item), 'What does the stamp say? History and customs');
  assert.equal(made(article('gold')).get('en/guide/gold-en/index.html').includes('Read next'), false);
});

test('an overview shows the live articles by theme, and leaves out a theme without one', () => {
  const pages = made(day('w', 'choosing', '2026-12-01'), day('m', 'making', '2026-12-01'), day('a', 'metals', '2026-12-01'), day('b', 'metals', '2026-12-03'), article('x', { theme: 'size', title: 'x', status: 'withdrawn' }));
  const html = pages.get('en/guide/index.html');
  assert.equal(seen(inside(html, '<h1')), 'Ring guide');
  assert.deepEqual(every(html, /<h2[^>]*>([\s\S]*?)<\/h2>/g).map(seen), ['How rings are made', 'Metals', 'Choosing and wearing']);
  assert.deepEqual(every(inside(html, '<main'), /<span class="title">([\s\S]*?)<\/span>/g), ['m', 'b', 'a', 'w']);
  assert.ok(hrefs(html).includes('/en/guide/how-we-make-these-articles/') && hrefs(html).includes('/nl/gids/'));
  assert.equal(html.includes('x-en'), false);
  // Each with its still, and with what a search engine shows of it (D204).
  const [first] = every(html, /<li>([\s\S]*?)<\/li>/g);
  assert.match(first, /<img src="\/guide\/pictures\/m\/phone\.webp" alt="" width="1082" height="620">/);
  assert.equal(seen(first), 'm Gold differs in "what" is mixed with it.');
  assert.equal(seen(inside(pages.get('nl/gids/index.html'), '<h1')), 'Ringengids');
});

test('a theme has a page of its own from three articles on, and one that was taken back counts', () => {
  const two = [day('a', 'metals', '2026-12-01'), day('b', 'metals', '2026-12-03')];
  assert.equal(made(...two).has('en/guide/metals/index.html'), false);
  const pages = made(...two, article('c', { title: 'c', status: 'withdrawn' }));
  const html = pages.get('en/guide/metals/index.html');
  assert.equal(seen(inside(html, '<h1')), 'Metals');
  assert.deepEqual(every(html, /<span class="title">([\s\S]*?)<\/span>/g), ['b', 'a']);
  assert.ok(hrefs(inside(html, '<header')).includes('/nl/gids/metalen/'));
  // From then on the path goes there, and so does the overview.
  assert.deepEqual(hrefs(inside(pages.get('en/guide/a-en/index.html'), '<nav class="path"')), ['/en/guide/', '/en/guide/metals/']);
  assert.ok(hrefs(pages.get('en/guide/index.html')).includes('/en/guide/metals/'));
  assert.deepEqual(hrefs(inside(pages.get('nl/gids/a-nl/index.html'), '<nav class="path"')), ['/nl/gids/', '/nl/gids/metalen/']);
  // It is a page like the others: with a path, and to be found.
  assert.deepEqual(hrefs(inside(html, '<nav class="path"')), ['/en/guide/']);
  assert.equal(html.includes('noindex'), false);
  for (const place of ['/en/guide/metals/', '/nl/gids/metalen/']) assert.ok(pages.get('sitemap.xml').includes(`<loc>${SITE}${place}</loc>`), place);
});

test('the page of a theme never disappears again: not when an article moves to another theme, and not when all of them are taken back', () => {
  // All three began in this theme: their facts are of its file. `c` has moved since.
  const moved = made(day('a', 'metals', '2026-12-01'), day('b', 'metals', '2026-12-03'), day('c', 'size', '2026-12-05'));
  assert.deepEqual(every(moved.get('en/guide/metals/index.html'), /<span class="title">([\s\S]*?)<\/span>/g), ['b', 'a']);
  assert.equal(moved.has('en/guide/size-and-fit/index.html'), false);
  const none = made(...['a', 'b', 'c'].map((id) => article(id, { title: id, status: 'withdrawn' })));
  assert.match(seen(inside(none.get('en/guide/metals/index.html'), '<main')), /There is no article here at the moment\./);
});

test('the info notes of the app find their articles in links.json, in both languages', () => {
  const pages = made(article('gold', { facts: ['metal.gold-yellow-14k', 'metal.gold-yellow-18k'] }), article('width', { theme: 'choosing', facts: ['width', 'metal.gold-yellow-18k'] }), article('old', { status: 'withdrawn', facts: ['shape.court'] }));
  const gold = { en: '/en/guide/gold-en/', nl: '/nl/gids/gold-nl/' };
  // Two articles name one note: the one of the first theme has it.
  assert.deepEqual(JSON.parse(pages.get('guide/links.json')), { 'metal.gold-yellow-14k': gold, 'metal.gold-yellow-18k': gold, width: { en: '/en/guide/width-en/', nl: '/nl/gids/width-nl/' } });
});

test('the sitemap has the app, the overviews and every live article with the day its last line passed', () => {
  const sitemap = made(article('gold', { passed: ['2026-12-21', '2026-12-28', '2026-12-22'] }), article('old', { status: 'withdrawn' })).get('sitemap.xml');
  assert.deepEqual(every(sitemap, /<url>([\s\S]*?)<\/url>/g), [
    `<loc>${SITE}/</loc>`,
    `<loc>${SITE}/en/guide/</loc>`, `<loc>${SITE}/en/guide/gold-en/</loc><lastmod>2026-12-28</lastmod>`, `<loc>${SITE}/en/guide/how-we-make-these-articles/</loc>`,
    `<loc>${SITE}/nl/gids/</loc>`, `<loc>${SITE}/nl/gids/gold-nl/</loc><lastmod>2026-12-28</lastmod>`, `<loc>${SITE}/nl/gids/hoe-we-deze-artikelen-maken/</loc>`,
  ]);
});

// ── Taken back ──────────────────────────────────────────────────────────────

test('an article that was taken back keeps its address and says so, with a link to the overview, and is not to be found', () => {
  const pages = made(STAMP, article('gold', { status: 'withdrawn' }));
  const html = pages.get('en/guide/gold-en/index.html');
  assert.match(html, /<meta name="robots" content="noindex">/);
  const main = inside(html, '<main');
  assert.ok(seen(main).includes('We took this article back, because something in it may not be right.'));
  assert.ok(hrefs(main).includes('/en/guide/'));
  assert.deepEqual(hrefs(inside(html, '<header')), ['/', '/en/guide/', '/nl/gids/gold-nl/']);
  assert.equal(html.includes('Take the harder gold'), false);
  assert.ok(seen(inside(pages.get('nl/gids/gold-nl/index.html'), '<main')).includes('We hebben dit artikel teruggehaald, omdat er iets in staat dat misschien niet klopt.'));
  assert.equal(pages.get('en/guide/index.html').includes('gold-en'), false);
  assert.equal(pages.get('en/guide/stamp-en/index.html').includes('Read next'), false);
});

test('when the only article is taken back, its page and the overview it links to are still there', () => {
  const pages = made(article('gold', { status: 'withdrawn' }));
  assert.ok(pages.has('en/guide/gold-en/index.html') && pages.has('en/guide/index.html') && pages.has('nl/gids/index.html'));
  assert.match(seen(inside(pages.get('en/guide/index.html'), '<main')), /There is no article here at the moment\./);
});

// ── For a search engine and a browser ───────────────────────────────────────

test('each page names itself, its other language and its picture for a search engine and a shared link', () => {
  const html = page();
  const own = `${SITE}/en/guide/gold-en/`;
  const other = `${SITE}/nl/gids/gold-nl/`;
  assert.match(html, /^<!doctype html>\n<html lang="en">/);
  assert.equal(html.match(/<title>([^<]*)<\/title>/)[1], 'Which gold fits? · Ringcreator');
  assert.ok(html.includes(`<link rel="canonical" href="${own}">`));
  assert.deepEqual([...html.matchAll(/<link rel="alternate" hreflang="([\w-]+)" href="([^"]+)">/g)].map((match) => [match[1], match[2]]), [['en', own], ['nl', other], ['x-default', own]]);
  assert.ok(html.includes(`<meta property="og:image" content="${SITE}/guide/pictures/gold/share.jpg">`));
  assert.ok(html.includes('<meta property="og:title" content="Which gold fits?">'));
  assert.match(page('nl'), /^<!doctype html>\n<html lang="nl">/);
  // A page without a picture of its own shows that of the app.
  assert.ok(made(article('gold')).get('en/guide/index.html').includes(`<meta property="og:image" content="${SITE}/ui/stills/share.jpg">`));
});

test('nothing on a page is what the content security policy refuses', () => {
  for (const [path, html] of made(article('gold'), STAMP, article('old', { status: 'withdrawn' }))) {
    if (path.endsWith('.html')) assert.deepEqual(inTheClear(html), [], path);
  }
  // And it would be seen.
  for (const wrong of ['<script>x</script>', '<style>a{}</style>', '<p style="color:red">', '<p onclick="x">', '<img src="https://example.org/x.png">', '<link rel="stylesheet" href="//example.org/x.css">']) assert.equal(inTheClear(wrong).length, 1, wrong);
});

test('every link on every page leads to a page, a place on the page, or a source', () => {
  const pages = made(article('gold', LINKED), STAMP, day('a', 'metals', '2026-12-01'), day('b', 'metals', '2026-12-03'), article('old', { theme: 'size', status: 'withdrawn' }));
  const known = [...FACTS.matchAll(/^- Link: (.*)$/gm)].map((match) => match[1]);
  assert.deepEqual(strayLinks(pages, known), []);
  // And it would be seen.
  const wrong = (to) => strayLinks(new Map([['en/guide/index.html', `<h1 id="top">x</h1><a href="${to}">y</a>`]]), known);
  for (const to of ['/en/guide/nothing/', '#nothing', '/en/guide/#nothing', 'https://example.com/', 'en/guide/']) assert.equal(wrong(to).length, 1, to);
  for (const to of ['/', '/?design=classic&amp;language=en', '#top', '/en/guide/#top', known[0], GUIDE.issues]) assert.deepEqual(wrong(to), [], to);
});

test('the weight of a page is what a visitor waits for: the page, its style, the fonts that its words need, and the largest first picture', () => {
  const css = ['normal', 'italic'].flatMap((style) => [['latin', 'U+0000-00FF, U+2000-206F'], ['latin-ext', 'U+0100-02BA']].map(([name, range]) => `@font-face { font-style: ${style}; src: url('../vendor/${style}-${name}.woff2') format('woff2'); unicode-range: ${range}; }`)).join('\n');
  const sizes = { 'vendor/normal-latin.woff2': 1_000, 'vendor/normal-latin-ext.woff2': 2_000, 'vendor/italic-latin.woff2': 4_000, 'vendor/italic-latin-ext.woff2': 8_000, 'a.webp': 16_000, 'b.webp': 32_000, 'c.webp': 64_000 };
  const files = filesOf({ 'guide/guide.css': css, ...Object.fromEntries(Object.entries(sizes).map(([path, size]) => [path, Buffer.alloc(size)])) });
  const page = (words) => `<link rel="stylesheet" href="/guide/guide.css">${words}<picture><source srcset="/a.webp"><img src="/b.webp"></picture><img src="/c.webp" loading="lazy">`;
  // Cloudflare packs text at about this level; a font and a picture are packed already.
  const packed = (text) => brotliCompressSync(text, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length;
  const rest = (words) => weightOf('en/guide/x/index.html', page(words), files) - packed(page(words)) - packed(css);
  assert.equal(rest('<p>Gold &amp; café – x</p>'), 1_000 + 32_000);
  assert.equal(rest('<p>Gold <em>and</em> silver</p>'), 1_000 + 4_000 + 32_000);
  assert.equal(rest('<p>Gałązka <em>Dvořák</em></p>'), 1_000 + 2_000 + 4_000 + 8_000 + 32_000);
  // In a list every picture waits until it is near, and the first one is.
  const list = '<link rel="stylesheet" href="/guide/guide.css"><p>Gold</p><img src="/a.webp" loading="lazy"><img src="/c.webp" loading="lazy">';
  assert.equal(weightOf('en/guide/index.html', list, files) - packed(list) - packed(css), 1_000 + 16_000);
  assert.throws(() => weightOf('x.html', '<link rel="stylesheet" href="/gone.css">', files), /gone\.css/);
});

test('"How we make these articles" is made of its own text', () => {
  const pages = made(article('gold'));
  const html = pages.get('en/guide/how-we-make-these-articles/index.html');
  assert.equal(seen(inside(html, '<h1')), 'How we make these articles');
  assert.ok(seen(html).includes('They are written with AI.'));
  assert.deepEqual(hrefs(inside(html, '<header')), ['/', '/en/guide/', '/nl/gids/hoe-we-deze-artikelen-maken/']);
  // D181: mistakes are reported through the project's GitHub issues.
  assert.ok(html.includes('<a href="https://github.com/gewoonkees132/ringcreator/issues">about a mistake</a>'));
  // What it says before its first heading stands in the opening, in the place of an answer.
  const opened = made(article('gold')).get('nl/gids/hoe-we-deze-artikelen-maken/index.html');
  assert.equal(opened.includes('class="answer"'), false);
  const EN_HOW = 'docs/guide/how.en.md';
  const lead = made(article('gold'), { [EN_HOW]: HOW[EN_HOW].replace('## Who writes', 'An AI writes them. [app] Look at [an example](guide:gold).\n\n## Who writes') }).get('en/guide/how-we-make-these-articles/index.html');
  assert.equal(seen(inside(lead, '<div class="answer"')), 'An AI writes them. Look at an example.');
  assert.ok(lead.includes('<a href="/en/guide/gold-en/">an example</a>'));
});

// ── The command ─────────────────────────────────────────────────────────────

test('making writes what changed, takes away what is no longer made, and the second time does nothing', () => {
  const others = { 'guide/guide.css': 'kept', 'en/index.html': 'kept', 'nl/gids.html': 'kept', 'docs/en/guide/index.html': 'kept' };
  const repo = memoryRepo({ main: { ...START, ...article('gold'), 'en/guide/gone/index.html': 'old', 'sitemap.xml': 'old', ...others } });
  const now = new Date('2026-12-29T09:00:00Z');
  const first = makeCommand({ repo, now });
  assert.ok(first.ok, first.lines.join('\n'));
  assert.equal(repo.exists('en/guide/gone/index.html'), false);
  for (const path of Object.keys(others)) assert.equal(repo.read(path), 'kept', path);
  for (const [path, content] of pagesOf(repo)) assert.equal(repo.read(path), content, path);
  assert.match(first.lines.join('\n'), /en\/guide\/gold-en\/index\.html/);
  const before = new Map(repo.state.disk);
  const second = makeCommand({ repo, now });
  assert.deepEqual([...repo.state.disk], [...before]);
  assert.match(second.lines[0], /nothing to change/i);
});

test('of something that is not whole nothing is made and nothing is taken away, and the tool says why', () => {
  const changed = (path, from, to) => { const files = article('gold'); assert.ok(files[path].includes(from), from); return { ...files, [path]: files[path].replace(from, to) }; };
  const [PLAN, ENGLISH, DUTCH] = ['article.json', 'en.md', 'nl.md'].map((name) => `docs/guide/gold/${name}`);
  const fallen = (from, to) => { assert.ok(FACTS.includes(from), from); return { ...article('gold'), 'docs/research/guide/metals.md': FACTS.replace(from, to) }; };
  const drawing = article('gold', { scene: null, files: {}, ...both((text) => text.replace(/::: scene[\s\S]*?\n:::/, '::: picture\nfile: strip.svg\nalt: A strip. [app]\n:::')) });
  const broken = {
    'no Dutch text': [article('gold', { nl: null }), /^docs\/guide\/gold\/nl\.md:1: /m],
    'no stills': [article('gold', { files: {} }), /^guide\/pictures\/gold\/laptop\.webp:1: [\s\S]*^guide\/pictures\/gold\/share\.jpg:1: /m],
    'a still that is no picture': [{ ...article('gold'), 'guide/pictures/gold/phone.webp': 'nothing' }, /^guide\/pictures\/gold\/phone\.webp:1: /m],
    'a drawing that is not made yet': [drawing, /^guide\/pictures\/gold\/strip\.svg:1: /m],
    'a text that cannot be read': [changed(ENGLISH, '::: answer', '::: anwser'), /^docs\/guide\/gold\/en\.md:\d+: /m],
    'no answer': [changed(ENGLISH, EN.match(/::: answer[\s\S]*?\n:::\n/)[0], ''), /no block "answer"/],
    'no sources': [changed(DUTCH, NL.match(/::: sources[\s\S]*?\n:::\n/)[0], ''), /no block "sources"/],
    'a scene in the text and none in the plan': [article('gold', { scene: null }), /the plan has no scene/],
    'a scene in the plan and none in the text': [article('gold', both((text) => text.replace(/::: scene[\s\S]*?\n:::/, ''))), /the plan has a scene/],
    'languages that differ': [changed(DUTCH, '- Koper maakt het roder. [ME-2, ME-4]\n', ''), /the blocks of both languages are the same/],
    'a fact that is not there': [changed(ENGLISH, '58.5% gold. [ME-1, ME-2]', '58.5% gold. [ME-1, ME-77]'), /ME-77: there is no such fact/],
    'a fact that nobody read at its source': [fallen('- Read: 2026-12-26\n', ''), /ME-4 has not been read/],
    'a source whose link is no address': [fallen('https://example.org/alloys?a=1&b=2', 'javascript:alert(1)'), /ME-2 has no Link/],
    'a link to where mistakes are reported': [changed(ENGLISH, '[in the app](app)', '[here](issues)'), /^docs\/guide\/gold\/en\.md:\d+: /m],
    'a plan that cannot be read': [changed(PLAN, '{', ''), /^docs\/guide\/gold\/article\.json:1: .*no JSON/m],
    'a status that does not exist': [article('gold', { status: 'concept' }), /the status is live or withdrawn/],
    'an address outside the guide': [changed(PLAN, '"gold-en"', '"../.."'), /the English address/],
    'an address that is taken': [{ ...article('gold'), ...article('other', { status: 'withdrawn' }), [PLAN]: article('gold')[PLAN].replace('gold-nl', 'other-nl') }, /"other-nl" is taken/],
    'a broken text of "How we make these articles"': [{ ...article('gold'), 'docs/guide/how.nl.md': 'title: x\n::: anwser\n' }, /^docs\/guide\/how\.nl\.md:/m],
  };
  const now = new Date('2026-12-29T09:00:00Z');
  const there = { 'en/guide/gold-en/index.html': 'live', 'en/guide/metals/index.html': 'live', 'sitemap.xml': 'as it was' };
  for (const [name, [files, why]] of Object.entries(broken)) {
    const repo = memoryRepo({ main: { ...START, ...files, ...there } });
    const before = new Map(repo.state.disk);
    const { ok, lines } = makeCommand({ repo, now });
    assert.equal(ok, false, name);
    assert.match(lines[0], /^Nothing was made/, name);
    assert.match(lines.join('\n'), why, name);
    assert.deepEqual([...repo.state.disk], [...before], name);
    const { changed: due, gone, open } = outOfDate(repo, '2026-12-29');
    assert.deepEqual([due.size, gone, open], [0, [], lines.slice(1)], name);
  }
  // And without a fault it is made.
  assert.equal(makeCommand({ repo: memoryRepo({ main: { ...START, ...article('gold'), ...there } }), now }).ok, true);
});

test('making names every fact under a live article that was read more than 400 days ago', () => {
  const repo = memoryRepo({ main: { ...START, ...article('gold') } });
  // 400 days behind 24 December 2026 is 28 January 2028. ME-8 was read on 2 January 2026, and nothing rests on it: nobody misses that one.
  const said = (now) => makeCommand({ repo, now: new Date(`${now}T12:00:00Z`) }).lines.join('\n');
  assert.doesNotMatch(said('2027-02-07'), /400 days/);
  assert.doesNotMatch(said('2028-01-28'), /ME-1\b/);
  assert.match(said('2028-01-29'), /ME-1\b/);
  assert.doesNotMatch(said('2028-01-29'), /ME-8/);
});
