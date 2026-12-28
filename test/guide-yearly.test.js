// The yearly check of the Ring guide (docs/design/ring-guide.md, section 20): the route of a recheck, from the sources
// that `next` opens itself to the gate. Two live articles rest on one theme, and share a fact.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readArticle } from '../tools/guide/article.mjs';
import { checkCommand } from '../tools/guide/commands.mjs';
import { due } from '../tools/guide/due.mjs';
import { factsInUse, tooMuch } from '../tools/guide/recheck.mjs';
import { statusCommand } from '../tools/guide/status.mjs';
import { articleFiles, fact, factFile, filesOf, goodText, sentence, GUIDE, TODAY } from './helpers/guide.js';
import { at, COLOURS, corrected, factsWith, FIGURES, LIVE, mainWith, MONDAY, numbers, ON, outdated, putRight, Recheck, repaired, RUN, silverWith } from './helpers/guide-recheck.js';
import { FACTS, webOf } from './helpers/guide-run.js';
import { backFiles, changeText, liveTheme, withFact } from './helpers/guide-whole.js';

// ── What is asked of the sources ────────────────────────────────────────────

test('what stands there word for word gets a new date without an agent, and the run goes to the gate', async () => {
  const run = new Recheck();
  await run.next();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual([...run.facts.values()].map((each) => each.read), Array(9).fill(MONDAY));
  assert.deepEqual([...run.web.asked].sort(), [...numbers(1, 8).map(at), FIGURES].sort(), 'each source once');
  for (const id of ['gold', 'silver']) for (const name of ['en.md', 'nl.md', 'check.json']) assert.equal(run.read(`docs/guide/${id}/${name}`), LIVE[`docs/guide/${id}/${name}`]);
  assert.deepEqual(run.gate(), []);
  // The date on a page is that of the source that was read longest ago.
  assert.match(run.read('en/guide/gold-rings/index.html'), /27\u00a0September 2027/);
});

test('a source that was read in the last 30 days is not opened again', async () => {
  const main = mainWith({ 'ME-1': { read: '2027-08-28' }, 'ME-2': { read: '2027-08-27' } });
  const run = new Recheck({ main });
  await run.next();
  // 28 August is 30 days before 27 September, and 27 August is 31.
  assert.ok(!run.web.asked.includes(at('ME-1')) && run.web.asked.includes(at('ME-2')));
  assert.deepEqual([run.facts.get('ME-1').read, run.facts.get('ME-2').read], ['2027-08-28', MONDAY]);
});

test('a source that says something else goes to the researcher at once, with the articles that rest on it', async () => {
  const run = new Recheck();
  run.web.other.set(at('ME-4'), 'Something else altogether.');
  await run.next();
  assert.deepEqual(run.what, ['agent', 2, 'guide-researcher', null]);
  assert.match(run.brief, /^- ME-4 · What ME-4 says$/m);
  assert.match(run.brief, /section 20/);
  assert.match(run.brief, /gold/);
  assert.match(run.brief, /silver/);
  assert.doesNotMatch(run.brief, /ME-3 ·/);
  assert.equal(run.facts.get('ME-4').failed, null);
  assert.equal(run.facts.get('ME-3').read, MONDAY, 'the others have their new date');
});

test('a source that does not open gets a Failed, and the second time it counts as gone', async () => {
  const run = new Recheck();
  run.web.down.add(at('ME-2'));
  await run.next();
  assert.deepEqual([run.facts.get('ME-2').failed, run.facts.get('ME-2').read], [MONDAY, TODAY]);
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual(run.gate(), []);

  // The next Monday, seven days later, everything else was read lately.
  const later = (failed) => { const other = new Recheck({ day: '2027-10-04', main: mainWith(Object.fromEntries(numbers(1, 8).map((number) => [number, number === 'ME-2' ? { extra: [`Failed: ${failed}`] } : { read: MONDAY }]))) }); other.web.down.add(at('ME-2')); return other; };
  const second = later(MONDAY);
  await second.next();
  assert.deepEqual(second.what, ['agent', 2, 'guide-researcher', null]);
  assert.match(second.brief, /^- ME-2 · /m);
  // A second try on the same day, or a few days later, says nothing new.
  const early = later('2027-09-29');
  await early.next();
  assert.ok(!early.web.asked.includes(at('ME-2')));
  assert.deepEqual([early.what[2], early.facts.get('ME-2').failed], ['land', '2027-09-29']);
  // And when it opens again, nothing is left of it.
  const back = later(MONDAY);
  back.web.down.clear();
  await back.next();
  assert.deepEqual([back.what[2], back.facts.get('ME-2').failed, back.facts.get('ME-2').read], ['land', null, '2027-10-04']);
});

test('for a fact on which no live article rests nobody looks: the first time a Failed, the second time it falls', async () => {
  const run = new Recheck();
  run.web.other.set(at('ME-8'), 'Something else altogether.');
  run.web.down.add(FIGURES);
  await run.next();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual([run.facts.get('ME-8').failed, run.facts.get('ME-9').failed], [MONDAY, MONDAY]);

  const old = { extra: ['Failed: 2027-09-20'] };
  const again = new Recheck({ main: liveTheme(ON, factsWith({ 'ME-8': old }).map((text) => (text.startsWith('## ME-9') ? `${text}\n- Failed: 2027-09-20` : text))) });
  again.web.other.set(at('ME-8'), 'Something else altogether.');
  again.web.down.add(FIGURES);
  await again.next();
  assert.deepEqual(again.what, ['command', 9, 'land', null]);
  for (const number of ['ME-8', 'ME-9']) assert.deepEqual([again.facts.get(number).dropped?.first, again.facts.get(number).failed], [MONDAY, null], number);
  assert.deepEqual(again.gate(), []);
});

test('when the line is at fault nothing is noted, and the run waits for its wake-up', async () => {
  // All of them are old, and most do not open.
  const run = new Recheck();
  for (const number of numbers(1, 6)) run.web.down.add(at(number));
  run.web.down.add(FIGURES);
  await run.next();
  assert.equal(run.step.kind, 'wake');
  assert.deepEqual([...run.facts.values()].map((each) => each.failed), Array(9).fill(null));
  // Also not that the place where ME-9 was looked for did not open.
  assert.deepEqual(run.facts.get('ME-9').searched.map(({ opened }) => opened), [true]);
  // There was nothing to compare with, and it does not say that there was.
  assert.match(run.said, /no other source that opened lately/);
  run.web.down.clear();
  await run.later(2).next({ wake: true });
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual([...run.facts.values()].map((each) => each.read), Array(9).fill(MONDAY));
});

test('sources that opened lately tell a dead line from dead sources', async () => {
  // A week later only four are left to open, and none of them does.
  const failed = { extra: [`Failed: ${MONDAY}`] };
  const main = mainWith(Object.fromEntries(numbers(1, 8).map((number, index) => [number, index < 4 ? failed : { read: MONDAY }])));
  const run = new Recheck({ main, day: '2027-10-04' });
  for (const number of numbers(1, 4)) run.web.down.add(at(number));
  await run.next();
  assert.deepEqual(run.what, ['agent', 2, 'guide-researcher', null]);
  assert.deepEqual([...run.brief.matchAll(/^- (ME-\d) · /gm)].map((match) => match[1]), numbers(1, 4));

  const cut = new Recheck({ main, day: '2027-10-04' });
  cut.web.down.add('*');
  await cut.next();
  assert.equal(cut.step.kind, 'wake');
  assert.equal(cut.run.failed.length, 0);
});

test('sources of another theme that opened lately tell it too', async () => {
  // Every source of the metals is old, and most of them stay shut. Those of the next theme were read a week ago.
  const lately = (from, to) => factFile(Array.from({ length: to - from + 1 }, (_, index) => fact(`CH-${from + index}`, { read: '2027-09-20' })), 'Choosing and wearing');
  const run = new Recheck({ main: { ...LIVE, 'docs/research/guide/choosing.md': lately(1, 12) } });
  for (const number of numbers(1, 6)) run.web.down.add(at(number));
  await run.next();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual(numbers(1, 6).map((number) => run.facts.get(number).failed), Array(6).fill(MONDAY));
  // As many as were tried themselves, and no more: nine.
  assert.equal(run.web.asked.filter((address) => address.includes('/ch-')).length, 9);
  assert.equal(run.repo.read('docs/research/guide/choosing.md'), lately(1, 12), 'nothing is noted of them');

  const cut = new Recheck({ main: { ...LIVE, 'docs/research/guide/choosing.md': lately(1, 12) } });
  cut.web.down.add('*');
  await cut.next();
  assert.equal(cut.step.kind, 'wake');
  assert.match(cut.said, /neither do others that opened lately/);
});

