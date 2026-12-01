const test = require('node:test')
const assert = require('node:assert/strict')
const { loadPlatformAdapter } = require('../electron/platform/index.cjs')

test('Windows adapter exposes the shared platform contract', async () => {
  const adapter = loadPlatformAdapter('win32')
  assert.equal(adapter.id, 'win32')
  assert.equal(await adapter.requestMicrophone(), true)
  assert.equal(typeof adapter.setRecordingIndicator, 'function')
})

test('generic adapter exposes the shared platform contract', () => {
  const adapter = loadPlatformAdapter('linux')
  assert.equal(typeof adapter.windowOptions, 'object')
  assert.equal(typeof adapter.microphoneStatus, 'function')
})
