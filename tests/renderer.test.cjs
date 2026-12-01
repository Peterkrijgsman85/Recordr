const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const vm = require('vm')

test('fresh desktop state renders an empty library without examples', async () => {
  const source = fs.readFileSync(require.resolve('../renderer/app.js'), 'utf8')
  const app = { innerHTML: '' }
  const document = {
    body: { classList: { toggle() {} } },
    querySelector(selector) { return selector === '#app' ? app : null },
    querySelectorAll() { return [] }, addEventListener() {},
    createElement() { return { classList: { add() {}, remove() {} }, remove() {} } },
  }
  const bridge = {
    getState: async () => ({ settings: { quality: 'Beter', keepAudio: true }, recordings: [], version: '0.3.8' }),
    onCommand() {}, onTranscription() {}, onRetention() {}, onProvisioning() {}, saveSettings: async () => {},
  }
  const context = { window: { recordrDesktop: bridge }, document, navigator: {}, console, Intl, Date, setTimeout, clearTimeout, requestAnimationFrame: () => 1, cancelAnimationFrame() {}, URL, Blob, AudioContext: function () {} }
  vm.createContext(context); vm.runInContext(source, context)
  await new Promise(resolve => setTimeout(resolve, 25))
  assert.match(app.innerHTML, /Je bibliotheek is leeg/)
  assert.doesNotMatch(app.innerHTML, /Klantgesprek|Weekstart|Kennismaking leverancier/)
})