test('when opening takes long, next says so and goes on in the next call', async () => {
  // Thirty sources of thirty sites, and the time is up after the first few.
  const more = Array.from({ length: 30 }, (_, index) => fact(`ME-${index + 10}`, { link: `https://museum-${index}.example.org/me-${index + 10}` }));
  const run = new Recheck({ main: mainWith({ more }) });
  run.web.isLate = () => run.web.asked.length > 0;
  await run.next();
  assert.deepEqual([run.step.kind, run.step.step], ['command', 2]);
  assert.match(run.said, /`node tools\/guide\.mjs next`/);
  const first = run.web.asked.length;
  assert.ok(first > 0 && first < 39, `${first}`);
  assert.equal([...run.facts.values()].filter((each) => each.read === MONDAY).length, first, 'what was found is noted already');
  run.web.isLate = () => false;
  await run.next();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.equal(run.web.asked.length, 39, 'and none is opened twice');
});

// ── A fact that changed ─────────────────────────────────────────────────────

test('a corrected fact is read again with everything that rests on it, article by article, and only then a writer comes', async () => {
  const run = await corrected();
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold']);
  // In gold the 3rd, 7th, 11th, 15th and 19th line rest on ME-4, and with the two wrong lines nothing else is asked.
  const own = [3, 7, 11, 15, 19].map((n) => sentence('en', n));
  assert.ok(run.asked.includes('the whole') && run.asked.includes('ME-4'));
  for (const line of own) assert.ok(run.asked.some((text) => text.includes(line)), line);
  assert.equal(run.asked.length, 2 + own.length + 1 + 2, 'the whole, the fact, its five lines, its row in the sources, and two that are wrong on purpose');

  await run.round(outdated);
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'gold']);
  for (const words of ['What ME-4 says', 'It is harder than was thought', 'section 20', 'gold']) assert.ok(run.brief.includes(words), words);
  run.write('en', putRight);
  await run.next();
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold']);
  await run.round(outdated);
  // The Dutch lines beside those lost their PASS with them.
  assert.deepEqual(run.what, ['agent', 6, 'guide-checker', 'gold']);
  await run.round(outdated);
  assert.deepEqual(run.what, ['agent', 5, 'guide-writer', 'gold']);
  run.write('nl', putRight);
  await run.next();
  await run.round(outdated);
  // The page says something else than on `main`, so somebody looks at it.
  assert.deepEqual(run.what, ['command', 7, 'shots gold', 'gold']);
  run.shots();
  await run.next();
  assert.deepEqual(run.what, ['agent', 8, 'guide-checker', 'gold']);
  run.look();
  await run.next();
  // And then the same for the other article, whose lines stand as they were.
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'silver']);
  await run.round(() => null);
  assert.deepEqual(run.what, ['agent', 6, 'guide-checker', 'silver']);
  await run.round(() => null);
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual(run.gate(), []);
  assert.equal(run.text('silver', 'en'), LIVE['docs/guide/silver/en.md']);
});

test('a corrected fact that nobody confirmed is opened by the tool, and goes back to the researcher when it is not there', async () => {
  const left = async (fields) => {
    const run = new Recheck();
    run.web.other.set(at('ME-4'), 'Newer words of ME-4 stand in the source now.');
    run.web.down.add('https://example.org/shut');
    await run.next();
    run.repo.write(FACTS, withFact(run.repo.read(FACTS), 'ME-4', fact('ME-4', { read: null, answers: 'gold 4', ...fields })));
    await run.report().next();
    return run;
  };
  // The agent broke off before it ran `confirm`. No writer can do anything about that.
  const good = await left({ words: 'Newer words of ME-4 stand in the source now' });
  assert.deepEqual([good.what, good.facts.get('ME-4').read], [['agent', 4, 'guide-checker', 'gold'], MONDAY]);
  const wrong = await left({ words: 'Words that stand nowhere' });
  assert.deepEqual([wrong.what, wrong.facts.get('ME-4').read], [['agent', 2, 'guide-researcher', null], null]);
  assert.match(wrong.brief, /^- ME-4 · .*\n {2}UNREACHABLE: .*words/m);
  // Also when the new source does not open: a week later there would still be nothing that was read.
  const shut = await left({ link: 'https://example.org/shut' });
  assert.deepEqual([shut.what, shut.facts.get('ME-4').failed], [['agent', 2, 'guide-researcher', null], null]);
  // A Read that the agent left there, or typed, is not of these words, and no reason to pass the fact over.
  const typed = await left({ words: 'Newer words of ME-4 stand in the source now', read: MONDAY });
  assert.deepEqual([typed.what, typed.web.asked.filter((address) => address === at('ME-4')).length], [['agent', 4, 'guide-checker', 'gold'], 2]);
  for (const fields of [{ words: 'Words that stand nowhere' }, { link: 'https://example.org/shut' }]) assert.deepEqual((await left({ ...fields, read: MONDAY })).what, ['agent', 2, 'guide-researcher', null]);
});

/** ME-4 says nothing of the kind any more, and the researcher has another fact for its lines. */
async function replaced(fields = {}, { confirms = true, ...options } = {}) {
  const run = new Recheck(options);
  run.web.other.set(at('ME-4'), 'Something else altogether.');
  await run.next();
  run.repo.write(FACTS, `${withFact(run.repo.read(FACTS), 'ME-4', fact('ME-4', { read: null, extra: ['Dropped: 2027-09-27, the source does not say it any more'] })).trimEnd()}\n\n${fact('ME-10', { read: null, ...fields })}\n`);
  if (confirms) await run.confirm(['ME-10']);
  await run.report().next();
  return run;
}
/** Every line on ME-4 rests on ME-10 now, and so does its row in the sources. */
const onTheOther = (text) => text.replaceAll('[ME-4]', '[ME-10]').replace(/^ME-4: /m, 'ME-10: ').replace('source ME-4 shows', 'source ME-10 shows').replace('bron ME-4 laat', 'bron ME-10 laat');

test('a new fact that is not at its source goes back to the researcher, before a line rests on it', async () => {
  for (const fields of [{ words: 'Words that stand nowhere' }, { link: 'https://example.org/shut' }]) {
    const web = webOf();
    web.down.add('https://example.org/shut');
    const run = await replaced(fields, { confirms: false, web });
    assert.deepEqual(run.what, ['agent', 2, 'guide-researcher', null]);
    assert.match(run.brief, /^- ME-10 · What ME-10 says\n {2}UNREACHABLE: .*\n {2}It is new in this run, and no line rests on it yet/m);
    assert.equal(run.facts.get('ME-10').failed, null);
  }
});

test('the writer hears of a new fact, in every article that it is for', async () => {
  const run = await replaced();
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'gold']);
  const both = [/^- ME-4 fell, because the source does not say it any more\. It said: What ME-4 says$/m, /^- ME-10 is new: What ME-10 says$/m];
  for (const line of both) assert.match(run.brief, line);
  run.write('en', onTheOther);
  await run.next();
  await run.round();
  run.write('nl', onTheOther);
  await run.next();
  await run.round();
  // The page has the same words, but the name of another source stands behind them.
  run.shots();
  await run.next();
  run.look();
  await run.next();
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'silver']);
  for (const line of both) assert.match(run.brief, line);
});

test('a new fact on which no line came to rest falls before the run goes to main', async () => {
  const run = await corrected({}, {});
  run.repo.write(FACTS, `${run.repo.read(FACTS).trimEnd()}\n\n${fact('ME-10', { read: null })}\n`);
  await run.confirm(['ME-10']);
  while (run.step.kind === 'agent') await run.round();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual(run.facts.get('ME-10').dropped, { first: MONDAY, why: 'no line rests on it' });
  assert.deepEqual(run.gate(), []);
  assert.doesNotMatch(run.run.found.join('\n'), /ME-10/);
});

test('the same words at another address: a checker reads what rests on it, and nobody writes or looks', async () => {
  const run = new Recheck();
  run.web.other.set(at('ME-2'), 'This page has moved.');
  run.web.other.set('https://example.org/new/me-2', 'Before it. The words of ME-2 as they stand in the source. Behind it.');
  await run.next();
  await run.correct('ME-2', { link: 'https://example.org/new/me-2', answers: 'gold 2' });
  await run.next();
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold']);
  await run.round();
  assert.deepEqual(run.what, ['agent', 6, 'guide-checker', 'gold']);
  await run.round();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual(run.gate(), []);
});

/**
 * The text of silver after ME-5 fell. Its description rests on it as well, and that is no line that can go: it says something else now, on
 * another fact. A row of a table goes too, and the scale follows what is left.
 */
const without = (text) => text.replace(/^(description: .*) \[ME-5\]$/m, '$1 [ME-6]').replace(/^(ring: .*) \[ME-5\]$/m, '$1 [ME-6]').replace(/^[^:\n]*\. \[ME-5\]\n/gm, '')
  .replace(/^\| .* 150 \[ME-5\] \|\n/m, '').replace('bar 0-200 gold', 'bar 0-40 gold').replace(/^ME-5: .*\n/m, '');

