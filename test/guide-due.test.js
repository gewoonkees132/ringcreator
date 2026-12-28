// `due` of the Ring guide (docs/design/ring-guide.md, section 20): which theme the yearly check takes, when, and in
// which checkout.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { due } from '../tools/guide/due.mjs';
import { articlePath, textPath } from '../tools/guide/article.mjs';
import { factPath } from '../tools/guide/facts.mjs';
import { newRun, runOf, runPath } from '../tools/guide/runs.mjs';
import { fact, factFile, goodText, memoryRepo, plan } from './helpers/guide.js';
import { COMMON } from './helpers/guide-run.js';
import { LIVE, mainWith, MONDAY, Recheck, RUN } from './helpers/guide-recheck.js';

/** `ring-guide-yearly` is what T3 calls the branch of a new worktree: nothing of its own is on it. */
const FRESH = 'ring-guide-yearly';
const repoOf = ({ main = LIVE, branch = FRESH, ...more } = {}) => memoryRepo({ branch, main, ...more });
function ask(repo, day = MONDAY) {
  const { kind, lines } = due({ repo, now: new Date(`${day}T07:00:00Z`) });
  return { kind, said: lines.join('\n'), branch: repo.branch };
}

/** One live article on each of these themes, every line of it on the first fact that is named; the others stand beside it. */
function themes(facts) {
  return { ...COMMON, ...Object.fromEntries(Object.entries(facts).flatMap(([theme, list]) => {
    const [first] = Object.keys(list);
    const id = `on-${theme}`;
    return [
      [factPath(theme), factFile(Object.entries(list).map(([number, fields]) => fact(number, fields)))],
      [articlePath(id), JSON.stringify(plan({ theme, address: { en: `${id}-en`, nl: `${id}-nl` } }))],
      ...['en', 'nl'].map((language) => [textPath(id, language), goodText(language, { facts: [first] })]),
    ];
  })) };
}

test('a theme is due once a fact under its live articles was read more than 270 days ago', () => {
  // 270 days behind 28 December 2026 is 24 September 2027.
  const early = ask(repoOf(), '2027-09-24');
  assert.equal(early.kind, 'none');
  assert.match(early.said, /Nothing is due/);
  assert.match(early.said, /Metals[\s\S]*ME-\d was read on 2026-12-28[\s\S]*first Monday after 2027-09-24/);

  const repo = repoOf();
  const { kind, said, branch } = ask(repo, '2027-09-25');
  assert.equal(kind, 'begun');
  assert.equal(branch, 'guide/recheck-metals-2027-09-25');
  assert.match(said, /The yearly check of the theme Metals begins/);
  assert.match(said, /ME-\d was read on 2026-12-28, 271 days ago/);
  assert.match(said, /wake-up[\s\S]*section 13[\s\S]*`node tools\/guide\.mjs next`/);
  // The other runs see at once that it has the theme.
  const run = JSON.parse(repo.read(runPath('recheck-metals-2027-09-25')));
  assert.deepEqual([run.theme, run.state, run.article, run.due], ['metals', 'open', null, 'ME-1 was read on 2026-12-28, 271 days ago']);
});

test('`next` goes on where `due` began', async () => {
  const repo = repoOf();
  assert.equal(ask(repo).branch, `guide/${RUN}`);
  const run = new Recheck();
  run.repo = repo;
  await run.next();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
});

test('facts on which no live article rests make no theme due, however old they are', () => {
  const old = { read: '2026-01-01' };
  assert.equal(ask(repoOf({ main: mainWith({ 'ME-8': { ...old, extra: ['Failed: 2026-02-02'] } }) }), '2027-05-01').kind, 'none');
  assert.equal(ask(repoOf({ main: mainWith({ 'ME-7': old }) }), '2027-05-01').kind, 'begun');
  // An article that was taken back rests on nothing any more.
  const main = { ...LIVE, ...Object.fromEntries(['gold', 'silver'].map((id) => [articlePath(id), LIVE[articlePath(id)].replace('"live"', '"withdrawn"')])) };
  const none = ask(repoOf({ main }));
  assert.equal(none.kind, 'none');
  assert.match(none.said, /There is no live article/);
});

