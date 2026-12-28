// The pages of the Ring guide (docs/design/ring-guide.md, section 8): everything that `npm run guide` makes of the
// articles, as text. It reads the files of the guide and nothing else, neither the clock nor the app, so the same
// sources always give the same bytes. It counts on articles that keep the rules: make.mjs looks at that first.
// How a page looks is up to guide/guide.css.

import { articlesIn, checkPath, factsUnder, readArticle, readHow, readJson } from './article.mjs';
import { spanOf } from './drawn.mjs';
import { documentOf, publisherOf } from './facts.mjs';
import { pictureFolder, sceneData } from './look.mjs';
import { itemsOf } from './reading.mjs';
import { linesOf } from './sums.mjs';
import { LINK, allBlocks, laidOut, plain } from './text.mjs';

const LANGUAGES = ['en', 'nl'];
const FOLDERS = { en: 'en/guide', nl: 'nl/gids' };
/** From this width on a page has the layout of a laptop, and the picture that belongs to it. */
const WIDE = '(min-width: 900px)';
/** So many articles to read next, so many for a theme to have a page of its own (D162, D166), and so many numbers in a group. */
const THREE = 3;
/** A row of more numbers of sources than this can break, with three or more on both sides, so that it pulls no word down with it (guide/guide.css). */
const LONG = 6;
/** In a table a cell of so many characters stays on one line (guide/guide.css) when its columns fit in so many, and a bracket of so many never breaks. */
const [SHORT, ROOM, BRACKET] = [20, 64, 10];
/** What a figure stays with wherever a text runs on, "14 karat"; and a day with its month. */
const UNITS = ['karat', 'karaat', 'percent', 'procent', 'HV', 'mm', 'cm', 'grams?', 'parts', 'delen', 'euros?', 'years?', 'jaar'];
/** The name of a document that has more characters ends at its colon: what comes behind that tells a checker how to read a table. */
const NAME = 120;
/** The rings of a table of at most so many rows are large, and cut into their parts when there are at most so many. */
const [FEW, PARTS] = [6, 24];
/** How wide a large and a small ring are, in pixels. */
const [LARGE, SMALL] = [48, 26];
/** What a drawing takes of the room of a table, in characters: a large ring, a small one, a bar at the least, and the dot in the head of a part. */
const TAKES = { [LARGE]: 8, [SMALL]: 5, bar: 12, dot: 2 };
/** The head of a part of so many characters stays on one line, "Palladium, %". */
const HEAD = 12;

/** The address of a page of the guide on the site; without a name that of the overview. */
export const placeOf = (language, name = '') => `/${FOLDERS[language]}/${name ? `${name}/` : ''}`;
const fileOf = (place) => `${place.slice(1)}index.html`;

