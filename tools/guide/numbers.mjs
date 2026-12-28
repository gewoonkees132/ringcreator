// Numbers that are written as words, in English and in Dutch (docs/design/ring-guide.md, section 7): which word
// of a line is one, and which number it is, so that "zestiende" may stand beside "16th".

const listOf = (text) => text.trim().split(/\s+/);

/** From one to nineteen, and then the tens. */
const WORDS = {
  en: [
    'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety',
    `first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth
      twentieth thirtieth fortieth fiftieth sixtieth seventieth eightieth ninetieth`,
  ],
  nl: [
    'een twee drie vier vijf zes zeven acht negen tien elf twaalf dertien veertien vijftien zestien zeventien achttien negentien twintig dertig veertig vijftig zestig zeventig tachtig negentig',
    `eerste tweede derde vierde vijfde zesde zevende achtste negende tiende elfde twaalfde dertiende veertiende vijftiende zestiende zeventiende achttiende negentiende
      twintigste dertigste veertigste vijftigste zestigste zeventigste tachtigste negentigste`,
  ],
};
const SCALES = {
  en: { dozen: 12, hundred: 100, hundredth: 100, thousand: 1000, thousandth: 1000, million: 1e6, millionth: 1e6, billion: 1e9 },
  nl: { dozijn: 12, honderd: 100, honderdste: 100, duizend: 1000, duizendste: 1000, miljoen: 1e6, miljoenste: 1e6, miljard: 1e9 },
};
/** Numbers that no other word goes on from. */
const ALONE = {
  en: { twice: 2, thrice: 3, double: 2, triple: 3 },
  nl: { één: 1, eén: 1, dubbel: 2, dubbele: 2, anderhalf: 1.5, anderhalve: 1.5 },
};
/** Parts of one: "two and a half", "three quarters", "driekwart". */
const SHARES = {
  en: { half: 0.5, halves: 0.5, quarter: 0.25, quarters: 0.25 },
  nl: { half: 0.5, halve: 0.5, helft: 0.5, kwart: 0.25 },
};

const PARTS = Object.fromEntries(['en', 'nl'].map((language) => [language, new Map([
  ...WORDS[language].flatMap((list) => listOf(list).map((word, index) => [word, { value: index < 19 ? index + 1 : (index - 17) * 10 }])),
  ...Object.entries(SCALES[language]).map(([word, scale]) => [word, { scale }]),
  ...Object.entries(ALONE[language]).map(([word, value]) => [word, { value, alone: true }]),
])]));
const DUTCH = [...PARTS.nl].filter(([, part]) => !part.alone).map(([word]) => word).sort((one, other) => other.length - one.length);

/** What Dutch writes in one word with the number before it: "veertienkaraats", "driedelig", "tweemaal". */
const COUNTED = /^(?:karaats?|delige?|jarige?|daagse?|voudige?|maal|kleurige?|laags|persoons|eeuwse?)$/;
/** "Tweederde" is a two and a three, as "two thirds" is. */
const IN_ONE = /(?<!\p{L})(twee|drie|vier|vijf|zes|zeven)(derden?|vierden?|vijfden?|zesden?|achtsten?)(?!\p{L})/giu;

/** What is a number without saying which. */
const AMOUNTS = {
  en: /(?<!\p{L})(?:thirds|dozens|tens|hundreds|thousands|millions|billions|(?:twen|thir|for|fif|six|seven|eigh|nine)ties)(?!\p{L})/iu,
  nl: /(?<!\p{L})(?:tientallen|honderden|duizenden|miljoenen|miljarden)(?!\p{L})/iu,
};
/** Far more often a word than a number: a pronoun, an article, a moment. "First" is on the list of claims. */
const NO_NUMBER = new Set(['one', 'first', 'second', 'een', 'één', 'eén', 'eerste', 'tweede']);
/** A couple has two rings, which the reader knows. And in Dutch a day is celebrated: "Vier jullie dag". */
const LET_BE = {
  en: /(?<!\p{L})(?:(?:the|your|our|these|those)\s+two\s+(?:wedding\s+)?(?:rings|bands)|the\s+two\s+of\s+you)(?!\p{L})/giu,
  nl: /(?<!\p{L})(?:(?:de|jullie|onze|deze|die)\s+twee\s+(?:trouw)?ringen|vier(?=\s+(?:je|jullie|het|de|dat|dit|samen)(?!\p{L})))(?!\p{L})/giu,
};

