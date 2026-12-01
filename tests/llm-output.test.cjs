const test = require('node:test')
const assert = require('node:assert/strict')
const { extractJson, cleanStringList } = require('../electron/services/llm-output.cjs')

test('extracts structured JSON while removing local model reasoning wrappers', () => {
  const result = extractJson('<think>interne redenering</think>\n```json\n{"summary":"Duidelijk","decisions":["Akkoord"]}\n```')
  assert.equal(result.summary, 'Duidelijk')
  assert.deepEqual(result.decisions, ['Akkoord'])
})

test('rejects output without structured JSON', () => {
  assert.throws(() => extractJson('alleen vrije tekst'), /geen geldig resultaat/)
})

test('bounds and deduplicates meeting-memory lists', () => {
  assert.deepEqual(cleanStringList([' Actie A ', 'Actie A', 'Actie B', 'Actie C'], 2), ['Actie B', 'Actie C'])
})
