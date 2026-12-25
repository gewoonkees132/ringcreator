// The interface's side of the stage (design document, sections 2 "The first second" and 17
// "The stage contract"). The 3D library is large, so the page works before the stage is
// there: this box takes every call, remembers what was last asked, and hands it over when
// main.js brings the stage. The interface talks to the box only and never waits for 3D.

/** @returns a box with the calls of render/stage.js, and `attach` and `fail` for main.js */
export function createStageBox() {
  let stage = null;
  let bring;
  let refuse;
  const arrived = new Promise((done, failed) => { [bring, refuse] = [done, failed]; });
  arrived.catch(() => {}); // told to whoever asked for a picture
  // The last of each call that sets something, in the order they have to be made.
  const asked = { resize: null, setIdle: null, setView: null, setMoving: null, show: null };
  let returns = 0;
  const listeners = [['back', () => { returns += 1; }]]; // the first to hear of it

  const setter = (name) => (...values) => {
    asked[name] = values;
    stage?.[name](...values);
  };

  return {
    show: setter('show'),
    setView: setter('setView'),
    setMoving: setter('setMoving'),
    setIdle: setter('setIdle'),
    resize: setter('resize'),
    resetPose: () => stage?.resetPose(),
    retry: () => stage?.retry(),
    /** Null for every point until the stage is there. */
    project: (points) => stage?.project(points) ?? points.map(() => null),
    picture: (request) => arrived.then((there) => there.picture(request)),
    still: () => arrived.then((there) => there.still()),
    printPictures: (...values) => arrived.then((there) => there.printPictures(...values)),
    /** How often the 3D was lost and came back. A small picture of before can be empty by then, so whoever shows one asks for it again. */
    returns: () => returns,

    /** Listens to the stage, also before it is there. */
    on(name, listener) {
      listeners.push([name, listener]);
      stage?.on(name, listener);
    },

    /** The stage is there: it gets everything that was asked so far. */
    attach(real) {
      stage = real;
      for (const [name, listener] of listeners) stage.on(name, listener);
      for (const [name, values] of Object.entries(asked)) if (values) stage[name](...values);
      bring(real);
    },

    /** There will be no stage: whoever waits for a picture goes on without. */
    fail: (error) => refuse(error),
  };
}
