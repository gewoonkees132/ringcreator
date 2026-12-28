// What the check of a text has to know of each language (docs/design/ring-guide.md, section 7): the words that
// make a claim of a sentence, how a sentence says whose words it gives and that something has no proof, the
// words for money, and the abbreviations that end in a full stop without ending the sentence.

import { numbersIn } from './numbers.mjs';

const words = (list) => list.trim().split(/\s+/).join('|');
/** Whole words out of a list, whatever their case. */
const oneOf = (list, flags = 'iu') => new RegExp(`(?<![\\p{L}\\p{N}])(?:${words(list)})(?![\\p{L}\\p{N}])`, flags);
/** Up to three words between two others, and nothing that ends or parts a sentence. "No better proof" says that there is some. */
const few = (but) => `(?:(?!(?:${but})(?!\\p{L}))[\\p{L}-]+\\s+){0,3}`;

export const LANGUAGES = {
  en: {
    // Without what is said to a reader far more often than of the world: "First, wash your hands", "every day", "each other", "all you need".
    claims: oneOf(`most mostly first(?!,) always never every(?!\\s+(?:day|evening|night|morning|week|month|year|time)) each(?!\\s+(?:other|of\\s+you)) all(?!\\s+(?:day|you)) none only
      nobody everybody everyone everything(?!\\s+you) everywhere nowhere
      oldest earliest newest youngest largest biggest greatest smallest strongest hardest softest heaviest lightest highest lowest widest narrowest thickest
      thinnest longest shortest purest rarest finest cheapest safest best worst usually typically generally often rarely seldom majority century centuries`),
    whose: /according to/i,
    whoseWords: 'according to',
    /** These make a figure round, or only a limit: another one beside it could still be right. */
    loose: oneOf('about around roughly approximately nearly almost close some over under above below more less fewer least most than up'),
    /** These turn what a figure says: "none above 1 gram". A drawing shows the figure alone. */
    denies: oneOf('no not none nothing never neither nor without'),
    proof: [
      new RegExp(`\\bno\\s+${few('better|stronger|clearer|other|further|more')}(?:proof|evidence)\\b`, 'iu'),
      /\b(?:nobody|no one|never|nowhere)\b[^.?!,;:]*\b(?:proof|evidence|prove[dn]?)\b/i,
      /\b(?:not|cannot)\b[^.?!,;:]*\b(?:proven?|proved)\b/i,
      /\bunprove[nd]\b/i,
      /\bwithout\s+(?:any\s+)?(?:proof|evidence)\b/i,
      /\b(?:proof|evidence)\b[^.?!,;:]*\b(?:not|never)\s+(?:been\s+)?(?:found|seen|given)\b/i,
      /\b(?:proof|evidence)\b[^.?!;:]*\b(?:found|find|is|was)\s+(?:none|nothing)\b/i,
    ],
    proofWords: 'no proof was found',
    money: {
      currency: oneOf('euros? dollars? cents? pence guilders? florins? francs? reichsmarks? shillings? kronor yen rupees? bucks? quid EUR USD GBP CHF NLG'),
      weight: oneOf('pounds?'),
      price: oneOf('sterling cost costs price prices priced pay pays paid worth spend spends spent sell sells sold buy buys bought'),
      weighs: oneOf('weighs? weighed weighing weight'),
      coin: /\b(?:coins?|pieces?|notes?|banknotes?)\b/i,
      vague: oneOf('few several many hundreds thousands tens dozens millions'),
      many: oneOf('hundreds thousands tens dozens millions'),
      between: oneOf('a of and or to old new'),
      /** What stands between a price and its sum: "costs about 500", "the price was 500". */
      about: oneOf('a an about around some roughly up to at least most more less than only just almost nearly over under between from for you them us is was are were of'),
      /** What may follow a sum that is a sum by itself. */
      goesOn: oneOf('or and to each apiece per(?!\\s+cent) for'),
      year: oneOf('in since after'),
    },
    decades: { twenties: 20, thirties: 30, forties: 40, fifties: 50, sixties: 60, seventies: 70, eighties: 80, nineties: 90 },
    abbreviations: new Set(['e.g', 'i.e', 'mr', 'mrs', 'ms', 'dr', 'prof', 'st', 'vs', 'c', 'ca', 'approx', 'cf', 'incl', 'excl']),
    /** These are abbreviations before a figure only: "No. 5", and "Is it? No." */
    numbered: new Set(listOf('max min art arts fig figs no nos p pp vol ch sec sect par para est al ed pt jan feb mar apr jun jul aug sep sept oct nov dec')),
    /** These end a sentence when a new one begins behind them. */
    endings: new Set(['etc', 'jr', 'sr', 'b.c', 'a.d']),
    /** What a sentence begins with, so that "in the U.S. The war" is two of them and "the U.S. Mint" is not. */
    openers: new Set(listOf(`The A An It Its This That These Those He She They We You There Their In On At If When While As So But And Or For Both Some Many
      Most Not Yet Since After Before By From To With`)),
    thousands: ',',
    decimal: '.',
    scales: { thousand: 1e3, million: 1e6, billion: 1e9 },
  },
  nl: {
    claims: oneOf(`meest meesten? eerste altijd nooit elk(?!\\s+jaar) elke(?!\\s+(?:dag|avond|nacht|ochtend|week|maand|keer)) ieder(?!\\s+(?:jaar|van\\s+jullie))
      iedere(?!\\s+(?:dag|avond|nacht|ochtend|week|maand|keer)) iedereen niemand nergens overal alle alles(?!\\s+wat\\s+(?:je|jullie)) allemaal alleen enige
      oudste? vroegste? nieuwste? jongste? grootste? kleinste? sterkste? hardste? zachtste? zwaarste? lichtste? hoogste? laagste? breedste? smalste? dikste? dunste?
      langste? kortste? zuiverste? zeldzaamste? fijnste? mooiste? goedkoopste? duurste? veiligste? beste slechtste? meestal doorgaans gewoonlijk vaak zelden meerderheid eeuw eeuwen`),
    whose: /\bvolgens\b/i,
    whoseWords: 'volgens',
    loose: oneOf("ongeveer rond circa grofweg bijna haast zo['’]n ruim krap iets boven onder meer minder minstens minimaal maximaal hoogstens hooguit dan tot kleine"),
    denies: oneOf('geen niet niets nooit noch zonder'),
    proof: [
      new RegExp(`(?<!\\p{L})(?:geen|nooit|nergens)\\s+${few('beter|sterker|duidelijker|ander|verder|meer')}bewij(?:s|zen)(?!\\p{L})`, 'iu'),
      /\b(?:niet|nooit|nergens|niemand)\b[^.?!,;:]*\b(?:bewezen|bewijzen)\b/i,
      /\bonbewezen\b/i,
      /\bzonder\s+(?:enig\s+)?bewijs\b/i,
      /\bbewijs\b[^.?!,;:]*\b(?:ontbreekt|is\s+er\s+niet|(?:niet|nooit|nergens)\s+(?:gevonden|gezien|geleverd))\b/i,
      /\b(?:bewijs\b[^.?!,;:]*\b(?:vond|vonden|vinden|kennen|zagen)|bewezen\s+(?:is|zijn|werd|was))\b[^.?!,;:]*\b(?:niet|nooit|nergens)\b/i,
    ],
    proofWords: 'geen bewijs gevonden',
    money: {
      currency: oneOf("euro(?:['’]?s)? dollars? cent guldens? florijn(?:en)? frank(?:en)? francs? reichsmark shillings? kronen yen pence EUR USD GBP CHF NLG"),
      weight: oneOf('pond'),
      price: oneOf('sterling kost kosten kostte kostten prijs prijzen betaal betaalt betaalde betaalden betaald waard uitgeven uitgegeven verkocht koopt kocht'),
      weighs: oneOf('weegt wegen woog wogen gewicht'),
      coin: /\p{L}*(?:munt(?:en|je|jes|stuk|stukken)?|biljet(?:ten)?|briefjes?)(?!\p{L})/iu,
      vague: oneOf('paar enkele honderden duizenden tientallen miljoenen'),
      many: oneOf('honderden duizenden tientallen miljoenen'),
      between: oneOf('een van en of tot à oude nieuwe'),
      about: oneOf('een ongeveer rond zo’n zo circa ca minstens hoogstens meer minder dan maar nog wel bijna ruim tot van voor tussen is was zijn waren er je jullie samen om'),
      goesOn: oneOf('of en tot per voor samen waard'),
      year: oneOf('in sinds na'),
    },
    decades: { tien: 10, twintig: 20, dertig: 30, veertig: 40, vijftig: 50, zestig: 60, zeventig: 70, tachtig: 80, negentig: 90 },
    abbreviations: new Set(listOf('bijv bv d.w.z o.a ca dhr mevr dr drs prof st mr ing ir vgl resp c incl excl evt nl t.o.v m.b.t i.v.m i.p.v m.n n.a.v d.m.v o.l.v')),
    numbered: new Set(listOf('max min art fig nr nrs p pp blz hfst stb stcrt al ed pt jan feb mrt apr jun jul aug sep sept okt nov dec')),
    endings: new Set(['enz', 'etc', 'e.d', 'jr', 'sr', 'v.chr', 'n.chr']),
    openers: new Set(listOf(`De Het Een Dit Dat Deze Die Er Hij Zij Ze We Wij Je Jij In Op Aan Als Toen Terwijl Zo Maar En Of Want Voor Beide Sommige Veel
      Niet Sinds Na Bij Uit Naar Met Daar Daarom Toch Ook Wie Wat`)),
    thousands: '.',
    decimal: ',',
    scales: { duizend: 1e3, miljoen: 1e6, mln: 1e6, miljard: 1e9, mld: 1e9 },
  },
};