test('a fact without any source falls, and its lines go with it', async () => {
  const run = new Recheck();
  run.web.other.set(at('ME-5'), 'Something else altogether.');
  await run.next();
  await run.correct('ME-5', { extra: ['Dropped: 2027-09-27, no source says it any more'] });
  await run.next();
  // `check` sees by itself that lines rest on a fact that fell: here the writer comes first.
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'silver']);
  assert.match(run.brief, /ME-5 was dropped \(no source says it any more\)/);
  // The description and a sentence of the scene rest on another fact now. They are read, with the text as a whole and two lines that are
  // wrong on purpose. The Dutch text still had the lines that fell while the English one was read: that takes no PASS from the others.
  for (const [language, step] of [['en', 4], ['nl', 6]]) {
    run.write(language, without);
    await run.next();
    assert.deepEqual(run.what, ['agent', step, 'guide-checker', 'silver']);
    assert.equal(run.asked.length, 5, `${language}: ${run.asked.join('\n')}`);
    await run.round();
  }
  run.shots();
  await run.next();
  run.look();
  await run.next();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual(run.gate(), []);
  assert.doesNotMatch(run.text('silver', 'en') + run.text('silver', 'nl'), /ME-5/);
});

test('a line that does not rest on a changed fact stays: the writer hears that from `check`', async () => {
  const run = await corrected();
  await run.round(outdated);
  run.write('en', (text, language) => putRight(text, language).replace(sentence('en', 8), 'Something quite different.'));
  await run.next();
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'gold']);
  assert.match(run.brief, /does not rest on a fact that changed, so it stays as it is on main/);
  // It gets the text of `main` to look at.
  const [, copy] = run.brief.match(/`(\.scratch\/guide\/[^`]*main[^`]*)`/);
  assert.equal(run.read(copy), LIVE['docs/guide/gold/en.md']);
});

/** The first line of gold on ME-3 rests on ME-4 as well. ME-4 was corrected, and the source of ME-3 does not open this Monday, or it did. */
async function beside({ isShut = true } = {}) {
  const both = (language) => goodText(language, { facts: numbers(1, 4), perSection: 3 }).replace(/^([^:\n]*\.) \[ME-3\]$/m, '$1 [ME-3, ME-4]');
  const web = webOf();
  if (isShut) web.down.add(at('ME-3'));
  return corrected({}, { web, main: liveTheme({ ...ON, gold: { on: numbers(1, 4), en: both('en'), nl: both('nl') } }, factsWith()) });
}
/** How often an agent has started in this run. */
const startsOf = (run, name) => run.run.steps.filter(({ agent }) => agent === name).length;
const onBoth = ({ text }) => /\[ME-3, ME-4\]$/.test(text);

test('what rests on a source that is shut for the first time is read by the words that its fact has', async () => {
  const run = await beside();
  assert.equal(run.facts.get('ME-3').failed, MONDAY);
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold']);
  assert.match(run.brief, /ME-3 · What ME-3 says\n(?: {6}.*\n)* {6}Failed: 2027-09-27\b.*judge .* by its words/);
  await run.round(({ text }) => (onBoth({ text }) ? null : outdated({ text })));
  // Nobody saw the source of ME-3 open, and the reading counts.
  assert.deepEqual(run.run.readings.map(({ counts }) => counts), [true]);
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'gold']);
  assert.ok(!run.run.failed.some(({ id }) => id === 'ME-3'));
});

test('a checker that calls such a line UNREACHABLE sends nobody to look for the source: a fresh one reads it', async () => {
  const run = await beside();
  await run.round((each) => (onBoth(each) ? 'UNREACHABLE | the source of ME-3 does not open' : null));
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold']);
  assert.ok(run.asked.some((text) => onBoth({ text })));
  assert.deepEqual(run.run.steps.filter(({ agent }) => agent === 'guide-researcher').length, 1, 'only for ME-4');
  await run.round();
  assert.deepEqual(run.what, ['agent', 6, 'guide-checker', 'gold']);
});

test('a source that shuts while a checker reads gets its week too, but not when no checker has seen the fact as it is now', async () => {
  const run = await beside({ isShut: false });
  const before = run.web.asked.filter((address) => address === at('ME-4')).length;
  run.web.down.add(at('ME-3'));
  await run.round((each) => (onBoth(each) ? 'UNREACHABLE | the source of ME-3 does not open' : null));
  // The tool has tried it too, and ME-3 has until next Monday. So nobody looks for another source.
  assert.deepEqual([run.facts.get('ME-3').failed, run.facts.get('ME-4').failed], [MONDAY, null]);
  assert.deepEqual([run.what, startsOf(run, 'guide-researcher')], [['agent', 4, 'guide-checker', 'gold'], 1]);
  // ME-4 opened for the checker, so that one could be reached, and nobody opens it again.
  assert.equal(run.web.asked.filter((address) => address === at('ME-4')).length, before + 1);
  assert.ok(!run.asked.includes('ME-4'));
  // What `main` says of ME-3 passed long ago. Only the line on it is asked again, and it is judged by its words.
  assert.match(run.brief, /^\(-\) ME-3 · What ME-3 says\n(?: {6}.*\n)* {6}Failed: 2027-09-27\b/m);
  await run.round();
  assert.deepEqual(run.what, ['agent', 6, 'guide-checker', 'gold']);

  // ME-4 was corrected in this run. When its source shuts, nobody can say that it is right.
  const other = await corrected();
  other.web.down.add(at('ME-4'));
  await other.round(({ text, fact: number }) => (number === 'ME-4' || /\[ME-4\]$|source ME-4 shows/.test(text) ? 'UNREACHABLE | it answers 403' : null));
  assert.deepEqual([other.what, other.facts.get('ME-4').failed], [['agent', 2, 'guide-researcher', null], null]);
  assert.match(other.brief, /^- ME-4 · .*\n {2}UNREACHABLE: it answers 403\. The tool tried it too: /m);
});

test('the next Monday such a source is opened again, although it was read a week ago', async () => {
  const lately = Object.fromEntries(numbers(1, 8).map((number) => [number, { read: MONDAY, ...(number === 'ME-3' ? { extra: [`Failed: ${MONDAY}`] } : {}) }]));
  const later = async (isShut) => {
    const run = new Recheck({ main: mainWith(lately), day: '2027-10-04' });
    if (isShut) run.web.down.add(at('ME-3'));
    await run.next();
    assert.ok(run.web.asked.includes(at('ME-3')) && !run.web.asked.includes(at('ME-2')));
    return run;
  };
  const back = await later(false);
  assert.deepEqual([back.what[2], back.facts.get('ME-3').read, back.facts.get('ME-3').failed], ['land', '2027-10-04', null]);
  assert.deepEqual((await later(true)).what, ['agent', 2, 'guide-researcher', null]);
});

test('a source that a checker could not reach twice has its week when the tool cannot reach it either, and goes to the researcher when it can', async () => {
  for (const isShut of [true, false]) {
    const run = await beside({ isShut: false });
    const refused = (each) => (onBoth(each) || each.fact === 'ME-3' ? 'UNREACHABLE | it answers 403' : null);
    // The first time the tool opens it, and a fresh checker is asked.
    await run.round(refused);
    assert.deepEqual([run.what, run.facts.get('ME-3').failed], [['agent', 4, 'guide-checker', 'gold'], null]);
    // Half an hour later the copy of the page that the tool keeps for a while is cold.
    if (isShut) run.later(0.5).web.down.add(at('ME-3'));
    await run.round(refused);
    assert.deepEqual([run.what, run.facts.get('ME-3').failed], isShut ? [['agent', 4, 'guide-checker', 'gold'], MONDAY] : [['agent', 2, 'guide-researcher', null], null], `${isShut}`);
  }
});

test('no line comes to rest on a fact whose source is shut: nobody could say that it is right', async () => {
  const web = webOf();
  web.down.add(at('ME-3'));
  web.other.set(at('ME-5'), 'Something else altogether.');
  const run = new Recheck({ web });
  await run.next();
  await run.correct('ME-5', { extra: ['Dropped: 2027-09-27, no source says it any more'] });
  await run.next();
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'silver']);
  // Gold rests on ME-3, and silver never did.
  const onto = (number) => (text) => text.replaceAll('[ME-5]', `[${number}]`).replace(/^ME-5: /m, `${number}: `);
  run.write('en', onto('ME-3'));
  const [first, ...more] = checkCommand({ repo: run.repo, what: 'en', now: run.now }).lines;
  assert.match(first, /^docs\/guide\/silver\/en\.md:\d+: .*ME-3.*did not open/);
  assert.ok(more.every((line) => /ME-3.*did not open/.test(line)), more.join('\n'));
  assert.match(run.gate().join('\n'), /silver\/en\.md.*ME-3.*did not open/);
  await run.next();
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'silver']);
  // ME-8 opened this morning.
  run.write('en', onto('ME-8')).write('en', (text) => text.replaceAll('[ME-3]', '[ME-8]').replace(/^ME-3: /m, 'ME-8: '));
  await run.next();
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'silver']);
});

