// `withdraw` of the Ring guide (docs/design/ring-guide.md, sections 17 to 19, D195): how an article is taken back, from
// any checkout and without a person in the way. Git, GitHub, the site and the clock are stand-ins; the gate is the real one.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withStatus } from '../tools/guide/article.mjs';
import { withdraw, withdrawFrom } from '../tools/guide/withdraw.mjs';
import { runOf } from '../tools/guide/runs.mjs';
import { GUIDE, filesOf, memoryRepo } from './helpers/guide.js';
import { memoryHub } from './helpers/guide-hub.js';
import { BACK, backFiles, liveFiles } from './helpers/guide-whole.js';

const LIVE = liveFiles();
const PLAN = 'docs/guide/gold/article.json';
const RUN = `docs/guide/runs/${BACK}.json`;
const [EN, NL] = ['en/guide/which-gold-fits/index.html', 'nl/gids/welk-goud-past/index.html'];
const WHY = 'the figure for 18 karat was wrong';
const HOUR = 3_600_000;

/** The checkout in which `gold` is taken back, with GitHub and the site beside it. */
class Withdrawal {
  constructor({ main = LIVE } = {}) {
    this.repo = memoryRepo({ branch: `guide/${BACK}`, main });
    this.hub = memoryHub(this.repo);
    this.time = Date.parse('2026-12-28T12:00:00Z');
    /** The answers of the tests on this computer, one a time. */
    this.tests = [];
    this.tested = 0;
  }
  get now() { return new Date(this.time); }
  get pull() { return this.hub.state.pulls.at(-1); }
  get status() { return JSON.parse(this.repo.main.read(PLAN)).status; }
  async call(why = WHY) {
    this.time += 60_000;
    this.last = await withdraw({
      repo: this.repo, hub: this.hub, why,
      test: () => { this.tested += 1; return this.tests.shift() ?? { ok: true, lines: [] }; },
      clock: { now: () => this.now, pause: async (ms) => { this.time += ms; } },
      web: { fetch: async (address) => { const { pathname } = new URL(address); return new Response(this.repo.main.readBytes(pathname.endsWith('/') ? `${pathname.slice(1)}index.html` : pathname.slice(1))); } },
      openCamera: async () => ({ photograph: async () => ({ problems: [], scene: null, stays: false }), close: async () => {} }),
    });
    this.said = this.last.lines.join('\n');
    return this.last;
  }
  checked() { this.hub.finish(this.now); return this; }
  deployed() { this.hub.set(this.repo.main.commit(), { 'Workers Builds: ringcreator': 'green' }); return this; }
}

test('an article is taken back: only its status changes, its page says so, and the same command goes on until the site shows it', async () => {
  const back = new Withdrawal();
  assert.equal((await back.call()).kind, 'wait');
  const [{ message, paths }] = back.repo.commits;
  assert.equal(back.repo.commits.length, 1);
  assert.deepEqual(paths.filter((path) => path.startsWith('docs/')), [PLAN, RUN]);
  assert.ok(paths.includes(EN) && paths.includes(NL) && paths.includes('sitemap.xml'));
  assert.match(message, /gold.*taken back.*the figure for 18 karat was wrong/);
  assert.deepEqual(JSON.parse(back.repo.read(PLAN)), { ...JSON.parse(LIVE[PLAN]), status: 'withdrawn' });
  assert.equal(JSON.parse(back.repo.read(RUN)).why, WHY);
  assert.match(back.repo.read(EN), /<meta name="robots" content="noindex">[\s\S]*We took this article back/);
  assert.doesNotMatch(back.repo.read('sitemap.xml') + back.repo.read('en/guide/index.html'), /which-gold-fits/);
  assert.deepEqual([back.pull.title, back.pull.isLocked, back.tested, back.status], ['Taken back: Which gold fits your ring?', true, 1, 'live']);
  // Its thread may be at work on something else: it has no wake-up of its own, and the signal of T3 may not come.
  assert.match(back.said, /owner[\s\S]*`watch_pull_request`[\s\S]*`schedule_task`[\s\S]*guide\.mjs withdraw gold "the figure for 18 karat was wrong"/);
  assert.doesNotMatch(back.said, /guide\.mjs next/);

  // Called again too early, and with other words: nothing happens twice, and what was said first stands.
  assert.equal((await back.call('something else')).kind, 'wait');
  assert.deepEqual([back.repo.commits.length, back.tested, back.hub.state.pulls.length], [1, 1, 1]);

  assert.equal((await back.checked().call()).kind, 'merged');
  assert.deepEqual([back.status, back.pull.state, back.hub.state.removed], ['withdrawn', 'merged', [`guide/${BACK}`]]);
  assert.match(back.said, /guide\.mjs withdraw gold/);
  assert.equal((await back.deployed().call()).kind, 'live');
  assert.match(back.said, new RegExp(`gold is taken back[\\s\\S]*${GUIDE.site}/en/guide/which-gold-fits/[\\s\\S]*owner[\\s\\S]*${WHY}`));
});

