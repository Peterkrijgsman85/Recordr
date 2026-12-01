const test = require('node:test')
const assert = require('node:assert/strict')
const { EventEmitter } = require('events')
const { runBoundedProcess } = require('../electron/services/process-runner.cjs')

function fakeProcess(chunks, stderrChunks = [], code = 0) {
  const child = new EventEmitter()
  child.stdout = new EventEmitter(); child.stderr = new EventEmitter(); child.killed = false
  child.kill = () => { child.killed = true }
  queueMicrotask(() => {
    for (const chunk of chunks) child.stdout.emit('data', Buffer.from(chunk))
    for (const chunk of stderrChunks) child.stderr.emit('data', Buffer.from(chunk))
    child.emit('close', code)
  })
  return child
}

test('collects normal bounded structured output', async () => {
  const result = await runBoundedProcess('fake', [], { spawnFn: () => fakeProcess(['{"summary":', '"ok"}']), stdoutLimit: 1024 })
  assert.equal(result.stdout, '{"summary":"ok"}')
})

test('stops huge stdout before it can exhaust process memory', async () => {
  let child
  await assert.rejects(runBoundedProcess('fake', [], {
    spawnFn: () => (child = fakeProcess(Array.from({ length: 200 }, () => 'x'.repeat(8192)))),
    stdoutLimit: 64 * 1024,
  }), error => error.code === 'PROCESS_OUTPUT_LIMIT')
  assert.equal(child.killed, true)
})

test('bounds stderr on failed local model processes', async () => {
  await assert.rejects(runBoundedProcess('fake', [], {
    spawnFn: () => fakeProcess([], Array.from({ length: 100 }, () => 'error'.repeat(2048)), 1),
    stderrLimit: 32 * 1024,
  }), error => error.code === 'PROCESS_OUTPUT_LIMIT')
})