test('an address that somebody changed is opened, also when the source did not open this morning', async () => {
  const web = webOf();
  web.down.add(at('ME-3'));
  web.other.set(at('ME-4'), 'Newer words of ME-4 stand in the source now.');
  const run = new Recheck({ web });
  await run.next();
  // The agent was sent for ME-4. It has changed ME-3 too, and broke off before it ran `confirm` for that one.
  const other = 'https://example.org/other/me-3';
  run.repo.write(FACTS, withFact(run.repo.read(FACTS), 'ME-3', fact('ME-3', { read: null, link: other, answers: 'gold 3', extra: ['Failed: 2027-09-27'] })));
  await run.correct('ME-4', { words: 'Newer words of ME-4 stand in the source now', answers: 'gold 4' });
  await run.next();
  assert.deepEqual(run.web.asked.filter((address) => address === other), [other]);
  assert.deepEqual([run.facts.get('ME-3').read, run.facts.get('ME-3').failed], [MONDAY, null]);
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold']);

  // When that one does not open either it is with the researcher, but for a fact on which no live article rests: that keeps its time, and is opened once.
  const away = async (number) => {
    const shut = webOf();
    for (const address of [at(number), other]) shut.down.add(address);
    shut.other.set(at('ME-4'), 'Newer words of ME-4 stand in the source now.');
    const again = new Recheck({ web: shut });
    await again.next();
    again.repo.write(FACTS, withFact(again.repo.read(FACTS), number, fact(number, { read: null, link: other, extra: ['Failed: 2027-09-27'] })));
    await again.correct('ME-4', { words: 'Newer words of ME-4 stand in the source now', answers: 'gold 4' });
    await again.next();
    assert.deepEqual(again.web.asked.filter((address) => address === other), [other], number);
    return again;
  };
  const needed = await away('ME-3');
  assert.deepEqual(needed.what, ['agent', 2, 'guide-researcher', null]);
  assert.match(needed.brief, /^- ME-3 · What ME-3 says\n {2}UNREACHABLE: https:\/\/example\.org\/other\/me-3 does not open/m);
  const idle = await away('ME-8');
  assert.deepEqual([idle.what, idle.facts.get('ME-8').failed, idle.facts.get('ME-8').dropped], [['agent', 4, 'guide-checker', 'gold'], MONDAY, null]);
});

test('a line of one article is not that of another one, also when both say the same', async () => {
  // Both articles are the same text on the same facts.
  const run = await corrected({}, { main: liveTheme({ gold: { on: numbers(1, 4) }, silver: { on: numbers(1, 4) } }, factsWith()) });
  await run.round(outdated);
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'gold']);
  const [failed] = run.run.failed.filter((item) => item.kind === 'line');
  await run.keep(failed.id, 'The words say so.');
  run.write('en', putRight);
  await run.next();
  await run.round(outdated);
  await run.round(outdated);
  run.write('nl', putRight);
  await run.next();
  await run.round(outdated);
  run.shots();
  await run.next();
  run.look();
  await run.next();
  // Nothing that was found or said of gold is known of silver.
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'silver']);
  assert.doesNotMatch(run.brief, /earlier:/);
  assert.deepEqual(run.run.articles.silver.counts.rounds, { en: 0, nl: 0 });
});

test('on the branch of a yearly check, `check` looks at the facts of the theme and at what may change in its texts', async () => {
  const run = await corrected();
  const check = (what) => { const { ok, lines } = checkCommand({ repo: run.repo, what, now: run.now }); return ok ? [] : lines; };
  assert.deepEqual(check(), []);
  await run.round(outdated);
  // The writer has gold in hand: what is wrong in silver is not for this one.
  run.write('en', (text) => text.replace(sentence('en', 8), 'Something quite different.'));
  run.repo.write('docs/guide/silver/en.md', run.text('silver', 'en').replace(sentence('en', 9), 'Something else.'));
  const own = check('en');
  assert.equal(own.length, 1, own.join('\n'));
  assert.match(own[0], /^docs\/guide\/gold\/en\.md:\d+: .*does not rest on a fact that changed/);
  assert.deepEqual(check('nl'), []);
  // The researcher looks at the facts alone.
  run.repo.write(FACTS, run.read(FACTS).replace('- Holds for: everywhere\n', ''));
  assert.match(check('facts').join('\n'), /^docs\/research\/guide\/metals\.md:\d+: ME-1 has no "Holds for"/);
  // Between two steps it is for all of them.
  const idle = new Recheck();
  idle.repo.write('docs/guide/silver/en.md', idle.text('silver', 'en').replace(sentence('en', 9), 'Something else.'));
  assert.match(checkCommand({ repo: idle.repo, now: idle.now }).lines.join('\n'), /^docs\/guide\/silver\/en\.md/m);
});

test('a theme has one run at a time', async () => {
  const other = { branch: 'guide/copper', files: { 'docs/guide/runs/copper.json': JSON.stringify({ run: 'copper', state: 'open', theme: 'metals', steps: [] }) } };
  const run = new Recheck({ others: [other] });
  await run.next();
  assert.equal(run.step.kind, 'stopped');
  assert.match(run.said, /the run copper \(open\) has the theme metals, and a theme has one run at a time/);
  assert.deepEqual(run.web.asked, []);
});

// ── A doubt ─────────────────────────────────────────────────────────────────

/** Somebody wrote ME-10 while ME-4, on which both articles rest, was not theirs to change. */
const DOUBT = { 'ME-4': { answers: 'gold 4', extra: ['Doubt: ME-10, a newer book says something else'] }, more: [fact('ME-10', { answers: 'gold 4' })] };

test('both facts of a doubt go to a checker, with the first article that rests on one of them, and then the doubt goes', async () => {
  const run = new Recheck({ main: mainWith(DOUBT) });
  await run.next();
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold']);
  assert.deepEqual(run.asked.filter((each) => /^ME-\d+$/.test(each)).sort(), ['ME-10', 'ME-4']);
  assert.match(run.brief, /Doubt: ME-10, a newer book says something else/);
  await run.round(() => null);
  assert.equal(run.facts.get('ME-4').doubt, null);
  // silver rests on ME-4 too, and nothing it says has changed.
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual(run.gate(), []);
});

test('a doubt does not go with the article that had it in hand: the next one has both facts read', async () => {
  const run = new Recheck({ main: mainWith(DOUBT) });
  await run.next();
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold']);
  // Somebody takes gold back meanwhile. That its check on `main` has a PASS for both says nothing: they had it before the doubt came.
  for (const [path, content] of Object.entries(backFiles(Object.fromEntries(run.repo.state.main)))) run.repo.state.main.set(path, content);
  await run.next();
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'silver']);
  assert.deepEqual(run.asked.filter((each) => /^ME-\d+$/.test(each)).sort(), ['ME-10', 'ME-4']);
  assert.notEqual(run.facts.get('ME-4').doubt, null);
  await run.round(() => null);
  assert.equal(run.facts.get('ME-4').doubt, null);
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
});

test('a doubt waits a week when the source of one of its facts is shut: nobody can judge between the two', async () => {
  const web = webOf();
  web.down.add(at('ME-10'));
  const run = new Recheck({ main: mainWith(DOUBT), web });
  await run.next();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.equal(run.facts.get('ME-10').failed, MONDAY);
  assert.equal(run.facts.get('ME-4').doubt.first, 'ME-10');
  assert.deepEqual(run.gate(), []);
});

test('a doubt waits too when one of the two sources shuts while the checker reads', async () => {
  for (const shut of ['ME-4', 'ME-10']) {
    const run = new Recheck({ main: mainWith(DOUBT) });
    await run.next();
    assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold']);
    run.web.down.add(at(shut));
    await run.round(({ fact: number }) => (number === shut ? 'UNREACHABLE | it answers 403' : null));
    // Both had their PASS before the doubt came. The one that nobody could read has it back.
    assert.deepEqual([run.what, run.facts.get(shut).failed, run.facts.get('ME-4').doubt?.first], [['command', 9, 'land', null], MONDAY, 'ME-10'], shut);
    assert.deepEqual(run.gate(), [], shut);
  }
});

test('who corrects a fact in doubt, or a line on it, hears what the other one says', async () => {
  const run = new Recheck({ main: mainWith(DOUBT) });
  await run.next();
  await run.round(({ fact: number }) => (number === 'ME-4' ? 'FAIL | the newer book is right' : null));
  assert.match(run.brief, /^- ME-4 · What ME-4 says\n {2}FAIL: the newer book is right\n {2}It is in doubt \(a newer book says something else\): ME-10 says "What ME-10 says"$/m);
  await run.correct('ME-4', { answers: 'gold 4', extra: ['Dropped: 2027-09-27, the older book is out of date'] });
  await run.next();
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'gold']);
  assert.match(run.brief, /^- ME-4 fell, because the older book is out of date\. It said: What ME-4 says\n {2}It was in doubt, and ME-10 stands: What ME-10 says$/m);
  run.write('en', onTheOther);
  await run.next();
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold']);
  // The same for the newer of the two.
  const newer = new Recheck({ main: mainWith(DOUBT) });
  await newer.next();
  await newer.round(({ fact: number }) => (number === 'ME-10' ? 'FAIL | it says nothing of the kind' : null));
  assert.match(newer.brief, /^- ME-10 · What ME-10 says\n(?: {2}.*\n)*? {2}It is in doubt \(a newer book says something else\): ME-4 says "What ME-4 says"$/m);
});

