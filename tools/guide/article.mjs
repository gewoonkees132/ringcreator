// One article of the Ring guide as a whole: its plan, its two texts, the facts they rest on, and which Dutch
// line stands beside which English one (docs/design/ring-guide.md, sections 5 to 7 and 12).

import { documentOf, factPath, readFacts, themeOfNumber } from './facts.mjs';
import { factSum, lineId, lineSum, linesOf, wholeSum } from './sums.mjs';
import { allBlocks, readText } from './text.mjs';

export const articlePath = (id) => `docs/guide/${id}/article.json`;
export const textPath = (id, language) => `docs/guide/${id}/${language}.md`;
export const checkPath = (id) => `docs/guide/${id}/check.json`;

/** A JSON file, or null when it is not there or cannot be read. */
export function readJson(files, path) {
  try { return JSON.parse(files.read(path)); } catch { return null; }
}

/** The plans that these files hold: `[{ id, article }]`. Of a plan that cannot be read `article` is null. */
export const plansIn = (files) => files.list('docs/guide').filter((id) => files.exists(articlePath(id))).map((id) => ({ id, article: readJson(files, articlePath(id)) }));
/** The articles that these files hold, without the ones whose plan cannot be read. */
export const articlesIn = (files) => plansIn(files).filter(({ article }) => article);

/** The text of a plan with another status. The rest stays as it is written, so that git finds one line changed and not all of them. */
export function withStatus(source, status) {
  const plan = { ...JSON.parse(source), status };
  const text = source.replace(/("status"\s*:\s*)"[^"]*"/, (_, name) => `${name}"${status}"`);
  return JSON.stringify(JSON.parse(text)) === JSON.stringify(plan) ? text : `${JSON.stringify(plan, null, 2)}\n`;
}

// A text or a fact file is read many times over in one run of the tool: the answer depends on nothing but its bytes.
const kept = new Map();
function keep(key, make) {
  if (!kept.has(key)) {
    if (kept.size > 200) kept.clear();
    kept.set(key, make());
  }
  return kept.get(key);
}
export const parseText = (source, language) => keep(`${language}\n${source}`, () => readText(source, language));
export const parseFacts = (source) => keep(`facts\n${source}`, () => readFacts(source));

/** The live articles that rest on the facts of a theme. */
export const articlesOn = (files, theme, guide) => articlesIn(files).filter(({ id, article }) => article.status === 'live' && readArticle(id, files, guide).theme?.id === theme.id).map(({ id }) => id);

export const howPath = (language) => `docs/guide/how.${language}.md`;
/** The text of "How we make these articles" (D181), without facts and with a link of its own; null when it is not there. */
export const readHow = (files, language) => { const source = files.read(howPath(language)); return source === null ? null : readText(source, language, { issues: true }); };

export const factsUnder = (lines) => new Set(lines.flatMap((line) => line.mark?.facts ?? []));

/** Blocks laid side by side: what of a block has to be the same in both languages. */
function shapeOf(block, isLocal) {
  if (block.blocks) return [block.type, block.blocks.map((each) => shapeOf(each, isLocal))];
  if (block.type === 'heading') return ['heading', block.level];
  if (block.type === 'list') return ['list', block.ordered, block.items.map((item) => item.length)];
  if (block.type === 'table') return ['table', block.rows.map((row) => row.cells.length), block.draws?.map((draw) => draw?.text ?? null) ?? null];
  if (block.rows) return [block.type, block.rows.filter((row) => !isLocal(row)).map((row) => [row.kind, row.key, row.kind === 'file' ? row.text : row.kind === 'under' ? row.text.split(' | ').length : null])];
  return [block.type, block.lines.length];
}

/**
 * Reads an article.
 * @param {string} id
 * @param {{ read: (path: string) => string|null, exists: (path: string) => boolean, list: (folder: string) => string[] }} files
 * @param {object} guide docs/guide/guide.json
 * @param {{ theme?: string|null, both?: boolean }} [options] `theme` is the one whose facts the run of this article rests on, where there is
 *   such a run; `both` says that both facts of a doubt need a PASS, as in a recheck
 */
