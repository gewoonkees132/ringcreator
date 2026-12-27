// What the tool of the Ring guide asks of git, on a real repository (docs/design/ring-guide.md, sections 12
// and 18). The tests follow each other on one checkout.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { gitRepo } from '../tools/guide/repo.mjs';
import { COMMON } from './helpers/guide-run.js';
import { git, makeRepository, put, read, root } from './helpers/guide-git.js';

let folder, origin, work, onMain, remove;
before(() => { ({ folder, origin, work, onMain, remove } = makeRepository()); });
after(() => remove());

test('it reads and writes the files of its checkout, and reads main without checking it out', () => {
  const repo = gitRepo(work);
  assert.equal(repo.branch, 'guide/gold');
  repo.write('docs/guide/gold/en.md', 'title: A?\n');
  repo.append('.scratch/guide/gold/opened.jsonl', '{}\n');
  repo.append('.scratch/guide/gold/opened.jsonl', '{}\n');
  assert.equal(repo.read('docs/guide/gold/en.md'), 'title: A?\n');
  assert.equal(repo.read('.scratch/guide/gold/opened.jsonl'), '{}\n{}\n');
  assert.equal(repo.read('docs/guide/none.md'), null);
  assert.equal(repo.readBytes('docs/guide/none.md'), null);
  assert.deepEqual(repo.list('docs/guide/gold'), ['en.md']);
  assert.deepEqual(repo.list('docs/nothing'), []);
  assert.ok(repo.exists('library/x.json') && !repo.exists('library/y.json'));
  assert.equal(repo.main.read('library/x.json'), '1\n');
  assert.equal(repo.main.read('docs/guide/guide.json'), COMMON['docs/guide/guide.json']);
  assert.equal(repo.main.read('docs/guide/gold/en.md'), null);
  assert.deepEqual(repo.main.list('docs/guide'), ['guide.json', 'how.en.md', 'how.nl.md']);
  assert.ok(repo.main.exists('library/x.json') && !repo.main.exists('docs/guide/gold/en.md'));
  assert.deepEqual(repo.changes(), ['docs/guide/gold/en.md'], '.scratch is no change');
});

test('a file that is taken away takes the folders with it that it leaves empty, and no others', () => {
  const repo = gitRepo(work);
  put(work, { 'en/guide/one/index.html': 'x', 'en/guide/two/index.html': 'y' });
  repo.remove('en/guide/one/index.html');
  assert.deepEqual(repo.list('en/guide'), ['two']);
  repo.remove('en/guide/two/index.html');
  assert.equal(repo.exists('en'), false);
  assert.ok(repo.exists('docs/guide/guide.json'));
  // What is not there is gone already.
  repo.remove('en/guide/two/index.html');
});

test('it commits the files it is told to and no others, with a plain message', () => {
  const repo = gitRepo(work);
  put(work, { 'library/x.json': '2\n' });
  repo.commit(['docs/guide/gold/en.md'], 'Ring guide, gold: the English text');
  assert.deepEqual(repo.changes(), ['library/x.json']);
  assert.equal(git(work, 'log', '-1', '--format=%B'), 'Ring guide, gold: the English text');
  assert.equal(git(work, 'show', '--format=', '--name-only', 'HEAD'), 'docs/guide/gold/en.md');
  repo.remove('docs/guide/gold/en.md');
  repo.commit(['docs/guide/gold/en.md'], 'and it is gone');
  assert.equal(git(work, 'show', '--format=', '--name-status', 'HEAD'), 'D\tdocs/guide/gold/en.md');
});

test('what is put aside is kept, and the file is again what it was', () => {
  const repo = gitRepo(work);
  put(work, { 'tools/new file.mjs': 'mine\n' });
  rmSync(join(work, 'docs/guide/guide.json'));
  git(work, 'add', 'tools/new file.mjs');
  const strange = repo.changes();
  assert.deepEqual(strange, ['docs/guide/guide.json', 'library/x.json', 'tools/new file.mjs']);
  repo.putAside(strange, '.scratch/guide/aside/1');
  assert.deepEqual(repo.changes(), []);
  assert.equal(read(work, 'library/x.json'), '1\n');
  assert.equal(read(work, 'docs/guide/guide.json'), COMMON['docs/guide/guide.json']);
  assert.equal(read(work, 'tools/new file.mjs'), null);
  assert.equal(read(work, '.scratch/guide/aside/1/library/x.json'), '2\n');
  assert.equal(read(work, '.scratch/guide/aside/1/tools/new file.mjs'), 'mine\n');
});

