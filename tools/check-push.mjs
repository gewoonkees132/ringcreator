// Runs before every `git push` from a Claude Code session (wired up in .claude/settings.json).
// Exit code 2 stops the push and shows the reason below.
// A push to main goes live, and a pushed commit message cannot be taken back. So two rules
// are checked every time instead of being left to memory:
//   1. no commit about to be pushed carries AI attribution (D31);
//   2. every test passes.
// Run it by hand with `node tools/check-push.mjs`.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function stop(reason) {
  process.stderr.write(`Push stopped by tools/check-push.mjs: ${reason}\n`);
  process.exit(2);
}

// The hook passes the tool call as JSON on stdin. A command that is no push is let through.
let command = 'git push'; // run by hand: check as if pushing
if (!process.stdin.isTTY) {
  try {
    command = JSON.parse(readFileSync(0, 'utf8')).tool_input?.command ?? '';
  } catch {
    stop('the hook input could not be read.');
  }
}
if (!/\bgit\b[^\n;&|]*\bpush\b/.test(command)) process.exit(0);

// 1. Commit messages: every commit this checkout has that origin/main does not.
const log = spawnSync('git', ['log', '--format=%h %B', 'origin/main..HEAD'], { cwd: root, encoding: 'utf8' });
const messages = log.status === 0
  ? log.stdout
  : spawnSync('git', ['log', '--format=%h %B'], { cwd: root, encoding: 'utf8' }).stdout ?? '';
const banned = [/^\s*co-authored-by:/im, /^\s*(\u{1F916}\s*)?generated with\b/imu, /noreply@anthropic\.com/i];
for (const pattern of banned) {
  if (pattern.test(messages)) {
    stop(`a commit message matches ${pattern}. Commit messages carry no AI attribution (D31). Reword that commit, then push again.`);
  }
}

// 2. Tests.
const tests = spawnSync('npm', ['test'], { cwd: root, encoding: 'utf8', shell: true });
if (tests.status !== 0) {
  const tail = `${tests.stdout ?? ''}\n${tests.stderr ?? ''}`.trim().split('\n').slice(-40).join('\n');
  stop(`the tests fail, and every push to main goes live.\n${tail}`);
}
