#!/usr/bin/env node
const fs = require('fs')
const path = require('path')
const root = path.resolve(__dirname, '..')
const meta = JSON.parse(fs.readFileSync(path.join(root, 'build/version.json'), 'utf8'))
const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8')
const heading = new RegExp(`^# Recordr ${meta.version.replace(/\./g, '\\.')} (?:—|-) build ${meta.build}\\s*$`, 'm')
const match = heading.exec(changelog)
if (!match) throw new Error(`CHANGELOG mist Recordr ${meta.version} build ${meta.build}`)
const remainder = changelog.slice(match.index + match[0].length).replace(/^\s+/, '')
const next = remainder.search(/^# Recordr /m)
const body = (next >= 0 ? remainder.slice(0, next) : remainder).trim()
if (!body) throw new Error('Release notes zijn leeg')
const notes = `# Recordr ${meta.version} (build ${meta.build})\n\n${body}\n\n## Installatie en Gatekeeper\n\nDeze testrelease is **ad-hoc ondertekend en niet genotariseerd**. Er is geen Apple Developer ID gebruikt. Download de DMG voor jouw Mac, sleep Recordr naar Apps en open de app de eerste keer via **rechtermuisknop → Open**. macOS kan “onbekende ontwikkelaar” of een vergelijkbare Gatekeeper-waarschuwing tonen. Controleer vóór installatie de SHA-256-bestanden in deze release.\n\n- Apple Silicon: gebruik \`macos-arm64\`.\n- Intel: gebruik \`macos-x64\`.\n- De \`.app.zip\` bevat dezelfde zelfstandige app als de DMG en is bedoeld voor directe extractie/test.\n`
const output = process.argv[2]
if (output) fs.writeFileSync(path.resolve(output), notes)
else process.stdout.write(notes)
