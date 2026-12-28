// What the tool of the Ring guide asks of git and of the disk (docs/design/ring-guide.md, sections 12 and 18).
// Every other module gets this object handed in, so that a test can put a repository in memory in its place.
//
// Paths are those of the repository, with a slash. `.scratch/` is never a change: what is in there stays here.

import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { isMade } from './runs.mjs';

/** GitHub, or the line to it, did not answer as it should: that is a reason to try again later, and no fault of the tool. */
export class NoAnswer extends Error {}

const FETCH = 90_000;
/** No command of git here holds its lock so long: one that is older was left behind by a git that was cut off. */
const LEFT_BEHIND = 60_000;
/** The tree of a repository in which nothing stands yet. */
const NOTHING = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
/** What the guide reads of a commit is mostly this, so it is fetched in one go. */
const TOGETHER = /^docs\/(?:guide|research\/guide)\//;
/** Where this tool makes a worktree, in the checkout that asked for it. */
const WORKTREES = '.scratch/guide/worktrees';
/** A list of paths goes to git over its input: a command line has a longest length. */
const PATHS = ['--pathspec-from-file=-', '--pathspec-file-nul'];

/** Git answers in English, asks nothing, and works on the folder it is called for, also when a hook of git started us. */
function environment() {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', LC_ALL: 'C' };
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_PREFIX']) delete env[name];
  return env;
}

/** Runs git, and throws with its reason when it ends with another code than it may. Without `codes` it may end with any. */
function git(root, args, { input, encoding = 'utf8', timeout, codes = [0] } = {}) {
  const done = spawnSync('git', ['--literal-pathspecs', ...args], { cwd: root, input: input === undefined ? undefined : Buffer.from(input), encoding, timeout, env: environment(), maxBuffer: 1_000_000_000, windowsHide: true });
  if (done.error) throw new Error(`git ${args[0]} did not run: ${done.error.code === 'ETIMEDOUT' ? `no answer after ${timeout / 1_000} seconds` : done.error.message}`);
  if (codes && !codes.includes(done.status)) throw new Error(`git ${args[0]}: ${`${done.stderr}`.trim() || `${done.stdout}`.trim() || `it ended with ${done.status}`}`);
  return done;
}

const split = (text) => text.split('\0').filter(Boolean);
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** Another program, such as a virus scanner, can hold a file for a moment on Windows. */
function patiently(act) {
  for (let tries = 0; ; tries += 1) {
    try { return act(); } catch (error) {
      if (tries >= 20 || !['EPERM', 'EACCES', 'EBUSY'].includes(error.code)) throw error;
      pause(50);
    }
  }
}

/** Waits until no other git is at work on the files of this checkout, and takes a lock away that one has left behind. */
function unlock(root) {
  const lock = resolve(root, git(root, ['rev-parse', '--git-path', 'index.lock']).stdout.trim());
  for (;;) {
    const since = statSync(lock, { throwIfNoEntry: false })?.mtimeMs;
    if (since === undefined) return;
    if (Date.now() - since > LEFT_BEHIND) { rmSync(lock, { force: true }); return; }
    pause(100);
  }
}

/** Whether a worktree was made by this tool. */
const isOurs = (path) => path.replaceAll('\\', '/').includes(`/${WORKTREES}/`);
/** One of ours gets its `.scratch` once it is whole, and loses that first. Without it git was cut off while it filled the folder, or while it was taken away. */
const isWhole = (path) => ['.git', '.scratch'].every((name) => existsSync(join(path, name)));
const clear = (path) => rmSync(path, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });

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
 * @param {{ main?: string }} [options] another branch in the place of `main`, for a trial and for a pull request that goes to one
 * @returns `read`, `readBytes`, `exists`, `list`, `write`, `append` and `remove` work on the files as they are; `main` reads those of
 *   `origin/main` as last fetched; the rest is said where it stands
 */
