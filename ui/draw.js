// The drawing on the cut (design document, sections 3.2 "On the drawing", 9 and 17 "The cut
// face"): the sizes of the band in drafting blue, laid over the stage. The millimetres come
// from the core's outline and their places from the stage, so the drawing always lies on
// the metal it measures. It shows only in the pose the app sets: turning hides it.

import { formatDiameter, formatMm, formatParts, formatRounding, say } from '../core/describe.js';
import { builtRing, spanAt } from '../core/details.js';
import { findDetail } from '../core/library.js';
import { ringSizes } from '../core/measure.js';
import { buildOutline } from '../core/profile.js';
import { el, svg } from './dom.js';

const TOP = 0.25; // the share of the circle where the ring is cut
const SMALL = 560; // a stage narrower than this has its labels close to the cut

/**
 * The sizes to draw on the cut of a ring, in millimetres, with their places on the outline.
 * @param {import('../core/profile.js').Ring} ring
 * @returns {{width: number, thickness: number, dome: number, inside: number,
 *   rows: {part: 'dome'|'side'|'inside', key: 'dome'|'ridge'|'side'|'inside', from: number, to: number}[],
 *   rounding: {value: number, x: number, y: number}}} `rows` stand on each other, from the
 *   outside to the inside: `part` names the figure of formatParts, `key` the word;
 *   `rounding` has the point on the edge that its R points at
 */
export function sizesOnCut(ring, library) {
  const { width, thickness, dome, inside, rounding, ridge } = ringSizes(ring, library);
  const rows = [
    { part: 'dome', key: ridge ? 'ridge' : 'dome', from: thickness - dome, to: thickness },
    { part: 'side', key: 'side', from: inside, to: thickness - dome },
    { part: 'inside', key: 'inside', from: 0, to: inside },
  ].filter((row) => row.to > row.from);

  // The R is the largest of the four: at the outside edge on the left, unless the inside is rounder. A bevel takes
  // that edge away and beads break it up; a step lowers it (section 33).
  const outline = buildOutline(ring, 'rest', library);
  const [, , outer, inner] = outline.rounding;
  const { type, depth } = ring.edges ?? {};
  const isInside = inner > outer + 1e-9 || type === 'bevel' || type === 'beads';
  const corner = { x: -width / 2, y: isInside ? inside : thickness - dome };
  let nearest = { x: 0, y: 0, away: Infinity };
  for (let index = 0; index < outline.count; index += 1) {
    const [x, y] = [outline.points[2 * index], outline.points[2 * index + 1]];
    const away = (x - corner.x) ** 2 + (y - corner.y) ** 2;
    if (away < nearest.away) nearest = { x, y, away };
  }
  const lower = !isInside && type === 'step' ? depth : 0;
  return { width, thickness, dome, inside, rows, rounding: { value: rounding, x: nearest.x, y: nearest.y - lower } };
}

/**
 * The two sizes the drawing measures: one along the finger, above the cut, and one straight down, beside it. They
 * are the width and the thickness, or while the slider of a detail is in use its size and what it leaves (section 26).
 * @param {object} ring a ring as it is built (core/details.js)
 * @param {string | null} using the size whose control is in use, that of a detail as "middle.width"
 * @returns {{name: string, value: string, on: boolean, from: {x: number, y: number}, to: {x: number, y: number}}[]}
 */
export function measured(ring, using, library, words) {
  const { width, thickness, dome, inside } = ringSizes(ring, library);
  const half = width / 2;
  const mm = (text) => say(words, 'format.mm', { value: text });
  const [place, key] = (using ?? '').split('.');
  const detail = ring[place];
  if (detail?.[key] === undefined) {
    const y = (inside + thickness - dome) / 2;
    const size = (name, value, from, to) => ({ name: say(words, `drawing.${name}`), value: mm(formatMm(value, words)), on: using === name, from, to });
    return [size('width', width, { x: -half, y }, { x: half, y }), size('thickness', thickness, { x: 0, y: thickness }, { x: 0, y: 0 })];
  }

  const { type, depth, under } = detail;
  const isBeads = type === 'beads';
  const isEdge = place === 'edges';
  const long = isBeads ? detail.size : detail.width;
  // Of two edges or grooves the one on the right, near what stands beside the cut.
  const middle = isEdge ? half - (isBeads ? findDetail(library, place, type).inset : 0) - long / 2 : detail.at.at(-1);
  const [left, right] = [middle - long / 2, middle + long / 2];
  const outline = buildOutline(ring, 'rest', library);
  // The top of the side of the band, which a bevel and a step bring down.
  const top = thickness - dome - (ring.edges.type === 'beads' ? 0 : ring.edges.depth ?? 0);
  const surface = (x) => ({ x, y: half - Math.abs(x) < 1e-9 ? top : spanAt(outline, x)[1] - (isBeads ? depth : 0) });
  // There is least metal where the floor lies farthest from the middle of the band.
  const x = isEdge ? half : -left > right ? left : right;
  const low = isEdge ? inside : spanAt(outline, x)[0];
  const high = isEdge ? top : low + under;
  const text = formatDiameter(key === 'place' ? half + middle : long, words);
  const rest = isEdge && isBeads ? formatParts({ thickness, dome, inside }, words).side : formatDiameter(high - low, words);
  return [{
    name: say(words, key === 'place' ? 'drawing.place' : `${place}.${type}.inline`),
    value: isEdge || isBeads || key === 'place' ? mm(text) : say(words, 'line.size', { width: text, thickness: formatDiameter(depth, words) }),
    on: true,
    from: surface(key === 'place' ? -half : left),
    to: surface(key === 'place' ? middle : right),
  }, {
    name: say(words, isEdge ? 'drawing.side' : 'drawing.under'), value: mm(rest), on: false, from: { x, y: high }, to: { x, y: low },
  }];
}

