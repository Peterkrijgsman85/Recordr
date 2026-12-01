const fs = require('fs/promises')
const path = require('path')

function wavHeader(dataBytes, sampleRate = 16000) {
  const buffer = Buffer.alloc(44), channels = 1, bits = 16, byteRate = sampleRate * channels * bits / 8
  buffer.write('RIFF', 0); buffer.writeUInt32LE(36 + dataBytes, 4); buffer.write('WAVE', 8); buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(channels, 22); buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(byteRate, 28); buffer.writeUInt16LE(channels * bits / 8, 32); buffer.writeUInt16LE(bits, 34); buffer.write('data', 36); buffer.writeUInt32LE(dataBytes, 40)
  return buffer
}

async function recoverInterruptedSessions({ sessionsDir, audioDir, recordings, now = new Date() }) {
  let names = []
  try { names = await fs.readdir(sessionsDir) } catch { return { recordings, recovered: 0 } }
  let recovered = 0
  for (const name of names.filter(name => name.endsWith('.json'))) {
    const journalPath = path.join(sessionsDir, name)
    try {
      const journal = JSON.parse(await fs.readFile(journalPath, 'utf8'))
      const stat = await fs.stat(journal.tempPath)
      if (journal.format !== 'wav' || stat.size <= 44) throw new Error('geen herstelbare audio')
      const dataBytes = stat.size - 44
      const handle = await fs.open(journal.tempPath, 'r+'); await handle.write(wavHeader(dataBytes, journal.sampleRate || 16000), 0, 44, 0); await handle.close()
      const fileName = `hersteld-${journal.id}.wav`, audioPath = path.join(audioDir, fileName)
      await fs.rename(journal.tempPath, audioPath)
      if (!recordings.some(item => item.id === journal.id)) recordings.unshift({
        id: journal.id, title: journal.title || 'Herstelde vergadering', createdAt: journal.createdAt || now.toISOString(),
        expiresAt: journal.expiresAt, durationSeconds: Math.floor(dataBytes / ((journal.sampleRate || 16000) * 2)), people: 0,
        audioPath, audioFileName: fileName, status: 'recovered', summary: '', decisions: [], actions: [], transcript: [],
        recoveryNotice: 'Recordr is onverwacht afgesloten. De opname is hersteld en kan opnieuw worden verwerkt.',
      })
      recovered++
    } catch {
      // Keep non-empty unknown data for manual diagnosis; only remove the journal.
    }
    await fs.rm(journalPath, { force: true })
  }
  return { recordings, recovered }
}

module.exports = { recoverInterruptedSessions }
