// The checksums under which a PASS is kept (docs/design/ring-guide.md, section 12, "The files of a run").
//
// How one of these is made never changes: every PASS of every article would be gone at once. A new way comes
// beside the old one, with the next number in front.

import { createHash } from 'node:crypto';

/** Sixteen characters that stand for a value: text, bytes, or anything JSON can write. */
export function digest(value) {
  const bytes = typeof value === 'string' || value instanceof Uint8Array ? value : JSON.stringify(value);
  return createHash('sha256').update(bytes).digest('hex').slice(0, 16);
}

/** A fact as the checker read it: what it says, the words, where they stand, where it holds and how strong it is. */
export const factSum = (fact) => `1:${digest(['fact', fact.kind, fact.statement, fact.words, fact.source, fact.link, fact.opens, fact.holds, fact.strengthLine,
  fact.searched.map((place) => place.address)])}`;

const markOf = (mark, facts) => (mark ? [mark.app, mark.sum, mark.facts.map((number) => (facts.has(number) ? factSum(facts.get(number)) : number))] : null);

/**
 * A line with the facts it rests on.
 * @param {object} line
 * @param {{ language: string, facts: Map<string, object>, beside?: string|null }} with `beside` is the sum of the English line next to a Dutch one
 */
export const lineSum = (line, { language, facts, beside = null }) => `1:${digest(['line', language, line.key ?? null, line.name ?? null, line.text, markOf(line.mark, facts), beside])}`;

/** The name of a line by its own words and mark, without what its facts say: it stays when a fact is repaired. */
export const lineId = (line, language) => `${language}:${digest([line.key ?? null, line.name ?? null, line.text, line.mark?.text ?? null]).slice(0, 8)}`;

/** What a block is beside its lines: how high a heading stands, how a list falls apart, which picture it shows or why it has none, and what a table draws. */
const formOf = (block) => (block.type === 'list' ? [block.ordered, block.items.map((item) => item.length)] : block.level ?? block.file ?? block.none ?? block.draws?.map((draw) => draw?.text ?? null) ?? null);

/** The text as a whole: every line in its place. */
export const wholeSum = (blocks, sumOf, language) => {
  const shape = (block) => [block.type, formOf(block), (block.blocks ? block.blocks.map(shape) : linesOf(block).map(sumOf))];
  return `1:${digest(['whole', language, blocks.map(shape)])}`;
};

/** The lines of one block, as they are read: the name of a file is none, nor is the reason why there is no picture. */
export const linesOf = (block) => (block.rows ? block.rows.map((row) => row.line ?? row).filter((line) => !['file', 'none'].includes(line.kind)) : block.lines ?? []);

/** Which words were found where, and on which day: what `confirm` notes of a fact, so that nobody writes `Read` by hand. */
export const readSum = (fact) => digest(['read', fact.words, fact.opens ?? fact.link, fact.searched.map((place) => place.address), fact.read]);
