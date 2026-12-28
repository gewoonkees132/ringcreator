// Plays a yearly check of the Ring guide from its first call to its end (docs/design/ring-guide.md, section 20): what
// happened to the sources in nine months is chance, and so are the mistakes of the agents, what GitHub says and what
// moves on `main`. The way there is the real `land`. The books are those of guide-play.js: what the articles said on
// `main` before counts as passed, and everything else has to have been passed here.

import { articlePath } from '../../tools/guide/article.mjs';
import { land } from '../../tools/guide/land.mjs';
import { readFacts } from '../../tools/guide/facts.mjs';
import { newRun, runOf, runPath } from '../../tools/guide/runs.mjs';
import { fact, factFile, filesOf } from './guide.js';
import { memoryHub } from './guide-hub.js';
import { factsIn, FALSE, playing, shownOf } from './guide-play.js';
import { FACTS } from './guide-run.js';
import { at, factsWith, LIVE, MONDAY, numbers, ON, Recheck, silverWith } from './guide-recheck.js';
import { backFiles, liveTheme, withFact } from './guide-whole.js';

const TODAY = MONDAY;
const LATELY = 'docs/research/guide/choosing.md';
/** A fact that was corrected says one of these, and a line on it is only right when it says so too. */
const NOW = { en: ['now', 'indeed', 'truly', 'gladly', 'calmly'], nl: ['nu', 'inderdaad', 'echt', 'graag', 'rustig'] };
/** Other words for a line that has to say something else once more. */
const MORE = { en: ['too', 'here', 'then', 'there', 'thus'], nl: ['ook', 'hier', 'dan', 'daar', 'dus'] };
const wordOf = (statement) => NOW.en.indexOf(statement?.match(/put right: (\w+)/)?.[1]);
const says = (words, word) => words.replace(/\.$/, ` ${word}.`);

/**
 * What stood on `main` before. The first is as it is; then facts that were not found last week, and a picture in 3D; a doubt, beside a theme
 * whose sources were read lately; and three articles, with many facts beside them, one with a picture in 3D and no scene.
 */
const MAINS = [
  LIVE,
  liveTheme({ ...ON, silver: silverWith() }, factsWith({ 'ME-2': { extra: ['Failed: 2027-09-20'] }, 'ME-8': { extra: ['Failed: 2027-09-20'] } })),
  { ...liveTheme(ON, factsWith({ 'ME-5': { extra: ['Doubt: ME-4, a newer book'] } })), [LATELY]: factFile(numbers(1, 12).map((number) => fact(number.replace('ME', 'CH'), { read: '2027-09-20' })), 'Choosing and wearing') },
  liveTheme({ ...ON, silver: silverWith({ scene: false }), copper: { on: numbers(6, 8) } }, factsWith({ more: numbers(10, 30).map((number) => fact(number)) })),
];

export class YearlyPlay extends playing(Recheck) {
  /** `news` is how often a source says something else by now, or is gone. */
  constructor(seed, { mishap = 0.15, news = mishap } = {}) {
    const main = MAINS[seed % MAINS.length];
    super({ main, seed, mishap });
    this.first = filesOf(main);
    this.articles = [...ON_MAIN(this.first)];
    this.trusted = new Set(this.articles.flatMap((id) => [...this.said(id, this.first)].map(([key]) => key)));
    for (const id of this.articles) for (const [key] of this.said(id, this.first)) if (key.startsWith('[')) this.known.add(`${id} ${key}`);
    this.hub = memoryHub(this.repo);
    /** A fact that came in the place of another one. */
    this.instead = new Map();
    /** Articles whose scene the app does not draw well any more, and who found a fault in one since its last good look. */
    this.broken = new Set(this.articles.filter(() => this.chance(mishap / 3)));
    this.against = new Map(this.articles.map((id) => [id, []]));
    /** What `land` sent back, while `main` was what `next` had taken in. */
    this.refused = [];
    for (const number of numbers(1, 8)) {
      if (this.chance(news)) this.web.other.set(at(number), `Other words of ${number} stand here now.`);
      else if (this.chance(news)) this.gone.add(at(number));
    }
    this.web.down = new Set([...this.gone, ...(this.chance(0.1) ? ['*'] : [])]);
    // There is never time for more than one slice in a call.
    this.web.isLate = () => this.chance(0.5);
  }

  // ── What goes on beside the run ───────────────────────────────────────────

