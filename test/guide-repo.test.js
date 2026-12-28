// What the tool of the Ring guide asks of git, on a real repository (docs/design/ring-guide.md, sections 12
// and 18). The tests follow each other on one checkout.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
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

test('a merge that a broken turn left open is undone, and what stood beside it stays', () => {
  const repo = gitRepo(work);
  assert.equal(repo.settle(), false, 'there is nothing to undo');
  repo.write('sitemap.xml', 'ours\n');
  repo.commit(['sitemap.xml'], 'ours');
  repo.write('docs/guide/runs/gold.json', '{"notes":1}\n');
  onMain({ 'sitemap.xml': 'theirs once more\n', 'library/beside.json': 'by the way\n' });
  repo.fetch();
  const before = [git(work, 'rev-parse', 'HEAD'), read(work, 'library/beside.json')];
  const isOpen = () => spawnSync('git', ['rev-parse', '--verify', '--quiet', 'MERGE_HEAD'], { cwd: work }).status === 0;
  assert.equal(spawnSync('git', ['merge', '-q', 'origin/main'], { cwd: work }).status, 1);
  // Half of what comes next was done when it stopped.
  git(work, 'checkout', 'origin/main', '--', 'sitemap.xml');
  assert.equal(isOpen(), true);
  assert.equal(repo.settle(), true);
  assert.deepEqual([isOpen(), git(work, 'rev-parse', 'HEAD'), read(work, 'library/beside.json'), read(work, 'sitemap.xml')], [false, ...before, 'ours\n']);
  assert.equal(read(work, 'docs/guide/runs/gold.json'), '{"notes":1}\n');
  assert.deepEqual(repo.bringMain(), { moved: true, conflicts: [], tool: false });
  assert.deepEqual([read(work, 'sitemap.xml'), read(work, 'library/beside.json')], ['theirs once more\n', 'by the way\n']);
  rmSync(join(work, 'docs/guide/runs/gold.json'));
});

test('of a file that is the run\'s own its version stays, whatever main made of it', () => {
  const repo = gitRepo(work);
  onMain({ 'docs/guide/gold/article.json': '{"status":"live"}\n' });
  repo.fetch();
  repo.bringMain();
  repo.write('docs/guide/gold/article.json', '{"status":"live","questions":["one more"]}\n');
  repo.commit(['docs/guide/gold/article.json'], 'one more question');
  onMain({ 'docs/guide/gold/article.json': '{"status":"withdrawn"}\n', 'library/beside.json': 'with it\n' });
  repo.fetch();
  assert.deepEqual(repo.bringMain().conflicts, ['docs/guide/gold/article.json']);
  assert.deepEqual(repo.bringMain({ kept: (path) => path === 'docs/guide/gold/article.json' }), { moved: true, conflicts: [], tool: false });
  assert.deepEqual([read(work, 'docs/guide/gold/article.json'), read(work, 'library/beside.json')], ['{"status":"live","questions":["one more"]}\n', 'with it\n']);
  assert.deepEqual([repo.changes(), repo.bringMain().moved], [[], false]);
  repo.remove('docs/guide/gold/article.json');
  repo.commit(['docs/guide/gold/article.json'], 'as it was');
});