test('a doubt that an agent takes out comes back, and without a checker of both it does not pass the gate', async () => {
  const run = new Recheck({ main: mainWith({ ...DOUBT, 'ME-4': { ...DOUBT['ME-4'], read: MONDAY } }) });
  run.web.other.set(at('ME-1'), 'Newer words of ME-1 stand in the source now.');
  await run.next();
  assert.deepEqual(run.what, ['agent', 2, 'guide-researcher', null]);
  const undoubted = withFact(run.repo.read(FACTS), 'ME-4', fact('ME-4', { answers: 'gold 4', read: MONDAY }));
  run.repo.write(FACTS, undoubted);
  await run.correct('ME-1', { words: 'Newer words of ME-1 stand in the source now', answers: 'gold 1' });
  await run.next();
  assert.deepEqual(run.facts.get('ME-4').doubt, { first: 'ME-10', why: 'a newer book says something else' });
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold']);
  assert.ok(['ME-4', 'ME-10'].every((number) => run.asked.includes(number)));
  // Taken out behind the back of `next`.
  const gone = new Recheck({ main: mainWith(DOUBT) });
  await gone.next();
  gone.repo.write(FACTS, withFact(gone.repo.read(FACTS), 'ME-4', fact('ME-4', { answers: 'gold 4', read: MONDAY })));
  assert.match(gone.gate().join('\n'), /ME-4 was in doubt.*ME-10.*no checker/);
  // Once both were read the tool itself takes it out, and that passes.
  await run.round();
  assert.equal(run.facts.get('ME-4').doubt, null);
});

test('a doubt under a question that was not found is judged with the article that asked it', async () => {
  // Another run came upon an answer to a question of gold, and was not to change what gold has.
  const lines = factsWith({ more: [fact('ME-10', { answers: 'silver 1' })] }).map((each) => (each.startsWith('## ME-9 ') ? `${each}\n- Doubt: ME-10, there are figures of last year now` : each));
  const run = new Recheck({ main: liveTheme(ON, lines) });
  await run.next();
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold']);
  assert.deepEqual(run.asked.filter((each) => /^ME-\d+$/.test(each)).sort(), ['ME-10', 'ME-9']);
  await run.round(({ fact: number }) => (number === 'ME-9' ? 'FAIL | ME-10 has it' : null));
  // No line rests on it, so nobody has to be sent for it. A later run of gold finds the question without an answer.
  assert.deepEqual([run.what, run.facts.get('ME-9').dropped], [['command', 9, 'land', null], { first: MONDAY, why: 'a checker did not let it stand: ME-10 has it' }]);
  assert.deepEqual(run.gate(), []);
  // And when both of them stand, the doubt is over.
  const both = new Recheck({ main: liveTheme(ON, lines) });
  await both.next();
  await both.round();
  assert.deepEqual([both.what, both.facts.get('ME-9').doubt, both.facts.get('ME-9').dropped], [['command', 9, 'land', null], null, null]);
  assert.deepEqual(both.gate(), []);
});

test('the fact of a doubt that does not stand is corrected or falls, and the doubt goes with it', async () => {
  const older = new Recheck({ main: mainWith(DOUBT) });
  await older.next();
  await older.round(({ fact: number }) => (number === 'ME-4' ? 'FAIL | the newer book is right' : null));
  assert.deepEqual(older.what, ['agent', 2, 'guide-researcher', null], 'the doubt itself is no answer here');
  assert.match(older.brief, /^- ME-4 · [\s\S]*the newer book is right/m);
  older.web.other.set(at('ME-4'), 'Newer words of ME-4 stand in the source now.');
  await older.correct('ME-4', { statement: 'It is harder', words: 'Newer words of ME-4 stand in the source now', answers: 'gold 4', extra: undefined });
  await older.next();
  assert.deepEqual(older.what, ['agent', 4, 'guide-checker', 'gold']);

  const newer = new Recheck({ main: mainWith(DOUBT) });
  await newer.next();
  await newer.round(({ fact: number }) => (number === 'ME-10' ? 'FAIL | it says nothing of the kind' : null));
  assert.match(newer.brief, /^- ME-10 · /m);
  await newer.correct('ME-10', { answers: 'gold 4', extra: ['Dropped: 2027-09-27, the book does not say it'] });
  await newer.next();
  assert.equal(newer.facts.get('ME-4').doubt, null);
  assert.deepEqual(newer.what, ['command', 9, 'land', null], 'ME-4 has its PASS');
  assert.deepEqual(newer.gate(), []);
});

// ── Taking back ─────────────────────────────────────────────────────────────

test('what is too much: a line of the answer that falls, or more than a quarter of the lines', () => {
  const [en, nl] = ['en', 'nl'].map((language) => goodText(language, { facts: numbers(1, 4), perSection: 3 }));
  const view = (changes) => readArticle('gold', filesOf(articleFiles('gold', { en, nl, ...changes })), GUIDE);
  const before = view({});
  assert.equal(tooMuch(before, before), null);
  // The 2nd and the 3rd sentence are the answer.
  assert.equal(tooMuch(before, view({ en: en.replace(sentence('en', 3), 'It says something else.') })), null, 'a line that is corrected still answers');
  assert.match(tooMuch(before, view({ en: en.replace(`${sentence('en', 3)} [ME-4]\n`, '') })), /answer/);
  assert.match(tooMuch(before, view({ nl: nl.replace(`${sentence('nl', 2)} [ME-3]\n`, '') })), /answer/);
  // 33 lines without those of the sources: the title and the description, 2 in the answer, 5 in the scene, 4 headings with 3 lines each,
  // the invitation, two tables with their heads and 3 rows, and a question with its answer. A quarter is 8.25.
  const change = (count, how) => { let text = en; for (let n = 7; n < 7 + count; n += 1) { assert.ok(text.includes(sentence('en', n))); text = how(text, sentence('en', n), n); } return text; };
  const other = (text, line, n) => text.replace(line, `Something else, ${'x'.repeat(n)}.`);
  assert.equal(tooMuch(before, view({ en: change(8, other) })), null);
  assert.match(tooMuch(before, view({ en: change(9, other) })), /quarter/);
  const gone = (text, line) => text.replace(new RegExp(`^${line.replaceAll('.', '\\.')}.*\\n`, 'm'), '');
  assert.match(tooMuch(before, view({ en: change(9, gone) })), /quarter/);
  // Another fact under a line, another row of the sources and another order are no other words.
  assert.equal(tooMuch(before, view({ en: en.replaceAll('[ME-2]', '[ME-3]').replace(/^ME-\d: .*\n/gm, '') })), null);
});

test('an article whose answer falls is taken back at once, and the others go on', async () => {
  const run = new Recheck();
  run.web.other.set(at('ME-4'), 'Something else altogether.');
  await run.next();
  await run.correct('ME-4', { extra: ['Dropped: 2027-09-27, no source says it any more'] });
  await run.next();
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'gold']);
  run.write('en', (text) => text.replace(/^.*\[ME-4\]\n/gm, '').replace(/^ME-4: .*\n/m, ''));
  await run.next();
  assert.equal(run.step.kind, 'command');
  assert.match(run.step.command, /^withdraw gold ".*answer.*"$/);
  assert.equal(run.text('gold', 'en'), LIVE['docs/guide/gold/en.md'], 'its files stand as on main');
  assert.equal(run.read('docs/guide/gold/check.json'), LIVE['docs/guide/gold/check.json']);
  // The withdrawal has begun, in a worktree of its own.
  run.others.push({ branch: 'guide/withdraw-gold-2027-09-27', files: LIVE });
  await run.soon();
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'silver']);
});

test('the run does not go to main before an article that it took back is gone from there', async () => {
  const run = new Recheck();
  run.web.other.set(at('ME-3'), 'Something else altogether.');
  await run.next();
  await run.correct('ME-3', { extra: ['Dropped: 2027-09-27, no source says it any more'] });
  await run.next();
  run.write('en', (text) => text.replace(/^.*\[ME-3\]\n/gm, '').replace(/^ME-3: .*\n/m, ''));
  await run.next();
  const { command } = run.step;
  run.others.push({ branch: 'guide/withdraw-gold-2027-09-27', files: LIVE });
  await run.soon();
  assert.deepEqual([run.step.kind, run.step.command], ['command', command], 'the same command goes on with it');
  assert.match(run.said, /has to be off the site before the rest can merge/);
  assert.match(statusCommand({ repo: run.repo, now: run.now }).lines.join('\n'), /recheck-metals-2027-09-27 · takes gold back/);
  // Now `main` says that it was taken back.
  for (const [path, content] of Object.entries(backFiles(LIVE))) run.repo.state.main.set(path, content);
  await run.next();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual(run.gate(), []);
});

