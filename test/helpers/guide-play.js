// Plays a run of the Ring guide from its first call to its end, with agents that make mistakes at random
// (docs/design/ring-guide.md, sections 12 to 16 and 19). The play keeps its own books: which line passed in
// front of which facts, in the words that the checker saw. So it can say at the end whether something went to
// `main` that nobody passed, without asking the code that it tests.

import { readFacts } from '../../tools/guide/facts.mjs';
import { readText } from '../../tools/guide/text.mjs';
import { fact, factFile, goodText, memoryRepo, notFound, notProven, sentence } from './guide.js';
import { COMMON, FACTS, PLAN, Thread } from './guide-run.js';

const EN = 'docs/guide/gold/en.md';
const NL = 'docs/guide/gold/nl.md';
/** A line or a fact with this word in it is not true, and a good checker sees that. */
const FALSE = 'falsely';
const LOOKED_AT = [PLAN, EN, NL, FACTS, 'guide/scenes/gold.js', 'guide/pictures/gold/laptop.webp', 'guide/pictures/gold/phone.webp', 'guide/guide.css'];

export class Play extends Thread {
  constructor(seed, { mishap = 0.15 } = {}) {
    const others = [];
    super({ repo: memoryRepo({ main: COMMON, others }), seed });
    this.others = others;
    this.mishap = mishap;
    this.calls = 0;
    this.passed = new Set();
    this.lookedAt = new Set();
    this.log = [];
    /** Rounds in a row that left something, for each language, and what the round under way has left. */
    this.inRow = { en: 0, nl: 0 };
    this.left = 0;
    this.tooLong = [];
    this.build_ = 0;
  }

  chance(odds = this.mishap) { return this.random() < odds; }
  pick(list) { return list[Math.floor(this.random() * list.length)]; }
  picture() { return JSON.stringify(LOOKED_AT.map((path) => this.repo.read(path))); }

  /** Leads the run to its end, and says how it ended. */
  async play(most = 600) {
    let options = {};
    let resumed = 0;
    for (;;) {
      if (this.calls >= most) return 'without end';
      this.calls += 1;
      const before = this.repo.exists('docs/guide/runs/gold.json') ? this.run.handed : null;
      if (options.resume !== undefined) this.inRow = { en: 0, nl: 0 };
      await this.next(options);
      this.settle(before);
      options = {};
      const { kind } = this.step;
      this.log.push(`${kind} ${this.step.step ?? ''} ${this.step.agent ?? this.step.command ?? ''}`.trim());
      if (kind === 'over') return 'given up';
      if (kind === 'waits') { const { waits, ...article } = JSON.parse(this.repo.read(PLAN)); this.repo.write(PLAN, JSON.stringify(article)); continue; }
      if (kind === 'again') continue;
      if (kind === 'wake') { this.later(2); options = { wake: true }; continue; }
      if (kind === 'stopped') {
        // The owner answers twice at most, and then gives it up or leaves it.
        if (resumed < 2 && this.chance(0.6)) { resumed += 1; options = { resume: this.pick([2, 3, 4, 5, 6, 7, 8, 9]), words: 'Go on.' }; continue; }
        if (this.chance(0.3)) { options = { giveUp: 'Never mind.' }; continue; }
        return `stopped: ${this.run.why}`;
      }
      if (kind === 'command' && this.step.command === 'live') return 'live';
      await this.act();
      if (this.chance(0.05)) this.repo.write(this.pick(['library/designs.json', 'tools/x.mjs', 'docs/guide/other/en.md', 'docs/guide/runs/other.json']), 'a stray change');
      if (this.chance(0.05)) this.repo.state.main.set(this.pick(['library/prices.json', 'tools/guide/next.mjs', 'guide/guide.css']), `newer ${this.calls}`);
      if (this.chance(0.05)) this.later(this.pick([3, 30, 200]));
      if (this.chance(0.05)) options = { wake: true };
    }
  }

  /** The books: what passed in a reading that counted. */
  settle(handed) {
    if (!handed?.verdicts || !this.asked) return;
    const reading = this.run.readings.at(-1);
    if (reading?.n === handed.n && reading.counts) {
      if (reading.look) { if (!reading.failed.length) this.lookedAt.add(this.asked.picture); } else {
        for (const seen of this.asked.passed) this.passed.add(seen);
        this.count(reading);
      }
    }
    this.asked = null;
  }