test('another run may have changed the plan meanwhile: that plan counts, with the article taken back', async () => {
  const back = new Withdrawal();
  await back.call();
  const plan = JSON.parse(LIVE[PLAN]);
  back.repo.state.main.set(PLAN, `${JSON.stringify({ ...plan, design: 'slim' }, null, 2)}\n`);
  assert.equal((await back.call()).kind, 'wait');
  assert.deepEqual(JSON.parse(back.repo.read(PLAN)), { ...plan, design: 'slim', status: 'withdrawn' });
  assert.equal((await back.checked().call()).kind, 'merged');
});

test('what holds it back is told, and the same command tries again: no route, no limit and no word of the owner in between', async () => {
  const red = { ok: false, lines: ['the tests fail', 'not ok 3 - the page is whole'] };
  const back = new Withdrawal();
  back.tests = [red, red];
  assert.equal((await back.call()).kind, 'stopped');
  assert.match(back.said, /gold still stands[\s\S]*not ok 3 - the page is whole[\s\S]*owner[\s\S]*`schedule_task`[\s\S]*guide\.mjs withdraw gold/);
  assert.doesNotMatch(back.said, /--resume|PushNotification|guide\.mjs next/);
  assert.deepEqual([back.pull, JSON.parse(back.repo.read(RUN)).state], [undefined, 'open']);
  assert.equal((await back.call()).kind, 'wait', 'the tests are good again');

  // Red twice on GitHub is told once, and then it is started again.
  back.hub.set(back.repo.head(), { tests: 'red', 'guide gate': 'green' }, { at: back.now.toISOString(), log: ['not ok 7'] });
  assert.equal((await back.call()).kind, 'wait');
  back.hub.set(back.repo.head(), { tests: 'red' }, { at: back.now.toISOString() });
  assert.equal((await back.call()).kind, 'stopped');
  assert.match(back.said, /second time[\s\S]*not ok 7/);
  assert.deepEqual(back.hub.state.reruns, ['tests']);
  assert.equal((await back.call()).kind, 'wait');
  assert.deepEqual(back.hub.state.reruns, ['tests', 'tests']);

  // Somebody closed the pull request: the same command opens another one, once this was told.
  back.hub.close(back.pull.number);
  assert.equal((await back.call()).kind, 'stopped');
  assert.equal((await back.call()).kind, 'wait');
  assert.deepEqual(back.hub.state.pulls.map(({ state }) => state), ['closed', 'open']);
  assert.equal((await back.checked().call()).kind, 'merged');
});

test('without GitHub it is tried again later, and as often as it takes: the five tries of a run do not count here', async () => {
  const back = new Withdrawal();
  back.repo.state.offline = true;
  assert.equal((await back.call()).kind, 'wake');
  assert.match(back.said, /no connection[\s\S]*owner[\s\S]*`schedule_task`[\s\S]*guide\.mjs withdraw gold/);
  back.repo.state.offline = false;
  for (let turn = 1; turn <= 8; turn += 1) {
    assert.equal((await back.call()).kind, 'wait', `try ${turn}`);
    back.repo.state.main.set('library/x.json', `newer ${turn}`);
  }
  assert.equal((await back.call()).kind, 'wait');
  assert.equal((await back.checked().call()).kind, 'merged');
});

test('each thing that holds it back is told before it is passed over, whatever was told before', async () => {
  const back = new Withdrawal();
  await back.call();
  back.hub.close(back.pull.number);
  // Before that can be seen something else comes in between, and is told.
  back.repo.state.main.set('library/x.json', 'newer');
  const { push } = back.repo;
  back.repo.push = () => ({ ok: false, isBehind: false, why: 'there is no room' });
  assert.equal((await back.call()).kind, 'wake');
  assert.match(back.said, /there is no room/);
  back.repo.push = push;
  assert.equal((await back.call()).kind, 'stopped');
  assert.match(back.said, /somebody closed the pull request https:/);
  assert.equal((await back.call()).kind, 'wait');
  assert.deepEqual(back.hub.state.pulls.map(({ state }) => state), ['closed', 'open']);
});