/** A space at which no line breaks. */
const HELD = '\u00a0';
const fill = (pattern, values) => pattern.replace(/\{(\w+)\}/g, (_, name) => values[name]);
const dayIn = (day, { months }) => `${Number(day.slice(8))}${HELD}${months[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;
/** Holds every figure to its unit, and every day to its month. */
function holding({ months }) {
  const unit = new RegExp(`(?<=\\d) (?=(?:${[...UNITS, ...months].join('|')})(?!\\p{L}))`, 'gu');
  return (text) => text.replace(unit, HELD);
}

// ── From a text to HTML ─────────────────────────────────────────────────────

const SIGNS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = (text) => String(text).replace(/[&<>"]/g, (sign) => SIGNS[sign]);

/**
 * The size of a picture, from its first bytes: with it on the page the picture has its place before it is loaded.
 * @param {Buffer|null} bytes WebP, JPEG or SVG
 * @returns {{ width: number, height: number } | null}
 */
export function sizeOf(bytes) {
  if (!bytes) return null;
  if (bytes.toString('latin1', 8, 12) === 'WEBP') {
    const kind = bytes.toString('latin1', 12, 16);
    if (kind === 'VP8 ') return { width: bytes.readUInt16LE(26) & 0x3FFF, height: bytes.readUInt16LE(28) & 0x3FFF };
    if (kind === 'VP8L') { const both = bytes.readUInt32LE(21); return { width: (both & 0x3FFF) + 1, height: ((both >>> 14) & 0x3FFF) + 1 }; }
    if (kind === 'VP8X') return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1 };
  }
  if (bytes[0] === 0xFF && bytes[1] === 0xD8) {
    // Each part names its length. The head of the frame, FF C0 to FF C2, holds the height and the width.
    for (let at = 2; at + 9 <= bytes.length && bytes[at] === 0xFF; at += 2 + bytes.readUInt16BE(at + 2)) {
      if (bytes[at + 1] >= 0xC0 && bytes[at + 1] <= 0xC2) return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
    }
  }
  const box = bytes.toString('utf8', 0, 2_000).match(/<svg\b[^>]*\bviewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/);
  return box && { width: Number(box[1]), height: Number(box[2]) };
}

// ── What a table draws (D209) ───────────────────────────────────────────────

/** A number as it stands in an attribute. */
const short = (value) => String(Math.round(value * 1000) / 1000);
const colourOf = ({ colour }) => (colour ? ` class="${colour}"` : '');

/**
 * A bar on its track. A range has the blue line of a measure above it, and so has one figure on a scale that does not begin
 * at 0, which is a point. `isMeasured` is whether a cell of this column has one: then every track lies as low.
 */
function barOf({ from, to }, draw, isMeasured) {
  const { low, high } = draw;
  const at = (value) => `${short((100 * (value - low)) / (high - low))}%`;
  const top = isMeasured ? 12 : 0;
  const end = (value) => `<line x1="${at(value)}" x2="${at(value)}" y1="1" y2="9"/>`;
  const bar = (first, last) => {
    const place = `x="${at(first)}" width="${short((100 * (last - first)) / (high - low))}%"`;
    return `<rect${colourOf(draw)} ${place} y="${top}" height="10" rx="2"/><rect class="shine" ${place} y="${top + 2}" height="2.5"/>`;
  };
  const marks = from < to ? `${bar(from, to)}<line x1="${at(from)}" x2="${at(to)}" y1="5" y2="5"/>${end(from)}${end(to)}`
    : low ? `${end(from)}<circle${colourOf(draw)} cx="${at(from)}" cy="${top + 5}" r="5"/>` : bar(0, to);
  return `<svg width="100%" height="${top + 10}" aria-hidden="true"><rect class="base" width="100%" y="${top}" height="10" rx="2"/>${marks}</svg>`;
}

/** The way round a ring, through the middle of its band. Its picture is 48 wide, however large it stands on the page. */
const RADIUS = 19;
const ROUND = 2 * Math.PI * RADIUS;
/** Part of a ring, from one share of the way round to another. */
const arcOf = (own, from = 0, to = 1) => `<circle${own} cx="24" cy="24" r="${RADIUS}"${from || to < 1 ? ` stroke-dasharray="${short((to - from) * ROUND)} ${short(ROUND)}"${from ? ` stroke-dashoffset="${short(-from * ROUND)}"` : ''}` : ''}/>`;
const ringOf = (size, arcs) => `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">${arcs.length ? `<g transform="rotate(-90 24 24)">${arcs.join('')}</g>` : ''}</svg>`;

/** A ring of which a share has the colour of its metal. */
function shareOf(span, draw, size) {
  if (!span) return ringOf(size, []);
  const cuts = size === LARGE && draw.of <= PARTS ? [`<circle class="cuts" cx="24" cy="24" r="${RADIUS}" stroke-dasharray="1 ${short(ROUND / draw.of - 1)}" stroke-dashoffset=".5"/>`] : [];
  return ringOf(size, [arcOf(' class="rest"'), ...(span.to ? [arcOf(colourOf(draw), 0, span.to / draw.of)] : []), ...cuts]);
}

/** A ring of several metals: each has its share of all of them together, and between two of them is a cut of a pixel, or less in a small part. */
function mixtureOf(parts, size) {
  const own = parts.filter(({ span }) => span?.to);
  const sum = own.reduce((all, { span }) => all + span.to, 0);
  let done = 0;
  return ringOf(size, own.map(({ span, draw }) => {
    const [from, to] = [done / sum, (done + span.to) / sum];
    done += span.to;
    const half = own.length > 1 ? Math.min(LARGE / size / ROUND, (to - from) / 2) / 2 : 0;
    return arcOf(colourOf(draw), from + half, to - half);
  }));
}

/**
 * What the cells of a table draw, each as `{ bar, ring, dot }`: a bar stands under its words, and a ring or the dot of a metal
 * before them. The ring of a mixture stands in the first column, before the name of its row.
 * @returns {Map<object, object[]>} for each row what its cells draw
 */