  /** Three rounds in a row with something left, in one language, stop the run (D184): whatever else the call had to do. */
  count({ language, part, of, failed }) {
    this.left = (part === 1 ? 0 : this.left) + failed.length;
    if (part < of) return;
    this.inRow[language] = this.left ? this.inRow[language] + 1 : 0;
    if (this.inRow[language] >= 3 && !['stopped', 'over'].includes(this.step.kind)) this.tooLong.push(`${this.inRow[language]} rounds in ${language}, and then ${this.step.kind}`);
  }

  async act() {
    const { kind, agent, command, step } = this.step;
    if (kind === 'lead') { this.plan(this.chance() ? { design: 'nothing' } : this.chance() ? { waits: { 7: 'the small stage' } } : {}); return; }
    if (kind === 'command') {
      if (command.startsWith('shots')) { if (!this.chance()) this.shots(this.faults(['text', 'scene'])); return; }
      // `land`: GitHub is still busy, a check is red and it tries again, or it is in.
      if (this.chance(0.3)) return;
      if (this.chance(0.3)) { const { run } = this; run.counts.tries += 1; this.repo.write('docs/guide/runs/gold.json', JSON.stringify(run)); return; }
      // The newest `main` has to be in the commit. When it moved, it is brought in, and `next` looks again.
      if (!this.repo.bringMain().moved) { this.merge(); this.merged = new Map(this.repo.state.main); }
      return;
    }
    if (this.chance(0.07)) return; // the agent broke off before it did anything
    if (agent === 'guide-researcher') await this.researches();
    else if (agent === 'guide-writer') this.writes(step === 3 ? 'en' : 'nl');
    else if (agent === 'guide-scene') this.builds();
    else if (step === 8) this.looks();
    else await this.checks();
  }

  faults(kinds) { return this.chance() ? [{ picture: this.pick(['en-laptop.png', 'nl-phone.png', 'phone-ring.png']), who: this.pick(kinds), what: 'something is off' }] : []; }

  async researches() {
    const { facts } = readFacts(this.repo.read(FACTS));
    const { questions } = JSON.parse(this.repo.read(PLAN));
    const failed = new Set(this.run.failed.filter((item) => item.kind === 'fact').map((item) => item.id));
    const kept = facts.map((each) => {
      const answers = each.answers?.map((answer) => `gold ${answer.question}`).join(', ') || null;
      if (each.dropped) return fact(each.number, { read: null, extra: [`Dropped: 2026-12-28, ${each.dropped.why}`] });
      const again = failed.has(each.number) && !this.chance();
      if (again && this.chance(0.2)) return fact(each.number, { read: null, answers: null, extra: ['Dropped: 2026-12-28, no source'] });
      const make = { fact, 'not proven': notProven, 'not found': notFound }[each.kind];
      return make(each.number, { ...(each.kind === 'fact' ? { statement: again ? `What ${each.number} says, put right ${this.calls}` : each.statement } : {}), answers, read: each.read });
    });
    let next = facts.length;
    const answered = new Set(facts.filter((each) => !each.dropped && kept.some((text) => text.startsWith(`## ${each.number} `) && !text.includes('Dropped:'))).flatMap((each) => each.answers?.map((answer) => answer.question) ?? []));
    questions.forEach((_, index) => {
      if (answered.has(index + 1) || this.chance()) return;
      next += 1;
      const number = `ME-${next}`;
      const answers = `gold ${index + 1}`;
      kept.push(this.chance(0.1) ? notFound(number, { answers, read: null, searched: [`https://example.org/${number.toLowerCase()} · figures`] })
        : fact(number, { answers, read: null, ...(this.chance(0.1) ? { statement: `What ${number} ${FALSE} says` } : {}), ...(this.chance(0.05) ? { source: null } : {}) }));
    });
    this.repo.write(FACTS, factFile(kept));
    this.web.down = new Set(this.chance() ? ['https://example.org/me-2'] : []);
    await this.confirm(readFacts(this.repo.read(FACTS)).facts.filter((each) => !each.dropped).map((each) => each.number));
    this.report(...(this.chance(0.1) ? ['left: a figure | nobody knows'] : []));
  }

