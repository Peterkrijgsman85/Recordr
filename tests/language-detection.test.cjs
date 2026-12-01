const test = require('node:test')
const assert = require('node:assert/strict')
const { parseWhisperLanguage, resolveLanguage, languageName } = require('../electron/services/language-detection.cjs')

test('accepts a confident automatically detected language', () => {
  const detection=parseWhisperLanguage('whisper_full: auto-detected language: en (p = 0.872)')
  assert.deepEqual(detection,{language:'en',confidence:0.872})
  assert.deepEqual(resolveLanguage(detection),{language:'en',confidence:0.872,usedFallback:false})
  assert.equal(languageName('en'),'Engels')
})

test('uses Dutch when automatic detection is insufficiently confident', () => {
  const detection=parseWhisperLanguage('auto-detected language: de (p = 0.32)')
  assert.deepEqual(resolveLanguage(detection),{language:'nl',confidence:0.32,usedFallback:true})
  assert.equal(languageName('nl'),'Nederlands')
})

test('uses Dutch when detection output is absent', () => {
  assert.deepEqual(resolveLanguage(parseWhisperLanguage('geen detectieregel')),{language:'nl',confidence:0,usedFallback:true})
})
