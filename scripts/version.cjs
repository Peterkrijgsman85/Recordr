#!/usr/bin/env node
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const versionFile = path.join(root, 'build/version.json')
const data = JSON.parse(fs.readFileSync(versionFile, 'utf8'))
if (!/^0\.\d+\.\d+$/.test(data.version)) throw new Error(`Ongeldige ontwikkelversie: ${data.version}`)
if (!Number.isInteger(data.build) || data.build < 1) throw new Error(`Ongeldig buildnummer: ${data.build}`)

const command = process.argv[2] || 'json'
const values = { version: data.version, build: String(data.build), tag: `v${data.version}`, label: `${data.version}-build${data.build}` }
if (command in values) process.stdout.write(values[command])
else if (command === 'json') process.stdout.write(JSON.stringify({ ...data, tag: values.tag, label: values.label }))
else throw new Error(`Onbekend version-commando: ${command}`)
