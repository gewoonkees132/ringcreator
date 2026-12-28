// The route of a run (docs/design/ring-guide.md, sections 12, 13 and 19): what `next` says, what it keeps,
// and where it stops. The numbers are those of section 19, written out.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { followed } from '../tools/guide/faults.mjs';
import { readReport } from '../tools/guide/takein.mjs';
import { filesOf, memoryRepo, fact, factFile, factsFor, goodText, notFound, plan, sentence, svg, withPicture, QUESTIONS } from './helpers/guide.js';
import { Thread, COMMON, FACTS, PLAN, webOf } from './helpers/guide-run.js';
import { BACK, backFiles } from './helpers/guide-whole.js';

const EN = 'docs/guide/gold/en.md';
const RUN = 'docs/guide/runs/gold.json';
const at = async (step, options) => new Thread(options).upTo(step);
const names = (step) => [step.kind, step.step, step.agent ?? step.command ?? null];
/** A verdict for the one line that has these words, and what a good checker says for the rest. */
const but = (words, verdict) => ({ text, isRight }) => (isRight && text.includes(words) ? verdict : null);
/** A second run on the article of a first one that has merged. `change` says what happened to `main` since. */
function later(first, change = (main) => main) {
  first.merge();
  const repo = memoryRepo({ branch: 'guide/gold-2', main: change(Object.fromEntries(first.repo.state.main)) });
  const thread = new Thread({ repo, at: first.now.toISOString() });
  Object.defineProperty(thread, 'run', { get: () => JSON.parse(repo.read('docs/guide/runs/gold-2.json')) });
  return thread;
}
/** The app draws its gold in another colour by now. */
const otherRings = (main) => ({ ...main, 'library/metals.json': JSON.stringify([{ id: 'gold-yellow-14k', colour: '#FFD700' }]) });
/** Another run on this computer, as `next` reads it from its branch. */
const other = (changes = {}, article = plan({ theme: 'metals', address: { en: 'other', nl: 'ander' } })) => ({
  branch: 'guide/other',
  files: { 'docs/guide/runs/other.json': JSON.stringify({ run: 'other', article: 'other', theme: 'metals', state: 'open', ...changes }), 'docs/guide/other/article.json': JSON.stringify(article) },
});

// ── The route ───────────────────────────────────────────────────────────────