/** The answer of gold fell with ME-3, and the run has just named the command that takes it back. */
async function givenUp() {
  const run = new Recheck();
  for (const number of ['ME-3', 'ME-5']) run.web.other.set(at(number), 'Something else altogether.');
  await run.next();
  for (const number of ['ME-3', 'ME-5']) run.repo.write(FACTS, withFact(run.repo.read(FACTS), number, fact(number, { read: null, extra: ['Dropped: 2027-09-27, no source says it any more'] })));
  await run.report().next();
  run.write('en', (text) => text.replace(/^.*\[ME-3\]\n/gm, '').replace(/^ME-3: .*\n/m, ''));
  await run.next();
  return run;
}
const TAKE = /^withdraw gold "the yearly check recheck-metals-2027-09-27 gave it up: a line of its answer fell in the English text"$/;

test('the command that takes an article back is named again until it is off the site, also while the others go on', async () => {
  const run = await givenUp();
  // The name of the run is in the reason: a year later the same one is another reason.
  assert.match(run.step.command, TAKE);
  // GitHub is at work, and the lead goes on with silver.
  run.others.push({ branch: 'guide/withdraw-gold-2027-09-27', files: LIVE });
  await run.soon();
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'silver']);
  run.write('en', without);
  // Five minutes later the checks can be green, and nobody else brings it to main.
  await run.next();
  assert.match(run.step.command, TAKE);
  assert.match(run.said, /still stands on the site/);
  await run.soon();
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'silver']);
  for (const [path, content] of Object.entries(backFiles(LIVE))) run.repo.state.main.set(path, content);
  await run.next();
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'silver'], 'it is off the site');
});

test('a turn that broke off before the command does not leave the article on the site', async () => {
  const run = await givenUp();
  await run.later(2).next({ wake: true });
  assert.match(run.step.command, TAKE);
});

test('a yearly check that stops says first which article still has to go, and so does `due` as long as it is stopped', async () => {
  const run = await givenUp();
  await run.next({ stop: 'the writer cannot be started' });
  const first = /gold still stands on the site[\s\S]*`node tools\/guide\.mjs withdraw gold "the yearly check recheck-metals-2027-09-27 gave it up: a line of its answer fell in the English text"`/;
  assert.equal(run.step.kind, 'stopped');
  assert.match(run.said, new RegExp(`${first.source}[\\s\\S]*PushNotification`));
  const { kind, lines } = due({ repo: run.repo, now: run.now });
  assert.equal(kind, 'stopped');
  assert.match(lines.join('\n'), first);
  // Once it is off the site there is nothing more to say of it.
  for (const [path, content] of Object.entries(backFiles(LIVE))) run.repo.state.main.set(path, content);
  await run.next();
  assert.equal(run.step.kind, 'stopped');
  assert.doesNotMatch(run.said + due({ repo: run.repo, now: run.now }).lines.join('\n'), /still stands on the site/);
});

test('a yearly check that ends takes its own wake-up away, and not the task of every Monday', async () => {
  const run = await givenUp();
  const stays = /[Dd]elete the wake-up of this run, and let the task of every Monday stay/;
  await run.next({ stop: 'the writer cannot be started' });
  assert.match(run.said, stays);
  assert.doesNotMatch(run.said, /wake-up of this thread/);
  await run.next({ giveUp: 'Leave it.' });
  assert.equal(run.step.kind, 'over');
  assert.match(run.said, stays);
  assert.doesNotMatch(run.said, /wake-up of this thread/);
  assert.match(run.said, /gold still stands on the site/);
});

test('what would stop the run of an article takes that article back', async () => {
  // Three rounds in a row leave something.
  const rounds = await corrected();
  for (let round = 1; round <= 3; round += 1) {
    assert.deepEqual(rounds.what, ['agent', 4, 'guide-checker', 'gold'], `round ${round}`);
    await rounds.round(({ text, fact: number }) => (!number && /\[ME-4\]$/.test(text) ? 'FAIL | it is not so' : null));
    if (round < 3) { rounds.write('en', (text) => changeText(text, 'ME-4', (line) => line.replace(/\.$/, ` ${'indeed'.repeat(round)}.`))); await rounds.next(); }
  }
  assert.match(rounds.step.command, /^withdraw gold ".*three rounds.*"$/);
  assert.equal(rounds.run.state, 'open');

  // The writer does not get it right in four starts.
  const starts = await corrected({ extra: ['Dropped: 2027-09-27, no source says it any more'] });
  for (let start = 1; start <= 4; start += 1) {
    assert.deepEqual(starts.what, ['agent', 3, 'guide-writer', 'gold'], `start ${start}`);
    starts.write('en', (text) => text.replace(/ indeed+\.|(?<=shape)\./, ` indee${'d'.repeat(start)}.`));
    await starts.next();
  }
  assert.match(starts.step.command, /^withdraw gold ".*guide-writer has started 4 times.*"$/);
});

test('what only an article needed that goes off the site is for nobody any more', async () => {
  // ME-2 stands under lines of gold alone, and three rounds in a row no checker lets it stand.
  const until = async (verdict, { shuts = false } = {}) => {
    const run = new Recheck();
    run.web.other.set(at('ME-2'), 'Newer words of ME-2 stand in the source now.');
    const correct = (times) => run.correct('ME-2', { statement: `It says this ${times} times`, words: 'Newer words of ME-2 stand in the source now', answers: 'gold 2' });
    await run.next();
    await correct(1);
    await run.next();
    for (let round = 1; round <= 3; round += 1) {
      assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold'], `round ${round}`);
      if (shuts && round === 3) run.web.down.add(at('ME-2'));
      await run.round(({ text, fact: number }) => (number === 'ME-2' || (shuts && /\[ME-2\]$|source ME-2 shows/.test(text)) ? verdict : null));
      if (run.what[2] === 'guide-researcher') { await correct(round + 1); await run.next(); }
    }
    assert.match(run.step.command, /^withdraw gold ".*three rounds.*"$/);
    for (const [path, content] of Object.entries(backFiles(LIVE))) run.repo.state.main.set(path, content);
    const starts = () => run.run.steps.filter(({ agent }) => agent === 'guide-researcher').length;
    const before = starts();
    await run.next();
    assert.deepEqual([run.what, starts()], [['command', 9, 'land', null], before]);
    assert.deepEqual(run.gate(), []);
    return run;
  };
  // What a checker did not let stand falls at once: nobody will put it right, and nobody may rest on it.
  const wrong = await until('FAIL | it says less');
  assert.deepEqual(wrong.facts.get('ME-2').dropped, { first: MONDAY, why: 'a checker did not let it stand: it says less' });
  assert.match(wrong.run.found.join('\n'), /^ME-2 fell, because a checker did not let it stand: it says less\. It said: What ME-2 says · gold$/m, 'the article that went for it');
  // What was not found gets its day, as any other fact on which no live article rests.
  const shut = await until('UNREACHABLE | it answers 403', { shuts: true });
  assert.deepEqual([shut.facts.get('ME-2').failed, shut.facts.get('ME-2').dropped], [MONDAY, null]);
});

test('a new fact for an article that goes off the site is for nobody either, and a doubt goes with a fact that the tool lets fall', async () => {
  // ME-2 stands under lines of gold alone, and fell. ME-10 came in its place, and three rounds in a row no checker lets it stand.
  const run = new Recheck();
  run.web.other.set(at('ME-2'), 'Something else altogether.');
  await run.next();
  run.repo.write(FACTS, `${withFact(run.repo.read(FACTS), 'ME-2', fact('ME-2', { read: null, extra: ['Dropped: 2027-09-27, the source does not say it any more'] })).trimEnd()}\n\n${fact('ME-10', { read: null })}\n`);
  await run.confirm(['ME-10']);
  await run.report().next();
  run.write('en', (text) => text.replaceAll('[ME-2]', '[ME-10]').replace(/^ME-2: /m, 'ME-10: ').replace('source ME-2 shows', 'source ME-10 shows'));
  await run.next();
  for (let round = 1; round <= 3; round += 1) {
    assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'gold'], `round ${round}`);
    await run.round(({ fact: number }) => (number === 'ME-10' ? 'FAIL | it says less' : null));
    if (round < 3) { await run.correct('ME-10', { statement: `It says this ${round} times` }); await run.next(); }
  }
  assert.match(run.step.command, /^withdraw gold ".*three rounds.*"$/);
  for (const [path, content] of Object.entries(backFiles(LIVE))) run.repo.state.main.set(path, content);
  const before = startsOf(run, 'guide-researcher');
  await run.next();
  assert.deepEqual([run.what, startsOf(run, 'guide-researcher')], [['command', 9, 'land', null], before]);
  assert.deepEqual(run.facts.get('ME-10').dropped, { first: MONDAY, why: 'a checker did not let it stand: it says less' });
  assert.deepEqual(run.gate(), []);

  // ME-2 is in doubt, and only gold rests on it. The newer fact does not stand, and gold goes for that.
  const main = mainWith({ 'ME-2': { answers: 'gold 2', extra: ['Doubt: ME-10, a newer book says something else'] }, more: [fact('ME-10', { answers: 'gold 2' })] });
  const other = new Recheck({ main });
  await other.next();
  for (let round = 1; round <= 3; round += 1) {
    await other.round(({ fact: number }) => (number === 'ME-10' ? 'FAIL | it says less' : null));
    if (round < 3) { await other.correct('ME-10', { statement: `It says this ${round} times`, answers: 'gold 2' }); await other.next(); }
  }
  assert.match(other.step.command, /^withdraw gold /);
  for (const [path, content] of Object.entries(backFiles(main))) other.repo.state.main.set(path, content);
  await other.next();
  assert.deepEqual([other.what, other.facts.get('ME-10').dropped?.first, other.facts.get('ME-2').doubt], [['command', 9, 'land', null], MONDAY, null]);
  assert.deepEqual(other.gate(), []);
});

