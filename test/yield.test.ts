import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assessScrapeYield } from '../src/yield.js'

test('full markdown scores 1', () => {
  const { yieldScore, flags } = assessScrapeYield({ data: { markdown: 'x'.repeat(1000) } }, ['markdown'])
  assert.equal(yieldScore, 1)
  assert.deepEqual(flags, [])
})

test('a CAPTCHA wall scores 0 and flags blocked', () => {
  const { yieldScore, flags } = assessScrapeYield({ data: { markdown: 'Just a moment...' } }, ['markdown'])
  assert.equal(yieldScore, 0)
  assert.deepEqual(flags, ['blocked'])
})

test('thin content is capped and flagged', () => {
  const { yieldScore, flags } = assessScrapeYield({ data: { markdown: 'cookie banner' } }, ['markdown'])
  assert.ok(yieldScore <= 0.2)
  assert.ok(flags.includes('thin_content'))
})

test('a missing requested format is flagged', () => {
  const { flags } = assessScrapeYield({ data: { markdown: 'x'.repeat(1000) } }, ['markdown', 'screenshot'])
  assert.ok(flags.includes('missing_format'))
})
