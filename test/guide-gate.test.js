// The gate of the Ring guide (docs/design/ring-guide.md, sections 17, 19 and 25): which change may go to `main`
// without a person, and which not. Every refusal breaks one thing in a change that is good otherwise.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gateCommand } from '../tools/guide/gate.mjs';
import { makeCommand } from '../tools/guide/make.mjs';
import { fact, factFile, factsFor, goodText, memoryRepo, notFound, plan, svg, webp, withPicture, JPEG } from './helpers/guide.js';
import { COMMON, Thread } from './helpers/guide-run.js';
import { changeText, liveFiles, passAll, runFile, SCENE } from './helpers/guide-whole.js';

const NOW = new Date('2026-12-28T12:00:00Z');
const EN = 'docs/guide/gold/en.md';
const NL = 'docs/guide/gold/nl.md';
const PLAN = 'docs/guide/gold/article.json';
const CHECK = 'docs/guide/gold/check.json';
const FACTS = 'docs/research/guide/metals.md';
const PAGE = 'en/guide/which-gold-fits/index.html';

/** What the gate says of everything on this disk, once it is committed. */
const gate = (repo, branch = repo.branch, now = NOW) => { repo.commit(repo.changes(), 'a change'); const { ok, lines } = gateCommand({ repo, branch, now }); return { ok, said: lines.join('\n') }; };
const make = (repo, now = NOW) => { const { ok, lines } = makeCommand({ repo, now }); assert.ok(ok, lines.join('\n')); return repo; };
const json = (repo, path, change) => { const value = JSON.parse(repo.read(path)); change(value); repo.write(path, `${JSON.stringify(value, null, 2)}\n`); };
const text = (repo, path, change) => { const before = repo.read(path); const after = change(before); assert.notEqual(after, before, 'the test changes nothing'); repo.write(path, after); };
const passes = (repo, branch) => { const { ok, said } = gate(repo, branch); assert.ok(ok, said); return said; };
const refuses = (repo, reason, branch) => { const { ok, said } = gate(repo, branch); assert.equal(ok, false, said); assert.match(said, reason); return said; };

/** The files of `main` with the article on it, live and whole. */
const LIVE = liveFiles();
/** A first article: everything of it is new. */
const first = () => memoryRepo({ branch: 'guide/gold', main: COMMON, files: LIVE });
/** A branch on a `main` that has the article. */
const later = (branch, main = LIVE) => memoryRepo({ branch, main });

// ── An article ──────────────────────────────────────────────────────────────

test('a run that came through every step of the route passes, once its pages are made', async () => {
  const thread = await new Thread().upTo(9);
  assert.equal(thread.step.command, 'land');
  assert.match(gate(thread.repo, 'guide/gold', thread.now).said, new RegExp(`${PAGE.replaceAll('/', '\\/')} is not what`));
  make(thread.repo, thread.now);
  const { ok, said } = gate(thread.repo, 'guide/gold', thread.now);
  assert.ok(ok, said);
  assert.match(said, /guide\/gold/);
});

test('a good article passes, and a later run on it with one more question too', () => {
  passes(first());
  const repo = later('guide/gold-2');
  json(repo, PLAN, (article) => article.questions.push('Does it matter for an engraving?'));
  repo.write(FACTS, factFile([...factsFor(), fact('ME-7', { answers: 'gold 7' })]));
  text(repo, EN, (all) => all.replace('::: questions', '## And an engraving\nAn engraver of Alma cuts deeper into gold that is soft. [ME-7]\n\n::: questions').replace('::: sources\n', '::: sources\nME-7: What source ME-7 shows.\n'));
  text(repo, NL, (all) => all.replace('::: questions', '## En een gravure\nEen graveur van Alma snijdt dieper in goud dat zacht is. [ME-7]\n\n::: questions').replace('::: sources\n', '::: sources\nME-7: Wat bron ME-7 laat zien.\n'));
  repo.write('docs/guide/runs/gold-2.json', runFile(repo, 'gold-2'));
  make(passAll(repo));
  passes(repo);
});

test('a file that is not on the list of the branch is refused: a test, a tool, a shared file, a file of the app', () => {
  for (const path of ['test/guide-gate.test.js', 'test/helpers/guide.js', 'tools/guide/limits.mjs', 'tools/guide.mjs', '.github/workflows/guide.yml', '.claude/agents/guide-checker.md', 'docs/design/ring-guide.md',
    'guide/scene.js', 'guide/page.js', 'guide/guide.css', 'docs/guide/guide.json', 'docs/guide/how.en.md', 'index.html', 'core/band.js', 'library/designs.json', 'i18n/en.json', 'package.json', '_headers', 'CLAUDE.md',
    // Of the guide, and not of this article.
    'docs/research/guide/history.md', 'guide/scenes/silver.js', 'guide/pictures/silver/laptop.webp', 'docs/guide/runs/silver.json', 'docs/guide/gold/notes.md', 'guide/pictures/gold/page.html']) {
    const repo = first();
    repo.write(path, `${repo.read(path) ?? ''}\n`);
    refuses(repo, new RegExp(`${path.replaceAll('.', '\\.')} is not on the list of guide/gold`));
  }
  const repo = first();
  repo.remove('library/facts.json');
  refuses(repo, /library\/facts\.json is not on the list of guide\/gold/);
});

test('one change brings one article', () => {
  const repo = first();
  for (const [path, content] of Object.entries(liveFiles({ id: 'silver', article: plan({ theme: 'history', address: { en: 'silver-rings', nl: 'zilveren-ringen' } }) }))) if (/silver/.test(path) && !repo.exists(path)) repo.write(path, content);
  refuses(repo, /docs\/guide\/silver\/article\.json is not on the list of guide\/gold/);
});

test('a file is an ordinary one: no link, no program, no other repository', () => {
  for (const mode of ['120000', '100755', '160000']) {
    const repo = first();
    repo.state.modes.set('guide/scenes/gold.js', mode);
    refuses(repo, /guide\/scenes\/gold\.js is no ordinary file/);
  }
});

test('every line and every fact has its PASS, in both languages, and the text as a whole', () => {
  for (const place of ['facts', 'en', 'nl']) {
    const sums = Object.keys(JSON.parse(LIVE[CHECK])[place]);
    assert.ok(sums.length > 5, place);
    for (const sum of [sums[0], sums.at(-1)]) {
      const repo = first();
      json(repo, CHECK, (check) => { delete check[place][sum]; });
      refuses(repo, place === 'facts' ? /ME-\d has no PASS/ : new RegExp(`docs/guide/gold/${place}\\.md(?::\\d+: ".+"|, the text as a whole,) has no PASS`));
    }
  }
  const repo = first();
  repo.remove(CHECK);
  const said = refuses(repo, /en\.md:\d+: ".+" has no PASS/);
  assert.match(said, /and \d+ more/);
  assert.ok(said.split('\n').length < 40, 'a log that nobody reads to its end says nothing');
});

test('a word that changed after its PASS is refused, also when the pages were made anew', () => {
  for (const [path, from, to] of [[EN, 'keeps its shape', 'loses its shape'], [NL, 'zijn vorm houdt', 'zijn vorm verliest']]) {
    const repo = first();
    text(repo, path, (all) => all.replace(from, to));
    make(repo);
    refuses(repo, new RegExp(`${path.replaceAll('.', '\\.')}:\\d+: ".+" has no PASS`));
  }
  // The words of the source are what a checker read: when these change, the fact and every line on it were read for something else.
  const repo = first();
  text(repo, FACTS, (all) => all.replace('The words of ME-2 as they stand', 'Other words of ME-2 as they stand'));
  json(repo, 'docs/guide/runs/gold.json', (run) => Object.assign(run, JSON.parse(runFile(repo, 'gold'))));
  make(repo);
  refuses(repo, /ME-2 has no PASS/);
});

test('what is made is what the tool of main makes of these sources: no page is edited by hand, and none is left or added', () => {
  const edited = first();
  text(edited, PAGE, (all) => all.replace('</h1>', '!</h1>'));
  refuses(edited, /en\/guide\/which-gold-fits\/index\.html is not what `npm run guide` makes/);
  const missing = first();
  missing.remove('sitemap.xml');
  refuses(missing, /sitemap\.xml is not what `npm run guide` makes/);
  const added = first();
  added.write('en/guide/another/index.html', '<!doctype html>');
  refuses(added, /en\/guide\/another\/index\.html is nothing that `npm run guide` makes/);
});

test('an article that still waits is refused', () => {
  const repo = first();
  json(repo, PLAN, (article) => { article.waits = { 9: 'the owner' }; });
  refuses(repo, /it still waits before step 9 for the owner/);
});

test('the look has its PASS for these texts, this scene, these pictures and this template', () => {
  const without = first();
  json(without, CHECK, (check) => { check.look = {}; });
  refuses(without, /the look has no PASS/);
  // The template is another one since: whoever changes an article looks at it in the template of that day.
  const older = memoryRepo({ branch: 'guide/gold', main: { ...COMMON, 'guide/guide.css': 'body { color: red }' }, files: Object.fromEntries(Object.entries(LIVE).filter(([path]) => path !== 'guide/guide.css')) });
  refuses(older, /the look has no PASS/);
});

