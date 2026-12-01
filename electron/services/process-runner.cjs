const { spawn } = require('child_process')

class ProcessOutputLimitError extends Error {
  constructor(stream, limit) {
    super(`Lokale verwerking produceerde te veel ${stream}-uitvoer (limiet ${limit} bytes)`)
    this.name = 'ProcessOutputLimitError'
    this.code = 'PROCESS_OUTPUT_LIMIT'
  }
}

function appendBounded(state, chunk, limit, stream, child, rejectOnce) {
  const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
  state.bytes += buffer.length
  if (state.bytes > limit) {
    child.kill('SIGKILL')
    rejectOnce(new ProcessOutputLimitError(stream, limit))
    return
  }
  state.parts.push(buffer)
}

function runBoundedProcess(command, args, options = {}) {
  const stdoutLimit = options.stdoutLimit ?? 1024 * 1024
  const stderrLimit = options.stderrLimit ?? 256 * 1024
  const timeoutMs = options.timeoutMs ?? 10 * 60 * 1000
  const spawnFn = options.spawnFn || spawn
  return new Promise((resolve, reject) => {
    const child = spawnFn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], ...(options.spawnOptions || {}) })
    const stdout = { bytes: 0, parts: [] }, stderr = { bytes: 0, parts: [] }
    let settled = false
    const rejectOnce = error => { if (!settled) { settled = true; clearTimeout(timer); reject(error) } }
    const timer = setTimeout(() => { child.kill('SIGKILL'); const error = new Error('Lokale verwerking duurde te lang en is veilig gestopt'); error.code = 'PROCESS_TIMEOUT'; rejectOnce(error) }, timeoutMs)
    child.stdout?.on('data', chunk => appendBounded(stdout, chunk, stdoutLimit, 'stdout', child, rejectOnce))
    child.stderr?.on('data', chunk => appendBounded(stderr, chunk, stderrLimit, 'stderr', child, rejectOnce))
    child.on('error', rejectOnce)
    child.on('close', code => {
      if (settled) return
      settled = true; clearTimeout(timer)
      const output = Buffer.concat(stdout.parts, stdout.bytes).toString('utf8')
      const errors = Buffer.concat(stderr.parts, stderr.bytes).toString('utf8')
      if (code === 0) resolve({ stdout: output, stderr: errors, code })
      else { const error = new Error(errors.split('\n').filter(Boolean).slice(-4).join(' ') || `Lokaal proces stopte met code ${code}`); error.code = 'PROCESS_EXIT'; error.exitCode = code; reject(error) }
    })
  })
}

module.exports = { ProcessOutputLimitError, runBoundedProcess }