test('it brings main in, says when the tool is another one, and leaves everything as it was on a conflict', () => {
  const repo = gitRepo(work);
  assert.deepEqual(repo.bringMain(), { moved: false, conflicts: [], tool: false });
  onMain({ 'library/x.json': '3\n' });
  assert.deepEqual(repo.fetch(), { ok: true });
  repo.write('docs/guide/runs/gold.json', '{}\n');
  assert.deepEqual(repo.bringMain(), { moved: true, conflicts: [], tool: false });
  assert.equal(read(work, 'library/x.json'), '3\n');
  assert.equal(read(work, 'docs/guide/runs/gold.json'), '{}\n', 'notes that are not committed stay');
  onMain({ 'tools/guide/limits.mjs': `${readFileSync(join(root, 'tools/guide/limits.mjs'), 'utf8')}// newer\n` });
  repo.fetch();
  assert.equal(repo.bringMain().tool, true);
  repo.write('library/x.json', 'ours\n');
  repo.commit(['library/x.json'], 'ours');
  onMain({ 'library/x.json': 'theirs\n' });
  repo.fetch();
  const head = git(work, 'rev-parse', 'HEAD');
  assert.deepEqual(repo.bringMain(), { moved: true, conflicts: ['library/x.json'], tool: false });
  assert.equal(git(work, 'rev-parse', 'HEAD'), head);
  assert.equal(read(work, 'library/x.json'), 'ours\n');
  repo.write('library/x.json', 'theirs\n');
  repo.commit(['library/x.json'], 'as main has it');
  assert.deepEqual(repo.bringMain().conflicts, []);
  rmSync(join(work, 'docs/guide/runs/gold.json'));
});

test('what npm run guide makes is taken from main instead of merged, and is no conflict', () => {
  const repo = gitRepo(work);
  const made = { 'sitemap.xml': 'ours\n', 'guide/links.json': 'ours\n', 'nl/gids/goud/index.html': 'ours\n' };
  onMain({ 'sitemap.xml': 'first\n', 'guide/links.json': 'first\n' });
  repo.fetch();
  repo.bringMain();
  for (const [path, content] of Object.entries(made)) repo.write(path, content);
  repo.commit(Object.keys(made), 'ours');
  repo.write('docs/guide/runs/gold.json', '{}\n');
  onMain({ 'sitemap.xml': 'theirs\n', 'library/x.json': 'newest\n', 'guide/links.json': null });
  repo.fetch();
  assert.deepEqual(repo.bringMain(), { moved: true, conflicts: [], tool: false });
  assert.deepEqual(['sitemap.xml', 'guide/links.json', 'nl/gids/goud/index.html', 'library/x.json'].map((path) => read(work, path)), ['theirs\n', null, 'ours\n', 'newest\n']);
  assert.deepEqual(repo.changes(), ['docs/guide/runs/gold.json'], 'the merge is a commit, and the notes of the run stay out of it');
  assert.equal(git(work, 'log', '-1', '--format=%P').split(' ').length, 2);
  assert.doesNotMatch(git(work, 'log', '-1', '--format=%B'), /#|onflict/);
  assert.equal(repo.bringMain().moved, false);
  // A conflict in anything else beside it: everything stays as it was.
  repo.write('sitemap.xml', 'ours again\n');
  repo.write('library/x.json', 'ours\n');
  repo.commit(['sitemap.xml', 'library/x.json'], 'ours again');
  onMain({ 'sitemap.xml': 'theirs again\n', 'library/x.json': 'theirs again\n' });
  repo.fetch();
  assert.deepEqual(repo.bringMain(), { moved: true, conflicts: ['library/x.json'], tool: false });
  assert.equal(read(work, 'sitemap.xml'), 'ours again\n');
  repo.write('library/x.json', 'theirs again\n');
  repo.commit(['library/x.json'], 'as main has it');
  assert.deepEqual(repo.bringMain().conflicts, []);
  rmSync(join(work, 'docs/guide/runs/gold.json'));
});

test('without a connection it says so', () => {
  const repo = gitRepo(work);
  git(work, 'remote', 'set-url', 'origin', join(folder, 'nowhere.git'));
  const { ok, why } = repo.fetch();
  git(work, 'remote', 'set-url', 'origin', origin);
  assert.equal(ok, false);
  assert.ok(why);
});

test('it sees the runs on the other branches: in their worktrees with what is not committed, and without one', () => {
  const second = join(folder, 'second');
  git(work, 'worktree', 'add', '-q', '-b', 'guide/width', second, 'origin/main');
  put(second, { 'docs/guide/runs/width.json': '{"theme":"choosing"}' });
  git(work, 'branch', 'guide/made', 'guide/gold');
  git(work, 'branch', 'guide-of-something', 'guide/gold');
  const others = gitRepo(work).others();
  assert.deepEqual(others.map((each) => each.branch).sort(), ['guide/made', 'guide/width']);
  const files = (branch) => others.find((each) => each.branch === branch).files;
  assert.equal(files('guide/width').read('docs/guide/runs/width.json'), '{"theme":"choosing"}');
  assert.equal(files('guide/made').read('docs/guide/runs/made.json'), null);
  assert.equal(files('guide/made').read('library/x.json'), 'theirs again\n');
  git(work, 'worktree', 'remove', '--force', second);
  git(work, 'branch', '-qD', 'guide/width', 'guide/made');
});
