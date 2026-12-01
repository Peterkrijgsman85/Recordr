const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const root = path.resolve(__dirname, '..')
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const required = ['LICENSE', 'README.md', 'SECURITY.md', 'CONTRIBUTING.md', 'THIRD_PARTY_NOTICES.md', '.gitignore', '.gitattributes', 'docs/ARCHITECTURE.md', 'docs/MODELS.md', 'docs/PRIVACY.md', 'docs/BUILDING.md', 'docs/RELEASING.md', 'docs/WINDOWS.md', 'docs/PRODUCT_AUDIT.md', 'quality/nl-meeting-set.json', 'quality/thresholds.json', 'tests/fixtures/synthetic-two-speaker.wav', 'build/version.json', '.github/workflows/provisioning-macos.yml', '.github/workflows/release-macos.yml', 'scripts/e2e-whisper-provisioning-macos.cjs', 'scripts/package-macos-release.sh', 'scripts/validate-release-tag.sh', 'scripts/release-notes.cjs', 'licenses/MIT-Electron.txt', 'licenses/MIT-whisper.cpp.txt', 'licenses/MIT-llama.cpp.txt', 'licenses/Apache-2.0.txt']
for (const file of required) if (!fs.existsSync(path.join(root, file))) throw new Error(`Required repository file missing: ${file}`)

const jsFiles = []
const textFiles = []
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (['.git', 'node_modules', 'release'].includes(entry.name)) continue
    const full = path.join(directory, entry.name)
    if (entry.isDirectory()) walk(full)
    else {
      if (/\.(js|cjs)$/.test(entry.name)) jsFiles.push(full)
      if (/\.(js|cjs|json|md|yml|yaml|sh|command|html|css|plist|ps1|txt)$/.test(entry.name) || ['LICENSE','.gitignore','.gitattributes','.env.example'].includes(entry.name)) textFiles.push(full)
    }
  }
}
walk(root)
for (const file of jsFiles) execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' })

const installer = fs.readFileSync(path.join(root, 'scripts/install-macos.sh'), 'utf8')
const start = fs.readFileSync(path.join(root, 'Start Recordr Desktop.command'), 'utf8')
const meta = JSON.parse(fs.readFileSync(path.join(root, 'build/version.json'), 'utf8'))
const lock = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'))
const version = meta.version
if (packageJson.version !== version || lock.version !== version || lock.packages?.['']?.version !== version) throw new Error('Afgeleide packageversies wijken af van build/version.json')
if (!installer.includes('scripts/read-version.sh')) throw new Error('Installer leest centrale versiebron niet')
if (!start.includes('scripts/read-version.sh')) throw new Error('Starter leest centrale versiebron niet')
if (!fs.readFileSync(path.join(root, 'renderer/app.js'), 'utf8').includes(`version: '${version}'`)) throw new Error('Rendererversie wijkt af')
if (!fs.readFileSync(path.join(root, 'electron/main.cjs'), 'utf8').includes(`Recordr/${version}`)) throw new Error('Desktop User-Agent-versie wijkt af')

const renderer = fs.readFileSync(path.join(root, 'renderer/app.js'), 'utf8')
for (const forbidden of ['sampleMeeting', 'builtInRecordings', 'Klantgesprek · migratieplanning']) if (renderer.includes(forbidden)) throw new Error(`Example data remains: ${forbidden}`)

const secretPatterns = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /gh[pousr]_[A-Za-z0-9_]{30,}/,
  /AKIA[0-9A-Z]{16}/,
  /(?:api[_-]?key|client[_-]?secret)\s*[:=]\s*["'][^"']{12,}["']/i,
]
for (const file of [...new Set(textFiles.concat(required.map(file => path.join(root, file))))].filter(fs.existsSync)) {
  const content = fs.readFileSync(file, 'utf8')
  for (const pattern of secretPatterns) if (pattern.test(content)) throw new Error(`Possible secret in ${path.relative(root, file)}`)
}

const gitignore = fs.readFileSync(path.join(root, '.gitignore'), 'utf8')
for (const pattern of ['*.gguf', '*.bin', 'Recordings/', 'Transcripts/', '.env']) if (!gitignore.includes(pattern)) throw new Error(`.gitignore missing ${pattern}`)
console.log(`Recordr ${version}: project checks passed (${jsFiles.length} JavaScript files).`)
