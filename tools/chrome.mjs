// Drives the installed Chrome over the DevTools protocol, with nothing but Node: enough
// to open a page at a given size, run JavaScript in it, take a picture and hear what
// went wrong. It starts its own Chrome with a throwaway profile, and ends only that one.
//
//   const browser = await launchChrome();
//   const page = await browser.newPage({ width: 1280, height: 800 });
//   await page.goto(url);
//   await page.screenshot('page.png');
//   await browser.close();

import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';

// How long an answer may take. A busy or a slow computer can ask for more, in seconds.
const TIMEOUT = 1000 * (Number(process.env.CHROME_TIMEOUT) || 30);

// --use-angle picks the driver of the real GPU, which headless Chrome does not always
// do by itself. A blocked GPU is used anyway, and where there is none WebGL falls back
// to software. Without --no-proxy-server, Chrome on Windows looks for a proxy for a
// second on every fresh page; these tools only open pages of this machine.
const FLAGS = [
  '--no-proxy-server',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  '--disable-component-update',
  '--disable-sync',
  '--disable-background-timer-throttling',
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
  '--hide-scrollbars',
  '--force-color-profile=srgb',
  '--enable-gpu',
  '--ignore-gpu-blocklist',
  '--enable-unsafe-swiftshader',
  ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []),
];

/**
 * The installed Chrome: CHROME_PATH if set, else the usual places.
 * @returns {string} the path of the program
 * @throws {Error} when none is found
 */
export function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  let places;
  if (process.platform === 'win32') {
    places = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
      .filter(Boolean)
      .map((folder) => join(folder, 'Google', 'Chrome', 'Application', 'chrome.exe'));
  } else if (process.platform === 'darwin') {
    places = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'];
  } else {
    const folders = (process.env.PATH || '').split(delimiter).filter(Boolean);
    places = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']
      .flatMap((name) => folders.map((folder) => join(folder, name)));
  }
  const found = places.find((place) => existsSync(place));
  if (!found) throw new Error('No Chrome found. Install Google Chrome, or set CHROME_PATH to the path of the program.');
  return found;
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// A promise that rejects, naming what it waited for, when it takes too long.
function within(promise, what, ms = TIMEOUT) {
  let timer;
  const late = new Promise((_, failed) => {
    timer = setTimeout(() => failed(new Error(`${what}: no answer after ${ms / 1000} s`)), ms);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

// One protocol connection: answers are matched to calls by id, events go to the
// listener of their session.
async function connect(address) {
  const socket = new WebSocket(address);
  const pending = new Map();
  const listeners = new Map();
  let last = 0;
  let closed = false;
  await within(new Promise((done, failed) => {
    socket.addEventListener('open', done, { once: true });
    socket.addEventListener('error', () => failed(new Error(`Cannot connect to Chrome at ${address}`)), { once: true });
  }), 'Connecting to Chrome');
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.id === undefined) {
      listeners.get(message.sessionId)?.(message.method, message.params);
      return;
    }
    const call = pending.get(message.id);
    if (!call) return;
    pending.delete(message.id);
    if (message.error) {
      call.failed(new Error(`${call.method}: ${message.error.message}${message.error.data ? ` (${message.error.data})` : ''}`));
    } else {
      call.done(message.result);
    }
  });
  socket.addEventListener('close', () => {
    closed = true;
    for (const call of pending.values()) call.failed(new Error(`${call.method}: the connection to Chrome closed`));
    pending.clear();
  });
  return {
    listeners,
    send(method, params = {}, sessionId) {
      if (closed) return Promise.reject(new Error(`${method}: the connection to Chrome closed`));
      const id = ++last;
      const answer = new Promise((done, failed) => {
        pending.set(id, { method, done, failed });
        socket.send(JSON.stringify({ id, method, params, sessionId }));
      });
      return within(answer, method).finally(() => pending.delete(id));
    },
    close: () => socket.close(),
  };
}

const text = (value) => (typeof value === 'string' ? value : JSON.stringify(value));
const shown = (arg) => ('value' in arg ? text(arg.value) : arg.unserializableValue ?? arg.description ?? arg.type);
const thrown = (details) => details.exception?.description ?? (details.exception ? shown(details.exception) : details.text);