test('a doubt goes first, or what was not found six days ago or more, and then the oldest', () => {
  const [old, older, late] = ['2027-01-10', '2027-01-05', '2027-09-01'].map((read) => ({ read }));
  const chosen = (facts, day = '2027-11-15') => ask(repoOf({ main: themes(facts) }), day).branch;
  assert.equal(chosen({ metals: { 'ME-1': old }, choosing: { 'CH-1': older } }), 'guide/recheck-choosing-2027-11-15');
  // 9 November is six days before the 15th.
  assert.equal(chosen({ metals: { 'ME-1': { ...late, extra: ['Failed: 2027-11-09'] } }, choosing: { 'CH-1': older } }), 'guide/recheck-metals-2027-11-15');
  assert.equal(chosen({ metals: { 'ME-1': { ...late, extra: ['Failed: 2027-11-10'] } }, choosing: { 'CH-1': older } }), 'guide/recheck-choosing-2027-11-15');
  assert.equal(chosen({ metals: { 'ME-1': { ...late, extra: ['Doubt: ME-2, a newer book'] }, 'ME-2': late }, choosing: { 'CH-1': older } }), 'guide/recheck-metals-2027-11-15');
  // When neither is old, the one that failed last comes up as soon as six days are over.
  const soon = ask(repoOf({ main: themes({ metals: { 'ME-1': { ...late, extra: ['Failed: 2027-11-10'] } }, choosing: { 'CH-1': late } }) }), '2027-11-15');
  assert.match(soon.said, /Metals[\s\S]*ME-1 was not found on 2027-11-10[\s\S]*first Monday after 2027-11-15/);
});

test('what was not found counts by that day alone, however long ago it was read', () => {
  const chosen = (facts, day) => ask(repoOf({ main: themes(facts) }), day);
  // It was read in January. Six days after it was not found it goes before a theme that is older still.
  const failed = (day) => ({ read: '2027-01-10', extra: [`Failed: ${day}`] });
  const older = { choosing: { 'CH-1': { read: '2027-01-05' } } };
  const first = chosen({ metals: { 'ME-1': failed('2027-11-09') }, ...older }, '2027-11-15');
  assert.equal(first.branch, 'guide/recheck-metals-2027-11-15');
  assert.match(first.said, /ME-1 was not found on 2027-11-09/);
  // Before that nothing begins for it: the check would pass over the only fact for which it came.
  const early = chosen({ metals: { 'ME-1': failed('2027-11-10') } }, '2027-11-15');
  assert.deepEqual([early.kind, early.branch], ['none', null]);
  assert.match(early.said, /ME-1 was not found on 2027-11-10[\s\S]*first Monday after 2027-11-15/);
  // Another one beside it that is old by now brings the theme up, for its own reason and with its own age.
  const files = mainWith({ 'ME-2': { ...failed('2027-09-24'), read: '2026-06-01' }, 'ME-3': { read: '2026-12-01' } });
  assert.match(ask(repoOf({ main: files })).said, /begins here[^\n]*: ME-3 was read on 2026-12-01, 300 days ago/);
  // And its own turn: a theme whose other facts are older goes first, however long ago this one was read.
  const both = { metals: { 'ME-1': { read: '2027-01-10' } }, choosing: { 'CH-1': { read: '2027-01-05' } } };
  const main = { ...themes(both), [factPath('metals')]: factFile([fact('ME-1', { read: '2027-01-10' }), fact('ME-2', { ...failed('2027-11-12'), read: '2026-12-01' })]) };
  for (const language of ['en', 'nl']) main[textPath('on-metals', language)] = goodText(language, { facts: ['ME-1', 'ME-2'] });
  assert.equal(ask(repoOf({ main }), '2027-11-15').branch, 'guide/recheck-choosing-2027-11-15');
});

