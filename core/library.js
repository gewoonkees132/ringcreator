// The library: the data of library/, as one object with a key per file. main.js fetches
// the files and passes the object in; the core never reads a file itself.
//
//   profiles     the six shapes: tags, thickness formula, sliders with their ranges
//   metals       per metal: family, karat, fineness, density, counted shares, colour, tent, notes
//   details      per place (edges, middle, surface): the choices, each with its settings and figures
//   finishes     per surface of details.json how it looks: roughness, light along its lines, grain
//   facts        what the info button can tell of: per choice the source in docs/research/, and a
//                place for a link that is empty for now; the sentence is `<id>.fact` in i18n/
//   designs      { default, designs }: the starting designs
//   tags         the Look and Feel chips, in order
//   rules        limits, what fits on which band, recommended bands, thresholds, rounding
//   sizes        the size range, the average sizes, the ways of measuring, the size systems
//   priceConfig  margin and VAT
//   prices       the bundled, dated prices

/** The file behind each key of the library object. */
export const LIBRARY_FILES = {
  profiles: 'profiles.json',
  metals: 'metals.json',
  details: 'details.json',
  finishes: 'finishes.json',
  facts: 'facts.json',
  designs: 'designs.json',
  tags: 'tags.json',
  rules: 'rules.json',
  sizes: 'sizes.json',
  priceConfig: 'price-config.json',
  prices: 'prices.json',
};

/** The three fine-tuning values of a shape, in the order of the design document. */
export const PROFILE_PARTS = ['dome', 'inside', 'edge'];

/** The three places of Details, in the order in which a design holds and names them. */
export const PLACES = ['edges', 'middle', 'surface'];
/** What stands in each place on a plain ring. */
export const PLAIN = { edges: 'none', middle: 'none', surface: 'polished' };
/** Whether a ring has a detail: any choice other than none and polished (section 26). */
export const hasDetail = (ring) => PLACES.some((place) => ring[place].type !== PLAIN[place]);
/** Whether these edges, chosen or built, stand higher than the outside between them (D212). */
export const isRaised = (edges) => edges?.type === 'step' && edges.level === 'raised';
/**
 * Everything that can be set on a choice, in the order in which the document writes it. In
 * the library a setting is a range with a start value and marks, or a list of options with one.
 */
export const SETTINGS = ['size', 'level', 'width', 'depth', 'place', 'direction', 'where'];

const byId = (list, id) => list.find((item) => item.id === id);

/** @returns the shape with this id, or undefined */
export const findProfile = (library, id) => byId(library.profiles, id);
/** @returns the metal with this id, or undefined */
export const findMetal = (library, id) => byId(library.metals, id);
/** @returns how the surface with this id looks, or undefined */
export const findFinish = (library, id) => byId(library.finishes, id);
/**
 * @param {'edges'|'middle'|'surface'} place
 * @returns the choice with this id in that place, or undefined
 */
export const findDetail = (library, place, id) => byId(library.details[place], id);
/** @returns the starting design with this id, or undefined */
export const findDesign = (library, id) => byId(library.designs.designs, id);
/** @returns the starting design a first visit opens with */
export const defaultDesign = (library) => findDesign(library, library.designs.default);

/**
 * The range of one fine-tuning value of a shape. A value the shape does not use is 0.
 * @param {'dome'|'inside'|'edge'} part
 * @returns {{min: number, max: number}}
 */
export function tuningRange(library, profileId, part) {
  const slider = findProfile(library, profileId)[part];
  return slider === null ? { min: 0, max: 0 } : { min: slider.min, max: slider.max };
}

/**
 * A shape at its standard fine-tuning, as the design document stores it.
 * @returns {{type: string, dome: number, inside: number, edge: number} | undefined}
 */
export function standardProfile(library, profileId) {
  const profile = findProfile(library, profileId);
  if (!profile) return undefined;
  const value = { type: profile.id };
  for (const part of PROFILE_PARTS) value[part] = profile[part] === null ? 0 : profile[part].standard;
  return value;
}

/** @returns {string[]} what can be set on a choice of `details.json`, in the order of the document: what has a start value. The depth of a dent is a figure and has none. */
export const settingsOf = (choice) => SETTINGS.filter((key) => choice[key]?.start !== undefined);

/**
 * A choice at its start values, as the design document stores it.
 * @param {'edges'|'middle'|'surface'} place
 * @returns {object | undefined} such as {type: 'groove', width: 0.5, place: 0.5}
 */
export function standardDetail(library, place, id) {
  const choice = findDetail(library, place, id);
  if (!choice) return undefined;
  const value = { type: choice.id };
  for (const key of settingsOf(choice)) value[key] = choice[key].start;
  return value;
}