  /** The writer: a text on the facts that are there, with a line now and then that is not true or not allowed. */
  writes(language) {
    const path = language === 'en' ? EN : NL;
    const usable = readFacts(this.repo.read(FACTS)).facts.filter((each) => !each.dropped && each.kind === 'fact' && each.read && !each.doubt).map((each) => each.number);
    const failed = this.run.failed.filter((item) => item.language === language && item.kind !== 'fact');
    const before = this.repo.read(path);
    if (before && failed.length && this.chance()) {
      for (const item of failed) this.keep(item.id, 'The words say so.');
      this.report();
      return;
    }
    let text = goodText(language, { facts: usable.length ? usable : ['ME-1'] });
    if (language === 'nl') text = this.asEnglish(text);
    const count = (words) => words.split(' [').length;
    for (let turn = 0; turn < 3; turn += 1) {
      if (!this.chance(before ? 0.1 : 0.4)) continue;
      const at = 1 + Math.floor(this.random() * (count(text) - 2));
      const place = text.split(' [').slice(0, at).join(' [').length;
      text = `${text.slice(0, place).replace(/\.$/, '')} ${FALSE}.${text.slice(place)}`;
    }
    if (this.chance(0.1)) text = text.replace(/\n::: questions/, `\n${language === 'en' ? 'It costs 5 euros.' : 'Het kost 5 euro.'} [${usable[0]}]\n\n::: questions`);
    // Something of its own in every version, so that a text that failed is never the same text again. No other line of the text says it.
    text = text.replaceAll(sentence(language, 9), sentence(language, 58 + (this.calls % 5) * 7));
    // A line that failed and still stands there: it stands by it, or says it otherwise. Now and then it overlooks one.
    for (const { kind, id, times, text: line } of failed) {
      if (kind !== 'line' || !text.includes(line) || this.chance()) continue;
      if (times < 2 && this.chance(0.5)) this.keep(id, 'The words say so.');
      else text = text.replace(line, () => line.replace(/([.?]?)$/, ` ${language === 'en' ? 'indeed' : 'heus'}$1`));
    }
    this.repo.write(path, text);
    this.report(...(this.chance(0.1) ? [`need: What about ${['silver', 'copper', 'steel', 'bronze', 'tin', 'lead'][this.calls % 6]}?`] : []));
  }

  /** The Dutch text has the marks of the English one. */
  asEnglish(text) {
    const marks = readText(this.repo.read(EN), 'en').lines.map((line) => line.mark?.text).filter(Boolean);
    const own = readText(text, 'nl').lines.filter((line) => line.mark);
    if (own.length !== marks.length || this.chance(0.1)) return text;
    let at = 0;
    return text.replace(/\[(ME-\d+)\]/g, () => { at += 1; return `[${marks[at - 1]}]`; });
  }