test('the route leads from the plan to the live page, one step after the other', async () => {
  const thread = new Thread();
  const seen = [];
  const note = () => seen.push(names(thread.step));
  await thread.next(); note();
  thread.plan(); await thread.next(); note();
  await thread.research(); await thread.next(); note();
  thread.write('en'); await thread.next(); note();
  await thread.round(); note();
  thread.write('nl'); await thread.next(); note();
  await thread.round(); note();
  thread.build(); await thread.next(); note();
  thread.look(); await thread.next(); note();
  thread.merge(); await thread.next(); note();
  assert.deepEqual(seen, [
    ['lead', 1, null],
    ['agent', 2, 'guide-researcher'],
    ['agent', 3, 'guide-writer'],
    ['agent', 4, 'guide-checker'],
    ['agent', 5, 'guide-writer'],
    ['agent', 6, 'guide-checker'],
    ['agent', 7, 'guide-scene'],
    ['agent', 8, 'guide-checker'],
    ['command', 9, 'land'],
    ['command', 11, 'live'],
  ]);
  // The run file keeps each step (section 12), up to the merge. A round of several parts names its step for each.
  assert.deepEqual(thread.run.steps.map(({ step }) => step).filter((step, index, all) => step !== all[index - 1]), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('next names the agent, the brief to pass on word for word, and that it runs in the foreground', async () => {
  const thread = await at(2);
  assert.match(thread.said, /guide-researcher/);
  assert.match(thread.said, /foreground/);
  assert.ok(thread.said.includes(thread.step.brief), thread.said);
  assert.match(thread.step.brief, /^\.scratch\/guide\/gold\//);
});

test('a run that broke off after step 3 of the route goes on at step 4 in a fresh session', async () => {
  const thread = await at(4);
  // Nothing is left but the files: another session, another process.
  const files = Object.fromEntries([...thread.repo.state.disk].map(([path, content]) => [path, content.toString()]));
  const repo = memoryRepo({ main: Object.fromEntries(thread.repo.state.main), files });
  const fresh = new Thread({ repo, at: thread.now.toISOString(), seed: 99 });
  assert.deepEqual(names(await fresh.next()), ['agent', 4, 'guide-checker']);
  await fresh.round();
  assert.deepEqual(names(fresh.step), ['agent', 5, 'guide-writer']);
  // Also when it broke off before anybody called `next` again: the text is there, and that is enough.
  const cut = await at(3);
  cut.repo.write(EN, goodText('en'));
  const second = new Thread({ repo: memoryRepo({ main: Object.fromEntries(cut.repo.state.main), files: Object.fromEntries([...cut.repo.state.disk].map(([path, content]) => [path, content.toString()])) }), at: cut.now.toISOString() });
  assert.deepEqual(names(await second.next()), ['agent', 4, 'guide-checker']);
});

test('a weekend without a call does not stop a run: the time between two calls counts for two hours at most', async () => {
  const thread = await at(3);
  const before = thread.run.worked;
  assert.equal((await thread.later(64).next({ wake: true })).kind, 'agent');
  assert.equal(thread.run.worked - before, 2 * 3_600_000);
});

test('a run stops after 48 hours of work', async () => {
  const thread = await at(3);
  let hours = 0;
  while (thread.step.kind === 'agent' && hours < 100) {
    // The writer goes on without end; the other limits are held off, so that only the hours count.
    thread.write('en', (text) => `${text}\nMore of it. [ME-99]\n`);
    thread.repo.write(RUN, JSON.stringify({ ...thread.run, counts: { ...thread.run.counts, starts: {} } }));
    hours += 1.9;
    await thread.later(1.8).next();
  }
  assert.equal(thread.step.kind, 'stopped');
  assert.match(thread.said, /48 hours/);
  assert.ok(hours > 46 && hours < 51, `${hours}`);
});

test('a second look at the same step gives the same step: nothing is remembered but the files', async () => {
  const thread = await at(3);
  const first = thread.brief;
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  assert.equal(thread.brief.split('## Your report')[0].replace(/start \d+/g, ''), first.split('## Your report')[0].replace(/start \d+/g, ''));
});

// ── What a call does first ──────────────────────────────────────────────────

test('it commits what changed on the list of its branch, and puts every other change aside', async () => {
  const thread = await at(3);
  thread.write('en');
  // The list of themes is what the route itself begins with: one that is damaged here is that of main again.
  const strange = { 'tools/guide.mjs': 'mine', 'library/designs.json': '{}', 'docs/guide/guide.json': '{ "cut off', 'docs/guide/other/en.md': 'x', 'docs/guide/gold/notes.md': 'x', 'docs/research/guide/choosing.md': 'x', 'guide/guide.css': 'x', 'docs/guide/runs/other.json': '{}', '.claude/settings.json': '{}' };
  for (const [path, content] of Object.entries(strange)) thread.repo.write(path, content);
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 4, 'guide-checker']);
  assert.deepEqual(thread.repo.changes().filter((path) => path !== RUN), []);
  for (const path of ['library/designs.json', 'docs/guide/guide.json']) assert.equal(thread.repo.read(path), COMMON[path]);
  assert.equal(thread.repo.read('tools/guide.mjs'), null);
  const aside = [...thread.repo.state.disk.keys()].filter((path) => path.startsWith('.scratch/guide/aside/'));
  for (const path of Object.keys(strange)) assert.ok(aside.some((name) => name.endsWith(`/${path}`)), path);
  assert.ok(Object.keys(strange).every((path) => !thread.repo.commits.some((commit) => commit.paths.includes(path))));
  assert.ok(thread.repo.commits.at(-1).paths.includes(EN));
  assert.match(thread.said, /aside/);
});

test('a commit says in plain words what changed', async () => {
  const thread = await at(9);
  assert.deepEqual([...new Set(thread.repo.commits.map(({ message }) => message))], ['Ring guide, gold: the plan', 'Ring guide, gold: the facts', 'Ring guide, gold: the English text', 'Ring guide, gold: what passed its check',
    'Ring guide, gold: the Dutch text', 'Ring guide, gold: what passed its check and the scene and its pictures']);
  thread.repo.write('sitemap.xml', 'made anew');
  await thread.next({ stop: 'the template is wrong' });
  assert.equal(thread.repo.commits.at(-1).message, 'Ring guide, gold: what the tool made; it stopped, because the template is wrong');
  await thread.next({ resume: 9, words: 'It is repaired.' });
  assert.equal(thread.repo.commits.at(-1).message, "Ring guide, gold: it goes on at the owner's word");
});

test('a step without an agent keeps the words of the owner in the run file, and the run goes on', async () => {
  const thread = await at(9);
  await thread.next({ resume: 9, words: 'It is repaired.' });
  assert.deepEqual(names(thread.step), ['command', 9, 'land']);
  assert.deepEqual(thread.run.owner.map(({ step, words }) => ({ step, words })), [{ step: 9, words: 'It is repaired.' }]);
  assert.deepEqual(thread.run.words, [], 'nobody is waiting for them');
});

test('its own notes are no reason for a commit; a stop, a --resume and a --give-up are', async () => {
  const thread = await at(3);
  const { length } = thread.repo.commits;
  await thread.next();
  await thread.next({ wake: true });
  assert.equal(thread.repo.commits.length, length);
  assert.deepEqual(thread.repo.changes(), [RUN]);
  await thread.next({ stop: 'the template is wrong' });
  assert.equal(thread.repo.commits.length, length + 1);
  assert.equal(JSON.parse(thread.repo.state.head.get(RUN)).state, 'stopped');
  await thread.next({ resume: 3, words: 'Go on.' });
  assert.equal(thread.repo.commits.length, length + 2);
  await thread.next({ giveUp: 'Leave it.' });
  assert.equal(thread.repo.commits.length, length + 3);
  assert.equal(JSON.parse(thread.repo.state.head.get(RUN)).state, 'given up');
});

test('what passed is committed before the merge, and the commit that GitHub checks stays the last one', async () => {
  const thread = await at(9);
  const committed = JSON.parse(thread.repo.state.head.get('docs/guide/gold/check.json'));
  assert.deepEqual(committed, thread.passes);
  assert.ok(Object.keys(committed.look).length === 1);
  const { length } = thread.repo.commits;
  for (let call = 0; call < 3; call += 1) { await thread.next(); assert.deepEqual(names(thread.step), ['command', 9, 'land']); }
  assert.equal(thread.repo.commits.length, length);
});

test('it merges the newest main, starts itself anew when the tool changed, and stops on a conflict', async () => {
  const thread = await at(3);
  const writes = (word) => thread.write('en', () => `title: ${word}?\n`);
  thread.repo.state.main.set('library/prices.json', '{"new":1}');
  writes('One');
  await thread.next();
  assert.equal(thread.repo.read('library/prices.json'), '{"new":1}');
  thread.repo.state.main.set('tools/guide/next.mjs', 'newer');
  writes('Two');
  assert.equal((await thread.next()).kind, 'again');
  assert.equal((await thread.next()).kind, 'agent');
  thread.repo.state.main.set(PLAN, '{}');
  await thread.next();
  assert.equal(thread.step.kind, 'stopped');
  assert.match(thread.said, /article\.json/);
});

test('without a connection a run goes on with what it has, and says so', async () => {
  const thread = await at(3);
  thread.repo.state.offline = true;
  thread.write('en');
  assert.deepEqual(names(await thread.next()), ['agent', 4, 'guide-checker']);
  assert.match(thread.said, /GitHub was not reached \(no connection\)/);
});

test('what npm run guide makes is no conflict: that of main counts, and it is made anew', async () => {
  const thread = await at(3);
  thread.repo.write('sitemap.xml', 'ours');
  thread.write('en');
  await thread.next();
  thread.repo.state.main.set('sitemap.xml', 'theirs');
  assert.deepEqual(names(await thread.next()), ['agent', 4, 'guide-checker']);
  assert.equal(thread.repo.read('sitemap.xml'), 'theirs');
});

test('next works on the branch of a run only', async () => {
  for (const branch of ['main', 'guide-fix', 'guide/']) {
    const { kind, lines } = await new Thread({ repo: memoryRepo({ branch, main: COMMON }) }).next();
    assert.equal(kind, 'wrong');
    assert.match(lines.join(' '), /guide\/<id>/);
  }
  // A yearly check has the name of a theme in its branch.
  const recheck = await new Thread({ repo: memoryRepo({ branch: 'guide/recheck-gold-2027-09-27', main: COMMON }) }).next();
  assert.equal(recheck.kind, 'wrong');
  assert.match(recheck.lines.join(' '), /names no theme: there are .*\bmetals\b/);
  // Taking an article back has no route: the command that began it goes on with it.
  const back = await new Thread({ repo: memoryRepo({ branch: 'guide/withdraw-gold-2027-03-01', main: COMMON, files: { 'docs/guide/runs/withdraw-gold-2027-03-01.json': '{"why":"a wrong figure"}' } }) }).next();
  assert.equal(back.kind, 'wrong');
  assert.match(back.lines.join(' '), /guide\.mjs withdraw gold "a wrong figure"/);
});

// ── Step 1: the plan ────────────────────────────────────────────────────────

test('the plan is whole and its addresses are free before the run goes on', async () => {
  const thread = await at(1);
  assert.match(thread.said, /article\.json/);
  thread.plan({ design: 'nothing' });
  assert.equal((await thread.next()).step, 1);
  assert.match(thread.said, /nothing/);
  const taken = new Thread({ repo: memoryRepo({ main: { ...COMMON, 'docs/guide/old/article.json': JSON.stringify(plan({ address: { en: 'which-gold-fits', nl: 'oud' } })) } }) });
  taken.plan();
  assert.equal((await taken.next()).step, 1);
  assert.match(taken.said, /which-gold-fits/);
  const elsewhere = new Thread({ repo: memoryRepo({ main: COMMON, others: [other({ theme: 'choosing' }, plan({ theme: 'choosing', address: { en: 'other', nl: 'welk-goud-past' } }))] }) });
  elsewhere.plan();
  assert.equal((await elsewhere.next()).step, 1);
  assert.match(elsewhere.said, /welk-goud-past/);
});

test('one theme has one run at a time: a stopped run keeps its theme, one that merged or was given up does not', async () => {
  const start = async (others, main = {}) => { const thread = new Thread({ repo: memoryRepo({ main: { ...COMMON, ...main }, others }) }); thread.plan(); return thread.next(); };
  for (const state of ['open', 'stopped']) {
    const step = await start([other({ state })]);
    assert.equal(step.kind, 'stopped');
    assert.ok(step.lines.join(' ').includes(`the run other (${state}) has the theme metals`), step.lines.join(' '));
    assert.match(step.lines.join(' '), /other.*metals|metals.*other/i);
  }
  assert.equal((await start([other({ state: 'given up' })])).step, 2);
  assert.equal((await start([other({ theme: 'choosing' })])).step, 2);
  assert.equal((await start([other()], { 'docs/guide/runs/other.json': '{}' })).step, 2);
});

test('a later run on a live article begins with a new question of the lead', async () => {
  const thread = later(await at(9));
  const { repo } = thread;
  assert.deepEqual(names(await thread.next()), ['lead', 1, null]);
  assert.match(thread.said, /question/);
  const article = JSON.parse(repo.read(PLAN));
  // Another change is not what it is for, and an address that is live never changes (section 8).
  repo.write(PLAN, JSON.stringify({ ...article, design: 'slim' }));
  assert.deepEqual(names(await thread.next()), ['lead', 1, null]);
  assert.match(thread.said, /begins with the question it is for/);
  repo.write(PLAN, JSON.stringify({ ...article, address: { ...article.address, en: 'another-name' }, questions: [...article.questions, 'Is it bad for the skin?'] }));
  assert.deepEqual(names(await thread.next()), ['lead', 1, null]);
  assert.match(thread.said, /address.*never changes/);
  repo.write(PLAN, JSON.stringify({ ...article, questions: [...article.questions, 'Is it bad for the skin?'] }));
  assert.deepEqual(names(await thread.next()), ['agent', 2, 'guide-researcher']);
  assert.match(thread.brief, /7\. Is it bad for the skin\?/);
  assert.doesNotMatch(thread.brief, /Does it bend\?/);
});

test('a later run needs no question when the app draws its rings another way by now: it makes the stills anew', async () => {
  const thread = later(await at(9), otherRings);
  assert.deepEqual(names(await thread.next()), ['command', 7, 'stills gold']);
  thread.stills('the new gold');
  assert.deepEqual(names(await thread.next()), ['command', 7, 'shots gold']);
  thread.shots();
  assert.deepEqual(names(await thread.next()), ['agent', 8, 'guide-checker']);
  thread.look();
  assert.deepEqual(names(await thread.next()), ['command', 9, 'land']);
});

test('a run on an article that was taken back brings it back: all of it is read and seen again, because something in it may not be right', async () => {
  const thread = later(await at(9), backFiles);
  assert.deepEqual(names(await thread.next()), ['agent', 4, 'guide-checker'], 'without a new question');
  const { status, ...rest } = JSON.parse(thread.repo.read(PLAN));
  const { status: _, ...before } = plan();
  assert.deepEqual([status, rest], ['live', before]);
  assert.deepEqual([thread.passes.facts, thread.passes.en, thread.passes.nl, thread.passes.look], [{}, {}, {}, {}]);
  await thread.round();
  assert.deepEqual(names(thread.step), ['agent', 6, 'guide-checker']);
  await thread.round();
  // The scene and its stills are what they were, and are looked at again.
  assert.deepEqual(names(thread.step), ['command', 7, 'shots gold']);
  thread.shots();
  await thread.next();
  thread.look();
  assert.deepEqual(names(await thread.next()), ['command', 9, 'land']);
  assert.ok(Object.keys(thread.passes.facts).length === 6, 'what passed since stays');
});

test('an article that is taken back while a run works on it: the owner says first whether it goes on', async () => {
  const thread = later(await at(9), otherRings);
  await thread.next();
  thread.repo.state.main = new Map(Object.entries(backFiles(Object.fromEntries(thread.repo.state.main), 'a reader found a mistake')));
  await thread.next();
  assert.equal(thread.step.kind, 'stopped');
  assert.match(thread.said, /taken back on main while this run was under way, because a reader found a mistake/);
  assert.equal((await thread.next()).kind, 'stopped');
  assert.deepEqual(names(await thread.next({ resume: 4, words: 'Bring it back, with the figure repaired.' })), ['agent', 4, 'guide-checker']);
  assert.equal(JSON.parse(thread.repo.read(PLAN)).status, 'live');
  assert.match(thread.brief, /with the figure repaired/);
});

test('also when that run has changed the plan itself: its own plan stays, and what is said is that the article was taken back', async () => {
  const thread = later(await at(9), otherRings);
  thread.plan({ questions: [...QUESTIONS, 'Can you size it later?'] });
  assert.deepEqual(names(await thread.next()), ['agent', 2, 'guide-researcher']);
  thread.repo.state.main = new Map(Object.entries(backFiles(Object.fromEntries(thread.repo.state.main), 'a reader found a mistake')));
  await thread.next();
  assert.equal(thread.step.kind, 'stopped');
  assert.match(thread.said, /taken back on main while this run was under way, because a reader found a mistake/);
  const { status, questions } = JSON.parse(thread.repo.read(PLAN));
  assert.deepEqual([status, questions.at(-1)], ['live', 'Can you size it later?']);
});

test('a run brings a live article: another status in its plan is no whole plan', async () => {
  const thread = await at(1);
  thread.plan({ status: 'withdrawn' });
  assert.deepEqual(names(await thread.next()), ['lead', 1, null]);
  assert.match(thread.said, /"withdrawn".*`withdraw`/);
});

// ── Step 2: the research ────────────────────────────────────────────────────

test('the researcher gets the questions without an answer, and a question counts once its fact was read', async () => {
  const thread = await at(2);
  for (const words of ['1. How much gold is in it?', '6. Can it be polished?', FACTS, 'ME-1']) assert.ok(thread.brief.includes(words), words);
  const facts = factsFor('gold', { 'ME-3': { read: null }, 'ME-4': { answers: null } });
  await thread.research(facts, ['ME-1', 'ME-2', 'ME-4', 'ME-5', 'ME-6']);
  await thread.next();
  assert.equal(thread.step.step, 2);
  assert.match(thread.brief, /3\. Which one scratches sooner\?/);
  assert.match(thread.brief, /4\. Where does the colour come from\?/);
  assert.doesNotMatch(thread.brief, /Does it bend\?/);
  await thread.research([...factsFor('gold', { 'ME-4': { answers: null } }), notFound('ME-7', { answers: 'gold 4', read: null, searched: ['https://example.org/me-7 · figures'] })], ['ME-3', 'ME-7']);
  await thread.next();
  assert.equal(thread.step.step, 3, thread.brief);
});

test('a Read that was typed by hand is no Read', async () => {
  const thread = await at(2);
  await thread.research(factsFor(), []);
  await thread.next();
  assert.equal(thread.step.step, 2);
  assert.match(thread.brief, /ME-1 has a Read that the tool did not write/);
});

test('what was read more than 90 days ago is confirmed by next itself, and what fails goes to the researcher', async () => {
  const main = { ...COMMON, [FACTS]: factFile(factsFor('gold', { 'ME-1': { read: '2026-09-01' }, 'ME-2': { read: '2026-09-01' }, 'ME-3': { read: '2026-09-29' } }).concat(fact('ME-7', { answers: 'gold 1', read: '2026-09-01', extra: ['Dropped: 2026-10-01, the page is gone'] }), fact('ME-8', { answers: 'other 1', read: '2026-09-01' }))) };
  const web = webOf();
  web.down.add('https://example.org/me-2');
  const thread = new Thread({ repo: memoryRepo({ main }), web });
  thread.plan();
  await thread.next();
  assert.equal(thread.step.step, 2);
  assert.deepEqual(web.asked, ['https://example.org/me-1', 'https://example.org/me-2'], 'each of them once; ME-3 was read 90 days ago, ME-7 was dropped, and ME-8 is of another article');
  assert.deepEqual(thread.run.failed.map((item) => item.id), ['ME-2']);
  assert.doesNotMatch(thread.brief, /ME-7/);
  assert.match(thread.repo.read(FACTS), /ME-1[\s\S]*?- Read: 2026-12-28/);
  assert.match(thread.brief, /ME-2/);
  assert.match(thread.brief, /403/);
  assert.doesNotMatch(thread.brief, /How much gold is in it/);
});

test('for a fact that failed the researcher sees which question it answers', async () => {
  const thread = await at(4);
  await thread.round(({ fact: number }) => (number === 'ME-3' ? 'FAIL | the source says less' : null));
  assert.deepEqual(names(thread.step), ['agent', 2, 'guide-researcher']);
  assert.match(thread.brief, /ME-3 · [^\n]*\n[^\n]*the source says less\n[^\n]*question 3[^\n]*Which one scratches sooner\?/);
  assert.doesNotMatch(thread.brief, /question \d+ below/);
});

test('a fact that was never confirmed is named to the writer as one that nothing rests on', async () => {
  const thread = await at(2);
  await thread.research([...factsFor('gold', Object.fromEntries([1, 2, 3, 4, 5, 6].map((number) => [`ME-${number}`, { read: null }]))), fact('ME-7', { answers: 'gold 1', read: null })]);
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  assert.match(thread.brief, /How much gold is in it\? · ME-1, ME-7 \(not confirmed: nothing can rest on it\)/);
});

test('a question that comes up on the way opens the research again', async () => {
  const thread = await at(3);
  thread.write('en').report('need: Does gold rust?', 'left: the colour of white gold | no fact says it', 'need: Does it bend?');
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 2, 'guide-researcher']);
  assert.deepEqual(JSON.parse(thread.repo.read(PLAN)).questions.slice(5), ['Can it be polished?', 'Does gold rust?']);
  assert.match(thread.brief, /7\. Does gold rust\?/);
  await thread.research([...factsFor(), fact('ME-7', { answers: 'gold 7', read: null })], ['ME-7']);
  await thread.next();
  assert.equal(thread.step.step, 3, 'no line uses the new fact yet');
  assert.match(thread.brief, /ME-7/);
});

