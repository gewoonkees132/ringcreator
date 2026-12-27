// The command line of the Ring guide, on a real repository (docs/design/ring-guide.md, section 11): the words
// of a command, its exit code, and what it leaves behind. The tests follow each other on one checkout.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { factFile, factsFor, goodText, plan } from './helpers/guide.js';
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

test('a command that is not there, or not built yet, says so', () => {
  for (const args of [['nothing'], ['toString'], ['constructor'], ['gate'], ['next', '--resume'], ['next', '--wrong'], ['next', '--constructor'], ['open'], ['picture', 'HI-1']]) {
    const { status, stdout, stderr } = tool(work, ...args);
    assert.equal(status, 1, args.join(' '));
    assert.ok(stdout.trim() && !stderr, `${args.join(' ')}: ${stderr}`);
    assert.doesNotMatch(stdout, /fault in the tool/, args.join(' '));
  }
});
