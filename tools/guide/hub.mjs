// What `land` and `live` ask of GitHub (docs/design/ring-guide.md, section 18), through the program `gh` that is signed
// in on this computer. Like git in repo.mjs it is handed in, so that a test can put another one in its place.

import { spawnSync } from 'node:child_process';
import { NoAnswer } from './repo.mjs';

const WAIT = 60_000;
/** So many lines of a log are passed on. */
const LAST = 30;

const ask = (root) => (args, input) => spawnSync('gh', args, {
  cwd: root, input, encoding: 'utf8', timeout: WAIT, windowsHide: true, maxBuffer: 200_000_000, env: { ...process.env, GH_PROMPT_DISABLED: '1', NO_COLOR: '1' },
});

/** What a check run says, in the three words that count. Only "success" lets a commit on `main`. */
const stateOf = ({ status, conclusion }) => (status !== 'completed' ? 'running' : conclusion === 'success' ? 'green' : 'red');

/**
 * What of a log says why: from where Node sums up the tests that failed, or else the last lines before the job gave up. It
 * goes without its colours and the times in front, and what comes after that is tidying.
 */
export function lastLines(log) {
  const lines = log.replace(/^\uFEFF/, '').replace(/\u001B\[[0-?]*[ -/]*[@-~]/g, '').split(/\r?\n/).map((line) => line.replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z ?/, '')).filter((line) => line.trim());
  const end = lines.findLastIndex((line) => line.startsWith('##[error]'));
  const own = lines.slice(0, end < 0 ? undefined : end + 1);
  const failing = own.findLastIndex((line) => /^\W*failing tests:/.test(line));
  return failing < 0 ? own.slice(-LAST) : own.slice(failing, failing + LAST);
}

/**
 * The repository of a checkout on GitHub.
 * @param {string} root
 * @param {{ main?: string, gh?: (args: string[], input?: string) => { status: number|null, stdout: string, stderr: string, error?: Error } }} [options]
 *   `main` is the branch where a run goes
 */
export function gitHub(root, { main = 'main', gh = ask(root) } = {}) {
  /** One question. `gh` itself fills in whose repository this is. */
  function api(path, { method = 'GET', body = null, isText = false, mayFail = false } = {}) {
    const { status, stdout, stderr, error } = gh(['api', '--method', method, ...(isText ? ['--allow-escape-sequences'] : []), ...(body ? ['--input', '-'] : []), `repos/{owner}/{repo}/${path}`], body ? JSON.stringify(body) : undefined);
    if (mayFail && !error) return null;
    if (error || status !== 0) throw new NoAnswer(`gh ${method} ${path}: ${error?.message ?? (stderr.trim().split('\n')[0] || `it ended with ${status}`)}`);
    return isText ? stdout : stdout.trim() ? JSON.parse(stdout) : null;
  }
  const readPull = (pull) => ({ number: pull.number, url: pull.html_url, state: pull.merged_at ? 'merged' : pull.state, isLocked: pull.locked });

  return {
    /**
     * The newest pull request of a branch, or null.
     * @returns {{ number: number, url: string, state: 'open'|'closed'|'merged', isLocked: boolean }|null}
     */
    pull(branch) {
      const [newest] = api(`pulls?state=all&sort=created&direction=desc&per_page=1&base=${main}&head={owner}:${branch}`);
      return newest ? readPull(newest) : null;
    },
    open: ({ branch, title, body }) => readPull(api('pulls', { method: 'POST', body: { title, head: branch, base: main, body } })),
    lock: (number) => { api(`issues/${number}/lock`, { method: 'PUT' }); },

    /**
     * The newest check of this name on a commit, from the app that makes it: anybody's app can call a check `tests`.
     * @returns {{ id: number, state: 'running'|'green'|'red', at: string }|null}
     */
    check(commit, { name, app }) {
      const own = api(`commits/${commit}/check-runs?check_name=${encodeURIComponent(name)}&filter=latest&per_page=100`).check_runs.filter((run) => run.app?.slug === app);
      const newest = own.sort((one, other) => other.id - one.id)[0];
      return newest ? { id: newest.id, state: stateOf(newest), at: newest.completed_at ?? newest.started_at } : null;
    },
    // A check of GitHub Actions has the number of its job.
    attemptOf: (id) => api(`actions/jobs/${id}`).run_attempt,
    rerun: (id) => { api(`actions/jobs/${id}/rerun`, { method: 'POST' }); },
    /** The last lines of a job. When GitHub does not give them, that is said in their place: the reason to stop stays. */
    logOf(id) {
      try { return lastLines(api(`actions/jobs/${id}/logs`, { isText: true })); } catch (error) { return [`its log cannot be read: ${error.message}`]; }
    },

    /** A branch that is gone already is as good. */
    removeBranch: (branch) => { api(`git/refs/heads/${branch}`, { method: 'DELETE', mayFail: true }); },
  };
}
