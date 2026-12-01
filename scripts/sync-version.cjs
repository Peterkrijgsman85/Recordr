#!/usr/bin/env node
const fs = require('fs')
const path = require('path')
const root = path.resolve(__dirname, '..')
const meta = JSON.parse(fs.readFileSync(path.join(root, 'build/version.json'), 'utf8'))

function replace(file, pattern, replacement) {
  const target = path.join(root, file), source = fs.readFileSync(target, 'utf8')
  if (!pattern.test(source)) throw new Error(`Versiepatroon ontbreekt in ${file}`)
  fs.writeFileSync(target, source.replace(pattern, replacement))
}

const pkgPath = path.join(root, 'package.json'), pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
pkg.version = meta.version
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`)
const lockPath = path.join(root, 'package-lock.json'), lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'))
lock.version = meta.version; if (lock.packages?.['']) lock.packages[''].version = meta.version
fs.writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`)
replace('renderer/app.js', /version: '0\.\d+\.\d+'/g, `version: '${meta.version}'`)
replace('renderer/app.js', /data\.version \|\| '0\.\d+\.\d+'/g, `data.version || '${meta.version}'`)
replace('electron/main.cjs', /Recordr\/0\.\d+\.\d+/g, `Recordr/${meta.version}`)
console.log(`Versie gesynchroniseerd: ${meta.version} build ${meta.build}`)
