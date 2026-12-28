// The Ring guide as it stands in this repository (docs/design/ring-guide.md, sections 5, 7, 8, 11, 14 and 15): the
// themes, the facts, the articles and what passed its check, their pages, and the agents that make them. It uses the
// functions of the tool itself, without network or browser.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { articlesIn, checkPath, readArticle, readHow, readJson } from '../tools/guide/article.mjs';
import { checkCommand } from '../tools/guide/commands.mjs';
import { dayOf, factPath } from '../tools/guide/facts.mjs';
import { LIMITS } from '../tools/guide/limits.mjs';
import { moduleProblems, pictureProblems, scenePath } from '../tools/guide/look.mjs';
import { outOfDate } from '../tools/guide/make.mjs';
import { pagesOf } from '../tools/guide/pages.mjs';
import { missing } from '../tools/guide/reading.mjs';
import { filesOnDisk } from '../tools/guide/repo.mjs';
import { COLOURS } from '../tools/guide/text.mjs';
import { weightOf } from '../tools/guide/weight.mjs';
import { inTheClear, strayLinks } from './helpers/guide.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
/** The files as they are, on no branch: `check` then looks at everything, also when this runs on the branch of an article. */
const files = { branch: null, ...filesOnDisk(root) };
const guide = readJson(files, 'docs/guide/guide.json');
const design = read('docs/design/ring-guide.md');