/**
 * Moves labels apart that would touch. Those that touch spread about their own middle.
 * @param {number[]} places rising
 * @param {number} least the distance two neighbours need
 * @returns {number[]}
 */
export function spread(places, least) {
  const groups = [];
  for (const place of places) {
    let group = { count: 1, middle: place };
    // Half of each group's length, and the distance between the two.
    const reach = (other) => ((other.count + group.count) / 2) * least;
    while (groups.length && group.middle - groups.at(-1).middle < reach(groups.at(-1))) {
      const other = groups.pop();
      const count = other.count + group.count;
      group = { count, middle: (other.middle * other.count + group.middle * group.count) / count };
    }
    groups.push(group);
  }
  return groups.flatMap(({ count, middle }) => Array.from({ length: count }, (_, k) => middle + (k - (count - 1) / 2) * least));
}

const line = (x1, y1, x2, y2, kind = 'size') => svg('line', { class: kind, x1, y1, x2, y2 });
/** An arrowhead with its point at (x, y), pointing along (dx, dy). */
const arrow = (x, y, dx, dy) => svg('path', {
  class: 'arrow', d: `M${x} ${y}L${x - 8 * dx + 3.5 * dy} ${y - 8 * dy + 3.5 * dx}L${x - 8 * dx - 3.5 * dy} ${y - 8 * dy - 3.5 * dx}Z`,
});
/** A size from one place to another. Where its arrows have no room between the two they point at them from outside. */
const span = (x1, y1, x2, y2) => {
  const long = Math.hypot(x2 - x1, y2 - y1);
  const [dx, dy] = [(x2 - x1) / long, (y2 - y1) / long];
  const [out, way] = long < 22 ? [14, -1] : [0, 1];
  return [
    line(x1 - out * dx, y1 - out * dy, x2 + out * dx, y2 + out * dy),
    arrow(x1, y1, -way * dx, -way * dy), arrow(x2, y2, way * dx, way * dy),
  ];
};
const write = (text, x, y, kind, anchor = 'start') => {
  const node = svg('text', { class: kind, x, y, 'text-anchor': anchor });
  node.textContent = text;
  return node;
};

/**
 * @param {{model: object, tools: Element}} options ui/model.js, and the buttons that stand on the
 *   picture, which the quiet words keep clear of
 */
