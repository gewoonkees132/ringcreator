// The checks beside `npm test`: what takes longer, or needs Chrome or Cura. One command for all of them, from any
// folder, in every checkout and on every computer with Node and git:
//
//   node test/check.mjs                    what there is, with the options of each
//   node test/check.mjs random --seed 3    one of them
//   node test/check.mjs size same          several, one after the other
//   node test/check.mjs all                all of them; the pictures take long
//
// A check that says something is good first found the faults it put in itself. Exit code 1: something is wrong.
// Exit code 2: a check could not run, and the message says what it misses.

import { parseArgs } from 'node:util';

process.stdout.on('error', () => process.exit()); // whoever reads along has seen enough, as with `| head`

const NAMES = ['quick', 'size', 'same', 'random', 'slice', 'pictures'];

const checks = new Map(await Promise.all(NAMES.map(async (name) => [name, await import(`./checks/${name}.mjs`)])));
const [args, names] = [process.argv.slice(2), []];
while (args.length && !args[0].startsWith('-')) names.push(args.shift());
const chosen = names.includes('all') ? NAMES : names;
const unknown = chosen.filter((name) => !checks.has(name));

if (!chosen.length || unknown.length) {
  if (unknown.length) console.error(`There is no check "${unknown.join('", "')}".\n`);
  console.log('node test/check.mjs <check> [<check> …] [options]\n');
  for (const [name, { about, usage }] of checks) console.log(`${name.padEnd(10)}${about}\n${' '.repeat(10)}${usage}\n`);
  console.log(`${'all'.padEnd(10)}every one of them, one after the other`);
  process.exit(unknown.length ? 2 : 0);
}

// An option is for the checks that know it. One that none of them knows is a mistake.
// Two checks can know the same option with another start value, so those come in later, for each check by itself.
const optionsOf = (some) => Object.fromEntries(some.flatMap((name) => Object.entries(checks.get(name).options)).map(([key, { default: _, ...option }]) => [key, option]));
let values;
try {
  ({ values } = parseArgs({ args, options: optionsOf(chosen) }));
} catch (error) {
  console.error(`${error.message}\nThe options of ${chosen.join(' and ')}: ${Object.keys(optionsOf(chosen)).map((key) => `--${key}`).join(', ')}`);
  process.exit(2);
}
let code = 0;
for (const name of chosen) {
  const { about, options, run } = checks.get(name);
  console.log(`${name}: ${about}`);
  const began = Date.now();
  try {
    const mine = Object.fromEntries(Object.entries(options).map(([key, option]) => [key, values[key] ?? option.default]).filter(([, value]) => value !== undefined));
    const isGood = await run(mine, (line) => console.log(`  ${line.replaceAll('\n', '\n  ')}`));
    console.log(`  ${isGood ? 'Good' : 'NOT GOOD'}, in ${Math.round((Date.now() - began) / 1000)} s.\n`);
    if (!isGood) code = Math.max(code, 1);
  } catch (error) {
    console.error(`  This check could not run. ${error.message}\n`);
    code = 2;
  }
}
process.exitCode = code;
