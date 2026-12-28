// The tool of the Ring guide (docs/design/ring-guide.md, section 11): its command line. What a command does
// stands in tools/guide/. Here its words are read, and it gets the disk, git, the web and the clock.
//
//   node tools/guide.mjs <command>      without a command it says which there are, and changes nothing
//
// Everything it has to say goes to standard output, one reason per line. Exit code 0 is good, 1 is not.

import { spawnSync } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openCamera } from './guide/camera.mjs';
import { checkCommand, confirmCommand, keepCommand, openCommand } from './guide/commands.mjs';
import { due } from './guide/due.mjs';
import { gateCommand } from './guide/gate.mjs';
import { gitHub } from './guide/hub.mjs';
import { land } from './guide/land.mjs';
import { LIMITS } from './guide/limits.mjs';
import { live } from './guide/live.mjs';
import { makeCommand } from './guide/make.mjs';
import { next } from './guide/next.mjs';
import { shotsCommand, stillsCommand } from './guide/photos.mjs';
import { pictureCommand } from './guide/picture.mjs';
import { gitRepo } from './guide/repo.mjs';
import { runOf } from './guide/runs.mjs';
import { statusCommand } from './guide/status.mjs';
import { failed, withdraw, withdrawFrom } from './guide/withdraw.mjs';

const file = fileURLToPath(import.meta.url);
const root = resolve(dirname(file), '..');
/** This checkout. A trial, and a pull request that goes to another branch, name that one in the place of `main`. */
const here = () => gitRepo(root, { main: process.env.GUIDE_MAIN || 'main' });
const web = {
  fetch: (...call) => fetch(...call),
  lookup: async (host) => (await lookup(host, { all: true })).map(({ address }) => address),
  pause: (ms) => new Promise((done) => setTimeout(done, ms)),
  /** The rest of the sources is for a next call (section 20). */
  isLate: () => performance.now() > LIMITS.opening,
};
/** What the hook of a session runs before a push. It does not see a push from here (section 18). A trial is not for the tests. */
function checkPush() {
  const { status, stdout, stderr, error } = spawnSync(process.execPath, [join(root, 'tools/check-push.mjs')], {
    cwd: root, input: JSON.stringify({ tool_input: { command: 'git push' } }), encoding: 'utf8', env: { ...process.env, GUIDE_MAIN: '', GUIDE_TURN: '' }, maxBuffer: 50_000_000, windowsHide: true,
  });
  return { ok: status === 0, lines: (error?.message ?? `${stdout}${stderr}`).trim().split('\n') };
}
/** What `land`, `live` and `withdraw` work with. */
const all = (repo) => ({ repo, hub: gitHub(root, { main: repo.onto }), clock: { now: () => new Date(), pause: web.pause }, test: checkPush, web, openCamera });

/** What a command takes, and how many words come behind each of its options. */
const USE = {
  open: { how: 'open <fact or address> [--find "<words>"] [--from <number>]', words: 1, options: { find: 1, from: 1 } },
  confirm: { how: 'confirm <facts>, as in `confirm ME-1 ME-2`', words: 1, many: true },
  picture: { how: 'picture <fact> <address>', words: 2 },
  check: { how: 'check [facts, en or nl]', words: 0, many: true },
  keep: { how: 'keep <line> "<why>"', words: 2, many: true },
  next: { how: 'next [--wake] [--stop "<why>"] [--resume <step> "<the owner\'s words>"] [--give-up "<the owner\'s words>"]', words: 0, options: { wake: 0, stop: 1, resume: 2, 'give-up': 1 } },
  status: { how: 'status', words: 0 },
  stills: { how: 'stills <id>', words: 1 },
  shots: { how: 'shots <id>', words: 1 },
  gate: { how: 'gate, or gate <branch> <commit>', words: 0, many: true },
  land: { how: 'land', words: 0 },
  live: { how: 'live', words: 0 },
  withdraw: { how: 'withdraw <id> "<why>"', words: 2 },
  due: { how: 'due', words: 0 },
  make: { how: 'make, which is `npm run guide`', words: 0 },
};

/** The words of a command and its options. An option takes the words behind it as they are, also when they begin with a hyphen. */
function read({ words: least, many = false, options: known = {} }, args) {
  const words = [];
  const options = {};
  for (let at = 0; at < args.length; at += 1) {
    const name = args[at].match(/^--([a-z][a-z-]*)$/)?.[1];
    if (!name) { words.push(args[at]); continue; }
    if (!Object.hasOwn(known, name)) return { wrong: `it does not know --${name}` };
    options[name] = args.slice(at + 1, at + 1 + known[name]);
    at += known[name];
  }
  if (words.length < least) return { wrong: 'something is missing' };
  if (!many && words.length > least) return { wrong: `"${words[least]}" is one word too many: what belongs together stands between quotes` };
  return { words, options };
}

