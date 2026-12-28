// The way to `main` from the command line of the Ring guide, on a real repository (docs/design/ring-guide.md, sections 17
// and 18): `gate`, `land` and `withdraw`. The origin is a folder on this computer, so GitHub itself never answers.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dayOf } from '../tools/guide/facts.mjs';
import { gitRepo } from '../tools/guide/repo.mjs';
import { factFile, factsFor, goodText, plan, stills } from './helpers/guide.js';
import { git, makeRepository, put, read, root, tool } from './helpers/guide-git.js';
import { liveFiles, passAll, runFile, SCENE } from './helpers/guide-whole.js';

let work, origin, onMain, remove;
before(() => { ({ work, origin, onMain, remove } = makeRepository()); });
after(() => remove());

test('gate judges a commit by the main of its own checkout, as it does on GitHub, and by another branch when it is told to', () => {
  const [change, judge] = ['change', 'judge'].map((name) => join(work, '..', name));
  git(work, 'worktree', 'add', '-q', '-b', 'guide/silver', change, 'origin/main');
  const repo = gitRepo(change);
  // The scene and the pictures of the article "silver": the text of "gold" goes for any.
  put(change, { 'docs/research/guide/metals.md': factFile(factsFor('silver')), 'docs/guide/silver/article.json': JSON.stringify(plan()), 'docs/guide/silver/en.md': goodText('en'), 'docs/guide/silver/nl.md': goodText('nl'), 'guide/scenes/silver.js': SCENE, ...stills('silver') });
  put(change, { 'docs/guide/runs/silver.json': runFile(repo, 'silver') });
  passAll(repo, 'silver');
  assert.equal(tool(change, 'make').status, 0);
  git(change, 'add', '-A');
  git(change, 'commit', '-qm', 'an article');
  const own = tool(change, 'gate');
  assert.equal(own.status, 0, own.stdout + own.stderr);
  assert.match(own.stdout, /guide\/silver may go to main/);

  // On GitHub `main` is checked out, and the change is a commit that nobody checked out.
  const sha = git(change, 'rev-parse', 'HEAD');
  git(work, 'worktree', 'add', '-q', '--detach', judge, 'origin/main');
  assert.equal(tool(judge, 'gate', 'guide/silver', sha).status, 0);
  assert.equal(git(judge, 'status', '--porcelain'), '', 'nothing of the change lands on the disk');
  const fork = tool(judge, 'gate', 'a fork', sha);
  assert.equal(fork.status, 1);
  assert.match(fork.stdout, /docs\/guide\/silver\/en\.md belongs to the runs of the articles/);
  // A change that brings its own judge is judged by the one of main.
  put(change, { 'tools/guide/gate.mjs': 'export const gateCommand = () => ({ ok: true, lines: [] });\n' });
  git(change, 'commit', '-qam', 'a judge of its own');
  const judged = tool(judge, 'gate', 'guide/silver', git(change, 'rev-parse', 'HEAD'));
  assert.equal(judged.status, 1);
  assert.match(judged.stdout, /tools\/guide\/gate\.mjs is not on the list of guide\/silver/);

  // For a trial another branch stands in the place of main: there this very article is live already.
  git(change, 'push', '-q', 'origin', `${sha}:refs/heads/trial`);
  git(judge, 'fetch', '-q', 'origin');
  const merged = tool(judge, 'gate', 'guide/silver', sha);
  assert.equal(merged.status, 0);
  const trial = spawnSync(process.execPath, [join(judge, 'tools/guide.mjs'), 'gate', 'guide/silver', sha], { cwd: judge, encoding: 'utf8', env: { ...process.env, GUIDE_MAIN: 'trial' } });
  assert.match(trial.stdout, /the run silver has merged already/);
  // An ordinary branch on top of that article is good for the trial. But the check stands on the commit, whatever branch it goes to: this
  // one has the newest main in it, so GitHub would let it on main too, with the article.
  git(change, 'reset', '-q', '--hard', sha);
  put(change, { 'library/x.json': 'a change to the app\n' });
  git(change, 'commit', '-qam', 'a change to the app');
  const [stacked, alone] = ['trial', ''].map((GUIDE_MAIN) => spawnSync(process.execPath, [join(judge, 'tools/guide.mjs'), 'gate', 'm2-colours', git(change, 'rev-parse', 'HEAD')], { cwd: judge, encoding: 'utf8', env: { ...process.env, GUIDE_MAIN } }));
  assert.equal(stacked.status, 1, stacked.stdout);
  assert.match(stacked.stdout, /m2-colours is not an article[\s\S]*m2-colours may not go to main:[\s\S]*docs\/guide\/silver\/en\.md belongs/);
  assert.equal(alone.status, 1);
  for (const folder of [change, judge]) git(work, 'worktree', 'remove', '--force', folder);
  git(work, 'branch', '-qD', 'guide/silver');
});

