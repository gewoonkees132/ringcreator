// A real repository for the tests of the Ring guide that need git (docs/design/ring-guide.md, sections 11, 12
// and 18): a bare `origin`, and a checkout of it on the branch of a run, with the tool in it. All of it stands
// in a folder of its own. No network, no browser.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMMON } from './guide-run.js';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export function git(where, ...args) {
  const done = spawnSync('git', args, { cwd: where, encoding: 'utf8' });
  assert.equal(done.status, 0, `git ${args.join(' ')}: ${done.stderr}`);
  return done.stdout.trim();
}
export const put = (where, files) => {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(where, path)), { recursive: true });
    writeFileSync(join(where, path), content);
  }
};
export const read = (where, path) => (existsSync(join(where, path)) ? readFileSync(join(where, path), 'utf8') : null);
/** Runs the tool that stands in a checkout. */
export const tool = (where, ...args) => spawnSync(process.execPath, [join(where, 'tools/guide.mjs'), ...args], { cwd: where, encoding: 'utf8' });

/** Makes the repository. From then on git takes its settings from there, in this process too: the ones of this computer say nothing about the tool. */
export function makeRepository() {
  const folder = mkdtempSync(join(tmpdir(), 'guide-git-'));
  const [origin, work] = ['origin.git', 'work'].map((name) => join(folder, name));
  const settings = join(folder, 'gitconfig');
  Object.assign(process.env, { GIT_CONFIG_GLOBAL: settings, GIT_CONFIG_NOSYSTEM: '1' });
  writeFileSync(settings, '[user]\n\tname = Test\n\temail = test@example.org\n[init]\n\tdefaultBranch = main\n[core]\n\tautocrlf = false\n[receive]\n\tdenyCurrentBranch = ignore\n');
  git(folder, 'init', '-q', '--bare', origin);
  git(folder, 'clone', '-q', origin, work);
  put(work, { ...COMMON, '.gitignore': '.scratch/\n', 'library/x.json': '1\n' });
  cpSync(join(root, 'tools'), join(work, 'tools'), { recursive: true });
  git(work, 'add', '-A');
  git(work, 'commit', '-qm', 'the beginning');
  git(work, 'push', '-q', 'origin', 'HEAD:main');
  git(work, 'checkout', '-q', '-b', 'guide/gold');
  return {
    folder,
    origin,
    work,
    /** Somebody else brings something to `main`; null takes a file away. */
    onMain(files, message = 'a change') {
      // A worktree of the bare repository itself: what is committed there stands on its `main` at once.
      const other = join(folder, 'other');
      if (!existsSync(other)) git(origin, 'worktree', 'add', '-q', other, 'main');
      git(other, 'reset', '-q', '--hard'); // a push moved `main`, and not the files here
      for (const [path, content] of Object.entries(files)) if (content === null) rmSync(join(other, path)); else put(other, { [path]: content });
      git(other, 'add', '-A');
      git(other, 'commit', '-qm', message);
    },
    remove: () => rmSync(folder, { recursive: true, force: true }),
  };
}