function drawingsIn([head, ...rows], draws, { size, language }) {
  const isPart = (draw) => draw?.kind === 'part';
  /** The figure of each cell that is drawn, or null where it has none. */
  const spans = rows.map(({ cells }) => draws.map((draw, index) => { const span = draw && spanOf(cells[index], language); return span?.problem ? null : span; }));
  const isMeasured = draws.map((draw, index) => draw?.kind === 'bar' && spans.some(({ [index]: span }) => span && (span.from < span.to || draw.low > 0)));
  const drawn = (own) => draws.map((draw, index) => {
    if (draw?.kind === 'bar') return own[index] ? { bar: barOf(own[index], draw, isMeasured[index]) } : {};
    if (draw?.kind === 'ring') return { ring: shareOf(own[index], draw, size) };
    const parts = index ? [] : draws.flatMap((part, column) => (isPart(part) ? [{ draw: part, span: own[column] }] : []));
    return parts.length ? { ring: mixtureOf(parts, size) } : {};
  });
  return new Map([[head, draws.map((draw) => (isPart(draw) ? { dot: `<span class="dot ${draw.colour}"></span>` } : {}))], ...rows.map((row, at) => [row, drawn(spans[at])])]);
}

/** The ends of the scales, each once under its bars, and like these only for the eye. */
function endsOf(draws, language) {
  const figure = (value) => String(value).replace('.', language === 'nl' ? ',' : '.');
  return `<tfoot aria-hidden="true"><tr>${draws.map((draw) => (draw?.kind === 'bar' ? `<td><div class="ends"><span>${figure(draw.low)}</span> <span>${figure(draw.high)}</span></div></td>` : '<td></td>')).join('')}</tr></tfoot>`;
}

/** Turns the lines and blocks of one text into HTML. `leads` says where a link goes, `numbers` which sources lines have. */
function writer({ language, words, leads, numbers }) {
  /** Words where the room decides how they break: a title, and the cells of a table. */
  const plainly = (text) => escape(text)
    .replace(LINK, (_, inside, target) => `<a href="${escape(leads(target))}">${inside}</a>`)
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  const hold = holding(words);
  /** Words of a text that runs on. */
  const inline = (text) => plainly(hold(text));
  /** The numbers behind a line, with those of other lines that show none themselves. */
  const refs = (...lines) => {
    const own = numbers(...lines);
    const isLong = own.length > LONG;
    const before = (index) => (!index ? '' : isLong && (index % THREE || own.length - index < THREE) ? HELD : ' ');
    return own.length ? `<sup class="refs${isLong ? ' long' : ''}">${own.map((number, index) => `${before(index)}<a href="#source-${number}" aria-label="${escape(fill(words.source, { number }))}">${number}</a>`).join('')}</sup>` : '';
  };
  const whole = (line, ...others) => `${inline(line.text)}${refs(line, ...others)}`;
  const title = (line) => `${plainly(line.text)}${refs(line)}`;
  /** Lines in a row on the same sources show their numbers once, behind the last of them. */
  const run = (lines) => lines.map((line, index) => {
    const after = lines[index + 1];
    return after && numbers(line).join() === numbers(after).join() ? inline(line.text) : whole(line);
  }).join(' ');

  function table({ rows: all, draws = null }) {
    const [head, ...rows] = all;
    const size = rows.length <= FEW ? LARGE : SMALL;
    const drawings = draws && drawingsIn(all, draws, { size, language });
    const drawingOf = (row, index) => drawings?.get(row)[index] ?? {};

    const isShort = (cell) => plain(cell).length <= SHORT;
    /** The characters that words take with the numbers behind them, two for each. Of a long row of these three stay with the words, and at most five with each other. */
    const withNumbers = (text, count) => (count > LONG ? Math.max(text + 2 * THREE, 2 * (THREE + (count % THREE))) : text + 2 * count);
    /** What a cell needs at the least, in characters: all of it when it stays whole, or else its longest word, and its drawing. */
    const needOf = (row, index, isHeld) => {
      const { cells: own, line } = row;
      const { bar, ring, dot } = drawingOf(row, index);
      const words = isHeld && isShort(own[index]) ? [plain(own[index])] : plain(own[index]).split(' ');
      const text = withNumbers(Math.max(...words.map((each) => each.length)), index === own.length - 1 ? numbers(line).length : 0);
      return bar ? Math.max(text, TAKES.bar) : text + (ring ? TAKES[size] : 0) + (dot ? TAKES.dot : 0);
    };
    /** Whether the table has room to hold the short cells of these columns on one line. */
    const hasRoom = (isHeld) => head.cells.reduce((sum, _, index) => sum + Math.max(...all.map((row) => needOf(row, index, isHeld(index)))), 0) <= ROOM;
    /** All of them, or else those with the names of the rows. */
    const isHeld = [() => true, (index) => index === 0].find(hasRoom) ?? (() => false);
    const held = (cell) => cell.replace(/\([^()]*\)/g, (bracket) => (bracket.length <= BRACKET ? bracket.replaceAll(' ', HELD) : bracket));

    const cellOf = (row, index, tag) => {
      const text = row.cells[index];
      const { bar = '', ring, dot = '' } = drawingOf(row, index);
      // The dot of a metal stays with its name.
      const isHead = Boolean(dot) && plain(text).length <= HEAD;
      const names = [...(bar ? ['bar'] : []), ...(isHead || (isHeld(index) && isShort(text) && text.includes(' ')) ? ['whole'] : [])];
      const inside = `${plainly(isHead ? text.replaceAll(' ', HELD) : held(text))}${index === row.cells.length - 1 ? refs(row.line) : ''}`;
      return `<${tag}${names.length ? ` class="${names.join(' ')}"` : ''}>${ring ? `<span class="drawn">${ring}<span>${inside}</span></span>` : `${dot}${inside}${bar}`}</${tag.slice(0, 2)}>`;
    };
    const rowOfCells = (row) => row.cells.map((_, index) => cellOf(row, index, index ? 'td' : 'th scope="row"')).join('');
    const has = (kind) => Boolean(draws?.some((draw) => draw?.kind === kind));
    const high = size !== LARGE ? '' : has('part') ? ' class="tall mixed"' : has('ring') ? ' class="tall"' : '';
    return `<div class="table"><table${draws ? ' class="graph"' : ''}>
<thead><tr>${head.cells.map((text, index) => (text ? cellOf(head, index, 'th scope="col"') : '<td></td>')).join('')}</tr></thead>
<tbody>
${rows.map((row) => `<tr${high}>${rowOfCells(row)}</tr>`).join('\n')}
</tbody>
${has('bar') ? `${endsOf(draws, language)}\n` : ''}</table></div>`;
  }

  const block = (each) => {
    if (each.type === 'heading') return `<h${each.level}>${whole(each.lines[0])}</h${each.level}>`;
    if (each.type === 'paragraph') return `<p>${run(each.lines)}</p>`;
    if (each.type === 'list') { const tag = each.ordered ? 'ol' : 'ul'; return `<${tag}>\n${each.items.map((item) => `<li>${run(item)}</li>`).join('\n')}\n</${tag}>`; }
    if (each.type === 'table') return table(each);
    return each.blocks.map(block).join('\n');
  };
  return { inline, whole, title, block };
}