test('writers who can change nothing take the article back, and one who breaks off does not', async () => {
  /** Two checkers have something against the text as a whole. Nothing in it is a writer's to change, and `keep` is refused by now. */
  const stuck = async () => {
    const run = await corrected();
    const whole = ({ n }) => (n === 0 ? 'FAIL | the opening does not answer the title' : null);
    await run.round(whole);
    assert.ok(run.keep('en:0', 'It is as on main.').ok);
    await run.report().next();
    await run.round(whole);
    assert.match(run.brief, /It failed twice[\s\S]*`keep` is refused/);
    return run;
  };
  const run = await stuck();
  for (let start = 1; start <= 4; start += 1) {
    assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'gold'], `start ${start}`);
    await run.report().next();
    if (run.step.kind === 'wake') await run.later(2).next({ wake: true });
  }
  assert.match(run.step.command, /^withdraw gold ".*guide-writer has started 4 times in a row.*"$/);
  await run.soon();
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'silver'], 'the others go on');

  // Without a report it is the computer that is at fault, or a limit: that says nothing of the text.
  const broken = await stuck();
  for (let call = 0; call < 20 && broken.step.kind !== 'stopped'; call += 1) await (broken.step.kind === 'wake' ? broken.later(2).next({ wake: true }) : broken.next());
  assert.deepEqual([broken.step.kind, broken.run.articles.gold.back], ['stopped', null]);
  assert.match(broken.run.why, /guide-writer was started twice and changed nothing, and three wake-ups/);
});

const SCENE = [{ picture: 'phone-ring.png', who: 'scene', what: 'a label stands outside the picture' }];

test('a fault in the template stops the run', async () => {
  const run = await repaired();
  assert.deepEqual(run.what, ['command', 7, 'shots gold', 'gold']);
  run.shots([{ picture: 'en-laptop.png', who: 'template', what: 'the button is cut off' }]);
  await run.next();
  assert.equal(run.step.kind, 'stopped');
  assert.match(run.said, /the button is cut off/);
  // Also when the scene in those pictures is not right either: that may come from the same fault.
  const both = await repaired();
  await both.shots([...SCENE, { picture: 'en-laptop.png', who: 'template', what: 'the button is cut off' }]).next();
  assert.equal(both.step.kind, 'stopped');
  assert.match(both.run.why, /the button is cut off/);
  assert.deepEqual([both.run.articles.gold.counts.scene, both.run.failed.filter(({ who }) => who === 'scene')], [[], []]);
  await both.next({ resume: 8, words: 'The button is right again.' });
  assert.deepEqual(both.what, ['command', 7, 'shots gold', 'gold']);
  await both.shots().next();
  assert.deepEqual(both.what, ['agent', 8, 'guide-checker', 'gold']);
});

test('a fault in the template does not count among the three looks: no article goes off the site for it', async () => {
  const run = await repaired();
  await run.shots().next();
  for (let look = 1; look <= 2; look += 1) {
    await run.look('FAIL 1 | en-laptop.png | text: the title is cut off').next();
    assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'gold'], `look ${look}`);
    run.keep(run.run.failed.find(({ kind, keep }) => kind === 'look' && !keep).id, 'It is as on main.');
    await run.report().next();
    assert.deepEqual(run.what, ['agent', 8, 'guide-checker', 'gold']);
  }
  await run.look('FAIL 5 | nl-phone.png | template: the button is cut off').next();
  assert.deepEqual([run.step.kind, run.run.articles.gold.back], ['stopped', null]);
  assert.match(run.run.why, /^the template has a fault/);
});

test('a fault that `shots` finds in the scene takes the article back once it is found again: a computer can fail', async () => {
  const run = await repaired();
  await run.shots(SCENE).next();
  assert.deepEqual(run.what, ['command', 7, 'shots gold', 'gold'], 'it is photographed again');
  await run.shots(SCENE).next();
  assert.match(run.step.command, /^withdraw gold ".*scene.*a label stands outside the picture.*"$/);
  // When it is not there the second time, a checker looks.
  const other = await repaired();
  await other.shots(SCENE).next();
  await other.shots().next();
  assert.deepEqual(other.what, ['agent', 8, 'guide-checker', 'gold']);
});

test('a fault that a checker sees in the scene takes the article back once a second one sees it', async () => {
  const seen = async (second) => {
    const run = await repaired();
    await run.shots().next();
    await run.look('FAIL 3 | phone-ring.png | scene: the ring stands upside down').next();
    // Nobody repairs a scene here: the pages are photographed anew, and a fresh checker looks.
    assert.deepEqual(run.what, ['command', 7, 'shots gold', 'gold']);
    await run.shots().next();
    assert.deepEqual(run.what, ['agent', 8, 'guide-checker', 'gold']);
    assert.match(run.brief, /phone-ring\.png: the ring stands upside down/);
    await run.look(...second).next();
    return run;
  };
  assert.match((await seen(['FAIL 3 | phone-ring.png | scene: the ring is upside down'])).step.command, /^withdraw gold ".*scene.*the ring is upside down.*"$/);
  assert.deepEqual((await seen([])).what, ['agent', 4, 'guide-checker', 'silver']);
});

// ── The rest of the route ───────────────────────────────────────────────────

/** In silver a figure of the scene rests on ME-4. It is another one now, in both languages, and the stills are still those of before. */
async function otherFigure() {
  const run = await corrected({}, { main: liveTheme({ silver: ON.silver }, factsWith()) });
  const wrong = ({ text }) => (/^share-14: 58[.,]5 /.test(text) ? 'FAIL | it is 60' : null);
  assert.deepEqual(run.what, ['agent', 4, 'guide-checker', 'silver']);
  await run.round(wrong);
  run.write('en', (text) => text.replace('58.5', '60'));
  await run.next();
  await run.round(wrong);
  // That the Dutch figure is another one than the English a script sees.
  assert.deepEqual(run.what, ['agent', 5, 'guide-writer', 'silver']);
  run.write('nl', (text) => text.replace('58,5', '60'));
  await run.next();
  await run.round(wrong);
  assert.deepEqual(run.what, ['command', 7, 'stills silver', 'silver']);
  return run;
}

test('a scene that does not let `stills` make its pictures twice takes the article back, and a Chrome that does not start waits', async () => {
  const run = await otherFigure();
  await run.refusesStills().next();
  assert.deepEqual(run.what, ['command', 7, 'stills silver', 'silver'], 'once more');
  await run.refusesStills().next();
  assert.match(run.step.command, /^withdraw silver ".*scene.*The scene did not start: it is not there.*"$/);
  // Without a word of `stills` it was not the scene.
  const dead = await otherFigure();
  await dead.next();
  assert.deepEqual(dead.what, ['command', 7, 'stills silver', 'silver']);
  await dead.next();
  assert.equal(dead.step.kind, 'wake');
  assert.equal(dead.run.articles.silver.back, null);
  await dead.later(2).next({ wake: true });
  assert.deepEqual(dead.what, ['command', 7, 'stills silver', 'silver']);
});

test('another figure in the scene asks for new stills before the look', async () => {
  const run = await otherFigure();
  run.stills('other figures');
  await run.next();
  assert.deepEqual(run.what, ['command', 7, 'shots silver', 'silver']);
  run.shots();
  await run.next();
  assert.deepEqual(run.what, ['agent', 8, 'guide-checker', 'silver']);
  run.look();
  await run.next();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual(run.gate(), []);
});


