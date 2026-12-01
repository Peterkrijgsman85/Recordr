const LANGUAGE_NAMES = {
  nl: 'Nederlands', en: 'Engels', de: 'Duits', fr: 'Frans', es: 'Spaans', it: 'Italiaans',
  pt: 'Portugees', pl: 'Pools', tr: 'Turks', uk: 'Oekraïens', ru: 'Russisch', ar: 'Arabisch',
}

function parseWhisperLanguage(stderr) {
  const text = String(stderr || '')
  const patterns = [
    /auto[- ]detected language:\s*([a-z]{2,3})\s*\(p\s*=\s*([0-9.]+)\)/i,
    /detected language:\s*([a-z]{2,3}).*?(?:probability|p)\s*[=:]\s*([0-9.]+)/i,
    /language\s*=\s*([a-z]{2,3}).*?prob\s*=\s*([0-9.]+)/i,
  ]
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match) return { language: match[1].toLowerCase(), confidence: Math.max(0, Math.min(1, Number(match[2]) || 0)) }
  }
  return { language: null, confidence: 0 }
}

function resolveLanguage(detection, fallback = 'nl', threshold = 0.55) {
  if (detection?.language && Number(detection.confidence) >= threshold) return { language: detection.language, confidence: detection.confidence, usedFallback: false }
  return { language: fallback, confidence: Number(detection?.confidence) || 0, usedFallback: true }
}

function languageName(code) { return LANGUAGE_NAMES[code] || (code ? code.toUpperCase() : 'Nederlands') }

module.exports = { LANGUAGE_NAMES, parseWhisperLanguage, resolveLanguage, languageName }
