// `live` of the Ring guide (docs/design/ring-guide.md, sections 18 and 19): whether a run that has merged is on the
// site as `main` has it, and what is done when it is not. The site, Chrome, GitHub and the clock are stand-ins.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { isOfScene, live } from '../tools/guide/live.mjs';
import { GUIDE, memoryRepo } from './helpers/guide.js';
import { root } from './helpers/guide-git.js';
import { memoryHub } from './helpers/guide-hub.js';
import { BACK, backFiles, liveFiles } from './helpers/guide-whole.js';

const DEPLOY = 'Workers Builds: ringcreator';
const LIVE = liveFiles();
const [EN, NL] = ['/en/guide/which-gold-fits/', '/nl/gids/welk-goud-past/'];
const MINUTE = 60_000;

/** A run that stands on `main`, with everything round it as it should be. A test changes one thing. */
class Site {
  constructor({ run = 'gold', main = LIVE } = {}) {
    this.run = run;
    this.repo = memoryRepo({ branch: `guide/${run}`, main });
    this.hub = memoryHub(this.repo);
    this.time = Date.parse('2026-12-28T12:00:00Z');
    this.asked = [];
    this.opened = [];
    this.closed = 0;
    /** What the site gives in the place of the file of `main`: null for no page, and an error for no answer. */
    this.other = new Map();
    /** What Chrome sees in the place of a good page. */
    this.sees = () => ({});
    this.whilePausing = () => {};
    this.deploy('green');
  }
  deploy(state) { this.hub.set(this.repo.main.commit(), { [DEPLOY]: state }); return this; }
  get notes() { return JSON.parse(this.repo.read(`.scratch/guide/${this.run}/live.json`)); }
  async look() {
    const begun = this.time;
    this.last = await live({
      repo: this.repo, hub: this.hub,
      clock: { now: () => new Date(this.time), pause: async (ms) => { this.time += ms; this.whilePausing(); } },
      web: { fetch: async (address) => {
        const { pathname, origin } = new URL(address);
        assert.equal(origin, GUIDE.site);
        this.asked.push(pathname);
        const own = this.other.has(pathname) ? this.other.get(pathname) : this.repo.main.readBytes(pathname.endsWith('/') ? `${pathname.slice(1)}index.html` : pathname.slice(1));
        if (own instanceof Error) throw own;
        return new Response(own, { status: own === null ? 404 : 200 });
      } },
      openCamera: async (files, { site }) => {
        assert.deepEqual([files, site], [null, GUIDE.site]);
        return {
          photograph: async ({ place, screen, moves, takes }) => {
            this.opened.push({ place: `/${place}`, width: screen.width, moves });
            assert.deepEqual(takes, []);
            return { problems: [], wide: screen.width, asked: [], stays: false, pictures: [], scene: moves ? { positions: [], stopped: null, drawn: 0 } : null, ...this.sees({ place: `/${place}`, screen, moves }) };
          },
          close: async () => { this.closed += 1; },
        };
      },
    });
    this.said = this.last.lines.join('\n');
    assert.ok(this.time - begun <= 9 * MINUTE, `a command waits nine minutes at most, and this was ${(this.time - begun) / MINUTE}`);
    return this.last;
  }
}

test('the pages are live when the site gives them as main has them, and Chrome opens both on laptop and phone', async () => {
  const site = new Site();
  assert.equal((await site.look()).kind, 'live');
  assert.deepEqual(site.asked.sort(), [EN, NL, '/en/guide/', '/nl/gids/', '/sitemap.xml'].sort());
  assert.deepEqual(site.opened.map(({ place, width, moves }) => `${place} ${width} ${moves}`).sort(), [EN, NL].flatMap((place) => [`${place} 1280 true`, `${place} 412 true`]).sort());
  assert.equal(site.closed, 1);
  for (const place of [EN, NL]) assert.ok(site.said.includes(GUIDE.site + place), place);
  assert.match(site.said, /the run is over/i);
});

test('it waits for the deploy of the newest commit of main, because another article may have followed', async () => {
  const site = new Site().deploy('running');
  let pauses = 0;
  site.whilePausing = () => {
    pauses += 1;
    if (pauses === 3) { site.repo.state.main.set('library/x.json', 'another article'); site.deploy('running'); }
    if (pauses === 6) site.deploy('green');
  };
  assert.equal((await site.look()).kind, 'live');
  assert.equal(pauses, 6);
});

