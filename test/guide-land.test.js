// `land` of the Ring guide (docs/design/ring-guide.md, sections 12, 17, 18 and 19): how a run that is done comes to
// `main`, and what holds it back. Git and GitHub stand in memory; the gate and the route are the real ones.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { land } from '../tools/guide/land.mjs';
import { memoryRepo } from './helpers/guide.js';
import { memoryHub } from './helpers/guide-hub.js';
import { COMMON, Thread } from './helpers/guide-run.js';
import { at, corrected, LIVE as THEME, MONDAY, outdated, Recheck, repaired, RUN as YEARLY } from './helpers/guide-recheck.js';
import { makeCommand } from '../tools/guide/make.mjs';
import { backFiles, liveFiles, passAll, runFile, SCENE } from './helpers/guide-whole.js';

const RUN = 'docs/guide/runs/gold.json';
const PAGE = 'en/guide/which-gold-fits/index.html';

/** A run that has come to step 9, with GitHub beside it. `tests` are the answers of the tests on this computer, one a time. */
class Landing {
  constructor(thread, { tests = [] } = {}) { Object.assign(this, { thread, repo: thread.repo, hub: memoryHub(thread.repo), tests, tested: 0, paused: 0 }); }
  static async at9(options) { return new Landing(await new Thread().upTo(9), options); }
  async land() {
    this.thread.later(0.1);
    this.last = await land({
      repo: this.repo, hub: this.hub, clock: { now: () => this.thread.now, pause: async (ms) => { this.paused += ms; } },
      test: () => { this.tested += 1; return this.tests.shift() ?? { ok: true, lines: [] }; },
    });
    this.said = this.last.lines.join('\n');
    return this.last;
  }
  /** GitHub has done its work for what the branch has there. */
  checked() { this.hub.finish(this.thread.now); return this; }
  get onGitHub() { return this.repo.headOf(this.repo.branch); }
  get pull() { return this.hub.state.pulls.at(-1); }
  get isLive() { return this.repo.main.exists(RUN); }
}

