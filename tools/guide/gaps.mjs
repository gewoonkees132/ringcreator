// Two versions of a list side by side, for the route and for the gate of the Ring guide (docs/design/ring-guide.md,
// sections 12 and 17): what both have in the same order stays, and between that lies what went and what came.

/**
 * @param {string[]} old
 * @param {string[]} now
 * @returns {{ gone: number[], come: number[] }[]} the places in `old` of what is no longer there, and in `now` of what stands where that was
 */
export function gapsBetween(old, now) {
  // How long the longest row is that both still have in common from here on.
  const length = Array.from({ length: old.length + 1 }, () => new Array(now.length + 1).fill(0));
  for (let one = old.length - 1; one >= 0; one -= 1) for (let two = now.length - 1; two >= 0; two -= 1) length[one][two] = old[one] === now[two] ? length[one + 1][two + 1] + 1 : Math.max(length[one + 1][two], length[one][two + 1]);
  const gaps = [];
  let gap = { gone: [], come: [] };
  const close = () => { if (gap.gone.length || gap.come.length) gaps.push(gap); gap = { gone: [], come: [] }; };
  let [one, two] = [0, 0];
  while (one < old.length || two < now.length) {
    if (one < old.length && two < now.length && old[one] === now[two]) { close(); one += 1; two += 1; }
    else if (two >= now.length || (one < old.length && length[one + 1][two] >= length[one][two + 1])) { gap.gone.push(one); one += 1; }
    else { gap.come.push(two); two += 1; }
  }
  close();
  return gaps;
}
