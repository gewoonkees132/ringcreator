// The interface's side of the stage (design document, sections 8 and 17, "Lost context"): when the 3D was
// lost and came back, every small picture on the page is asked for again. The pictures are judged by eye.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createStageBox } from '../ui/stagebox.js';

/** A stage that only keeps who listens, and tells them. */
function standIn() {
  const listeners = [];
  return {
    on: (name, listener) => { listeners.push([name, listener]); },
    tell: (name) => { for (const [event, listener] of listeners) if (event === name) listener(); },
  };
}

test('whoever hears that the 3D is back finds it counted, also who listened before the stage was there', () => {
  const box = createStageBox();
  const found = [];
  box.on('back', () => found.push(box.returns()));
  assert.equal(box.returns(), 0);
  const stage = standIn();
  box.attach(stage);
  box.on('back', () => found.push(box.returns()));
  stage.tell('lost');
  assert.equal(box.returns(), 0);
  stage.tell('back');
  stage.tell('lost');
  stage.tell('failed');
  stage.tell('back');
  assert.deepEqual(found, [1, 1, 2, 2]);
});

test('every place with a small picture asks again once the 3D is back', () => {
  const folder = new URL('../ui/', import.meta.url);
  const asking = readdirSync(folder, { recursive: true }).filter((name) => name.endsWith('.js') && !name.endsWith('stagebox.js'))
    .map((name) => [name.replaceAll('\\', '/'), readFileSync(new URL(name.replaceAll('\\', '/'), folder), 'utf8')])
    .filter(([, text]) => /\.(picture|printPictures|ofDesign|still)\(/.test(text));
  assert.deepEqual(asking.map(([name]) => name).sort(), [
    'dialogs.js', 'pictures.js', 'sheet.js', 'steps/details.js', 'steps/start.js', 'values/details.js', 'values/metal.js', 'values/shape.js',
  ]);
  // Either it holds the count against that of the picture on show, or it listens itself.
  for (const [name, text] of asking) assert.match(text, /stage\.returns\(\)|stage\.on\('back'/, name);
});
