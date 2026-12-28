// Designs drawn at random, from everything the library offers: a choice or a setting that is added there is
// drawn as well, without a change here. The ends of a slider come up often, because that is where a ring
// goes wrong.

const ENDS = 0.4; // how often a slider stands at one of its ends
const TUNED = 0.5; // how often a shape has other proportions than its own
const PAIR = 0.4; // how often a second ring goes with it, with a few values of its own

const tidy = (value) => Math.round(value * 1e6) / 1e6;

function withId(list, id) {
  const found = list.find((one) => one.id === id);
  if (!found) throw new Error(`There is no "${id}": it is one of ${list.map((one) => one.id).join(', ')}.`);
  return found;
}

export function drawer({ library, PLACES, PROFILE_PARTS, firstDesign, normaliseDesign, settingsOf, standardProfile, tuningRange, writeDesign }) {
  const { width, thickness } = library.rules;
  const { diameter } = library.sizes;

  const onSlider = (random, { min, max, step = 0.01 }) => (random.chance(ENDS)
    ? random.pick([min, max])
    : tidy(min + step * random.below(Math.round((max - min) / step) + 1)));
  const choiceOf = (random, choice) => {
    const value = { type: choice.id };
    for (const key of settingsOf(choice)) value[key] = choice[key].options ? random.pick(choice[key].options) : onSlider(random, choice[key]);
    return value;
  };
  const shapeOf = (random, id) => {
    const shape = standardProfile(library, id);
    if (random.chance(TUNED)) for (const part of PROFILE_PARTS) shape[part] = onSlider(random, tuningRange(library, id, part));
    return shape;
  };
  const DRAWN = {
    profile: (random) => shapeOf(random, random.pick(library.profiles).id),
    width: (random) => onSlider(random, width),
    thickness: (random) => onSlider(random, thickness),
    ...Object.fromEntries(PLACES.map((place) => [place, (random) => choiceOf(random, random.pick(library.details[place]))])),
  };

  /**
   * One design, as the app stores it.
   * @param {object} [fixed] what is not left to chance: the id of a `shape`, or of a choice in one of the places
   * @returns {string}
   */
  return function draw(random, { shape, ...places } = {}) {
    const isPair = random.chance(PAIR);
    const { base, rings, ...rest } = firstDesign(library, isPair ? 2 : 1);
    const values = {};
    for (const [key, one] of Object.entries(DRAWN)) values[key] = one(random);
    if (shape) values.profile = shapeOf(random, withId(library.profiles, shape).id);
    for (const [place, id] of Object.entries(places)) values[place] = choiceOf(random, withId(library.details[place], id));
    const own = {};
    for (const key of Object.keys(DRAWN)) if (random.chance(0.3)) own[key] = DRAWN[key](random);
    const drawn = {
      ...rest,
      base: { ...base, ...values, thicknessFollows: false },
      rings: rings.map((ring, index) => ({ ...ring, size: { diameter: onSlider(random, diameter), method: 'known' }, ...(index === 1 ? { own } : {}) })),
    };
    const { status, design } = normaliseDesign(drawn, library);
    if (status !== 'ok') throw new Error(`The app does not open a design that was drawn: ${status}, ${JSON.stringify(drawn)}`);
    return writeDesign(design);
  };
}