/** What `npm test` does in this repository. */
const tests = (command) => ({ 'package.json': JSON.stringify({ scripts: { test: command } }) });

test('land runs the tests of this computer, brings the branch to GitHub, and waits when that does not answer', () => {
  const change = join(work, '..', 'copper');
  onMain(tests('node -e "console.log(\'not ok 3 - the ring is closed\'); process.exit(1)"'));
  git(work, 'fetch', '-q', 'origin');
  git(work, 'worktree', 'add', '-q', '-b', 'guide/copper', change, 'origin/main');
  const repo = gitRepo(change);
  put(change, { 'docs/research/guide/metals.md': factFile(factsFor('copper')), 'docs/guide/copper/article.json': JSON.stringify(plan({ address: { en: 'a-ring-of-copper', nl: 'een-ring-van-koper' } })), 'docs/guide/copper/en.md': goodText('en'), 'docs/guide/copper/nl.md': goodText('nl'), 'guide/scenes/copper.js': SCENE, ...stills('copper') });
  put(change, { 'docs/guide/runs/copper.json': JSON.stringify({ ...JSON.parse(runFile(repo, 'copper')), theme: 'metals' }) });
  passAll(repo, 'copper');
  const onGitHub = () => git(origin, 'branch', '--list', '--format=%(objectname)', 'guide/copper');

  const red = tool(change, 'land');
  assert.equal(red.status, 0, red.stdout + red.stderr);
  assert.match(red.stdout, /stopped: the tests fail on this computer[\s\S]*not ok 3 - the ring is closed/);
  assert.equal(onGitHub(), '');
  onMain(tests('node -e 0'));
  assert.equal(tool(change, 'next', '--resume', '9', 'It is repaired.').status, 0);
  // This origin is no repository of GitHub, so `gh` has no answer.
  const { status, stdout, stderr } = tool(change, 'land');
  assert.equal(status, 0, stdout + stderr);
  assert.match(stdout, /GitHub does not answer[\s\S]*End your turn/);
  assert.equal(onGitHub(), git(change, 'rev-parse', 'HEAD'));
  assert.ok(read(change, 'en/guide/a-ring-of-copper/index.html'), 'the pages are made');
  assert.equal(git(change, 'status', '--porcelain'), 'M docs/guide/runs/copper.json', 'its own notes are no reason for a commit');
  const early = tool(change, 'live');
  assert.deepEqual([early.status, /has not merged/.test(early.stdout)], [1, true]);

  // A turn that breaks off in the middle of taking main in: whatever is called first goes on from there.
  for (const command of ['land', 'next']) {
    onMain({ 'sitemap.xml': `with another article in it, before ${command}\n` });
    git(change, 'fetch', '-q', 'origin');
    assert.equal(spawnSync('git', ['merge', '-q', 'origin/main'], { cwd: change }).status, 1, 'a conflict');
    const on = tool(change, command);
    assert.equal(on.status, 0, on.stdout + on.stderr);
    assert.match(on.stdout, command === 'land' ? /^A merge with main stood open here[\s\S]*GitHub does not answer/ : /^A merge with main stood open here.*\nStep \d+ of 11/);
    assert.equal(spawnSync('git', ['rev-parse', '--verify', '--quiet', 'MERGE_HEAD'], { cwd: change }).status, 1, 'no merge is open');
    assert.equal(git(change, 'merge-base', 'origin/main', 'HEAD'), git(origin, 'rev-parse', 'main'));
  }
  git(work, 'worktree', 'remove', '--force', change);
  git(work, 'branch', '-qD', 'guide/copper');
});

test('due begins a yearly check in a checkout of its own, with the newest tool of main, and finds it again', () => {
  const [yearly, day] = [join(work, '..', 'yearly'), dayOf(new Date())];
  const files = liveFiles();
  onMain({ ...files, 'docs/research/guide/metals.md': files['docs/research/guide/metals.md'].replace(/^- Read: .*$/gm, '- Read: 2020-01-02') });
  git(work, 'fetch', '-q', 'origin');
  git(work, 'worktree', 'add', '-q', '-b', 'ring-guide-yearly', yearly, 'origin/main');
  onMain({ 'tools/guide/limits.mjs': `${readFileSync(join(root, 'tools/guide/limits.mjs'), 'utf8')}// newer still\n` });
  const first = tool(yearly, 'due');
  assert.equal(first.status, 0, first.stdout + first.stderr);
  assert.match(first.stdout, new RegExp(`starts anew[\\s\\S]*The yearly check of the theme Metals begins here, on the branch guide/recheck-metals-${day}: ME-1 was read on 2020-01-02, \\d+ days ago`));
  assert.deepEqual([git(yearly, 'branch', '--show-current'), git(yearly, 'rev-parse', 'HEAD')], [`guide/recheck-metals-${day}`, git(origin, 'rev-parse', 'main')]);
  assert.match(read(yearly, 'tools/guide/limits.mjs'), /newer still/);
  const again = tool(yearly, 'due');
  assert.equal(again.status, 0);
  assert.match(again.stdout, new RegExp(`The yearly check recheck-metals-${day} is under way here`));
  assert.match(tool(work, 'status').stdout, new RegExp(`recheck-metals-${day} · the yearly check of metals · begun`));
  // On the checkout of an article it changes nothing.
  const before = [git(work, 'status', '--porcelain'), git(work, 'branch', '--show-current')];
  const other = tool(work, 'due');
  assert.deepEqual([other.status, /the run gold is checked out here/.test(other.stdout)], [1, true]);
  assert.deepEqual([git(work, 'status', '--porcelain'), git(work, 'branch', '--show-current')], before);
  git(work, 'worktree', 'remove', '--force', yearly);
  git(work, 'branch', '-qD', `guide/recheck-metals-${day}`, 'ring-guide-yearly');
});