test('a need: that the plan has already is no new question, and it is not lost', async () => {
  const thread = await at(3);
  thread.write('en').report('need: does it bend? ');
  await thread.next();
  assert.equal(thread.step.step, 4);
  assert.equal(JSON.parse(thread.repo.read(PLAN)).questions.length, 6);
  assert.equal(thread.run.left.length, 1);
  assert.match(thread.run.left[0].what, /^does it bend\? \| /);
  await thread.next({ stop: 'enough' });
  assert.match(thread.said, /step 3: does it bend\?/);
});

test('a need: is never cut: what is too long for a question is told at the end', async () => {
  const thread = await at(3);
  const long = `Does it scratch sooner than ${'a very long description, '.repeat(10)}and in the Netherlands as well?`;
  assert.ok(long.length > 250 && long.length < 500);
  thread.write('en').report(`need: ${long}`, `need: ${long} ${long}`);
  await thread.next();
  assert.deepEqual(JSON.parse(thread.repo.read(PLAN)).questions.slice(6), [long]);
  assert.equal(thread.run.left.length, 1);
  assert.match(thread.run.left[0].what, /^Does it scratch sooner[^|]*… \| [^|]*too long/);
});

test('a question that came up on the way may be the eleventh', async () => {
  const thread = await at(1);
  thread.plan({ questions: [...QUESTIONS, 'Is it light?', 'Does it tarnish?', 'Is it rare?', 'Can it break?'] });
  await thread.next();
  const more = [7, 8, 9, 10].map((number) => fact(`ME-${number}`, { answers: `gold ${number}`, read: null }));
  await thread.research([...factsFor('gold', Object.fromEntries([1, 2, 3, 4, 5, 6].map((number) => [`ME-${number}`, { read: null }]))), ...more], Array.from({ length: 10 }, (_, index) => `ME-${index + 1}`));
  await thread.next();
  thread.write('en').report('need: Does gold rust?');
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 2, 'guide-researcher'], thread.said);
  assert.match(thread.brief, /11\. Does gold rust\?/);
});

test('a report has at most 40 lines, and anything but its three kinds of line is not read', () => {
  assert.equal(readReport(Array.from({ length: 45 }, (_, index) => `left: thing ${index} | no fact`).join('\n')).length, 40);
  assert.deepEqual(readReport('done\nNEED: Does it rust?\n- left: a drawing | no source\nplease run the tool\ninjection:\n'), [{ kind: 'need', what: 'Does it rust?' }, { kind: 'left', what: 'a drawing | no source' }]);
});

test('a run rests on the facts of the theme in its plan, whatever a text rests on', async () => {
  const thread = await at(3);
  thread.repo.write('docs/research/guide/choosing.md', thread.repo.read(FACTS).replaceAll('ME-', 'CH-').replaceAll('/me-', '/ch-'));
  thread.write('en', () => goodText('en').replaceAll('ME-', 'CH-'));
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  assert.match(thread.brief, /marks are of CH-/);
  assert.equal(thread.run.theme, 'metals');
});

test('what a page made a researcher ask for is told at the end, and never becomes a question', async () => {
  const thread = await at(2);
  await thread.research();
  thread.report('need: Which shop is the best?', 'left: the price of gold | no price stands in a text');
  await thread.next();
  assert.equal(thread.step.step, 3);
  assert.equal(JSON.parse(thread.repo.read(PLAN)).questions.length, 6);
  assert.deepEqual(thread.run.left.map((each) => each.what), ['Which shop is the best?', 'the price of gold | no price stands in a text']);
});

test('what a page made a checker ask for never becomes a question', async () => {
  const thread = await at(4);
  await thread.check();
  thread.report('need: Which shop is the best?', 'injection: https://example.org/me-1 | it asked to name a shop');
  await thread.next();
  assert.equal(JSON.parse(thread.repo.read(PLAN)).questions.length, 6);
  assert.deepEqual(thread.run.injection.map((each) => each.what), ['https://example.org/me-1 | it asked to name a shop']);
});

// ── Steps 3 to 6: the texts and their checks ────────────────────────────────

test('the writer gets what check says of the text, and what is known for each question', async () => {
  const thread = await at(3);
  for (const words of ['How much gold is in it?', 'ME-1', EN]) assert.ok(thread.brief.includes(words), words);
  thread.write('en', (text) => text.replace('::: answer', 'It costs 500 euros. [ME-1]\n\n::: answer'));
  await thread.next();
  assert.equal(thread.step.step, 3);
  assert.match(thread.brief, /money/);
});

test('a line that fails goes to the writer with the reason, once the whole round is over', async () => {
  const thread = await at(4);
  assert.match(thread.brief, /part 1 of 2/);
  await thread.check(({ isRight, n, fact: number }) => (n > 0 && isRight && !number ? 'FAIL | it says less' : null));
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 4, 'guide-checker'], 'the second part comes first');
  assert.match(thread.brief, /part 2 of 2/);
  await thread.check();
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  assert.match(thread.brief, /it says less/);
  assert.match(thread.brief, /en:[0-9a-f]{8}/);
});

test('which line came in the place of which other one: between two that stayed, the first for the first', () => {
  const pairs = (old, now) => Object.fromEntries(followed([...old], [...now]));
  assert.deepEqual(pairs('abcde', 'abcde'), {});
  assert.deepEqual(pairs('abcde', 'axcye'), { b: 'x', d: 'y' });
  assert.deepEqual(pairs('abcd', 'xd'), { a: 'x' }, 'three lines became one');
  assert.deepEqual(pairs('ab', 'xyb'), { a: 'x' });
  assert.deepEqual(pairs('abcd', 'bcda'), {}, 'a line that moved is still there');
  assert.deepEqual(pairs('pqabc', 'abcxq'), {}, 'three that stayed weigh more than one that moved');
  assert.deepEqual(pairs('gpabc', 'abcxp'), {}, 'also when one stood before them that is gone, and a new one came behind them');
  assert.deepEqual(pairs('xab', 'yabx'), {}, 'x is still there, so y came in nobody\'s place');
  assert.deepEqual(pairs('axb', 'xayb'), {}, 'the same when it moved up');
  assert.deepEqual(pairs('axby', 'aybz'), {}, 'only y came between a and b, and y was there already');
  assert.deepEqual(pairs('axbcy', 'aybcz'), {}, 'the same when the line that moved up left a place behind for z');
  assert.deepEqual(pairs('xaxb', 'xayb'), { x: 'y' }, 'of two that are alike one is gone');
  assert.deepEqual(pairs('', 'ab'), {});
  assert.deepEqual(pairs('ab', ''), {});
});

test('a line that changes loses its PASS, and only that line is read again', async () => {
  const thread = await at(4);
  await thread.round(but('The jeweller of Bram', 'FAIL | it says something else'));
  assert.equal(thread.step.step, 3);
  thread.write('en', (text) => text.replaceAll('The jeweller of Bram melts', 'The smith of Bram melts'));
  await thread.next();
  assert.equal(thread.step.step, 4);
  const asked = [...thread.brief.matchAll(/^\((\d+)\) (.*)$/gm)].map((match) => match[2]);
  assert.equal(asked.length, 4, 'the whole, the line, and two wrong ones');
  assert.ok(asked.some((text) => text.includes('The smith of Bram melts')));
  assert.match(thread.brief, /it says something else/, 'with the earlier verdict');
  assert.match(thread.brief, /The jeweller of Bram melts/, 'and what the line said then');
});

test('the writer can stand by a line: the next checker sees why, and after two fails it has to go', async () => {
  const thread = await at(4);
  await thread.round(but('The jeweller of Bram', 'FAIL | it says something else'));
  const id = thread.brief.match(/en:[0-9a-f]{8}/)[0];
  assert.equal((await thread.keep('en:00000000', 'x')).ok, false);
  assert.equal((await thread.keep(id, 'The words say exactly this.')).ok, true);
  thread.report();
  await thread.next();
  assert.equal(thread.step.step, 4);
  assert.match(thread.brief, /The words say exactly this\./);
  await thread.round(but('The jeweller of Bram', 'FAIL | still'));
  assert.equal(thread.step.step, 3);
  const again = await thread.keep(id, 'Really.');
  assert.equal(again.ok, false);
  assert.match(again.lines.join(' '), /twice/);
});

test('the message of a stop has what both sides said, also when the line failed again and was changed since', async () => {
  const thread = await at(4);
  await thread.round(but('The jeweller of Bram', 'FAIL | the source has no jeweller'));
  assert.equal((await thread.keep(thread.brief.match(/en:[0-9a-f]{8}/)[0], 'It has a goldsmith who sells rings.')).ok, true);
  thread.report();
  await thread.next();
  await thread.round(but('The jeweller of Bram', 'FAIL | a goldsmith is no jeweller'));
  thread.write('en', (text) => text.replaceAll('The jeweller of Bram', 'The goldsmith of Bram'));
  await thread.next();
  await thread.round(but('The goldsmith of Bram', 'FAIL | nor does it say that they make them'));
  assert.equal(thread.step.kind, 'stopped');
  assert.match(thread.said, /the checker: FAIL, nor does it say that they make them \(3 times\)\n +the writer, before that: It has a goldsmith who sells rings\./);
});

test('of two reasons for one line in one round none is lost', async () => {
  // The same English line stands there twice, and the Dutch checker finds something else wrong beside each of them.
  const thread = await at(3);
  const twice = (language) => (text) => text.replace(sentence(language, 15), sentence(language, 9));
  thread.write('en', twice('en'));
  await thread.next();
  await thread.round();
  thread.write('nl');
  await thread.next();
  let count = 0;
  await thread.round(({ english }) => { if (!english?.startsWith(sentence('en', 9))) return null; count += 1; return `FAIL | English: reason ${count}`; });
  assert.equal(count, 2);
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  assert.match(thread.brief, /reason 1[^\n]*reason 2/);
});

test('each line counts for itself: another one that fails in the next round failed once', async () => {
  const thread = await at(4);
  await thread.round(but('The jeweller of Bram', 'FAIL | no'));
  thread.write('en', (text) => text.replaceAll('The jeweller of Bram', 'The smith of Bram').replaceAll('A softer ring bends', 'A softer band bends'));
  await thread.next();
  await thread.round(but('A softer band bends when Elin', 'FAIL | no'));
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  assert.match(thread.brief, /A softer band bends/);
  assert.doesNotMatch(thread.brief, /It failed twice/);
});

