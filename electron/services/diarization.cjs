const fs = require('fs/promises')

function feature(samples) {
  if (!samples.length) return [0, 0, 0]
  let energy = 0, crossings = 0, delta = 0
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i] / 32768; energy += x * x
    if (i && Math.sign(samples[i]) !== Math.sign(samples[i - 1])) crossings++
    if (i) delta += Math.abs(samples[i] - samples[i - 1]) / 65536
  }
  return [Math.sqrt(energy / samples.length), crossings / samples.length, delta / samples.length]
}

function distance(a, b) { return Math.sqrt(a.reduce((sum, value, i) => sum + (value - b[i]) ** 2, 0)) }

function cluster(features, count) {
  const centers = Array.from({ length: count }, (_, i) => [...features[Math.floor(i * (features.length - 1) / Math.max(1, count - 1))]])
  let labels = new Array(features.length).fill(0)
  for (let pass = 0; pass < 12; pass++) {
    labels = features.map(point => centers.reduce((best, center, index) => distance(point, center) < distance(point, centers[best]) ? index : best, 0))
    for (let c = 0; c < count; c++) {
      const points = features.filter((_, i) => labels[i] === c)
      if (points.length) centers[c] = centers[c].map((_, axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length)
    }
  }
  return labels
}

async function diarizeWav(audioPath, transcript) {
  if (!transcript?.length) return transcript || []
  const data = await fs.readFile(audioPath)
  if (data.toString('ascii', 0, 4) !== 'RIFF') return transcript.map(item => ({ ...item, speakerId: 'speaker-1', who: 'Spreker 1' }))
  const rate = data.readUInt32LE(24) || 16000
  const samples = new Int16Array(data.buffer, data.byteOffset + 44, Math.floor((data.length - 44) / 2))
  const features = transcript.map(item => {
    const start = Math.max(0, Math.floor((item.startSeconds || 0) * rate)), end = Math.min(samples.length, Math.floor((item.endSeconds || item.startSeconds + 2 || 2) * rate))
    return feature(samples.subarray(start, end))
  })
  const spread = features.reduce((max, point) => Math.max(max, ...features.map(other => distance(point, other))), 0)
  const count = transcript.length >= 6 && spread > 0.008 ? Math.min(4, Math.max(2, Math.round(Math.sqrt(transcript.length / 5)))) : 1
  const labels = cluster(features, count)
  return transcript.map((item, index) => ({ ...item, speakerId: `speaker-${labels[index] + 1}`, who: `Spreker ${labels[index] + 1}` }))
}

module.exports = { feature, cluster, diarizeWav }
