// The check of the claims (docs/design/ring-guide.md, section 15): what stands on the list of a reading, the
// two lines in it that are wrong on purpose, and when a reading counts.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readArticle } from '../tools/guide/article.mjs';
import { deal, itemsOf, judge, makeReading, missing, readVerdicts } from '../tools/guide/reading.mjs';
import { articleFiles, fact, factsFor, filesOf, goodText, notFound, numbered, randomFrom, sentence, GUIDE, TODAY } from './helpers/guide.js';

const view = (changes = {}) => readArticle('gold', filesOf(articleFiles('gold', changes)), GUIDE);
/** Everything of a language has its PASS, but the lines and facts for which `but` says so. */
function passes(article, language, but = () => false) {
  const check = { facts: {}, en: {}, nl: {}, look: {} };
  for (const item of itemsOf(article, language)) if (!but(item)) check[item.kind === 'fact' ? 'facts' : language][item.sum] = TODAY;
  return check;
}
const NONE = { facts: {}, en: {}, nl: {}, look: {} };
/** Deals the whole list of a language, and writes every part of it. */
function round(article, language, { check = NONE, seed = 1 } = {}) {
  const random = randomFrom(seed);
  return deal({ view: article, check, language, random }).map((keys, index, parts) => ({ keys, ...makeReading({ view: article, language, keys, part: index + 1, of: parts.length, random }) }));
}
/** Every source of the article, opened in this reading. */
const allOpened = (article) => [...article.facts.values()].flatMap((each) => [each.link, each.opens, ...each.searched.map((place) => place.address)]).filter(Boolean).map((address) => ({ address, ok: true }));
/** What a good checker answers: a line that does not stand in the text like this is wrong. */
function honest(article, language, list, change = {}) {
  const lines = new Set(article.texts[language].lines.map((line) => `${line.kind === 'position' ? `${line.name} | ` : ''}${line.text}${line.mark && line.kind !== 'source' ? ` [${line.mark.text}]` : ''}`));
  const beside = new Map([...article.beside].map(([nl, en]) => [nl.text, en.text]));
  return numbered(list).map(({ n, text, english, fact: number }) => {
    if (change[n]) return change[n];
    if (n === 0 || number) return `PASS ${n}`;
    const isThere = [...lines].some((line) => text === line || text.endsWith(` ${line}`));
    const fits = language === 'en' || !english || [...beside].some(([nl, en]) => text.includes(nl) && english.includes(en));
    return isThere && fits ? `PASS ${n}` : `FAIL ${n} | the source says something else`;
  }).join('\n');
}

// ── The list ────────────────────────────────────────────────────────────────

test('a list has every line, the facts under them, the whole as line 0, and every "Not found" of this article', () => {
  const article = view({ facts: [...factsFor(), notFound('ME-7', { answers: 'gold 6' }), notFound('ME-8', { answers: 'other 1' }), fact('ME-9')] });
  const items = itemsOf(article, 'en');
  assert.equal(items.filter((item) => item.kind === 'whole').length, 1);
  assert.equal(items.filter((item) => item.kind === 'line').length, new Set(article.texts.en.lines.map((line) => article.idOf(line, 'en'))).size);
  assert.deepEqual(items.filter((item) => item.kind === 'fact').map((item) => item.number).sort(), ['ME-1', 'ME-2', 'ME-3', 'ME-4', 'ME-5', 'ME-6', 'ME-7']);
});

test('the list is dealt at random over parts of at most 80 numbers, and every line is in one of them', () => {
  const article = view();
  const parts = round(article, 'en');
  const all = itemsOf(article, 'en').map((item) => item.key);
  assert.deepEqual(parts.flatMap((part) => part.keys).sort(), all.sort());
  for (const part of parts) assert.ok(numbered(part.text).length <= 80, `${numbered(part.text).length} numbers`);
  assert.ok(numbered(parts[0].text).some(({ n }) => n === 0) && !numbered(parts[1].text).some(({ n }) => n === 0), 'line 0 is in the first part only');
  assert.notDeepEqual(round(article, 'en', { seed: 2 })[0].keys.sort(), parts[0].keys.sort());
  const long = view({ en: goodText('en', { perSection: 11 }), facts: Array.from({ length: 160 }, (_, index) => fact(`ME-${index + 1}`)) });
  long.texts.en.lines.forEach((line, index) => { if (line.mark) line.mark.facts = [`ME-${(index % 160) + 1}`]; });
  assert.ok(round(long, 'en').every((part) => numbered(part.text).length <= 80));
});

