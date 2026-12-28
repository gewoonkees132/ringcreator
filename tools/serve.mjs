// Development server. The app needs http (module workers do not load from file://),
// but no build step. It serves the repository root as the live site does, with the
// headers of _headers, so the content security policy bites here as it does there.
// /api/prices answers with the prices that ship with the app; the Worker is not run here.
// After Vasecreator's tool of the same name.
//
//   node tools/serve.mjs [port]        http://localhost:8030/

import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

/**
 * The rules of _headers: a path, then indented `Name: value` lines. A path ending in *
 * covers everything that starts with what comes before it.
 * @returns {{ path: string, headers: [string, string][] }[]}
 */
export function readHeaderRules(text) {
  const rules = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (/^\s/.test(line)) {
      const at = line.indexOf(':');
      if (at > 0 && rules.length) rules.at(-1).headers.push([line.slice(0, at).trim(), line.slice(at + 1).trim()]);
    } else {
      rules.push({ path: line.trim(), headers: [] });
    }
  }
  return rules;
}

const covers = (pattern, path) => (pattern.endsWith('*') ? path.startsWith(pattern.slice(0, -1)) : path === pattern);

/**
 * Starts the server.
 * @param {{ port?: number, made?: (path: string) => string | Buffer | null | undefined }} [options] port 0 takes any free port;
 *   `made` has what is not on the disk, or not yet, and is asked first, for a path such as `en/guide/index.html`
 * @returns {Promise<{ url: string, port: number, close: () => Promise<void> }>}
 */
export function serve({ port = 8030, made = () => null } = {}) {
  const rules = readHeaderRules(readFileSync(join(root, '_headers'), 'utf8'));
  const answer = async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let file = normalize(join(root, path === '/api/prices' ? 'library/prices.json' : path));
      if (file !== root && !file.startsWith(root + sep)) throw new Error('outside the root');
      if (path.endsWith('/')) file = join(file, 'index.html');
      let body = made(relative(root, file).replaceAll(sep, '/')) ?? null;
      if (body === null) {
        if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
        body = await readFile(file);
      }
      const headers = { 'Content-Type': types[extname(file)] || 'application/octet-stream' };
      for (const rule of rules) if (covers(rule.path, path)) for (const [name, value] of rule.headers) headers[name] = value;
      // While developing, nothing is kept: a changed file shows on the next load.
      headers['Cache-Control'] = 'no-store';
      res.writeHead(200, headers);
      res.end(body);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
    }
  };
  // This machine only. "localhost" is both 127.0.0.1 and ::1, and a browser that finds
  // one of them closed waits up to a second before it tries the other: so both are open.
  const listen = (host, onPort) => new Promise((done, failed) => {
    const server = createServer(answer);
    server.once('error', failed);
    server.listen(onPort, host, () => done(server));
  });
  const close = (server) => new Promise((closed) => { server.closeAllConnections(); server.close(() => closed()); });
  return listen('127.0.0.1', port).then(async (first) => {
    const actual = first.address().port;
    // Where there is no ::1, or its port is taken, 127.0.0.1 alone will do.
    const servers = [first, await listen('::1', actual).catch(() => null)].filter(Boolean);
    return {
      url: `http://localhost:${actual}/`,
      port: actual,
      close: () => Promise.all(servers.map(close)).then(() => undefined),
    };
  });
}

// Run as a command, not imported.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await serve({ port: Number(process.argv[2]) || 8030 });
  console.log(`Serving ${root} at ${url}`);
}
