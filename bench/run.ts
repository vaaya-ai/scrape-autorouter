// A runnable benchmark. It runs the sealed task set against every provider,
// scores each result for information yield, folds the outcomes into the stats,
// and prints the ranking those stats produce.
//
// The two providers here are mocks, so this runs with no API keys. Replace
// `scrape` with a real fetch to benchmark your own stack. Every provider runs
// the identical tasks, so the numbers compare.

import {
  InMemoryStatsStore,
  type RankCandidate,
  SCRAPE_PROBE_TASKS,
  assessScrapeYield,
  rankByInformation,
} from '../src/index.js'

interface BenchProvider {
  id: string
  priceCents: number
  scrape(url: string): Promise<{ latencyMs: number; body: unknown }>
}

// A capable provider. Returns real markdown for everything except the SPA,
// where it hits a bot wall (a 200 with CAPTCHA text — zero information).
const capable: BenchProvider = {
  id: 'capable',
  priceCents: 2,
  async scrape(url) {
    if (url.includes('react.dev')) {
      return { latencyMs: 900, body: { data: { markdown: 'Just a moment...' } } }
    }
    return { latencyMs: 850, body: { data: { markdown: 'x'.repeat(2000) } } }
  },
}

// A cheaper provider that returns thin shells for the article pages.
const cheap: BenchProvider = {
  id: 'cheap',
  priceCents: 1,
  async scrape(url) {
    const thin = url.includes('wikipedia') || url.includes('mozilla')
    return { latencyMs: 400, body: { data: { markdown: thin ? 'cookie banner' : 'y'.repeat(2000) } } }
  },
}

const PROVIDERS = [capable, cheap]

async function main() {
  const store = new InMemoryStatsStore()

  console.log(`Running ${SCRAPE_PROBE_TASKS.length} tasks against ${PROVIDERS.length} providers\n`)
  for (const provider of PROVIDERS) {
    for (const task of SCRAPE_PROBE_TASKS) {
      const { latencyMs, body } = await provider.scrape(task.url)
      const { yieldScore, flags } = assessScrapeYield(body, ['markdown'])
      store.record({
        provider: provider.id,
        action: 'scrape',
        taskClass: task.taskClass,
        ok: true,
        yieldScore,
        flags,
        latencyMs,
      })
      const flagStr = flags.length ? ` [${flags.join(', ')}]` : ''
      console.log(
        `  ${provider.id.padEnd(8)} ${task.taskClass.padEnd(8)} yield=${yieldScore.toFixed(2)} ${latencyMs}ms${flagStr}`,
      )
    }
  }

  console.log('\nStats after the benchmark:\n')
  const stats = store.read('scrape', 'default')
  // The probe recorded per task_class; collapse to one view for the demo print.
  const merged = store.read('scrape', 'article')
  for (const [id, row] of new Map([...stats, ...merged])) {
    console.log(
      `  ${id.padEnd(8)} n=${row.n} yieldEwma=${row.yieldEwma.toFixed(2)} p50=${Math.round(row.latencyP50Ewma)}ms`,
    )
  }

  const candidates: RankCandidate[] = PROVIDERS.map((p, i) => ({
    provider: p.id,
    priceCents: p.priceCents,
    priorityIndex: i,
  }))
  const order = rankByInformation(candidates, store.read('scrape', 'article'))
  console.log(`\nRanking for an article scrape: ${order.map((c) => c.provider).join(' > ')}`)
}

void main()
