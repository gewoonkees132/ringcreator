// The tool of the Ring guide (docs/design/ring-guide.md, section 11): its command line. What a command does
// stands in tools/guide/. Here its words are read, and it gets the disk, git, the web and the clock.
//
//   node tools/guide.mjs <command>      without a command (`npm run guide`) it makes the pages
//
// Everything it has to say goes to standard output, one reason per line. Exit code 0 is good, 1 is not.

import { spawnSync } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openCamera } from './guide/camera.mjs';
import { checkCommand, confirmCommand, keepCommand, openCommand } from './guide/commands.mjs';
import { makeCommand } from './guide/make.mjs';
import { next } from './guide/next.mjs';
import { shotsCommand, stillsCommand } from './guide/photos.mjs';
import { pictureCommand } from './guide/picture.mjs';
import { gitRepo } from './guide/repo.mjs';
import { statusCommand } from './guide/status.mjs';

const file = fileURLToPath(import.meta.url);
const root = resolve(dirname(file), '..');
const web = {
  fetch: (...call) => fetch(...call),
  lookup: async (host) => (await lookup(host, { all: true })).map(({ address }) => address),
  pause: (ms) => new Promise((done) => setTimeout(done, ms)),
};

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
  make: { how: '`npm run guide`, without a command', words: 0 },
};
/** What is still to be built, with its step in section 25. */
const LATER = { gate: 6, land: 6, live: 6, withdraw: 6, due: 9 };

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
  make: () => makeCommand({ repo: gitRepo(root), now: new Date() }),
  open: ({ words: [what], options }) => openCommand({ repo: gitRepo(root), what, now: new Date(), web, find: options.find?.[0] || null, from: Math.max(0, Number(options.from?.[0]) || 0) }),
  confirm: ({ words }) => confirmCommand({ repo: gitRepo(root), numbers: words.flatMap((word) => word.split(',')).filter(Boolean), now: new Date(), web }),
  picture: ({ words: [number, address] }) => pictureCommand({ repo: gitRepo(root), number, address, web }),
  check: ({ words }) => checkCommand({ repo: gitRepo(root), what: words.join(' ') || null, now: new Date() }),
  keep: ({ words: [line, ...why] }) => keepCommand({ repo: gitRepo(root), line, why: why.join(' '), now: new Date() }),
  status: () => statusCommand({ repo: gitRepo(root), now: new Date() }),
  stills: ({ words: [id] }) => stillsCommand({ repo: gitRepo(root), id, openCamera }),
  shots: ({ words: [id] }) => shotsCommand({ repo: gitRepo(root), id, now: new Date(), openCamera }),
  async next({ options }) {
    const [step, words] = options.resume ?? [];
    const orders = {
      wake: 'wake' in options,
      ...('stop' in options ? { stop: options.stop[0] ?? '' } : {}),
      ...('give-up' in options ? { giveUp: options['give-up'][0] ?? '' } : {}),
      ...('resume' in options ? { resume: /^\d+$/.test(step ?? '') ? Number(step) : NaN, words } : {}),
    };
    const { kind, lines } = await next({ repo: gitRepo(root), options: orders, now: new Date(), random: Math.random, web });
    return kind === 'again' ? anew(lines) : { ok: kind !== 'wrong', lines };
  },
};

/** The tool on disk is another one than the one that runs: `next` goes on in a fresh process. What it was asked is done already. */
function anew(lines) {
  const turn = Number(process.env.GUIDE_TURN ?? 0) + 1;
  if (turn > 5) throw new Error('it started itself anew five times');
  const fresh = spawnSync(process.execPath, [file, 'next'], { cwd: root, encoding: 'utf8', env: { ...process.env, GUIDE_TURN: String(turn) }, stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 50_000_000 });
  return { ok: fresh.status === 0, lines: [...lines, (fresh.stdout ?? fresh.error?.message ?? '').trimEnd()] };
}

async function run([command = 'make', ...args]) {
  if (Object.hasOwn(LATER, command)) return { ok: false, lines: [`\`${command}\` is not built yet: it comes with step ${LATER[command]} of section 25 of docs/design/ring-guide.md`] };
  const use = Object.hasOwn(USE, command) ? USE[command] : null;
  if (!use) return { ok: false, lines: [`There is no command "${command}". There are: ${Object.keys(USE).join(', ')}`] };
  const call = read(use, args);
  if (call.wrong) return { ok: false, lines: [`${call.wrong[0].toUpperCase()}${call.wrong.slice(1)}. Its use: ${use.how}`] };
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