export function readArticle(id, files, guide, { theme: fixed = null, both = false } = {}) {
  const article = readJson(files, articlePath(id));
  const texts = {};
  for (const language of ['en', 'nl']) {
    const source = files.read(textPath(id, language));
    texts[language] = source === null ? null : parseText(source, language);
  }
  // An article rests on the fact file of the theme it began in, and may have changed its theme since.
  const marked = [...factsUnder([...(texts.en?.lines ?? []), ...(texts.nl?.lines ?? [])])];
  const themes = [...new Set(marked.map((number) => themeOfNumber(number, guide)?.id).filter(Boolean))];
  const themed = (name) => guide.themes.find((each) => each.id === name) ?? null;
  const theme = themed(fixed) ?? themed(themes.length === 1 ? themes[0] : article?.theme);
  const factSource = theme ? files.read(factPath(theme)) : null;
  const { facts: list, problems: factProblems } = factSource === null ? { facts: [], problems: [] } : parseFacts(factSource);
  const facts = new Map(list.map((fact) => [fact.number, fact]));

  /** The rows of `sources` that only the local part of a language needs have no line beside them. */
  const localRows = {};
  for (const language of ['en', 'nl']) {
    const lines = texts[language]?.lines ?? [];
    const documents = (which) => new Set([...factsUnder(lines.filter((line) => line.kind !== 'source' && which(line)))].map((number) => documentOf(facts.get(number) ?? { link: number })));
    const shared = documents((line) => !line.local);
    const local = documents((line) => line.local);
    localRows[language] = new Set(lines.filter((line) => line.kind === 'source').filter((line) => {
      const name = documentOf(facts.get(line.key) ?? { link: line.key });
      return local.has(name) && !shared.has(name);
    }));
  }
  const isLocal = (line, language) => Boolean(line.local) || localRows[language].has(line);

  /** Dutch lines with the English line beside them, and where the two stop being alike. */
  const beside = new Map();
  let differs = null;
  if (texts.en && texts.nl) {
    const blocks = (language) => texts[language].blocks.filter((block) => block.type !== 'local');
    const [en, nl] = [blocks('en'), blocks('nl')];
    const at = Array.from({ length: Math.max(en.length, nl.length) }, (_, index) => index)
      .find((index) => !en[index] || !nl[index] || JSON.stringify(shapeOf(en[index], (row) => isLocal(row, 'en'))) !== JSON.stringify(shapeOf(nl[index], (row) => isLocal(row, 'nl'))));
    if (at === undefined) {
      const lines = (language, list_) => [texts[language].title, texts[language].description, ...allBlocks(list_).flatMap((block) => linesOf(block))].filter((line) => line && !isLocal(line, language));
      const [left, right] = [lines('en', en), lines('nl', nl)];
      right.forEach((line, index) => beside.set(line, left[index]));
    } else {
      differs = { en: en[at] ?? null, nl: nl[at] ?? null };
    }
  }

  const sums = new Map();
  const ids = new Map();
  const factSums = new Map();
  /** The checksum of a line, of the Dutch ones with the English beside it. */
  const sumOf = (line, language) => {
    if (!sums.has(line)) {
      const other = language === 'nl' ? beside.get(line) : null;
      sums.set(line, lineSum(line, { language, facts, beside: other ? sumOf(other, 'en') : null }));
    }
    return sums.get(line);
  };
  return {
    id,
    both,
    article,
    theme,
    texts,
    facts,
    factProblems,
    factSource,
    beside,
    differs,
    isLocal,
    sumOf,
    idOf(line, language) {
      if (!ids.has(line)) ids.set(line, lineId(line, language));
      return ids.get(line);
    },
    factSum(number) {
      if (!factSums.has(number)) factSums.set(number, factSum(facts.get(number)));
      return factSums.get(number);
    },
    wholeSum: (language) => wholeSum([{ type: 'head', lines: [texts[language].title, texts[language].description].filter(Boolean) }, ...texts[language].blocks], (line) => sumOf(line, language), language),
  };
}