test('a run that is done gets its pages, its tests and a pull request, and merges once GitHub has checked it', async () => {
  const run = await Landing.at9();
  assert.equal((await run.land()).kind, 'wait');
  assert.equal(run.tested, 1);
  assert.equal(run.onGitHub, run.repo.head());
  assert.ok(run.repo.commits.at(-1).paths.includes(PAGE), 'the pages go along in the commit');
  assert.equal(run.pull.title, 'Which gold fits your ring?', 'its question');
  assert.doesNotMatch(run.pull.title + run.pull.body, /claude|anthropic|\bAI\b|generated|co-authored/i);
  assert.equal(run.pull.isLocked, true);
  assert.match(run.said, new RegExp(`${run.pull.url}[\\s\\S]*\`watch_pull_request\`[\\s\\S]*end your turn[\\s\\S]*guide\\.mjs next\``));
  assert.equal(run.isLive, false);

  // Woken too early: nothing happens twice.
  const [head, commits] = [run.onGitHub, run.repo.commits.length];
  assert.equal((await run.land()).kind, 'wait');
  assert.deepEqual([run.tested, run.onGitHub, run.repo.commits.length, run.hub.state.pulls.length], [1, head, commits, 1]);
  run.hub.set(head, { tests: 'green', 'guide gate': 'running' });
  assert.equal((await run.land()).kind, 'wait');
  assert.match(run.said, /guide gate/);

  // A wake-up writes in the run file. The commit that GitHub has checked is still the one that goes live.
  run.thread.later(3);
  await run.thread.next({ wake: true });
  assert.equal(run.thread.step.command, 'land');
  run.checked();
  assert.equal((await run.land()).kind, 'merged');
  assert.deepEqual([run.isLive, run.repo.main.commit(), run.tested], [true, head, 1]);
  assert.deepEqual(run.hub.state.removed, ['guide/gold']);
  assert.equal(run.pull.state, 'merged');
  assert.match(run.said, /on main[\s\S]*guide\.mjs next`/);
  assert.equal((await run.thread.next()).command, 'live');
});

test('the branch goes once GitHub says that the pull request has merged, or it would stand there as closed', async () => {
  const run = await Landing.at9();
  await run.land();
  run.checked().hub.state.slow = 3;
  await run.land();
  assert.deepEqual([run.pull.state, run.hub.state.removed, run.paused > 0], ['merged', ['guide/gold'], true]);
  // It does not wait for ever: then the branch stays, and the article is on main all the same.
  const slow = await Landing.at9();
  await slow.land();
  slow.checked().hub.state.slow = 1_000;
  assert.equal((await slow.land()).kind, 'merged');
  assert.deepEqual([slow.isLive, slow.hub.state.removed, slow.paused <= 120_000], [true, [], true]);
  // Asked once more, it only does what is left.
  slow.hub.state.slow = 0;
  assert.equal((await slow.land()).kind, 'merged');
  assert.deepEqual([slow.hub.state.removed, slow.tested], [['guide/gold'], 1]);
});

test('when main has moved, it goes along, and GitHub checks the new commit', async () => {
  const run = await Landing.at9();
  await run.land();
  run.checked();
  const first = run.onGitHub;
  run.repo.state.main.set('library/x.json', 'somebody else was first');
  assert.equal((await run.land()).kind, 'wait');
  assert.notEqual(run.onGitHub, first);
  assert.deepEqual([run.isLive, run.tested, run.hub.state.pulls.length], [false, 2, 1]);
  run.checked();
  assert.equal((await run.land()).kind, 'merged');
  assert.equal(run.repo.main.read('library/x.json'), 'somebody else was first');
});

test('another article that was first by a moment is brought in, and it starts again', async () => {
  const run = await Landing.at9();
  await run.land();
  run.checked();
  const { push } = run.repo;
  let first = true;
  run.repo.push = (name) => {
    if (name === 'main' && first) { first = false; run.repo.state.main.set('library/x.json', 'just before it'); }
    return push(name);
  };
  assert.equal((await run.land()).kind, 'wait');
  assert.deepEqual([run.isLive, run.tested, run.onGitHub === run.repo.head()], [false, 2, true]);
  run.checked();
  assert.equal((await run.land()).kind, 'merged');
});

test('a PASS that is gone by the newest main goes back to `next`, before anything is pushed', async () => {
  const run = await Landing.at9();
  run.repo.state.main.set('guide/guide.css', 'body { color: red }');
  assert.equal((await run.land()).kind, 'next');
  assert.match(run.said, /the look has no PASS[\s\S]*guide\.mjs next`/);
  assert.deepEqual([run.tested, run.onGitHub, run.hub.state.pulls], [0, null, []]);
  await run.thread.next();
  assert.deepEqual([run.thread.step.kind, run.thread.step.step, run.thread.step.command], ['command', 7, 'shots gold']);
  assert.equal(run.thread.run.counts.tries, 1);
});

test('an article that waits is not merged: `next` says for whom', async () => {
  const run = await Landing.at9();
  const plan = JSON.parse(run.repo.read('docs/guide/gold/article.json'));
  run.repo.write('docs/guide/gold/article.json', JSON.stringify({ ...plan, waits: { 9: 'the owner' } }));
  assert.equal((await run.land()).kind, 'next');
  assert.match(run.said, /it still waits before step 9 for the owner/);
  assert.equal(run.onGitHub, null);
  assert.equal((await run.thread.next()).kind, 'waits');
});

test('a conflict with main stops the run, and a tool that has changed starts itself anew', async () => {
  const conflict = await Landing.at9();
  conflict.repo.state.main.set('docs/guide/gold/en.md', 'somebody else wrote this');
  assert.equal((await conflict.land()).kind, 'stopped');
  assert.match(conflict.said, /main and this run both changed docs\/guide\/gold\/en\.md/);
  assert.equal(conflict.thread.run.state, 'stopped');
  const newer = await Landing.at9();
  newer.repo.state.main.set('tools/guide/limits.mjs', 'newer');
  assert.equal((await newer.land()).kind, 'again');
  assert.equal(newer.onGitHub, null, 'the new tool judges it first');
});

