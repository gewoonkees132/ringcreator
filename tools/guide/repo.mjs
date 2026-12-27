// What the tool of the Ring guide asks of git and of the disk (docs/design/ring-guide.md, sections 12 and 18).
// Every other module gets this object handed in, so that a test can put a repository in memory in its place.
//
// Paths are those of the repository, with a slash. `.scratch/` is never a change: what is in there stays here.

import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { isMade } from './runs.mjs';

const MAIN = 'refs/remotes/origin/main';
const FETCH = 90_000;
/** What the guide reads of a commit is mostly this, so it is fetched in one go. */
const TOGETHER = /^docs\/(?:guide|research\/guide)\//;
/** A list of paths goes to git over its input: a command line has a longest length. */
const PATHS = ['--pathspec-from-file=-', '--pathspec-file-nul'];

/** Git answers in English, asks nothing, and works on the folder it is called for, also when a hook of git started us. */
function environment() {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', LC_ALL: 'C' };
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_PREFIX']) delete env[name];
  return env;
}

/** Runs git, and throws with its reason when it ends with another code than it may. */
function git(root, args, { input, encoding = 'utf8', timeout, codes = [0] } = {}) {
  const done = spawnSync('git', ['--literal-pathspecs', ...args], { cwd: root, input: input === undefined ? undefined : Buffer.from(input), encoding, timeout, env: environment(), maxBuffer: 1_000_000_000, windowsHide: true });
  if (done.error) throw new Error(`git ${args[0]} did not run: ${done.error.code === 'ETIMEDOUT' ? `no answer after ${timeout / 1_000} seconds` : done.error.message}`);
  if (!codes.includes(done.status)) throw new Error(`git ${args[0]}: ${`${done.stderr}`.trim() || `${done.stdout}`.trim() || `it ended with ${done.status}`}`);
  return done;
}

const split = (text) => text.split('\0').filter(Boolean);