  meanwhile() {
    if (this.chance(0.05)) this.repo.state.main.set('library/metals.json', JSON.stringify([{ id: 'gold-yellow-14k', colour: `#FFD7${10 + this.calls % 90}` }]));
    // A withdrawal that was with GitHub merges, and now and then the owner takes an article back.
    const [going] = this.others;
    if (going && this.chance(0.5)) this.offTheSite(runOf(going.branch).id);
    else if (this.chance(0.01)) this.offTheSite(this.pick(this.articles));
    this.isOffline(this.chance(0.05));
  }
  isOffline(is) { for (const { state } of [this.repo, this.hub]) state.offline = is; }
  recovers() { if (this.chance(0.7)) this.web.down.delete('*'); }

  offTheSite(id) {
    const { state } = this.repo;
    if (this.others.length && runOf(this.others[0].branch).id === id) this.others.pop();
    if (JSON.parse(state.main.get(articlePath(id))).status === 'live') state.main = new Map(Object.entries(backFiles(Object.fromEntries(state.main), 'it was wrong', id)));
  }

  isOver(id) { return super.isOver() || Boolean(this.run.articles[id].back); }

  // ── What the lead does ────────────────────────────────────────────────────

  async act() {
    const { kind, agent, command, step } = this.step;
    if (kind === 'command') {
      const [name, id] = command.split(' ');
      if (name === 'stills' && !this.chance()) {
        if (this.broken.has(id) || this.chance(this.mishap / 2)) { this.refusesStills(); this.against.get(id).push('stills'); } else this.stills(`stills ${this.calls}`);
      }
      if (name === 'shots' && !this.chance()) {
        const faults = this.broken.has(id) ? [{ picture: 'phone-ring.png', who: 'scene', what: 'it is not there' }] : this.faults(['text', 'scene']);
        if (faults.some(({ who }) => who === 'scene')) this.against.get(id).push('shots');
        this.shots(faults);
      }
      if (name === 'withdraw' && !this.chance()) this.withdraws(id);
      if (name === 'land') await this.lands();
      return;
    }
    if (this.chance(0.07)) return; // the agent broke off before it did anything
    if (agent === 'guide-researcher') await this.researches();
    else if (agent === 'guide-writer') this.writes(step === 3 ? 'en' : 'nl');
    else if (step === 8) this.looks();
    else await this.checks();
  }

  looks() {
    const { id } = this;
    super.looks();
    const answers = this.repo.read(this.run.handed.verdicts);
    if (/scene:/.test(answers)) this.against.get(id).push('the look');
    else if (!/FAIL/.test(answers) && /PASS 6/.test(answers)) this.against.set(id, []);
  }

  /** It is off the site at once, or its branch is there and GitHub is at work. */
  withdraws(id) {
    if (this.others.length || this.chance(0.5)) { this.offTheSite(id); return; }
    const branch = `guide/withdraw-${id}-${TODAY}`;
    this.others.push({ branch, files: { ...Object.fromEntries(this.repo.state.main), [runPath(runOf(branch).run)]: JSON.stringify({ ...newRun(runOf(branch), this.now), why: 'it was wrong' }) } });
  }

  async lands() {
    const test = () => (this.chance(0.03) ? { ok: false, lines: ['not ok 3'] } : { ok: true, lines: [] });
    const { main } = this.repo.state;
    // Something can come to `main` between the two commands.
    if (this.chance(0.1)) this.offTheSite(this.pick(this.articles));
    const { kind, lines } = await land({ repo: this.repo, hub: this.hub, clock: { now: () => this.now, pause: async () => {} }, test });
    this.log.push(`land: ${kind}`);
    if (kind === 'merged') this.merged = new Map(this.repo.state.main);
    if (this.repo.state.main === main && (kind === 'next' || /the gate refuses it/.test(lines[0]))) this.refused.push(lines.join(' / '));
    if (kind !== 'wait' || this.chance(0.3)) return;
    if (this.chance(0.1)) this.hub.set(this.repo.headOf(this.repo.branch), { tests: 'red' }, { at: this.now.toISOString() });
    else this.hub.finish(this.now);
  }

  // ── The agents ────────────────────────────────────────────────────────────

  /** What a source says now, in words that can be quoted. */
  wordsAt(link) { return (this.web.other.get(link) ?? `The words of ${link.split('/').at(-1).toUpperCase()} as they stand in the source`).replace(/\.$/, ''); }