test('a withdrawal that is cut off before its commit goes on from there, also when main has moved since', async () => {
  const back = new Withdrawal();
  const { commit } = back.repo;
  back.repo.commit = () => { throw new Error('the computer went off'); };
  await assert.rejects(back.call(), /went off/);
  assert.ok(back.repo.changes().includes('sitemap.xml'));
  back.repo.commit = commit;
  back.repo.state.main.set('sitemap.xml', 'with another article in it');
  assert.equal((await back.call()).kind, 'wait');
  assert.equal((await back.checked().call()).kind, 'merged');
  assert.equal(back.status, 'withdrawn');
});

test('a withdrawal whose run file cannot be read begins that file anew', async () => {
  const back = new Withdrawal();
  back.repo.write(RUN, '{ "run": "withdr');
  assert.equal((await back.call()).kind, 'wait', back.said);
  assert.equal(JSON.parse(back.repo.read(RUN)).why, WHY);
});

test('what does not change in the plan stays as it is written, or the next one to change it would meet a conflict on every line', async () => {
  const source = `{ "status": "live",\n\t"design":   "classic",\n\t"questions": [ "What is \\"status\\": \\"live\\"?" ] }\n`;
  assert.equal(withStatus(source, 'withdrawn'), source.replace('"status": "live"', '"status": "withdrawn"'));
  assert.equal(withStatus(withStatus(source, 'withdrawn'), 'live'), source);
  // Without a status there is nothing to replace.
  assert.deepEqual(JSON.parse(withStatus('{"design":"classic"}', 'withdrawn')), { design: 'classic', status: 'withdrawn' });
  const back = new Withdrawal();
  await back.call();
  const [before, after] = [LIVE[PLAN], back.repo.read(PLAN)].map((text) => text.split('\n'));
  assert.equal(after.filter((line, index) => line !== before[index]).length, 1);
});

test('when another thread was first, it says so and tidies up what it had on GitHub', async () => {
  const back = new Withdrawal();
  await back.call();
  const other = backFiles(LIVE, 'a reader found a mistake');
  back.repo.state.main = new Map(Object.entries(other).map(([path, content]) => [path.replace('12-28.json', '12-27.json'), content]));
  assert.equal((await back.call()).kind, 'over');
  assert.match(back.said, /taken back already, because a reader found a mistake/);
  assert.deepEqual(back.hub.state.removed, [`guide/${BACK}`]);
  assert.equal(JSON.parse(back.repo.read(`.scratch/guide/${BACK}/live.json`)).over, true);
});

// ── From any checkout ───────────────────────────────────────────────────────

/** A checkout on some branch, and the worktrees that were made of it. `done` says what the tool leaves in one. */
function checkout({ branch = 'm2-colours', main = LIVE, others = [], done = {} } = {}) {
  const repo = memoryRepo({ branch, main, others });
  const [made, removed, ran] = [[], [], []];
  Object.assign(repo, {
    openWorktree: (name) => { made.push(name); return { path: `C:/work/${name}`, files: filesOf(done) }; },
    closeWorktree: (name) => { removed.push(name); },
  });
  const call = (id = 'gold', why = WHY, now = new Date('2026-12-28T12:00:00Z')) => withdrawFrom({ repo, id, why, now, run: (path) => { ran.push(path); return { ok: true, lines: ['what the other one says'] }; } });
  return { repo, made, removed, ran, call };
}
const OVER = { [`.scratch/guide/${BACK}/live.json`]: '{"over":true}' };

test('any thread can take an article back, whatever it is working on: in a worktree of its own, with the tool of main', () => {
  const thread = checkout();
  thread.repo.write('tools/guide/make.mjs', 'half a change');
  const before = new Map(thread.repo.state.disk);
  const { ok, lines } = thread.call();
  assert.equal(ok, true);
  assert.deepEqual(thread.made, [`guide/${BACK}`]);
  assert.deepEqual(thread.ran, [`C:/work/guide/${BACK}`]);
  assert.ok(lines.includes('what the other one says'));
  assert.deepEqual(thread.repo.state.disk, before, 'nothing changes in the checkout that calls');
  assert.deepEqual([thread.repo.commits, thread.removed], [[], []]);
  // Once it is over, its worktree goes.
  const last = checkout({ done: OVER });
  last.call();
  assert.deepEqual(last.removed, [`guide/${BACK}`]);
  // That it is over is said, also when its worktree cannot be taken away.
  const held = checkout({ done: OVER });
  held.repo.closeWorktree = () => { throw new Error('git branch: it is used by a worktree'); };
  const said = held.call();
  assert.equal(said.ok, true);
  assert.match(said.lines.join('\n'), /what the other one says[\s\S]*its worktree could not be taken away[\s\S]*used by a worktree/i);
});

