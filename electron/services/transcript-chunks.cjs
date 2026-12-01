function * transcriptBlocks(transcript, maxChars = 8000, maxLineChars = 2000) {
  const safeMax = Math.max(1000, Math.min(Number(maxChars) || 8000, 16000))
  let current = ''
  for (const item of transcript || []) {
    const text = String(item?.text || '').slice(0, maxLineChars)
    const line = `[${String(item?.time || '')}] ${text}\n`
    if (current && current.length + line.length > safeMax) { yield current; current = '' }
    if (line.length > safeMax) { yield line.slice(0, safeMax); continue }
    current += line
  }
  if (current) yield current
}

module.exports = { transcriptBlocks }