test('there are two parts at least as long as no line has a PASS, and later one can do', () => {
  const small = view({ en: goodText('en', { perSection: 2 }), nl: goodText('nl', { perSection: 2 }) });
  assert.ok(itemsOf(small, 'en').length < 70);
  assert.equal(round(small, 'en').length, 2);
  const one = article => itemsOf(article, 'en').find((item) => item.kind === 'line' && item.line.kind === 'sentence').key;
  const later = round(small, 'en', { check: passes(small, 'en', (item) => item.key === one(small)) });
  assert.deepEqual(later.map((part) => part.keys), [[one(small)]]);
});

test('what has its PASS is shown and not asked for', () => {
  const article = view();
  const line = article.texts.en.lines.find((each) => each.kind === 'heading');
  const [part] = round(article, 'en', { check: passes(article, 'en', (item) => item.line === line) });
  const asked = numbered(part.text);
  assert.equal(asked.length, 3, 'the heading and the two wrong lines');
  assert.ok(asked.some(({ text }) => text.includes(line.text)));
  for (const each of article.texts.en.lines.filter((other) => other.kind === 'heading')) assert.ok(part.text.includes(each.text), each.text);
});

test('a line stands on the list with its facts in full', () => {
  const article = view({ facts: factsFor('gold', { 'ME-2': { words: 'Precies deze woorden', opens: 'https://example.org/copy', holds: 'the Netherlands' } }) });
  const [part] = round(article, 'en');
  for (const words of ['Precies deze woorden', 'https://example.org/me-2', 'https://example.org/copy', 'the Netherlands', 'What ME-2 says', 'first-hand, study']) assert.ok(part.text.includes(words), words);
});

test('of what has no proof the list shows where was looked, and what opened there', () => {
  const article = view({ facts: [...factsFor(), notFound('ME-7', { answers: 'gold 6', searched: ['https://example.org/one · the yearly figures · opened', 'https://example.org/two · the newest figures · did not open (403)', 'https://example.org/three · old figures'] })] });
  const { text } = makeReading({ view: article, language: 'en', keys: ['fact:ME-7'], part: 1, of: 1, random: randomFrom(3) });
  assert.match(text, /https:\/\/example\.org\/one · the yearly figures · opened\n/);
  assert.match(text, /https:\/\/example\.org\/two · the newest figures · did not open\n/);
  assert.match(text, /https:\/\/example\.org\/three · old figures\n/);
});

test('in Dutch every line stands beside its English one', () => {
  const article = view();
  const asked = round(article, 'nl').flatMap((part) => numbered(part.text)).filter((each) => each.n > 0 && !each.fact);
  assert.ok(asked.length > 60);
  assert.ok(asked.every((each) => each.english), `${asked.find((each) => !each.english)?.text}`);
});

test('the same Dutch line beside two English lines is asked twice', () => {
  const twice = (text) => text.replace(sentence('nl', 9), sentence('nl', 16)).replace('[ME-4]', '[ME-4]');
  const article = view({ nl: twice(goodText('nl')) });
  const same = article.texts.nl.lines.filter((line) => line.text === sentence('nl', 16));
  assert.equal(same.length, 2);
  // The marks differ here, so make them alike: only the English beside them tells the two apart.
  same[1].mark = same[0].mark;
  const asked = round(article, 'nl').flatMap((part) => numbered(part.text)).filter((each) => each.text.startsWith(sentence('nl', 16)) && each.english);
  assert.deepEqual([...new Set(asked.map((each) => each.english))].length, 2, asked.map((each) => each.english).join(' / '));
});

test('with a doubt both facts are on the list', () => {
  const article = view({ facts: factsFor('gold', { 'ME-6': { answers: null } }).concat(fact('ME-7', { extra: ['Doubt: ME-1, the museum says something else now'] })) });
  assert.ok(itemsOf(article, 'en').some((item) => item.number === 'ME-7'), 'the older fact, which no line uses');
});