test('the stills are of this scene, and of the rings of the app as they are now', () => {
  const scene = first();
  text(scene, 'guide/scenes/gold.js', (all) => `${all}\n// another one`);
  refuses(scene, /the stills are of another scene/);
  const rings = first();
  json(rings, CHECK, (check) => { check.stills.rings = '1:0000000000000000'; });
  refuses(rings, /the stills are older than the rings of the app/);
  const gone = first();
  gone.remove('guide/pictures/gold/phone.webp');
  refuses(gone, /phone\.webp/);
});

test('a price, an address written out and an invisible character are refused, whatever passed', () => {
  const broken = (path, change) => { const repo = first(); text(repo, path, change); return passAll(repo); };
  refuses(broken(EN, (all) => all.replace('keeps its shape. [ME-', 'keeps its shape, for € 800. [ME-')), /an amount of money \("€ 800"\)/);
  refuses(broken(NL, (all) => all.replace('zijn vorm houdt. [ME-', 'zijn vorm houdt, zie www.example.org. [ME-')), /an address is not written out in a text: "www\.example\.org/);
  refuses(broken(FACTS, (all) => all.replace('What ME-3 says', 'What ME-3\u200B says')), /metals\.md:\d+: there is an invisible or direction-changing character in this line \(U\+200B\)/);
  refuses(broken(FACTS, (all) => all.replace('What ME-3 says', 'What ME-3 \u202Esays')), /U\+202E/);
});

test('a live article keeps its address, and none disappears', () => {
  const moved = later('guide/gold-2');
  json(moved, PLAN, (article) => { article.address.en = 'another-address'; article.questions.push('One more?'); });
  refuses(moved, /the article gold has the address which-gold-fits · welk-goud-past on main, and a live address never changes/);
  const gone = later('guide/gold-2');
  gone.remove(PLAN);
  refuses(gone, /the article gold is on main, and here it is gone/);
});

test('the status of an article is live: taking one back has a branch of its own', () => {
  const repo = later('guide/gold-2');
  json(repo, PLAN, (article) => { article.status = 'withdrawn'; });
  repo.write('docs/guide/runs/gold-2.json', runFile(repo, 'gold-2'));
  make(repo);
  refuses(repo, /its status is "withdrawn"/);
});

/** An article with a picture in 3D, with a scene on its page or with a drawing in the place of that. */
function pictured({ scene = true } = {}) {
  const write = (language) => (scene ? withPicture(language) : withPicture(language).replace(/::: scene[\s\S]*?\n:::/, `::: picture\nfile: drawing.svg\nalt: ${language === 'nl' ? 'Een ring van dichtbij' : 'A ring from nearby'}\n:::`));
  const files = liveFiles({ ...(scene ? {} : { article: plan({ scene: undefined }) }), en: write('en'), nl: write('nl'), pictures: { 'guide/pictures/gold/colours.webp': webp(1320, 348), ...(scene ? {} : { 'guide/pictures/gold/drawing.svg': svg(1288, 736) }) } });
  if (!scene) for (const name of ['laptop.webp', 'phone.webp', 'share.jpg']) delete files[`guide/pictures/gold/${name}`];
  return memoryRepo({ branch: 'guide/gold', main: COMMON, files });
}

test('a picture in 3D is a still like the others: it is there, of this module and these figures, and of the rings of the app as they are now', () => {
  for (const scene of [true, false]) {
    const start = () => pictured({ scene });
    passes(make(passAll(start())));
    const gone = start();
    gone.remove('guide/pictures/gold/colours.webp');
    refuses(passAll(gone), /the stills colours\.webp are not there: `stills gold` makes them/);
    /** Everything has its PASS again after a change, but the stills are those of before. */
    const kept = (change) => {
      const repo = start();
      const { stills } = JSON.parse(repo.read(CHECK));
      change(repo);
      passAll(repo);
      json(repo, CHECK, (check) => { check.stills = stills; });
      return make(repo);
    };
    refuses(kept((repo) => { text(repo, EN, (all) => all.replace('limit: 37.5', 'limit: 33.3')); text(repo, NL, (all) => all.replace('limit: 37,5', 'limit: 33,3')); }), /the stills are of another scene, or of other figures or names: `stills gold` makes them anew/);
    refuses(kept((repo) => repo.write('guide/scenes/gold.js', `${SCENE}// another one\n`)), /the stills are of another scene/);
    passes(kept((repo) => { text(repo, EN, (all) => all.replace('What copper does', 'What more copper does')); }));
    // Another file under the name of one that `stills` made: nobody knows what drew it. An earlier version of the tool kept no list of its files.
    const painted = (repo) => repo.write('guide/pictures/gold/colours.webp', Buffer.concat([webp(1320, 348), Buffer.from('painted by hand')]));
    refuses(kept(painted), /guide\/pictures\/gold\/colours\.webp is not the file that `stills gold` made: that makes it anew/);
    const unlisted = kept(painted);
    json(unlisted, CHECK, (check) => { delete check.stills.files; });
    passes(unlisted);
    const older = start();
    json(older, CHECK, (check) => { check.stills.rings = '1:0123456789abcdef'; });
    refuses(older, /the stills are older than the rings of the app/);
    const none = start();
    none.remove('guide/scenes/gold.js');
    refuses(make(passAll(none)), /there is no scene in guide\/scenes\/gold\.js/);
    const heavy = start();
    heavy.write('guide/pictures/gold/colours.webp', Buffer.concat([webp(1320, 348), Buffer.alloc(40_001 - 32)]));
    refuses(make(passAll(heavy)), /guide\/pictures\/gold\/colours\.webp is 41 KB, and at most 40 KB/);
  }
});

test('a drawing has nothing but shapes in it: words, code and other files in it nobody would have checked', () => {
  const drawn = (inside, whole = svg(1288, 736, inside)) => { const repo = pictured({ scene: false }); repo.write('guide/pictures/gold/drawing.svg', whole); return make(passAll(repo)); };
  passes(drawn('<defs><linearGradient id="a"><stop offset="0" stop-color="#fff"/></linearGradient></defs><g fill="url(#a)"><circle cx="5" cy="5" r="4"/><use href="#b"/></g><!-- a ring -->'));
  passes(drawn('', `<?xml version="1.0" encoding="UTF-8"?>\n${svg(1288, 736)}`));
  for (const [inside, what] of [
    ['<text x="1" y="1">18 karat</text>', '<text>'], ['<title>A ring</title>', '<title>'], ['<style>path{fill:red}</style>', '<style>'], ['<script>x</script>', '<script>'], ['<foreignObject/>', '<foreignObject>'],
    ['<image href="data:image/png;base64,AAAA"/>', '<image>'], ['<a href="https://example.org/"><path d="M0 0"/></a>', '<a>'], ['<animate attributeName="x"/>', '<animate>'],
    ['<path d="M0 0" style="fill:red"/>', 'style='], ['<path d="M0 0" onclick="x"/>', 'onclick='], ['<use href="other.svg#a"/>', 'other.svg#a'], ['<use xlink:href="https://example.org/a.svg#a"/>', 'https://example.org/a.svg#a'],
    ['<path d="M0 0" fill="url(https://example.org/a.svg#a)"/>', 'https://example.org/a.svg#a'], ['18 karat', '18 karat'],
  ]) refuses(drawn(inside), new RegExp(`guide/pictures/gold/drawing\\.svg has \`?${what.replace(/[.?()<>]/g, '\\$&')}\`? in it`));
  refuses(drawn('', `<!DOCTYPE svg [<!ENTITY a "18 karat">]>${svg(1288, 736)}`), /drawing\.svg has `<!DOCTYPE` in it/);
});

test('the sizes of section 19 hold: 120 new facts, a scene of 30 KB, stills of 40 KB, four museum pictures of 150 KB', () => {
  const many = (count) => { const repo = first(); repo.write(FACTS, factFile([...factsFor(), ...Array.from({ length: count - 6 }, (_, index) => fact(`ME-${index + 7}`))])); repo.write('docs/guide/runs/gold.json', runFile(repo, 'gold')); return make(repo); };
  passes(many(120));
  refuses(many(121), /there are 121 new facts, and one change brings at most 120/);

  const scene = (size) => { const repo = first(); repo.write('guide/scenes/gold.js', SCENE.padEnd(size, ' ')); return passAll(repo); };
  passes(scene(30_000));
  refuses(scene(30_001), /guide\/scenes\/gold\.js is 31 KB, and at most 30 KB/);

  const still = (size) => { const repo = first(); repo.write('guide/pictures/gold/laptop.webp', Buffer.concat([webp(1320, 744), Buffer.alloc(size - 32)])); return passAll(repo); };
  passes(still(40_000));
  refuses(still(40_001), /guide\/pictures\/gold\/laptop\.webp is 41 KB, and at most 40 KB/);
  const share = (size) => { const repo = first(); repo.write('guide/pictures/gold/share.jpg', Buffer.concat([JPEG, Buffer.alloc(size - JPEG.length)])); return passAll(repo); };
  passes(share(150_000));
  refuses(share(150_001), /guide\/pictures\/gold\/share\.jpg is 151 KB, and at most 150 KB/);

  /** An article of the theme history with so many pictures of a museum, each on the fact of its licence. */
  const museum = (count, size = 1_000) => {
    const numbers = Array.from({ length: count }, (_, index) => `HI-${index + 7}`);
    const picture = (language) => numbers.map((number) => `::: picture\nfile: ${number}.webp\nalt: ${language === 'nl' ? 'Een ring in een vitrine' : 'A ring in a glass case'}\ncredit: ${language === 'nl' ? 'Het museum' : 'The museum'}, CC0 [${number}]\n:::\n`).join('\n');
    const write = (language) => goodText(language, { facts: [1, 2, 3, 4, 5, 6].map((n) => `HI-${n}`) }).replace('::: questions', `${picture(language)}\n::: questions`)
      .replace('::: sources\n', `::: sources\n${numbers.map((number) => `${number}: ${language === 'nl' ? 'Wat bron' : 'What source'} ${number} ${language === 'nl' ? 'laat zien' : 'shows'}.\n`).join('')}`);
    const facts = [...factsFor().map((each) => each.replaceAll('ME-', 'HI-').replaceAll('/me-', '/hi-')), ...numbers.map((number) => fact(number))];
    const files = liveFiles({ article: plan({ theme: 'history' }), theme: 'history', facts, en: write('en'), nl: write('nl'), pictures: Object.fromEntries(numbers.map((number) => [`guide/pictures/gold/${number}.webp`, Buffer.concat([webp(1200, 900), Buffer.alloc(size - 32)])])) });
    return memoryRepo({ branch: 'guide/gold', main: COMMON, files });
  };
  passes(museum(4, 150_000));
  refuses(museum(5), /there are 5 museum pictures in guide\/pictures\/gold\/, and at most 4/);
  refuses(museum(1, 150_001), /guide\/pictures\/gold\/HI-7\.webp is 151 KB, and at most 150 KB/);
});

test('a module that no page loads is held to the same rules: a picture may be made with it, and it stands on the site all the same', () => {
  const drawn = (language) => goodText(language).replace(/::: scene[\s\S]*?\n:::/, `::: picture\nfile: drawing.svg\nalt: ${language === 'nl' ? 'Een ring van dichtbij' : 'A ring from nearby'}\n:::`);
  const files = liveFiles({ article: plan({ scene: undefined }), en: drawn('en'), nl: drawn('nl'), pictures: { 'guide/pictures/gold/drawing.svg': svg(1288, 736) } });
  /** An article with a drawing in the place of a scene, and this module beside it. */
  const without = (module) => {
    const repo = memoryRepo({ branch: 'guide/gold', main: COMMON, files });
    for (const path of ['guide/scenes/gold.js', 'guide/pictures/gold/laptop.webp', 'guide/pictures/gold/phone.webp', 'guide/pictures/gold/share.jpg']) repo.remove(path);
    if (module) repo.write('guide/scenes/gold.js', module);
    return make(passAll(repo));
  };
  passes(without(null));
  passes(without(SCENE));
  refuses(without(SCENE.padEnd(30_001, ' ')), /guide\/scenes\/gold\.js is 31 KB, and at most 30 KB/);
  refuses(without(SCENE.replace('return {', "fetch('/x'); return {")), /guide\/scenes\/gold\.js uses `fetch`/);
});

test('a picture that no page shows is refused: it would stand on the site all the same', () => {
  const repo = first();
  repo.write('guide/pictures/gold/old.webp', webp(100, 100));
  refuses(passAll(repo), /guide\/pictures\/gold\/old\.webp is on no page/);
});

test('the newest main is in the change', () => {
  const repo = first();
  repo.state.main.set('library/x.json', 'somebody else was first');
  refuses(repo, /the newest main is not in it/);
});

test('the run file comes along, of a run that is open and has not merged: by it everyone sees that the article is there', () => {
  const without = first();
  without.remove('docs/guide/runs/gold.json');
  refuses(without, /docs\/guide\/runs\/gold\.json is not in the change/);
  for (const state of ['stopped', 'given up']) {
    const repo = first();
    json(repo, 'docs/guide/runs/gold.json', (run) => { run.state = state; });
    refuses(repo, new RegExp(`the run gold is ${state}`));
  }
  const again = later('guide/gold');
  json(again, PLAN, (article) => article.questions.push('One more?'));
  refuses(again, /the run gold has merged already/);
});

test('an article keeps the fact file that it rests on', () => {
  const repo = later('guide/gold-2');
  json(repo, PLAN, (article) => { article.theme = 'choosing'; article.questions.push('One more?'); });
  repo.write('docs/research/guide/choosing.md', factFile([...factsFor(), fact('ME-7', { answers: 'gold 7' })], 'Choosing and wearing').replaceAll('ME-', 'CH-'));
  for (const path of [EN, NL]) text(repo, path, (all) => all.replaceAll('ME-', 'CH-'));
  text(repo, EN, (all) => all.replace('::: questions', '## And more\nAlma has one more ring. [CH-7]\n\n::: questions').replace('::: sources\n', '::: sources\nCH-7: What source CH-7 shows.\n'));
  text(repo, NL, (all) => all.replace('::: questions', '## En meer\nAlma heeft nog een ring. [CH-7]\n\n::: questions').replace('::: sources\n', '::: sources\nCH-7: Wat bron CH-7 laat zien.\n'));
  repo.write('docs/guide/runs/gold-2.json', JSON.stringify({ ...JSON.parse(runFile(repo, 'gold-2')), theme: 'choosing' }));
  const said = refuses(make(passAll(repo)), /it rests on docs\/research\/guide\/metals\.md on main, and here on docs\/research\/guide\/choosing\.md/);
  assert.equal(said.split('\n').length, 2, said);
});

test('a fact that another live article rests on is not changed, and a Read is the tool\'s own', () => {
  const silver = goodText('en', { facts: ['ME-1', 'ME-2'] });
  const main = { ...LIVE, ...Object.fromEntries(Object.entries(liveFiles({ id: 'silver', article: plan({ address: { en: 'silver-rings', nl: 'zilveren-ringen' }, questions: Array(6).fill('Is it silver?').map((question, index) => `${question} ${index}`) }), en: silver, nl: goodText('nl', { facts: ['ME-1', 'ME-2'] }) })).filter(([path]) => /silver/.test(path))) };
  const shared = later('guide/gold-2', Object.fromEntries(make(memoryRepo({ main })).state.disk));
  text(shared, FACTS, (all) => all.replace('- Holds for: everywhere', '- Holds for: Belgium'));
  refuses(shared, /ME-1 was changed, and the live article silver rests on it/);
  // What was not found for that article was judged for it as well, though no line says so.
  const open = later('guide/gold-2', Object.fromEntries(make(passAll(memoryRepo({ main: { ...main, [FACTS]: `${main[FACTS]}\n${notFound('ME-7', { answers: 'silver 6' })}\n` } }), 'silver')).state.disk));
  text(open, FACTS, (all) => all.replace('how many rings are sold', 'how many rings are lost'));
  refuses(open, /ME-7 was changed, and the live article silver rests on it/);
  const typed = first();
  json(typed, 'docs/guide/runs/gold.json', (run) => { run.confirmed = {}; });
  refuses(typed, /ME-1 has a Read that the tool did not write/);
});

// ── A recheck ───────────────────────────────────────────────────────────────

const RECHECK = 'guide/recheck-metals-2027-09-27';
const RUN = 'docs/guide/runs/recheck-metals-2027-09-27.json';
/** The article with a section of its own on ME-7, as it stands on `main`. */
const withSection = (perSection) => liveFiles({
  facts: [...factsFor(), fact('ME-7')],
  en: goodText('en', { perSection }).replace('::: questions', '## The stamp of the workshop\nA workshop puts its own sign beside it. [ME-7]\nThat sign is registered in a public list. [ME-7]\n\n::: questions').replace('::: sources\n', '::: sources\nME-7: What source ME-7 shows.\n'),
  nl: goodText('nl', { perSection }).replace('::: questions', '## Het stempel van de werkplaats\nEen werkplaats zet er het eigen teken naast. [ME-7]\nDat teken staat in een openbare lijst. [ME-7]\n\n::: questions').replace('::: sources\n', '::: sources\nME-7: Wat bron ME-7 laat zien.\n'),
});
const WITH_SECTION = withSection(10);
/** A recheck of the theme: its fact file changed, and what follows from that. */
function recheck({ facts = (all) => all, en = (all) => all, nl = (all) => all, also = () => {}, main = WITH_SECTION, isWhole = true, theme = 'metals' } = {}) {
  const [branch, file, own] = [RECHECK, RUN, FACTS].map((name) => name.replace('metals', theme));
  const repo = later(branch, main);
  repo.write(own, facts(repo.read(own)));
  repo.write(EN, en(repo.read(EN)));
  repo.write(NL, nl(repo.read(NL)));
  passAll(repo);
  also(repo);
  repo.write(file, runFile(repo, branch.replace('guide/', '')));
  return isWhole ? make(repo) : repo;
}
/** ME-2 says something else now. */
const corrected = (all) => all.replace('The words of ME-2 as they stand in the source', 'Newer words of ME-2 as they stand in the source');
const fallen = (all) => all.replace('## ME-7 · What ME-7 says\n', '## ME-7 · What ME-7 says\n- Dropped: 2026-12-28, the source is gone\n');
const LINE = { en: 'A workshop puts its own sign beside it. [ME-7]\n', nl: 'Een werkplaats zet er het eigen teken naast. [ME-7]\n' };
/** The text without the section on ME-7, and without the line on its source. */
const withoutSection = (all) => all.replace(/## (?:The stamp of the workshop|Het stempel van de werkplaats)\n.*\n.*\n\n/, '').replace(/^ME-7: .*\n/m, '');

test('a recheck may correct a fact and the lines that rest on it', () => {
  passes(recheck({ facts: (all) => all.replaceAll('- Read: 2026-12-28', '- Read: 2026-12-27') }));
  passes(recheck({ facts: corrected }));
  passes(recheck({ facts: corrected, en: (all) => changeText(all, 'ME-2', (line) => line.replace('gold', 'metal')), nl: (all) => changeText(all, 'ME-2', (line) => line.replace('goud', 'metaal')) }));
});

test('in a recheck a line goes with its fact, and a heading with nothing left under it', () => {
  passes(recheck({ facts: fallen, en: withoutSection, nl: withoutSection }));
  // Another fact can carry the line: a new one, or one that was under it already.
  const other = (text) => text.replaceAll('[ME-7]', '[ME-8]').replace('\nME-7: ', '\nME-8: ');
  passes(recheck({ facts: (facts) => `${fallen(facts)}\n${fact('ME-8')}\n`, en: other, nl: other }));
});

test('a recheck changes nothing else in a text', () => {
  const both = (en, nl) => ({ facts: corrected, en, nl });
  // A line on a fact that is as it was.
  const word = (number, from, to) => (all) => changeText(all, number, (line, index) => (index ? line : line.replace(from, to)));
  refuses(recheck(both(word('ME-3', 'ring', 'band'), word('ME-3', 'ring', 'band'))), /en\.md:\d+: ".+" does not rest on a fact that changed/);
  // A line more, also on the fact that changed.
  const more = (language) => (all) => all.replace(LINE[language], `${LINE[language]}${language === 'nl' ? 'Alma vindt dat mooi.' : 'Alma likes that.'} [ME-2]\n`);
  refuses(recheck(both(more('en'), more('nl'))), /en\.md:\d+: "Alma likes that\." is new/);
  // A heading in other words, one more, and one that has something under it.
  refuses(recheck(both((all) => all.replace('## The stamp of the workshop', '## The sign of the workshop'), (all) => all)), /en\.md:\d+: "The stamp of the workshop" does not rest on a fact that changed/);
  refuses(recheck({ isWhole: false, facts: fallen, en: (all) => all.replace(LINE.en, '').replace(/^That sign.*\n/m, '').replace('ME-7: What source ME-7 shows.\n', ''), nl: (all) => all.replace(LINE.nl, '').replace(/^Dat teken.*\n/m, '').replace('ME-7: Wat bron ME-7 laat zien.\n', '') }),
    /there is nothing under the heading "The stamp of the workshop"/);
  const without = (heading) => (all) => all.replace(heading, '');
  refuses(recheck(both(without('## The stamp of the workshop\n'), without('## Het stempel van de werkplaats\n'))), /the heading "The stamp of the workshop" is gone, and something still stood under it/);
  // Two lines that changed places.
  const turned = (language, second) => (all) => all.replace(`${LINE[language]}${second}`, `${second}${LINE[language]}`);
  refuses(recheck(both(turned('en', 'That sign is registered in a public list. [ME-7]\n'), turned('nl', 'Dat teken staat in een openbare lijst. [ME-7]\n'))), /does not rest on a fact that changed/);
});

test('in a recheck a line without a mark goes with its paragraph, and stays where the paragraph does', () => {
  const beside = { en: 'Ask for it.', nl: 'Vraag ernaar.' };
  const own = (language, all) => all.replace(LINE[language], `${LINE[language]}${beside[language]}\n\n`);
  const main = liveFiles({ facts: [...factsFor(), fact('ME-7'), fact('ME-8', { link: 'https://example.org/list' })], en: own('en', WITH_SECTION[EN]).replaceAll('public list. [ME-7]', 'public list. [ME-8]').replace('ME-7: What', 'ME-8: What source ME-8 shows.\nME-7: What'), nl: own('nl', WITH_SECTION[NL]).replaceAll('openbare lijst. [ME-7]', 'openbare lijst. [ME-8]').replace('ME-7: Wat', 'ME-8: Wat bron ME-8 laat zien.\nME-7: Wat') });
  const source = /^ME-7: .*\n/m;
  const without = (language, ...words) => (all) => words.reduce((text, each) => text.replace(each, ''), all.replace(source, ''));
  // Its paragraph was the line on ME-7 and this one, so both go. The other paragraph of the section stays, and its heading.
  passes(recheck({ main, facts: fallen, en: without('en', LINE.en, `${beside.en}\n\n`), nl: without('nl', LINE.nl, `${beside.nl}\n\n`) }));
  // Nothing on it fell: then it stays.
  refuses(recheck({ main, facts: corrected, en: (all) => all.replace(`${beside.en}\n`, ''), nl: (all) => all.replace(`${beside.nl}\n`, '') }), /"Ask for it\." does not rest on a fact that changed/);
  // The line on ME-7 only says something else now. The one beside it does not change along with it.
  refuses(recheck({ main, facts: (all) => all.replace('The words of ME-7', 'Newer words of ME-7'), en: (all) => all.replace('its own sign', 'its sign').replace(beside.en, 'Look for it.'), nl: (all) => all.replace('het eigen teken', 'het teken').replace(beside.nl, 'Kijk ernaar.') }), /"Ask for it\." does not rest on a fact that changed/);
});

/** The article with these paragraphs under a heading of their own, in both languages, and a line in the sources for each of these facts. `unused` are facts of the file that no line rests on. */
const withParagraphs = (paragraphs, numbers = ['ME-7', 'ME-8'], unused = [], pictures = {}) => {
  const under = (language) => (all) => all.replace('::: questions', `## ${language === 'nl' ? 'Het stempel' : 'The stamp'}\n${paragraphs[language]}\n\n::: questions`)
    .replace('::: sources\n', `::: sources\n${numbers.map((number) => `${number}: ${language === 'nl' ? `Wat bron ${number} laat zien` : `What source ${number} shows`}.\n`).join('')}`);
  return liveFiles({ facts: [...factsFor(), ...[...numbers, ...unused].map((number) => fact(number))], en: under('en')(goodText('en')), nl: under('nl')(goodText('nl')), pictures });
};
/** Takes the row of ME-7 out of the sources, and these words out of the text, or puts others in their place. */
const cut = (...changes) => (all) => changes.reduce((text, [from, to = '']) => { assert.ok(text.includes(from), from); return text.replace(from, to); }, all.replace(/^ME-7: .*\n/m, ''));

test('in a recheck a paragraph that falls takes its lines without a mark along, also beside a line that was corrected', () => {
  const main = withParagraphs({
    en: 'A workshop puts its own sign beside it. [ME-7] Ask for it.\n\nAlma reads the sign on the list. [ME-2]',
    nl: 'Een werkplaats zet er het eigen teken naast. [ME-7] Vraag ernaar.\n\nAlma leest het teken op de lijst. [ME-2]',
  }, ['ME-7']);
  const gone = { en: ['A workshop puts its own sign beside it. [ME-7] Ask for it.\n\n'], nl: ['Een werkplaats zet er het eigen teken naast. [ME-7] Vraag ernaar.\n\n'] };
  const both = (all) => fallen(corrected(all));
  passes(recheck({ main, facts: both, en: cut(gone.en, ['Alma reads the sign', 'Alma finds the sign']), nl: cut(gone.nl, ['Alma leest het teken', 'Alma vindt het teken']) }));
  // Another source carries the second one now, so its mark is another one too.
  passes(recheck({ main, facts: (all) => `${both(all)}\n${fact('ME-9')}\n`,
    en: cut(gone.en, ['Alma reads the sign on the list. [ME-2]', 'Alma finds the sign on the list. [ME-9]'], ['::: sources\n', '::: sources\nME-9: What source ME-9 shows.\n']),
    nl: cut(gone.nl, ['Alma leest het teken op de lijst. [ME-2]', 'Alma vindt het teken op de lijst. [ME-9]'], ['::: sources\n', '::: sources\nME-9: Wat bron ME-9 laat zien.\n']) }));
  // What stands in the place of the first line keeps its paragraph, so the line beside it stays.
  refuses(recheck({ main, facts: corrected, en: (all) => all.replace(' Ask for it.', '').replace('its own sign', 'its sign'), nl: (all) => all.replace(' Vraag ernaar.', '').replace('het eigen teken', 'het teken') }), /"Ask for it\." does not rest on a fact that changed/);
});

test('in a recheck an item of a list falls as a paragraph does, with what it says without a mark, and the other items stay', () => {
  const main = withParagraphs({
    en: '- A workshop puts its own sign beside it. [ME-7] Ask for it.\n- That sign is registered in a public list. [ME-8] Alma knows that list.',
    nl: '- Een werkplaats zet er het eigen teken naast. [ME-7] Vraag ernaar.\n- Dat teken staat in een openbare lijst. [ME-8] Alma kent die lijst.',
  });
  passes(recheck({ main, facts: fallen, en: cut(['- A workshop puts its own sign beside it. [ME-7] Ask for it.\n']), nl: cut(['- Een werkplaats zet er het eigen teken naast. [ME-7] Vraag ernaar.\n']) }));
  refuses(recheck({ main, facts: fallen, en: cut(['- A workshop puts its own sign beside it. [ME-7] Ask for it.\n'], [' Alma knows that list.']), nl: cut(['- Een werkplaats zet er het eigen teken naast. [ME-7] Vraag ernaar.\n'], [' Alma kent die lijst.']) }),
    /"Alma knows that list\." does not rest on a fact that changed/);
});

test('in a recheck two paragraphs stay apart when the one between them falls', () => {
  const main = withParagraphs({
    en: 'Alma looks for the sign. [ME-8]\n\nA workshop puts its own sign beside it. [ME-7]\n\nThat sign is registered in a public list. [ME-8]',
    nl: 'Alma zoekt het teken. [ME-8]\n\nEen werkplaats zet er het eigen teken naast. [ME-7]\n\nDat teken staat in een openbare lijst. [ME-8]',
  });
  passes(recheck({ main, facts: fallen, en: cut(['A workshop puts its own sign beside it. [ME-7]\n\n']), nl: cut(['Een werkplaats zet er het eigen teken naast. [ME-7]\n\n']) }));
  refuses(recheck({ main, facts: fallen, en: cut(['\nA workshop puts its own sign beside it. [ME-7]\n\n']), nl: cut(['\nEen werkplaats zet er het eigen teken naast. [ME-7]\n\n']) }),
    /"That sign is registered in a public list\." stands in another paragraph or item than on main/);
});

test('in a recheck a line that was corrected keeps its paragraph too, and is not joined to another one', () => {
  const stamp = { en: ['A workshop puts its own sign beside it. [ME-7]', 'That sign is registered in a public list. [ME-8]'], nl: ['Een werkplaats zet er het eigen teken naast. [ME-7]', 'Dat teken staat in een openbare lijst. [ME-8]'] };
  const newer = (all) => all.replace('The words of ME-7', 'Newer words of ME-7');
  /** The two lines as `main` has them and as the recheck leaves them, with this between them. The first says something else now. */
  const between = (before, after) => recheck({ main: withParagraphs({ en: stamp.en.join(before), nl: stamp.nl.join(before) }), facts: newer,
    en: (all) => all.replace(stamp.en.join(before), stamp.en.join(after).replace('its own sign', 'its sign')), nl: (all) => all.replace(stamp.nl.join(before), stamp.nl.join(after).replace('het eigen teken', 'het teken')) });
  passes(between('\n\n', '\n\n'));
  passes(between(' ', ' '));
  refuses(between('\n\n', ' '), /"That sign is registered in a public list\." stands in another paragraph or item than on main/);
  refuses(between(' ', '\n\n'), /"That sign is registered in a public list\." stands in another paragraph or item than on main/);
});

test('in a recheck a paragraph, a list and a picture stay what they are', () => {
  const parted = (language) => (all) => all.replace(LINE[language], `${LINE[language]}\n`);
  refuses(recheck({ facts: corrected, en: parted('en'), nl: parted('nl') }), /"That sign is registered in a public list\." stands in another paragraph or item than on main/);
  const listed = (all) => all.replace(/^(.*\[ME-7\])$/gm, '- $1');
  refuses(recheck({ facts: corrected, en: listed, nl: listed }), /"A workshop puts its own sign beside it\." does not rest on a fact that changed/);
  // On a fact that changed a sentence may be another one, and no item of a list.
  const changed = (all) => all.replace('The words of ME-7', 'Newer words of ME-7');
  refuses(recheck({ facts: changed, en: listed, nl: listed }), /"A workshop puts its own sign beside it\." is new/);
});

test('in a recheck a table draws as it did, unless a row of it rests on a fact that changed', () => {
  const table = (language, second = 'bar 0-200 gold', figure = '150') => `| ${language === 'nl' ? 'Metaal' : 'Metal'} | HV |\n|---|${second}|\n| ${language === 'nl' ? 'Goud' : 'Gold'} | 130 [ME-7] |\n| ${language === 'nl' ? 'Zilver' : 'Silver'} | ${figure} [ME-8] |`;
  const main = withParagraphs({ en: table('en'), nl: table('nl') });
  const other = (...change) => (language) => (all) => { assert.ok(all.includes(table(language))); return all.replace(table(language), table(language, ...change)); };
  const both = (change, facts) => recheck({ main, facts, en: change('en'), nl: change('nl') });
  const newer = (all) => all.replace('The words of ME-8', 'Newer words of ME-8');
  // A corrected figure lies outside the scale, so the scale follows it.
  passes(both(other('bar 0-300 gold', '250'), newer));
  passes(both(other('bar 0-300 gold', '250'), (all) => newer(corrected(all))));
  refuses(both(other('bar 0-250 gold'), corrected), /the table draws \|---\|bar 0-250 gold\| here and \|---\|bar 0-200 gold\| on main, and none of its rows rests on a fact that changed/);
  refuses(both(other('---'), corrected), /the table draws \|---\|---\| here and \|---\|bar 0-200 gold\| on main/);
  passes(both(other(), corrected));
});

test('in a recheck the reason why 3D has nothing to show stays, unless a row under it rests on a fact that changed', () => {
  const why = { en: 'A sign is as flat as its letters.', nl: 'Een teken is zo plat als zijn letters.' };
  const block = (words) => `::: picture\nnone: ${words}\n:::\n\n`;
  const table = { en: '| Sign | Whose |\n|---|---|\n| A crown | a workshop [ME-7] |\n\n', nl: '| Teken | Van wie |\n|---|---|\n| Een kroon | een werkplaats [ME-7] |\n\n' };
  const main = withParagraphs({ en: `${block(why.en)}${table.en}That sign is registered in a public list. [ME-8]`, nl: `${block(why.nl)}${table.nl}Dat teken staat in een openbare lijst. [ME-8]` });
  const newer = (all) => all.replace('The words of ME-7', 'Newer words of ME-7');
  const both = (change, facts) => recheck({ main, facts, en: change('en'), nl: change('nl') });
  const reworded = (language) => (all) => all.replace(why[language], language === 'nl' ? 'Een teken heeft geen vorm.' : 'A sign has no shape.');
  const without = (language) => (all) => all.replace(block(why[language]), '');
  const more = (language) => (all) => all.replace(block(why[language]), `${block(why[language])}${block(language === 'nl' ? 'Nog iets.' : 'One more.')}`);
  refuses(both(reworded, corrected), /why 3D has nothing to show \("A sign is as flat as its letters\."\) is not there any more, and no row under it rests on a fact that changed/);
  refuses(both(reworded, corrected), /why 3D has nothing to show \("A sign has no shape\."\) is new, and no row under it rests on a fact that changed/);
  refuses(both(without, corrected), /why 3D has nothing to show \("A sign is as flat as its letters\."\) is not there any more/);
  refuses(both(more, corrected), /why 3D has nothing to show \("One more\."\) is new/);
  passes(both(reworded, newer));
  // The table fell with its fact, and the reason along with it.
  passes(both((language) => cut([block(why[language])], [table[language]]), fallen));
  // The section before it has a reason too, and tables on ME-1 and ME-2: it goes by those alone.
  const elsewhere = () => (all) => all.replace('Here it would tell a reader nothing.', 'Here it would say nothing.');
  passes(both(elsewhere, corrected));
  refuses(both(elsewhere, newer), /why 3D has nothing to show \("Here it would tell a reader nothing\."\) is not there any more/);
});

/** An article with a picture in 3D under a heading of its own: its figure and its names rest on ME-7, and its caption on ME-8. */
const COLOURS = {
  en: '::: picture\nfile: colours.webp\nalt: Rings in a row\nlimit: 37.5 [ME-7]\nunder: Much silver | Much copper [ME-7]\ncaption: What copper does to the colour. [ME-8]\n:::\n\n',
  nl: '::: picture\nfile: colours.webp\nalt: Ringen op een rij\nlimit: 37,5 [ME-7]\nunder: Veel zilver | Veel koper [ME-7]\ncaption: Wat koper met de kleur doet. [ME-8]\n:::\n\n',
};
const COLOURS_FILE = 'guide/pictures/gold/colours.webp';
const WITH_COLOURS = withParagraphs({ en: `${COLOURS.en}Alma reads the sign on the list. [ME-2]`, nl: `${COLOURS.nl}Alma leest het teken op de lijst. [ME-2]` }, ['ME-7', 'ME-8'], [], { [COLOURS_FILE]: webp(1320, 348) });
/** The same change to both languages of it. */
const colours = (change, facts, more = {}) => recheck({ main: WITH_COLOURS, facts, en: change('en'), nl: change('nl'), ...more });
const newerWords = (number) => (all) => { assert.ok(all.includes(`The words of ${number} as`)); return all.replace(`The words of ${number} as`, `Newer words of ${number} as`); };

test('in a recheck what is said with a picture in 3D is put right with its fact, and the picture is made anew', () => {
  const figure = (language) => (all) => all.replace(language === 'nl' ? 'limit: 37,5' : 'limit: 37.5', 'limit: 40');
  passes(colours(figure, newerWords('ME-7')));
  refuses(colours(figure, corrected), /en\.md:\d+: "37\.5" does not rest on a fact that changed/);
  // Its fact fell, and another one carries the figure and the names.
  passes(colours(() => (all) => cut()(all).replaceAll('[ME-7]', '[ME-8]'), fallen));
  // The stills are those of before.
  refuses(colours(figure, newerWords('ME-7'), { also: (repo) => json(repo, CHECK, (check) => { check.stills.scene = '1:another'; }) }), /the stills are of another scene, or of other figures or names/);
  // Another picture is no correction.
  const other = () => (all) => all.replace('file: colours.webp', 'file: other.webp');
  refuses(colours(other, newerWords('ME-7'), { isWhole: false }), /is new, and a recheck adds nothing/);
});

test('in a recheck a picture in 3D goes as a whole when a figure or a name of it has nothing to rest on any more', () => {
  const without = (language) => (all) => cut([COLOURS[language]])(all).replace(/^ME-8: .*\n/m, '');
  const away = (repo) => { repo.remove(COLOURS_FILE); passAll(repo); };
  passes(colours(without, fallen, { also: away }));
  refuses(colours(without, fallen), /guide\/pictures\/gold\/colours\.webp is on no page: take it away/);
  // What the caption rests on fell, and the picture is still right: then another caption goes in its place.
  const dropped = (all) => all.replace('## ME-8 · What ME-8 says\n', '## ME-8 · What ME-8 says\n- Dropped: 2026-12-28, the source is gone\n');
  const all = (language) => (text) => text.replace(COLOURS[language], '').replace(/^ME-[78]: .*\n/gm, '');
  refuses(colours(all, dropped, { also: away }), /en\.md:\d+: "37\.5" does not rest on a fact that changed/);
  passes(colours((language) => (text) => text.replace(language === 'nl' ? 'Wat koper met de kleur doet. [ME-8]' : 'What copper does to the colour. [ME-8]', language === 'nl' ? 'Koper maakt het roder. [ME-7]' : 'Copper makes it redder. [ME-7]').replace(/^ME-8: .*\n/m, ''), dropped));
});

test('in a recheck the caption of a picture, and a sentence of the scene, may come to say whose a figure is', () => {
  // The source of the figure is another one now, and that one only repeats it.
  const second = (number) => (all) => { assert.match(all, new RegExp(`^## ${number} · `, 'm')); return newerWords(number)(all).replace(new RegExp(`(## ${number} · [\\s\\S]*?- Strength: )first-hand`), '$1second-hand'); };
  const named = (language) => (all) => all.replace(...(language === 'nl' ? ['Wat koper met de kleur doet. [ME-8]', 'Wat koper volgens de uitgever met de kleur doet. [ME-7, ME-8]'] : ['What copper does to the colour. [ME-8]', 'What copper does to the colour, according to the publisher. [ME-7, ME-8]']));
  refuses(colours(() => (all) => all, second('ME-7'), { isWhole: false }), /ME-7 is second-hand and nothing else backs it\. A figure cannot say whose it is, and its caption does not say it on the same source/);
  passes(colours(named, second('ME-7')));
  // The figure of the scene rests on ME-1, and the sentence of its first position on another fact.
  const [, own] = LIVE[EN].match(/^ring: .* \[(ME-\d)\]$/m);
  assert.notEqual(own, 'ME-1');
  const said = (language) => (all) => changeText(all, own, (line) => (/^ring: /.test(line) ? line.replace(/\.$/, language === 'nl' ? ', volgens de uitgever.' : ', according to the publisher.') : line)).replace(new RegExp(`^(ring: .*) \\[${own}\\]$`, 'm'), `$1 [ME-1, ${own}]`);
  const others = (language) => (all) => all.replace(/^(.*)\. \[ME-1\]$/gm, language === 'nl' ? '$1, volgens de uitgever. [ME-1]' : '$1, according to the publisher. [ME-1]')
    .replace(/^\| (Pure gold|An alloy|Zuiver goud|Een legering) \| (.*) \[ME-1\] \|$/gm, language === 'nl' ? '| $1, volgens de uitgever | $2 [ME-1] |' : '| $1, according to the publisher | $2 [ME-1] |');
  passes(recheck({ main: LIVE, facts: second('ME-1'), en: (all) => said('en')(others('en')(all)), nl: (all) => said('nl')(others('nl')(all)) }));
});

test('in a recheck another source brings its line in the sources, and only a new source does', () => {
  // ME-7 comes from two places by now: the line on it stands on both, and the second has a line of its own.
  const both = (language) => (all) => all.replace(LINE[language], LINE[language].replace('[ME-7]', '[ME-7, ME-8]')).replace('\nME-7: ', `\nME-8: ${language === 'nl' ? 'Wat bron ME-8 laat zien' : 'What source ME-8 shows'}.\nME-7: `);
  passes(recheck({ facts: (all) => `${all.replace('The words of ME-7', 'Newer words of ME-7')}\n${fact('ME-8')}\n`, en: both('en'), nl: both('nl') }));
  const reworded = (all) => all.replace(/^ME-3: .*$/m, (line) => line.replace(/ME-3 (?:shows|laat zien)/, '$&, too'));
  refuses(recheck({ facts: corrected, en: reworded, nl: reworded }), /"What source ME-3 shows\." does not rest on a fact that changed/);
});

test('in a recheck the rows of the sources follow the text: one goes with the last line on its document, and comes with the first', () => {
  const stamp = { en: 'A workshop puts its own sign beside it. [ME-7, ME-8]', nl: 'Een werkplaats zet er het eigen teken naast. [ME-7, ME-8]' };
  const beside = { en: 'Alma reads the sign on the list. [ME-2]', nl: 'Alma leest het teken op de lijst. [ME-2]' };
  const main = withParagraphs({ en: `${stamp.en}\n\n${beside.en}`, nl: `${stamp.nl}\n\n${beside.nl}` });
  // ME-7 fell, and its line with it. That line was the only one on ME-8 as well, whose fact still stands.
  const without = (language) => (all) => cut([`${stamp[language]}\n\n`])(all).replace(/^ME-8: .*\n/m, '');
  passes(recheck({ main, facts: fallen, en: without('en'), nl: without('nl') }));
  // A fact that was in the file already, and that nothing in this text rested on, carries a line now.
  const second = withParagraphs({ en: `${LINE.en}\n${beside.en}`, nl: `${LINE.nl}\n${beside.nl}` }, ['ME-7'], ['ME-9']);
  const newer = (all) => all.replace('The words of ME-7', 'Newer words of ME-7');
  const row = { en: 'ME-9: What source ME-9 shows.\n', nl: 'ME-9: Wat bron ME-9 laat zien.\n' };
  const both = (language) => (all) => all.replace(LINE[language], LINE[language].replace('[ME-7]', '[ME-7, ME-9]')).replace('::: sources\n', `::: sources\n${row[language]}`);
  passes(recheck({ main: second, facts: newer, en: both('en'), nl: both('nl') }));
  // Without a line on it such a row has nothing to say.
  const alone = (language) => (all) => all.replace('::: sources\n', `::: sources\n${row[language]}`);
  refuses(recheck({ main: second, isWhole: false, facts: newer, en: alone('en'), nl: alone('nl') }), /ME-9 has a line in sources, and nothing in the text rests on that document/);
});

test('in a recheck a document keeps its row when the fact that the row was named after gets another source', () => {
  // ME-2 and ME-5 come from one document, and its row carries the number of the first.
  const main = liveFiles({ facts: factsFor('gold', { 'ME-5': { link: 'https://example.org/me-2' } }), ...Object.fromEntries(['en', 'nl'].map((language) => [language, goodText(language).replace(/^ME-5: .*\n/m, '')])) });
  const moved = (all) => all.replace('- Link: https://example.org/me-2\n', '- Link: https://example.org/new-place\n');
  // That row is of the new place now, and the old document needs one under the number of the other fact.
  const row = (language) => (all) => all.replace(/^(ME-2: .*\n)/m, `$1ME-5: ${language === 'nl' ? 'Wat bron ME-5 laat zien' : 'What source ME-5 shows'}.\n`);
  passes(recheck({ main, facts: moved, en: row('en'), nl: row('nl') }));
});

test('in a recheck the value that is marked on a slider moves along with its fact, and another name of a position does not', () => {
  const slide = (text) => text.replace(/^ring: (.*)$/m, '4.5: $1').replace(/^gold: .*\n/m, '');
  const main = liveFiles({ article: plan({ scene: { control: 'slider', min: 2, max: 8, step: 0.1, start: 4.5 } }), en: slide(goodText('en')), nl: slide(goodText('nl')) });
  const [, number] = main[EN].match(/^4\.5: .* \[(ME-\d)\]$/m);
  const newer = (all) => all.replace(`The words of ${number} as`, `Newer words of ${number} as`);
  const at = (value) => (all) => all.replace('4.5: ', `${value}: `);
  passes(recheck({ main, facts: newer, en: at('4.7'), nl: at('4.7') }));
  // Nothing says that it moves when its fact is as it was.
  refuses(recheck({ main, en: at('4.7'), nl: at('4.7') }), /does not rest on a fact that changed/);
  // The keys of a switch are what the module goes by.
  const [, own] = WITH_SECTION[EN].match(/^ring: .* \[(ME-\d)\]$/m);
  const renamed = (all) => all.replace(/^ring: /m, 'band: ');
  refuses(recheck({ facts: (all) => all.replace(`The words of ${own} as`, `Newer words of ${own} as`), en: renamed, nl: renamed }), /is new, and a recheck adds nothing/);
});

test('in a recheck a museum picture goes as a whole when the fact with its licence fell, and otherwise it stays', () => {
  const ofHistory = (all) => all.replaceAll('ME-', 'HI-').replaceAll('/me-', '/hi-');
  const picture = {
    en: '::: picture\nfile: HI-7.webp\nalt: A ring from nearby\ncaption: The ring lies in a museum. [HI-3]\ncredit: The museum of HI-7 [HI-7]\n:::\n\n',
    nl: '::: picture\nfile: HI-7.webp\nalt: Een ring van dichtbij\ncaption: De ring ligt in een museum. [HI-3]\ncredit: Het museum van HI-7 [HI-7]\n:::\n\n',
  };
  const text = (language) => ofHistory(goodText(language)).replace('::: questions', `${picture[language]}::: questions`).replace('::: sources\n', `::: sources\nHI-7: ${language === 'nl' ? 'Wat bron HI-7 laat zien' : 'What source HI-7 shows'}.\n`);
  const main = liveFiles({ theme: 'history', article: plan({ theme: 'history' }), facts: [...factsFor(), fact('ME-7')].map(ofHistory), en: text('en'), nl: text('nl'), pictures: { 'guide/pictures/gold/HI-7.webp': webp(1000, 700) } });
  const without = (language) => (all) => all.replace(picture[language], '').replace(/^HI-7: .*\n/m, '');
  const away = (repo) => { repo.remove('guide/pictures/gold/HI-7.webp'); passAll(repo); };
  const dropped = (number) => (all) => all.replace(`## ${number} · What ${number} says\n`, `## ${number} · What ${number} says\n- Dropped: 2026-12-28, the museum took the page away\n`);
  passes(recheck({ theme: 'history', main, facts: dropped('HI-7'), en: without('en'), nl: without('nl'), also: away }));
  // Its licence stands, and what the caption rests on says something else: that line is corrected, and the picture is no part of it.
  const newer = (all) => all.replace('The words of HI-3 as', 'Newer words of HI-3 as');
  refuses(recheck({ theme: 'history', main, facts: newer, en: without('en'), nl: without('nl'), also: away }), /"The museum of HI-7" does not rest on a fact that changed/);
});

test('a recheck brings no new fact that no line needs, and what it corrected may stay without a line', () => {
  const [file, extra] = [(more) => (all) => `${all}\n${more}\n`, { statement: 'Gold cures a cold' }];
  refuses(recheck({ facts: file(fact('ME-8', extra)) }), /ME-8 is new, and no line rests on it: a recheck brings what a line needs, and nothing more/);
  // One that nobody has found at its source either.
  refuses(recheck({ facts: file(fact('ME-8', { ...extra, read: null })) }), /ME-8 is new, and no line rests on it/);
  passes(recheck({ facts: file(fact('ME-8', { ...extra, extra: ['Dropped: 2026-12-28, no line rests on it'] })) }));
  // ME-8 stood there before, under no line. Whoever rests a line on it has it read first.
  const main = liveFiles({ facts: [...factsFor(), fact('ME-8')] });
  passes(recheck({ main, facts: (all) => all.replace('What ME-8 says', 'Something else about ME-8') }));
});

test('in a recheck a heading goes by what stands under it on the page, whatever the template puts elsewhere in between', () => {
  const stamp = { en: '## The stamp\n', nl: '## Het stempel\n' };
  const rest = { en: 'That sign is registered in a public list. [ME-8]', nl: 'Dat teken staat in een openbare lijst. [ME-8]' };
  const fell = (...more) => (language) => cut([LINE[language]], ...more.map((each) => [each[language]]));
  // The block of the scene stands between two paragraphs of a section. On the page it stands beside the title, and both under the heading.
  const inside = (text, language) => { const [scene] = text.match(/::: scene[\s\S]*?\n:::\n/); return text.replace(scene, '').replace(`${LINE[language]}\n${rest[language]}`, `${LINE[language]}\n${scene}\n${rest[language]}`); };
  const plain = withParagraphs({ en: `${LINE.en}\n${rest.en}`, nl: `${LINE.nl}\n${rest.nl}` });
  const main = liveFiles({ facts: [...factsFor(), fact('ME-7'), fact('ME-8')], en: inside(plain[EN], 'en'), nl: inside(plain[NL], 'nl') });
  passes(recheck({ main, facts: fallen, en: fell()('en'), nl: fell()('nl') }));
  refuses(recheck({ main, facts: fallen, en: fell(stamp)('en'), nl: fell(stamp)('nl') }), /the heading "The stamp" is gone, and something still stood under it/);

  // Without a scene the first picture stands there in its place, so it holds no heading.
  const drawing = { en: '::: picture\nfile: drawing.webp\nalt: A ring from nearby\n:::', nl: '::: picture\nfile: drawing.webp\nalt: Een ring van dichtbij\n:::' };
  const drawn = (language) => (text) => text.replace(/::: scene[\s\S]*?\n:::\n/, '').replace('::: questions', `${stamp[language]}${LINE[language]}\n${drawing[language]}\n\n::: questions`).replace('::: sources\n', `::: sources\nME-7: ${language === 'nl' ? 'Wat bron ME-7 laat zien' : 'What source ME-7 shows'}.\n`);
  const without = liveFiles({ article: plan({ scene: undefined }), facts: [...factsFor(), fact('ME-7')], en: drawn('en')(goodText('en')), nl: drawn('nl')(goodText('nl')), pictures: { 'guide/pictures/gold/drawing.webp': webp(1288, 736) } });
  for (const still of ['laptop.webp', 'phone.webp', 'share.jpg']) delete without[`guide/pictures/gold/${still}`];
  passes(recheck({ main: without, facts: fallen, en: fell(stamp)('en'), nl: fell(stamp)('nl') }));
});

test('a recheck leaves an article on its own fact file', () => {
  const others = factFile(factsFor().map((each) => each.replaceAll('ME-', 'CH-').replaceAll('/me-', '/ch-').replace(/^- Answers: .*$/m, '')), 'Choosing and wearing');
  const main = { ...LIVE, 'docs/research/guide/choosing.md': others };
  // Every fact fell, and the marks name those of another theme.
  const moved = (all) => all.replaceAll('ME-', 'CH-');
  refuses(recheck({ main, facts: (all) => all.replace(/^(## ME-\d+ · .*)$/gm, '$1\n- Dropped: 2026-12-28, the source is gone'), en: moved, nl: moved }), /it rests on docs\/research\/guide\/metals\.md on main, and here on docs\/research\/guide\/choosing\.md/);
});

test('a recheck touches one theme, and no plan, no scene and no template', () => {
  for (const path of [PLAN, 'guide/scenes/gold.js', 'docs/research/guide/history.md', 'docs/guide/guide.json', 'tools/guide/check.mjs']) {
    refuses(recheck({ facts: corrected, also: (repo) => repo.write(path, `${repo.read(path) ?? '# Facts · History'}\n`) }), new RegExp(`${path.replaceAll('.', '\\.')} is not on the list of ${RECHECK}`));
  }
  const unknown = later('guide/recheck-plastics-2027-09-27', WITH_SECTION);
  unknown.write('docs/guide/runs/recheck-plastics-2027-09-27.json', runFile(unknown, 'recheck-plastics-2027-09-27'));
  refuses(unknown, /there is no theme "plastics"/);
});

test('after a recheck every line has its PASS again, and an article that it changed has a new look', () => {
  const unread = recheck({ facts: corrected, also: (repo) => json(repo, CHECK, (check) => { delete check.en[Object.keys(check.en)[0]]; }) });
  refuses(unread, /has no PASS/);
  const unseen = (change) => recheck({ ...change, also: (repo) => json(repo, CHECK, (check) => { check.look = {}; }) });
  const other = (number, en, nl) => ({ facts: corrected, en: (all) => changeText(all, number, (line) => line.replace(...en)), nl: (all) => changeText(all, number, (line) => line.replace(...nl)) });
  refuses(unseen(other('ME-2', ['gold', 'metal'], ['goud', 'metaal'])), /the look has no PASS/);
  refuses(unseen({ facts: (all) => all.replace('- Source: Document ME-2 ·', '- Source: The new edition of document ME-2 ·') }), /the look has no PASS/);
  // A day, an address and the words of a source are on no page that somebody has to look at.
  passes(unseen({ facts: (all) => all.replaceAll('- Read: 2026-12-28', '- Read: 2026-12-27') }));
  passes(unseen({ facts: corrected }));
  passes(unseen({ facts: (all) => all.replaceAll('https://example.org/me-2', 'https://example.org/moved/me-2') }));
});

test('an article that a recheck shortens may fall below 700 words, and its facts may be older than those of a new one', () => {
  const now = new Date('2027-09-27T09:00:00Z');
  const repo = recheck({ facts: fallen, en: withoutSection, nl: withoutSection, main: withSection(6) });
  assert.ok(gate(repo, repo.branch, now).ok, gate(repo, repo.branch, now).said);
});

// ── Taking an article back ──────────────────────────────────────────────────

const WITHDRAW = 'guide/withdraw-gold-2027-03-01';
function withdraw(change = () => {}, main = LIVE, branch = WITHDRAW) {
  const repo = later(branch, main);
  json(repo, PLAN, (article) => { article.status = 'withdrawn'; });
  change(repo);
  repo.write(`docs/guide/runs/${branch.slice(6)}.json`, runFile(repo, branch.slice(6)));
  return make(repo);
}

test('a withdrawal passes: the status changes, the pages with it, and nothing needs a PASS', () => {
  passes(withdraw());
  // Whatever is wrong with the article is why it is taken back.
  passes(withdraw(() => {}, { ...LIVE, [CHECK]: '{}\n' }));
});

test('a withdrawal changes nothing but the status, of that article', () => {
  refuses(withdraw((repo) => json(repo, PLAN, (article) => { article.design = 'slim'; })), /only the status changes in docs\/guide\/gold\/article\.json/);
  refuses(withdraw((repo) => text(repo, EN, (all) => all.replace('keeps its shape', 'loses its shape'))), /docs\/guide\/gold\/en\.md is not on the list/);
  refuses(withdraw(() => {}, LIVE, 'guide/withdraw-silver-2027-03-01'), /docs\/guide\/gold\/article\.json is not on the list/);
  const back = later(WITHDRAW);
  back.write(`docs/guide/runs/${WITHDRAW.slice(6)}.json`, runFile(back, WITHDRAW.slice(6)));
  refuses(back, /the article gold is still live/);
  const twice = later(WITHDRAW, Object.fromEntries(withdraw().state.disk));
  json(twice, PLAN, (article) => { article.status = 'live'; });
  refuses(make(twice), /the run withdraw-gold-2027-03-01 has merged already/);
});

test('a run can bring an article back that was taken back, once all of it has passed again', () => {
  const repo = later('guide/gold-2', Object.fromEntries(withdraw().state.disk));
  json(repo, PLAN, (article) => { article.status = 'live'; });
  // Every PASS from before still fits these words. Something in them was not right all the same.
  repo.write('docs/guide/runs/gold-2.json', runFile(repo, 'gold-2'));
  refuses(make(repo), /it was taken back on main, and nothing says that all of it was read and seen again/);
  json(repo, 'docs/guide/runs/gold-2.json', (run) => { run.back = true; });
  json(repo, CHECK, (check) => Object.assign(check, { facts: {}, en: {}, nl: {}, look: {} }));
  refuses(repo, /en\.md, the text as a whole, has no PASS/);
  passes(make(passAll(repo)));
});

// ── Any other branch ────────────────────────────────────────────────────────

test('a change to the app passes as "not an article", and so does a new template with its pages made anew', () => {
  const app = later('m2-colours');
  for (const path of ['core/band.js', 'library/metals.json', 'test/band.test.js', 'tools/guide/check.mjs', 'docs/design/ring-guide.md', '.github/workflows/guide.yml']) app.write(path, 'something new');
  app.remove('library/facts.json');
  assert.match(passes(app), /not an article/);
  const template = later('guide-template');
  for (const path of ['guide/guide.css', 'guide/page.js', 'guide/scene.js', 'docs/guide/guide.json', 'docs/guide/how.en.md', 'tools/guide/pages.mjs', PAGE, 'nl/gids/index.html', 'sitemap.xml', 'guide/links.json', 'en/guide/new/index.html']) template.write(path, `${template.read(path) ?? ''}\n`);
  assert.match(passes(template), /not an article/);
  // Such a change says nothing of the newest main: GitHub itself asks for that.
  template.state.main.set('library/x.json', 'somebody else was first');
  passes(template);
});

test('on any other branch the sources of the articles do not change', () => {
  for (const path of [EN, NL, PLAN, CHECK, FACTS, 'docs/research/guide/size.md', 'guide/scenes/gold.js', 'guide/scenes/new.js', 'guide/pictures/gold/laptop.webp', 'docs/guide/runs/gold.json', 'docs/guide/silver/article.json']) {
    // Names that look like that of a run and are none count as any other branch, and so does a change from a copy of the repository.
    for (const branch of ['m2-colours', 'guide/Gold', 'guide/gold/en', 'my-guide/gold', 'a fork', null]) {
      const repo = later('m2-colours');
      repo.write(path, `${repo.read(path) ?? ''}\n`);
      refuses(repo, new RegExp(`${path.replaceAll('.', '\\.')}`), branch);
    }
  }
  // A link or another repository in the place of a folder that is not there yet would bring all of it at once.
  for (const mode of ['120000', '160000']) {
    for (const path of ['docs/guide/silver', 'guide/scenes', 'guide/pictures']) {
      const repo = memoryRepo({ branch: 'm2-colours', main: COMMON });
      repo.write(path, '../somewhere/else');
      repo.state.modes.set(path, mode);
      refuses(repo, new RegExp(`${path} belongs to the runs of the articles`));
    }
  }
  const gone = later('m2-colours');
  gone.remove(EN);
  assert.match(refuses(gone, /docs\/guide\/gold\/en\.md/), /belongs to the runs of the articles/);
});

test('a check stands on the commit, whatever branch its pull request goes to: once the newest main is in it, it is judged for main too', () => {
  const edited = { ...LIVE, [EN]: LIVE[EN].replace('keeps its shape', 'loses its shape') };
  /** A branch that goes to `m2-first`, which has an article changed; beside it the same commit as `main` sees it. */
  const pair = () => {
    const files = { 'core/new.js': 'something new' };
    const repo = Object.assign(memoryRepo({ branch: 'm2-second', main: edited, files }), { onto: 'm2-first' });
    return { repo, main: memoryRepo({ branch: 'm2-second', main: LIVE, files: { [EN]: edited[EN], ...files } }) };
  };
  const judged = ({ repo, main }) => { const { ok, lines } = gateCommand({ repo, own: main, now: NOW }); return { ok, said: lines.join('\n') }; };
  const both = judged(pair());
  assert.equal(both.ok, false, both.said);
  assert.match(both.said, /m2-second may not go to main:\n- docs\/guide\/gold\/en\.md belongs to the runs of the articles/);
  assert.doesNotMatch(both.said, /may not go to m2-first/);
  // Without the newest main in it GitHub never lets this commit on main: then it is judged for its own branch alone.
  const older = pair();
  older.main.state.main.set('library/x.json', 'somebody else was first');
  assert.equal(judged(older).ok, true);
  // What is wrong for its own branch is said of that one.
  const wrong = pair();
  wrong.repo.write(NL, 'title: x');
  wrong.repo.commit([NL], 'a change');
  wrong.main.state.main.set('library/x.json', 'somebody else was first');
  assert.match(judged(wrong).said, /m2-second may not go to m2-first:\n- docs\/guide\/gold\/nl\.md belongs/);
});

test('a new theme may bring its fact file on an ordinary branch', () => {
  const repo = later('sixth-theme');
  repo.write('docs/research/guide/care.md', '# Facts · Care\n');
  passes(repo);
});