// Puts what a session (the page, or a worker of it) reports into problems and logs.
function collector(problems, logs) {
  const urls = new Map();
  const uncaught = new Map();
  return (method, params) => {
    if (method === 'Runtime.consoleAPICalled') {
      const line = params.args.map(shown).join(' ');
      if (params.type === 'error' || params.type === 'assert') problems.push(`console.error: ${line}`);
      else logs.push(`console.${params.type}: ${line}`);
    } else if (method === 'Runtime.exceptionThrown') {
      const line = `uncaught: ${thrown(params.exceptionDetails)}`;
      uncaught.set(params.exceptionDetails.exceptionId, line);
      problems.push(line);
    } else if (method === 'Runtime.exceptionRevoked') {
      // A rejection that got its handler after all, as one evaluate hands back.
      const at = problems.indexOf(uncaught.get(params.exceptionId));
      if (at >= 0) problems.splice(at, 1);
    } else if (method === 'Log.entryAdded') {
      // Failed requests come from the Network events below, with their address, and
      // what a worker says from the worker's own session.
      const { source, level, text: line, url } = params.entry;
      if (source === 'network' || source === 'worker') return;
      (level === 'error' ? problems : logs).push(`${source} ${level}: ${line}${url ? ` (${url})` : ''}`);
    } else if (method === 'Network.requestWillBeSent') {
      urls.set(params.requestId, params.request.url);
    } else if (method === 'Network.responseReceived') {
      const { status, url } = params.response;
      if (status >= 400) problems.push(`request failed: ${status} ${url}`);
    } else if (method === 'Network.loadingFailed') {
      if (params.canceled) return;
      const why = params.blockedReason ? `blocked: ${params.blockedReason}` : params.errorText;
      problems.push(`request failed: ${why} ${urls.get(params.requestId) ?? ''}`);
    }
  };
}

async function openPage(connection, viewport) {
  const problems = [];
  const logs = [];
  // A browser context of its own: nothing a page stores reaches the next one.
  const { browserContextId } = await connection.send('Target.createBrowserContext');
  const { targetId } = await connection.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await connection.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => connection.send(method, params, sessionId);

  const waiting = new Set();
  const workers = new Set();
  const report = collector(problems, logs);
  connection.listeners.set(sessionId, (method, params) => {
    if (method === 'Target.attachedToTarget') {
      // A worker of the page, held until it is listened to.
      const worker = params.sessionId;
      workers.add(worker);
      connection.listeners.set(worker, collector(problems, logs));
      for (const call of ['Runtime.enable', 'Log.enable', 'Network.enable', 'Runtime.runIfWaitingForDebugger']) {
        // Not every kind of worker has every domain, and a short one is gone early.
        connection.send(call, {}, worker).catch(() => {});
      }
      return;
    }
    report(method, params);
    for (const waiter of waiting) if (waiter.method === method) { waiting.delete(waiter); waiter.done(); }
  });

  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await send(`${domain}.enable`);
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });

  const page = {
    problems,
    logs,

    /** A call of the DevTools protocol itself, for what has no function here: keys, a mouse, a touch. */
    send,

    /** Sets the size of the viewport; a mobile one also has touch. */
    async setViewport({ width, height, deviceScaleFactor = 1, mobile = false }) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile });
      await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
    },

    /** Opens the address and waits for the load event. */
    async goto(url) {
      const waiter = { method: 'Page.loadEventFired' };
      const loaded = new Promise((done) => { waiter.done = done; });
      waiting.add(waiter);
      try {
        const { errorText, loaderId } = await send('Page.navigate', { url });
        if (errorText) throw new Error(`Cannot open ${url}: ${errorText}`);
        // Without a loader it moved within the page, and nothing loads.
        if (loaderId) await within(loaded, `Loading ${url}`);
      } finally {
        waiting.delete(waiter);
      }
    },

    /** Runs JavaScript in the page and gives its value; top-level await works. */
    async evaluate(expression) {
      let answer = await send('Runtime.evaluate', { expression, replMode: true, awaitPromise: true, objectGroup: 'evaluate' });
      // The first answer is a handle on the value, which may itself be a promise.
      if (!answer.exceptionDetails && answer.result.objectId) {
        answer = await send('Runtime.callFunctionOn', {
          objectId: answer.result.objectId,
          functionDeclaration: 'async function () { return await this; }',
          awaitPromise: true,
          returnByValue: true,
        });
      }
      await send('Runtime.releaseObjectGroup', { objectGroup: 'evaluate' });
      if (answer.exceptionDetails) throw new Error(thrown(answer.exceptionDetails));
      const { result } = answer;
      return 'unserializableValue' in result ? Number(result.unserializableValue.replace(/n$/, '')) : result.value;
    },

    /** Writes a PNG of the viewport, at the device scale factor. */
    async screenshot(path, { transparent = false } = {}) {
      await send('Page.bringToFront');
      if (transparent) await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
      try {
        const { data } = await send('Page.captureScreenshot', { format: 'png' });
        await mkdir(dirname(path), { recursive: true });
        await writeFile(path, Buffer.from(data, 'base64'));
      } finally {
        if (transparent) await send('Emulation.setDefaultBackgroundColorOverride');
      }
    },

    /** Closes the page and forgets what it stored. */
    async close() {
      await connection.send('Target.disposeBrowserContext', { browserContextId });
      for (const id of [sessionId, ...workers]) connection.listeners.delete(id);
    },
  };

  await page.setViewport(viewport);
  return page;
}