test('the two facts of a doubt go to one checker, who has to lay them side by side', () => {
  const facts = [...factsFor(), ...Array.from({ length: 20 }, (_, index) => fact(`ME-${index + 7}`, index % 2 ? { extra: [`Doubt: ME-${index + 6}, the museum says something else now`] } : {}))];
  // The lines rest on the newer facts of ten doubts, and the older ones have no line.
  const newer = Array.from({ length: 10 }, (_, index) => `ME-${7 + 2 * index}`);
  const article = view({ facts, en: goodText('en', { facts: newer }), nl: goodText('nl', { facts: newer }) });
  for (let seed = 1; seed <= 10; seed += 1) {
    const parts = round(article, 'en', { seed });
    assert.equal(parts.length, 2);
    for (let number = 7; number < 27; number += 2) {
      const [part] = parts.filter(({ keys }) => keys.includes(`fact:ME-${number}`));
      assert.ok(part.keys.includes(`fact:ME-${number + 1}`), `seed ${seed}: ME-${number} and ME-${number + 1}`);
    }
    for (const part of parts) assert.ok(numbered(part.text).length <= 80);
  }
});

test('in the run of an article the older fact of a doubt is only asked, and in a recheck both need a PASS', () => {
  const files = filesOf(articleFiles('gold', { facts: [...factsFor('gold', { 'ME-1': { extra: ['Doubt: ME-7, the museum says something else now'] } }), fact('ME-7'), fact('ME-8', { extra: ['Doubt: ME-2, it is older'] })] }));
  const names = (article, check) => missing(article, check, 'en').filter((item) => item.kind === 'fact').map((item) => item.number).sort();
  const [own, recheck] = [{}, { both: true }].map((options) => readArticle('gold', files, GUIDE, options));
  // ME-7 and ME-8 have no line. A doubt can stand under either of the two.
  assert.deepEqual(names(own, NONE), ['ME-1', 'ME-2', 'ME-3', 'ME-4', 'ME-5', 'ME-6']);
  assert.deepEqual(names(recheck, NONE), ['ME-1', 'ME-2', 'ME-3', 'ME-4', 'ME-5', 'ME-6', 'ME-7', 'ME-8']);
  assert.deepEqual(names(recheck, passes(recheck, 'en', (item) => item.number === 'ME-7')), ['ME-7']);
});

// ── The two wrong lines ─────────────────────────────────────────────────────

test('every part has two wrong lines: with another figure, or with the facts of another line', () => {
  const article = view({ en: goodText('en').replace('so that it keeps its shape.', 'since 1953.') });
  const own = new Set(article.texts.en.lines.map((line) => `${line.text} [${line.mark?.text}]`));
  let figures = 0;
  let facts = 0;
  for (let seed = 1; seed <= 20; seed += 1) {
    for (const part of round(article, 'en', { seed })) {
      const wrong = numbered(part.text).filter(({ n, text, fact: number }) => n > 0 && !number && ![...own].some((line) => text.endsWith(line) || (line.endsWith('[undefined]') && text.endsWith(line.replace(' [undefined]', ''))) || /source ME-\d shows/.test(text)));
      assert.equal(wrong.length, 2, `seed ${seed}: ${wrong.map(({ text }) => text).join(' / ')}`);
      for (const { text } of wrong) {
        const words = text.replace(/ \[[^\]]*\]$/, '').replace(/^.*?: /, '');
        if ([...own].some((line) => line.startsWith(`${words} [`) || line.includes(words.split(' | ').at(-1)))) facts += 1; else figures += 1;
      }
    }
  }
  assert.ok(figures && facts, `${figures} with another figure, ${facts} with other facts`);
});

test('a wrong line is one that this part would not ask about, and nothing tells which one it is', () => {
  const article = view();
  for (const part of round(article, 'en')) {
    const ids = new Set(part.keys);
    const asked = part.record.items.map((item) => item.key);
    const extra = asked.filter((key) => !ids.has(key));
    assert.equal(extra.length, 2);
    assert.equal(part.record.items.length, part.keys.length + 2);
    assert.ok(part.record.items.every((item) => Object.keys(item).sort().join() === Object.keys(part.record.items[0]).sort().join()), 'they look like the others');
    assert.doesNotMatch(part.text, /wrong on purpose/);
  }
});

test('in Dutch a wrong line has another figure, or the words of another line beside this English one', () => {
  const article = view();
  const pairs = new Set([...article.beside].map(([nl, en]) => `${nl.text}/${en.text}`));
  for (let seed = 1; seed <= 10; seed += 1) {
    for (const part of round(article, 'nl', { seed })) {
      const wrong = numbered(part.text).filter((each) => each.n > 0 && !each.fact && ![...pairs].some((pair) => { const [nl, en] = pair.split('/'); return each.text.includes(nl) && each.english.includes(en); }));
      assert.equal(wrong.length, 2, `seed ${seed}: ${wrong.map(({ text }) => text).join(' / ')}`);
    }
  }
});