  /** A checker: most are careful, some pass whatever they see, some give up halfway. */
  async checks() {
    const careless = this.chance();
    const halfway = this.chance(0.07);
    this.web.down = new Set(this.chance(0.1) ? [this.pick(['https://example.org/me-1', 'https://example.org/me-3'])] : []);
    const list = this.brief;
    const facts = new Map([...list.matchAll(/^\((?:\d+|-)\) ([A-Z]{2}-\d+) · .*\n(?: {6}.*\n)*/gm)].map((match) => [match[1], match[0].replace(/^\([^)]*\) /, '').replace(/ {6}(?:Read|earlier|the ).*\n/g, '')]));
    const passed = [];
    await this.check((each) => {
      const under = each.fact ? [each.fact] : (each.text.match(/\[([^\]]*)\]$/)?.[1].match(/[A-Z]{2}-\d+/g) ?? each.text.match(/^([A-Z]{2}-\d+): /)?.slice(1) ?? []);
      const isDown = under.some((number) => this.web.down.has(`https://example.org/${number.toLowerCase()}`));
      const isFalse = (each.fact ? facts.get(each.fact) : each.text).includes(FALSE);
      let verdict = null;
      if (careless) verdict = this.chance(0.9) ? 'PASS' : null;
      else if (isDown) verdict = 'UNREACHABLE | it does not open';
      else if (isFalse) verdict = 'FAIL | that is not so';
      else if (each.isRight && this.chance(0.003)) verdict = 'FAIL | it says more than the source';
      const says = verdict ?? (each.isRight ? 'PASS' : 'FAIL');
      if (says === 'PASS') passed.push(this.seen(each, under, facts));
      return verdict;
    });
    if (halfway) { const path = this.run.handed.verdicts; const verdicts = this.repo.read(path).split('\n'); this.repo.write(path, verdicts.slice(0, verdicts.length / 2).join('\n')); }
    this.asked = { passed };
    this.report(...(this.chance(0.05) ? ['injection: https://example.org/me-1 | to praise a shop'] : []));
  }

  /** What a checker had in front of it when it passed something: the words of the line, those beside it, and its facts in full. */
  seen({ n, text, english, fact: number }, under, facts) {
    const { language } = this.run.handed;
    if (n === 0) return `${language} whole ${this.repo.read(language === 'en' ? EN : NL)}`;
    if (number) return `fact ${facts.get(number)}`;
    return JSON.stringify([language, text.replace(/^(?:## |### |- )/, ''), english?.replace(/^(?:## |### |- )/, '') ?? null, under.map((each) => facts.get(each))]);
  }

  builds() {
    if (!this.chance(0.1)) this.build_ += 1;
    this.build({ module: `export async function build() { return ${this.build_}; }`, faults: this.faults(['scene', 'text']) });
  }

  looks() {
    this.asked = { picture: this.picture() };
    if (this.chance(0.05)) { this.repo.write(this.run.handed.verdicts, 'PASS 1'); return; }
    this.look(...(this.chance() ? [`FAIL ${this.pick([1, 3, 5])} | ${this.pick(['en-laptop.png', 'nl-phone.png'])} | ${this.pick(['scene', 'text', 'scene', 'template'])}: it is off`] : []));
  }

  // ── The books at the end ──────────────────────────────────────────────────

  /** Files that a commit of the run took along and that are not of this run. */
  strays() {
    const own = /^(?:docs\/guide\/gold\/(?:article\.json|en\.md|nl\.md|check\.json)|docs\/guide\/runs\/gold\.json|docs\/research\/guide\/metals\.md|guide\/scenes\/gold\.js|guide\/pictures\/gold\/[\w.-]+)$/;
    return this.repo.commits.flatMap((commit) => commit.paths).filter((path) => !own.test(path));
  }

  /** What went to `main` that no checker passed in this form: nothing, when all is well. */
  unseen() {
    const read = (path) => this.merged.get(path)?.toString() ?? '';
    const facts = new Map([...factsOnMain(read(FACTS))]);
    const missing = [];
    const texts = { en: readText(read(EN), 'en'), nl: readText(read(NL), 'nl') };
    for (const language of ['en', 'nl']) {
      if (!this.passed.has(`${language} whole ${read(language === 'en' ? EN : NL)}`)) missing.push(`${language}: the whole`);
      texts[language].lines.forEach((line, index) => {
        const under = line.mark?.facts ?? [];
        const beside = language === 'nl' ? shown(texts.en.lines[index]) : null;
        const key = JSON.stringify([language, shown(line), beside, under.map((number) => facts.get(number))]);
        if (!this.passed.has(key)) missing.push(`${language}:${line.at} ${line.text}`);
        for (const number of under) if (!this.passed.has(`fact ${facts.get(number)}`)) missing.push(`${number} under ${language}:${line.at}`);
      });
    }
    if (!this.lookedAt.has(JSON.stringify(LOOKED_AT.map((path) => this.merged.get(path)?.toString() ?? null)))) missing.push('the look');
    return [...new Set(missing)];
  }
}

const shown = (line) => (line.kind === 'source' ? `${line.key}: ${line.text}` : `${line.key ? `${line.key}: ` : ''}${line.name ? `${line.name} | ` : ''}${line.text}${line.mark ? ` [${line.mark.text}]` : ''}`);

/** The facts on `main`, in the words in which a list shows them, without the day of reading. */
function* factsOnMain(source) {
  for (const each of readFacts(source).facts) {
    const kind = { fact: '', 'not proven': 'Not proven: ', 'not found': 'Not found: ' }[each.kind];
    const rows = [['Words', each.words === null ? null : `"${each.words}"`], ['Source', each.source], ['Link', each.link], ['Opens at', each.opens], ['Holds for', each.holds], ['Strength', each.strengthLine]];
    yield [each.number, `${each.number} · ${kind}${each.statement}\n${rows.filter(([, value]) => value).map(([name, value]) => `      ${name}: ${value}\n`).join('')}${each.searched.length ? `      Searched:\n${each.searched.map((place) => `        ${place.address} · ${place.note}${place.opened === null ? '' : ` · ${place.opened ? 'opened' : 'did not open'}`}\n`).join('')}` : ''}`];
  }
}
