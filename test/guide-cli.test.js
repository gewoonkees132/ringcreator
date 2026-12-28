// The command line of the Ring guide, on a real repository (docs/design/ring-guide.md, section 11): the words
// of a command, its exit code, and what it leaves behind. The tests follow each other on one checkout. The way to
// `main` is in guide-cli-land.test.js.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { factFile, factsFor, goodText, plan, stills } from './helpers/guide.js';
import { git, makeRepository, put, read, root, tool } from './helpers/guide-git.js';

let work, onMain, remove;
before(() => { ({ work, onMain, remove } = makeRepository()); });
after(() => remove());

test('next from the command line: it commits, writes the brief, and starts itself anew when the tool has changed', () => {
  const first = tool(work, 'next');
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /Step 1 of 11/);
  put(work, { 'docs/guide/gold/article.json': `${JSON.stringify(plan(), null, 2)}\n` });
  onMain({ 'tools/guide/limits.mjs': `${readFileSync(join(root, 'tools/guide/limits.mjs'), 'utf8')}// newer still\n` });
  const next = tool(work, 'next', '--wake');
  assert.equal(next.status, 0, next.stderr);
  assert.match(next.stdout, /starts anew[\s\S]*guide-researcher/);
  assert.match(read(work, 'tools/guide/limits.mjs'), /newer still/);
  const brief = next.stdout.match(/`(\.scratch\/guide\/gold\/brief-\d+\.md)`/)[1];
  assert.match(read(work, brief), /How much gold is in it\?/);
  assert.equal(git(work, 'log', '-1', '--no-merges', '--format=%s'), 'Ring guide, gold: the plan');
  const run = JSON.parse(read(work, 'docs/guide/runs/gold.json'));
  assert.deepEqual([run.theme, run.wakes.length, run.handed.step], ['metals', 1, 2]);
});

test('check, keep and status from the command line, with exit code 1 and a reason a line when it is not good', () => {
  put(work, { 'docs/research/guide/metals.md': factFile(factsFor()), 'docs/guide/gold/en.md': goodText('en').replace('::: answer', 'It costs 5 euros.\n\n::: answer') });
  const text = tool(work, 'check', 'en');
  assert.equal(text.status, 1);
  assert.match(text.stdout, /^docs\/guide\/gold\/en\.md:\d+: .*money/m);
  const facts = tool(work, 'check', 'facts');
  assert.equal(facts.status, 1, 'nobody confirmed them');
  assert.equal(facts.stdout.trim().split('\n').length, 6);
  assert.equal(tool(work, 'keep', 'en:12345678', 'because').status, 1);
  const status = tool(work, 'status');
  assert.equal(status.status, 0, status.stderr);
  assert.match(status.stdout, /gold.*step 2/);
  const stopped = tool(work, 'next', '--stop', 'the tool is wrong');
  assert.equal(stopped.status, 0);
  assert.match(stopped.stdout, /stopped: the tool is wrong/);
  assert.match(tool(work, 'next', '--resume', '2', "the owner's words").stdout, /guide-researcher/);
  assert.match(tool(work, 'next', '--give-up', 'never mind').stdout, /given up/);
});

test('without a command it says which there are, and changes nothing: whoever tries it does not make the pages', () => {
  const before = git(work, 'status', '--porcelain');
  const { status, stdout, stderr } = tool(work);
  assert.deepEqual([status, stderr], [0, '']);
  for (const name of ['make', 'check', 'open', 'confirm', 'picture', 'keep', 'next', 'status', 'stills', 'shots', 'gate', 'land', 'live', 'withdraw']) assert.match(stdout, new RegExp(`^ *${name}\\b`, 'm'), name);
  assert.deepEqual([git(work, 'status', '--porcelain'), read(work, 'sitemap.xml')], [before, null]);
});

test('make makes the pages and takes away those of what is gone, and each time a second run has nothing to do', () => {
  assert.equal(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts.guide, 'node tools/guide.mjs make');
  const half = tool(work, 'make');
  assert.equal(half.status, 1);
  assert.match(half.stdout, /^Nothing was made[\s\S]*^docs\/guide\/gold\/nl\.md:1: /m);
  assert.equal(read(work, 'sitemap.xml'), null);

  const twice = () => {
    const [first, second] = [tool(work, 'make'), tool(work, 'make')];
    assert.equal(first.status, 0, first.stdout + first.stderr);
    assert.equal(second.status, 0, second.stdout + second.stderr);
    assert.match(second.stdout, /^There is nothing to change/);
    return first.stdout;
  };
  put(work, { 'docs/guide/gold/en.md': goodText('en'), 'docs/guide/gold/nl.md': goodText('nl') });
  for (const [path, bytes] of Object.entries(stills('gold'))) put(work, { [path]: bytes });
  const made = twice();
  for (const path of ['en/guide/which-gold-fits/index.html', 'nl/gids/welk-goud-past/index.html', 'en/guide/index.html', 'guide/links.json', 'sitemap.xml']) assert.ok(made.includes(`made ${path}\n`) && read(work, path), path);
  // Another address, before the article is live: the old page goes, and its folder with it.
  put(work, { 'docs/guide/gold/article.json': JSON.stringify(plan({ address: { en: 'gold-for-a-ring', nl: 'welk-goud-past' } })) });
  assert.match(twice(), /^took away en\/guide\/which-gold-fits\/index\.html$/m);
  assert.equal(existsSync(join(work, 'en/guide/which-gold-fits')), false);
  // An empty folder is no page, whoever left it there.
  mkdirSync(join(work, 'en/guide/left/behind'), { recursive: true });
  assert.match(tool(work, 'make').stdout, /^There is nothing to change/);
  rmSync(join(work, 'en/guide/left'), { recursive: true });
  rmSync(join(work, 'docs/guide/gold'), { recursive: true });
  twice();
  assert.deepEqual([existsSync(join(work, 'en')), existsSync(join(work, 'nl')), read(work, 'guide/links.json')], [false, false, '{}\n']);
});

test('a command that is not there, or that cannot be followed, says so', () => {
  for (const args of [['nothing'], ['toString'], ['constructor'], ['gate', 'guide/gold'], ['gate', 'guide/gold', 'HEAD', 'more'], ['gate', 'guide/gold', 'no-such-commit'], ['due'], ['due', 'metals'], ['land', 'gold'], ['live', 'gold'], ['withdraw', 'gold'], ['withdraw', 'gold', 'without', 'quotes'], ['withdraw', 'no-such-article', 'why'], ['next', '--resume'], ['next', '--wrong'], ['next', '--constructor'], ['open'], ['picture', 'HI-1'], ['stills'], ['shots', 'gold', 'silver'], ['stills', 'silver'], ['shots', 'silver']]) {
    const { status, stdout, stderr } = tool(work, ...args);
    assert.equal(status, 1, args.join(' '));
    assert.ok(stdout.trim() && !stderr, `${args.join(' ')}: ${stderr}`);
    assert.doesNotMatch(stdout, /fault in the tool/, args.join(' '));
  }
});