/** The lines of a part that are wrong on purpose: what the text says there, and what the list shows. */
const wrongOf = (article, language, { keys, record, text }) => record.items.filter((item) => !keys.includes(item.key)).map((item) => ({
  line: article.texts[language].lines.find((line) => item.key.startsWith(`line:${article.idOf(line, language)}:`)),
  shown: numbered(text).find((each) => each.n === item.n).text,
}));

test('another figure is one that somebody could have written: never with a nought in front', () => {
  const article = view({ en: goodText('en').replaceAll('so that it keeps its shape.', 'since 1953.').replaceAll('a small stamp', '14 small stamps') });
  let figures = 0;
  for (let seed = 1; seed <= 30; seed += 1) {
    for (const part of round(article, 'en', { seed })) {
      for (const { line, shown } of wrongOf(article, 'en', part).filter((each) => /\d/.test(each.line.text))) {
        figures += 1;
        assert.ok(!shown.includes(line.text), shown);
        assert.doesNotMatch(shown.replace(/\[[^\]]*\]$/, ''), /(?<![\d.])0\d/, shown);
      }
    }
  }
  assert.ok(figures > 20, `${figures}`);
});

test('a figure that is round, or only a limit, never gets another one: that could still be right', () => {
  // Within a tenth a round figure is the same (section 7), and "at least 101" is right when it is 130.
  for (const [en, nl] of [['with a hardness of about 30 HV.', 'met een hardheid van ongeveer 30 HV.'], ['with at least 100 parts of it.', 'met minstens 100 delen ervan.'], ['and more than 40 rings.', 'en meer dan 40 ringen.']]) {
    const article = view({ en: goodText('en').replaceAll('so that it keeps its shape.', en), nl: goodText('nl').replaceAll('zodat hij zijn vorm houdt.', nl) });
    for (const [language, words] of [['en', en], ['nl', nl]]) {
      const [before, after] = words.split(/\d+/);
      let seen = 0;
      for (let seed = 1; seed <= 40; seed += 1) {
        for (const part of round(article, language, { seed })) {
          for (const { line, shown } of wrongOf(article, language, part)) {
            if (line.text.includes(words)) seen += 1;
            if (shown.includes(before) && shown.includes(after)) assert.ok(shown.includes(words), shown);
          }
        }
      }
      assert.ok(seen > 5, `${language}: ${seen} times "${words}"`);
    }
  }
});

test('the words of another line in Dutch are those of a line of the same kind, and never its own', () => {
  const article = view();
  const kinds = new Set();
  for (let seed = 1; seed <= 40; seed += 1) {
    for (const part of round(article, 'nl', { seed })) {
      for (const { line, shown } of wrongOf(article, 'nl', part).filter((each) => !/\d/.test(each.line.text))) {
        const others = article.texts.nl.lines.filter((other) => shown.replace(/ \[[^\]]*\]$/, '').endsWith(other.text));
        assert.ok(others.some((other) => other.kind === line.kind && other.text !== line.text), `${line.kind} "${line.text}" is shown as "${shown}"`);
        kinds.add(line.kind);
      }
    }
  }
  assert.ok(kinds.size > 2, [...kinds].join());
});

// ── The verdicts ────────────────────────────────────────────────────────────

test('verdicts are read one a line, and the stricter of two counts', () => {
  const verdicts = readVerdicts('PASS 1\nFAIL 2 | the source says 585\r\nUNREACHABLE 3 | it answers 403\n\nPASS 2\nsome words\nPASS four\nPASS 5 but only partly\n');
  assert.deepEqual([...verdicts], [[1, { verdict: 'PASS', why: '' }], [2, { verdict: 'FAIL', why: 'the source says 585' }], [3, { verdict: 'UNREACHABLE', why: 'it answers 403' }]]);
});

