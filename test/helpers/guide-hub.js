// GitHub in memory, for the tests of `land`, `live` and `withdraw` (docs/design/ring-guide.md, section 18): pull
// requests, checks and what comes of them. A test says how the checks end; `guide gate` is the gate itself.

import { gateCommand } from '../../tools/guide/gate.mjs';
import { NoAnswer } from '../../tools/guide/repo.mjs';

/** @param {object} repo what `memoryRepo` gives */
export function memoryHub(repo) {
  const state = { pulls: [], checks: new Map(), reruns: [], removed: [], offline: false, /** So often GitHub is asked before it says that a pull request has merged. */ slow: 0 };
  let last = 100;
  const answer = (act) => (...args) => { if (state.offline) throw new NoAnswer('no answer'); return act(...args); };
  const checkOf = (id) => [...state.checks.values()].find((check) => check.id === id);
  return {
    state,
    pull: answer((branch) => {
      const pull = state.pulls.findLast((each) => each.branch === branch);
      if (pull?.state === 'open' && repo.main.commit() === repo.headOf(branch)) { if (state.slow > 0) state.slow -= 1; else pull.state = 'merged'; }
      return pull ? { ...pull } : null;
    }),
    open: answer(({ branch, title, body }) => {
      const number = state.pulls.length + 21;
      const pull = { number, url: `https://github.com/someone/something/pull/${number}`, branch, title, body, state: 'open', isLocked: false };
      state.pulls.push(pull);
      return { ...pull };
    }),
    lock: answer((number) => { state.pulls.find((each) => each.number === number).isLocked = true; }),
    check: answer((commit, { name }) => { const check = state.checks.get(`${commit} ${name}`); return check ? { ...check } : null; }),
    attemptOf: answer((id) => checkOf(id).attempt),
    // Every time that a job runs it has another number.
    rerun: answer((id) => { const check = checkOf(id); state.reruns.push(check.name); last += 1; Object.assign(check, { id: last, state: 'running', attempt: check.attempt + 1 }); }),
    logOf: answer((id) => checkOf(id).log ?? ['the last line of its log']),
    removeBranch: answer((branch) => { state.removed.push(branch); repo.state.github.delete(branch); const pull = state.pulls.findLast((each) => each.branch === branch); if (pull?.state === 'open') pull.state = 'closed'; }),

    // ── What a test does ────────────────────────────────────────────────────

    /** The checks of a commit are now so: `{ tests: 'green', 'guide gate': 'red' }`. */
    set(commit, states, more = {}) {
      for (const [name, how] of Object.entries(states)) {
        const id = (last += 1);
        const before = state.checks.get(`${commit} ${name}`);
        state.checks.set(`${commit} ${name}`, { id, attempt: 1, at: '2026-12-28T12:00:00Z', ...before, name, state: how, ...more });
      }
    },
    /** GitHub is done with the commit that the branch has there: the tests are green, and the gate has judged. */
    finish(now) { this.set(repo.headOf(repo.branch), { tests: 'green', 'guide gate': gateCommand({ repo, now }).ok ? 'green' : 'red' }, { at: now.toISOString() }); },
    close(number) { state.pulls.find((each) => each.number === number).state = 'closed'; },
  };
}
