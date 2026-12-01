const fs = require('fs/promises')
const path = require('path')

const DAY_MS = 24 * 60 * 60 * 1000
const DEFAULT_RETENTION_DAYS = 30

async function readJson(file, fallback = []) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')) } catch { return fallback }
}

async function writeJsonAtomic(file, data) {
  const temporary = `${file}.retention.tmp`
  await fs.writeFile(temporary, JSON.stringify(data, null, 2), 'utf8')
  await fs.rename(temporary, file)
}

async function timestampFor(record) {
  const created = Date.parse(record.createdAt || '')
  if (Number.isFinite(created)) return created
  if (record.audioPath) {
    try {
      const stat = await fs.stat(record.audioPath)
      return stat.birthtimeMs || stat.mtimeMs
    } catch {}
  }
  return Number.POSITIVE_INFINITY
}

async function removeTranscriptArtifacts(transcriptsDir, id) {
  let names = []
  try { names = await fs.readdir(transcriptsDir) } catch { return }
  const prefixes = [`${id}.`, `live-${id}.`]
  await Promise.all(names.filter(name => prefixes.some(prefix => name.startsWith(prefix))).map(name => fs.rm(path.join(transcriptsDir, name), { force: true, recursive: true })))
}

async function removeAudioArtifact(audioDir, file) {
  if (!file) return false
  const root = `${path.resolve(audioDir)}${path.sep}`
  const target = path.resolve(file)
  if (!target.startsWith(root)) return false
  await fs.rm(target, { force: true, recursive: false })
  return true
}

async function purgeOrphans(directory, referenced, cutoff) {
  let names = []
  try { names = await fs.readdir(directory) } catch { return 0 }
  let removed = 0
  for (const name of names) {
    const full = path.join(directory, name)
    if (referenced.has(full)) continue
    try {
      const stat = await fs.stat(full)
      if (stat.mtimeMs < cutoff) { await fs.rm(full, { force: true, recursive: true }); removed++ }
    } catch {}
  }
  return removed
}

async function purgeExpiredRecordings({ dataFile, audioDir, transcriptsDir, retentionDays = DEFAULT_RETENTION_DAYS, now = Date.now() }) {
  const cutoff = now - retentionDays * DAY_MS
  const recordings = await readJson(dataFile, [])
  const keep = []
  const expired = []
  for (const record of recordings) {
    if (await timestampFor(record) < cutoff) expired.push(record)
    else keep.push({ ...record, expiresAt: new Date((await timestampFor(record)) + retentionDays * DAY_MS).toISOString() })
  }

  for (const record of expired) {
    await removeAudioArtifact(audioDir, record.audioPath)
    await removeTranscriptArtifacts(transcriptsDir, record.id)
  }
  if (expired.length || JSON.stringify(keep) !== JSON.stringify(recordings)) await writeJsonAtomic(dataFile, keep)

  const referencedAudio = new Set(keep.map(record => record.audioPath).filter(Boolean))
  const orphanAudio = await purgeOrphans(audioDir, referencedAudio, cutoff)
  const orphanTranscripts = await purgeOrphans(transcriptsDir, new Set(), cutoff)
  return { removedRecordings: expired.length, orphanAudio, orphanTranscripts, remaining: keep.length, cutoff: new Date(cutoff).toISOString() }
}

module.exports = { DAY_MS, DEFAULT_RETENTION_DAYS, purgeExpiredRecordings, removeTranscriptArtifacts, removeAudioArtifact }