for (const scene of [true, false]) test(`a picture in 3D is made anew once its figure was corrected, in an article ${scene ? 'with' : 'without'} a scene`, async () => {
  const run = await corrected({}, { main: liveTheme({ silver: silverWith({ scene }) }, factsWith()) });
  const wrong = ({ text }) => (/^limit: 37[.,]5 /.test(text) ? 'FAIL | it is 40' : null);
  await run.round(wrong);
  run.write('en', (text) => text.replace('37.5', '40'));
  await run.next();
  await run.round(wrong);
  run.write('nl', (text) => text.replace('37,5', '40'));
  await run.next();
  await run.round(wrong);
  assert.deepEqual(run.what, ['command', 7, 'stills silver', 'silver']);
  const before = run.repo.readBytes(COLOURS);
  await run.stills('another figure').next();
  assert.ok(!before.equals(run.repo.readBytes(COLOURS)));
  assert.deepEqual(run.what, ['command', 7, 'shots silver', 'silver']);
  await run.shots().next();
  assert.deepEqual(run.what, ['agent', 8, 'guide-checker', 'silver']);
  assert.match(run.brief, /`colours\.webp`, in 3D: Rings in a row, from paler to darker\.[\s\S]*`limit` = 40/);
  await run.look().next();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual(run.gate(), []);
});

test('a picture in 3D goes with the fact under its names, and its file with it, while the module stays as it is', async () => {
  const run = new Recheck({ main: liveTheme({ silver: silverWith() }, factsWith()) });
  run.web.other.set(at('ME-5'), 'Something else altogether.');
  await run.next();
  await run.correct('ME-5', { extra: ['Dropped: 2027-09-27, no source says it any more'] });
  await run.next();
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'silver']);
  // Its figure rests on ME-4, which stands: it goes along all the same.
  const gone = (text) => without(text.replace(/::: picture\nfile: [\s\S]*?\n:::\n\n/, ''));
  run.write('en', gone);
  await run.next();
  await run.round();
  run.write('nl', gone);
  await run.next();
  await run.round();
  assert.deepEqual(run.what, ['command', 7, 'stills silver', 'silver']);
  assert.equal(run.repo.exists(COLOURS), false);
  await run.stills('the scene').next();
  await run.shots().next();
  await run.look().next();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  assert.deepEqual(run.gate(), []);
  assert.equal(run.read('guide/scenes/silver.js'), run.repo.main.read('guide/scenes/silver.js'));
});

test('a recheck adds no question: what an agent asks for is kept for the last message', async () => {
  const run = await corrected();
  await run.round(outdated);
  run.write('en', putRight).report('need: How hard is pure gold?');
  await run.next();
  assert.equal(run.read('docs/guide/gold/article.json'), LIVE['docs/guide/gold/article.json']);
  assert.match(run.run.left.at(-1).what, /How hard is pure gold\?/);
});

test('the owner’s words reach the agent of the article in hand', async () => {
  const run = await corrected();
  await run.round(outdated);
  await run.next({ stop: 'the lead does not trust it' });
  assert.equal(run.step.kind, 'stopped');
  await run.next({ resume: 3, words: 'Say it in one sentence.' });
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'gold']);
  assert.match(run.brief, /> Say it in one sentence\./);
});

test('after the merge the run looks at the site, and its last message says what it found', async () => {
  const run = new Recheck();
  run.web.other.set(at('ME-4'), 'Newer words of ME-4 stand in the source now.');
  run.web.down.add(at('ME-7'));
  run.web.other.set(at('ME-8'), 'Something else altogether.');
  await run.next();
  await run.correct('ME-4', { statement: 'It is harder than was thought', words: 'Newer words of ME-4 stand in the source now', answers: 'gold 4' });
  await run.next();
  while (run.step.kind === 'agent') await run.round();
  assert.equal(run.step.command, 'land');
  run.merge();
  await run.next();
  assert.deepEqual([run.step.kind, run.step.command], ['command', 'live']);
  // Eight sources and the one of ME-9, without the two that say something else and the one that does not open.
  assert.match(run.said, /6 facts stand in their sources as they did/);
  assert.match(run.said, /ME-4 was corrected\. It said: What ME-4 says\. It says now: It is harder than was thought · gold, silver/);
  assert.match(run.said, /ME-7 was not found, and is looked for once more next Monday: What ME-7 says · silver/);
  // Nobody looks for ME-8 on purpose: no theme comes up for a fact on which nothing rests.
  assert.match(run.said, /ME-8 was not found\. No live article rests on it, so it is looked for again when this theme has its next turn, and falls when it is not there then either: What ME-8 says/);
  assert.match(run.said, /delete the wake-up of this run/);
  assert.match(run.said, /every Monday/);
  for (const id of ['gold', 'silver']) assert.ok(run.said.includes(`/en/guide/${id}-rings/`));
  // From then on nothing is written, whatever is asked.
  const before = run.read(run.runPath);
  await run.next({ stop: 'wait' });
  assert.match(run.said, /not noted/);
  assert.equal(run.read(run.runPath), before);
});

test('the last message names the articles of every fact that is another one, and every article that went off the site', async () => {
  // ME-3 stands under lines of gold alone, one of them in its answer. ME-10 comes in the place of ME-5.
  const run = new Recheck();
  for (const number of ['ME-3', 'ME-5']) run.web.other.set(at(number), 'Something else altogether.');
  await run.next();
  const fell = (source, number) => withFact(source, number, fact(number, { read: null, extra: ['Dropped: 2027-09-27, the source does not say it any more'] }));
  run.repo.write(FACTS, `${fell(fell(run.repo.read(FACTS), 'ME-3'), 'ME-5').trimEnd()}\n\n${fact('ME-10', { read: null })}\n`);
  await run.confirm(['ME-10']);
  await run.report().next();
  assert.deepEqual(run.what, ['agent', 3, 'guide-writer', 'gold']);
  run.write('en', (text) => text.replace(/^.*\[ME-3\]\n/gm, '').replace(/^ME-3: .*\n/m, ''));
  await run.next();
  assert.match(run.step.command, /^withdraw gold ".*a line of its answer fell.*"$/);
  for (const [path, content] of Object.entries(backFiles(LIVE, 'a line of its answer fell'))) run.repo.state.main.set(path, content);
  await run.next();
  const onNew = (text) => text.replaceAll('[ME-5]', '[ME-10]').replace(/^ME-5: /m, 'ME-10: ').replace('source ME-5 shows', 'source ME-10 shows').replace('bron ME-5 laat', 'bron ME-10 laat');
  for (const language of ['en', 'nl']) { assert.equal(run.what[3], 'silver'); run.write(language, onNew); await run.next(); await run.round(); }
  await run.shots().next();
  await run.look().next();
  assert.deepEqual(run.what, ['command', 9, 'land', null]);
  run.merge();
  await run.next();
  assert.match(run.said, /^- ME-3 fell, because the source does not say it any more\. It said: What ME-3 says · gold$/m);
  assert.match(run.said, /^- ME-10 is new: What ME-10 says · silver$/m);
  assert.match(run.said, /^- gold was taken back: a line of its answer fell in the English text$/m);

  // `live` found the pages of silver wrong, so that one went after the merge.
  assert.doesNotMatch(run.said, /^- silver was taken back/m);
  for (const [path, content] of Object.entries(backFiles(Object.fromEntries(run.repo.state.main), 'its page was not right on the site', 'silver'))) run.repo.state.main.set(path, content);
  await run.next();
  assert.match(run.said, /^- silver was taken back, because its page was not right on the site$/m);

  // The owner took gold back while the check was at work on it. The check goes on with the others, and says so.
  const other = await corrected();
  assert.deepEqual(other.what, ['agent', 4, 'guide-checker', 'gold']);
  for (const [path, content] of Object.entries(backFiles(LIVE, 'the owner did not like it'))) other.repo.state.main.set(path, content);
  await other.next();
  while (other.step.kind === 'agent') await other.round();
  assert.deepEqual(other.what, ['command', 9, 'land', null]);
  other.merge();
  await other.next();
  assert.match(other.said, /^- gold was taken back, because the owner did not like it$/m);
  assert.match(other.said, /^- ME-4 was corrected\. .* · gold, silver$/m);
});

test('the facts under the lines of an article are in use, in either language, and what was not found is not', () => {
  const local = goodText('nl', { facts: numbers(1, 4), perSection: 3 }).replace('::: questions', '::: local\nIn Nederland geldt dit. [ME-8]\n:::\n\n::: questions');
  const files = filesOf(liveTheme({ gold: { on: numbers(1, 4) }, silver: { on: numbers(4, 7) } }, factsWith()));
  assert.deepEqual([...factsInUse(files, ['gold', 'silver'])].map(([number, ids]) => [number, [...ids]]).sort(), [
    ['ME-1', ['gold']], ['ME-2', ['gold']], ['ME-3', ['gold']], ['ME-4', ['gold', 'silver']], ['ME-5', ['silver']], ['ME-6', ['silver']], ['ME-7', ['silver']]]);
  assert.deepEqual([...factsInUse(files, ['gold'])].map(([number]) => number).sort(), numbers(1, 4));
  const other = filesOf({ 'docs/guide/gold/en.md': goodText('en', { facts: numbers(1, 4), perSection: 3 }), 'docs/guide/gold/nl.md': local });
  assert.deepEqual([...factsInUse(other, ['gold'])].map(([number]) => number).sort(), [...numbers(1, 4), 'ME-8']);
});