/** A section of a page: its heading, and what belongs to it. The stylesheet puts the one beside the other. */
const sectionOf = (head, ...rest) => `<section>\n${head ? `${head}\n` : ''}<div class="text">\n${rest.join('\n')}\n</div>\n</section>`;

/** These blocks as sections, each from one heading to the next. What stands before the first has a section without a heading. */
function sectionsOf(blocks, { words, write, picture = () => '' }) {
  const sections = [];
  for (const block of blocks) {
    // Why 3D has nothing to show for a table is for who makes the article.
    if (block.none) continue;
    const isHead = block.type === 'heading' && block.level === 2;
    if (isHead || block.type === 'questions') sections.push([isHead ? write.block(block) : `<h2>${escape(words.questions)}</h2>`]);
    else if (!sections.length) sections.push([null]);
    if (!isHead) sections.at(-1).push(block.type === 'picture' ? picture(block) : write.block(block));
  }
  return sections.map((each) => sectionOf(...each)).join('\n');
}

const rowOf = (block, key) => block.rows.find((row) => row.key === key) ?? null;
const sized = ({ width, height }) => ` width="${width}" height="${height}"`;

/** The scene as it is without the 3D: its picture, and all its positions as a list. Its figures and labels wait for guide/page.js. */
function sceneOf(block, { id, article, files, words, write }) {
  const picture = (name) => `${pictureFolder(id)}/${name}.webp`;
  const size = (name) => sized(sizeOf(files.readBytes(picture(name))));
  const rows = (kind) => block.rows.filter((row) => row.kind === kind);
  const note = rowOf(block, 'note');
  // What the buttons beside a slider are called, for who does not see them.
  const ends = article.scene.control === 'slider' ? ` data-less="${escape(words.less)}" data-more="${escape(words.more)}"` : '';
  return `<figure class="scene" data-scene="${id}" data-control="${escape(JSON.stringify(article.scene))}" data-figures="${escape(JSON.stringify(sceneData(block).figures))}"${ends}>
<div class="stage">
<picture><source media="${WIDE}" srcset="/${picture('laptop')}"${size('laptop')}><img src="/${picture('phone')}" alt="${escape(plain(rowOf(block, 'alt')?.text ?? ''))}"${size('phone')}></picture>
${rows('label').map((row) => `<span data-label="${escape(row.key.slice('label-'.length))}" hidden>${write.inline(row.text)}</span>`).join('\n')}
</div>
<figcaption>
<ul class="positions" aria-label="${escape(words.positions)}">
${rows('position').map((row) => `<li data-position="${escape(row.key)}"><b>${write.inline(row.name)}</b> ${write.whole(row)}</li>`).join('\n')}
</ul>
${note ? `<p class="note">${write.whole(note)}</p>\n` : ''}</figcaption>
</figure>`;
}

