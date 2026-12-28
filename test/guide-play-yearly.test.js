// The yearly check of the Ring guide, played to its end with agents that make mistakes at random
// (docs/design/ring-guide.md, sections 19 and 20): some sources say something else by now, some are gone, and
// articles go off the site while it is at work. It has to end, and what it brings to `main` was passed and
// rests on words that stand in its sources. The books are kept in helpers/guide-play-yearly.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { YearlyPlay } from './helpers/guide-play-yearly.js';

const RUNS = 20;

for (const [mishap, words, first] of [[0.05, 'now and then', 1], [0.15, 'often', 1001], [0.4, 'almost always', 2001]]) {
  test(`when something goes wrong ${words}, every yearly check ends, and what it leaves on the site is right`, async () => {
    const ends = [];
    let back = 0;
    for (let seed = first; seed < first + RUNS; seed += 1) {
      const play = new YearlyPlay(seed, { mishap });
      const end = await play.play();
      assert.notEqual(end, 'without end', `seed ${seed}: ${play.log.slice(-10).join(' | ')}`);
      assert.deepEqual(play.strays(), [], `seed ${seed}`);
      assert.deepEqual(play.tooLong, [], `seed ${seed}`);
      assert.deepEqual(play.refused, [], `seed ${seed}: what \`next\` sends to \`land\` passes the gate`);
      assert.deepEqual(play.tooSoon(), [], `seed ${seed}: a fault in a scene counts once it was found twice`);
      assert.ok(!play.log.some((call) => /guide-scene|^lead/.test(call)), `seed ${seed}: nobody builds a scene or plans anything`);
      if (end === 'live') assert.deepEqual(play.faultsOnMain(), [], `seed ${seed}`);
      back += Object.values(play.run.articles).filter((article) => article.back).length;
      ends.push(end.split(':')[0]);
    }
    const count = (end) => ends.filter((each) => each === end).length;
    assert.ok(count('live') >= 3, `${count('live')} of ${RUNS} came to main: the play has to reach the end of the route`);
    if (mishap > 0.1) assert.ok(back >= 3, `${back} articles were given up: it has to run into the limits as well`);
  });
}

test('with agents that make no mistakes no article goes off the site for something that nobody could put right', async () => {
  const odd = [];
  let back = 0;
  for (let seed = 3001; seed < 3001 + RUNS; seed += 1) {
    const play = new YearlyPlay(seed, { mishap: 0, news: 0.2 });
    const end = await play.play();
    if (end === 'live') assert.deepEqual(play.faultsOnMain(), [], `seed ${seed}`);
    assert.deepEqual(play.again, [], `seed ${seed}: a later reading sees only what changed`);
    const whys = Object.values(play.run.articles).map((article) => article.back).filter(Boolean);
    back += whys.length;
    odd.push(...[...whys.filter((why) => !/a line of its answer fell|more than a quarter/.test(why)), ...(/changed nothing/.test(end) ? [end] : [])].map((why) => `seed ${seed}: ${why}`));
  }
  assert.ok(back >= 3, `${back} articles were given up: it has to run into the limits as well`);
  // One source after the other can say something else, so that three rounds in a row leave something. That is rare.
  assert.ok(odd.length <= 1, odd.join('\n'));
});