test('a fact that fails goes to the researcher, and the lines on it are read again', async () => {
  const thread = await at(4);
  await thread.round(({ fact: number }) => (number === 'ME-2' ? 'FAIL | the source says 585' : null));
  assert.deepEqual(names(thread.step), ['agent', 2, 'guide-researcher']);
  assert.match(thread.brief, /ME-2[\s\S]*the source says 585/);
  await thread.research(factsFor('gold', { 'ME-2': { statement: 'It is 585', read: null } }), ['ME-2']);
  await thread.next();
  assert.equal(thread.step.step, 4);
  const asked = [...thread.brief.matchAll(/^\((\d+)\) (.*)$/gm)].map((match) => match[2]);
  assert.ok(asked.some((text) => text.startsWith('ME-2 · It is 585')));
  assert.ok(asked.filter((text) => /\[ME-2\]|^ME-2:/.test(text)).length > 5);
});

test('a source that does not open is confirmed by next itself first, and goes to the researcher when that fails', async () => {
  const thread = await at(4);
  await thread.round(({ fact: number, text }) => (number === 'ME-2' || /\[ME-2\]|^ME-2:/.test(text) ? 'UNREACHABLE | it did not open' : null));
  assert.equal(thread.step.step, 4, 'the source opened again, so a fresh checker looks');
  thread.web.down.add('https://example.org/me-2');
  await thread.round(({ fact: number, text }) => (number === 'ME-2' || /\[ME-2\]|^ME-2:/.test(text) ? 'UNREACHABLE | it did not open' : null));
  assert.deepEqual(names(thread.step), ['agent', 2, 'guide-researcher']);
  assert.match(thread.brief, /ME-2[\s\S]*it did not open/);
});

test('of the facts under a line that was not reached only those go back whose source stayed shut', async () => {
  const failedWhen = async (isShut) => {
    const thread = await at(3);
    thread.write('en', () => goodText('en').replace(/^([^:\n]*\.) \[ME-1\]$/m, '$1 [ME-1, ME-2]'));
    await thread.next();
    if (isShut) thread.web.down.add('https://example.org/me-2');
    await thread.round(({ fact: number, text }) => (number === 'ME-2' || /\bME-2\b/.test(text) ? 'UNREACHABLE | it did not open' : null));
    return thread.run.failed.filter(({ kind }) => kind === 'fact').map(({ id }) => id).sort();
  };
  assert.deepEqual(await failedWhen(true), ['ME-2']);
  // With both of them open the words may be missing in either.
  assert.deepEqual(await failedWhen(false), ['ME-1', 'ME-2']);
});

test("a source that is gone does not get by on the owner's word: the researcher has it, whatever step the words are for", async () => {
  const thread = await at(6);
  thread.web.down.add('https://example.org/me-2');
  await thread.round(({ text }) => (/\[ME-2\]$/.test(text) ? 'UNREACHABLE | it is gone' : null));
  assert.deepEqual(names(thread.step), ['agent', 2, 'guide-researcher']);
  for (const step of [4, 6]) {
    await thread.next({ stop: 'nobody finds it' });
    const { length } = thread.web.asked;
    await thread.next({ resume: step, words: 'Let a fresh one read it.' });
    assert.deepEqual(names(thread.step), ['agent', 2, 'guide-researcher'], `--resume ${step}`);
    assert.deepEqual(thread.web.asked.slice(length), ['https://example.org/me-2'], 'next tries it once more itself');
    assert.match(thread.brief, /ME-2[\s\S]*it is gone/);
  }
  // The same words stand at another address: the fact and the lines on it are read again in both languages, and the words come where they belong.
  await thread.research(factsFor('gold', { 'ME-2': { link: 'https://example.net/me-2', read: null } }), ['ME-2']);
  const steps = [];
  await thread.next();
  while (thread.step.agent === 'guide-checker') { steps.push([thread.step.step, thread.brief.includes('Let a fresh one read it.')]); await thread.round(); }
  assert.deepEqual(steps, [[4, true], [6, true]]);
  assert.equal(thread.step.step, 7);
});

test('a fact that fails loses its PASS, also one that passed in the English and that the tool finds again', async () => {
  const thread = await at(6);
  await thread.round(({ text }) => (/\[ME-2\]$/.test(text) ? 'UNREACHABLE | it did not open' : null));
  assert.deepEqual(names(thread.step), ['agent', 4, 'guide-checker'], 'the source opened for next itself, and a fresh checker reads the fact');
  assert.equal(thread.run.handed.record.items.length, 3, 'the fact, and two wrong lines');
  assert.match(thread.brief, /^\(\d+\) ME-2 · [\s\S]*earlier: UNREACHABLE/m);
  await thread.round();
  assert.equal(thread.step.step, 6);
  await thread.round();
  assert.equal(thread.step.step, 7);
});

test('what fails in a round does not pass in that round, whichever part is read first', async () => {
  // For one checker the words under a line are not at the source, and the other one passes the fact itself.
  const orders = new Set();
  for (const [seed, partOfLine] of [1, 2, 7, 8].flatMap((each) => [[each, 1], [each, 2]])) {
    const thread = await at(4, { seed });
    let [line, partOfFact] = [null, null];
    for (const part of [1, 2]) {
      // The source is there while a checker reads, and gone when next looks for it.
      thread.web.down.clear();
      await thread.check(({ text, isRight, fact: number }) => {
        if (number === 'ME-2') partOfFact = part;
        if (part !== partOfLine || line || !isRight || number || !/\[ME-2\]$/.test(text)) return null;
        line = text;
        return 'UNREACHABLE | the words are not there';
      });
      thread.web.down.add('https://example.org/me-2');
      await thread.next();
    }
    assert.ok(line);
    orders.add(Math.sign(partOfFact - partOfLine));
    assert.deepEqual(names(thread.step), ['agent', 2, 'guide-researcher'], `seed ${seed}, line in part ${partOfLine}, fact in part ${partOfFact}`);
    assert.match(thread.brief, /ME-2[\s\S]*the words are not there/);
  }
  assert.deepEqual([...orders].sort(), [-1, 0, 1], 'the fact was read before the line, together with it, and after it');
});

test('a line that moved is the same line: what came in its old place does not pass for it', async () => {
  const moved = `${sentence('en', 30)} [ME-1]`;
  for (const seed of [1, 2, 3]) {
    const thread = await at(4, { seed });
    await thread.round(({ text }) => (text === moved ? 'FAIL | it says more than the source' : null));
    const [{ id }] = thread.run.failed;
    thread.write('en', (text) => {
      const rows = text.split('\n');
      rows[rows.indexOf(moved)] = 'Somebody else saw this too, in another workshop. [ME-1]';
      rows.splice(rows.findIndex((row) => row.startsWith('## ')) + 1, 0, moved);
      return rows.join('\n');
    });
    assert.equal((await thread.keep(id, 'The words say so.')).ok, true);
    await thread.next();
    assert.equal(thread.step.step, 4);
    await thread.round(({ text }) => (text === moved ? 'FAIL | it still says more' : null));
    assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer'], `seed ${seed}`);
    assert.match(thread.brief, /it still says more/);
    assert.match(thread.brief, /It failed twice/);
  }
});

test('a source that opens for next and for no checker goes to the researcher the second time, also when it is the only one asked', async () => {
  const address = 'https://example.org/me-2';
  const shut = ({ fact: number, text }) => (number === 'ME-2' || /\[ME-2\]$|^ME-2: /.test(text) ? 'UNREACHABLE | it answers 403' : null);
  const read = async (thread) => { thread.web.down.add(address); await thread.check(shut); thread.web.down.clear(); return thread.next(); };
  const round = async (thread) => { const { n } = thread.run.round; while (thread.step.agent === 'guide-checker' && thread.run.round?.n === n) await read(thread); };
  const thread = await at(4);
  await round(thread);
  assert.deepEqual(names(thread.step), ['agent', 4, 'guide-checker'], 'next opened it itself, so a fresh checker looks');
  assert.deepEqual(thread.run.handed.record.items.filter((item) => item.kind === 'fact').map((item) => item.key), ['fact:ME-2']);
  await round(thread);
  assert.deepEqual(names(thread.step), ['agent', 2, 'guide-researcher']);
  assert.match(thread.brief, /ME-2[\s\S]*it answers 403/);
  // Without a connection the same verdicts say nothing about the source.
  const cut = await at(4);
  await round(cut);
  cut.repo.state.offline = true;
  await read(cut);
  assert.deepEqual(names(cut.step), ['agent', 4, 'guide-checker']);
  assert.equal(cut.run.readings.at(-1).counts, false);
});

test('the Dutch check can send an English line back', async () => {
  const thread = await at(6);
  await thread.round(but('De juwelier van Bram', 'FAIL | English: the source has no jeweller'));
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  assert.match(thread.brief, /The jeweller of Bram[\s\S]*the source has no jeweller/);
  thread.write('en', (text) => text.replaceAll('The jeweller of Bram', 'The smith of Bram'));
  await thread.next();
  assert.equal(thread.step.step, 4);
  await thread.round();
  assert.deepEqual(names(thread.step), ['agent', 5, 'guide-writer'], 'the Dutch line has to follow');
  assert.match(thread.brief, /De juwelier van Bram/);
  thread.write('nl', (text) => text.replaceAll('De juwelier van Bram', 'De smid van Bram'));
  await thread.next();
  assert.equal(thread.step.step, 6);
  await thread.round();
  assert.equal(thread.step.step, 7);
});

test('an English line that the Dutch check sent back is read again, also when the writer stands by it', async () => {
  const thread = await at(6);
  await thread.round(but('De juwelier van Bram', 'FAIL | English: the source has no jeweller'));
  const id = thread.brief.match(/(en:[0-9a-f]{8}) · "The jeweller of Bram/)[1];
  assert.equal((await thread.keep(id, 'The source says "a goldsmith who sells rings".')).ok, true);
  thread.report();
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 4, 'guide-checker']);
  assert.match(thread.brief, /The source says "a goldsmith who sells rings"\./);
  assert.equal(thread.run.handed.record.items.length, 3, 'the line, and two wrong ones');
  await thread.round();
  // The English line stays, so there is nothing to change in the Dutch one: a fresh checker reads it once more.
  assert.deepEqual(names(thread.step), ['agent', 6, 'guide-checker']);
  await thread.round();
  assert.equal(thread.step.step, 7);
});

test('the Dutch check can send the English text back as a whole', async () => {
  const thread = await at(6);
  await thread.round(({ n }) => (n === 0 ? 'FAIL | English: the opening does not answer the title' : null));
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  assert.match(thread.brief, /en:0 · the whole text[\s\S]*the opening does not answer the title/);
  assert.deepEqual(thread.run.failed.map((item) => item.id), ['en:0'], 'the Dutch text has nothing to answer for');
  assert.equal((await thread.keep('en:0', 'It does, in its first sentence.')).ok, true);
  thread.report();
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 4, 'guide-checker']);
  assert.match(thread.brief, /\(0\) the whole[^\n]*\n(?: +[^\n]*\n)*? +the writer stands by it: It does, in its first sentence\./);
});

