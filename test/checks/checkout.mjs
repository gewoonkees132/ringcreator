// The checkout these checks stand in, wherever they are called from, and the app as it was at another
// commit, to hold the work of today against. That one is a copy in the temp folder of the computer: it is
// made once for every commit, and only read after that.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
/** Where the checks write: out of git and off the site. */
export const SCRATCH = join(ROOT, '.scratch', 'checks');

function git(args, { cwd = ROOT, optional = false } = {}) {
  const { status, stdout, stderr, error } = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (error) throw new Error(`git does not start: ${error.message}`);
  if (status !== 0 && !optional) throw new Error(`git ${args.join(' ')}: ${stderr.trim()}`);
  return status === 0 ? stdout.trim() : null;
}

/** The commit that is meant: any name git knows, or without one the place where this branch left `main`. */
export function commitOf(name) {
  if (name) return git(['rev-parse', '--verify', `${name}^{commit}`]);
  for (const main of ['origin/main', 'main']) {
    const base = git(['merge-base', 'HEAD', main], { optional: true });
    if (base) return base;
  }
  return git(['rev-parse', 'HEAD']);
}

/** A commit in words: its number, its day and its first line. */
export const wordsOf = (commit) => git(['log', '-1', '--date=short', '--format=%h of %ad, "%s"', commit]);

// Everything a picture of the app hangs on, with the shots that are taken of it.
const APP = ['core', 'render', 'store', 'ui', 'worker', 'library', 'i18n', 'vendor', 'index.html', 'app.css', 'print.css', 'main.js', 'boot.js', 'icon.svg', '_headers', 'tools/shots.mjs'];
/** The app of a commit: a mark that is the same for every commit with the same app, and the day it was last changed, as 2026-12-28. */
export const appOf = (commit) => ({
  mark: createHash('sha256').update(git(['ls-tree', commit, '--', ...APP])).digest('hex').slice(0, 12),
  day: git(['log', '-1', '--format=%cs', commit, '--', ...APP]),
});

/** The folder with the app as it was at a commit. */
export function checkoutOf(commit) {
  const home = join(tmpdir(), 'ringcreator-checks');
  const folder = join(home, commit.slice(0, 12));
  if (existsSync(folder)) return folder;
  mkdirSync(home, { recursive: true });
  // Under another name until it is whole, so that a check that broke off, or runs beside this one, leaves nothing half.
  const half = mkdtempSync(join(home, 'half-'));
  git(['clone', '-q', '--shared', '--no-checkout', ROOT, half], { cwd: home });
  git(['-c', 'advice.detachedHead=false', 'checkout', '-q', '--detach', commit], { cwd: half });
  try {
    renameSync(half, folder);
  } catch (error) {
    rmSync(half, { recursive: true, force: true });
    if (!existsSync(folder)) throw error;
  }
  return folder;
}

const MODULES = ['band', 'design', 'details', 'files', 'library', 'measure', 'ops', 'profile', 'stl'];

/** The core of a checkout, with its own library: everything its modules give, in one object. */
export async function coreOf(root) {
  const load = (path) => import(pathToFileURL(join(root, path)).href);
  const [{ loadLibrary }, ...modules] = await Promise.all(['tools/load-library.mjs', ...MODULES.map((name) => `core/${name}.js`)].map(load));
  return Object.assign({ library: loadLibrary() }, ...modules);
}
