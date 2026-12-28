// A run of the Ring guide that a test can lead (docs/design/ring-guide.md, sections 12 to 16): the lead, who
// only does what `next` says, and stand-ins for the four agents. They work through the same commands and the
// same files as the real ones. Nothing here uses git, the network or a browser.

import { next } from '../../tools/guide/next.mjs';
import { confirmCommand, keepCommand, openCommand } from '../../tools/guide/commands.mjs';
import { readArticle } from '../../tools/guide/article.mjs';
import { noteRefusal, noteShots, noteStills, picturesIn3D } from '../../tools/guide/look.mjs';
import { readText } from '../../tools/guide/text.mjs';
import { factFile, factsFor, goodText, memoryRepo, numbered, plan, randomFrom, stills, webp, GUIDE, HOW } from './guide.js';

export const COMMON = {
  'docs/guide/guide.json': JSON.stringify(GUIDE),
  ...HOW,
  'library/designs.json': JSON.stringify({ designs: [{ id: 'classic' }, { id: 'slim' }] }),
  'library/facts.json': JSON.stringify([{ id: 'metal.gold-yellow-14k' }]),
  'docs/research/guide/metals.md': '# Facts · Metals\n',
  'docs/research/guide/choosing.md': '# Facts · Choosing and wearing\n',
};
export const PLAN = 'docs/guide/gold/article.json';
export const FACTS = 'docs/research/guide/metals.md';

/** The web: under example.org/me-1 stand the words of ME-1. What is in `down` refuses, `other` holds other text. */
export function webOf() {
  const web = {
    asked: [],
    down: new Set(),
    other: new Map(),
    pause: async () => {},
    async fetch(address) {
      web.asked.push(address);
      if (web.down.has(address) || web.down.has('*')) return new Response('no', { status: 403 });
      const name = address.split('/').at(-1).toUpperCase();
      return new Response(web.other.get(address) ?? `Before it. The words of ${name} as they stand in the source. Behind it.`, { headers: { 'content-type': 'text/plain' } });
    },
  };
  return web;
}

/** How the lines of a text stand on a list, and which English line stands beside which Dutch one. */
function truthOf(repo, id, language) {
  const linesOf = (which) => {
    const source = repo.read(`docs/guide/${id}/${which}.md`);
    return source === null ? [] : readText(source, which).lines;
  };
  const shown = (line) => `${line.kind === 'position' ? `${line.name} | ` : ''}${line.text}${line.mark && line.kind !== 'source' ? ` [${line.mark.text}]` : ''}`;
  const own = linesOf(language);
  const english = language === 'nl' ? linesOf('en').filter((line) => !line.local) : [];
  let at = 0;
  const pairs = own.map((line) => ({ shown: shown(line), beside: language === 'nl' && !line.local ? english[at++]?.text ?? null : null }));
  return ({ text, english: beside }) => pairs.some((pair) => (text === pair.shown || text.endsWith(` ${pair.shown}`)) && (!beside || !pair.beside || beside.includes(pair.beside)));
}

export class Thread {
  #read = { text: null, run: null };

  constructor({ repo = memoryRepo({ main: COMMON }), at = '2026-12-28T09:00:00Z', seed = 1, web = webOf() } = {}) {
    this.repo = repo;
    this.runPath = `docs/guide/runs/${repo.branch.slice(6)}.json`;
    this.time = Date.parse(at);
    this.random = randomFrom(seed);
    this.web = web;
    this.step = null;
  }

