// The numbers of the Ring guide (docs/design/ring-guide.md, sections 6, 7, 15, 19 and 20). All of them but the
// three rounds are starting values: they are tuned here, and in the document.

const DAY = 86_400_000;
const HOUR = 3_600_000;

export const LIMITS = {
  // A text (D166, section 7).
  words: { least: 700, most: 1200 },
  answer: { least: 2, most: 3 },
  sections: { least: 3, most: 5 },
  questions: { least: 6, most: 10 },
  linksToApp: 1,
  /** So many words in a row may a line share with the words of its source: those never stand on a page (section 21). */
  shared: 10,
  /** So many sentences may name a source: what is generally known stands there without one (D207). */
  naming: 8,
  /** So many pictures and tables that draw something stand in the sections at the least (D209), and so many names under a picture. */
  visuals: 2,
  under: { least: 2, most: 5 },

  // A fact (section 6).
  quote: 60,
  /** A fact is read again on the branch of an article once it is older than this. */
  fresh: 90 * DAY,
  /** The yearly check should have come by long ago: `npm run guide` names such a fact (section 20). */
  old: 400 * DAY,
  fetch: 20_000_000,

  /** Page, style, script, fonts and first picture together, as they are sent (section 8). */
  page: 170_000,

  // One change (section 19).
  newFacts: 120,
  /** With more than ten questions, so many for each of them: what the owner asks on the way brings room of its own. */
  factsPerQuestion: 12,
  pictures: 4,
  picture: 150_000,
  /** The module of a scene, a still of it, and the steps of a slider: `shots` looks at every one. */
  scene: 30_000,
  still: 40_000,
  steps: 100,
  /** How wide a picture in 3D is for its height (section 9). */
  shape: { least: 1.5, most: 6 },

  // The check (section 15).
  part: 80,
  opened: 0.5,
  /** With fewer sources than this on a list, the half of them says nothing about the connection. */
  few: 3,

  // The route (section 19).
  rounds: 3,
  uncounted: 2,
  looks: 3,
  researcher: 6,
  inRow: 4,
  idle: 2,
  tries: 5,
  wakes: 3,
  wakeApart: HOUR,
  work: 48 * HOUR,
  gap: 2 * HOUR,
  live: 12 * HOUR,
  /** So many lines of a report are read, and so many characters of each. */
  report: 40,
  said: 500,

  // The yearly check (section 20).
  /** A theme comes up once a fact under one of its live articles was read longer ago than this. */
  due: 270 * DAY,
  /** What was read within this time is not opened again. */
  lately: 30 * DAY,
  /** What was not found is looked for once more after this time, and then it counts as gone. */
  again: 6 * DAY,
  /** So much of an article may go or say something else. */
  other: 0.25,
  /** A command that takes an article off the site is named again after this time, as long as the article stands there: GitHub has checked it by then. */
  tell: 5 * 60_000,
  /** `next` opens sources for so long in one call, and so many at a time. */
  opening: 5 * 60_000,
  slice: 12,
  /** `due` names a run that had no step for so long. */
  quiet: DAY,
};