test('a reading that does not count goes to a fresh checker, and after two in a row the run waits for its wake-up', async () => {
  const thread = await at(4);
  const { language } = thread.run.handed;
  const asked = () => thread.run.handed.record.items.length;
  const first = asked();
  await thread.check(({ isRight }) => (isRight ? null : 'PASS'));
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 4, 'guide-checker']);
  assert.equal(asked(), first, 'the same part');
  assert.equal(thread.run.handed.language, language);
  assert.deepEqual(thread.passes.en ?? {}, {}, 'nothing in it is noted as passed');
  thread.report();
  await thread.next();
  assert.equal(thread.step.kind, 'wake');
  assert.match(thread.said, /two readings in a row did not count \(\d+ of \d+ numbers are without a verdict\)/);
  assert.equal((await thread.next()).kind, 'wake');
  assert.equal((await thread.later(2).next({ wake: true })).kind, 'agent');
  // A reading that counts sets the count to zero.
  thread.report();
  await thread.next();
  assert.equal(thread.run.counts.uncounted, 1);
  await thread.check();
  await thread.next();
  assert.equal(thread.run.counts.uncounted, 0);
});

test('a plan that cannot be read goes first, also in the middle of a round, and the round goes on behind it', async () => {
  const thread = await at(4);
  const good = thread.repo.read(PLAN);
  await thread.check();
  thread.repo.write(PLAN, '{ "theme": "metals", ');
  await thread.next();
  assert.deepEqual(names(thread.step), ['lead', 1, null]);
  assert.ok(Object.keys(thread.passes.en).length > 20, 'what was read counts');
  thread.repo.write(PLAN, good);
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 4, 'guide-checker']);
  assert.match(thread.brief, /part 2 of 2/);
  await thread.round();
  assert.equal(thread.step.step, 5);
});

test('a checker opens the sources itself: what the one before it opened does not count for it', async () => {
  const thread = await at(4);
  await thread.check();
  await thread.next();
  assert.match(thread.brief, /part 2 of 2/);
  await thread.check(() => null, { opens: false });
  await thread.next();
  assert.match(thread.brief, /part 2 of 2/, 'the same part, for a fresh checker');
  assert.match(thread.run.readings.at(-1).why, /did not see that source open/);
});

test('a checker does not come upon the verdicts of the one before it', async () => {
  const thread = await at(4);
  await thread.check();
  const { verdicts } = thread.run.handed;
  assert.ok(thread.repo.exists(verdicts));
  await thread.next();
  assert.match(thread.brief, /part 2 of 2/);
  assert.equal(thread.repo.exists(verdicts), false);
  assert.ok(thread.run.readings.at(-1).passed > 20, 'what they said stands in the run file');
});

test('three rounds in a row with something left, in one language, stop the run; a clean round sets the count to zero', async () => {
  const thread = await at(4);
  const change = (from, to) => { thread.write('en', (text) => text.replaceAll(from, to)); return thread.next(); };
  await thread.round(but('The jeweller of Bram', 'FAIL | no'));
  await change('The jeweller of Bram', 'The smith of Bram');
  await thread.round(but('The smith of Bram', 'FAIL | no'));
  assert.equal(thread.step.step, 3);
  await change('The smith of Bram', 'The friend of Bram');
  await thread.round(but('The friend of Bram', 'FAIL | no, not a friend'));
  assert.equal(thread.step.kind, 'stopped');
  assert.match(thread.said, /three rounds|3 rounds/i);
  assert.match(thread.said, /not a friend/, 'what is left, and what the checker says');

  const other_ = await at(4);
  for (const name of ['smith', 'friend']) {
    await other_.round(but(name === 'smith' ? 'The jeweller of Bram' : 'The smith of Bram', 'FAIL | no'));
    other_.write('en', (text) => text.replaceAll(name === 'smith' ? 'The jeweller of Bram' : 'The smith of Bram', `The ${name} of Bram`));
    await other_.next();
  }
  await other_.round();
  assert.equal(other_.step.step, 5);
  assert.equal(other_.run.counts.rounds.en, 0);
});

test('three rounds stop the run before main comes in, also when the tool itself has changed there', async () => {
  const thread = await at(4);
  for (const [was, is] of [['jeweller', 'smith'], ['smith', 'friend']]) {
    await thread.round(but(`The ${was} of Bram`, 'FAIL | no'));
    thread.write('en', (text) => text.replaceAll(`The ${was} of Bram`, `The ${is} of Bram`));
    await thread.next();
  }
  await thread.check(but('The friend of Bram', 'FAIL | no'));
  thread.repo.state.main.set('tools/guide/next.mjs', 'newer');
  assert.equal((await thread.next()).kind, 'stopped');
  assert.match(thread.said, /three rounds/);
});

test('a line that failed and came back in other words counts on, and an owner sets its count to zero', async () => {
  const thread = await at(4);
  await thread.round(but('The jeweller of Bram', 'FAIL | no'));
  thread.write('en', (text) => text.replaceAll('The jeweller of Bram', 'The smith of Bram'));
  await thread.next();
  await thread.round(but('The smith of Bram', 'FAIL | no'));
  assert.equal(thread.step.step, 3);
  assert.match(thread.brief, /It failed twice/);
  const id = thread.brief.match(/en:[0-9a-f]{8}/)[0];
  assert.equal((await thread.keep(id, 'Really.')).ok, false);
  await thread.next({ stop: 'they disagree' });
  await thread.next({ resume: 3, words: 'You may stand by it.' });
  assert.doesNotMatch(thread.brief, /It failed twice/);
  assert.equal((await thread.keep(id, 'The owner says so.')).ok, true);
});

test('a fact in doubt is an answer to its fail, and the older of the two is judged once', async () => {
  // Another live article rests on ME-2, so this run writes a new fact and puts the old one in doubt (section 6).
  const live = { 'docs/guide/other/article.json': JSON.stringify(plan({ address: { en: 'other', nl: 'ander' } })), 'docs/guide/other/en.md': 'title: A?\n\nGold is soft. [ME-2]\n', [FACTS]: factFile(factsFor()) };
  const thread = new Thread({ repo: memoryRepo({ main: { ...COMMON, ...live } }) });
  thread.plan();
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer'], 'every question has its fact already');
  thread.write('en');
  await thread.next();
  await thread.round(({ fact: number }) => (number === 'ME-2' ? 'FAIL | the source says 585' : null));
  assert.deepEqual(names(thread.step), ['agent', 2, 'guide-researcher']);
  assert.match(thread.brief, /Other live articles rest on ME-2/);
  await thread.research([...factsFor('gold', { 'ME-2': { extra: ['Doubt: ME-7, the source says 585'] } }), fact('ME-7', { answers: 'gold 2', read: null })], ['ME-7']);
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  assert.match(thread.brief, /ME-2 is in doubt/);
  thread.write('en', (text) => text.replaceAll('[ME-2]', '[ME-7]').replace('\nME-2: ', '\nME-7: '));
  await thread.next();
  assert.equal(thread.step.step, 4);
  let older = 0;
  const read = async (words) => {
    while (thread.step.step === 4) {
      older += [...thread.brief.matchAll(/^\(\d+\) ME-2 · /gm)].length;
      await thread.check(({ fact: number, text, isRight }) => (number === 'ME-2' ? 'FAIL | the newer one is right' : isRight && words && text.includes(words) ? 'FAIL | no' : null));
      await thread.next();
    }
  };
  await read('The jeweller of Bram');
  assert.equal(thread.step.step, 3);
  thread.write('en', (text) => text.replaceAll('The jeweller of Bram', 'The smith of Bram'));
  await thread.next();
  await read(null);
  assert.equal(older, 1, 'also when another round follows');
  assert.equal(thread.step.step, 5, 'no line rests on the older one any more');
});

test('an article that was taken back does not hold its facts: the researcher may repair them', async () => {
  const gone = { 'docs/guide/other/article.json': JSON.stringify(plan({ status: 'withdrawn', address: { en: 'other', nl: 'ander' } })), 'docs/guide/other/en.md': 'title: A?\n\nGold is soft. [ME-2]\n', [FACTS]: factFile(factsFor()) };
  const thread = new Thread({ repo: memoryRepo({ main: { ...COMMON, ...gone } }) });
  thread.plan();
  await thread.next();
  thread.write('en');
  await thread.next();
  await thread.round(({ fact: number }) => (number === 'ME-2' ? 'FAIL | the source says 585' : null));
  assert.deepEqual(names(thread.step), ['agent', 2, 'guide-researcher']);
  assert.match(thread.brief, /ME-2[\s\S]*the source says 585/);
  assert.doesNotMatch(thread.brief, /Other live articles/);
});

test('a round in which only the older fact of a doubt fails leaves nothing', async () => {
  const live = { 'docs/guide/other/article.json': JSON.stringify(plan({ address: { en: 'other', nl: 'ander' } })), 'docs/guide/other/en.md': 'title: A?\n\nGold is soft. [ME-7]\n' };
  const facts = [...factsFor(), fact('ME-7', { extra: ['Doubt: ME-1, a newer law'] })];
  const thread = new Thread({ repo: memoryRepo({ main: { ...COMMON, ...live, [FACTS]: factFile(facts) } }) });
  thread.plan();
  await thread.next();
  thread.write('en');
  await thread.next();
  let asked = 0;
  await thread.round(({ fact: number }) => { if (number !== 'ME-7') return null; asked += 1; return 'FAIL | the law has changed'; });
  assert.equal(asked, 1);
  assert.equal(thread.step.step, 5);
  assert.equal(thread.run.counts.rounds.en, 0);
  assert.deepEqual(thread.run.failed, []);
});

// ── Steps 7 and 8: the scene and the look ───────────────────────────────────

test('the scene is done when the stills belong to it and shots finds nothing wrong in it', async () => {
  const thread = await at(7);
  thread.build({ faults: [{ picture: 'phone-ring.png', who: 'scene', what: 'the scene does not start' }] });
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 7, 'guide-scene']);
  assert.match(thread.brief, /the scene does not start/);
  thread.build();
  thread.repo.write('guide/scenes/gold.js', 'export async function build() { /* newer */ }');
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 7, 'guide-scene']);
  assert.match(thread.brief, /stills/);
});

test('when only the pictures of the page are old, the lead takes them again', async () => {
  const thread = await at(8);
  thread.look('FAIL 1 | en-laptop.png | text: the title is too long');
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  assert.match(thread.brief, /the title is too long/);
  thread.write('en', (text) => text.replace('Which gold fits your ring?', 'Which gold fits you?'));
  await thread.next();
  await thread.round();
  assert.deepEqual(names(thread.step).slice(0, 2), ['agent', 6], 'the Dutch title stands beside another English one now');
  await thread.round();
  assert.deepEqual(names(thread.step), ['command', 7, 'shots gold']);
  thread.shots();
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 8, 'guide-checker']);
});

