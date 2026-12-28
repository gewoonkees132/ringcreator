// Cura's own engine, on whatever computer this is: where it stands, and how it lays the walls of a ring.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';

export const LAYER = 0.2; // mm
export const LINE = 0.2; // mm: half as wide as usual, or the 0.25 mm of side of a steep shape gets no wall

const PROGRAM = process.platform === 'win32' ? 'CuraEngine.exe' : 'CuraEngine';
const DEFINITION = 'fdmprinter.def.json';

/** Where the engine can stand, the newest Cura first. */
function* places() {
  if (process.env.CURA_ENGINE) yield process.env.CURA_ENGINE;
  const byAge = (a, b) => b.localeCompare(a, 'en', { numeric: true });
  const cura = (folder) => (existsSync(folder) ? readdirSync(folder).filter((name) => /^(ultimaker )?cura/i.test(name)).sort(byAge).map((name) => join(folder, name)) : []);
  if (process.platform === 'win32') for (const folder of [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean)) yield* cura(folder).map((home) => join(home, PROGRAM));
  if (process.platform === 'darwin') yield* cura('/Applications').map((home) => join(home, 'Contents', 'MacOS', PROGRAM));
  yield* (process.env.PATH ?? '').split(delimiter).filter(Boolean).map((folder) => join(folder, PROGRAM));
}

/** @returns {{program: string, definition: string}} throws with what to do when there is none */
export function findCura() {
  for (const program of places()) {
    if (!existsSync(program)) continue;
    const home = dirname(program);
    const definition = ['resources', 'share/cura/resources', '../Resources/share/cura/resources', '../Resources/resources', '../share/cura/resources']
      .map((folder) => join(home, folder, 'definitions', DEFINITION)).find(existsSync);
    if (definition) return { program, definition };
  }
  throw new Error('No Cura found. Install UltiMaker Cura, or set CURA_ENGINE to the path of its CuraEngine.');
}

// One wall and nothing else, where the file has the ring, and as fine as the engine can.
const SETTINGS = Object.entries({
  layer_height: LAYER, layer_height_0: LAYER, line_width: LINE, wall_line_width_0: LINE, wall_line_count: 1, top_layers: 0, bottom_layers: 0,
  infill_line_distance: 0, support_enable: false, adhesion_type: 'none', center_object: false, machine_center_is_zero: true, fill_perimeter_gaps: 'nowhere',
  meshfix_maximum_resolution: 0.01, meshfix_maximum_deviation: 0.001, retraction_enable: false, optimize_wall_printing_order: false, cool_min_layer_time: 0,
  travel_compensate_overlapping_walls_enabled: false, travel_compensate_overlapping_walls_0_enabled: false, travel_compensate_overlapping_walls_x_enabled: false,
}).flatMap(([key, value]) => ['-s', `${key}=${value}`]);

/** The engine makes one point of all that lie this close together, in mm. */
export const MELD = 0.03;

// The engine always says this of its own settings.
const USUAL = /Unrecognized data type in JSON|^\[WARNING\]\s+-s /;
// And this where facets are finer than MELD: they come to lie on each other in the engine, and not in the file (tried on two rings, 28 December 2026).
const MELDED = /overlapping faces/;

/**
 * Slices a file.
 * @param {{program: string, definition: string}} cura
 * @param {string} stl the path of the file; the G-code comes beside it
 * @returns {{remarks: string[], isMelded: boolean, layers: [number, number][][][]}} what the engine had to say, whether it laid facets on each
 *   other, and per layer its walls: each the points it goes past
 */
export function slice({ program, definition }, stl) {
  const out = `${stl}.gcode`;
  const { status, error, stdout, stderr } = spawnSync(program, ['slice', '-v', '-j', definition, ...SETTINGS, '-e0', ...SETTINGS, '-l', stl, '-o', out], { encoding: 'utf8', maxBuffer: 2 ** 28 });
  if (error) throw new Error(`Cura's engine does not start: ${error.message}`);
  const said = `${stdout}\n${stderr}`.split(/\r?\n/).filter((line) => /^\[?(WARNING|ERROR|CRITICAL)/i.test(line) && !USUAL.test(line)).map((line) => line.trim());
  const [remarks, isMelded] = [said.filter((line) => !MELDED.test(line)), said.some((line) => MELDED.test(line))];
  if (status !== 0) return { remarks: [...remarks, `the engine stopped with ${status}`], isMelded, layers: [] };
  const layers = [];
  let [walls, wall, isWall, last] = [null, null, false, null];
  for (const line of readFileSync(out, 'utf8').split('\n')) {
    if (line.startsWith(';LAYER:')) layers.push(walls = []);
    if (line.startsWith(';TYPE:')) isWall = line.startsWith(';TYPE:WALL-OUTER');
    if (line.startsWith(';TIME_ELAPSED')) isWall = false; // what follows the last layer is no wall
    const move = /^G([01]) .*?X(-?[\d.]+) Y(-?[\d.]+)/.exec(line);
    if (!move || !walls) continue;
    const point = [Number(move[2]), Number(move[3])];
    if (move[1] === '0' || !isWall) wall = null; // it went there without laying anything
    else {
      if (!wall) walls.push(wall = [last]);
      wall.push(point);
    }
    last = point;
  }
  return { remarks, isMelded, layers };
}
