// What goes live. Cloudflare publishes every committed file that .assetsignore does
// not name (design document, section 19). This test keeps that set to the app and the
// Ring guide: nothing else slips onto the site, and no part of them is kept off it.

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
// The Ring guide (docs/design/ring-guide.md, section 5): its pages, what they share, the scenes and the pictures.
const GUIDE = [
  /^(?:en\/guide|nl\/gids)\/(?:[a-z0-9-]+\/)?index\.html$/,
  /^guide\/(?:guide\.css|page\.js|scene\.js|links\.json)$/,
  /^guide\/scenes\/[a-z0-9-]+\.js$/,
  /^guide\/pictures\/[a-z0-9-]+\/[A-Za-z0-9-]+\.(?:webp|jpg|svg)$/,
];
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
const isGuide = (path) => GUIDE.some((pattern) => pattern.test(path));

test('git lists the files of the repository', () => {
  assert.equal(listed.status, 0, listed.stderr);
  assert.ok(files.includes('core/math.js'), 'core/math.js was not listed');
});

test('only the app and the Ring guide are published', () => {
  assert.deepEqual(published.filter((path) => !isApp(path) && !isGuide(path)), []);
  assert.ok(published.includes('guide/guide.css'));
  for (const path of ['en/guide/14k-or-18k-gold/index.html', 'nl/gids/index.html', 'guide/scenes/karat.js', 'guide/pictures/mens-rings/HI-3.webp']) assert.ok(isGuide(path) && !ignored(path), path);
  // The texts, the facts and the tool stay off the site, and so does what does not belong to the guide.
  for (const path of ['docs/guide/karat/en.md', 'docs/research/guide/metals.md', 'tools/guide.mjs']) assert.ok(ignored(path), path);
  for (const path of ['en/index.html', 'en/guide/notes.txt', 'nl/gids/a/b/index.html', 'guide/karat.js', 'guide/pictures/karat.webp', 'guide/pictures/karat/page.html']) assert.equal(isGuide(path), false, path);
});

test('no part of them is kept off the site', () => {
  assert.deepEqual(files.filter((path) => (isApp(path) || isGuide(path)) && ignored(path)), []);
});

test('.assetsignore names everything that is not for a visitor', () => {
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
