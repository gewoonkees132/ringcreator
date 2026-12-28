// The run of the Ring guide that is under hand (docs/design/ring-guide.md, sections 12 and 18): what the route, `land`
// and `live` know of it, the words in which its commands are named, and its commits.

import { articlePath, checkPath, readArticle, readJson, textPath } from './article.mjs';
import { dayOf, factPath } from './facts.mjs';
import { mayChange, runPath, toolOf } from './runs.mjs';

export const NAMES = { en: 'English', nl: 'Dutch' };
/** What may take minutes, and how many. */
export const MINUTES = { stills: 2, shots: 10, land: 10, live: 10, withdraw: 10 };

/** `id` is the article in hand. The run of an article has one, and a recheck goes `about` one after the other: without one it is about the theme. */
export function contextOf({ repo, name, now, random, web }) {
  // One that was damaged here is no work of a run: it is put aside a moment later.
  const guide = readJson(repo, 'docs/guide/guide.json') ?? readJson(repo.main, 'docs/guide/guide.json');
  const read = new Map();
  const ctx = {
    repo, name, now, random, web, guide, id: name.id ?? null,
    tool: toolOf(repo),
    today: dayOf(now),
    said: [],
    run: null,
    /** Why the run stops, once what is in hand has been taken in. */
    stop: null,
    halt(why) { ctx.stop = why; },
    /** The article as the files have it at this moment, with the facts of its theme. */
    get view() {
      const { id } = this;
      const theme = this.run?.theme ?? null;
      const sources = [theme, ...[articlePath(id), textPath(id, 'en'), textPath(id, 'nl'), ...guide.themes.map(factPath)].map((path) => repo.read(path))];
      if (sources.some((source, index) => source !== read.get(id)?.sources[index])) read.set(id, { sources, view: readArticle(id, repo, guide, { theme, both: name.kind === 'recheck' }) });
      return read.get(id).view;
    },
    get check() { return readJson(repo, checkPath(this.id)) ?? {}; },
    get theme() { return this.view.theme; },
    about: (id) => Object.create(ctx, { id: { value: id } }),
    /** What is counted for the article in hand by itself: `counts` of its rounds, looks and starts, and its `lines`. */
    get own() { return this.run.articles?.[this.id] ?? this.run; },
  };
  return ctx;
}

const isFor = ({ id }, step) => (each) => each.step === step && (each.article ?? id) === id;
/** The words of the owner for a step that have not reached their agent yet. */
export const wordsFor = (ctx, step) => ctx.run.words.filter(isFor(ctx, step)).map((each) => each.words);
/** They have reached it. */
export const heard = (ctx, step) => { ctx.run.words = ctx.run.words.filter((each) => !isFor(ctx, step)(each)); };

/** What stands between double quotes in a command: a shell does nothing with it. */
export const quotable = (text) => text.replace(/["`$\\]/g, "'").replace(/\s+/g, ' ');
/** The command with which the run of a branch goes on: its route, or the same command again for one that takes an article back. */
export const onward = ({ name, id, run, tool }) => (name.kind === 'withdraw' ? `${tool} withdraw ${id} "${quotable(run?.why ?? '<why>')}"` : `${tool} next`);
/** The wake-up of a thread that takes an article back. By these words the tool knows the command again once it is over (section 18). */
export const wakeUp = (ctx) => `make a wake-up with \`schedule_task\` that runs \`${onward(ctx)}\`, when this thread has none with these very words`;
/** What a thread does while nothing can be done. One that takes an article back may have no wake-up, and a mistake stands on the site meanwhile. */
export const rest = (ctx) => (ctx.name.kind === 'withdraw' ? `Tell the owner what holds it back, ${wakeUp(ctx)}, and end your turn.` : 'End your turn. The wake-up of this thread goes on from here.');
/** What goes when a run is over or stands still. The thread of the yearly check has a task for every Monday beside the wake-up of its run. */
export const wakeUpGoes = ({ name }) => (name.kind === 'recheck' ? 'delete the wake-up of this run, and let the task of every Monday stay' : 'delete the wake-up of this thread');

/** The command that takes an article back that a yearly check gave up. The name of the run is in it: the same reason in another year is another one. */
export const offCommand = (run, id) => `withdraw ${id} "${quotable(`the yearly check ${run.run} gave it up: ${run.articles[id].back}`)}"`;
/** The articles that a yearly check gave up and that still stand on the site. */
export const stillUp = ({ repo, run }) => Object.keys(run?.articles ?? {}).filter((id) => run.articles[id].back && readJson(repo.main, articlePath(id))?.status === 'live');
/** They go before anything else, whatever becomes of the run: something in them is not right. */
export const offFirst = ({ repo, run, tool }) => stillUp({ repo, run }).map((id) => `First of all: ${id} still stands on the site, and this check gave it up, because ${run.articles[id].back}. Run \`${tool} ${offCommand(run, id)}\` (up to ${MINUTES.withdraw} minutes) and do what it says, also when it asks for a wake-up of its own.`);

/** Why an article was taken back, as the run says that did it. */
export const because = (back) => (back?.why ? `, because ${back.why}` : '');

/** A turn can break off while it takes `main` in. */
export const settle = ({ repo, said }) => { if (repo.settle()) said.push('A merge with main stood open here. It was undone, and is done again as a whole.'); };

export const save = ({ repo, run }) => repo.write(runPath(run.run), `${JSON.stringify(run, null, 2)}\n`);
const stamp = (now) => now.toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-');

const WORK = [[/\/article\.json$/, 'the plan'], [/^docs\/research\//, 'the facts'], [/\/en\.md$/, 'the English text'], [/\/nl\.md$/, 'the Dutch text'],
  [/^guide\/(?:scenes|pictures)\//, 'the scene and its pictures'], [/\/check\.json$/, 'what passed its check']];

/** Commits what changed on the list of this branch, and puts the rest aside. The notes of the run go along; alone they are no reason. */
export function commit(ctx, { notes = null } = {}) {
  const { repo, run, name } = ctx;
  const changes = repo.changes();
  const isOurs = (path) => mayChange(path, { ...name, theme: run.theme, articles: Object.keys(run.articles ?? {}) });
  const strange = changes.filter((path) => !isOurs(path));
  if (strange.length) {
    const folder = `.scratch/guide/aside/${stamp(ctx.now)}`;
    repo.putAside(strange, folder);
    ctx.said.push(`Not of this run, so put aside in ${folder}/: ${strange.join(', ')}`);
  }
  const work = changes.filter((path) => isOurs(path) && path !== runPath(run.run));
  if (!work.length && !notes) return;
  if (work.length) run.commits += 1;
  save(ctx);
  const what = [...new Set(work.map((path) => WORK.find(([pattern]) => pattern.test(path))?.[1] ?? 'what the tool made'))];
  const list = name.kind === 'withdraw' ? `${name.id} is taken back${because(run)}` : what.length > 1 ? `${what.slice(0, -1).join(', ')} and ${what.at(-1)}` : what[0];
  repo.commit([...work, runPath(run.run)], `Ring guide, ${run.run}: ${[list, notes].filter(Boolean).join('; ')}`);
}

/** That its article was taken back is no conflict with the plan of a run: the plan stays as the run has it, and `bringBack` sees to the rest. */
export const planOfRun = ({ repo, id }) => (path) => path === articlePath(id) && readJson(repo.main, path)?.status === 'withdrawn';
