// Cutting a flat shape into triangles by ear clipping (design document, section 16,
// "Cut-open view"). An ear is a corner whose triangle holds no other point of the shape;
// it is cut off, and the rest is cut the same way. It works for a shape that bends inward
// too, so the grooves of M2 need no change. Only +, − and × are used: the same shape gives
// the same triangles in every engine.

/** Twice an area in mm² that is none: points in one line on a slanted side lie this much beside it at the most. */
const NONE = 1e-12;

/**
 * Cuts a shape into triangles.
 * @param {ArrayLike<number>} points x, y per point of a closed outline that runs anticlockwise
 *   and does not cross itself
 * @param {number} count the number of points, three or more
 * @returns {Uint32Array} three point numbers per triangle: count − 2 triangles, each
 *   anticlockwise, in which every side of the outline occurs once
 */
export function clipEars(points, count) {
  if (!(count >= 3)) throw new RangeError('A shape has three points or more');
  const triangles = new Uint32Array(3 * (count - 2));
  const next = new Int32Array(count);
  const before = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    next[i] = (i + 1) % count;
    before[i] = (i + count - 1) % count;
  }
  // Twice the area of the triangle a, b, c: above zero when it turns left.
  const turn = (a, b, c) => (points[2 * b] - points[2 * a]) * (points[2 * c + 1] - points[2 * a + 1])
    - (points[2 * b + 1] - points[2 * a + 1]) * (points[2 * c] - points[2 * a]);

  /**
   * Whether the corner b is an ear. A point on the edge of its triangle counts as inside
   * it: cutting such an ear would leave points in one line, and an empty triangle later.
   */
  const isEar = (b) => {
    const a = before[b];
    const c = next[b];
    if (!(turn(a, b, c) > NONE)) return false;
    for (let p = next[c]; p !== a; p = next[p]) {
      if (turn(a, b, p) >= -NONE && turn(b, c, p) >= -NONE && turn(c, a, p) >= -NONE) return false;
    }
    return true;
  };

  let at = 0;
  let left = count;
  let corner = 0;
  let passed = 0; // corners looked at since the last ear
  while (left > 3) {
    let ear = isEar(corner);
    if (!ear && passed >= left) {
      // No ear in a whole round: the shape crosses itself, or is thinner than the numbers
      // can tell. The picture goes on: the corner that turns left the most is cut.
      let most = -Infinity;
      for (let p = corner, k = 0; k < left; p = next[p], k++) {
        const value = turn(before[p], p, next[p]);
        if (value > most) {
          most = value;
          corner = p;
        }
      }
      ear = true;
    }
    if (!ear) {
      corner = next[corner];
      passed += 1;
      continue;
    }
    const a = before[corner];
    const c = next[corner];
    triangles[at++] = a;
    triangles[at++] = corner;
    triangles[at++] = c;
    next[a] = c;
    before[c] = a;
    left -= 1;
    passed = 0;
    // The corner before the ear may have become one: look there first.
    corner = a;
  }
  triangles[at++] = before[corner];
  triangles[at++] = corner;
  triangles[at++] = next[corner];
  return triangles;
}