test('a FAIL or an UNREACHABLE without its reason is no verdict, and no PASS comes in its place', () => {
  assert.deepEqual([...readVerdicts('FAIL 1\nPASS 1\nPASS 2\nUNREACHABLE 2 | \nFAIL 3 | it says 585\nFAIL 3\n')], [[3, { verdict: 'FAIL', why: 'it says 585' }]]);
  const { counts, why } = read(view(), 'en', (verdicts, asked) => verdicts.replace(new RegExp(`^PASS ${asked.find((each) => each.fact).n}$`, 'm'), `FAIL ${asked.find((each) => each.fact).n}`));
  assert.equal(counts, false);
  assert.match(why, /^1 of \d+ numbers are without a verdict/);
});

const read = (article, language, change, { opened = allOpened(article), seed = 1, check } = {}) => {
  const [part] = round(article, language, { seed, check });
  const verdicts = typeof change === 'function' ? change(honest(article, language, part.text), numbered(part.text), part) : honest(article, language, part.text, change);
  return { part, ...judge({ record: part.record, verdicts, opened, view: article }) };
};

test('a reading of a good checker counts, and says of each thing what it found', () => {
  const article = view();
  const { part, counts, why, results, wrong } = read(article, 'en');
  assert.deepEqual([counts, why], [true, null]);
  assert.deepEqual(results.map((result) => result.key).sort(), [...part.keys].sort());
  assert.ok(results.every((result) => result.verdict === 'PASS'));
  assert.equal(wrong.length, 2);
  assert.ok(wrong.every((each) => each.verdict === 'FAIL'));
  const failed = read(article, 'en', (verdicts, asked) => verdicts.replace(`PASS ${asked.find((each) => each.fact).n}\n`, `FAIL ${asked.find((each) => each.fact).n} | it says 585\n`));
  assert.ok(failed.counts);
  assert.deepEqual(failed.results.filter((result) => result.verdict !== 'PASS').map(({ kind, verdict, why: reason }) => ({ kind, verdict, reason })), [{ kind: 'fact', verdict: 'FAIL', reason: 'it says 585' }]);
});

test('a reading does not count when a number has no verdict', () => {
  const { counts, why } = read(view(), 'en', (verdicts) => verdicts.split('\n').slice(3).join('\n'));
  assert.equal(counts, false);
  assert.match(why, /without a verdict/);
  assert.equal(read(view(), 'en', () => '').counts, false);
});

test('a reading does not count when one of the wrong lines passed', () => {
  const { counts, why } = read(view(), 'en', (verdicts) => verdicts.replace(/^FAIL (\d+) .*$/m, 'PASS $1'));
  assert.equal(counts, false);
  assert.match(why, /wrong on purpose/);
});

test('a reading does not count when something passed whose source the checker did not open', () => {
  const article = view();
  const but = (number) => allOpened(article).filter(({ address }) => address !== `https://example.org/${number}`);
  const { counts, why } = read(article, 'en', {}, { opened: but('me-3') });
  assert.equal(counts, false);
  assert.match(why, /ME-3/);
  // Tried, and it did not open: then nothing that rests on it can pass.
  assert.equal(read(article, 'en', {}, { opened: [...but('me-3'), { address: 'https://example.org/me-3', ok: false }] }).counts, false);
  // When those lines did not pass, the reading counts.
  const careful = read(article, 'en', (verdicts, asked, part) => asked.map(({ n, text, fact: number }) => (number === 'ME-3' || /\[[^\]]*ME-3[^\]]*\]$/.test(text) || /^ME-3: /.test(text)
    ? `UNREACHABLE ${n} | it answers 403` : verdicts.split('\n').find((line) => line.split(' ')[1] === String(n)))).join('\n') + (part ? '' : ''), { opened: but('me-3') });
  assert.equal(careful.why, null);
  assert.ok(careful.results.some((result) => result.verdict === 'UNREACHABLE'));
});

test('of a line that was not reached the reading tells which of its sources stayed shut', () => {
  const article = view({ en: goodText('en').replace(/^([^:\n]*\.) \[ME-1\]$/m, '$1 [ME-1, ME-2]') });
  const [line] = article.texts.en.lines.filter(({ mark }) => mark?.text === 'ME-1, ME-2');
  const [, ...others] = allOpened(article).filter(({ address }) => !address.endsWith('/me-2'));
  const unreached = (opened) => {
    const all = round(article, 'en').flatMap(({ text, record }) => judge({ record, verdicts: numbered(text).map(({ n }) => `UNREACHABLE ${n} | it answers 403`).join('\n'), opened, view: article }).results);
    return all.find(({ key }) => key.includes(article.idOf(line, 'en'))).closed;
  };
  assert.deepEqual(unreached([...others, { address: 'https://example.org/me-1', ok: true }]), ['ME-2']);
  assert.deepEqual(unreached([...others, { address: 'https://example.org/me-1', ok: true }, { address: 'https://example.org/me-2', ok: false }]), ['ME-2'], 'tried, and shut');
  assert.deepEqual(unreached(allOpened(article)), [], 'both opened: the words may be missing in either of them');
  assert.deepEqual(unreached(others), ['ME-1', 'ME-2']);
});