test('a doubt under a question of a live article that was not found makes the theme due too', () => {
  const lately = Object.fromEntries(['ME-1', 'ME-2', 'ME-3', 'ME-4', 'ME-5', 'ME-6', 'ME-7'].map((number) => [number, { read: '2027-09-01' }]));
  const facts = mainWith({ ...lately, more: [fact('ME-10', { read: '2027-09-20', answers: 'copper 1' })] });
  assert.equal(ask(repoOf({ main: facts })).kind, 'none');
  const main = { ...facts, [factPath('metals')]: facts[factPath('metals')].replace(/^(## ME-9 [\s\S]*?)(?=\n\n## |\n*$(?![\s\S]))/m, '$1\n- Doubt: ME-10, there are figures of last year now') };
  assert.match(main[factPath('metals')], /ME-9[\s\S]*Doubt: ME-10/);
  const { kind, said } = ask(repoOf({ main }));
  assert.equal(kind, 'begun');
  assert.match(said, /ME-9 is in doubt: there are figures of last year now/);
});

test('it passes over a theme that another run has, and says which', () => {
  const old = { read: '2027-01-01' };
  const main = themes({ metals: { 'ME-1': { read: '2027-01-02' } }, choosing: { 'CH-1': old } });
  const holder = { branch: 'guide/copper', files: { [runPath('copper')]: JSON.stringify({ ...newRun(runOf('guide/copper'), new Date('2027-11-15T06:00:00Z')), theme: 'choosing' }) } };
  const { branch, said } = ask(repoOf({ main, others: [holder] }), '2027-11-15');
  assert.equal(branch, 'guide/recheck-metals-2027-11-15');
  assert.match(said, /Choosing and wearing is due too, and the run copper has that theme/);
  const alone = ask(repoOf({ main: themes({ choosing: { 'CH-1': old } }), others: [holder] }), '2027-11-15');
  assert.deepEqual([alone.kind, alone.branch], ['none', null]);
  assert.match(alone.said, /the run copper has that theme/);
});

test('it names every run that is stopped, that waits, or that had no step for a day', () => {
  const at = (hours) => new Date(Date.parse(`${MONDAY}T07:00:00Z`) - hours * 3_600_000);
  const other = (run, hours, changes) => ({ branch: `guide/${run}`, files: { [runPath(run)]: JSON.stringify({ ...newRun(runOf(`guide/${run}`), at(hours)), steps: [{ at: at(hours).toISOString(), step: 3 }], ...changes }) } });
  const others = [other('ash', 30, {}), other('birch', 2, {}), other('cedar', 2, { state: 'stopped', why: 'three looks left something' }), other('date', 2, { waits: { step: 9, whom: 'the owner', since: at(2).toISOString() } })];
  for (const day of [MONDAY, '2027-05-03']) {
    const { said } = ask(repoOf({ others }), day);
    if (day === MONDAY) for (const line of [/ash · step 3.*1 day ago|ash · step 3.*30 hours ago/, /cedar · stopped.*three looks/, /date · waits before step 9.*the owner/]) assert.match(said, line);
    if (day === MONDAY) assert.doesNotMatch(said, /birch/);
    assert.match(said, /cedar · stopped/);
  }
});

test('an open yearly check goes on before anything new begins, and one that is stopped waits here for the owner', () => {
  const file = (changes) => ({ [runPath(RUN)]: JSON.stringify({ ...newRun(runOf(`guide/${RUN}`), new Date(`${MONDAY}T07:00:00Z`)), ...changes }) });
  const open = repoOf({ branch: `guide/${RUN}`, files: file({}) });
  assert.deepEqual([ask(open, '2027-10-04').kind, open.branch], ['open', `guide/${RUN}`]);
  assert.match(ask(open, '2027-10-04').said, /`node tools\/guide\.mjs next`/);
  const stopped = repoOf({ branch: `guide/${RUN}`, files: file({ state: 'stopped', why: 'the template has a fault' }) });
  const { kind, said, branch } = ask(stopped, '2027-10-04');
  assert.deepEqual([kind, branch], ['stopped', `guide/${RUN}`]);
  assert.match(said, /the template has a fault[\s\S]*owner/);
  // The worktree in which it was at work is gone: this one goes on with it.
  const lost = repoOf({ others: [{ branch: `guide/${RUN}`, files: { ...LIVE, ...file({}) }, folder: null }] });
  assert.deepEqual([ask(lost, '2027-10-04').kind, lost.branch], ['open', `guide/${RUN}`]);
  // One that somebody has in hand elsewhere stays there, and it has its theme.
  const elsewhere = repoOf({ others: [{ branch: `guide/${RUN}`, files: { ...LIVE, ...file({}) } }] });
  assert.deepEqual([ask(elsewhere, '2027-10-04').kind, elsewhere.branch], ['none', 'ring-guide-yearly'], 'and this checkout stays as it is');
  // And one theme comes after the other: nothing begins for another one either, until the owner gives it up.
  const main = themes({ metals: { 'ME-1': { read: '2027-01-02' } }, choosing: { 'CH-1': { read: '2027-01-01' } } });
  for (const state of ['open', 'stopped', 'given up']) {
    const repo = repoOf({ main, others: [{ branch: `guide/${RUN}`, files: { ...main, ...file({ state, why: 'three looks' }) } }] });
    const answer = ask(repo, '2027-11-15');
    assert.deepEqual([answer.kind, answer.branch], state === 'given up' ? ['begun', 'guide/recheck-choosing-2027-11-15'] : ['none', 'ring-guide-yearly'], state);
    if (state !== 'given up') assert.match(answer.said, /recheck-metals-2027-09-27 is under way in another checkout/);
  }
});

test('a yearly check that has merged is over once its pages were seen, and then the next one can begin in its checkout', () => {
  const main = { ...LIVE, [runPath(RUN)]: JSON.stringify(newRun(runOf(`guide/${RUN}`), new Date(`${MONDAY}T07:00:00Z`))) };
  const repo = repoOf({ branch: `guide/${RUN}`, main });
  const first = ask(repo, '2027-10-04');
  assert.deepEqual([first.kind, repo.branch], ['open', `guide/${RUN}`]);
  assert.match(first.said, /on main[\s\S]*`node tools\/guide\.mjs next`/);
  repo.write(`.scratch/guide/${RUN}/live.json`, '{ "over": true }');
  // What the tool wrote after the merge is nothing that anybody misses.
  repo.write(runPath(RUN), '{}');
  assert.deepEqual([ask(repo, '2027-10-04').kind, repo.branch], ['begun', 'guide/recheck-metals-2027-10-04']);
  assert.deepEqual(repo.changes(), [runPath('recheck-metals-2027-10-04')]);
  // A second one on the same day has a name of its own.
  const same = repoOf({ main });
  assert.equal(ask(same).branch, 'guide/recheck-metals-2027-09-28');
  // One that the owner gave up is over too. Its branch stays, so the next one of that day has another name.
  const given = repoOf({ branch: `guide/${RUN}`, files: { [runPath(RUN)]: JSON.stringify({ ...newRun(runOf(`guide/${RUN}`), new Date(`${MONDAY}T07:00:00Z`)), state: 'given up', why: 'not now' }) } });
  assert.deepEqual([ask(given).kind, given.branch], ['begun', 'guide/recheck-metals-2027-09-28']);
});

test('it wants a checkout on which nothing else is at work', () => {
  const own = (files, branch = FRESH) => repoOf({ branch, files });
  const changed = repoOf();
  changed.write('README.md', 'mine');
  const wrong = { main: repoOf({ branch: 'main' }), 'an article': own({}, 'guide/copper'), 'a withdrawal': own({}, 'guide/withdraw-gold-2027-01-01'), 'commits of its own': own({ 'core/new.js': 'x' }), 'changes that are not committed': changed };
  for (const [name, repo] of Object.entries(wrong)) {
    const before = [repo.branch, new Map(repo.state.disk)];
    const { kind, said } = ask(repo);
    assert.equal(kind, 'wrong', name);
    assert.match(said, /nothing else is at work/, name);
    assert.deepEqual([repo.branch, new Map(repo.state.disk)], before, name);
  }
  // Without a branch at all it can begin.
  assert.equal(ask(repoOf({ branch: null })).kind, 'begun');
});

test('without GitHub nothing begins, and what is open goes on', () => {
  const repo = repoOf();
  repo.state.offline = true;
  const { kind, said } = ask(repo);
  assert.deepEqual([kind, repo.branch], ['wait', FRESH]);
  assert.match(said, /GitHub/);
  const open = repoOf({ branch: `guide/${RUN}`, files: { [runPath(RUN)]: JSON.stringify(newRun(runOf(`guide/${RUN}`), new Date(`${MONDAY}T07:00:00Z`))) } });
  open.state.offline = true;
  assert.equal(ask(open).kind, 'open');
});

test('it begins with the tool of the newest main', () => {
  const repo = repoOf();
  repo.state.main.set('tools/guide/limits.mjs', '// newer');
  const { kind } = ask(repo);
  assert.deepEqual([kind, repo.branch], ['again', null]);
  // Called once more, by the newest tool, it begins.
  assert.equal(ask(repo).kind, 'begun');
  assert.equal(repo.read('tools/guide/limits.mjs'), '// newer');
});