  get now() { return new Date(this.time); }
  later(hours) { this.time += hours * 3_600_000; return this; }
  /** The run file, parsed anew when it has changed. */
  get run() {
    const text = this.repo.read(this.runPath);
    if (text !== this.#read.text) this.#read = { text, run: JSON.parse(text) };
    return this.#read.run;
  }
  /** The article in hand: that of the run, or the one that a recheck is at. */
  get id() { return (this.repo.exists(this.runPath) && this.run.handed?.article) || 'gold'; }
  get passes() { return JSON.parse(this.repo.read(`docs/guide/${this.id}/check.json`) ?? '{}'); }
  /** The brief that the lead was told to pass on. */
  get brief() { return this.repo.read(this.step.brief); }
  get said() { return this.step.lines.join('\n'); }

  async next(options = {}) {
    this.later(0.1);
    this.step = await next({ repo: this.repo, options, now: this.now, random: this.random, web: this.web });
    return this.step;
  }

  // ── The agents ────────────────────────────────────────────────────────────

  /** The lead writes the plan. */
  plan(changes = {}) { this.repo.write(PLAN, `${JSON.stringify(plan(changes), null, 2)}\n`); return this; }

  /** The researcher writes facts and confirms them. */
  async research(facts = factsFor('gold', Object.fromEntries([1, 2, 3, 4, 5, 6].map((number) => [`ME-${number}`, { read: null }]))), numbers = ['ME-1', 'ME-2', 'ME-3', 'ME-4', 'ME-5', 'ME-6']) {
    this.repo.write(FACTS, factFile(facts));
    if (numbers.length) await this.confirm(numbers);
    return this.report();
  }

  confirm(numbers) { return confirmCommand({ repo: this.repo, numbers, now: this.now, web: this.web }); }

  /** The writer writes a text. */
  write(language, change = (text) => text) {
    const path = `docs/guide/${this.id}/${language}.md`;
    this.repo.write(path, change(this.repo.read(path) ?? goodText(language), language));
    return this.report();
  }

  keep(line, why) { return keepCommand({ repo: this.repo, line, why, now: this.now }); }

  /**
   * A checker reads its list: it opens every source and judges as a good one does, but where `but` says
   * otherwise. `but` gets `{ n, text, english, fact, isRight }`, and gives a verdict such as "FAIL | why".
   */
  async check(but = () => null, { opens = true } = {}) {
    const { language, verdicts } = this.run.handed;
    const list = this.brief;
    const isRight = truthOf(this.repo, this.id, language);
    const asked = numbered(list);
    const facts = new Set([...list.matchAll(/^\((?:\d+|-)\) ([A-Z]{2}-\d+) · /gm)].map((match) => match[1]));
    if (opens) for (const what of facts) await openCommand({ repo: this.repo, what, now: this.later(0.001).now, web: this.web });
    const lines = asked.map((each) => {
      const right = each.n === 0 || Boolean(each.fact) || isRight(each);
      const own = but({ ...each, isRight: right });
      const [verdict, why] = (own ?? (right ? 'PASS' : 'FAIL | the source says something else')).split(' | ');
      return `${verdict} ${each.n}${why ? ` | ${why}` : ''}`;
    });
    this.repo.write(verdicts, `${lines.join('\n')}\n`);
    return this.report();
  }

  /** All parts of one round, a checker for each. */
  async round(but) {
    const { n } = this.run.round;
    while (this.step.kind === 'agent' && this.run.round?.n === n) { await this.check(but); await this.next(); }
    return this.step;
  }

  /** The scene builder: the module, its stills, and what `shots` finds. */
  build({ faults = [], module = 'export async function build() {}' } = {}) {
    this.repo.write(`guide/scenes/${this.id}.js`, module);
    return this.stills(module).shots(faults).report();
  }

  /** What `stills` makes: of the scene, and of the pictures in 3D that the text names. */
  stills(of) {
    const { id, repo } = this;
    const view = readArticle(id, repo, GUIDE);
    const made = { ...(view.article.scene ? stills(id) : {}), ...Object.fromEntries(picturesIn3D(view).map(({ file }) => [`guide/pictures/${id}/${file}`, webp(1320, 348)])) };
    for (const [path, picture] of Object.entries(made)) repo.write(path, Buffer.concat([picture, Buffer.from(of)]));
    noteStills({ repo, id });
    return this;
  }

  /** What `stills` leaves when the scene does not let it make them. */
  refusesStills(why = 'The scene did not start: it is not there') { noteRefusal({ repo: this.repo, id: this.id, why }); return this; }

  shots(faults = []) { noteShots({ repo: this.repo, id: this.id, pictures: ['en-laptop.png', 'nl-phone.png', 'phone-ring.png'], faults }); return this; }

  /** The checker of the look answers its six questions. */
  look(...faults) {
    const failed = new Set(faults.map((fault) => Number(fault.split(' ')[1])));
    this.repo.write(this.run.handed.verdicts, [...[1, 2, 3, 4, 5, 6].filter((n) => !failed.has(n)).map((n) => `PASS ${n}`), ...faults].join('\n'));
    return this.report();
  }

  /** The report of the agent, with its last word: `done`, or `partial` where a test says so. */
  report(...lines) {
    if (this.step?.brief && this.run.handed) this.repo.write(this.run.handed.report, `${[...lines, ...(lines.at(-1) === 'partial' ? [] : ['done'])].join('\n')}\n`);
    return this;
  }

  /** GitHub found the change good: everything stands on `main`. */
  merge() {
    for (const [path, content] of this.repo.state.disk) if (!path.startsWith('.scratch/')) { this.repo.state.head.set(path, content); this.repo.state.main.set(path, content); }
    return this;
  }

  // ── Up to a step ──────────────────────────────────────────────────────────

  /** Leads the run up to a step of the route, with agents that make no mistake. */
  async upTo(step) {
    await this.next();
    if (step > 1) { this.plan(); await this.next(); }
    if (step > 2) { await this.research(); await this.next(); }
    if (step > 3) { this.write('en'); await this.next(); }
    if (step > 4) await this.round();
    if (step > 5) { this.write('nl'); await this.next(); }
    if (step > 6) await this.round();
    if (step > 7) { this.build(); await this.next(); }
    if (step > 8) { this.look(); await this.next(); }
    return this;
  }
}
