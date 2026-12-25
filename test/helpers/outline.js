// What an outline has to hold, point for point, for test/lines.test.js and test/wax.test.js.

import assert from 'node:assert/strict';

/** The points of an outline as [x, y, and the direction square to it]. */
export const list = ({ count, points, normals }) => Array.from({ length: count }, (_, v) => [points[2 * v], points[2 * v + 1], normals[2 * v], normals[2 * v + 1]]);

/** That an outline has a point there, looking that way. */
export function has(outline, [x, y], [nx, ny], message = '') {
  const found = list(outline).find(([px, py]) => Math.abs(px - x) < 1e-9 && Math.abs(py - y) < 1e-9);
  assert.ok(found, `${message} no point at ${x}, ${y}`);
  assert.ok(Math.hypot(found[2] - nx, found[3] - ny) < 1e-9, `${message} the point at ${x}, ${y} looks towards ${found[2]}, ${found[3]}`);
}

/**
 * That an outline goes round a corner as section 16 says: 8 points, or 4, of the quadratic curve from p over the corner q to r.
 * With `out` each of them lies that much further out, square to the curve: to the right of the way from p to r.
 */
export function rounds(outline, count, p, q, r, message = '', out = 0) {
  const all = list(outline);
  const place = (t) => {
    const [tx, ty] = [0, 1].map((i) => (1 - t) * (q[i] - p[i]) + t * (r[i] - q[i]));
    const long = Math.hypot(tx, ty);
    const [x, y] = [0, 1].map((i) => (1 - t) ** 2 * p[i] + 2 * (1 - t) * t * q[i] + t ** 2 * r[i]);
    return [x + (out * ty) / long, y - (out * tx) / long];
  };
  const [x0, y0] = place(0);
  const from = all.findIndex(([x, y]) => Math.hypot(x - x0, y - y0) < 1e-9);
  assert.ok(from >= 0, `${message} no curve starts at ${x0}, ${y0}`);
  for (let k = 0; k < count; k += 1) {
    const [x, y] = place(k / (count - 1));
    assert.ok(Math.hypot(all[from + k][0] - x, all[from + k][1] - y) < 1e-9, `${message} point ${k} of the corner at ${q}`);
  }
}
