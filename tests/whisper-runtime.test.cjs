const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs/promises')
const os = require('os')
const path = require('path')
const { installWhisperRuntime, readInstalledWhisper, sha256 } = require('../electron/services/whisper-runtime.cjs')
const { createProvisioningLogger } = require('../electron/services/provisioning-log.cjs')

function fakeRunner(command,args){
  if(command==='/usr/bin/file') return Promise.resolve({stdout:'Mach-O 64-bit executable arm64',stderr:'',code:0})
  if(args?.includes('--help')) return Promise.resolve({stdout:'whisper-cli help',stderr:'',code:0})
  return Promise.resolve({stdout:'',stderr:'',code:0})
}

test('installs archive with whisper-cli symlink/main layout atomically and passes final readiness', async () => {
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'recordr-whisper-runtime-')),archive=path.join(root,'runtime.zip'),components=path.join(root,'Components')
  await fs.writeFile(archive,'fixture archive bytes'); const expected=await sha256(archive)
  const executable=await installWhisperRuntime({
    archive,expectedSha256:expected,arch:'arm64',componentsDir:components,asset:'whisper-cpp-darwin-arm64.zip',logger:createProvisioningLogger(path.join(root,'Logs')),runProcess:fakeRunner,
    extractArchive:async(_archive,staging)=>{const bin=path.join(staging,'bin');await fs.mkdir(bin,{recursive:true});const main=path.join(bin,'main');await fs.writeFile(main,'#!/bin/sh\n');await fs.chmod(main,0o755);await fs.symlink('main',path.join(bin,'whisper-cli'))},
  })
  assert.equal(path.relative(path.join(components,'transcription'),executable),path.join('bin','main'))
  const installed=await readInstalledWhisper(path.join(components,'transcription'),{expectedSha256:expected,arch:'arm64',runProcess:fakeRunner,validateLaunch:true})
  assert.equal(installed.executable,executable)
  const manifest=JSON.parse(await fs.readFile(path.join(components,'transcription','runtime.json'),'utf8'))
  assert.equal(manifest.sourceName,'whisper-cli');assert.equal(manifest.arch,'arm64')
  const log=await fs.readFile(path.join(root,'Logs','provisioning.jsonl'),'utf8')
  assert.match(log,/speech-extract/);assert.match(log,/speech-ready/)
  await fs.rm(root,{recursive:true,force:true})
})

test('does not report ready when final executable path is missing', async () => {
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'recordr-whisper-missing-')),target=path.join(root,'transcription')
  await fs.mkdir(target,{recursive:true});await fs.writeFile(path.join(target,'runtime.json'),JSON.stringify({sha256:'a',arch:'arm64',executable:'bin/main'}))
  assert.equal(await readInstalledWhisper(target,{expectedSha256:'a',arch:'arm64',runProcess:fakeRunner,validateLaunch:true}),null)
  await fs.rm(root,{recursive:true,force:true})
})
