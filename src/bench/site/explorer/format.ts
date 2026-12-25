/** Formats a chart/table number: one decimal, trailing `.0` dropped. */
export const fmt = (v: number): string => {
  const s = v.toFixed(1);
  return s.endsWith(".0") ? s.slice(0, -2) : s;
};