test('it says what a commit brings: every file with its mode, since the branch last took main in, and whether that was the newest', () => {
  const repo = gitRepo(work);
  const start = git(work, 'rev-parse', 'HEAD');
  const before = repo.change().changed;
  put(work, { 'docs/guide/gold/en.md': 'title: A?\n', 'guide/pictures/gold/een ring, van goud ë.webp': 'x', 'tools/run.mjs': 'x' });
  rmSync(join(work, 'library/facts.json'));
  git(work, 'add', '-A');
  const link = git(work, 'hash-object', '-w', 'library/x.json');
  git(work, 'update-index', '--chmod=+x', 'tools/run.mjs');
  git(work, 'update-index', '--add', '--cacheinfo', `120000,${link},guide/scenes/gold.js`);
  git(work, 'commit', '-qm', 'many kinds of files');
  const changed = [
    { path: 'docs/guide/gold/en.md', mode: '100644' }, { path: 'guide/pictures/gold/een ring, van goud ë.webp', mode: '100644' }, { path: 'guide/scenes/gold.js', mode: '120000' },
    { path: 'library/facts.json', mode: '000000' }, { path: 'tools/run.mjs', mode: '100755' },
  ];
  const { files, changed: found, hasMain } = repo.change();
  assert.deepEqual([found.filter(({ path }) => !before.some((each) => each.path === path)), hasMain], [changed, true]);
  assert.equal(files.read('docs/guide/gold/en.md'), 'title: A?\n');
  // What stands on the disk and in no commit says nothing, and what `main` got since is not of this change.
  put(work, { 'library/x.json': 'not committed\n' });
  onMain({ 'library/new.json': '1\n' });
  repo.fetch();
  const later = repo.change();
  assert.deepEqual([later.changed, later.hasMain, later.files.read('library/x.json')], [found, false, 'theirs again\n']);
  // Another commit than the one that is checked out, by its number.
  assert.deepEqual(repo.change(start).changed, before);
  assert.equal(repo.change('no-such-commit'), null);
  git(work, 'reset', '-q', '--hard', start);
});

test('it brings a branch of GitHub to its commit without force, and says why when that is refused', () => {
  const repo = gitRepo(work);
  const head = git(work, 'rev-parse', 'HEAD');
  assert.deepEqual([repo.onto, repo.head(), repo.headOf('guide/gold')], ['main', head, null]);
  assert.deepEqual(repo.push('guide/gold'), { ok: true });
  assert.deepEqual([repo.headOf('guide/gold'), git(origin, 'rev-parse', 'guide/gold')], [head, head]);
  assert.deepEqual(repo.push('guide/gold'), { ok: true }, 'there is nothing to do');
  // Somebody else brought something to main: it is not in this commit.
  onMain({ 'library/new.json': '2\n' });
  const before = git(origin, 'rev-parse', 'main');
  assert.equal(repo.main.commit() === before, false, 'as it was fetched last');
  const behind = repo.push('main');
  assert.deepEqual([behind.ok, behind.isBehind, git(origin, 'rev-parse', 'main')], [false, true, before]);
  repo.fetch();
  assert.equal(repo.main.commit(), before);
  repo.bringMain();
  // A rule of GitHub, as its hook speaks.
  const hook = join(origin, 'hooks/pre-receive');
  put(origin, { 'hooks/pre-receive': '#!/bin/sh\necho "error: GH013: Repository rule violations found for refs/heads/main." >&2\necho "" >&2\necho "- Required status check \\"guide gate\\" is expected." >&2\nexit 1\n' });
  chmodSync(hook, 0o755);
  const refused = repo.push('main');
  assert.deepEqual([refused.ok, refused.isBehind], [false, false]);
  assert.match(refused.why, /GH013.*"guide gate" is expected/);
  rmSync(hook);
  assert.deepEqual(repo.push('main'), { ok: true });
  assert.equal(git(origin, 'rev-parse', 'main'), repo.head());
});

test('without a connection it says so', () => {
  const repo = gitRepo(work);
  git(work, 'remote', 'set-url', 'origin', join(folder, 'nowhere.git'));
  const [{ ok, why }, pushed] = [repo.fetch(), repo.push('guide/gold')];
  git(work, 'remote', 'set-url', 'origin', origin);
  assert.deepEqual([ok, pushed.ok, pushed.isBehind], [false, false, false]);
  assert.ok(why && pushed.why);
});

