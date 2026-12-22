// The readout of `?speed` (design document, section 12): how fast the app is on this device,
// for the review on the owner's phone. It is loaded for that address only, and shows on the
// page: nothing is sent anywhere.

import { formatNumber } from '../core/describe.js';
import { el, setText } from './dom.js';

const LEAST = 300; // milliseconds: a shorter drag says nothing about its speed
const LONG = 50; // milliseconds: what a browser calls a long task

/** The value under which a share of the list lies. */
const quantile = (list, share) => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(share * list.length))];

/** @param {{words: object}} options ui/i18n.js */
export function createSpeed({ words }) {
  const rows = ['picture', 'controls', 'live', 'drag', 'follow', 'task', 'file'].map((id) => {
    const [name, value] = [el('th', { scope: 'row' }), el('td')];
    return { id, name, value, element: el('tr', {}, name, value) };
  });
  const element = el('table.speed', {}, el('tbody', {}, ...rows.map((row) => row.element)));
  const found = {}; // a row → the numbers of its line
  let live = false; // the 3D has taken over
  const inWords = ({ ms, ...numbers }) => (ms === undefined ? numbers : { time: formatNumber(ms / 1000, 2, words.all) });

  function show() {
    for (const { id, name, value } of rows) {
      setText(name, words.t(`speed.${id}`));
      setText(value, found[id] ? words.t(`speed.${id}.value`, inWords(found[id])) : '–');
    }
  }
  const set = (id, numbers) => {
    found[id] = numbers;
    show();
  };

  const observe = (type, take) => {
    // Not every browser has every kind: the line then keeps its dash.
    if (!PerformanceObserver.supportedEntryTypes?.includes(type)) return false;
    new PerformanceObserver((list) => list.getEntries().forEach(take)).observe({ type, buffered: true });
    return true;
  };
  observe('paint', (entry) => { if (entry.name === 'first-contentful-paint') set('picture', { ms: entry.startTime }); });
  const longest = { start: 0, after: 0 };
  const task = (ms) => (ms > 0 ? String(Math.round(ms)) : `< ${LONG}`);
  const tell = () => set('task', { start: task(longest.start), after: task(longest.after) });
  if (observe('longtask', (entry) => {
    const when = live ? 'after' : 'start';
    longest[when] = Math.max(longest[when], entry.duration);
    tell();
  })) tell();

  // ── Dragging: the frames between the first and the last move of a finger ──

  let frames = null;
  let follows = [];
  function count(now) {
    if (!frames) return;
    frames.push(now);
    requestAnimationFrame(count);
  }
  const start = () => {
    if (frames) return;
    frames = [];
    follows = [];
    requestAnimationFrame(count);
  };
  const end = () => {
    const drawn = frames;
    frames = null;
    if (!drawn || drawn.length < 3) return;
    const took = drawn.at(-1) - drawn[0];
    if (took < LEAST) return;
    const gaps = drawn.slice(1).map((at, index) => at - drawn[index]);
    set('drag', { frames: Math.round((1000 * gaps.length) / took), gap: Math.round(Math.max(...gaps)) });
    if (follows.length) set('follow', { time: Math.round(quantile(follows, 0.95)) });
  };
  document.addEventListener('pointermove', (event) => { if (event.buttons) start(); }, { capture: true, passive: true });
  for (const name of ['pointerup', 'pointercancel']) document.addEventListener(name, end, { capture: true, passive: true });

  show();
  return {
    element,
    /** The words changed. */
    update: show,
    /** The page answers to a press. */
    controls: () => requestAnimationFrame((now) => set('controls', { ms: now })),
    /** The live picture is there. */
    live() {
      live = true;
      set('live', { ms: performance.now() });
    },
    /**
     * The worker's client, watched: how long until a changed ring is on the screen, and how
     * long a file takes.
     */
    watch: (client) => ({
      ...client,
      mesh(slot, ring, detail, cut) {
        const asked = performance.now();
        const answer = client.mesh(slot, ring, detail, cut);
        answer.then((mesh) => {
          // The frame after this one has it; the message comes when that frame is done.
          if (mesh && detail === 'drag') requestAnimationFrame(() => setTimeout(() => follows.push(performance.now() - asked)));
        }, () => {});
        return answer;
      },
      async stl(ring) {
        const asked = performance.now();
        const bytes = await client.stl(ring);
        set('file', { ms: performance.now() - asked });
        return bytes;
      },
    }),
  };
}
