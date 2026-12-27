// The route of a run, played to its end with agents that make mistakes at random (docs/design/ring-guide.md,
// sections 12 to 16 and 19): they break off, invent, overlook, hand in half their work and touch files that are
// not theirs, while `main` moves on. Every run has to end, and nothing may go live that no checker passed.
// The play keeps its own books of what was passed: see helpers/guide-play.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Play } from './helpers/guide-play.js';

const RUNS = 22;

for (const [mishap, words, first] of [[0.05, 'now and then', 1], [0.15, 'often', 1001], [0.4, 'almost always', 2001]]) {
  test(`when something goes wrong ${words}, every run ends, and nothing goes live that no checker passed`, async () => {
    const ends = [];
    for (let seed = first; seed < first + RUNS; seed += 1) {
      const play = new Play(seed, { mishap });
      const end = await play.play();
      assert.notEqual(end, 'without end', `seed ${seed}: ${play.log.slice(-10).join(' | ')}`);
      assert.deepEqual(play.strays(), [], `seed ${seed}`);
      assert.deepEqual(play.tooLong, [], `seed ${seed}`);
      if (end === 'live') assert.deepEqual(play.unseen(), [], `seed ${seed}`);
      ends.push(end.split(':')[0]);
    }
    const count = (end) => ends.filter((each) => each === end).length;
    assert.ok(count('live') >= 3, `${count('live')} of ${RUNS} went live: the play has to reach the end of the route`);
    if (mishap > 0.1) assert.ok(count('stopped') >= 1, 'and it has to run into the limits as well');
  });
}