/** Another program, such as a virus scanner, can hold a file for a moment on Windows. */
function patiently(act) {
  for (let tries = 0; ; tries += 1) {
    try { return act(); } catch (error) {
      if (tries >= 20 || !['EPERM', 'EACCES', 'EBUSY'].includes(error.code)) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
}

const readers = (readBytes) => ({ readBytes, read: (path) => readBytes(path)?.toString('utf8') ?? null });

/** The files of a folder on disk. */
export function filesOnDisk(root) {
  const orNothing = (nothing, act) => { try { return act(); } catch (error) { if (['ENOENT', 'ENOTDIR', 'EISDIR'].includes(error.code)) return nothing; throw error; } };
  return {
    ...readers((path) => orNothing(null, () => readFileSync(join(root, path)))),
    exists: (path) => existsSync(join(root, path)),
    list: (folder) => orNothing([], () => readdirSync(join(root, folder)).sort()),
  };
}

/** The files of a commit, read without checking it out. `forget` is for when the name may stand for another commit. */
function filesOfCommit(root, ref) {
  let names = null;
  const contents = new Map();
  const tree = () => {
    names ??= new Map(split(git(root, ['ls-tree', '-r', '-z', ref]).stdout).map((entry) => { const [head, path] = entry.split('\t'); return [path, head.split(' ')[2]]; }));
    return names;
  };
  const fetchAll = (paths) => {
    const { stdout } = git(root, ['cat-file', '--batch'], { input: paths.map((path) => `${tree().get(path)}\n`).join(''), encoding: 'buffer' });
    let at = 0;
    for (const path of paths) {
      const start = stdout.indexOf('\n', at) + 1;
      const size = Number(stdout.toString('latin1', at, start - 1).split(' ')[2]);
      contents.set(path, stdout.subarray(start, start + size));
      at = start + size + 1;
    }
  };
  return {
    ...readers((path) => {
      if (!tree().has(path)) return null;
      if (!contents.has(path)) fetchAll(TOGETHER.test(path) ? [...tree().keys()].filter((name) => TOGETHER.test(name)) : [path]);
      return contents.get(path);
    }),
    exists: (path) => tree().has(path),
    list: (folder) => [...new Set([...tree().keys()].filter((path) => path.startsWith(`${folder}/`)).map((path) => path.slice(folder.length + 1).split('/')[0]))].sort(),
    forget() { names = null; contents.clear(); },
  };
}

/**
 * The checkout in a folder, with its git.
 * @param {string} root
 * @returns `read`, `readBytes`, `exists`, `list`, `write`, `append` and `remove` work on the files as they are; `main` reads those of
 *   `origin/main` as last fetched; the rest is said where it stands
 */
export function gitRepo(root) {
  const at = (path) => join(root, path);
  const branch = git(root, ['symbolic-ref', '--short', '-q', 'HEAD'], { codes: [0, 1] }).stdout.trim() || null;
  const main = filesOfCommit(root, MAIN);

  return {
    branch,
    ...filesOnDisk(root),
    main,

    /** A file is there as a whole or as it was, also when the tool is cut off here. */
    write(path, content) {
      const fresh = at(`.scratch/guide/writing-${process.pid}.tmp`);
      mkdirSync(dirname(fresh), { recursive: true });
      mkdirSync(dirname(at(path)), { recursive: true });
      writeFileSync(fresh, content);
      patiently(() => renameSync(fresh, at(path)));
    },
    append(path, content) {
      mkdirSync(dirname(at(path)), { recursive: true });
      patiently(() => appendFileSync(at(path), content));
    },
    /** Takes a file away, and the folders that it leaves empty with it, as git does. */
    remove(path) {
      patiently(() => rmSync(at(path), { force: true }));
      for (let folder = dirname(path); folder !== '.'; folder = dirname(folder)) try { rmdirSync(at(folder)); } catch { return; }
    },

    /** Gets the newest `main` from GitHub: `{ ok, why }`. */
    fetch() {
      for (let tries = 0; ; tries += 1) {
        try {
          git(root, ['fetch', '--quiet', '--no-tags', '--no-auto-maintenance', 'origin', `+refs/heads/main:${MAIN}`], { timeout: FETCH });
          main.forget();
          return { ok: true };
        } catch (error) {
          // Another worktree of this repository may be fetching at this very moment.
          if (tries || !/lock/.test(error.message)) return { ok: false, why: error.message.split('\n')[0] };
        }
      }
    },

    /** The files that differ from the last commit, new ones included. */
    changes: () => split(git(root, ['status', '--porcelain', '-z', '--untracked-files=all', '--no-renames']).stdout).map((entry) => entry.slice(3)).filter((path) => !path.startsWith('.scratch/')).sort(),

    /** Commits these files as they are now, also the ones that are gone, and nothing else. */
    commit(paths, message) {
      const input = paths.join('\0');
      git(root, ['add', '--all', ...PATHS], { input });
      git(root, ['commit', '--quiet', '--only', '-m', message, ...PATHS], { input });
    },

    /** Keeps these files in a folder, and makes them again what they were in the last commit. */
    putAside(paths, folder) {
      for (const path of paths) if (existsSync(at(path))) cpSync(at(path), at(`${folder}/${path}`), { recursive: true });
      const before = filesOfCommit(root, 'HEAD');
      const [known, fresh] = [paths.filter((path) => before.exists(path)), paths.filter((path) => !before.exists(path))];
      if (known.length) git(root, ['restore', '--source=HEAD', '--staged', '--worktree', ...PATHS], { input: known.join('\0') });
      if (fresh.length) git(root, ['rm', '--cached', '-r', '--quiet', '--ignore-unmatch', ...PATHS], { input: fresh.join('\0') });
      for (const path of fresh) patiently(() => rmSync(at(path), { recursive: true, force: true }));
    },

    /**
     * Merges `main` as it was last fetched. What `npm run guide` makes is taken from `main`, because it is made
     * anew anyway. With any other conflict everything stays as it was.
     * @returns {{ moved: boolean, conflicts: string[], tool: boolean }} `tool` says that the tool itself is another one now
     */
    bringMain() {
      if (git(root, ['merge-base', '--is-ancestor', MAIN, 'HEAD'], { codes: [0, 1] }).status === 0) return { moved: false, conflicts: [], tool: false };
      const before = git(root, ['rev-parse', 'HEAD']).stdout.trim();
      const merge = git(root, ['merge', '--quiet', '--no-edit', '--ff', MAIN], { codes: [0, 1, 2, 128] });
      if (merge.status !== 0) {
        const conflicts = [...new Set(split(git(root, ['diff', '--name-only', '--diff-filter=U', '-z']).stdout))].sort();
        if (!conflicts.length) throw new Error(`main cannot be merged: ${(merge.stderr || merge.stdout).trim()}`);
        const own = conflicts.filter((path) => !isMade(path));
        if (own.length) {
          git(root, ['merge', '--abort']);
          return { moved: true, conflicts: own, tool: false };
        }
        const theirs = filesOfCommit(root, MAIN);
        const [there, gone] = [conflicts.filter((path) => theirs.exists(path)), conflicts.filter((path) => !theirs.exists(path))];
        if (there.length) git(root, ['checkout', MAIN, ...PATHS], { input: there.join('\0') });
        if (gone.length) git(root, ['rm', '--quiet', '--force', ...PATHS], { input: gone.join('\0') });
        git(root, ['commit', '--quiet', '--no-edit', '--cleanup=strip']);
      }
      const tool = split(git(root, ['diff', '--name-only', '-z', before, 'HEAD', '--', 'tools/guide.mjs', 'tools/guide']).stdout);
      return { moved: true, conflicts: [], tool: tool.length > 0 };
    },

    /** The other branches of runs on this computer, `{ branch, files }` each: as they are in their worktree, or else in their last commit. */
    others: () => git(root, ['for-each-ref', '--format=%(refname:lstrip=2)%09%(worktreepath)', 'refs/heads/guide/']).stdout.split('\n').filter(Boolean)
      .map((line) => line.split('\t'))
      .filter(([name]) => name !== branch)
      .map(([name, folder]) => ({ branch: name, files: folder && existsSync(folder) ? filesOnDisk(folder) : filesOfCommit(root, `refs/heads/${name}`) })),
  };
}
