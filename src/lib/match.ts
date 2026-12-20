// Rapprochement approximatif des noms lus sur la photo avec la liste des élèves.
export function nameTokens(s: string): string[] {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

const tokenMatch = (a: string, b: string) =>
  a === b || (a.length > 3 && b.length > 3 && a.slice(0, 4) === b.slice(0, 4));

export function matchScore(a: string, b: string): number {
  const ta = nameTokens(a);
  const tb = nameTokens(b);
  if (!ta.length || !tb.length) return 0;
  const used = new Set<number>();
  let common = 0;
  for (const x of ta) {
    const j = tb.findIndex((y, k) => !used.has(k) && tokenMatch(x, y));
    if (j >= 0) {
      used.add(j);
      common++;
    }
  }
  return common / Math.max(ta.length, tb.length);
}

/** Index du meilleur nom (score >= 0,5), ou -1. `skip` : index déjà attribués. */
export function bestMatch(name: string, candidates: string[], skip?: Set<number>): number {
  let best = -1;
  let bestScore = 0;
  candidates.forEach((c, i) => {
    if (skip?.has(i)) return;
    const sc = matchScore(name, c);
    if (sc > bestScore) {
      bestScore = sc;
      best = i;
    }
  });
  return bestScore >= 0.5 ? best : -1;
}