// The port Chrome chose and the path of its socket: two lines in the profile folder.
async function debuggerAddress(profile, child) {
  let ended;
  child.once('error', (error) => { ended = error.message; });
  child.once('exit', (code) => { ended ??= `it ended with code ${code}`; });
  const until = Date.now() + TIMEOUT;
  while (Date.now() < until) {
    if (ended) throw new Error(`Chrome did not start: ${ended}`);
    const [port, path] = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n');
    if (port && path) return `ws://127.0.0.1:${port.trim()}${path.trim()}`;
    await sleep(50);
  }
  throw new Error(`Starting Chrome: no debugging port after ${TIMEOUT / 1000} s`);
}

const running = (child) => child.pid !== undefined && child.exitCode === null && child.signalCode === null;

// Ends the process started here, with the processes it started, by its id.
function kill(child) {
  if (!running(child)) return;
  try {
    if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    else child.kill('SIGKILL');
  } catch {
    // It ended by itself.
  }
}

/**
 * Starts Chrome with a fresh profile.
 * @param {{ headless?: boolean, args?: string[] }} [options] args are added to Chrome's flags
 * @returns {Promise<{
 *   newPage: (viewport: { width: number, height: number, deviceScaleFactor?: number, mobile?: boolean }) => Promise<object>,
 *   close: () => Promise<void>,
 * }>}
 */
export async function launchChrome({ headless = true, args = [] } = {}) {
  const program = findChrome();
  const profile = await mkdtemp(join(tmpdir(), 'ringcreator-chrome-'));
  const child = spawn(program, [
    ...(headless ? ['--headless=new'] : []),
    ...FLAGS,
    ...args,
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    'about:blank',
  ], { stdio: 'ignore' });
  const exited = new Promise((done) => { child.once('exit', done); child.once('error', done); });
  const last = () => kill(child);
  process.once('exit', last);

  let connection;
  async function close() {
    if (connection) {
      await connection.send('Browser.close').catch(() => {});
      connection.close();
      await within(exited, 'Closing Chrome', 10_000).catch(() => {});
    }
    kill(child);
    await within(exited, 'Ending Chrome', 10_000);
    process.off('exit', last);
    // Windows keeps files locked for a moment after Chrome has gone.
    await rm(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
  }

  try {
    connection = await connect(await debuggerAddress(profile, child));
  } catch (error) {
    await close().catch(() => {});
    throw error;
  }
  return { newPage: (viewport) => openPage(connection, viewport), close };
}