function listOf(list) { return list.trim().split(/\s+/); }

/** The words of a line; `gap` is what stands behind one, up to the next. */
function wordsOf(text) {
  const list = [...text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}.,'’]*/gu)].map((match) => { const word = match[0].replace(/[.,'’]+$/, ''); return { word, from: match.index, to: match.index + word.length }; });
  return list.map(({ word, to }, index) => ({ word, gap: text.slice(to, list[index + 1]?.from ?? text.length) }));
}

/**
 * An amount of money in a line, or null: "€ 500", "500,-", "20 US dollars", "a few hundred euros", "the price was 500".
 * A coin is a thing ("a 2-euro coin"), a pound is a weight unless a price stands near it, and per cent is no money at all.
 */
export function moneyIn(text, language) {
  const symbol = text.match(/\p{Sc}\s?[\d.,]*|\d[.,][-–—](?!\d)/u);
  if (symbol) return symbol[0].replace(/[\s.,]+$/, '');
  const { currency, weight, price, weighs, coin, vague, many, between, about, goesOn, year } = LANGUAGES[language].money;
  const list = wordsOf(text);
  const isAmount = (word) => /^\d/.test(word) || vague.test(word) || (word.toLowerCase() !== 'een' && numbersIn(word, language).length > 0);
  /** Whether two words that follow each other belong together: nothing but a space or a hyphen parts them. */
  const isNext = (index) => /^[\s-]*$/.test(list[index]?.gap ?? '|') && index + 1 < list.length;
  const say = (one, last) => list.slice(one, last + 1).map(({ word }) => word).join(' ');

  for (let index = 0; index < list.length; index += 1) {
    const { word } = list[index];
    if (/^(?:tientjes?|tenners?)$/i.test(word)) return word;
    const isMoney = currency.test(word) && !(/^cents?$/i.test(word) && /^per$/i.test(list[index - 1]?.word ?? ''));
    if (!isMoney && !(weight.test(word) && price.test(text) && !weighs.test(text))) continue;

    // "A 10-cent or a 20-cent coin", "a coin of 1 or 2 euros": the word for the coin stands at either end of such words.
    const isOfIt = (each) => between.test(each.word) || isAmount(each.word) || currency.test(each.word);
    let [first, last] = [index, index];
    while (isNext(last) && !coin.test(list[last].word) && (coin.test(list[last + 1].word) || isOfIt(list[last + 1]))) last += 1;
    while (first > 0 && isNext(first - 1) && !coin.test(list[first].word) && (coin.test(list[first - 1].word) || isOfIt(list[first - 1]))) first -= 1;
    if (coin.test(list[last].word) || coin.test(list[first].word)) continue;

    // The amount in front of it, with at most two names between: "20 US dollars", "hundreds of old Swiss francs".
    let from = index - 1;
    let names = 0;
    while (from >= 0 && isNext(from) && !isAmount(list[from].word) && (between.test(list[from].word) || (/^\p{Lu}/u.test(list[from].word) && names < 2))) {
      if (!between.test(list[from].word)) names += 1;
      from -= 1;
    }
    // "In 1948 guilders were still in use": a year is no amount.
    const isYear = /^(?:1\d|20)\d\d$/.test(list[from]?.word ?? '') && year.test(list[from - 1]?.word ?? '');
    if (from >= 0 && isNext(from) && isAmount(list[from].word) && !isYear) return say(from, index);
    if (isNext(index) && /^\d/.test(list[index + 1].word)) return say(index, index + 1);
  }

  // A price without its currency: the sum stands by itself, and nothing is counted with it, as in "it costs 10 minutes".
  const isSum = (index) => {
    const { word, gap } = list[index];
    if (/^\d[\d.,]*$/.test(word)) return !/^\s?[%‰°]/.test(gap);
    const [number] = numbersIn(say(index, index + 2), language);
    return many.test(word) || (number?.word === word && number.value >= 10);
  };
  for (let index = 0; index < list.length; index += 1) {
    if (!price.test(list[index].word)) continue;
    let from = index + 1;
    while (from <= index + 4 && isNext(from - 1) && isNext(from) && about.test(list[from].word)) from += 1;
    if (!isNext(from - 1) || !isSum(from)) continue;
    let last = from;
    while (isNext(last) && (isSum(last + 1) || (goesOn.test(list[last + 1].word) && isNext(last + 1) && isSum(last + 2)))) last += 1;
    if (!isNext(last) || goesOn.test(`${list[last + 1].word} ${list[last + 2]?.word ?? ''}`.trim())) return say(index, last);
  }
  return null;
}

