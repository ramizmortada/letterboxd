/* Small display helpers shared by the shadow-root UI. */
export const COLORS = {
  accent: "var(--tm-accent)",
  green: "var(--tm-green)",
  red: "var(--tm-red)",
};

export function plural(n: number, one: string, many: string) {
  return n + " " + (n === 1 ? one : many);
}

/** Score colour: green at 70+, the Letterboxd orange in the middle, red below 40. */
export function scoreColor(score: number) {
  return score >= 70 ? COLORS.green : score >= 40 ? COLORS.accent : COLORS.red;
}

export function diagnosticsText(diag: unknown): string {
  try { return JSON.stringify(diag, null, 1); } catch { return String(diag); }
}