/** The rows of the table in the document whose head begins with these words. */
function table(head) {
  const lines = design.split('\n');
  const at = lines.findIndex((line) => line.startsWith(`| ${head} |`));
  assert.ok(at > 0, `the document has no table "${head}"`);
  const end = lines.findIndex((line, index) => index > at && !line.startsWith('|'));
  return lines.slice(at + 2, end).map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
}
const inCode = (cell) => [...cell.matchAll(/`([^`]+)`/g)].map((match) => match[1]);

test('the themes are the five of section 5, with their addresses and their fact files', () => {
  const rows = table('Theme | In Dutch').map(([en, nl, addresses, facts]) => ({ en, nl, addresses: inCode(addresses), file: inCode(facts)[0], prefix: facts.match(/([A-Z]{2})-$/)[1] }));
  assert.equal(rows.length, 5);
  assert.deepEqual(guide.themes.map((theme) => ({ en: theme.en.name, nl: theme.nl.name, addresses: [theme.en.address, theme.nl.address], file: factPath(theme).split('/').at(-1), prefix: theme.facts })), rows);
  for (const theme of guide.themes) assert.ok(files.exists(factPath(theme)), factPath(theme));
  // Section 8 names the page of D181, and D159 and the brief the address of the app.
  for (const [language, folder] of [['en', 'en/guide'], ['nl', 'nl/gids']]) assert.ok(design.includes(`/${folder}/${guide.how[language]}/`));
  assert.ok(design.includes(new URL(guide.site).hostname));
  // Section 10: until the owner has approved M2 the app knows no starting design in its address, and every button goes to "/".
  assert.equal(guide.design, false);
});

test('every fact and every article keeps the rules', () => {
  const { ok, lines } = checkCommand({ repo: files, now: new Date() });
  assert.ok(ok, lines.join('\n'));
});

test('every line of a live article, and every fact under it, has its PASS', () => {
  for (const { id, article } of articlesIn(files)) {
    if (article.status !== 'live') continue;
    const view = readArticle(id, files, guide);
    const check = readJson(files, checkPath(id));
    for (const language of ['en', 'nl']) {
      assert.ok(view.texts[language], `${id} has no ${language}.md`);
      assert.deepEqual(missing(view, check, language).map((item) => item.line?.text ?? item.id), [], `${id}, ${language}`);
    }
  }
});

// ── The pages (section 8) ───────────────────────────────────────────────────

test('what `npm run guide` makes is up to date, and nothing keeps it from being made', () => {
  const { changed, gone, open } = outOfDate(files, dayOf(new Date()));
  assert.deepEqual({ changed: [...changed.keys()], gone, open }, { changed: [], gone: [], open: [] }, 'run `npm run guide`');
});

test('nothing on a page is what the content security policy refuses, every link leads somewhere, and no page is too heavy', () => {
  const pages = new Map([...pagesOf(files)].filter(([path]) => path.endsWith('.html')));
  const sources = guide.themes.flatMap((theme) => [...read(factPath(theme)).matchAll(/^- Link: (.*)$/gm)].map((match) => match[1].trim()));
  assert.deepEqual(strayLinks(pages, sources), []);
  for (const [path, html] of pages) {
    assert.deepEqual(inTheClear(html), [], path);
    assert.ok(weightOf(path, html, files) <= LIMITS.page, `${path} is ${weightOf(path, html, files)} bytes, and at most ${LIMITS.page}`);
  }
});

test('the scene of a live article may stand on the page, and its pictures are light enough', () => {
  for (const { id, article } of articlesIn(files)) {
    if (article.status !== 'live') continue;
    if (article.scene || files.exists(scenePath(id))) assert.deepEqual(moduleProblems(files, id), [], id);
    assert.deepEqual(pictureProblems(readArticle(id, files, guide), files), [], id);
  }
});

test('the words on a scene go along with what they stand at: the stylesheet has the times of the small stage', () => {
  const [, fade, move] = read('guide/scene.js').match(/const TIME = \{ fade: ([\d.]+), move: ([\d.]+) \};/);
  const [, label] = read('guide/guide.css').match(/\.pressed \.label \{ transition: ([^;}]*)/);
  const times = Object.fromEntries(label.split(/,\s*(?![^(]*\))/).map((part) => [part.trim().split(' ')[0], Number(part.match(/([\d.]+)s\b/)[1])]));
  assert.deepEqual(times, { left: Number(move), top: Number(move), opacity: Number(fade) });
  // Slow at both ends in the same way: 3t² − 2t³ is this curve.
  assert.equal(label.match(/cubic-bezier\(([^)]*)\)/g).every((curve) => curve === 'cubic-bezier(.3333, 0, .6667, 1)'), true);
});

test('the template has the same words in both languages, with the same places to fill in', () => {
  const { en, nl } = guide.words;
  assert.deepEqual(Object.keys(nl), Object.keys(en));
  assert.deepEqual([en.months.length, nl.months.length], [12, 12]);
  const places = (text) => [...text.matchAll(/\{\w+\}/g)].map(([place]) => place).sort();
  for (const [key, text] of Object.entries(en)) {
    if (key === 'months') continue;
    assert.ok(text.trim() && nl[key].trim(), key);
    assert.deepEqual(places(nl[key]), places(text), key);
  }
  // D159, D181 and section 8, in the words of the document.
  assert.deepEqual([en.guide, nl.guide, en.how], ['Ring guide', 'Ringengids', 'How we make these articles']);
  assert.ok(design.includes(`"${en.checked.replace('{date}', '28 December 2026')}"`) && design.includes(`"${en.back}"`));
});

test('"How we make these articles" says what D181 asks for, in both languages, and claims no person behind it', () => {
  const [en, nl] = ['en', 'nl'].map((language) => readHow(files, language));
  for (const text of [en, nl]) assert.deepEqual(text.problems, []);
  assert.deepEqual([en.title.text, nl.title.text], [guide.words.en.how, guide.words.nl.how]);
  const shape = (text) => text.blocks.map((block) => [block.type, block.level ?? null, block.items?.length ?? null]);
  assert.deepEqual(shape(nl), shape(en));
  const said = (text) => text.lines.map((line) => line.text).join(' ');
  assert.match(said(en), /are written with AI\. A second AI[^.]* checks every claim against its source/);
  assert.match(said(nl), /zijn geschreven met AI\. Een tweede AI[^.]* legt elke bewering naast haar bron/);
  for (const text of [en, nl]) assert.equal([...said(text).matchAll(/\]\(issues\)/g)].length, 1);
  assert.match(guide.issues, /^https:\/\/github\.com\/[\w-]+\/ringcreator\/issues$/);
  assert.doesNotMatch(said(en), /\b(?:person|people|human|owner|editor|approv\w+|sign\w* off)\b/i);
  assert.doesNotMatch(said(nl), /\b(?:persoon|mens\w*|eigenaar|redact\w+|goedgekeurd\w*|goedkeur\w*)\b/i);
});

test('the pages have the colours and the font of the app, light only, without the font that one foreign letter would bring', () => {
  const [app, own] = [read('app.css'), read('guide/guide.css')];
  const colours = (css) => new Map([...css.matchAll(/^\s*(--[\w-]+): (#[0-9A-F]{6});/gm)].map((match) => [match[1], match[2]]));
  assert.ok(colours(own).size >= 9);
  for (const [name, colour] of colours(own)) assert.equal(colour, colours(app).get(name), name);
  // A colour without a name is one that the app uses, too. Only what a table draws has colours of its own: a grey, and one for each metal.
  const drawn = /^\.graph (?:svg|\.(\w+)) \{ color: #[0-9A-F]{6}; \}$/gm;
  assert.deepEqual([...own.matchAll(drawn)].map((match) => match[1] ?? null), [null, ...COLOURS]);
  for (const [colour] of own.replace(drawn, '').matchAll(/#[0-9A-F]{3,8}\b/gi)) assert.ok(app.includes(colour), colour);
  assert.doesNotMatch(own, /prefers-color-scheme|color-scheme/);
  const faces = [...own.matchAll(/@font-face \{([\s\S]*?)\}/g)].map((match) => match[1]);
  const fonts = faces.filter((rule) => /url\(/.test(rule));
  assert.deepEqual(fonts.map((rule) => rule.match(/font-family: '([^']+)'/)[1]), ['Inter', 'Inter']);
  // Until Inter is there, a font of the device stands in for it: nobody waits for that one, and it is as wide, so that the page does not jump.
  const others = faces.filter((rule) => !fonts.includes(rule));
  assert.ok(others.length > 0 && others.every((rule) => /src: local\(/.test(rule) && /size-adjust: 1\d\d%/.test(rule)));
  assert.ok(own.includes(`'Inter', '${others[0].match(/font-family: '([^']+)'/)[1]}', system-ui, sans-serif`));
  // Ł is U+0141. Of the files of the app the pages ask for those without it.
  for (const rule of fonts) {
    const [, path] = rule.match(/url\('\.\.\/(vendor\/[^']+)'\)/);
    assert.ok(app.includes(path) && files.exists(path), path);
    const ranges = [...rule.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/g)].map(([, from, to = from]) => [parseInt(from, 16), parseInt(to, 16)]);
    assert.ok(ranges.length > 10 && !ranges.some(([from, to]) => from <= 0x141 && to >= 0x141), path);
  }
});