const DO = {
  make: () => makeCommand({ repo: here(), now: new Date() }),
  open: ({ words: [what], options }) => openCommand({ repo: here(), what, now: new Date(), web, find: options.find?.[0] || null, from: Math.max(0, Number(options.from?.[0]) || 0) }),
  confirm: ({ words }) => confirmCommand({ repo: here(), numbers: words.flatMap((word) => word.split(',')).filter(Boolean), now: new Date(), web }),
  picture: ({ words: [number, address] }) => pictureCommand({ repo: here(), number, address, web }),
  check: ({ words }) => checkCommand({ repo: here(), what: words.join(' ') || null, now: new Date() }),
  keep: ({ words: [line, ...why] }) => keepCommand({ repo: here(), line, why: why.join(' '), now: new Date() }),
  status: () => statusCommand({ repo: here(), now: new Date() }),
  stills: ({ words: [id] }) => stillsCommand({ repo: here(), id, openCamera }),
  shots: ({ words: [id] }) => shotsCommand({ repo: here(), id, now: new Date(), openCamera }),
  gate({ words }) {
    if (words.length % 2 || words.length > 2) return wrong('gate', 'it takes a branch and a commit, or neither');
    const repo = here();
    return gateCommand({ repo, own: repo.onto === 'main' ? repo : gitRepo(root), branch: words[0], commit: words[1], now: new Date() });
  },
  async next({ options }) {
    const [step, words] = options.resume ?? [];
    const orders = {
      wake: 'wake' in options,
      ...('stop' in options ? { stop: options.stop[0] ?? '' } : {}),
      ...('give-up' in options ? { giveUp: options['give-up'][0] ?? '' } : {}),
      ...('resume' in options ? { resume: /^\d+$/.test(step ?? '') ? Number(step) : NaN, words } : {}),
    };
    // What it was asked is done already when it starts itself anew.
    return outcome(await next({ repo: here(), options: orders, now: new Date(), random: Math.random, web }), 'next');
  },
  land: async () => outcome(await land(all(here())), 'land'),
  live: async () => outcome(await live(all(here())), 'live'),
  due: () => outcome(due({ repo: here(), now: new Date() }), 'due'),
  async withdraw({ words: [id, why] }) {
    const repo = here();
    const name = runOf(repo.branch);
    try {
      if (name?.kind === 'withdraw' && name.id === id) return outcome(await withdraw({ ...all(repo), why }), 'withdraw', id, why);
      // This checkout is at work on something else, and its tool may be another one than that of `main`.
      return withdrawFrom({ repo, id, why, now: new Date(), run: (folder) => call(folder, ['withdraw', id, why]) });
    } catch (error) { return failed({ repo, id, why, error }); }
  },
};

/** Runs the tool that stands in a checkout, in a process of its own. */
function call(folder, words, env = {}) {
  const { status, stdout, error } = spawnSync(process.execPath, [join(folder, 'tools/guide.mjs'), ...words], { cwd: folder, encoding: 'utf8', env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 50_000_000, windowsHide: true });
  return { ok: status === 0, lines: [(error?.message ?? stdout).trimEnd()] };
}

/** What a command found, or what the tool that `main` has by now finds in its place: then the one on disk is another one than the one that runs. */
function outcome({ kind, lines }, ...words) {
  if (kind !== 'again') return { ok: kind !== 'wrong', lines };
  const turn = Number(process.env.GUIDE_TURN || 0) + 1;
  if (turn > 5) throw new Error('it started itself anew five times');
  const fresh = call(root, words, { GUIDE_TURN: String(turn) });
  return { ok: fresh.ok, lines: [...lines, ...fresh.lines] };
}

/** A call that cannot be followed. */
const wrong = (command, why) => ({ ok: false, lines: [`${why[0].toUpperCase()}${why.slice(1)}. Its use: ${USE[command].how}`] });

async function run([command, ...args]) {
  if (command === undefined) return { ok: true, lines: ['The commands of the Ring guide. What each does stands in section 11 of docs/design/ring-guide.md.', ...Object.values(USE).map(({ how }) => `  ${how}`)] };
  const use = Object.hasOwn(USE, command) ? USE[command] : null;
  if (!use) return { ok: false, lines: [`There is no command "${command}". There are: ${Object.keys(USE).join(', ')}`] };
  const call = read(use, args);
  if (call.wrong) return wrong(command, call.wrong);
  return DO[command](call);
}

try {
  const { ok, lines } = await run(process.argv.slice(2));
  console.log(lines.join('\n'));
  process.exitCode = ok ? 0 : 1;
} catch (error) {
  console.log(`This is a fault in the tool itself, not in your work: ${error.stack}`);
  process.exitCode = 1;
}