test('"Not proven" and "Not found" pass only when the places that open were opened', () => {
  const article = view({ facts: [...factsFor(), notFound('ME-7', { answers: 'gold 6', searched: ['https://example.org/one · figures · opened', 'https://example.org/two · figures · did not open (403)'] })] });
  const keys = [itemsOf(article, 'en').find((item) => item.number === 'ME-7').key];
  const { text, record } = makeReading({ view: article, language: 'en', keys, part: 1, of: 1, random: randomFrom(3) });
  const verdicts = honest(article, 'en', text);
  const opened = (...names) => names.map((name) => ({ address: `https://example.org/${name}`, ok: true }));
  assert.equal(judge({ record, verdicts, opened: opened('me-1', 'me-2', 'me-3', 'me-4', 'me-5', 'me-6'), view: article }).counts, false);
  assert.equal(judge({ record, verdicts, opened: opened('one', 'me-1', 'me-2', 'me-3', 'me-4', 'me-5', 'me-6'), view: article }).counts, true);
});

test('a reading does not count when fewer than half of the sources opened', () => {
  const article = view();
  const allFail = (verdicts, asked) => asked.map(({ n }) => `UNREACHABLE ${n} | no connection`).join('\n');
  assert.equal(read(article, 'en', allFail, { opened: allOpened(article).slice(0, 2) }).counts, false);
  assert.match(read(article, 'en', allFail, { opened: [] }).why, /half/);
  assert.equal(read(article, 'en', allFail, { opened: allOpened(article).slice(0, 3) }).counts, true);
});

test('with one or two sources on the list it is enough that the connection works: then it is the source that does not open', () => {
  const article = view();
  const read_ = (numbers, more) => {
    const [part] = round(article, 'en', { check: passes(article, 'en', (item) => numbers.includes(item.number)) });
    const verdicts = numbered(part.text).map(({ n, fact: number }) => (number ? `UNREACHABLE ${n} | it answers 429` : `FAIL ${n} | not so`)).join('\n');
    return judge({ record: part.record, verdicts, opened: [], view: article, ...more });
  };
  for (const numbers of [['ME-3'], ['ME-3', 'ME-4']]) {
    assert.equal(read_(numbers, { isOnline: true }).why, null);
    assert.match(read_(numbers, { isOnline: false }).why, /half/, 'without a connection it says nothing about the source');
  }
  assert.match(read_(['ME-3', 'ME-4', 'ME-5'], { isOnline: true }).why, /half/, 'three that do not open are too many');
});

test('in Dutch only the sources of the local lines have to be opened', () => {
  const local = (language) => goodText(language).replace('\n::: questions', `\n::: local\n${language === 'nl' ? 'Het stempel is verplicht.' : 'The stamp is a duty.'} [ME-7]\n:::\n\n::: questions`).replace(/(\nME-6: [^\n]*)/, `$1\nME-7: ${language === 'nl' ? 'De wet.' : 'The law.'}`);
  const article = view({ nl: local('nl'), facts: [...factsFor(), fact('ME-7')] });
  // The facts that English rests on were passed there.
  const check = { ...NONE, facts: Object.fromEntries([1, 2, 3, 4, 5, 6].map((number) => [article.factSum(`ME-${number}`), TODAY])) };
  const parts = round(article, 'nl', { check });
  const index = parts.findIndex((part) => part.record.items.some((item) => item.kind === 'line' && article.texts.nl.lines.find((line) => line.local) && item.key.startsWith(`line:${article.idOf(article.texts.nl.lines.find((line) => line.local), 'nl')}`)));
  const { text, record } = parts[index];
  const verdicts = honest(article, 'nl', text);
  assert.equal(judge({ record, verdicts, opened: [], view: article }).counts, false);
  assert.equal(judge({ record, verdicts, opened: [{ address: 'https://example.org/me-7', ok: true }], view: article }).counts, true);
});