/** Takes the next part of a number: "two", "hundred", "fifty". */
function take({ total, value }, part) {
  if (part.scale >= 1000) return { total: total + (value || 1) * part.scale, value: 0, ends: part.scale };
  if (part.scale) return { total, value: (value || 1) * part.scale, ends: part.scale >= 100 ? part.scale : 0 };
  return { total, value: value + part.value, ends: part.ends ?? 0 };
}
const NOTHING = { total: 0, value: 0, ends: 0 };
const worth = ({ total, value }) => total + value;

/** One Dutch word as a number: "tweehonderdvijftig", "tweeënhalf", "veertienkaraats". Null when it is none. */
function dutchWord(word) {
  if (PARTS.nl.has(word)) return PARTS.nl.get(word);
  let left = word;
  let number = NOTHING;
  while (left) {
    const so = worth(number);
    if (so && /^(?:een)?hal(?:f|ve)$/.test(left)) return { value: so + 0.5 };
    if (so && left === 'kwart') return { value: so / 4 };
    const next = DUTCH.find((name) => left.startsWith(name));
    // "Eenvoudig" and "eenmaal" are words, not numbers.
    if (!next) return so > 1 && COUNTED.test(left) ? { value: so, alone: true } : null;
    number = take(number, PARTS.nl.get(next));
    left = left.slice(next.length).replace(/^[eë]n(?=.)/, '');
  }
  return { value: worth(number), ends: number.ends };
}

/**
 * The numbers of a line that are written as words, in their order.
 * @param {string} line
 * @param {'en'|'nl'} language
 * @returns {{ word: string, value: number }[]}
 */
export function numbersIn(line, language) {
  const text = language === 'nl' ? line.normalize('NFC').replace(IN_ONE, '$1 $2') : line.normalize('NFC');
  const found = [];
  const glue = language === 'en' ? /^(?:\s|-|\sand\s)$/ : /^\s$/;
  let end = -1;
  for (const match of text.matchAll(/\p{L}+/gu)) {
    const word = match[0].toLowerCase();
    const behind = text.slice(match.index + match[0].length);
    const last = found.at(-1);
    const between = last ? text.slice(end, match.index) : '';
    // The article of "een half" is no one.
    if (language === 'nl' && word === 'een' && /^\s+(?:hal(?:f|ve)|kwart)(?!\p{L})/iu.test(behind)) continue;
    const share = SHARES[language][word];
    const part = share ? { value: share, alone: true } : language === 'en' ? PARTS.en.get(word) : dutchWord(word);
    if (!part || (share && /^[\s-]round/i.test(behind))) continue;
    const goesOn = last && glue.test(between) && (part.scale
      ? last.number.value && last.number.value < part.scale
      : !part.alone && (last.number.ends > part.value || (language === 'en' && last.number.value % 100 >= 20 && last.number.value % 10 === 0 && part.value < 10)));
    if (share && /^\s(?:and\sa|en\seen)\s$/i.test(between)) last.number = { ...last.number, value: last.number.value + share };
    else if (share && /^[\s-]$/.test(between) && (share !== 0.5 || word === 'halves' || worth(last.number) === 1)) last.number = { total: 0, value: worth(last.number) * share, ends: 0 };
    else if (goesOn) last.number = take(last.number, part);
    else found.push({ word: match[0], number: take(NOTHING, part) });
    end = match.index + match[0].length;
  }
  return found.map(({ word, number }) => ({ word, value: worth(number) }));
}

/** What is a word in a sentence, and a number where it stands by itself. "Zero", and "één" with its accents, are one wherever they stand. */
const LONE = { en: /^one$|(?<!\p{L})(?:zero|nil)(?!\p{L})/iu, nl: /^een$|(?<!\p{L})(?:één|eén|nul)(?!\p{L})/iu };
/** The number that a cell of a table has in words where a sentence would have none, or null. */
export const loneNumber = (words, language) => words.normalize('NFC').trim().match(LONE[language])?.[0] ?? null;

/** The first word of a line that is a number, or null. */
export function numberWord(line, language) {
  const text = line.normalize('NFC').replace(LET_BE[language], ' ');
  const number = numbersIn(text, language).find(({ word, value }) => value > 2 || !Number.isInteger(value) || !NO_NUMBER.has(word.toLowerCase()));
  return number?.word ?? text.match(AMOUNTS[language])?.[0] ?? null;
}
