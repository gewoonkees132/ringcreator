// The library: the data of library/, as one object with a key per file. main.js fetches
// the files and passes the object in; the core never reads a file itself.
//
//   profiles     the six shapes: tags, thickness formula, sliders with their ranges
//   metals       per metal: family, karat, fineness, density, counted shares, colour, tent, notes
//   finishes     per finish: roughness
//   designs      { default, designs }: the starting designs
//   tags         the Look and Feel chips, in order
//   rules        limits, recommended bands, thresholds, rounding
//   sizes        the size range, the average sizes, the ways of measuring, the size systems
//   priceConfig  margin and VAT
//   prices       the bundled, dated prices

/** The file behind each key of the library object. */
export const LIBRARY_FILES = {
  profiles: 'profiles.json',
  metals: 'metals.json',
  finishes: 'finishes.json',
  designs: 'designs.json',
  tags: 'tags.json',
  rules: 'rules.json',
  sizes: 'sizes.json',
  priceConfig: 'price-config.json',
  prices: 'prices.json',
};

/** The three fine-tuning values of a shape, in the order of the design document. */
export const PROFILE_PARTS = ['dome', 'inside', 'edge'];

const byId = (list, id) => list.find((item) => item.id === id);

/** @returns the shape with this id, or undefined */
export const findProfile = (library, id) => byId(library.profiles, id);
/** @returns the metal with this id, or undefined */
export const findMetal = (library, id) => byId(library.metals, id);
/** @returns the finish with this id, or undefined */
export const findFinish = (library, id) => byId(library.finishes, id);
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