test('it makes a worktree on the newest main for a branch, finds it again, and takes it away with its branch', () => {
  const repo = gitRepo(work);
  const name = 'guide/withdraw-gold-2026-12-28';
  const before = git(work, 'worktree', 'list');
  onMain({ 'library/new.json': 'the newest\n' });
  repo.fetch();
  put(work, { 'library/x.json': 'half a change\n' });
  const { path, files } = repo.openWorktree(name);
  assert.deepEqual([git(path, 'branch', '--show-current'), files.read('library/new.json'), files.read('library/x.json')], [name, 'the newest\n', git(origin, 'show', 'main:library/x.json') + '\n']);
  assert.equal(git(path, 'rev-parse', 'HEAD'), repo.main.commit());
  assert.equal(git(path, 'config', '--default', 'none', `branch.${name}.merge`), 'none', 'a push from there goes nowhere by itself');
  assert.deepEqual(repo.changes(), ['library/x.json'], 'here nothing changes');
  // The same one the next time, with what stands in it, also from another checkout.
  put(path, { '.scratch/guide/x.json': '1' });
  assert.equal(repo.openWorktree(name).files.read('.scratch/guide/x.json'), '1');
  assert.equal(gitRepo(path).branch, name);
  // Its folder can be gone, and the branch with its commits is still there.
  put(path, { 'library/mine.json': 'mine\n' });
  git(path, 'add', '-A');
  git(path, 'commit', '-qm', 'mine');
  rmSync(path, { recursive: true });
  assert.equal(repo.openWorktree(name).files.read('library/mine.json'), 'mine\n');
  // Or git was cut off while it filled the folder: a lock stays, and files are missing. Then it is made again.
  rmSync(join(path, '.scratch'), { recursive: true });
  rmSync(join(path, 'tools'), { recursive: true });
  put(git(path, 'rev-parse', '--absolute-git-dir'), { locked: 'initializing' });
  assert.ok(repo.openWorktree(name).files.exists('tools/guide.mjs'));
  assert.deepEqual([git(path, 'branch', '--show-current'), git(path, 'status', '--porcelain'), read(path, 'library/mine.json')], [name, '', 'mine\n']);
  repo.closeWorktree(name);
  assert.deepEqual([existsSync(path), git(work, 'worktree', 'list'), git(work, 'branch', '--list', name)], [false, before, '']);
  repo.closeWorktree(name); // it is gone already

  // One that somebody made in another place stays, and its branch with it.
  const elsewhere = join(folder, 'elsewhere');
  git(work, 'worktree', 'add', '-q', '-b', name, elsewhere, 'origin/main');
  const found = repo.openWorktree(name);
  assert.equal(found.path.replaceAll('\\', '/').endsWith('/elsewhere'), true);
  repo.closeWorktree(name);
  assert.ok(existsSync(join(elsewhere, 'library/x.json')) && git(work, 'branch', '--list', name));
  git(work, 'worktree', 'remove', '--force', elsewhere);
  git(work, 'branch', '-qD', name);
  git(work, 'restore', 'library/x.json');
});

test('a lock that a git left behind when it was cut off is taken away, and one that is in use is waited for', () => {
  const repo = gitRepo(work);
  const lock = join(work, git(work, 'rev-parse', '--git-path', 'index.lock'));
  const left = (seconds) => { writeFileSync(lock, ''); const then = new Date(Date.now() - seconds * 1_000); utimesSync(lock, then, then); };
  left(61);
  assert.equal(repo.settle(), false);
  assert.equal(existsSync(lock), false);
  repo.write('library/beside.json', 'after the lock\n');
  repo.commit(['library/beside.json'], 'after the lock');
  // Younger than a minute it may be of a git that is at work: here it stays there for one more second.
  left(59);
  const from = Date.now();
  repo.settle();
  assert.equal(existsSync(lock), false);
  assert.ok(Date.now() - from >= 900, 'it waited');
});

