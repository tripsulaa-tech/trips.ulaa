/** Column spans (1 or 2) for a two-column bento grid with `grid-flow-dense`, chosen so
 *  every row is completely filled: long labels take a full row, short ones pair up, and
 *  if the short ones would leave one alone the longest of them is widened. */
export function bentoSpans(labels: string[], maxShort = 18): (1 | 2)[] {
  const spans: (1 | 2)[] = labels.map(l => (l.trim().length > maxShort ? 2 : 1));
  const shorts = spans.flatMap((s, i) => (s === 1 ? [i] : []));
  if (shorts.length % 2 === 1) {
    const longest = shorts.reduce((a, b) => (labels[b].length > labels[a].length ? b : a));
    spans[longest] = 2;
  }
  return spans;
}
