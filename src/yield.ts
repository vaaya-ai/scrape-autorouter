// Deterministic information-yield scoring for scrape results. "Success" from the
// vendor is not the win condition. Getting the content is. A 200 whose body is a
// CAPTCHA wall scores ~0 and must steer routing away from that provider for that
// domain. No model in the path: every check here is a string test.

export interface YieldAssessment {
  /** 0..1 — how much of the asked-for information came back. */
  yieldScore: number
  /** Typed flags: 'blocked' | 'thin_content' | 'missing_format'. */
  flags: string[]
}

// Signatures of bot walls that arrive as HTTP 200. Lowercased substrings,
// deliberately few and high-precision: a false 'blocked' poisons a provider's
// stats for the domain, so only unambiguous wall text belongs here.
const BLOCK_SIGNATURES = [
  'just a moment...',
  'verify you are human',
  'attention required! | cloudflare',
  'enable javascript and cookies to continue',
  'captcha-delivery.com',
  'access to this page has been denied',
]

// Below this many characters of markdown/text, a "successful" scrape almost
// never contains the page's information. It is a shell, a cookie banner, or a
// truncated fetch.
const THIN_CONTENT_CHARS = 200

/** Pull the content strings out of a Firecrawl-shaped response
 *  (`{ success, data: { markdown?, html?, rawHtml?, links?, screenshot? } }`),
 *  tolerating vendors that flatten `data` or use `content`. */
function extractContent(data: unknown): {
  text: string
  fields: Set<string>
} {
  const fields = new Set<string>()
  let text = ''
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') return
    const obj = node as Record<string, unknown>
    for (const key of ['markdown', 'html', 'rawHtml', 'text', 'content', 'plainText']) {
      const v = obj[key]
      if (typeof v === 'string' && v.length > 0) {
        fields.add(key === 'rawHtml' ? 'html' : key === 'plainText' ? 'text' : key)
        if (v.length > text.length) text = v
      }
    }
    if (Array.isArray(obj.links) && obj.links.length > 0) fields.add('links')
    if (typeof obj.screenshot === 'string' && obj.screenshot.length > 0) fields.add('screenshot')
    if (obj.data && typeof obj.data === 'object') visit(obj.data)
  }
  visit(data)
  return { text, fields }
}

/** Score a billed scrape result. `requestedFormats` defaults to ['markdown']. */
export function assessScrapeYield(data: unknown, requestedFormats?: string[]): YieldAssessment {
  const wanted = requestedFormats?.length ? requestedFormats : ['markdown']
  const { text, fields } = extractContent(data)
  const flags: string[] = []

  const lower = text.slice(0, 4000).toLowerCase()
  if (BLOCK_SIGNATURES.some((sig) => lower.includes(sig))) {
    return { yieldScore: 0, flags: ['blocked'] }
  }

  // Format coverage: fraction of requested formats present. `markdown` requests
  // are satisfied by any text-bearing field (vendors name it differently);
  // screenshot/links must be present literally.
  const has = (f: string) =>
    f === 'markdown' || f === 'html'
      ? fields.has(f) || (f === 'markdown' && (fields.has('text') || fields.has('content')))
      : fields.has(f)
  const covered = wanted.filter(has).length
  let score = wanted.length ? covered / wanted.length : 0

  const wantsText = wanted.some((f) => f === 'markdown' || f === 'html')
  if (wantsText && text.length < THIN_CONTENT_CHARS) {
    flags.push('thin_content')
    score = Math.min(score, 0.2)
  }
  if (covered < wanted.length) flags.push('missing_format')

  return { yieldScore: score, flags }
}