test('a red check is started once more, because GitHub itself can fail, and red again stops the run with its last lines', async () => {
  const run = await Landing.at9();
  await run.land();
  run.hub.set(run.onGitHub, { tests: 'red', 'guide gate': 'green' }, { log: ['not ok 7 - the ring is closed'] });
  assert.equal((await run.land()).kind, 'wait');
  assert.deepEqual(run.hub.state.reruns, ['tests']);
  assert.match(run.said, /tests was red.*once more/);
  assert.equal((await run.land()).kind, 'wait', 'it runs');
  // Green the second time: then it was GitHub.
  const lucky = await Landing.at9();
  await lucky.land();
  lucky.hub.set(lucky.onGitHub, { tests: 'red', 'guide gate': 'green' });
  await lucky.land();
  lucky.checked();
  assert.equal((await lucky.land()).kind, 'merged');

  run.hub.set(run.onGitHub, { tests: 'red' });
  assert.equal((await run.land()).kind, 'stopped');
  assert.match(run.said, /tests is red on GitHub for the second time[\s\S]*not ok 7 - the ring is closed/);
  assert.deepEqual([run.hub.state.reruns.length, run.isLive, run.thread.run.state], [1, false, 'stopped']);
  // The owner sends it on. Stopping and going on are commits, so GitHub looks at a new one from the start.
  const red = run.onGitHub;
  await run.thread.next({ resume: 9, words: 'The test was wrong, and it is repaired.' });
  assert.equal(run.thread.step.command, 'land');
  assert.equal((await run.land()).kind, 'wait');
  assert.deepEqual([run.hub.state.reruns.length, run.onGitHub === red], [1, false]);
  assert.equal((await run.checked().land()).kind, 'merged');
});

test('the tests of this computer come before the push: red is tried once more, and red again stops the run', async () => {
  const red = { ok: false, lines: ['Push stopped by tools/check-push.mjs: the tests fail', 'not ok 3 - the page is whole'] };
  const lucky = await Landing.at9({ tests: [red] });
  assert.equal((await lucky.land()).kind, 'wait');
  assert.equal(lucky.tested, 2);
  const run = await Landing.at9({ tests: [red, red] });
  assert.equal((await run.land()).kind, 'stopped');
  assert.match(run.said, /the tests fail on this computer[\s\S]*not ok 3 - the page is whole/);
  assert.deepEqual([run.onGitHub, run.hub.state.pulls], [null, []]);
});

test('a pull request that somebody closed stops the run, and the owner\'s word opens another one', async () => {
  const run = await Landing.at9();
  await run.land();
  run.hub.close(run.pull.number);
  assert.equal((await run.land()).kind, 'stopped');
  assert.match(run.said, /somebody closed the pull request https:/);
  await run.thread.next({ resume: 9, words: 'Go on.' });
  assert.equal((await run.land()).kind, 'wait');
  assert.deepEqual(run.hub.state.pulls.map(({ state }) => state), ['closed', 'open']);
  run.checked();
  assert.equal((await run.land()).kind, 'merged');

  // The owner's word on something else is none on this: nobody told them yet that it was closed.
  const other = await Landing.at9();
  await other.land();
  other.hub.close(other.pull.number);
  await other.thread.next({ stop: 'the page looks odd' });
  await other.thread.next({ resume: 9, words: 'The page is as it should be.' });
  assert.equal((await other.land()).kind, 'stopped');
  assert.match(other.said, /somebody closed the pull request https:/);
  await other.thread.next({ resume: 9, words: 'Open another one.' });
  assert.equal((await other.land()).kind, 'wait');
  assert.deepEqual(other.hub.state.pulls.map(({ state }) => state), ['closed', 'open']);
});

test('without GitHub it waits for the wake-up, and loses nothing', async () => {
  const run = await Landing.at9();
  run.repo.state.offline = true;
  assert.equal((await run.land()).kind, 'wake');
  assert.match(run.said, /no connection[\s\S]*End your turn/);
  run.repo.state.offline = false;
  run.hub.state.offline = true;
  assert.equal((await run.land()).kind, 'wake');
  assert.match(run.said, /no answer[\s\S]*End your turn/);
  run.hub.state.offline = false;
  assert.equal((await run.land()).kind, 'wait');
  assert.deepEqual([run.tested, run.hub.state.pulls.length], [1, 1], 'what was pushed is not tested again');
});

