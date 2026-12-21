// The words of the interface (design document, sections 2 "Language" and 18 "Words").
// The language files are data: main.js hands in a function that loads one.

import { fill } from '../core/describe.js';
import { LANGUAGES } from '../store/interface.js';

/**
 * The language of a first visit: the first one in the browser's list that is Dutch or
 * English; with neither in the list, English.
 * @param {readonly string[]} list navigator.languages
 */
export function browserLanguage(list) {
  for (const tag of list) {
    const language = String(tag).toLowerCase().split('-')[0];
    if (LANGUAGES.includes(language)) return language;
  }
  return 'en';
}

/**
 * @param {{language: string, words: object, load: (language: string) => Promise<object>}} options
 *   `words` is the parsed file of `language`; `load` fetches another one
 */
export function createWords({ language, words, load }) {
  const files = new Map([[language, words]]);
  const api = {
    /** The language on show. */
    language,
    /** The parsed language file, as core/describe.js takes it. */
    all: words,

    /** A string by its key, with its placeholders filled. */
    t(key, values = {}) {
      const text = api.all[key];
      if (text === undefined) throw new RangeError(`No words for ${key}`);
      return fill(text, values);
    },

    /** A string in its one-ring form where there is one ring and the form exists. */
    tn(key, ringCount, values = {}) {
      return api.t(ringCount === 1 && `${key}.one` in api.all ? `${key}.one` : key, values);
    },

    /** Switches to another language, once its file is in. */
    async use(next) {
      if (!files.has(next)) files.set(next, await load(next));
      api.language = next;
      api.all = files.get(next);
    },
  };
  return api;
}