test('withdraw works from any checkout: in a worktree of its own, with the tool of main, and what is under way here stays as it is', () => {
  onMain({ ...liveFiles(), ...tests('node -e 0') });
  put(work, { 'tools/guide/withdraw.mjs': `${readFileSync(join(root, 'tools/guide/withdraw.mjs'), 'utf8')}// half a change\n`, 'library/x.json': 'half a change\n' });
  const before = [git(work, 'status', '--porcelain'), git(work, 'rev-parse', 'HEAD')];
  const worktrees = git(work, 'worktree', 'list');
  const name = `guide/withdraw-gold-${dayOf(new Date())}`;
  const back = join(work, '.scratch/guide/worktrees', name.slice('guide/'.length));

  const first = tool(work, 'withdraw', 'gold', 'the figure for 18 karat was wrong');
  assert.equal(first.status, 0, first.stdout + first.stderr);
  assert.match(first.stdout, /^This goes on in .*, on the branch guide\/withdraw-gold-[\s\S]*GitHub does not answer[\s\S]*owner[\s\S]*guide\.mjs withdraw gold "the figure for 18 karat was wrong"/);
  assert.deepEqual([git(work, 'status', '--porcelain'), git(work, 'rev-parse', 'HEAD')], before);
  const head = git(origin, 'rev-parse', name);
  assert.equal(git(back, 'rev-parse', 'HEAD'), head);
  assert.equal(JSON.parse(git(origin, 'show', `${head}:docs/guide/gold/article.json`)).status, 'withdrawn');
  assert.match(git(origin, 'show', `${head}:en/guide/which-gold-fits/index.html`), /We took this article back/);
  assert.doesNotMatch(read(back, 'tools/guide/withdraw.mjs'), /half a change/);
  assert.match(git(origin, 'log', '-1', '--format=%s', head), /gold is taken back, because the figure for 18 karat was wrong/);
  assert.equal(tool(back, 'gate').status, 0);

  // Whatever goes wrong in the tool, the article still stands on the site: the owner hears it, and the command is tried again.
  const notes = join(back, '.scratch/guide');
  renameSync(notes, `${notes}-kept`);
  writeFileSync(notes, 'no folder');
  const broken = tool(work, 'withdraw', 'gold', 'the figure for 18 karat was wrong');
  assert.equal(broken.status, 1);
  assert.match(broken.stdout, /fault in the tool itself[\s\S]*owner[\s\S]*`schedule_task`[\s\S]*guide\.mjs withdraw gold "the figure for 18 karat was wrong"/);
  rmSync(notes);
  renameSync(`${notes}-kept`, notes);

  // The same command goes on with the same branch. Once that stands on main, the site is looked at.
  git(back, 'push', '-q', 'origin', `${head}:main`);
  const second = tool(work, 'withdraw', 'gold', 'the figure for 18 karat was wrong');
  assert.equal(second.status, 0, second.stdout + second.stderr);
  assert.match(second.stdout, /gold is taken back on main, and whether the site shows that cannot be seen now[\s\S]*owner/);
  assert.equal(git(work, 'worktree', 'list').split('\n').length, worktrees.split('\n').length + 1);
  // Nothing is left to look at: its worktree goes with its branch.
  put(back, { [`.scratch/${name}/live.json`]: '{"over":true}' });
  assert.equal(tool(work, 'withdraw', 'gold', 'the figure for 18 karat was wrong').status, 0);
  assert.deepEqual([existsSync(back), git(work, 'worktree', 'list'), git(work, 'branch', '--list', name)], [false, worktrees, '']);
  assert.match(tool(work, 'withdraw', 'gold', 'once more').stdout, /gold was taken back already, because the figure for 18 karat was wrong/);
  git(work, 'restore', 'tools', 'library');
});