test('five tries, and then the wake-up: another article may be first each time, and `next` counts them', async () => {
  const run = await Landing.at9();
  for (let turn = 1; turn <= 5; turn += 1) {
    assert.equal((await run.land()).kind, 'wait', `try ${turn}`);
    run.repo.state.main.set('library/x.json', `newer ${turn}`);
  }
  assert.equal((await run.land()).kind, 'wake');
  assert.match(run.said, /it tried to merge 5 times/);
  assert.equal(run.tested, 5);
  assert.equal((await run.thread.next()).kind, 'wake');
  // The wake-up of the thread begins to count anew.
  run.thread.later(2);
  assert.equal((await run.thread.next({ wake: true })).command, 'land');
  assert.equal((await run.land()).kind, 'wait');
  run.checked();
  assert.equal((await run.land()).kind, 'merged');
});

test('the fifth try is seen through: only a sixth has to wait', async () => {
  const run = await Landing.at9();
  for (let turn = 1; turn <= 5; turn += 1) {
    if (turn > 1) run.repo.state.main.set('library/x.json', `newer ${turn}`);
    assert.equal((await run.land()).kind, 'wait', `try ${turn}`);
  }
  assert.equal((await run.thread.next()).command, 'land', 'GitHub is still at work on the fifth');
  run.checked();
  assert.equal((await run.land()).kind, 'merged');
});

test('a turn that is cut off before its commit loses nothing, also when main has moved since', async () => {
  const run = await Landing.at9();
  makeCommand({ repo: run.repo, now: run.thread.now });
  assert.ok(run.repo.changes().includes('sitemap.xml'));
  run.repo.state.main.set('sitemap.xml', 'with another article in it');
  assert.equal((await run.land()).kind, 'wait');
  assert.match(run.repo.read('sitemap.xml'), /which-gold-fits/);
  assert.equal((await run.checked().land()).kind, 'merged');
});

test('what GitHub refuses by its rule is said in its words, and tried again at the wake-up', async () => {
  const run = await Landing.at9();
  await run.land();
  run.checked().repo.state.rule = () => 'GH013: Required status check "tests" is expected.';
  assert.equal((await run.land()).kind, 'wake');
  assert.match(run.said, /GitHub does not let it on main: GH013: Required status check "tests" is expected\./);
  run.repo.state.rule = () => null;
  assert.equal((await run.land()).kind, 'merged');
});

test('a check counts for seven days with GitHub, so an old one is started anew', async () => {
  const run = await Landing.at9();
  await run.land();
  run.checked().thread.later(6.5 * 24);
  assert.equal((await run.land()).kind, 'wait');
  assert.deepEqual(run.hub.state.reruns.sort(), ['guide gate', 'tests']);
  // It was never red before, so that it runs for the second time says nothing: red is started once more here too.
  run.hub.set(run.onGitHub, { tests: 'red', 'guide gate': 'green' }, { at: run.thread.now.toISOString() });
  assert.equal((await run.land()).kind, 'wait');
  assert.match(run.said, /tests was red.*once more/);
  run.hub.set(run.onGitHub, { tests: 'red' }, { at: run.thread.now.toISOString() });
  assert.equal((await run.land()).kind, 'stopped');
  assert.match(run.said, /tests is red on GitHub for the second time/);

  const green = await Landing.at9();
  await green.land();
  green.checked().thread.later(6.5 * 24);
  await green.land();
  assert.equal((await green.checked().land()).kind, 'merged');
});