// ── The agents (section 14) ─────────────────────────────────────────────────

const AGENTS = { Researcher: 'guide-researcher', Writer: 'guide-writer', Checker: 'guide-checker', 'Scene builder': 'guide-scene' };

test('each agent has the model, the effort, the turns and the tools of the table of section 14, and names its sections', () => {
  const rows = new Map(table('Role | Model and effort').map(([role, ...cells]) => [role, cells]));
  assert.deepEqual([...rows.keys()], ['Lead', ...Object.keys(AGENTS)]);
  for (const [role, name] of Object.entries(AGENTS)) {
    const [model, , turns, tools] = rows.get(role);
    const [, head, body] = read(`.claude/agents/${name}.md`).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const fields = Object.fromEntries(head.split('\n').map((line) => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]));
    assert.match(model, /^Opus 5\.6, /);
    assert.deepEqual([fields.name, fields.model, fields.effort, fields.maxTurns, fields.tools], [name, 'claude-opus-5-6', inCode(model)[0], turns, tools], name);
    assert.ok(fields.description);
    assert.deepEqual(Object.keys(fields).sort(), ['description', 'effort', 'maxTurns', 'model', 'name', 'tools'], 'a field that Claude Code does not know is dropped in silence');
    // One line below the head: the rules stand in the document only.
    assert.equal(body.trim().split('\n').length, 1);
    const [, sections] = design.match(new RegExp(`^#### ${role} \\((sections [\\d, and]+)\\)$`, 'm'));
    assert.ok(body.includes(`${sections}, and of section 14`) && body.includes(`"${role}"`), `${name}: ${sections}`);
  }
});