export const LANGUAGE_NAMES = { en: 'English', nl: 'Dutch' };

/** Characters that nobody sees, that every font draws otherwise, or that turn the direction of what follows: never in a fact or a text. */
export const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u2028-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF0-\uFFFB\u2800\uE000-\uF8FF\u{13430}-\u{1345F}\u{1BCA0}-\u{1BCA3}\u{1D173}-\u{1D17A}\u{E0000}-\u{E0FFF}\u{F0000}-\u{10FFFF}]/u;
export const INVISIBLES = new RegExp(INVISIBLE.source, 'gu');

/** HTML in a text: a tag, a comment or an entity. */
export const HTML = /<\/?[a-z!][^>]*>?|&(?:[a-z][a-z0-9]*|#\d+|#x[0-9a-f]+);/i;

/** The endings of the open web that no sentence has behind a full stop, and those that are a word as well: small letters only. */
const ENDINGS = 'com|net|org|nl|eu|uk|info|shop|store|museum|online|site|amsterdam|io|dev|gov|edu';
const WORDS_TOO = 'be|de|fr|ch|at|it|es|us|me|co|app|art|gold';
/** An address that is written out: with http, with www, or a name with a common ending. */
export const ADDRESS = new RegExp(`\\b(?:https?|ftp):|\\bwww\\.|\\b[a-z0-9][a-z0-9-]*\\.(?:${ENDINGS}|(?-i:${WORDS_TOO}))\\b`, 'i');
/** What a shop or a workshop puts before or behind its name. */
export const TRADE = /^(?:juweliers?|jewell?ers?|goudsmid|goldsmiths?)\s+|\s+(?:juweliers?|jewell?ers?|jewell?ery|goudsmid|goudsmeden|edelsmid|edelsmeden|goldsmiths?|sieraden|trouwringen|wedding\s+(?:rings|bands)|rings|diamonds?|diamanten)$/i;
/** The end of a name that is an address or a form of company, which the reader does not need: "BlueNile.com", "Goud & Zoon B.V." */
export const NAME_ENDING = new RegExp(`(?:\\.(?:${ENDINGS}|${WORDS_TOO})|,?\\s+(?:B\\.?V|N\\.?V|Inc|Ltd|LLC|GmbH|Limited)\\.?)$`, 'i');
