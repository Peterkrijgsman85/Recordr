function extractJson(text) {
  const cleaned = String(text).replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```json|```/gi, '').trim()
  const start = cleaned.indexOf('{'), end = cleaned.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('Het lokale taalmodel gaf geen geldig resultaat')
  return JSON.parse(cleaned.slice(start, end + 1))
}

function uniqueText(items, limit = 6) {
  const seen = new Set()
  return items.filter(item => {
    const key = String(item).toLowerCase().replace(/[^a-zà-ž0-9]/gi, '').slice(0, 100)
    if (!key || seen.has(key)) return false
    seen.add(key); return true
  }).slice(-limit)
}

function cleanStringList(value, limit) {
  if (!Array.isArray(value)) return []
  return uniqueText(value.map(item => String(item).trim()).filter(Boolean), limit)
}

module.exports = { extractJson, uniqueText, cleanStringList }
