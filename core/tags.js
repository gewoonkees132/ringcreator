// The Look and Feel chips (design document, sections 3.1 and 3.2, D103). They sort the
// starting designs and the shapes, and dim what does not match. They never hide a card.

/**
 * Sorts cards by the chosen chips. Inside a group the chips widen the choice (Classic or
 * Vintage); across the groups they narrow it (Classic and Slim).
 * @template {{tags: string[]}} Card
 * @param {Card[]} cards in the order of the library, which each half keeps
 * @param {string[]} chosen ids of tags
 * @returns {{matching: Card[], others: Card[], none: boolean}} `others` follow under the
 *   divider, dimmed. `none`: no card matches both choices, so all of them are in
 *   `matching` and none is dimmed
 */
export function sortByTags(cards, chosen, library) {
  const groups = library.tags
    .map((group) => group.tags.filter((tag) => chosen.includes(tag)))
    .filter((tags) => tags.length > 0);
  const matches = (card) => groups.every((tags) => tags.some((tag) => card.tags.includes(tag)));
  const matching = cards.filter(matches);
  if (matching.length === 0) return { matching: [...cards], others: [], none: true };
  return { matching, others: cards.filter((card) => !matches(card)), none: false };
}