test('a deploy that is late or failed breaks nothing: the next wake-up looks again, and after twelve hours the owner hears of it', async () => {
  for (const state of ['running', 'red']) {
    const site = new Site().deploy(state);
    assert.equal((await site.look()).kind, 'wake', state);
    assert.match(site.said, /the old site still stands[\s\S]*End your turn/i);
    assert.deepEqual([site.asked, site.opened], [[], []]);
    site.time += 11 * 60 * MINUTE;
    assert.equal((await site.look()).kind, 'wake', state);
    site.time += 60 * MINUTE;
    assert.equal((await site.look()).kind, 'over', state);
    assert.match(site.said, /twelve hours[\s\S]*owner/);
    // A deploy that comes after all is good news.
    site.deploy('green');
    assert.equal((await site.look()).kind, 'live');
  }
});

test('a page that is not as main has it, or that reports a problem, is looked at three times before the article is taken back', async () => {
  const wrong = {
    'other bytes': (site) => site.other.set(NL, '<!doctype html>an older page'),
    'an overview without it': (site) => site.other.set('/en/guide/', 'an older overview'),
    'no page': (site) => site.other.set(EN, null),
    'a problem in the browser': (site) => { site.sees = ({ place }) => (place === EN ? { problems: ['request failed: 404 https://example.org/guide/guide.css'] } : {}); },
    'neither a scene nor its picture': (site) => { site.sees = () => ({ scene: null, stays: false }); },
  };
  for (const [name, breaks] of Object.entries(wrong)) {
    const site = new Site();
    breaks(site);
    assert.equal((await site.look()).kind, 'withdraw', `${name}: ${site.said}`);
    assert.match(site.said, /owner[\s\S]*guide\.mjs withdraw gold "[^"]+"/, name);
    const looks = site.notes.looks.map(({ at }) => Date.parse(at));
    assert.equal(looks.length, 3, name);
    for (const index of [1, 2]) assert.ok(looks[index] - looks[index - 1] >= 2.5 * MINUTE, 'two and a half minutes apart');
  }
});

