const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('path')
const { execFileSync } = require('child_process')
const script = path.resolve(__dirname, '../scripts/detect-macos-arch.sh')

function detect(machine, armFlag) {
  return execFileSync(script, [machine, String(armFlag)], { encoding: 'utf8' }).trim()
}

test('selects native Apple Silicon runtime', () => assert.equal(detect('arm64', 1), 'arm64'))
test('selects Apple Silicon runtime when Terminal runs under Rosetta', () => assert.equal(detect('x86_64', 1), 'arm64'))
test('selects x64 only on real Intel hardware', () => assert.equal(detect('x86_64', 0), 'x64'))