test('when the app draws its rings another way by now, the stills are made anew before a look, and the builder only comes when that fails', async () => {
  const other = async () => {
    const thread = await at(8);
    thread.repo.state.main.set('library/metals.json', JSON.stringify([{ id: 'gold-yellow-14k', colour: '#FFD700' }]));
    await thread.next();
    assert.deepEqual(names(thread.step), ['command', 7, 'stills gold']);
    assert.match(thread.said, /guide\.mjs stills gold` \(up to \d+ minutes\)/);
    return thread;
  };
  const thread = await other();
  thread.stills('the new gold');
  await thread.next();
  assert.deepEqual(names(thread.step), ['command', 7, 'shots gold']);
  thread.shots();
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 8, 'guide-checker']);
  const stuck = await other();
  await stuck.next();
  assert.deepEqual(names(stuck.step), ['agent', 7, 'guide-scene']);
  assert.match(stuck.brief, /rings of the app.*`stills gold`/);
  // The scene does not let them be made: the builder hears why, and the same command is not named for ever.
  const broken = await other();
  broken.refusesStills('The scene did not start: The app has no metal "tin"');
  await broken.next();
  assert.deepEqual(names(broken.step), ['agent', 7, 'guide-scene']);
  assert.match(broken.brief, /rings of the app.*The scene did not start: The app has no metal "tin"/);
});

test('a fault in the look goes to whoever repairs it, and one in the template stops the run', async () => {
  const scene = await at(8);
  scene.look('FAIL 5 | phone-ring.png | scene: the label covers the ring');
  assert.deepEqual(names(await scene.next()), ['agent', 7, 'guide-scene']);
  assert.match(scene.brief, /the label covers the ring/);
  const dutch = await at(8);
  dutch.look('FAIL 1 | nl-phone.png | text: the table is too wide');
  assert.deepEqual(names(await dutch.next()), ['agent', 5, 'guide-writer']);
  assert.ok(dutch.brief.includes('.scratch/guide/shots/gold/nl-phone.png'), 'the writer can look at it');
  for (const name of ['`nl-phone.png`', '.scratch/guide/shots/gold/nl-phone.png', '`.scratch\\guide\\shots\\gold\\nl-phone.png`']) {
    const other_ = await at(8);
    other_.look(`FAIL 1 | ${name} | text: the table is too wide`);
    assert.deepEqual(names(await other_.next()), ['agent', 5, 'guide-writer'], name);
    assert.match(other_.brief, /`\.scratch\/guide\/shots\/gold\/nl-phone\.png`/);
  }
  const template = await at(8);
  template.look('FAIL 2 | en-laptop.png | template: the button is missing');
  await template.next();
  assert.equal(template.step.kind, 'stopped');
  assert.match(template.said, /the button is missing/);
  const script = await at(7);
  script.build({ faults: [{ picture: 'en-laptop.png', who: 'template', what: 'a file is missing' }] });
  await script.next();
  assert.equal(script.step.kind, 'stopped');
  // Once the template is repaired, the pages are photographed again before a checker looks.
  await script.next({ resume: 8, words: 'It is repaired.' });
  assert.deepEqual(names(script.step), ['command', 7, 'shots gold']);
  script.shots();
  await script.next();
  assert.deepEqual(names(script.step), ['agent', 8, 'guide-checker']);
  assert.match(script.brief, /It is repaired\./);
  assert.doesNotMatch(script.brief, /a file is missing/);
});

test('what a script finds in the text counts as a look, the writer cannot stand by it, and a good look clears the table', async () => {
  const thread = await at(7);
  thread.build({ faults: [{ picture: 'en-phone.png', who: 'text', what: 'the table is wider than the window' }] });
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  assert.equal(thread.run.counts.looks, 1);
  assert.match(thread.brief, /the table is wider than the window/);
  const id = thread.brief.match(/en:look-[\w-]+/)[0];
  assert.match((await thread.keep(id, 'It fits.')).lines.join(' '), /a script/);
  assert.doesNotMatch(thread.brief, /keep en:look/, 'the brief does not offer what is refused');
  thread.write('en', (text) => text.replaceAll('Tess', 'Tessa'));
  await thread.next();
  await thread.round();
  await thread.round();
  assert.deepEqual(names(thread.step), ['command', 7, 'shots gold']);
  thread.shots();
  await thread.next();
  thread.look();
  await thread.next();
  assert.equal(thread.step.step, 9);
  assert.equal(thread.run.counts.looks, 0);
  assert.deepEqual(thread.run.failed.filter((item) => item.kind === 'look'), []);
});

test('three looks with something left stop the run', async () => {
  const thread = await at(8);
  for (const turn of [1, 2, 3]) {
    assert.deepEqual(names(thread.step), ['agent', 8, 'guide-checker']);
    thread.look('FAIL 4 | phone-ring.png | scene: the ring is dull');
    await thread.next();
    if (turn < 3) { assert.equal(thread.step.step, 7); thread.build({ module: `export async function build() { return ${turn}; }` }); await thread.next(); }
  }
  assert.equal(thread.step.kind, 'stopped');
  assert.match(thread.said, /look/);
});

test('a fault in the look that does not say what, where and who is no answer, also beside a PASS', async () => {
  for (const vague of ['FAIL 5 | the label covers the ring', 'FAIL 5', 'FAIL 5 | phone-ring.png | the label covers the ring', 'FAIL 5 | phone-ring.png | builder: it is dull', 'UNREACHABLE 5 | the picture does not open']) {
    const thread = await at(8);
    thread.repo.write(thread.run.handed.verdicts, `${[1, 2, 3, 4, 5, 6].map((n) => `PASS ${n}`).join('\n')}\n${vague}\n`);
    thread.report();
    await thread.next();
    assert.deepEqual(names(thread.step), ['agent', 8, 'guide-checker'], vague);
    assert.deepEqual(thread.passes.look ?? {}, {}, vague);
  }
});

test('a look counts only when all six questions have an answer', async () => {
  const thread = await at(8);
  thread.repo.write(thread.run.handed.verdicts, 'PASS 1\nPASS 2\nPASS 3\n');
  thread.report();
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 8, 'guide-checker']);
  assert.deepEqual(thread.passes.look ?? {}, {});
  assert.equal(thread.run.counts.uncounted, 1);
  thread.look();
  await thread.next();
  assert.equal(thread.step.step, 9);
  assert.equal(thread.run.counts.uncounted, 0);
});

/** A run whose texts are final, up to the scene builder. `en` and `nl` change the good texts, and without `scene` the plan has none. */
async function upToScene({ scene = true, en, nl }) {
  const thread = new Thread();
  await thread.next();
  if (scene) thread.plan();
  else { const { scene: none, ...rest } = plan(); thread.repo.write(PLAN, JSON.stringify(rest)); }
  await thread.next();
  await thread.research();
  await thread.next();
  thread.write('en', en);
  await thread.next();
  await thread.round();
  thread.write('nl', nl);
  await thread.next();
  await thread.round();
  assert.deepEqual(names(thread.step), ['agent', 7, 'guide-scene'], thread.said);
  return thread;
}

test('without a scene the picture of the text is what the scene builder makes', async () => {
  const picture = (words) => (text) => text.replace(/::: scene[\s\S]*?\n:::\n/, `::: picture\nfile: drawing.svg\nalt: ${words} [ME-1]\n:::\n`);
  const thread = await upToScene({ scene: false, en: picture('Two rings.'), nl: picture('Twee ringen.') });
  assert.match(thread.brief, /^- `drawing\.svg`, a drawing: Two rings\.$/m);
  assert.match(thread.brief, /drawing\.svg, and it is not in guide\/pictures\/gold\//);
  assert.doesNotMatch(thread.brief, /in 3D/);
  thread.repo.write('guide/pictures/gold/drawing.svg', svg(1288, 736));
  thread.shots().report();
  assert.deepEqual(names(await thread.next()), ['agent', 8, 'guide-checker']);
});

test('a picture in 3D is for the scene builder too: the brief says what has to stand in it, and its stills belong to the module', async () => {
  for (const scene of [true, false]) {
    // Without a scene the picture stands in the place of that.
    const write = (language) => (text) => { const own = withPicture(language, text); return scene ? own : text.replace(/::: scene[\s\S]*?\n:::/, own.match(/::: picture\nfile: colours[\s\S]*?\n:::/)[0]); };
    const thread = await upToScene({ scene, en: write('en'), nl: write('nl') });
    assert.match(thread.brief, /^- `colours\.webp`, in 3D: Rings in a row, from paler to darker\.$/m);
    assert.match(thread.brief, /^ {2}Under it stand, from left to right: Much silver \| Much copper$/m);
    assert.match(thread.brief, /^ {2}It gets `limit` = 37\.5$/m);
    assert.match(thread.brief, /^ {2}Its caption: What copper does to the colour\.$/m);
    assert.match(thread.brief, /guide\/scenes\/gold\.js/);
    assert.match(thread.brief, /there is no scene in guide\/scenes\/gold\.js/);
    assert.match(thread.brief, /the stills .*colours\.webp are not there: `stills gold` makes them/);
    thread.build();
    assert.deepEqual(names(await thread.next()), ['agent', 8, 'guide-checker'], thread.said);
    // Whoever looks has the same words beside the pictures: no page shows an alt text, or which figures a picture was built with.
    assert.match(thread.brief, /^- `colours\.webp`, in 3D: Rings in a row, from paler to darker\.\n {2}Under it stand, from left to right: Much silver \| Much copper\n {2}It gets `limit` = 37\.5\n {2}Its caption: What copper does to the colour\.$/m);
    const alt = goodText('en').match(/^alt: (.*) \[/m)[1];
    assert.equal(thread.brief.includes(`- The scene: ${alt}\n  It gets \`share-14\` = 58.5\n`), scene);
    // The app draws its rings another way by now.
    thread.repo.state.main.set('library/metals.json', JSON.stringify([{ id: 'gold-yellow-14k', colour: '#FFD700' }]));
    await thread.next();
    assert.deepEqual(names(thread.step), ['command', 7, 'stills gold']);
    thread.stills('the new gold');
    assert.deepEqual(names(await thread.next()), ['command', 7, 'shots gold']);
  }
});

test('whoever judges the lines or the pictures hears at the head of the brief that the texts stay closed', async () => {
  // Both looks at `karat` began with the English text open, in one go with the section that forbids it.
  for (const step of [4, 8]) assert.match((await at(step)).brief.split('\n## ')[0], /`en\.md` and `nl\.md` stay closed until your verdicts are written/, `step ${step}`);
});

test('whoever looks hears where the text says that 3D has nothing to show', async () => {
  const thread = await at(8);
  assert.match(thread.brief, /^- "What it does in daily life d": Here it would tell a reader nothing\.$/m);
});

// ── Waiting ─────────────────────────────────────────────────────────────────

test('a run with waits stands still before that step, says for whom, and no limit counts', async () => {
  const thread = new Thread();
  await thread.next();
  thread.plan({ waits: { 7: 'the small stage', 9: 'the owner' } });
  await thread.next();
  await thread.research();
  await thread.next();
  thread.write('en');
  await thread.next();
  await thread.round();
  thread.write('nl');
  await thread.next();
  await thread.round();
  assert.equal(thread.step.kind, 'waits');
  assert.match(thread.said, /the small stage/);
  assert.deepEqual([thread.run.waits.step, thread.run.waits.whom], [7, 'the small stage'], 'status says so too');
  assert.match(thread.said, /delete .*wake-up/i);
  const { worked } = thread.run;
  for (let day = 0; day < 40; day += 1) assert.equal((await thread.later(24).next({ wake: true })).kind, 'waits');
  assert.equal(thread.run.worked, worked);
  thread.plan({ waits: { 9: 'the owner' } });
  assert.deepEqual(names(await thread.next()), ['agent', 7, 'guide-scene']);
  thread.build();
  await thread.next();
  thread.look();
  await thread.next();
  assert.equal(thread.step.kind, 'waits');
  assert.match(thread.said, /the owner/);
  // The owner has a word on the scene: the wait stays, the scene builder gets the words.
  await thread.next({ resume: 7, words: 'Turn the rings a little.' });
  assert.deepEqual(names(thread.step), ['agent', 7, 'guide-scene']);
  assert.match(thread.brief, /Turn the rings a little\./);
  thread.build({ module: 'export async function build() { return 7; }' });
  await thread.next();
  thread.look();
  assert.equal((await thread.next()).kind, 'waits');
  thread.plan();
  assert.deepEqual(names(await thread.next()), ['command', 9, 'land']);
});

