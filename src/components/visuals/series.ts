/** The palette's series colours (--series-1 … --series-6 in src/palette.css), used in turn. */
export const seriesColor = (i: number) => `var(--series-${(i % 6) + 1})`;