test('the reason behind `withdraw` goes to a shell, and nothing that a page says can do anything there', async () => {
  const site = new Site();
  site.sees = () => ({ problems: ['uncaught: "a" `rm -rf x` $(echo b) \\ and\na second line'] });
  await site.look();
  const why = site.said.match(/withdraw gold "(.*)"$/m)[1];
  assert.match(why, /uncaught.*and a second line/);
  assert.doesNotMatch(why, /["`$\\]/);
});

test('a page that comes right in time stays, and the looks of two commands count together', async () => {
  const lucky = new Site();
  lucky.other.set(EN, 'an older page');
  let pauses = 0;
  lucky.whilePausing = () => { pauses += 1; if (pauses === 2) lucky.other.clear(); };
  assert.equal((await lucky.look()).kind, 'live');
  assert.deepEqual(lucky.notes.looks, []);

  // The deploy took six of the nine minutes, so the third look does not fit in.
  const site = new Site().deploy('running');
  site.other.set(EN, 'an older page');
  const begun = site.time;
  site.whilePausing = () => { if (site.time - begun >= 6 * MINUTE) site.deploy('green'); };
  assert.equal((await site.look()).kind, 'look');
  assert.match(site.said, /is not what main has[\s\S]*guide\.mjs live`/);
  assert.equal(site.notes.looks.length, 2);
  assert.equal((await site.look()).kind, 'withdraw');
  assert.equal(site.notes.looks.length, 3);
});

/** What the page itself says when it goes on without its 3D (guide/page.js), as Chrome passes it on. */
const WITHOUT = 'console.error: The picture stays in the place of its 3D. Error: the ring is open';
const STOPPED = { scene: { positions: [], stopped: 'gold', drawn: 0 } };

test('when only the scene does not start, the picture stands in its place, and the last message says so', async () => {
  const site = new Site();
  site.sees = ({ screen }) => (screen.width === 412 ? { scene: null, stays: true, problems: [`request failed: 404 ${GUIDE.site}/guide/scenes/gold.js`, WITHOUT] } : {});
  assert.equal((await site.look()).kind, 'live');
  assert.match(site.said, /last message.*the scene did not start on the phone.*the ring is open.*picture stands in its place/);
  // It started, and stopped in a position: then the picture came back too.
  site.sees = () => ({ ...STOPPED, problems: [WITHOUT] });
  assert.equal((await site.look()).kind, 'live');
  assert.match(site.said, /the scene stopped in the position gold/);
});

test('what else is wrong with the page counts, also when the scene did not start', async () => {
  for (const problem of [`request failed: 404 ${GUIDE.site}/guide/guide.css`, `request failed: 404 ${GUIDE.site}/guide/page.js`, `uncaught: TypeError: no such thing (${GUIDE.site}/guide/page.js)`]) {
    for (const sight of [{ scene: null, stays: true }, STOPPED]) {
      const site = new Site();
      // Chrome tells of a file once for each time that the page asks for it.
      site.sees = () => ({ ...sight, problems: [WITHOUT, problem, problem] });
      assert.equal((await site.look()).kind, 'withdraw', problem);
      assert.ok(site.said.includes(problem) && !site.said.includes(WITHOUT), site.said);
      assert.equal(site.last.lines.filter((line) => line.startsWith('- ')).length, 4, 'once for each page on each screen');
    }
  }
});

test('a page that says what it misses and then never comes to rest is wrong, and Chrome is not to blame for it', async () => {
  const stuck = (problems) => () => { throw Object.assign(new Error('no answer after 30 s'), { problems }); };
  const site = new Site();
  site.sees = stuck([WITHOUT, `request failed: 404 ${GUIDE.site}/guide/guide.css`]);
  assert.equal((await site.look()).kind, 'withdraw');
  assert.match(site.said, /guide\.css[\s\S]*does not come to rest: no answer after 30 s/);
  // A Chrome that has no 3D at the moment makes the scene complain, and nothing else.
  const blind = new Site();
  blind.sees = stuck([WITHOUT, 'console.error: THREE.WebGLRenderer: A WebGL context could not be created.']);
  assert.equal((await blind.look()).kind, 'wake');
  assert.deepEqual([blind.notes.looks, blind.closed], [[], 1]);
});

test('what one page reports counts, also when another one cannot be looked at', async () => {
  const site = new Site();
  site.sees = ({ place }) => { if (place === NL) throw new Error('no answer after 30 s'); return { problems: [`request failed: 404 ${GUIDE.site}/guide/guide.css`] }; };
  assert.equal((await site.look()).kind, 'withdraw');
  assert.match(site.said, /guide\.css/);
  assert.equal(site.closed, 3);
  // The others are good: then nobody knows how that one is.
  const half = new Site();
  half.sees = ({ place }) => { if (place === NL) throw new Error('no answer after 30 s'); return {}; };
  assert.equal((await half.look()).kind, 'wake');
  assert.match(half.said, /cannot be seen now: Chrome cannot look: no answer after 30 s/);
  assert.deepEqual(half.notes.looks, []);
});

test('what only the 3D of a page fetches is told from what the page itself needs, in the files as they are', () => {
  const fetched = new Set();
  const follow = (path) => {
    if (fetched.has(path)) return;
    fetched.add(path);
    if (/\.m?js$/.test(path)) for (const [, to] of readFileSync(join(root, path), 'utf8').matchAll(/(?:from\s*|import\()'(\.[^']+)'/g)) follow(posix.join(posix.dirname(path), to));
  };
  follow('guide/scene.js');
  assert.ok(fetched.size > 10 && [...fetched].some((path) => path.startsWith('vendor/')), [...fetched].join(' '));
  for (const path of [...fetched, 'guide/scenes/gold.js', 'library/metals.json']) assert.ok(isOfScene(`request failed: 404 ${GUIDE.site}/${path}`), path);
  for (const path of ['guide/page.js', 'guide/guide.css', 'guide/pictures/gold/still.webp', 'vendor/inter-4.1/InterVariable.woff2', 'icon.svg', 'en/guide/which-gold-fits/']) assert.equal(isOfScene(`request failed: 404 ${GUIDE.site}/${path}`), false, path);
});

test('a line that is down, or a Chrome that cannot look, is no fault of the page', async () => {
  const site = new Site();
  site.other.set(EN, new TypeError('fetch failed'));
  assert.equal((await site.look()).kind, 'wake');
  assert.match(site.said, /cannot be seen now.*fetch failed/);
  assert.doesNotMatch(site.said, /nothing is broken/, 'nobody knows that now');
  assert.deepEqual(site.notes.looks, []);
  const blind = new Site();
  blind.sees = () => { throw new Error('This Chrome has no 3D at the moment'); };
  assert.equal((await blind.look()).kind, 'wake');
  assert.deepEqual([blind.notes.looks, blind.closed], [[], 1]);
  const offline = new Site();
  offline.repo.state.offline = true;
  assert.equal((await offline.look()).kind, 'wake');
  offline.repo.state.offline = false;
  offline.hub.state.offline = true;
  assert.equal((await offline.look()).kind, 'wake');
  // GitHub is asked for its branch at the end too, and need not answer for that.
  offline.repo.state.github.set('guide/gold', 'a commit');
  offline.time += 13 * 60 * MINUTE;
  assert.equal((await offline.look()).kind, 'over');
});

test('the branch that `land` could not take off GitHub yet goes now, unless GitHub still has its pull request open', async () => {
  const site = new Site();
  site.repo.state.github.set('guide/gold', 'a commit');
  await site.look();
  assert.deepEqual(site.hub.state.removed, ['guide/gold']);
  const open = new Site();
  open.repo.state.github.set('guide/gold', 'a commit');
  open.hub.open({ branch: 'guide/gold', title: '', body: '' });
  assert.equal((await open.look()).kind, 'live');
  assert.deepEqual(open.hub.state.removed, []);
  // Also when the article has to go: this run is not asked again.
  const wrong = new Site();
  wrong.repo.state.github.set('guide/gold', 'a commit');
  wrong.other.set(EN, null);
  assert.equal((await wrong.look()).kind, 'withdraw');
  assert.deepEqual(wrong.hub.state.removed, ['guide/gold']);
});

test('an article that was taken back has its notice, without a scene, and is not taken back twice', async () => {
  const site = new Site({ run: BACK, main: backFiles(LIVE) });
  assert.equal((await site.look()).kind, 'live');
  assert.ok(site.opened.length === 4 && site.opened.every(({ moves }) => !moves));
  assert.match(site.said, /gold is taken back[\s\S]*owner[\s\S]*the figure for 18 karat was wrong/);
  assert.equal(site.notes.over, true);
});

test('a withdrawal is not over before the site shows it, however long that takes, and the owner hears each time what holds it back', async () => {
  const goesOn = async (site, what) => {
    assert.equal((await site.look()).kind, 'wake', what);
    // Whoever takes an article back may have no wake-up yet.
    assert.match(site.said, /owner[\s\S]*`schedule_task`[\s\S]*guide\.mjs withdraw gold "the figure for 18 karat was wrong"/, what);
    assert.doesNotMatch(site.said, /wake-up of this thread|nothing is broken/, what);
    assert.equal(site.notes.over, undefined, what);
    site.time += 13 * 60 * MINUTE;
  };
  const wrong = new Site({ run: BACK, main: backFiles(LIVE) });
  wrong.other.set(EN, LIVE['en/guide/which-gold-fits/index.html']);
  for (const turn of [1, 2]) {
    await goesOn(wrong, `three looks, for the ${turn}th time`);
    assert.match(wrong.said, new RegExp(`${EN} is not what main has`));
    assert.equal(wrong.asked.filter((place) => place === EN).length, 3 * turn, 'each call looks three times');
  }
  wrong.other.clear();
  assert.equal((await wrong.look()).kind, 'live');
  for (const state of ['running', 'red']) {
    const late = new Site({ run: BACK, main: backFiles(LIVE) }).deploy(state);
    await goesOn(late, state);
    await goesOn(late, `${state}, more than twelve hours later`);
    assert.match(late.said, /still stands on the site/);
    late.deploy('green');
    assert.equal((await late.look()).kind, 'live');
  }
});

test('an old withdrawal is over once a later run has brought its article back', async () => {
  const site = new Site({ run: BACK, main: { ...backFiles(LIVE), ...LIVE } });
  assert.equal((await site.look()).kind, 'over');
  assert.match(site.said, /a later run brought gold back/);
  assert.deepEqual([site.asked, site.notes.over], [[], true]);
});

test('`live` is for a run that has merged, and whose article still stands', async () => {
  const site = new Site();
  site.repo.state.main.delete('docs/guide/runs/gold.json');
  assert.equal((await site.look()).kind, 'wrong');
  assert.match(site.said, /has not merged/);
  const back = new Site({ main: backFiles(LIVE) });
  assert.equal((await back.look()).kind, 'over');
  assert.match(back.said, /taken back.*the figure for 18 karat was wrong/);
  const call = (branch) => live({ repo: memoryRepo({ branch, main: LIVE }), hub: null, web: null, clock: { now: () => new Date() }, openCamera: null });
  for (const branch of ['m2-colours', 'guide/recheck-metals-2027-09-27']) assert.equal((await call(branch)).kind, 'wrong', branch);
});
