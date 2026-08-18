// The pure ranking. Most information, cheapest at that yield, fastest, then
// static priority. No database and no side effects live here.

export interface ProviderStatsRow {
  provider: string
  n: number
  ok: number
  blocked: number
  thin: number
  failed: number
  yieldEwma: number
  latencyP50Ewma: number
  latencyP95Ewma: number
}

// Optimistic prior: an unknown provider ranks as a decent-but-unproven option
// (0.7 expected yield at 5 pseudo-observations), so new providers get real
// traffic instead of being starved by an incumbent's perfect record.
export const PRIOR_N = 5
export const PRIOR_YIELD = 0.7

/** Prior-smoothed expected yield: what ranking actually compares. */
export function expectedYield(stats: ProviderStatsRow | undefined): number {
  if (!stats || stats.n === 0) return PRIOR_YIELD
  return (stats.yieldEwma * stats.n + PRIOR_YIELD * PRIOR_N) / (stats.n + PRIOR_N)
}

export interface RankCandidate {
  provider: string
  priceCents: number
  /** Position in the static priority list — the final tiebreak. */
  priorityIndex: number
}

// Providers within this expected-yield distance count as "the same amount of
// information", so the cheaper one wins.
export const YIELD_EPSILON = 0.05

/** Rank candidates: most information, cheapest, fastest, then priority. */
export function rankByInformation(
  candidates: RankCandidate[],
  stats: Map<string, ProviderStatsRow>,
): RankCandidate[] {
  const scored = candidates.map((c) => ({
    c,
    ey: expectedYield(stats.get(c.provider)),
    p50: stats.get(c.provider)?.latencyP50Ewma ?? Number.MAX_SAFE_INTEGER,
  }))
  scored.sort((a, b) => {
    if (Math.abs(a.ey - b.ey) > YIELD_EPSILON) return b.ey - a.ey
    if (a.c.priceCents !== b.c.priceCents) return a.c.priceCents - b.c.priceCents
    if (a.p50 !== b.p50) return a.p50 - b.p50
    return a.c.priorityIndex - b.c.priorityIndex
  })
  return scored.map((s) => s.c)
}
