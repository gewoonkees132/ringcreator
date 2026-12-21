// The maths ban of ARCHITECTURE.md: core/ gives the same bytes in every engine, so it
// never uses the functions the language standard lets an engine approximate, nor `**`
// (which is Math.pow). It uses core/math.js instead. Math.sqrt, abs, floor, round, min,
// max, trunc, sign and fround are exactly specified and allowed.
// After Vasecreator's test of the same name. Only the owner changes this rule.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const BANNED = /Math\.(sin|cos|tan|asin|acos|atan2?|sinh|cosh|tanh|asinh|acosh|atanh|exp|expm1|log|log1p|log2|log10|pow|cbrt|hypot|random)\b|\*\*/;

const withoutComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

const CORE = new URL('../core/', import.meta.url);
const files = readdirSync(CORE, { recursive: true }).map(String).filter((name) => /\.m?js$/.test(name));

test('core code avoids engine-dependent maths', () => {
  for (const name of files) {
    const code = withoutComments(readFileSync(new URL(name.replaceAll('\\', '/'), CORE), 'utf8'));
    assert.doesNotMatch(code, BANNED, `core/${name}`);
  }
});

test('the ban catches what it is about, and lets exact maths through', () => {
  const caught = ['Math.sin(a)', 'Math.cos(a)', 'Math.tan(a)', 'Math.atan(a)', 'Math.atan2(y, x)', 'Math.asin(a)',
    'Math.acos(a)', 'Math.exp(a)', 'Math.log(a)', 'Math.pow(2, 3)', 'Math.hypot(x, y)', 'Math.cbrt(a)',
    'Math.random()', 'a ** 2', 'a **= 2'];
  for (const code of caught) assert.match(withoutComments(code), BANNED, code);
  const allowed = ['Math.sqrt(a)', 'Math.abs(a)', 'Math.floor(a)', 'Math.round(a)', 'Math.min(a, b)', 'Math.max(a, b)',
    'Math.trunc(a)', 'Math.sign(a)', 'Math.fround(a)', 'Math.PI', 'a * b', 'a * -b',
    '// Math.sin(a) in a comment', '/* a ** 2 in a comment */'];
  for (const code of allowed) assert.doesNotMatch(withoutComments(code), BANNED, code);
});

test('the ban reads the modules that exist', () => {
  assert.ok(files.includes('math.js'), 'core/math.js was not read');
});
