const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('path')
const { diarizeWav } = require('../electron/services/diarization.cjs')

test('assigns stable local speaker labels on synthetic non-personal audio', async () => {
  const transcript = Array.from({ length: 6 }, (_, index) => ({ time: `00:0${index}`, startSeconds: index, endSeconds: index + 1, text: `Synthetisch segment ${index}` }))
  const result = await diarizeWav(path.resolve(__dirname, 'fixtures/synthetic-two-speaker.wav'), transcript)
  assert.equal(result.length, 6)
  assert.ok(result.every(item => /^speaker-\d+$/.test(item.speakerId)))
  assert.ok(new Set(result.map(item => item.speakerId)).size >= 2)
})
