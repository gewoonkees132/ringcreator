// What goes live. Cloudflare publishes every committed file that .assetsignore does
// not name (design document, section 19). This test keeps that set to the app itself:
// nothing else slips onto the site, and no part of the app is kept off it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// The app: these folders, and these files at the root.
const APP_FOLDERS = ['core/', 'render/', 'store/', 'worker/', 'ui/', 'library/', 'i18n/', 'vendor/'];
const APP_FILES = ['index.html', 'boot.js', 'app.css', 'print.css', 'main.js', 'icon.svg', 'LICENSE', 'robots.txt', 'sitemap.xml'];
// Read by Cloudflare itself and never served.
const READ_BY_CLOUDFLARE = ['_headers', '.assetsignore'];

// What section 19 keeps off the site, plus .claude/ (settings and agent files) and git's own two files.
const MUST_IGNORE = ['server/', 'test/', 'tools/', 'docs/', '.scratch/', '.git/', '.github/', '.claude/',
  'node_modules/', 'package.json', '*.md', '.gitignore', '.gitattributes'];

const patterns = readFileSync(join(ROOT, '.assetsignore'), 'utf8')
  .split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));

// .assetsignore follows .gitignore. This test understands the two forms the file uses:
// `name/` is a folder of that name at any depth, and `name` or `*.ext` is a file or folder
// of that name at any depth. The third test below refuses any other form.
const glob = (pattern) => new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replaceAll('*', '[^/]*')}$`);
function ignored(path) {
  const parts = path.split('/');
  return patterns.some((pattern) => {
    const folderOnly = pattern.endsWith('/');
    const match = glob(folderOnly ? pattern.slice(0, -1) : pattern);
    return (folderOnly ? parts.slice(0, -1) : parts).some((part) => match.test(part));
  });
}

// Every file a commit would hold: tracked, or new and not ignored by git.
const listed = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' });
const files = listed.stdout.split('\n').filter((path) => path && existsSync(join(ROOT, path)));
const published = files.filter((path) => !ignored(path) && !READ_BY_CLOUDFLARE.includes(path));

const isApp = (path) => APP_FILES.includes(path) || APP_FOLDERS.some((folder) => path.startsWith(folder));

test('git lists the files of the repository', () => {
  assert.equal(listed.status, 0, listed.stderr);
  assert.ok(files.includes('core/math.js'), 'core/math.js was not listed');
});

test('only the app is published', () => {
  assert.deepEqual(published.filter((path) => !isApp(path)), []);
});

test('no part of the app is kept off the site', () => {
  assert.deepEqual(files.filter((path) => isApp(path) && ignored(path)), []);
});

test('.assetsignore names everything that is not the app', () => {
  for (const entry of MUST_IGNORE) assert.ok(patterns.includes(entry), `.assetsignore misses ${entry}`);
});

test('.assetsignore uses only the forms this test understands', () => {
  for (const pattern of patterns) {
    assert.match(pattern, /^[^/!\\]+\/?$/, `"${pattern}": write a name, a name with *, or a folder name ending in /`);
  }
  assert.ok(ignored('docs/brief.md') && ignored('server/worker.js') && ignored('README.md') && ignored('core/notes.md'));
  assert.ok(ignored('.claude/settings.json') && ignored('package.json') && ignored('.scratch/x/y.png'));
  assert.ok(!ignored('core/math.js') && !ignored('vendor/three-r188/LICENSE') && !ignored('index.html'));
});