function pictureOf(block, { id, files, write }, { first = false } = {}) {
  const path = `${pictureFolder(id)}/${block.file}`;
  const names = rowOf(block, 'under');
  // The names stand under their things without numbers, and a figure stands in the picture: the caption shows their sources.
  const unseen = block.rows.filter((row) => ['under', 'figure'].includes(row.kind));
  const under = ['caption', 'credit'].map((key) => rowOf(block, key)).filter(Boolean).map((row) => `<span class="${row.key}">${write.whole(row, ...(row.key === 'caption' ? unseen : []))}</span>`);
  if (names) under.unshift(`<ul class="names">${names.text.split(' | ').map((name) => `<li>${write.inline(name)}</li>`).join('')}</ul>`);
  return `<figure class="picture">
<img src="/${path}" alt="${escape(plain(rowOf(block, 'alt')?.text ?? ''))}"${sized(sizeOf(files.readBytes(path)))}${first ? '' : ' loading="lazy"'}>
${under.length ? `<figcaption>${under.join(' ')}</figcaption>\n` : ''}</figure>`;
}

// ── Sources ─────────────────────────────────────────────────────────────────

/** The rows of a scene and of a picture that show their numbers on the page, in the order in which they stand there, whatever it is in the text. */
const ROWS = { scene: ['position', 'note'], picture: ['under', 'figure', 'caption', 'credit'] };
/** The lines of a block that show their numbers. */
const shownOf = (block) => (ROWS[block.type] ? ROWS[block.type].flatMap((kind) => linesOf(block).filter((line) => line.kind === kind)) : linesOf(block));

/** What stands under the head of a page: the sections, and behind them the follow-up questions. */
const bodyOf = ({ sections, questions }) => (questions ? [...sections, questions] : sections);

/** The documents under a text, in the order in which the page first shows them; what no line shows comes last. */
function documentsOf(view, language) {
  const text = view.texts[language];
  const laid = laidOut(text);
  const inOrder = allBlocks([laid.answer, laid.scene, ...bodyOf(laid)]);
  const lines = [text.title, ...inOrder.flatMap(shownOf), text.description, ...inOrder.flatMap(linesOf)];
  return [...new Set([...factsUnder(lines)].map((number) => documentOf(view.facts.get(number))))];
}

