const fs = require('fs/promises')
const path = require('path')

function sanitize(value) {
  if (value == null || ['string','number','boolean'].includes(typeof value)) return typeof value === 'string' ? value.slice(0, 1200) : value
  if (Array.isArray(value)) return value.slice(0, 30).map(sanitize)
  const safe = {}
  for (const [key,item] of Object.entries(value)) {
    if (/prompt|transcript|audio|token|secret|password/i.test(key)) continue
    safe[key] = sanitize(item)
  }
  return safe
}

function createProvisioningLogger(directory) {
  const file = path.join(directory, 'provisioning.jsonl')
  return {
    file,
    async write(phase, status, details = {}) {
      await fs.mkdir(directory, { recursive: true })
      try {
        const stat = await fs.stat(file)
        if (stat.size > 2 * 1024 * 1024) await fs.rename(file, `${file}.previous`).catch(() => {})
      } catch {}
      const entry = { at: new Date().toISOString(), phase, status, ...sanitize(details) }
      await fs.appendFile(file, `${JSON.stringify(entry)}\n`, 'utf8')
    },
  }
}

module.exports = { createProvisioningLogger, sanitize }
