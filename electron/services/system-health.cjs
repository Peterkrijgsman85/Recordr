const fs = require('fs/promises')
const path = require('path')

const MIN_START_BYTES = 1024 * 1024 * 1024
const MIN_CONTINUE_BYTES = 256 * 1024 * 1024

async function checkWritable(directory) {
  await fs.mkdir(directory, { recursive: true })
  const probe = path.join(directory, `.write-test-${process.pid}-${Date.now()}`)
  try { await fs.writeFile(probe, 'recordr'); await fs.rm(probe, { force: true }); return true } catch { await fs.rm(probe, { force: true }).catch(() => {}); return false }
}

async function freeBytes(directory) {
  const stat = await fs.statfs(directory)
  return Number(stat.bavail) * Number(stat.bsize)
}

async function storageHealth(directory, minimum = MIN_START_BYTES) {
  const writable = await checkWritable(directory)
  let availableBytes = 0
  try { availableBytes = await freeBytes(directory) } catch {}
  return { writable, availableBytes, requiredBytes: minimum, enoughSpace: availableBytes >= minimum, ok: writable && availableBytes >= minimum }
}

module.exports = { MIN_START_BYTES, MIN_CONTINUE_BYTES, checkWritable, freeBytes, storageHealth }