test('red after a check was started anew for its age is its first red, whatever the check went through before', async () => {
  const says = async (run, state, kind, what) => {
    run.hub.set(run.onGitHub, { tests: state, 'guide gate': 'green' }, { at: run.thread.now.toISOString() });
    assert.equal((await run.land()).kind, kind, `${what}: ${run.said}`);
  };
  /** Both checks are green, and grow too old: `land` starts them anew. */
  const ages = async (run) => {
    run.hub.set(run.onGitHub, { tests: 'green', 'guide gate': 'green' }, { at: run.thread.now.toISOString() });
    run.thread.later(6.5 * 24);
    assert.equal((await run.land()).kind, 'wait');
    assert.match(run.said, /too long ago for GitHub/);
  };
  const lucky = await Landing.at9();
  await lucky.land();
  await says(lucky, 'red', 'wait', 'the first red of all');
  await ages(lucky);
  await says(lucky, 'red', 'wait', 'the first since then');
  await says(lucky, 'red', 'stopped', 'and red once more');

  const old = await Landing.at9();
  await old.land();
  await ages(old);
  await ages(old);
  await says(old, 'red', 'wait', 'too old twice, and red for the first time');
  await says(old, 'red', 'stopped', 'and red once more');
});

test('somebody else in this branch stops the run: nothing of theirs is overwritten', async () => {
  const run = await Landing.at9();
  await run.land();
  run.repo.state.github.set('guide/gold', 'a commit of somebody else');
  const { push } = run.repo;
  run.repo.push = (name) => (name === 'guide/gold' ? { ok: false, isBehind: true, why: '[rejected] (fetch first)' } : push(name));
  assert.equal((await run.land()).kind, 'stopped');
  assert.match(run.said, /guide\/gold on GitHub has something that is not of this run/);
});