test('a worktree of which only a part is there is made anew, wherever it was, and goes when it is done', () => {
  const [name, other] = ['guide/withdraw-gold-2026-12-29', join(folder, 'other-checkout')];
  const before = git(work, 'worktree', 'list');
  git(work, 'worktree', 'add', '-q', '--detach', other, 'origin/main');
  // It was begun from one checkout, and git was cut off. Now another one goes on with it.
  const half = gitRepo(other).openWorktree(name).path;
  rmSync(join(half, '.scratch'), { recursive: true });
  rmSync(join(half, 'tools'), { recursive: true });
  const repo = gitRepo(work);
  const { path, files } = repo.openWorktree(name);
  assert.notEqual(resolve(path), resolve(half));
  assert.ok(files.exists('tools/guide.mjs') && !existsSync(half));
  // Taking it away can be cut off too. What is left is no checkout any more, and the tool in it would work on the one around it.
  rmSync(join(path, '.git'));
  assert.throws(() => gitRepo(path), /is no checkout/);
  assert.ok(repo.openWorktree(name).files.exists('.git'));
  repo.closeWorktree(name);
  assert.deepEqual([existsSync(path), git(work, 'branch', '--list', name)], [false, '']);
  git(work, 'worktree', 'remove', '--force', other);
  assert.equal(git(work, 'worktree', 'list'), before);
});

test('it goes to another branch: the newest main without one, a new one from there, and one whose worktree is gone', () => {
  const repo = gitRepo(work);
  onMain({ 'library/new.json': 'for a new run\n', 'tools/guide/limits.mjs': `${readFileSync(join(root, 'tools/guide/limits.mjs'), 'utf8')}// another one\n` });
  repo.fetch();
  put(work, { '.scratch/guide/notes.json': '1' });
  assert.deepEqual(repo.goTo(), { tool: true });
  assert.deepEqual([repo.branch, git(work, 'branch', '--show-current'), repo.head(), repo.read('library/new.json')], [null, '', repo.main.commit(), 'for a new run\n']);
  assert.deepEqual([repo.changes(), repo.change().changed, repo.read('.scratch/guide/notes.json')], [[], [], '1']);
  assert.deepEqual(repo.others().map(({ branch }) => branch), ['guide/gold'], 'the one it left is another one now');

  const name = 'guide/recheck-metals-2027-09-27';
  assert.deepEqual(repo.goTo(name), { tool: false });
  assert.deepEqual([repo.branch, git(work, 'branch', '--show-current'), repo.head()], [name, name, repo.main.commit()]);
  assert.equal(git(work, 'config', '--default', 'none', `branch.${name}.merge`), 'none', 'a push from there goes nowhere by itself');
  assert.deepEqual(repo.others().map(({ branch }) => branch), ['guide/gold']);

  // What is not committed is not lost: git does not go.
  repo.write('library/new.json', 'half a change\n');
  repo.commit(['library/new.json'], 'a change');
  repo.write('library/new.json', 'half a change more\n');
  assert.throws(() => repo.goTo('guide/gold'), /library\/new\.json/);
  assert.deepEqual([repo.branch, repo.read('library/new.json')], [name, 'half a change more\n']);
  repo.putAside(['library/new.json'], '.scratch/guide/aside/2');
  assert.deepEqual(repo.goTo('guide/gold'), { tool: true });

  // Its worktree was thrown away, and git still thinks that it is there.
  const gone = join(folder, 'gone');
  git(work, 'worktree', 'add', '-q', gone, name);
  assert.equal(repo.others()[0].folder.replaceAll('\\', '/').endsWith('/gone'), true);
  rmSync(gone, { recursive: true });
  assert.deepEqual(repo.others().map(({ branch, files, folder: at }) => [branch, files.read('library/new.json'), at]), [[name, 'half a change\n', null]]);
  repo.goTo(name);
  assert.deepEqual([repo.branch, repo.read('library/new.json')], [name, 'half a change\n']);
  repo.goTo('guide/gold');
  git(work, 'worktree', 'prune');
  git(work, 'branch', '-qD', name);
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
