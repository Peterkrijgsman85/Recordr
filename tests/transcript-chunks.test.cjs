const test = require('node:test')
const assert = require('node:assert/strict')
const { transcriptBlocks } = require('../electron/services/transcript-chunks.cjs')

test('streams a very long meeting in bounded blocks without building one giant string', () => {
  const transcript = Array.from({ length: 100000 }, (_, index) => ({ time: String(index), text: `Segment ${index} ${'x'.repeat(300)}` }))
  let blocks = 0, characters = 0
  for (const block of transcriptBlocks(transcript, 8000, 2000)) {
    blocks++; characters += block.length
    assert.ok(block.length <= 8000, `block ${blocks} exceeded limit: ${block.length}`)
  }
  assert.ok(blocks > 1000)
  assert.ok(characters > 30_000_000)
})

test('caps pathological single transcript lines', () => {
  const blocks = [...transcriptBlocks([{ time: '00:01', text: 'a'.repeat(1000000) }], 8000, 2000)]
  assert.equal(blocks.length, 1)
  assert.ok(blocks[0].length < 2100)
})