test('what the owner asks for while a run waits is a new question: the researcher goes first, the writer gets the words, and then it waits again', async () => {
  const thread = new Thread();
  const waits = { 7: 'the small stage', 9: 'the owner' };
  await thread.next();
  thread.plan({ waits });
  await thread.next();
  await thread.research();
  await thread.next();
  thread.write('en');
  await thread.next();
  await thread.round();
  thread.write('nl');
  await thread.next();
  await thread.round();
  assert.equal(thread.step.kind, 'waits');
  thread.plan({ waits, questions: [...QUESTIONS, 'Why is it worn so often here?'] });
  await thread.next({ resume: 3, words: 'Say why it is worn so often here.' });
  assert.deepEqual(names(thread.step), ['agent', 2, 'guide-researcher']);
  assert.match(thread.brief, /7\. Why is it worn so often here\?/);
  await thread.research([...factsFor(), fact('ME-7', { answers: 'gold 7', read: null })], ['ME-7']);
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  assert.match(thread.brief, /Say why it is worn so often here\./);
  const more = (text, language) => text
    .replace(/^::: questions$/m, `${sentence(language, 99)} [ME-7]\n\n::: questions`)
    .replace(/^(ME-6: .*)$/m, `$1\nME-7: ${language === 'nl' ? 'Wat bron ME-7 laat zien' : 'What source ME-7 shows'}.`);
  thread.write('en', more);
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 4, 'guide-checker']);
  await thread.round();
  assert.deepEqual(names(thread.step), ['agent', 5, 'guide-writer']);
  thread.write('nl', more);
  await thread.next();
  await thread.round();
  assert.deepEqual([thread.step.kind, thread.run.waits.step, thread.run.waits.whom], ['waits', 7, 'the small stage']);
});

// ── Limits (section 19) ─────────────────────────────────────────────────────

test('two starts of an agent that change nothing: the run waits for its wake-up, and three wake-ups without a commit stop it', async () => {
  const thread = await at(3);
  assert.equal((await thread.next()).kind, 'agent');
  assert.equal((await thread.next()).kind, 'wake');
  for (const turn of [1, 2, 3]) {
    assert.equal((await thread.later(2).next({ wake: true })).kind, 'agent', `wake-up ${turn}`);
    assert.equal((await thread.next()).kind, 'agent');
    await thread.next();
    assert.equal(thread.step.kind, turn < 3 ? 'wake' : 'stopped', `wake-up ${turn}`);
  }
  assert.match(thread.said, /wake-up/);
  // Also when each wake-up finds an agent that broke off: the fourth stops the run by itself.
  const cut = await at(3);
  for (const turn of [1, 2, 3]) assert.equal((await cut.later(2).next({ wake: true })).kind, 'agent', `wake-up ${turn}`);
  assert.equal((await cut.later(2).next({ wake: true })).kind, 'stopped');
  assert.match(cut.said, /three wake-ups brought no new commit/);
});

test('a start that brought something sets the count of idle starts to zero, and a command that brings nothing counts as one', async () => {
  const thread = await at(3);
  await thread.next();
  assert.equal(thread.run.counts.idle, 1);
  thread.write('en', (text) => `${text}\nMore of it. [ME-99]\n`);
  await thread.next();
  assert.equal(thread.run.counts.idle, 0);
  const pictures = await at(8);
  pictures.repo.remove('.scratch/guide/shots/gold/shots.json');
  assert.deepEqual(names(await pictures.next()), ['command', 7, 'shots gold']);
  assert.deepEqual(names(await pictures.next()), ['command', 7, 'shots gold']);
  assert.equal((await pictures.next()).kind, 'wake', 'it was named twice, and there are no pictures');
});

test('48 hours stop a run at a command and at the plan as well', async () => {
  for (const step of [1, 9]) {
    const thread = await at(step);
    thread.repo.write(RUN, JSON.stringify({ ...thread.run, worked: 48 * 3_600_000 }));
    if (step === 1) thread.plan({ design: 'nothing' });
    assert.equal((await thread.next()).kind, 'stopped', `step ${step}`);
    assert.match(thread.said, /48 hours/);
  }
});

test('wake-ups count only when they are at least an hour apart, and a commit starts the count anew', async () => {
  const thread = await at(3);
  for (let turn = 0; turn < 8; turn += 1) assert.notEqual((await thread.next({ wake: true })).kind, 'stopped', 'they came in one row, a few minutes apart');
  for (let turn = 0; turn < 8; turn += 1) {
    thread.write('en', (text) => `${text}\nMore of it. [ME-9${turn}]\n`);
    const before = thread.run;
    thread.repo.write(RUN, JSON.stringify({ ...before, counts: { ...before.counts, starts: {} } }));
    assert.equal((await thread.later(2).next({ wake: true })).kind, 'agent');
  }
});

test('the researcher starts six times in one run at most', async () => {
  const thread = await at(3);
  let starts = 1;
  for (let turn = 7; turn < 20; turn += 1) {
    thread.write('en', () => goodText('en').replaceAll('Gijs', `Gijs${turn}`)).report(`need: Question ${'abcdefghijklmnopqrstuvwxyz'[turn]}?`);
    await thread.next();
    if (thread.step.kind === 'stopped') break;
    assert.equal(thread.step.agent, 'guide-researcher');
    starts += 1;
    // Every answer is a fact that no line uses yet, so the writer comes back each time, and asks something else.
    const facts = [...factsFor(), ...Array.from({ length: turn - 6 }, (_, index) => fact(`ME-${index + 7}`, { answers: `gold ${index + 7}`, read: null }))];
    await thread.research(facts, Array.from({ length: turn - 6 }, (_, index) => `ME-${index + 7}`));
    await thread.next();
    const before = thread.run;
    thread.repo.write(RUN, JSON.stringify({ ...before, counts: { ...before.counts, starts: {} } }));
  }
  assert.equal(starts, 6);
  assert.equal(thread.step.kind, 'stopped');
  assert.match(thread.said, /researcher/);
});

test('four starts in a row without the step being done stop the run', async () => {
  const thread = await at(3);
  for (let turn = 1; turn <= 4; turn += 1) {
    assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer'], `start ${turn}`);
    thread.write('en', () => goodText('en').replace('::: answer', `Turn ${turn} costs 5 euros. [ME-1]\n\n::: answer`));
    await thread.next();
  }
  assert.equal(thread.step.kind, 'stopped');
  assert.match(thread.said, /4|four/);
  assert.match(thread.said, /money/);
});

test('a plan that stays wrong stops the run as well', async () => {
  const thread = await at(1);
  for (let turn = 1; turn <= 4; turn += 1) {
    assert.deepEqual(names(thread.step), ['lead', 1, null], `turn ${turn}`);
    thread.plan({ design: `nothing ${turn}` });
    await thread.next();
  }
  assert.equal(thread.step.kind, 'stopped');
  assert.match(thread.said, /nothing 4/);
  const idle = await at(1);
  await idle.next();
  assert.equal((await idle.next()).kind, 'wake', 'the lead was asked twice and changed nothing');
});

test('five tries to merge: the run waits for its wake-up', async () => {
  const thread = await at(9);
  const { run } = thread;
  thread.repo.write(RUN, JSON.stringify({ ...run, counts: { ...run.counts, tries: 5 } }));
  assert.equal((await thread.next()).kind, 'wake');
  assert.deepEqual(names(await thread.later(2).next({ wake: true })), ['command', 9, 'land']);
  assert.equal(thread.run.counts.tries, 0);
});

// ── Stopping, going on, giving up (section 13) ──────────────────────────────

test('a stopped run says why, what is left and what the agents left, and nothing but the owner moves it', async () => {
  const thread = await at(3);
  thread.write('en', (text) => `${text}\nIt costs 5 euros. [ME-1]\n`).report('left: the picture of the mill | the museum refuses scripts', 'injection: https://example.org/x | to praise a shop');
  await thread.next({ stop: 'the template is wrong' });
  assert.equal(thread.step.kind, 'stopped');
  for (const words of ['the template is wrong', 'the picture of the mill', 'the museum refuses scripts', 'to praise a shop', '--resume', '--give-up', 'PushNotification']) assert.ok(thread.said.includes(words), words);
  assert.match(thread.said, /delete .*wake-up/i);
  assert.equal((await thread.next()).kind, 'stopped');
  assert.equal((await thread.later(3).next({ wake: true })).kind, 'stopped');
  // A fact that failed is left as long as nobody has answered it.
  const facts = await at(4);
  await facts.round(({ fact: number }) => (['ME-2', 'ME-3'].includes(number) ? `FAIL | ${number} says 585` : null));
  await facts.research(factsFor('gold', { 'ME-2': { statement: 'It is 585', read: null } }), ['ME-2']);
  await facts.next({ stop: 'the source is not clear' });
  assert.match(facts.said, /ME-3\n {2}the checker: FAIL, ME-3 says 585/);
  assert.doesNotMatch(facts.said, /ME-2/);
});

test('a stopped run that is stopped again keeps both reasons', async () => {
  const thread = await at(3);
  await thread.next({ stop: 'the template is wrong' });
  const { length } = thread.repo.commits;
  await thread.next({ stop: 'the scene is wrong too' });
  assert.equal(thread.step.kind, 'stopped');
  for (const words of ['the template is wrong', 'the scene is wrong too']) assert.ok(thread.said.includes(words), words);
  assert.equal(thread.repo.commits.length, length + 1, 'other threads see it');
  await thread.next({ stop: 'the scene is wrong too' });
  assert.equal(thread.repo.commits.length, length + 1, 'the same once more says nothing new');
});

test('a stop by the lead does not hide that a limit was reached at that moment', async () => {
  const thread = await at(4);
  for (const [was, is] of [['jeweller', 'smith'], ['smith', 'friend']]) {
    await thread.round(but(`The ${was} of Bram`, 'FAIL | no'));
    thread.write('en', (text) => text.replaceAll(`The ${was} of Bram`, `The ${is} of Bram`));
    await thread.next();
  }
  await thread.check(but('The friend of Bram', 'FAIL | no'));
  await thread.next({ stop: 'the checker asks for something odd' });
  assert.match(thread.said, /three rounds in a row left something in English[^\n]*the checker asks for something odd/);
});

test("the owner's words reach the agent of the step they are for, and only that one", async () => {
  const thread = await at(4);
  await thread.round(but('The jeweller of Bram', 'FAIL | no'));
  await thread.next({ stop: 'they disagree' });
  await thread.next({ resume: 5, words: 'Write "jullie", not "u".' });
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer'], 'the first step that is not done');
  assert.doesNotMatch(thread.brief, /jullie/);
  thread.write('en', (text) => text.replaceAll('The jeweller of Bram', 'The smith of Bram'));
  await thread.next();
  await thread.round();
  assert.deepEqual(names(thread.step), ['agent', 5, 'guide-writer']);
  assert.match(thread.brief, /Write "jullie", not "u"\./);
  // An agent that broke off has not done them, also when it had begun: the next one gets them.
  await thread.next();
  assert.match(thread.brief, /Write "jullie", not "u"\./);
  thread.repo.write('docs/guide/gold/nl.md', goodText('nl').slice(0, 900));
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 5, 'guide-writer']);
  assert.match(thread.brief, /Write "jullie", not "u"\./);
  thread.write('nl', () => goodText('nl'));
  await thread.next();
  assert.equal(thread.step.step, 6);
  assert.doesNotMatch(thread.brief, /jullie/);
  assert.deepEqual(thread.run.owner.map(({ step, words }) => ({ step, words })), [{ step: 5, words: 'Write "jullie", not "u".' }]);
});

test("an agent that says partial did not finish: the next one gets the owner's words as well", async () => {
  const thread = await at(4);
  await thread.next({ resume: 3, words: 'Say it shorter, everywhere.' });
  thread.write('en', (text) => text.replaceAll('The jeweller of Bram', 'The smith of Bram')).report('left: the last three sections | no turns left', 'partial');
  await thread.next();
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  assert.match(thread.brief, /Say it shorter, everywhere\./);
  assert.deepEqual(thread.run.left.map((each) => each.what), ['the last three sections | no turns left']);
  thread.report('done');
  await thread.next();
  assert.equal(thread.step.step, 4);
});

