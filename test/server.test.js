// The Cloudflare Worker and its settings (design document, section 19, and D104).
// From build step 4a the Worker serves the files only; /api/prices follows in step 7a.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../server/worker.js';

// wrangler.jsonc is JSON with comments; this file keeps each comment on a line of its own.
const settings = JSON.parse(readFileSync(new URL('../server/wrangler.jsonc', import.meta.url), 'utf8')
  .split(/\r?\n/).filter((line) => !line.trim().startsWith('//')).join('\n'));

// Stands in for Cloudflare's store of files: it answers with the address it was asked for.
function fakeAssets() {
  const asked = [];
  return {
    asked,
    fetch(request) {
      asked.push(new URL(request.url).pathname);
      return new Response('a file', { status: 200 });
    },
  };
}

test('the Worker carries the name the owner gives it in Cloudflare', () => {
  // Section 19: "name the Worker `ringcreator` (the name in server/wrangler.jsonc; the two must match)".
  assert.equal(settings.name, 'ringcreator');
  assert.equal(settings.main, 'worker.js');
  assert.match(settings.compatibility_date, /^\d{4}-\d{2}-\d{2}$/);
});

test('the files it serves are the repository root, and /api/ reaches the Worker first', () => {
  // Cloudflare runs the deploy in server/ (section 19), so the root is one folder up.
  assert.equal(settings.assets.directory, '..');
  assert.equal(settings.assets.binding, 'ASSETS');
  assert.deepEqual(settings.assets.run_worker_first, ['/api/*']);
});

test('Cloudflare keeps no logs and no traces of requests', () => {
  // Section 19: "request logs off". D78: no statistics.
  assert.equal(settings.observability.enabled, false);
  assert.equal(settings.observability.logs.enabled, false);
  assert.equal(settings.observability.logs.invocation_logs, false);
  assert.equal(settings.observability.traces.enabled, false);
});

test('prices and their store are not set up before build step 7a', () => {
  // D104: "server/ serves the files only from then on; /api/prices follows in build step 7a."
  assert.equal(settings.kv_namespaces, undefined);
  assert.equal(settings.triggers, undefined);
});

test('an address that is not under /api/ is handed to the files', async () => {
  const assets = fakeAssets();
  for (const path of ['/', '/main.js', '/nothing-here', '/apiary', '/library/prices.json']) {
    const answer = await worker.fetch(new Request(`https://ringcreator.example${path}`), { ASSETS: assets });
    assert.equal(answer.status, 200, path);
    assert.equal(await answer.text(), 'a file', path);
  }
  assert.deepEqual(assets.asked, ['/', '/main.js', '/nothing-here', '/apiary', '/library/prices.json']);
});

test('/api/ answers 404 for now, never from the files and never from a cache', async () => {
  const assets = fakeAssets();
  for (const path of ['/api', '/api/', '/api/prices', '/api/prices?x=1', '/api/anything/else']) {
    const answer = await worker.fetch(new Request(`https://ringcreator.example${path}`), { ASSETS: assets });
    assert.equal(answer.status, 404, path);
    assert.equal(answer.headers.get('Cache-Control'), 'no-store', path);
  }
  assert.deepEqual(assets.asked, []);
});