export function createDrawing({ model, tools }) {
  const { library, words, stage } = model;
  const element = svg('svg', { class: 'drawing', 'aria-hidden': 'true' });
  const ruler = el('canvas').getContext('2d');
  let pose = null;

  /** The page writes every figure as wide as a zero, which a canvas does not know. */
  function widthOf(text, weight, size) {
    ruler.font = `${weight} ${size}px Inter, system-ui, sans-serif`;
    return ruler.measureText(text.replace(/\d/g, '0')).width;
  }

  /** How far the buttons on the picture reach to the right where they are in the way of these words, or 0. */
  function inTheWay(x1, y1, x2, y2) {
    const [own, taken] = [element, tools].map((node) => node.getBoundingClientRect());
    const isFree = x2 < taken.left - own.left || x1 > taken.right - own.left || y2 < taken.top - own.top || y1 > taken.bottom - own.top;
    return isFree ? 0 : taken.right - own.left;
  }

  /** A value in a blue pill, its middle at y, with less blue round it where there is little room. @returns {[Node[], number]} and how wide it is */
  function pill(text, x, y, room = Infinity) {
    const long = widthOf(text, 600, 13.5);
    const wide = Math.max(long + 8, Math.min(long + 18, room));
    return [[
      svg('rect', { class: 'pill', x, y: y - 12, width: wide, height: 24, rx: 12 }),
      write(text, x + wide / 2, y + 4.8, 'on-pill', 'middle'),
    ], wide];
  }

  /** Words over as many lines as the room beside the cut asks for. */
  function wrap(text, room) {
    const lines = [];
    for (const word of text.split(' ')) {
      const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
      if (lines.length && widthOf(longer, 600, 12) <= room) lines[lines.length - 1] = longer;
      else lines.push(word);
    }
    return lines;
  }

  function draw() {
    const parts = [];
    const all = words.all;
    const { width, height } = element.getBoundingClientRect();
    const small = width < SMALL;
    const index = model.ringInHand();
    const ring = builtRing(model.design(), index, library);
    const sizes = sizesOnCut(ring, library);
    const using = model.sizeInUse();
    const [over, beside] = measured(ring, using, library, all);
    const tuning = model.tuning() !== null;
    const half = sizes.width / 2;
    const middle = (sizes.rows.find((row) => row.key === 'side').from + sizes.rows.find((row) => row.key === 'side').to) / 2;
    const at = (x, y, where = TOP) => ({ ring: index, x, y, at: where });
    // The inside edge of the band below the cut, to keep its label off the metal.
    const edge = Array.from({ length: 12 }, (_, k) => at(half, 0, TOP - 0.01 * k));
    const places = stage.project([
      ...[over.from, over.to, beside.from, beside.to, sizes.rounding].map(({ x, y }) => at(x, y)),
      at(half, middle), at(0, sizes.thickness), at(0, 0), ...sizes.rows.map((row) => at(0, row.from)), ...edge,
    ]);
    if (places.includes(null)) return parts;
    const [left, right, high, low, round, side, top, bottom] = places;
    const rows = sizes.rows.map((row, k) => ({ ...row, upper: k === 0 ? top.y : places[8 + k - 1].y, lower: places[8 + k].y }));
    const inner = places.slice(8 + rows.length);
    const mm = (value) => words.t('format.mm', { value: formatMm(value, all) });

    // The size along the finger, above the cut.
    const above = Math.max(44, top.y - (small ? 32 : 37));
    const long = widthOf(over.value, 600, 13.5) + 18;
    const beam = Math.max(long, widthOf(over.name, 400, 12)) / 2;
    let centre = (left.x + right.x) / 2;
    const taken = inTheWay(centre - beam, above - 46, centre + beam, above - 2);
    if (taken) centre = taken + 8 + beam;
    parts.push(
      line(left.x, left.y, left.x, above - 6, 'help'), line(right.x, right.y, right.x, above - 6, 'help'),
      ...span(left.x, above, right.x, above),
    );
    if (over.on) {
      parts.push(...pill(over.value, centre - long / 2, above - 18)[0], write(over.name, centre, above - 35, 'word', 'middle'));
    } else {
      parts.push(write(over.value, centre, above - 11, 'value', 'middle'), write(over.name, centre, above - 28, 'word', 'middle'));
    }

    // What stands on the right: the size straight down, or while fine-tuning every size of the shape.
    const tight = small && width - side.x < 110;
    const x = side.x + (tight ? 9 : small ? 16 : 44);
    const textX = x + (tight ? 7 : small ? 10 : 14);
    const room = width - textX - 4;
    parts.push(line(high.x, high.y, x + 7, high.y, 'help'), line(low.x, low.y, x + 7, low.y, 'help'));
    if (!tuning) {
      const y = (high.y + low.y) / 2;
      const [inset, drop] = beside.on ? [3, 22] : [0, 16];
      parts.push(
        ...span(x, high.y, x, low.y), ...(beside.on ? pill(beside.value, textX, y - 4)[0] : [write(beside.value, textX, y, 'value')]),
        ...wrap(beside.name, room).map((text, k) => write(text, textX + inset, y + drop + 14 * k, 'word')),
        ...finger(side, bottom, inner, { width, height }),
      );
      return parts;
    }

    for (const row of rows) {
      parts.push(line(x, row.upper, x, row.lower), line(x - 4, row.lower + 4, x + 4, row.lower - 4));
      if (row !== rows.at(-1)) parts.push(line(side.x + 6, row.lower, x + 7, row.lower, 'help'));
    }
    parts.push(line(x - 4, top.y + 4, x + 4, top.y - 4));
    const figures = formatParts(sizes, all);
    const labels = rows.map((row) => {
      const name = words.t(`drawing.${row.key}`);
      const on = using === row.part;
      if (!on) return { row, on, lines: wrap(`${figures[row.part]} ${name}`, room) };
      const value = words.t('format.mm', { value: figures[row.part] });
      const beside = widthOf(value, 600, 13.5) + 18 + 6 + widthOf(name, 400, 12) <= room;
      return { row, on, value, beside, lines: beside ? [name] : [value, ...wrap(name, room)] };
    });
    const most = Math.max(...labels.map((label) => label.lines.length));
    const spots = spread(rows.map((row) => (row.upper + row.lower) / 2), Math.max(most * 15 + (labels.some((label) => label.on && !label.beside) ? 8 : 3), 25));
    labels.forEach(({ row, on, value, beside, lines }, k) => {
      const y = spots[k];
      const own = (row.upper + row.lower) / 2;
      if (Math.abs(y - own) > 3) parts.push(line(x, own, textX - 2, y, 'help'));
      const first = y + 4 - ((lines.length - 1) * 15) / 2;
      if (on) {
        const [nodes, wide] = pill(value, textX, beside ? y : first - 4, room);
        parts.push(...nodes);
        if (beside) parts.push(write(lines[0], textX + wide + 6, y + 4, 'word'));
        else lines.slice(1).forEach((text, i) => parts.push(write(text, textX + 3, first + 21 + i * 14, 'word')));
      } else {
        lines.forEach((text, i) => parts.push(write(text, textX, first + i * 15, 'small')));
      }
    });

    // The thickness, in the middle of the metal, where it is measured.
    const label = `${words.t('drawing.thickness')} ${mm(sizes.thickness)}`;
    const wide = widthOf(label, 600, 12) + 12;
    const y = (top.y + bottom.y) / 2;
    parts.push(
      line(top.x, top.y, bottom.x, bottom.y), arrow(top.x, top.y, 0, -1), arrow(bottom.x, bottom.y, 0, 1),
      svg('rect', { class: 'patch', x: top.x - wide / 2, y: y - 9, width: wide, height: 18, rx: 4 }), write(label, top.x, y + 4, 'small', 'middle'),
    );

    // The R, at the edge it measures.
    const value = `${words.t('drawing.r')} ${formatRounding(sizes.rounding.value, all)}`;
    const reach = small ? 20 : 30;
    const [endX, endY] = [round.x - reach, round.y - reach - 6];
    parts.push(line(round.x, round.y, endX, endY), svg('circle', { class: 'dot', cx: round.x, cy: round.y, r: 2.2 }));
    if (using === 'edge') {
      const text = `${words.t('drawing.r')} ${words.t('format.mm', { value: formatRounding(sizes.rounding.value, all) })}`;
      parts.push(...pill(text, endX - widthOf(text, 600, 13.5) - 18, endY - 4)[0]);
    } else {
      // On a patch of its own: behind it may be metal.
      const wide = widthOf(value, 600, 12) + 10;
      parts.push(svg('rect', { class: 'patch', x: endX - wide, y: endY - 9, width: wide, height: 18, rx: 4 }), write(value, endX - 5, endY + 4.5, 'small', 'end'));
    }
    return parts;
  }

  /** "inside, against your finger", beside the band under the cut. */
  function finger(right, bottom, inner, { width, height }) {
    const y = bottom.y + 56;
    const metal = inner.find((place) => place.y >= y) ?? inner.at(-1);
    const x = Math.max(metal.x + 10, right.x - 36);
    const text = x + 34;
    // One line per part, as "inside," and "against your finger".
    const lines = words.t('drawing.finger').split(/(?<=,) /);
    const end = text + Math.max(...lines.map((part) => widthOf(part, 400, 12)));
    if (y > height - 20 || end > width - 4) return [];
    if (inTheWay(x, y - 10, end, y + 8 + (lines.length - 1) * 16)) return [];
    return [
      svg('circle', { class: 'dot quiet', cx: x, cy: y, r: 2.5 }), line(x, y, x + 28, y, 'quiet'),
      ...lines.map((part, k) => write(part, text, y + 4 + k * 16, 'word quiet')),
    ];
  }

  function update() {
    const on = model.view() === 'cut' && pose !== null && pose.view === 'cut' && pose.own && !pose.moving;
    if (on) element.replaceChildren(...draw());
    else if (element.firstChild) element.replaceChildren();
  }

  // The picture tells when it stands elsewhere, also when a new mesh came in.
  stage.on('pose', (next) => {
    pose = next;
    update();
  });
  model.on(update);
  return { element };
}