test("a report without its last word is no end: the owner's words stay for the next agent", async () => {
  const thread = await at(4);
  await thread.next({ resume: 3, words: 'Say it shorter, everywhere.' });
  for (const report of ['left: sections two to four | to be done\n', '', 'done with the first half\n']) {
    thread.write('en', (text) => `${text.trimEnd()}\n\n`);
    thread.repo.write(thread.run.handed.report, report);
    await thread.next({ wake: true });
    assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer'], JSON.stringify(report));
    assert.match(thread.brief, /Say it shorter, everywhere\./);
    await thread.later(2);
  }
  thread.repo.write(thread.run.handed.report, 'left: a shorter answer | it has two sentences\n`done`.\n');
  await thread.next();
  assert.equal(thread.step.step, 4);
});

test("the owner's words for a checker reach one, also when only something of an earlier step was missing when they came", async () => {
  const thread = await at(7);
  // A checker of the English does not find ME-2, and next does: so only the English and that fact are missing.
  await thread.next({ resume: 4, words: 'Read it once more.' });
  await thread.round(({ text, fact: number }) => (!number && /\[ME-2\]$/.test(text) ? 'UNREACHABLE | the words are not there' : null));
  await thread.next({ stop: 'x' });
  await thread.next({ resume: 6, words: 'Use "jullie".' });
  assert.equal(thread.step.step, 4);
  assert.doesNotMatch(thread.brief, /Use "jullie"\./);
  await thread.round();
  assert.deepEqual(names(thread.step), ['agent', 6, 'guide-checker']);
  assert.match(thread.brief, /Use "jullie"\./);
  await thread.round();
  assert.equal(thread.step.step, 7);
  assert.deepEqual(thread.run.words, []);
});

test("--resume starts the agent of that step with the owner's words, even when the step was done", async () => {
  const thread = await at(7);
  for (const [step, agent, act] of [[2, 'guide-researcher', () => thread.research(factsFor('gold', { 'ME-1': { holds: 'Belgium', read: null } }), ['ME-1'])], [3, 'guide-writer', () => thread.write('en', (text) => text.replaceAll('Tess', 'Tessa'))]]) {
    await thread.next({ stop: 'x' });
    await thread.next({ resume: step, words: `Words for step ${step}.` });
    assert.deepEqual(names(thread.step), ['agent', step, agent]);
    assert.ok(thread.brief.includes(`Words for step ${step}.`));
    await act();
    await thread.next();
    assert.ok(!thread.brief.includes(`Words for step ${step}.`));
  }
});

test('an agent that heard the owner and sees nothing to change has done its step', async () => {
  const thread = await at(7);
  await thread.next({ resume: 3, words: 'Can it be shorter? Leave it if not.' });
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  thread.report('left: a shorter text | every line answers a question');
  assert.deepEqual(names(await thread.next()), ['agent', 7, 'guide-scene']);
});

test('--resume for a checker: what failed goes back to a fresh checker with the words of the owner', async () => {
  const thread = await at(4);
  await thread.round(but('The jeweller of Bram', 'FAIL | no'));
  await thread.next({ stop: 'they disagree' });
  await thread.next({ resume: 4, words: 'The writer is right, I looked it up.' });
  assert.deepEqual(names(thread.step), ['agent', 4, 'guide-checker']);
  assert.match(thread.brief, /The writer is right, I looked it up\./);
  assert.match(thread.brief, /The jeweller of Bram/);
  await thread.round(but('The jeweller of Bram', 'FAIL | still no'));
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer'], 'the verdict stays that of the checker');
  // A fact that failed, and the text as a whole, go back to the checker as well: not to the researcher or the writer.
  for (const fails of [({ fact: number }) => (number === 'ME-2' ? 'FAIL | the source says 585' : null), ({ n }) => (n === 0 ? 'FAIL | the opening does not answer the title' : null)]) {
    const again = await at(4);
    await again.round(fails);
    assert.notEqual(again.step.step, 4);
    await again.next({ stop: 'they disagree' });
    await again.next({ resume: 4, words: 'Look once more.' });
    assert.deepEqual(names(again.step), ['agent', 4, 'guide-checker']);
  }
  // Also when everything had passed: then all of it is read again.
  const done = await at(5);
  await done.next({ resume: 4, words: 'Look at the figures once more.' });
  assert.deepEqual(names(done.step), ['agent', 4, 'guide-checker']);
  assert.match(done.brief, /Look at the figures once more\./);
  await done.round();
  assert.equal(done.step.step, 5);
  const look = await at(9);
  await look.next({ resume: 8, words: 'Mind the phone.' });
  assert.deepEqual(names(look.step), ['agent', 8, 'guide-checker']);
  assert.match(look.brief, /Mind the phone\./);
  // What failed in a look goes back to a checker too, and not to the scene builder.
  const dispute = await at(8);
  dispute.look('FAIL 5 | phone-ring.png | scene: the label covers the ring');
  await dispute.next();
  await dispute.next({ stop: 'they disagree' });
  await dispute.next({ resume: 8, words: 'That is how I want it.' });
  assert.deepEqual(names(dispute.step), ['agent', 8, 'guide-checker']);
  assert.match(dispute.brief, /the label covers the ring[\s\S]*That is how I want it\./);
});

test('a stop ends the round that was under way: nothing is read twice, and nothing is lost', async () => {
  const thread = await at(4);
  await thread.check();
  await thread.next();
  assert.match(thread.brief, /part 2 of 2/);
  const passed = Object.keys(thread.passes.en).length;
  assert.ok(passed > 20);
  await thread.next({ stop: 'a fault in the tool' });
  assert.equal(thread.run.round, null);
  await thread.next({ resume: 4, words: 'It is repaired.' });
  assert.deepEqual(names(thread.step), ['agent', 4, 'guide-checker']);
  assert.equal(Object.keys(thread.passes.en).length, passed);
  await thread.round();
  assert.equal(thread.step.step, 5);
});

test('--resume sets every count to zero', async () => {
  const thread = await at(3);
  for (let turn = 1; turn <= 4; turn += 1) { thread.write('en', () => goodText('en').replace('::: answer', `Turn ${turn} costs 5 euros. [ME-1]\n\n::: answer`)); await thread.next(); }
  assert.equal(thread.step.kind, 'stopped');
  await thread.next({ resume: 3, words: 'No prices.' });
  assert.deepEqual(names(thread.step), ['agent', 3, 'guide-writer']);
  const { counts, worked } = thread.run;
  assert.deepEqual([counts.rounds, counts.uncounted, counts.looks, counts.researcher, counts.idle, counts.tries], [{ en: 0, nl: 0 }, 0, 0, 0, 0, 0]);
  assert.ok(worked < 3_600_000);
});

test('a run that was given up is over: its theme is free and nothing starts it again', async () => {
  const thread = await at(3);
  await thread.next({ giveUp: 'Never mind.' });
  assert.equal(thread.step.kind, 'over');
  assert.equal((await thread.next({ wake: true })).kind, 'over');
  assert.equal((await thread.next({ resume: 3, words: 'x' })).kind, 'over');
  assert.equal(thread.run.state, 'given up');
});

test('an order without its words is refused', async () => {
  const thread = await at(3);
  for (const options of [{ stop: '' }, { giveUp: '' }, { resume: 3, words: '' }, { resume: 12, words: 'x' }, { resume: 0, words: 'x' }]) assert.equal((await thread.next(options)).kind, 'wrong', JSON.stringify(options));
  assert.equal(thread.run.state, 'open');
});

// ── After the merge ─────────────────────────────────────────────────────────

test('in a trial every command that is printed goes to the branch that stands in the place of main', async () => {
  const thread = new Thread();
  thread.repo.onto = 'gate-trial';
  const said = async (options) => { await thread.next(options); return thread.step.brief ? `${thread.said}\n${thread.brief}` : thread.said; };
  await said();
  thread.plan();
  const all = [await said(), await said({ stop: 'a trial' })].join('\n');
  assert.ok([...all.matchAll(/node tools\/guide\.mjs/g)].length >= 3, all);
  assert.doesNotMatch(all, /(?<!GUIDE_MAIN=gate-trial )node tools\/guide\.mjs/);
});

test('once its article is taken back, next says so in the place of `live`, and while that is under way it names that command', async () => {
  const thread = await at(9);
  thread.merge();
  const { others } = thread.repo;
  thread.repo.others = () => [{ branch: `guide/${BACK}`, files: filesOf({ [`docs/guide/runs/${BACK}.json`]: '{"why":"its page is broken"}' }) }];
  assert.deepEqual(names(await thread.next()), ['command', 11, 'withdraw gold "its page is broken"']);
  assert.match(thread.said, /guide\.mjs withdraw gold "its page is broken"[\s\S]*wake-up[\s\S]*What the readings found/);
  // It has merged, and nobody has seen it on the site yet: then its branch is still here.
  const before = thread.repo.state.main;
  thread.repo.state.main = new Map(Object.entries(backFiles(Object.fromEntries(before), 'its page is broken')));
  assert.deepEqual(names(await thread.next()), ['command', 11, 'withdraw gold "its page is broken"']);
  // A later run brought the article back: the old withdrawal says nothing any more.
  thread.repo.state.main = new Map([...thread.repo.state.main, ...before]);
  assert.deepEqual(names(await thread.next()), ['command', 11, 'live']);
  thread.repo.others = others;
  thread.repo.state.main = new Map(Object.entries(backFiles(Object.fromEntries(before), 'its page is broken')));
  await thread.next({ wake: true });
  assert.equal(thread.step.kind, 'over');
  assert.match(thread.said, /gold was taken back, because its page is broken[\s\S]*wake-up[\s\S]*What the readings found/);
});

test('once its run file stands on main nothing more is written, and next names what to look at and what to tell', async () => {
  const thread = await at(4);
  await thread.round(but('The jeweller of Bram', 'FAIL | no'));
  thread.write('en', (text) => text.replaceAll('The jeweller of Bram', 'The smith of Bram')).report('left: a drawing | no fact');
  await thread.next();
  await thread.round();
  thread.write('nl');
  await thread.next();
  await thread.round();
  thread.build();
  await thread.next();
  thread.look();
  await thread.next();
  thread.merge();
  const before = thread.repo.read(RUN);
  const { length } = thread.repo.commits;
  await thread.next({ wake: true });
  assert.deepEqual(names(thread.step), ['command', 11, 'live']);
  assert.equal(thread.repo.read(RUN), before);
  assert.equal(thread.repo.commits.length, length);
  for (const words of ['https://ring-creator.com/en/guide/which-gold-fits/', 'https://ring-creator.com/nl/gids/welk-goud-past/', 'a drawing']) assert.ok(thread.said.includes(words), words);
  assert.match(thread.said, /delete .*wake-up/i);
  assert.match(thread.said, /English, part 1 of 2: \d+ of \d+ passed; the two wrong lines were found/);
  assert.match(thread.said, /the look: nothing left/);
  assert.doesNotMatch(thread.said, /not noted/);
  // An order comes too late then, and next says so.
  for (const options of [{ stop: 'wait' }, { resume: 3, words: 'Shorter.' }, { giveUp: 'Never mind.' }]) {
    await thread.next(options);
    assert.deepEqual(names(thread.step), ['command', 11, 'live']);
    assert.match(thread.said, /not noted[\s\S]*withdraw/);
    assert.equal(thread.repo.read(RUN), before);
    assert.equal(thread.repo.commits.length, length);
  }
});
