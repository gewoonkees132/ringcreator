// The labels under the rings on Each ring (design document, section 3.5): they keep clear of
// the two round buttons that stand on the stage of a phone, so both can be read and pressed.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearOf } from '../ui/labels.js';

// A stage of 320 px, as a small phone has it: the buttons stand 12 px from the right, two of
// 44 px with 8 px between them, so they begin at 320 - 12 - 96 = 212.
const buttons = { left: 212, top: 173, right: 308, bottom: 217 };

test('a label that would run under the buttons moves to their left', () => {
  // 61 px wide from 167 reaches 228, past 212. With 8 px between them it begins at 212 - 8 - 61 = 143.
  assert.equal(clearOf({ left: 167, top: 189, width: 61, height: 26 }, buttons), 143);
});

test('a label that comes closer than the space it keeps moves as well', () => {
  // It ends at 206, 6 px from the buttons.
  assert.equal(clearOf({ left: 145, top: 189, width: 61, height: 26 }, buttons), 143);
});

test('a label above the buttons, or well to their left, stays under its ring', () => {
  assert.equal(clearOf({ left: 167, top: 120, width: 61, height: 26 }, buttons), 167);
  assert.equal(clearOf({ left: 45, top: 189, width: 61, height: 26 }, buttons), 45);
});

test('a long name goes no further than the edge of the stage', () => {
  assert.equal(clearOf({ left: 60, top: 189, width: 200, height: 26 }, buttons), 8);
});
