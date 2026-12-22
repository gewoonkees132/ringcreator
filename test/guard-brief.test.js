// tools/guard-brief.mjs: only the update-brief agent edits docs/brief.md, and nothing else.
// It runs as Claude Code runs it: the tool call as JSON on stdin, exit code 2 refuses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const guard = (input) => spawnSync(process.execPath, [join(root, 'tools/guard-brief.mjs')], { input, encoding: 'utf8' }).status;
const edit = (file, caller = {}) => guard(JSON.stringify({ cwd: root, tool_input: { file_path: file }, ...caller }));
const agent = (name) => ({ agent_id: 'a1', agent_type: name });
const BRIEF = join(root, 'docs', 'brief.md');

test('the session itself and every other agent are refused the brief', () => {
  assert.equal(edit(BRIEF), 2);
  assert.equal(edit(BRIEF.replaceAll('\\', '/')), 2);
  assert.equal(edit('docs/brief.md'), 2);
  assert.equal(edit(`${root}/core/../docs/Brief.md`), 2);
  assert.equal(edit(BRIEF, agent('builder')), 2);
  assert.equal(edit(join(root, '.claude/worktrees/x/docs/brief.md'), agent('builder')), 2);
  assert.equal(edit(BRIEF, { agent_type: 'update-brief' }), 2, 'a whole session started as the agent has no agent_id');
});

test('update-brief may edit the brief and no other file', () => {
  assert.equal(edit(BRIEF, agent('update-brief')), 0);
  assert.equal(edit(join(root, 'docs/design/ux-and-architecture.md'), agent('update-brief')), 2);
  assert.equal(edit(join(root, '.claude/settings.json'), agent('update-brief')), 2);
});

test('other files are left alone, and input that cannot be read is refused', () => {
  assert.equal(edit(join(root, 'docs/build-plan.md')), 0);
  assert.equal(edit(join(root, 'docs/my-brief.md')), 0);
  assert.equal(edit(join(root, 'core/ops.js'), agent('builder')), 0);
  assert.equal(guard('x'), 2);
});