test('`land` is for an open run on its own branch', async () => {
  const clock = { now: () => new Date('2026-12-28T12:00:00Z'), pause: async () => {} };
  const call = (repo) => land({ repo, hub: memoryHub(repo), clock, test: () => assert.fail('nothing to test') });
  assert.equal((await call(memoryRepo({ branch: 'm2-colours', main: COMMON }))).kind, 'wrong');
  const fresh = await call(memoryRepo({ branch: 'guide/gold', main: COMMON }));
  assert.deepEqual([fresh.kind, /guide\.mjs next`/.test(fresh.lines.join('\n'))], ['wrong', true]);
  const run = await Landing.at9();
  await run.thread.next({ stop: 'the tool is wrong' });
  assert.equal((await run.land()).kind, 'wrong');
  assert.match(run.said, /The run gold is stopped/);
  assert.equal(run.onGitHub, null);
});

test('an article that is taken back while its next run lands goes back to `next`, also when that run changed the plan', async () => {
  const main = liveFiles();
  const repo = memoryRepo({ branch: 'guide/gold-2', main });
  repo.write('docs/guide/gold/article.json', main['docs/guide/gold/article.json'].replace('"classic"', '"slim"'));
  repo.write('docs/guide/runs/gold-2.json', runFile(repo, 'gold-2'));
  passAll(repo);
  repo.state.main = new Map(Object.entries(backFiles(main)));
  const { kind, lines } = await land({ repo, hub: memoryHub(repo), clock: { now: () => new Date('2026-12-28T12:00:00Z'), pause: async () => {} }, test: () => assert.fail('nothing to test yet') });
  assert.equal(kind, 'next', lines.join('\n'));
  assert.match(lines.join('\n'), /it was taken back on main[\s\S]*guide\.mjs next`/);
  assert.equal(JSON.parse(repo.read('docs/guide/gold/article.json')).design, 'slim');
});

test('a second run on a live article goes the same way, on a branch and with a run file of its own', async () => {
  const repo = memoryRepo({ branch: 'guide/gold-2', main: liveFiles() });
  const hub = memoryHub(repo);
  const now = new Date('2026-12-28T12:00:00Z');
  const call = () => land({ repo, hub, clock: { now: () => now, pause: async () => {} }, test: () => ({ ok: true, lines: [] }) });
  // The run file of the first one stands on main, and is not taken for this one's.
  assert.equal((await call()).kind, 'wrong');
  repo.write('guide/scenes/gold.js', SCENE.replace('return {', '// The same in other words.\n  return {'));
  repo.write('docs/guide/runs/gold-2.json', runFile(repo, 'gold-2'));
  passAll(repo);
  assert.equal((await call()).kind, 'wait');
  hub.finish(now);
  assert.equal((await call()).kind, 'merged');
  assert.deepEqual([repo.main.read('guide/scenes/gold.js').includes('other words'), repo.main.exists('docs/guide/runs/gold-2.json'), hub.state.removed], [true, true, ['guide/gold-2']]);
});

// ── A yearly check ──────────────────────────────────────────────────────────

test('a yearly check merges as a whole, under the name of its theme', async () => {
  const thread = await repaired();
  thread.shots();
  await thread.next();
  thread.look();
  await thread.next();
  while (thread.step.kind === 'agent') await thread.round();
  assert.equal(thread.step.command, 'land');
  const run = new Landing(thread);
  assert.equal((await run.land()).kind, 'wait');
  assert.equal(run.pull.title, 'The yearly check: Metals');
  assert.match(run.pull.body, new RegExp(`docs/guide/runs/${YEARLY}\\.json`));
  assert.doesNotMatch(run.pull.title + run.pull.body, /claude|anthropic|\bAI\b|generated|co-authored/i);
  run.checked();
  assert.equal((await run.land()).kind, 'merged', run.said);
  assert.deepEqual([run.repo.main.exists(`docs/guide/runs/${YEARLY}.json`), run.hub.state.removed], [true, [`guide/${YEARLY}`]]);
  assert.match(run.repo.main.read('docs/guide/gold/en.md'), / now\. \[ME-4\]/);
  assert.equal((await thread.next()).command, 'live');
});

test('a yearly check in which only dates changed keeps what it found, also when no page is another one', async () => {
  // ME-1 does not open, so the oldest date under gold stays, and with it the date on the page.
  const thread = new Recheck();
  thread.web.down.add(at('ME-1')).add(at('ME-5'));
  await thread.next();
  assert.equal(thread.step.command, 'land');
  const run = new Landing(thread);
  await run.land();
  run.checked();
  assert.equal((await run.land()).kind, 'merged', run.said);
  const { found } = JSON.parse(run.repo.main.read(`docs/guide/runs/${YEARLY}.json`));
  assert.match(found.join('\n'), /7 facts stand in their sources as they did\nME-1 was not found/);
  await thread.next();
  assert.match(thread.said, /ME-1 was not found/);
});

test('an article that was taken back while a yearly check lands is left out of it', async () => {
  const thread = await corrected();
  await thread.round(outdated);
  // Somebody takes gold back, at the owner's word. What the check changed of it is not to come to main.
  thread.write('en', (text) => text.replace(' [ME-4]', ' [ME-3]'));
  thread.repo.state.main = new Map(Object.entries(backFiles(THEME)));
  await thread.next();
  while (thread.step.kind === 'agent') await thread.round();
  assert.equal(thread.step.command, 'land');
  const run = new Landing(thread);
  await run.land();
  run.checked();
  assert.equal((await run.land()).kind, 'merged', run.said);
  assert.equal(run.repo.main.read('docs/guide/gold/en.md'), THEME['docs/guide/gold/en.md']);

  // Also when it happens after `next` has sent it to `land`.
  const late = new Recheck();
  late.web.other.set(at('ME-1'), 'Newer words of ME-1 stand in the source now.');
  await late.next();
  await late.correct('ME-1', { words: 'Newer words of ME-1 stand in the source now', answers: 'gold 1' });
  await late.next();
  while (late.step.kind === 'agent') await late.round();
  assert.equal(late.step.command, 'land');
  assert.notEqual(late.read('docs/guide/gold/check.json'), THEME['docs/guide/gold/check.json']);
  late.repo.state.main = new Map(Object.entries(backFiles(THEME)));
  const landing = new Landing(late);
  assert.equal((await landing.land()).kind, 'wait', landing.said);
  landing.checked();
  assert.equal((await landing.land()).kind, 'merged', landing.said);
  assert.deepEqual([JSON.parse(landing.repo.main.read('docs/guide/gold/article.json')).status, landing.repo.main.read('docs/guide/gold/check.json')], ['withdrawn', THEME['docs/guide/gold/check.json']]);
  assert.match(landing.repo.main.read('docs/research/guide/metals.md'), new RegExp(`Newer words of ME-1[\\s\\S]*?Read: ${MONDAY}`));
});
