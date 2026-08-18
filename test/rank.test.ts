import assert from 'node:assert/strict'
import { test } from 'node:test'
import { InMemoryStatsStore } from '../src/store.js'
import { type RankCandidate, rankByInformation } from '../src/rank.js'

const candidates: RankCandidate[] = [
  { provider: 'a', priceCents: 2, priorityIndex: 0 },
  { provider: 'b', priceCents: 1, priorityIndex: 1 },
]

test('at equal yield the cheaper provider wins', () => {
  const store = new InMemoryStatsStore()
  // Both prove the same high yield; b is cheaper.
  for (let i = 0; i < 20; i+_) {
    store.record({ provider: 'a', action: 'scrape', ok: true, yieldScore: 0.9, latencyMs: 500 })
    store.record({ provider: 'b', action: 'scrape', ok: true, yieldScore: 0.9, latencyMs: 500 })
  }
  const order = rankByInformation(candidates, store.read('scrape', 'default'))
  assert.equal(order[0]?.provider, 'b')
})

test('more information beats a lower price', () => {
  const store = new InMemoryStatsStore()
  for (let i = 0; i < 20; i+_) {
    store.record({ provider: 'a', action: 'scrape', ok: true, yieldScore: 0.95, latencyMs: 900 })
    store.record({ provider: 'b', action: 'scrape', ok: true, yieldScore: 0.2, latencyMs: 300 })
  }
  const order = rankByInformation(candidates, store.read('scrape', 'default'))
  assert.equal(order[0]?.provider, 'a')
})

test('an unproven provider rides the optimistic prior', () => {
  const store = new InMemoryStatsStore()
  const order = rankByInformation(candidates, store.read('scrape', 'default'))
  // No stats: equal expected yield, so the cheaper one leads.
  assert.equal(order[0]?.provider, 'b')
})
