// Sealed scraping probe tasks (protocol adapted from AgentSLABench,
// arXiv:2608.00805). Every provider runs the IDENTICAL tasks so profiles
// compare. The set is versioned: changing a URL means a new version, never an
// in-place edit, so benchmark rows stay comparable within a version.
//
// Deliberately small. `bot_walled` is intentionally absent in v1: probing
// anti-bot walls on a schedule is adversarial traffic we do not send.
// Blocked-rate data comes from live traffic's yield checks instead.

export const PROBE_SET_VERSION = 'scrape-v1'

export interface ProbeTask {
  /** Stable id (set version + slug) — the benchmark row's task_id. */
  id: string
  taskClass: 'static' | 'js_spa' | 'article'
  url: string
}

export const SCRAPE_PROBE_TASKS: ProbeTask[] = [
  { id: `${PROBE_SET_VERSION}:static-example`, taskClass: 'static', url: 'https://example.com' },
  {
    id: `${PROBE_SET_VERSION}:article-wikipedia`,
    taskClass: 'article',
    url: 'https://en.wikipedia.org/wiki/Web_scraping',
  },
  {
    id: `${PROBE_SET_VERSION}:article-mdn`,
    taskClass: 'article',
    url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/200',
  },
  { id: `${PROBE_SET_VERSION}:js_spa-react`, taskClass: 'js_spa', url: 'https://react.dev' },
]
