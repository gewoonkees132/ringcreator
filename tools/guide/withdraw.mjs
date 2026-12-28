// `withdraw` of the Ring guide (docs/design/ring-guide.md, section 18, D195): takes an article back. Any thread can call
// it, whatever it is working on: the work is done in a worktree of its own, by the tool of `main`. It can be called again
// and again, and each time does what is left: the same `land` and `live` as for an article bring it to the site.

import { articlePath, articlesIn, readJson } from './article.mjs';
import { dayOf } from './facts.mjs';
import { land } from './land.mjs';
import { LIMITS } from './limits.mjs';
import { live, notesPath } from './live.mjs';
import { NoAnswer } from './repo.mjs';
import { backOf, backsOf, newRun, runOf, runPath, toolOf, withdrawalOf } from './runs.mjs';
import { because, onward, quotable, rest } from './work.mjs';

const DAY = 86_400_000;

/** The reason goes into a commit, a command and the file of the run, and is the same one each time. */
const oneLine = (why) => why.trim().replace(/\s+/g, ' ').slice(0, LIMITS.said).trimEnd();
const callOf = (repo, id, why) => ({ name: { kind: 'withdraw' }, id, run: { why: oneLine(why) }, tool: toolOf(repo) });

/** What the thread does when the tool itself fails: the article still stands on the site, whoever is to blame. */
export const failed = ({ repo, id, why, error }) => ({ ok: false, lines: [`This is a fault in the tool itself, and ${id} may still stand on the site: ${error.stack}`, rest(callOf(repo, id, why))] });

/**
 * Goes on with the withdrawal whose branch is checked out here.
 * @param {{ repo: object, hub: object, why: string, test: () => { ok: boolean, lines: string[] }, clock: { now: () => Date, pause: (ms: number) => Promise<void> }, web: object, openCamera: Function }} call
 * @returns {Promise<{ kind: string, step: number|null, lines: string[] }>} what `land` gives until it has merged, and then what `live` gives;
 *   `over` also when another one took the article back first
 */
export async function withdraw({ repo, hub, why, test, clock, web, openCamera }) {
  const name = runOf(repo.branch);
  const path = runPath(name.run);
  const net = repo.fetch();
  if (net.ok && repo.main.exists(path)) return live({ repo, hub, web, clock, openCamera });
  if (!readJson(repo, path)) repo.write(path, `${JSON.stringify({ ...newRun(name, clock.now()), why: oneLine(why) }, null, 2)}\n`);
  if (net.ok && readJson(repo.main, articlePath(name.id))?.status !== 'live') {
    const say = (kind, ...lines) => ({ kind, step: null, lines });
    // What this one had on GitHub leads nowhere now.
    try { if (repo.headOf(repo.branch)) hub.removeBranch(repo.branch); } catch (error) {
      if (!(error instanceof NoAnswer)) throw error;
      return say('wake', `GitHub does not answer (${error.message}).`, rest({ name, id: name.id, run: readJson(repo, path), tool: toolOf(repo) }));
    }
    repo.write(notesPath(name.run), '{ "over": true }\n');
    return say('over', `${name.id} was taken back already${because(backOf(repo.main, name.id))}.`);
  }
  return land({ repo, hub, clock, test });
}

/**
 * Takes an article back from any checkout.
 * @param {{ repo: object, id: string, why: string, now: Date, run: (folder: string) => { ok: boolean, lines: string[] } }} call `run` calls the tool that
 *   stands in a folder, with the same words
 */
export function withdrawFrom({ repo, id, why, now, run }) {
  const refuse = (line) => ({ ok: false, lines: [line] });
  if (!why?.trim()) return refuse('Say why: withdraw <id> "<why>"');
  const net = repo.fetch();
  const call = callOf(repo, id, why);
  /** Its worktree goes with its branch. When that fails, all that counts is done. */
  const close = (name) => { try { repo.closeWorktree(name); return []; } catch (error) { return [`Its worktree could not be taken away (${error.message}), and is in nobody's way.`]; } };
  if (!net.ok) return { ok: true, lines: [`GitHub does not answer (${net.why}), so ${id} still stands.`, rest(call)] };

  let branch = withdrawalOf(repo, id)?.branch;
  if (!branch) {
    const article = readJson(repo.main, articlePath(id));
    if (!article) return refuse(`There is no article ${id} on main: there are ${articlesIn(repo.main).map((each) => each.id).join(', ') || 'none'}`);
    if (article.status !== 'live') return { ok: true, lines: [`${id} was taken back already${because(backOf(repo.main, id))}.`] };
    // The same command goes on with the same withdrawal. When that one is over, a wake-up that was forgotten must not take the article back again.
    const before = backsOf(repo.main, id).find(({ file }) => file?.why && onward({ ...call, run: file }) === onward(call));
    if (before) return { ok: true, lines: [`${id} was taken back for this reason before, and a later run brought it back: this is over, and a wake-up that was for it can go. If it has to go once more, say why in other words.`, ...close(`guide/${before.run}`)] };
    // An article can be taken back, brought back and taken back again on one day.
    let day = now;
    do { branch = `guide/withdraw-${id}-${dayOf(day)}`; day = new Date(day.getTime() + DAY); } while (repo.main.exists(runPath(runOf(branch).run)));
  }
  const { path, files } = repo.openWorktree(branch);
  const { ok, lines } = run(path);
  const isOver = readJson(files, notesPath(runOf(branch).run))?.over;
  return { ok, lines: [`This goes on in ${path}, on the branch ${branch}.`, ...lines, ...(isOver ? close(branch) : [])] };
}