export function gitRepo(root, { main: name = 'main' } = {}) {
  // Git would take the checkout around it, and the tool would work on that one.
  if (!existsSync(join(root, '.git'))) throw new Error(`${root} is no checkout`);
  const MAIN = `refs/remotes/origin/${name}`;
  const at = (path) => join(root, path);
  const branchHere = () => git(root, ['symbolic-ref', '--short', '-q', 'HEAD'], { codes: [0, 1] }).stdout.trim() || null;
  let branch = branchHere();
  const overTheLine = (args, options) => { try { return git(root, args, { timeout: FETCH, ...options }); } catch (error) { throw new NoAnswer(error.message); } };
  const main = { ...filesOfCommit(root, MAIN), commit: () => git(root, ['rev-parse', MAIN]).stdout.trim() };
  /** Where a branch is checked out: null when it is nowhere, and undefined when there is no such branch. */
  const folderOf = (other) => {
    const [line] = git(root, ['for-each-ref', '--format=%(refname)%09%(worktreepath)', `refs/heads/${other}`]).stdout.split('\n').filter(Boolean);
    return line === undefined ? undefined : line.split('\t')[1] || null;
  };
  /** Takes away a worktree, also one of which only a part is there or that git has locked. */
  const dismiss = (path) => {
    clear(join(path, '.scratch'));
    clear(path);
    git(root, ['worktree', 'remove', '--force', '--force', path]);
  };

  /** Whether the tool of one commit is another one than that of the next. */
  const isOtherTool = (before, after) => split(git(root, ['diff', '--name-only', '-z', before, after, '--', 'tools/guide.mjs', 'tools/guide']).stdout).length > 0;

  return {
    /** The branch that is checked out, and null when there is none. */
    get branch() { return branch; },
    ...filesOnDisk(root),
    main,
    /** The branch that stands in the place of `main`: that is where a run goes. */
    onto: name,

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
          git(root, ['fetch', '--quiet', '--no-tags', '--no-auto-maintenance', 'origin', `+refs/heads/${name}:${MAIN}`], { timeout: FETCH });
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

    /** Puts right what a broken turn has left: a lock of git goes, and an open merge is undone. Says whether there was one: `bringMain` does it again as a whole. What stands beside it stays. */
    settle() {
      unlock(root);
      const isOpen = git(root, ['rev-parse', '--verify', '--quiet', 'MERGE_HEAD'], { codes: [0, 1] }).status === 0;
      if (isOpen) git(root, ['merge', '--abort']);
      return isOpen;
    },

    /**
     * Merges `main` as it was last fetched. What `npm run guide` makes is taken from `main`, because it is made
     * anew anyway. With any other conflict everything stays as it was.
     * @param {{ remade?: (path: string) => boolean, kept?: (path: string) => boolean }} [options] what else is made anew, and of which files
     *   the version of this branch stays
     * @returns {{ moved: boolean, conflicts: string[], tool: boolean }} `tool` says that the tool itself is another one now
     */
    bringMain({ remade = isMade, kept = () => false } = {}) {
      if (git(root, ['merge-base', '--is-ancestor', MAIN, 'HEAD'], { codes: [0, 1] }).status === 0) return { moved: false, conflicts: [], tool: false };
      const before = git(root, ['rev-parse', 'HEAD']).stdout.trim();
      const merge = git(root, ['merge', '--quiet', '--no-edit', '--ff', MAIN], { codes: [0, 1, 2, 128] });
      if (merge.status !== 0) {
        const conflicts = [...new Set(split(git(root, ['diff', '--name-only', '--diff-filter=U', '-z']).stdout))].sort();
        if (!conflicts.length) throw new Error(`main cannot be merged: ${(merge.stderr || merge.stdout).trim()}`);
        const own = conflicts.filter((path) => !remade(path) && !kept(path));
        if (own.length) {
          git(root, ['merge', '--abort']);
          return { moved: true, conflicts: own, tool: false };
        }
        /** Ends the conflict in these files with the version that one side has, also when that side has none. */
        const take = (side, paths) => {
          const files = filesOfCommit(root, side);
          const [there, gone] = [paths.filter((path) => files.exists(path)), paths.filter((path) => !files.exists(path))];
          if (there.length) git(root, ['checkout', side, ...PATHS], { input: there.join('\0') });
          if (gone.length) git(root, ['rm', '--quiet', '--force', ...PATHS], { input: gone.join('\0') });
        };
        take('HEAD', conflicts.filter(kept));
        take(MAIN, conflicts.filter((path) => !kept(path)));
        git(root, ['commit', '--quiet', '--no-edit', '--cleanup=strip']);
      }
      return { moved: true, conflicts: [], tool: isOtherTool(before, 'HEAD') };
    },

    /**
     * Checks out another branch here: one of this repository, or a new one at `main` as it was last fetched. Without a name it goes to
     * that `main` itself, on no branch. What is not committed has to be put aside first.
     * @returns {{ tool: boolean }} whether the tool itself is another one there
     */
    goTo(other = null) {
      const before = git(root, ['rev-parse', 'HEAD']).stdout.trim();
      if (other === null) git(root, ['switch', '--quiet', '--detach', MAIN]);
      else if (folderOf(other) === undefined) git(root, ['switch', '--quiet', '--no-track', '--create', other, MAIN]);
      else git(root, ['switch', '--quiet', '--ignore-other-worktrees', other]); // git may still think of a folder that is gone
      branch = branchHere();
      return { tool: isOtherTool(before, 'HEAD') };
    },

    /**
     * What a commit brings: its files, which of them the branch changed since it last took `main` in, and whether that was the newest one.
     * @returns {{ files: object, changed: { path: string, mode: string }[], hasMain: boolean }|null} null when there is no such commit here;
     *   `mode` is that of git: 100644 for an ordinary file, 000000 for one that is gone
     */
    change(commit = 'HEAD') {
      const own = git(root, ['rev-parse', '--verify', '--quiet', '--end-of-options', `${commit}^{commit}`], { codes: [0, 1, 128] }).stdout.trim();
      if (!own) return null;
      const base = git(root, ['merge-base', MAIN, own], { codes: [0, 1] }).stdout.trim();
      const entries = split(git(root, ['diff-tree', '-r', '-z', '--no-renames', base || NOTHING, own]).stdout);
      const changed = Array.from({ length: entries.length / 2 }, (_, index) => ({ path: entries[2 * index + 1], mode: entries[2 * index].split(' ')[1] }));
      return { files: filesOfCommit(root, own), changed, hasMain: base === git(root, ['rev-parse', MAIN]).stdout.trim() };
    },

    /** The commit that is checked out. */
    head: () => git(root, ['rev-parse', 'HEAD']).stdout.trim(),

    /** The commit on which a branch of GitHub stands, and null when it is not there. */
    headOf: (other) => overTheLine(['ls-remote', 'origin', `refs/heads/${other}`]).stdout.split('\t')[0] || null,

    /**
     * Brings a branch of GitHub to the commit that is checked out, never by force.
     * @returns {{ ok: boolean, isBehind?: boolean, why?: string }} `isBehind` says that the branch there has something that is not in this commit
     */
    push(other) {
      const { status, stdout, stderr } = overTheLine(['push', '--porcelain', 'origin', `HEAD:refs/heads/${other}`], { codes: null });
      if (status === 0) return { ok: true };
      // What GitHub itself says stands behind "remote:". The rest is what git makes of it.
      const said = [...stderr.matchAll(/^remote: *(.*\S) *$/gm)].map(([, text]) => text).filter((text) => /\w/.test(text));
      return { ok: false, isBehind: /\[rejected\]/.test(stdout), why: (said.length ? said : [(stdout.match(/^!.*$/m)?.[0] ?? stderr.trim().split('\n')[0]).trim()]).join(' ') };
    },

    /**
     * The worktree in which a branch is checked out, or a new one when there is none. A branch that is not there yet begins at `main` as it was last fetched.
     * @returns {{ path: string, files: object }}
     */
    openWorktree(other) {
      const there = folderOf(other);
      if (there && existsSync(there) && (!isOurs(there) || isWhole(there))) return { path: there, files: filesOnDisk(there) };
      if (there) dismiss(there); // maybe in another checkout than this one
      const path = at(`${WORKTREES}/${other.split('/').at(-1)}`);
      clear(path);
      // With --force also when git still thinks of a folder that is gone, and twice when it has locked that.
      git(root, ['worktree', 'add', '--quiet', '--force', '--force', ...(there === undefined ? ['--no-track', '-b', other, path, MAIN] : [path, other])]);
      mkdirSync(join(path, '.scratch'), { recursive: true });
      return { path, files: filesOnDisk(path) };
    },
    /** Takes away a worktree that `openWorktree` made, and its branch. One that somebody made in another place stays as it is. */
    closeWorktree(other) {
      const path = folderOf(other);
      if (!path || !isOurs(path)) return;
      dismiss(path);
      git(root, ['branch', '-D', other]);
    },

    /** The other branches of runs on this computer, `{ branch, files, folder }` each: as they are in their worktree, or else in their last commit, and then without a folder. */
    others: () => git(root, ['for-each-ref', '--format=%(refname:lstrip=2)%09%(worktreepath)', 'refs/heads/guide/']).stdout.split('\n').filter(Boolean)
      .map((line) => line.split('\t'))
      .filter(([name]) => name !== branch)
      .map(([name, at]) => { const folder = at && existsSync(at) ? at : null; return { branch: name, folder, files: folder ? filesOnDisk(folder) : filesOfCommit(root, `refs/heads/${name}`) }; }),
  };
}
