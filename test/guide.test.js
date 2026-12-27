// The Ring guide as it stands in this repository (docs/design/ring-guide.md, sections 5, 7, 11, 14 and 15): the
// themes, the facts, the articles and what passed its check, and the agents that make them. It uses the functions
// of the tool itself, without network or browser.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { articlesIn, checkPath, readArticle, readJson } from '../tools/guide/article.mjs';
import { checkCommand } from '../tools/guide/commands.mjs';
import { factPath } from '../tools/guide/facts.mjs';
import { missing } from '../tools/guide/reading.mjs';
import { filesOnDisk } from '../tools/guide/repo.mjs';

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
