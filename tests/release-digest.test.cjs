const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')
const vm = require('vm')

function loadHelper(name, file) {
  const context = {
    Application: { currentApplication: () => ({ includeStandardAdditions: false, read: target => fs.readFileSync(target, 'utf8') }) },
    Path: value => value,
  }
  vm.createContext(context)
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, `../scripts/${name}`), 'utf8'), context)
  return context.run(file)
}

test('JXA helper selects URL, digest and size for the exact tar.gz release asset', () => {
  const file = path.join(os.tmpdir(), `recordr-release-${process.pid}.json`)
  const asset = 'llama-b8145-bin-macos-arm64.tar.gz'
  fs.writeFileSync(file, JSON.stringify({ assets: [
    { name: 'other.zip', digest: 'sha256:bad', browser_download_url: 'https://example/other', size: 1 },
    { name: asset, digest: `sha256:${'a'.repeat(64)}`, browser_download_url: `https://github.example/${asset}`, size: 12345 },
  ] }))
  const output = loadHelper('github-release-asset.js', [file, asset])
  assert.equal(output, `https://github.example/${asset}\t${'a'.repeat(64)}\t12345`)
  fs.rmSync(file, { force: true })
})

test('JXA helper rejects a non-existent architecture asset', () => {
  const file = path.join(os.tmpdir(), `recordr-release-missing-${process.pid}.json`)
  fs.writeFileSync(file, JSON.stringify({ assets: [{ name: 'llama-b8145-bin-macos-x64.tar.gz', browser_download_url: 'x' }] }))
  assert.throws(() => loadHelper('github-release-asset.js', [file, 'llama-b8145-bin-macos-arm64.tar.gz']), /niet gevonden/)
  fs.rmSync(file, { force: true })
})