  /** The researcher: what failed says something else now, has another source or another fact in its place, or it falls. */
  async researches() {
    const { facts } = this;
    const asked = new Set([...this.brief.matchAll(/^- (ME-\d+) · /gm)].map(([, number]) => number));
    for (const each of facts.values()) if (!each.dropped && !each.read) asked.add(each.number);
    if (this.chance(this.mishap / 4)) asked.add(this.pick(numbers(1, 8))); // nobody asked for that one
    const fresh = [];
    let source = this.repo.read(FACTS);
    const put = (number, fields) => { source = withFact(source, number, fact(number, { read: null, ...fields })); };
    for (const number of asked) {
      const was = facts.get(number);
      if (!was || was.dropped || was.kind !== 'fact' || this.chance()) continue; // it is overlooked
      const answers = was.answers?.map((each) => `${each.article} ${each.question}`).join(', ') || null;
      const other = `${at(number)}-b${this.calls}`;
      const link = this.gone.has(was.link) || (this.web.down.has(was.link) && !this.chance()) || this.chance(0.2) ? other : was.link;
      const statement = (of) => `What ${of} ${this.chance(this.mishap / 2) ? `${FALSE} ` : ''}says, put right: ${NOW.en[(wordOf(was.statement) + 1) % NOW.en.length]}`;
      const how = this.random();
      if (how < 0.3) {
        put(number, { statement: was.statement, words: was.words, link: was.link, extra: [`Dropped: ${TODAY}, nobody says it any more`] });
        if (how > 0.15) continue;
        // Another one comes in its place.
        const next = `ME-${facts.size + fresh.length + 1}`;
        source = `${source.trimEnd()}\n\n${fact(next, { statement: statement(next), read: null, answers, link: other, words: this.wordsAt(other) })}\n`;
        this.instead.set(number, next);
        fresh.push(next);
      } else {
        put(number, { statement: statement(number), answers, link, words: this.chance(this.mishap / 2) ? 'These words stand nowhere' : this.wordsAt(link), ...(was.doubt && this.chance(0.5) ? { extra: [`Doubt: ${was.doubt.first}, ${was.doubt.why}`] } : {}) });
        fresh.push(number);
      }
    }
    this.repo.write(FACTS, source);
    if (fresh.length && !this.chance(this.mishap / 2)) await this.confirm(fresh);
    this.report(...(this.chance(0.1) ? ['left: a figure | nobody knows'] : []));
  }

  /** The facts that say something else than on `main`, and those that fell. */
  get changed() {
    const [was, is] = [this.first.read(FACTS), this.repo.read(FACTS)].map((source) => new Map(factsIn(source)));
    return new Set([...is.keys(), ...was.keys()].filter((number) => was.get(number) !== is.get(number) || this.facts.get(number)?.dropped));
  }

