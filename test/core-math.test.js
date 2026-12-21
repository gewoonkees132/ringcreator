// core/math.js: sine, cosine and arctangent that give the same bits in every engine.
// The expected values are exact ones (sin 30° = 1/2, atan 1 = π/4) and the engine's own
// functions as a second opinion, to within rounding.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PI, TAU, clamp, datan, datan2, dcos, dsin, lerp, radians } from '../core/math.js';

const near = (actual, expected, tolerance, label) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, expected ${expected}`);

test('the constants are π and 2π as doubles', () => {
  assert.equal(PI, Math.PI);
  assert.equal(TAU, 2 * Math.PI);
});

test('dsin and dcos give the exact values of the well-known angles', () => {
  assert.equal(dsin(0), 0);
  assert.equal(dcos(0), 1);
  near(dsin(PI / 6), 0.5, 1e-16, 'sin 30°');
  near(dcos(PI / 3), 0.5, 2e-16, 'cos 60°');
  near(dsin(PI / 4), Math.sqrt(2) / 2, 2e-16, 'sin 45°');
  near(dcos(PI / 4), Math.sqrt(2) / 2, 2e-16, 'cos 45°');
  near(dsin(PI / 2), 1, 0, 'sin 90°');
  near(dcos(PI), -1, 0, 'cos 180°');
  near(dsin(PI), 0, 2e-16, 'sin 180°');
  near(dcos(PI / 2), 0, 1e-16, 'cos 90°');
});

test('dsin and dcos agree with the engine to within rounding', () => {
  for (let i = -6000; i <= 6000; i++) {
    const x = i * 0.01 + 0.0037;
    near(dsin(x), Math.sin(x), 1e-15, `sin(${x})`);
    near(dcos(x), Math.cos(x), 1e-15, `cos(${x})`);
  }
});

test('dsin and dcos are odd and even, and lie on the unit circle', () => {
  for (const x of [0.3, 1.2, 2.9, 7.7, 41.3]) {
    assert.equal(dsin(-x), -dsin(x));
    assert.equal(dcos(-x), dcos(x));
    near(dsin(x) * dsin(x) + dcos(x) * dcos(x), 1, 4e-16, `sin² + cos² at ${x}`);
  }
});

test('dsin and dcos refuse angles they cannot reduce exactly', () => {
  for (const x of [1e6, -1e6, Infinity, NaN]) {
    assert.throws(() => dsin(x), RangeError);
    assert.throws(() => dcos(x), RangeError);
  }
});

test('datan gives the exact values of the well-known slopes', () => {
  assert.equal(datan(0), 0);
  near(datan(1), PI / 4, 0, 'atan 1');
  near(datan(Math.sqrt(3)), PI / 3, 2e-16, 'atan √3');
  near(datan(1 / Math.sqrt(3)), PI / 6, 2e-16, 'atan 1/√3');
  near(datan(Infinity), PI / 2, 0, 'atan ∞');
  near(datan(-Infinity), -PI / 2, 0, 'atan −∞');
  assert.ok(Number.isNaN(datan(NaN)));
});

test('datan is odd and agrees with the engine to within rounding', () => {
  for (let i = 0; i <= 4000; i++) {
    const x = i * 0.0031 + 0.00017; // crosses every interval of the reduction, up to 12.4
    near(datan(x), Math.atan(x), 4e-16, `atan(${x})`);
    assert.equal(datan(-x), -datan(x));
  }
  for (const x of [25, 400, 1e6, 1e18]) near(datan(x), Math.atan(x), 4e-16, `atan(${x})`);
});

test('datan2 gives the angle of a point in every quadrant and on every axis', () => {
  near(datan2(1, 1), PI / 4, 0, 'first quadrant');
  near(datan2(1, -1), (3 * PI) / 4, 0, 'second quadrant');
  near(datan2(-1, -1), (-3 * PI) / 4, 0, 'third quadrant');
  near(datan2(-1, 1), -PI / 4, 0, 'fourth quadrant');
  assert.equal(datan2(0, 1), 0);
  assert.equal(datan2(1, 0), PI / 2);
  assert.equal(datan2(0, -1), PI);
  assert.equal(datan2(-1, 0), -PI / 2);
  assert.equal(datan2(0, 0), 0);
});

test('radians, clamp and lerp', () => {
  assert.equal(radians(180), PI);
  assert.equal(radians(90), PI / 2);
  assert.equal(radians(0), 0);
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(clamp(-5, 0, 1), 0);
  assert.equal(clamp(0.25, 0, 1), 0.25);
  assert.equal(lerp(2, 4, 0.5), 3);
  assert.equal(lerp(2, 4, 0), 2);
  assert.equal(lerp(2, 4, 1), 4);
});
