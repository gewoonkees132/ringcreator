// The tests that take no time, for while something is being built: `npm test` without the files that calculate
// for long. A new test file belongs to them by itself. The whole suite runs at the end of a step, before every
// push and on GitHub.

import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './checkout.mjs';

export const about = 'the tests that take no time, for while you build';
export const usage = '[--with <text>]';
export const options = { with: { type: 'string', multiple: true, default: [] } };

// Each took more than 8 s of a processor on 28 December 2026: together nine tenths of the whole suite.
const SLOW = [
  'band', 'bead-feet', 'beads', 'beads-solid', 'borders', 'borders-ring', 'describe', 'details', 'files', 'golden', 'hammered-spots', 'lines', 'lines-solid',
  'pattern', 'pattern-cut', 'pattern-largest', 'pattern-pairs', 'pattern-solid', 'picture', 'relief', 'room', 'sparkle-spots', 'stl', 'testrings', 'wax-relief', 'wax-solid',
  'guide-cli', 'guide-cli-land', 'guide-gate', 'guide-land', 'guide-next', 'guide-play', 'guide-play-yearly', 'guide-repo', 'guide-yearly',
];

export function run({ with: also }, say) {
  const all = readdirSync(join(ROOT, 'test')).filter((file) => file.endsWith('.test.js'));
  const files = all.filter((file) => !SLOW.includes(file.replace('.test.js', '')) || also.some((text) => file.includes(text)));
  const { status, stdout } = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...files.map((file) => `test/${file}`)], { cwd: ROOT, encoding: 'utf8', maxBuffer: 2 ** 28 });
  const [, tests] = /^# tests (\d+)/m.exec(stdout) ?? [];
  say(`${tests ?? 'No'} tests of ${files.length} files; ${all.length - files.length} slow files are left out. Bring one in with --with, such as --with lines.`);
  for (const [, name] of stdout.matchAll(/^\s*not ok \d+ - (.*)$/gm)) say(`  fails: ${name}`);
  return status === 0;
}
