// A yearly check of the Ring guide that a test can lead (docs/design/ring-guide.md, section 20). On `main` two live
// articles rest on one theme: gold on ME-1 to ME-4, and silver on ME-4 to ME-7. On ME-8 rests nothing, and ME-9 is
// what was not found for gold.

import { readFacts } from '../../tools/guide/facts.mjs';
import { judge } from '../../tools/guide/gate.mjs';
import { makeCommand } from '../../tools/guide/make.mjs';
import { fact, goodText, memoryRepo, notFound, numbered, webp, withPicture } from './guide.js';
import { FACTS, Thread, webOf } from './guide-run.js';
import { changeText, liveTheme, withFact } from './guide-whole.js';

/** A Monday, 273 days after the sources were read. */
export const MONDAY = '2027-09-27';
export const RUN = 'recheck-metals-2027-09-27';
export const numbers = (from, to) => Array.from({ length: to - from + 1 }, (_, index) => `ME-${from + index}`);
export const ON = { gold: { on: numbers(1, 4) }, silver: { on: numbers(4, 7) } };
/** The facts of the theme, with something else in those that a test names, and `more` behind them. */
export const factsWith = (changes = {}) => [
  ...numbers(1, 8).map((number, index) => fact(number, { ...(index < 6 ? { answers: `gold ${index + 1}` } : {}), ...changes[number] })), notFound('ME-9', { answers: 'gold 6' }), ...(changes.more ?? [])];
export const mainWith = (changes) => liveTheme(ON, factsWith(changes));
export const LIVE = mainWith();
/** The picture in 3D that `silverWith` gives to silver. */
export const COLOURS = 'guide/pictures/silver/colours.webp';
/** Silver with a picture in 3D, whose names and words rest on ME-5, and its figure on ME-4. Without a scene it stands in the place of that. */
export const silverWith = ({ scene = true } = {}) => {
  const text = (language) => withPicture(language, goodText(language, { facts: ON.silver.on, perSection: 3 })).replaceAll('[ME-1]', '[ME-5]').replaceAll('[ME-2]', '[ME-4]').replace(scene ? /$^/ : /::: scene[\s\S]*?\n:::\n\n/, '');
  return { ...ON.silver, ...(scene ? {} : { article: { scene: undefined } }), en: text('en'), nl: text('nl'), pictures: { [COLOURS]: webp(1320, 348) } };
};
/** Where the words of a fact stand, and where was looked for ME-9. */
export const at = (number) => `https://example.org/${number.toLowerCase()}`;
export const FIGURES = 'https://example.org/figures';

export class Recheck extends Thread {
  constructor({ main = LIVE, day = MONDAY, run = RUN, web = webOf(), others = [], files = {}, seed } = {}) {
    super({ repo: memoryRepo({ branch: `guide/${run}`, main, others, files }), at: `${day}T09:00:00Z`, web, seed });
    this.others = others;
  }
  get facts() { return new Map(readFacts(this.repo.read(FACTS)).facts.map((each) => [each.number, each])); }
  /** The lead comes back at once: `next` itself lets six minutes go by. */
  soon(options) { return this.later(-0.08).next(options); }
  read(path) { return this.repo.read(path); }
  text(id, language) { return this.repo.read(`docs/guide/${id}/${language}.md`); }
  /** What the step is, who does it, and for which article. */
  get what() { const { kind, step, agent, command } = this.step; return [kind, step, agent ?? command ?? null, this.run.handed?.article ?? null]; }
  /** The researcher writes a fact anew, and confirms it where it did not fall. */
  async correct(number, fields) {
    this.repo.write(FACTS, withFact(this.repo.read(FACTS), number, fact(number, { read: null, ...fields })));
    if (!fields.extra) await this.confirm([number]);
    return this.report();
  }
  /** What is asked of a checker: the facts by their number, and the lines. */
  get asked() { return numbered(this.brief).map(({ n, text, fact: number }) => (n === 0 ? 'the whole' : number ?? text)); }
  /** What the gate would say of the run as it is now. */
  gate() {
    makeCommand({ repo: this.repo, now: this.now });
    this.repo.commit(this.repo.changes(), 'as `land` does');
    return judge({ branch: this.repo.branch, change: this.repo.change(), main: this.repo.main, now: this.now }).reasons.map(({ what }) => what);
  }
}

/** The source of ME-4 says something else, the researcher has corrected the fact, and the run stands before its next step. */
export async function corrected(changes = {}, options = {}) {
  const run = new Recheck(options);
  run.web.other.set(at('ME-4'), 'Newer words of ME-4 stand in the source now.');
  await run.next();
  await run.correct('ME-4', { statement: 'It is harder than was thought', words: 'Newer words of ME-4 stand in the source now', answers: 'gold 4', ...changes });
  await run.next();
  return run;
}
/** A checker who finds that every line on ME-4 says something else than the fact, as long as nobody has put it right. */
export const outdated = ({ text, fact: number }) => (!number && /\[ME-4\]$/.test(text) && !/ (?:now|nu)\. \[/.test(text) ? 'FAIL | the source says that it is harder' : null);
/** The writer puts those lines right. */
export const putRight = (text, language) => changeText(text, 'ME-4', (line) => line.replace(/\.$/, language === 'en' ? ' now.' : ' nu.'));
/** Up to the look at gold: the lines on ME-4 are right again in both languages. */
export async function repaired(changes, options) {
  const run = await corrected(changes, options);
  await run.round(outdated);
  run.write('en', putRight);
  await run.next();
  await run.round(outdated);
  await run.round(outdated);
  run.write('nl', putRight);
  await run.next();
  await run.round(outdated);
  return run;
}
