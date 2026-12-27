// What the tool of the Ring guide asks of GitHub (docs/design/ring-guide.md, section 18), with a stand-in for the
// program `gh`. The answers have the fields of GitHub's own description of its REST API, version 2022-11-28.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gitHub, lastLines } from '../tools/guide/hub.mjs';
import { NoAnswer } from '../tools/guide/repo.mjs';

/** A repository whose `gh` gives these answers, in turn, and keeps what it was asked. */
function hubWith(...answers) {
  const asked = [];
  const gh = (args, input) => {
    asked.push({ method: args[args.indexOf('--method') + 1], path: args.at(-1).replace('repos/{owner}/{repo}/', ''), body: input === undefined ? null : JSON.parse(input) });
    const answer = answers.shift();
    return typeof answer === 'string' ? { status: 1, stdout: '', stderr: answer } : { status: 0, stdout: answer?.text ?? (answer === null ? '' : JSON.stringify(answer)), stderr: '' };
  };
  return { hub: gitHub('.', { gh }), asked };
}
const pull = (more = {}) => ({ number: 21, html_url: 'https://github.com/o/r/pull/21', state: 'open', merged_at: null, closed_at: null, locked: false, ...more });
const run = (more = {}) => ({ id: 5, name: 'tests', app: { slug: 'github-actions' }, status: 'completed', conclusion: 'success', started_at: '2026-12-28T10:00:00Z', completed_at: '2026-12-28T10:04:00Z', ...more });

test('the newest pull request of a branch says whether it is open, was closed or has merged', () => {
  const { hub, asked } = hubWith([pull()], [pull({ state: 'closed', closed_at: '2026-12-28T10:00:00Z' })], [pull({ state: 'closed', merged_at: '2026-12-28T10:00:00Z', closed_at: '2026-12-28T10:00:00Z', locked: true })], []);
  assert.deepEqual(hub.pull('guide/gold'), { number: 21, url: 'https://github.com/o/r/pull/21', state: 'open', isLocked: false });
  assert.equal(hub.pull('guide/gold').state, 'closed');
  assert.deepEqual([hub.pull('guide/gold')].map(({ state, isLocked }) => [state, isLocked]), [['merged', true]]);
  assert.equal(hub.pull('guide/gold'), null);
  const [path, query] = asked[0].path.split('?');
  assert.deepEqual([path, Object.fromEntries(new URLSearchParams(query))], ['pulls', { state: 'all', sort: 'created', direction: 'desc', per_page: '1', base: 'main', head: '{owner}:guide/gold' }]);
});

test('it opens a pull request from the branch to main, locks its conversation, and takes the branch away', () => {
  const { hub, asked } = hubWith(pull(), null, null);
  assert.equal(hub.open({ branch: 'guide/gold', title: 'Which gold?', body: 'An article.' }).number, 21);
  hub.lock(21);
  hub.removeBranch('guide/gold');
  assert.deepEqual(asked, [
    { method: 'POST', path: 'pulls', body: { title: 'Which gold?', head: 'guide/gold', base: 'main', body: 'An article.' } },
    { method: 'PUT', path: 'issues/21/lock', body: null },
    { method: 'DELETE', path: 'git/refs/heads/guide/gold', body: null },
  ]);
});

test('a check is green on success alone, and only from the app that makes it', () => {
  const states = [
    [run(), 'green'], [run({ status: 'queued', conclusion: null }), 'running'], [run({ status: 'in_progress', conclusion: null }), 'running'],
    ...['failure', 'cancelled', 'timed_out', 'neutral', 'skipped', 'stale', 'action_required'].map((conclusion) => [run({ conclusion }), 'red']),
  ];
  for (const [answer, state] of states) assert.equal(hubWith({ check_runs: [answer] }).hub.check('c0ffee', { name: 'tests', app: 'github-actions' }).state, state, answer.conclusion ?? answer.status);
  // Another app gives its own check the same name, and a job that was started again comes after the first one.
  const { hub, asked } = hubWith({ check_runs: [run({ id: 9, app: { slug: 'somebody' } }), run({ id: 5, conclusion: 'failure' }), run({ id: 7 })] }, { check_runs: [run({ app: { slug: 'somebody' } })] });
  assert.deepEqual(hub.check('c0ffee', { name: 'Workers Builds: ringcreator', app: 'github-actions' }), { id: 7, state: 'green', at: '2026-12-28T10:04:00Z' });
  assert.equal(hub.check('c0ffee', { name: 'tests', app: 'github-actions' }), null);
  assert.match(asked[0].path, /^commits\/c0ffee\/check-runs\?check_name=Workers%20Builds%3A%20ringcreator&/);
});

test('a job is started again, and its log is read up to where it gave up', () => {
  const log = ['\uFEFF2026-12-28T10:00:00.1234567Z ##[group]Run node --test', '2026-12-28T10:00:01.0000000Z \u001B[31mnot ok 3\u001B[39m - the page is whole', '', '2026-12-28T10:00:02.0000000Z ##[error]Process completed with exit code 1.', '2026-12-28T10:00:03.0000000Z Post job cleanup.', ''].join('\r\n');
  const { hub, asked } = hubWith({ run_attempt: 2 }, null, { text: log }, 'gh: Not Found (HTTP 404)');
  assert.equal(hub.attemptOf(5), 2);
  hub.rerun(5);
  assert.deepEqual(hub.logOf(5), ['##[group]Run node --test', 'not ok 3 - the page is whole', '##[error]Process completed with exit code 1.']);
  assert.match(hub.logOf(5)[0], /its log cannot be read: .*Not Found/);
  assert.deepEqual(asked.map(({ method, path }) => `${method} ${path}`), ['GET actions/jobs/5', 'POST actions/jobs/5/rerun', 'GET actions/jobs/5/logs', 'GET actions/jobs/5/logs']);
  const long = Array.from({ length: 100 }, (_, index) => `line ${index}`);
  assert.deepEqual(lastLines(long.join('\n')), long.slice(70));
  assert.deepEqual(lastLines(['✖ the page is whole', ...long, '✖ failing tests:', '', 'test at test/a.test.js:1:1', '✖ the page is whole', ...long, '##[error]Process completed'].join('\n')).slice(0, 4), ['✖ failing tests:', 'test at test/a.test.js:1:1', '✖ the page is whole', 'line 0']);
});

test('when GitHub does not answer, that is said as a reason to try again', () => {
  const { hub } = hubWith('error connecting to api.github.com\ncheck your internet connection');
  assert.throws(() => hub.pull('guide/gold'), (error) => error instanceof NoAnswer && /error connecting to api\.github\.com/.test(error.message));
  // Taking away what is gone already is no reason.
  hubWith('gh: Reference does not exist (HTTP 422)').hub.removeBranch('guide/gold');
});