test('a withdrawal that is under way goes on in its own worktree, also when its article is off main already', () => {
  const [older, newer] = ['guide/withdraw-gold-2026-12-27', `guide/${BACK}`];
  const others = (branch) => [{ branch, files: {} }, { branch: 'guide/withdraw-silver-2026-12-28', files: {} }];
  // Its own run has not merged, somebody else was first, or it has merged and nobody has seen it on the site yet.
  for (const [main, branch] of [[LIVE, older], [backFiles(LIVE), older], [backFiles(LIVE), newer]]) {
    const thread = checkout({ main, others: others(branch) });
    const { lines } = thread.call();
    assert.deepEqual(thread.made, [branch]);
    assert.match(lines[0], new RegExp(`^This goes on in C:/work/${branch}, on the branch ${branch}\\.$`));
  }
});

test('once an article was brought back, the old command does nothing any more, and a new reason takes it back anew', () => {
  const main = { ...LIVE, [RUN]: JSON.stringify({ why: WHY }) };
  const others = [{ branch: `guide/${BACK}`, files: { [RUN]: JSON.stringify({ why: WHY }) } }];
  // The wake-up of the thread that took it back comes with the same words as before.
  const old = checkout({ main, others });
  const { ok, lines } = old.call();
  assert.deepEqual([ok, old.made, old.ran, old.removed], [true, [], [], [`guide/${BACK}`]]);
  assert.match(lines.join('\n'), /gold was taken back for this reason before, and a later run brought it back[\s\S]*in other words/);
  const anew = checkout({ main, others });
  anew.call('gold', 'its scene shows another metal');
  assert.equal(anew.made.length, 1);
  assert.notEqual(anew.made[0], `guide/${BACK}`);
});

test('a reason that is cut to its length is the same one the next time', async () => {
  // The limit falls just behind a space, and a shell or a file keeps no space at the end.
  const long = `${'a'.repeat(499)} and more`;
  const back = new Withdrawal();
  await back.call(long);
  const { why } = JSON.parse(back.repo.read(RUN));
  assert.equal(why, 'a'.repeat(499));
  const main = { ...LIVE, [RUN]: JSON.stringify({ why }) };
  const old = checkout({ main });
  assert.match(old.call('gold', long).lines.join('\n'), /for this reason before/);
  assert.deepEqual(old.made, []);
});

test('whoever joins a withdrawal gets the words that it goes by, for the wake-up of their own', async () => {
  const back = new Withdrawal();
  back.repo.state.offline = true;
  await back.call();
  back.repo.state.offline = false;
  back.hub.state.offline = true;
  await back.call('a reader found a mistake');
  assert.match(back.said, new RegExp(`a wake-up with \`schedule_task\` that runs \`node tools/guide\\.mjs withdraw gold "${WHY}"\`, when this thread has none with these very words`));
});

test('there is nothing to take back when there is no such article, or when it is gone already, and without GitHub it waits', () => {
  const none = checkout().call('silver');
  assert.equal(none.ok, false);
  assert.match(none.lines.join('\n'), /no article silver on main.*gold/);
  const gone = checkout({ main: backFiles(LIVE) });
  const { ok, lines } = gone.call();
  assert.deepEqual([ok, gone.made], [true, []]);
  assert.match(lines.join('\n'), new RegExp(`gold was taken back already, because ${WHY}`));
  const offline = checkout();
  offline.repo.state.offline = true;
  assert.match(offline.call().lines.join('\n'), /no connection[\s\S]*owner[\s\S]*`schedule_task`[\s\S]*guide\.mjs withdraw gold/);
  assert.deepEqual(offline.made, []);
  // In a trial the command goes to the branch that stands in the place of main.
  offline.repo.onto = 'gate-trial';
  assert.match(offline.call().lines.join('\n'), /`GUIDE_MAIN=gate-trial node tools\/guide\.mjs withdraw gold/);
  assert.equal(checkout().call('gold', '  ').ok, false, 'without a reason');
});

test('a second withdrawal on one day has a name of its own', () => {
  // Taken back in the morning, and a run brought it back since.
  const thread = checkout({ main: { ...LIVE, [RUN]: '{}' } });
  thread.call();
  const [name] = thread.made;
  assert.notEqual(name, `guide/${BACK}`);
  assert.deepEqual([runOf(name).kind, runOf(name).id], ['withdraw', 'gold']);
});

test('the reason is one line, because it goes into a commit, a command and the file of the run', async () => {
  const back = new Withdrawal();
  await back.call('  the page\nsays "no" to `x`  ');
  assert.equal(JSON.parse(back.repo.read(RUN)).why, 'the page says "no" to `x`');
  assert.match(back.said, /withdraw gold "the page says 'no' to 'x'"/);
  assert.ok(back.time < Date.parse('2026-12-28T12:00:00Z') + HOUR);
});
