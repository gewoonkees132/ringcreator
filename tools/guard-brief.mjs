// Runs before every file edit in a Claude Code session (wired up in .claude/settings.json).
// docs/brief.md holds the owner's own decisions. Only the update-brief agent may edit it, and
// that agent may edit nothing else. An "ask" rule in the settings then still shows the owner
// every change: this guard only refuses, it never approves.
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const AGENT = 'update-brief';

/** Exit code 2 refuses the edit; Claude Code hands the text to the agent as the reason. */
function refuse(reason) {
  process.stderr.write(`Refused by tools/guard-brief.mjs: ${reason}\n`);
  process.exit(2);
}

let call;
try {
  call = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  refuse('the hook input could not be read.');
}

const file = resolve(call.cwd ?? root, call.tool_input?.file_path ?? '');
const name = relative(root, file).replaceAll('\\', '/').toLowerCase(); // Windows ignores case
const isAgent = Boolean(call.agent_id) && call.agent_type === AGENT;

if (isAgent && name !== 'docs/brief.md') refuse(`the ${AGENT} agent edits docs/brief.md only.`);
// A worktree holds a copy of the brief: that one is refused as well.
if (!isAgent && /(^|\/)docs\/brief\.md$/.test(name)) {
  refuse(`docs/brief.md is edited by the ${AGENT} agent only, for a decision the owner made. Hand it the change.`);
}