/** The name of a document: what the names of these facts begin with together, up to a place where a part of each ends. */
function nameOf(facts) {
  const names = facts.map((fact) => fact.source.split(' · ').slice(0, -1).join(' · '));
  const [first] = names;
  let same = 0;
  while (same < first.length && names.every((name) => name[same] === first[same])) same += 1;
  while (same && !names.every((name) => /^(?:$|[,:]| \()/.test(name.slice(same)))) same -= 1;
  const name = same ? first.slice(0, same) : first;
  return name.length > NAME ? name.split(':')[0] : name;
}

function sourcesOf(view, language, documents, { guide, words, write }) {
  const text = view.texts[language];
  // The facts are in English, and so are the names in them.
  const hold = holding(guide.words.en);
  const used = [...factsUnder(text.lines)].map((number) => view.facts.get(number));
  const { sources } = laidOut(text);
  const items = documents.map((name, index) => {
    const facts = used.filter((fact) => documentOf(fact) === name);
    const row = sources.rows.find((each) => documentOf(view.facts.get(each.key)) === name);
    return `<li id="source-${index + 1}"><a href="${escape(facts[0].link)}">${escape(hold(nameOf(facts)))}</a>${HELD}· ${escape(publisherOf(facts[0]))} <span class="shows">${write.inline(row.text)}</span></li>`;
  });
  return `<section class="sources">\n<h2>${escape(words.sources)}</h2>\n<ol>\n${items.join('\n')}\n</ol>\n</section>`;
}

// ── The frame of every page ─────────────────────────────────────────────────

const MARK = '<svg viewBox="0 0 26 26" aria-hidden="true"><circle cx="10" cy="13" r="6.5"/><circle cx="16" cy="13" r="6.5"/></svg>';
const ARROW = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5"/></svg>';
const NAMES = { en: 'English', nl: 'Nederlands' };

/**
 * A whole page.
 * @param {object} guide
 * @param {{ language: string, places: { en: string, nl: string }, title: string, about: string, main: string, name?: string,
 *   type?: string, picture?: string, hidden?: boolean, moves?: boolean }} page `name` is the title for a tab, where it is another
 *   one; `moves` is for a page with a scene
 */
function frame(guide, { language, places, title, about, main, name = title, type = 'website', picture = '/ui/stills/share.jpg', hidden = false, moves = false }) {
  const words = guide.words[language];
  const site = (place) => `${guide.site}${place}`;
  const languages = LANGUAGES.map((each) => (each === language ? `<b lang="${each}">${each.toUpperCase()}</b>` : `<a href="${places[each]}" lang="${each}" hreflang="${each}" aria-label="${NAMES[each]}">${each.toUpperCase()}</a>`));
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(name)} · Ringcreator</title>
<meta name="description" content="${escape(about)}">
${hidden ? '<meta name="robots" content="noindex">\n' : ''}<link rel="canonical" href="${site(places[language])}">
${LANGUAGES.map((each) => `<link rel="alternate" hreflang="${each}" href="${site(places[each])}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${site(places.en)}">
<meta property="og:type" content="${type}">
<meta property="og:site_name" content="Ringcreator">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(about)}">
<meta property="og:url" content="${site(places[language])}">
<meta property="og:image" content="${site(picture)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preload" href="/vendor/inter-4.1/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/guide/guide.css">
${moves ? '<script type="module" src="/guide/page.js"></script>\n' : ''}</head>
<body>
<header class="top">
<a class="name" href="/">${MARK}Ringcreator</a>
<a class="guide" href="${placeOf(language)}">${escape(words.guide)}</a>
<nav class="languages" aria-label="${escape(words.language)}">${languages.join(' <span aria-hidden="true">·</span> ')}</nav>
</header>
<main>
${main}
</main>
</body>
</html>
`;
}

const pathOf = (words, ...steps) => `<nav class="path" aria-label="${escape(words.path)}">${steps.map(({ name, place }) => `<a href="${place}">${escape(name)}</a>`).join(' <span aria-hidden="true">›</span> ')}</nav>`;

// ── The articles ────────────────────────────────────────────────────────────

/** The day on which the last line of an article passed its check. */
function passedOn(view, files) {
  const check = readJson(files, checkPath(view.id));
  return LANGUAGES.filter((language) => view.texts[language]).flatMap((language) => itemsOf(view, language).filter((item) => item.kind === 'line').map((item) => check?.[language]?.[item.sum])).filter(Boolean).sort().at(-1) ?? null;
}

/** The picture that stands for an article in a list. */
function smallOf({ view, files }, { first = false } = {}) {
  const path = `${pictureFolder(view.id)}/${view.article.scene ? 'phone.webp' : laidOut(view.texts.en).scene.file}`;
  return `<img src="/${path}" alt=""${sized(sizeOf(files.readBytes(path)))}${first ? '' : ' loading="lazy"'}>`;
}

/** Where a link in a text goes, from a page in this language. */
const leadsTo = (language, places, { app, issues }) => (target) => ({ app, issues })[target] ?? places.get(target.slice('guide:'.length))[language];

const linkTo = (each, language, under, options) => `<li><a href="${each.places[language]}">${smallOf(each, options)}<span class="words"><span class="title">${escape(plain(each.view.texts[language].title.text))}</span> <span class="under">${under}</span></span></a></li>`;

/** The page of an article. The order is that of D166. */
function articlePage(each, language, { guide, live, places }) {
  const { view, files } = each;
  const { id, article } = view;
  const words = guide.words[language];
  const text = view.texts[language];
  const documents = documentsOf(view, language);
  const app = guide.design ? `/?design=${encodeURIComponent(article.design)}&language=${language}` : '/';
  const write = writer({
    language,
    words,
    leads: leadsTo(language, places, { app }),
    numbers: (...lines) => [...new Set([...factsUnder(lines)].map((number) => documents.indexOf(documentOf(view.facts.get(number))) + 1))].sort((one, other) => one - other),
  });
  const context = { id, article, files, words, write };
  const laid = laidOut(text);
  const { answer, scene } = laid;

  // Themes in turn from this one on, and in each the newest first.
  const at = guide.themes.findIndex((theme) => theme.id === article.theme);
  const far = (other) => (guide.themes.findIndex((theme) => theme.id === other.view.article.theme) - at + guide.themes.length) % guide.themes.length;
  const next = live.filter((other) => other !== each).sort((one, other) => far(one) - far(other)).slice(0, THREE);
  const [read] = [...factsUnder(LANGUAGES.flatMap((name) => view.texts[name].lines))].map((number) => view.facts.get(number).read).sort();

  return frame(guide, {
    language,
    places: each.places,
    title: plain(text.title.text),
    about: plain(text.description.text),
    type: 'article',
    ...(article.scene ? { picture: `/${pictureFolder(id)}/share.jpg`, moves: true } : {}),
    main: `<article>
<div class="opening with-scene">
${pathOf(words, { name: words.guide, place: placeOf(language) }, { name: each.theme[language].name, place: each.theme.places[language] })}
<h1>${write.title(text.title)}</h1>
<div class="answer">
${write.block(answer)}
</div>
${scene.type === 'scene' ? sceneOf(scene, context) : pictureOf(scene, context, { first: true })}
<p class="checked"><span>${escape(fill(words.checked, { date: dayIn(read, words) }))}</span> <a href="${placeOf(language, guide.how[language])}">${escape(words.how)}</a></p>
</div>
${sectionsOf(bodyOf(laid), { words, write, picture: (block) => pictureOf(block, context) })}
</article>
<aside class="to-app">
<div>
<p>${escape(words.invite)}</p>
<a class="button" href="${escape(app)}">${escape(words.button)}${ARROW}</a>
</div>
<img src="/ui/stills/laptop.webp" alt="" loading="lazy">
</aside>
${next.length ? `<section class="next">\n<h2>${escape(words.next)}</h2>\n<ul class="articles">\n${next.map((other) => linkTo(other, language, escape(other.theme[language].name))).join('\n')}\n</ul>\n</section>\n` : ''}${sourcesOf(view, language, documents, { guide, words, write })}`,
  });
}

/** What stands at the address of an article that was taken back. */
function backPage(each, language, { guide }) {
  const words = guide.words[language];
  const title = each.view.texts[language]?.title ? plain(each.view.texts[language].title.text) : words.guide;
  return frame(guide, {
    language, places: each.places, title, about: words.back, hidden: true,
    main: `<div class="opening">
${pathOf(words, { name: words.guide, place: placeOf(language) })}
<h1>${escape(title)}</h1>
<div class="answer">
<p>${escape(words.back)}</p>
<p class="all"><a href="${placeOf(language)}">${escape(words.all)}</a></p>
</div>
</div>`,
  });
}

// ── The lists ───────────────────────────────────────────────────────────────

/** `first` is for the list whose first picture a visitor sees at once. */
const listOf = (articles, language, { first }) => `<ul class="articles">\n${articles.map((each, index) => linkTo(each, language, escape(plain(each.view.texts[language].description.text)), { first: first && !index })).join('\n')}\n</ul>`;

function overviewPage(language, { guide, live }) {
  const words = guide.words[language];
  const themes = guide.themes.map((theme) => ({ theme, own: live.filter((each) => each.view.article.theme === theme.id) })).filter(({ own }) => own.length);
  const sections = themes.map(({ theme, own }, index) => {
    const { name, address } = theme[language];
    const place = own[0].theme.places[language];
    return `<section id="${address}">\n<h2>${place.includes('#') ? escape(name) : `<a href="${place}">${escape(name)}</a>`}</h2>\n${listOf(own, language, { first: !index })}\n</section>`;
  });
  return frame(guide, {
    language, places: { en: placeOf('en'), nl: placeOf('nl') }, title: words.guide, about: words.about,
    main: `<div class="opening">
<h1>${escape(words.guide)}</h1>
<div class="answer">
<p>${escape(words.about)}</p>
</div>
<p class="checked"><a href="${placeOf(language, guide.how[language])}">${escape(words.how)}</a></p>
</div>
${sections.join('\n') || `<p>${escape(words.none)}</p>`}`,
  });
}

function themePage(theme, language, { guide, live }) {
  const words = guide.words[language];
  const { name } = theme[language];
  const own = live.filter((each) => each.view.article.theme === theme.id);
  return frame(guide, {
    language, places: theme.places, title: name, about: fill(words.theme, { theme: name }), name: `${name} · ${words.guide}`,
    main: `<div class="opening">
${pathOf(words, { name: words.guide, place: placeOf(language) })}
<h1>${escape(name)}</h1>
</div>
${own.length ? listOf(own, language, { first: true }) : `<p>${escape(words.none)}</p>`}`,
  });
}

/** "How we make these articles" (D181): a text of its own, without facts. */
function howPage(language, { guide, files, places }) {
  const words = guide.words[language];
  const text = readHow(files, language);
  const first = text.blocks.findIndex((block) => block.type === 'heading');
  const lead = first < 0 ? text.blocks : text.blocks.slice(0, first);
  const write = writer({ language, words, leads: leadsTo(language, places, { app: '/', issues: guide.issues }), numbers: () => [] });
  return frame(guide, {
    language, places: { en: placeOf('en', guide.how.en), nl: placeOf('nl', guide.how.nl) }, title: plain(text.title.text), about: plain(text.description.text),
    main: `<article>
<div class="opening">
${pathOf(words, { name: words.guide, place: placeOf(language) })}
<h1>${write.title(text.title)}</h1>
${lead.length ? `<div class="answer">\n${lead.map(write.block).join('\n')}\n</div>\n` : ''}</div>
${sectionsOf(text.blocks.slice(lead.length), { words, write })}
</article>`,
  });
}

// ── Everything ──────────────────────────────────────────────────────────────

/**
 * Everything that is made of these files.
 * @param {{ read: (path: string) => string|null, readBytes: (path: string) => Buffer|null, exists: (path: string) => boolean, list: (folder: string) => string[] }} files
 * @returns {Map<string, string>} the text of every file under its path
 */
export function pagesOf(files) {
  const guide = readJson(files, 'docs/guide/guide.json');
  const made = new Map();
  const all = articlesIn(files).map(({ id, article }) => {
    const view = readArticle(id, files, guide);
    return { view, files, places: Object.fromEntries(LANGUAGES.map((language) => [language, placeOf(language, article.address[language])])), day: passedOn(view, files) };
  });

  // The newest first; what passed on the same day stands by its name.
  const newest = (one, other) => (other.day ?? '').localeCompare(one.day ?? '') || (one.view.id < other.view.id ? -1 : 1);
  const live = all.filter((each) => each.view.article.status === 'live').sort(newest);
  const themes = guide.themes.map((theme) => {
    // An article counts also when it was taken back, or began here and has moved since, so that this page never disappears.
    const own = all.filter(({ view }) => [view.article.theme, view.theme?.id].includes(theme.id)).length >= THREE;
    return { ...theme, own, places: Object.fromEntries(LANGUAGES.map((language) => [language, own ? placeOf(language, theme[language].address) : `${placeOf(language)}#${theme[language].address}`])) };
  });
  for (const each of all) each.theme = themes.find((theme) => theme.id === each.view.article.theme);

  const context = { guide, files, live, places: new Map(all.map((each) => [each.view.id, each.places])) };
  const listed = [];
  const add = (place, content, day = undefined) => { made.set(fileOf(place), content); if (day !== undefined) listed.push({ place, day }); };
  if (all.length) {
    for (const language of LANGUAGES) {
      add(placeOf(language), overviewPage(language, context), null);
      for (const theme of themes) if (theme.own) add(theme.places[language], themePage(theme, language, context), null);
      for (const each of live) add(each.places[language], articlePage(each, language, context), each.day);
      for (const each of all) if (!live.includes(each)) add(each.places[language], backPage(each, language, context));
      add(placeOf(language, guide.how[language]), howPage(language, context), null);
    }
  }

  // In the order of the themes, the newest first: the first article that names a note of the app has it.
  const links = {};
  for (const theme of guide.themes) for (const { view, places } of live.filter((each) => each.view.article.theme === theme.id)) for (const note of view.article.facts ?? []) links[note] ??= places;
  made.set('guide/links.json', `${JSON.stringify(Object.fromEntries(Object.entries(links).sort(([one], [other]) => (one < other ? -1 : 1))), null, 2)}\n`);
  made.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[{ place: '/', day: null }, ...listed].map(({ place, day }) => `  <url><loc>${guide.site}${place}</loc>${day ? `<lastmod>${day}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`);
  return made;
}