  /**
   * What a good writer makes of the article in hand: it is as on `main`, but for the lines on a fact that changed or fell.
   * @returns {{ rows: string[], own: number[] }} `own` are the places of the lines that are his to change
   */
  righted(language) {
    const { facts, changed } = this;
    const stands = (number) => facts.has(number) && !facts.get(number).dropped;
    // A picture in 3D whose figure or names lost their fact goes as a whole, or it rests on another one: with one fact this, with the other
    // that. One in the place of a scene has to stay.
    const { scene } = JSON.parse(this.first.read(articlePath(this.id)));
    const source = this.first.read(`docs/guide/${this.id}/${language}.md`).replace(/::: picture\nfile: [\s\S]*?\n:::\n\n/, (picture) => {
      const lost = [...picture.matchAll(/^(?:limit|under): .*(ME-\d+)\]$/gm)].map(([, number]) => number).filter((number) => !stands(number));
      return scene && lost.some((number) => Number(number.slice(3)) % 2) ? '' : picture;
    });
    const spare = [...source.matchAll(/ME-\d+/g)].map(([number]) => number).find(stands) ?? 'ME-1';
    const used = new Set();
    let block = null;
    let rows = source.split('\n').flatMap((row) => {
      block = row.match(/^::: (\w+)$/)?.[1] ?? (row === ':::' ? null : block);
      const [, words, mark, end = ''] = row.match(/^(.*) \[(ME-\d+(?:, ME-\d+)*)\]( \|)?$/) ?? [];
      if (!mark) return [{ row, block }];
      // A writer knows of a new fact what its brief says.
      const on = mark.split(', ').map((number) => (this.brief.includes(`- ${this.instead.get(number)} is new: `) ? this.instead.get(number) : number));
      // A sentence and a row of a table go with their fact. What the page cannot do without rests on another one.
      if (!on.every(stands) && !block && !row.startsWith('description: ')) return [];
      const under = [...new Set(on.map((number) => (stands(number) ? number : spare)))];
      for (const number of under) used.add(number);
      const news = under.map((number) => wordOf(facts.get(number)?.statement)).filter((place) => place >= 0 && words.endsWith('.'));
      return [{ row: `${news.reduce((line, place) => says(line, NOW[language][place]), words)} [${under.join(', ')}]${end}`, block, isOwn: mark.split(', ').some((number) => changed.has(number)) }];
    });
    // A table goes with its last row, and a scale follows the rows that are left.
    for (let head = rows.length - 1; head >= 0; head -= 1) {
      if (!rows[head].row.startsWith('|---')) continue;
      const left = rows.slice(head + 1, rows.findIndex(({ row }, index) => index > head && !row.startsWith('| ')));
      if (!left.length) rows.splice(head - 1, 2);
      else if (rows[head].row === '|---|bar 0-200 gold|' && !left.some(({ row }) => row.includes('| 150 '))) rows[head] = { ...rows[head], row: '|---|bar 0-40 gold|' };
    }
    // A heading goes when nothing under it rests on anything any more, and a row of the sources with its last line.
    const parts = rows.reduce((list, each) => { if (/^(?:## |::: )/.test(each.row) || !list.length) list.push([]); list.at(-1).push(each); return list; }, []);
    rows = parts.filter((part) => !part[0].row.startsWith('## ') || part.some(({ row }) => / \[ME-/.test(row))).flat();
    rows = rows.filter(({ row, block: own }) => own !== 'sources' || !/^ME-\d+: /.test(row) || used.has(row.split(':')[0]));
    const named = new Set(rows.filter(({ block: own }) => own === 'sources').map(({ row }) => row.split(':')[0]));
    const end = rows.findLastIndex(({ row }) => row === ':::');
    rows.splice(end, 0, ...[...used].filter((number) => !named.has(number)).map((number) => ({ row: `${number}: ${language === 'nl' ? 'Wat bron' : 'What source'} ${number} ${language === 'nl' ? 'laat zien' : 'shows'}.` })));
    return { rows: rows.map(({ row }) => row), own: rows.flatMap(({ row, isOwn }, index) => (isOwn && / \[/.test(row) ? [index] : [])) };
  }

  /** The writer: only the lines that have to say something else, but for a mistake now and then. */
  writes(language) {
    const path = `docs/guide/${this.id}/${language}.md`;
    const failed = this.run.failed.filter((item) => item.article === this.id && item.language === language && item.kind !== 'fact');
    if (failed.length && this.chance()) {
      for (const item of failed) this.keep(item.id, 'The words say so.');
      this.report();
      return;
    }
    const { rows, own } = this.righted(language);
    const say = (index, word) => { rows[index] = rows[index].replace(/\.( \[[^\]]*\])$/, ` ${word}.$1`); };
    const another = MORE[language][this.calls % MORE.en.length];
    // What did not pass and would stand there again is said in other words. What is not theirs to change they can only stand by.
    for (const { id, kind, who, text, keep } of failed) {
      const index = kind === 'line' ? rows.findIndex((row) => row.includes(text)) : own.find((place) => /\. \[/.test(rows[place])) ?? -1;
      if (own.includes(index) && /\. \[[^\]]*\]$/.test(rows[index])) { if (!this.chance()) say(index, another); }
      else if (!keep && (kind === 'line' ? index >= 0 : !['scene', 'template'].includes(who))) this.keep(id, 'Nothing of it is mine to change.');
    }
    if (own.length && this.chance()) say(this.pick(own), FALSE);
    if (this.chance(this.mishap / 2)) say(this.pick(rows.flatMap((row, index) => (/\. \[/.test(row) && !own.includes(index) ? [index] : []))) ?? 0, another); // a line that is not his
    if (own.length && this.chance(this.mishap / 2)) rows.splice(this.pick(own), 1);
    this.repo.write(path, rows.join('\n'));
    this.report(...(this.chance(0.1) ? ['need: What about silver?'] : []));
  }

  isWrong(each, facts, under) {
    if (super.isWrong(each, facts)) return true;
    if (each.n === 0 || each.fact || !/\.(?: \[[^\]]*\])?$/.test(each.text) || /^ME-\d+: /.test(each.text)) return false;
    return under.map((number) => wordOf(facts.get(number))).some((place) => place >= 0 && !new RegExp(` ${NOW[this.run.handed.language][place]}[ .]`).test(each.text));
  }

  // ── The books at the end ──────────────────────────────────────────────────

  strays() {
    return super.strays(/^(?:docs\/guide\/(?:gold|silver|copper)\/(?:en\.md|nl\.md|check\.json)|docs\/guide\/runs\/recheck-metals-2027-09-27\.json|docs\/research\/guide\/metals\.md|guide\/pictures\/(?:gold|silver|copper)\/[\w.-]+|guide\/links\.json|sitemap\.xml|en\/guide\/.*|nl\/gids\/.*)$/);
  }

  /** An article as its page shows it, with the facts under its lines in full and without the days on which they were read. */
  picture(files = this.repo, id = this.id) {
    const said = [...this.said(id, files)].map(([key]) => key);
    return JSON.stringify([shownOf(id).map((path) => files.read(path)), said]);
  }

  /** What is wrong on `main` after the merge: nothing, when all is well. */
  faultsOnMain() {
    const files = filesOf(this.merged);
    const live = [...ON_MAIN(files)];
    const facts = new Map(this.facts);
    const wrong = [];
    for (const id of this.articles) if (this.run.articles[id]?.back && live.includes(id)) wrong.push(`${id} was given up, and is live`);
    const known = new Set([...factsIn(this.first.read(FACTS))].map(([number]) => number));
    const inUse = live.map((id) => `${files.read(`docs/guide/${id}/en.md`)}${files.read(`docs/guide/${id}/nl.md`)}`).join('');
    for (const { number, dropped } of facts.values()) if (!dropped && !known.has(number) && !new RegExp(`\\b${number}\\b`).test(inUse)) wrong.push(`${number} is new, and no line rests on it`);
    // A doubt that is gone while both of its facts stand was judged here: that they passed before it came says nothing.
    for (const { number, doubt } of readFacts(this.first.read(FACTS)).facts) {
      if (!doubt || facts.get(number).doubt || [number, doubt.first].some((each) => facts.get(each).dropped)) continue;
      for (const each of [number, doubt.first]) if (![...this.passed].some((key) => key.startsWith(`fact ${each} · `))) wrong.push(`${number} was in doubt, and nobody has judged ${each}`);
    }
    for (const id of live) {
      for (const [key, name] of this.said(id, files)) if (!this.passed.has(key) && !this.trusted.has(key)) wrong.push(`${id}, ${name}: nobody passed it`);
      // Its template is that of `main` in both.
      const [was, is] = [this.first, files].map((each) => shownOf(id).slice(0, -1).map((path) => each.read(path)).join('\0'));
      if (was !== is && !this.lookedAt.has(this.picture(files, id))) wrong.push(`${id}: nobody looked at it`);
      if (was !== is && this.broken.has(id)) wrong.push(`${id} was changed, and its scene is broken`);
      const under = new Set([...`${files.read(`docs/guide/${id}/en.md`)}${files.read(`docs/guide/${id}/nl.md`)}`.matchAll(/ME-\d+/g)].map(([number]) => number));
      for (const number of under) {
        const { dropped, failed, link, words } = facts.get(number);
        if (dropped) wrong.push(`${id} rests on ${number}, which fell`);
        // What did not open stands for a week more. What opens has the words in it.
        else if (this.gone.has(link) ? !failed : !this.wordsAt(link).includes(words) && !(failed && this.shut.has(link))) wrong.push(`${id} rests on ${number}, and its source does not have those words`);
      }
      // With a source that is shut nobody can judge between two facts, and the doubt waits a week.
      for (const { number, doubt } of facts.values()) if (doubt && !facts.get(number).dropped && (under.has(number) || under.has(doubt.first)) && ![number, doubt.first].some((each) => facts.get(each)?.failed)) wrong.push(`${id} rests on a fact in doubt, ${number}`);
    }
    return [...new Set(wrong)];
  }

  /** Articles that were given up for their scene, while nobody had found a fault in it twice. */
  tooSoon() {
    const isTwice = (list) => list.some((by, index) => list.indexOf(by) < index);
    return this.articles.filter((id) => /its scene is not right/.test(this.run.articles[id]?.back) && !isTwice(this.against.get(id)));
  }
}

/** The live articles in these files. */
function* ON_MAIN(files) { for (const id of files.list('docs/guide')) if (files.exists(articlePath(id)) && JSON.parse(files.read(articlePath(id))).status === 'live') yield id; }
