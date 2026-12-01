const { app, BrowserWindow, Menu, ipcMain, dialog, shell, session, powerSaveBlocker } = require('electron')
const path = require('path')
const fs = require('fs/promises')
const fsSync = require('fs')
const crypto = require('crypto')
const https = require('https')
const { spawn } = require('child_process')
const { loadPlatformAdapter } = require('./platform/index.cjs')
const { DEFAULT_RETENTION_DAYS, purgeExpiredRecordings, removeTranscriptArtifacts, removeAudioArtifact } = require('./services/retention.cjs')
const { extractJson, uniqueText, cleanStringList } = require('./services/llm-output.cjs')
const { runBoundedProcess } = require('./services/process-runner.cjs')
const { transcriptBlocks } = require('./services/transcript-chunks.cjs')
const { storageHealth, MIN_START_BYTES, MIN_CONTINUE_BYTES } = require('./services/system-health.cjs')
const { recoverInterruptedSessions } = require('./services/recovery.cjs')
const { diarizeWav } = require('./services/diarization.cjs')
const { parseWhisperLanguage, resolveLanguage, languageName } = require('./services/language-detection.cjs')
const { installWhisperRuntime, readInstalledWhisper, ProvisioningPhaseError } = require('./services/whisper-runtime.cjs')
const { createProvisioningLogger } = require('./services/provisioning-log.cjs')

let mainWindow
let recordingPowerBlocker = null
const recordingSessions = new Map()
const transcriptionJobs = new Map()
const languageModelPromises = new Map()
const transcriptionModelPromises = new Map()
const APP_NAME = 'Recordr'
const platformAdapter = loadPlatformAdapter()
let retentionTimer = null
let lastRecoveryResult = { recovered: 0 }
let provisioningPromise = null
let whisperCliPath = null
let provisioningLogger = null
let provisioningState = { status: 'checking', stage: 'checking', percent: 0, message: 'Lokale verwerking controleren…', ready: false, canRecord: true }
const MODEL_REVISION = '6034871ec87c84e342efab769d4c5c06cd126db3'
const TRANSCRIPTION_MODELS = {
  Goed: { file: 'ggml-tiny.bin', size: 75_000_000, sha1: 'bd577a113a864445d4c299885e0cb97d4ba92b5f' },
  Beter: { file: 'ggml-base.bin', size: 142_000_000, sha1: '465707469ff3a37a2b9b8d8f89f2f99de7299dac' },
  Best: { file: 'ggml-small.bin', size: 466_000_000, sha1: '55356645c2b361a969dfd0ef2c5a50d530afd8d5' },
}
const LANGUAGE_MODELS = {
  Goed: { file: 'recordr-good.gguf', size: 382_000_000, sha256: '970f71f23290f3cfa8fabcbd1e2df1949f3a5f217b5c35cd72679fbfa8d2d53b', url: 'https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/df3099bf3dd1b2758e852625d12e5ec892921f34/Qwen3-0.6B-Q4_0.gguf?download=true' },
  Beter: { file: 'recordr-better.gguf', size: 1_280_000_000, sha256: 'e0801cbda7e2f3fd00bea4d73b53b422b14b13aa130e778f6414b6b641920b7e', url: 'https://huggingface.co/lmstudio-community/Qwen3-1.7B-GGUF/resolve/97628ceb7c121b629a2a9392eb9b97bd4c2a8f66/Qwen3-1.7B-Q4_K_M.gguf?download=true' },
  Best: { file: 'recordr-best.gguf', size: 2_500_000_000, sha256: '7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5', url: 'https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf?download=true' },
}
const DEFAULT_SETTINGS = { quality: 'Beter', keepAudio: true, audioDeviceId: '', audioDeviceLabel: 'Standaardmicrofoon' }

const paths = () => ({
  root: path.join(app.getPath('userData'), 'Recordr'),
  audio: path.join(app.getPath('userData'), 'Recordr', 'Recordings'),
  data: path.join(app.getPath('userData'), 'Recordr', 'recordings.json'),
  settings: path.join(app.getPath('userData'), 'Recordr', 'settings.json'),
  models: path.join(app.getPath('userData'), 'Recordr', 'Models'),
  components: path.join(app.getPath('userData'), 'Recordr', 'Components'),
  transcripts: path.join(app.getPath('userData'), 'Recordr', 'Transcripts'),
  sessions: path.join(app.getPath('userData'), 'Recordr', 'Sessions'),
  diagnostics: path.join(app.getPath('userData'), 'Recordr', 'Diagnostics'),
})

async function ensureStorage() {
  await fs.mkdir(paths().audio, { recursive: true })
  await fs.mkdir(paths().models, { recursive: true })
  await fs.mkdir(paths().components, { recursive: true })
  await fs.mkdir(paths().transcripts, { recursive: true })
  await fs.mkdir(paths().sessions, { recursive: true })
  await fs.mkdir(paths().diagnostics, { recursive: true })
  for (const file of [paths().data, paths().settings]) {
    try { await fs.access(file) } catch { await fs.writeFile(file, file.endsWith('settings.json') ? JSON.stringify(DEFAULT_SETTINGS, null, 2) : '[]') }
  }
}

async function enforceRetention() {
  await ensureStorage()
  return purgeExpiredRecordings({ dataFile: paths().data, audioDir: paths().audio, transcriptsDir: paths().transcripts, retentionDays: DEFAULT_RETENTION_DAYS })
}

async function cleanStaleSessions() {
  const recordings = await readJson(paths().data, [])
  const result = await recoverInterruptedSessions({ sessionsDir: paths().sessions, audioDir: paths().audio, recordings })
  if (result.recovered) await writeJsonAtomic(paths().data, result.recordings)
  return result
}

async function readJson(file, fallback) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')) } catch { return fallback }
}

async function writeJsonAtomic(file, data) {
  const temp = `${file}.tmp`
  await fs.writeFile(temp, JSON.stringify(data, null, 2), 'utf8')
  await fs.rename(temp, file)
}

function safeName(value = 'Opname') {
  return value.normalize('NFKD').replace(/[^a-zA-Z0-9À-ž _-]/g, '').trim().replace(/\s+/g, '-') || 'Opname'
}

function wavHeader(dataBytes, sampleRate = 16000, channels = 1, bitsPerSample = 16) {
  const buffer = Buffer.alloc(44)
  const byteRate = sampleRate * channels * bitsPerSample / 8
  buffer.write('RIFF', 0); buffer.writeUInt32LE(36 + dataBytes, 4); buffer.write('WAVE', 8)
  buffer.write('fmt ', 12); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(channels, 22); buffer.writeUInt32LE(sampleRate, 24); buffer.writeUInt32LE(byteRate, 28)
  buffer.writeUInt16LE(channels * bitsPerSample / 8, 32); buffer.writeUInt16LE(bitsPerSample, 34)
  buffer.write('data', 36); buffer.writeUInt32LE(dataBytes, 40)
  return buffer
}

function sendTranscription(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('recordr:transcription', payload)
}

function sendProvisioning(update) {
  provisioningState = { ...provisioningState, ...update, canRecord: true }
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('recordr:provisioning', provisioningState)
}

async function diagnostic(event, details = {}) {
  try {
    const safe = { at: new Date().toISOString(), event, platform: process.platform, arch: process.arch, ...details }
    delete safe.prompt; delete safe.transcript; delete safe.audio
    await fs.appendFile(path.join(paths().diagnostics, 'operations.jsonl'), `${JSON.stringify(safe)}\n`, 'utf8')
  } catch {}
}

function getProvisioningLogger() {
  if (!provisioningLogger) provisioningLogger = createProvisioningLogger(paths().diagnostics)
  return provisioningLogger
}

async function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, { headers: { 'User-Agent': 'Recordr/0.3.9', Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } }, response => {
      if ([301,302,303,307,308].includes(response.statusCode)) { response.resume(); return resolve(fetchJson(new URL(response.headers.location, url).toString())) }
      let bytes = 0; const parts = []
      response.on('data', chunk => { bytes += chunk.length; if (bytes > 2 * 1024 * 1024) { request.destroy(new Error('Releasegegevens zijn onverwacht groot')); return } parts.push(chunk) })
      response.on('end', () => {
        if (response.statusCode !== 200) return reject(new Error(`Releasegegevens niet bereikbaar (${response.statusCode})`))
        try { resolve(JSON.parse(Buffer.concat(parts, bytes).toString('utf8'))) } catch { reject(new Error('Ongeldige releasegegevens')) }
      })
    })
    request.setTimeout(30000, () => request.destroy(new Error('Time-out bij releasegegevens'))); request.on('error', reject)
  })
}

function downloadFile(url, target, onProgress, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 8) return reject(new Error('Te veel omleidingen tijdens downloaden'))
    const request = https.get(url, { headers: { 'User-Agent': 'Recordr/0.3.9' } }, response => {
      if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
        response.resume()
        return resolve(downloadFile(new URL(response.headers.location, url).toString(), target, onProgress, redirects + 1))
      }
      if (response.statusCode !== 200) { response.resume(); return reject(new Error(`Download mislukt (${response.statusCode})`)) }
      const total = Number(response.headers['content-length']) || 0
      let received = 0
      const output = fsSync.createWriteStream(target)
      response.on('data', chunk => { received += chunk.length; if (total) onProgress(received / total) })
      response.pipe(output)
      output.on('finish', () => output.close(resolve)); output.on('error', reject)
    })
    request.setTimeout(30000, () => request.destroy(new Error('Download time-out')))
    request.on('error', reject)
  })
}

async function hashFile(file, algorithm) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash(algorithm); const input = fsSync.createReadStream(file)
    input.on('data', chunk => hash.update(chunk)); input.on('end', () => resolve(hash.digest('hex'))); input.on('error', reject)
  })
}

async function ensureTranscriptionModelInternal(quality, id) {
  const model = TRANSCRIPTION_MODELS[quality] || TRANSCRIPTION_MODELS.Beter
  const target = path.join(paths().models, model.file)
  try { const stat = await fs.stat(target); if (stat.size > model.size * 0.9) return target } catch {}
  const temporary = `${target}.download`
  await fs.rm(temporary, { force: true })
  if (id) sendTranscription({ id, status: 'preparing', percent: 2, message: 'Lokale spraakherkenning voorbereiden…', downloadSize: model.size })
  else sendProvisioning({ status: 'downloading', stage: 'speech-data', percent: 35, message: 'Spraakherkenning voorbereiden…' })
  let lastPercent = 1
  await downloadFile(`https://huggingface.co/ggerganov/whisper.cpp/resolve/${MODEL_REVISION}/${model.file}?download=true`, temporary, progress => {
    const percent = Math.max(2, Math.round(progress * 75))
    if (percent > lastPercent) { lastPercent = percent; if (id) sendTranscription({ id, status: 'preparing', percent, message: 'Eenmalige taalinstallatie…', downloadSize: model.size }); else sendProvisioning({ status: 'downloading', stage: 'speech-data', percent: 35 + Math.round(percent * .25), message: 'Spraakherkenning voorbereiden…' }) }
  })
  const hash = await hashFile(temporary, 'sha1')
  if (hash !== model.sha1) { await fs.rm(temporary, { force: true }); throw new Error('De taalinstallatie kon niet veilig worden geverifieerd') }
  await fs.rename(temporary, target)
  return target
}

async function ensureTranscriptionModel(quality, id) {
  const key = TRANSCRIPTION_MODELS[quality] ? quality : 'Beter'
  if (transcriptionModelPromises.has(key)) return transcriptionModelPromises.get(key)
  const promise = ensureTranscriptionModelInternal(key, id).finally(() => transcriptionModelPromises.delete(key))
  transcriptionModelPromises.set(key, promise)
  return promise
}

async function ensureLanguageModelInternal(quality, id) {
  const model = LANGUAGE_MODELS[quality] || LANGUAGE_MODELS.Beter
  const target = path.join(paths().models, model.file)
  const marker = `${target}.sha256`
  try {
    const stat = await fs.stat(target)
    if (stat.size > model.size * 0.9 && (await fs.readFile(marker, 'utf8')).trim() === model.sha256) return target
  } catch {}
  const temporary = `${target}.download`
  await fs.rm(temporary, { force: true })
  if (!id) sendProvisioning({ status: 'downloading', stage: 'notes-data', percent: 60, message: 'Slimme notities voorbereiden…' })
  let lastPercent = -1
  await downloadFile(model.url, temporary, progress => {
    const percent = Math.round(progress * 100)
    if (percent > lastPercent) { lastPercent = percent; if (id) sendTranscription({ id, status: 'preparing-language', percent: Math.min(30, Math.round(percent * .3)), message: 'Lokale notities voorbereiden…', downloadSize: model.size }); else sendProvisioning({ status: 'downloading', stage: 'notes-data', percent: 60 + Math.round(percent * .39), message: 'Slimme notities voorbereiden…' }) }
  })
  const hash = await hashFile(temporary, 'sha256')
  if (hash !== model.sha256) { await fs.rm(temporary, { force: true }); throw new Error('De lokale notitie-installatie kon niet veilig worden geverifieerd') }
  await fs.rename(temporary, target)
  await fs.writeFile(marker, `${model.sha256}\n`, 'utf8')
  return target
}

async function ensureLanguageModel(quality, id) {
  const key = LANGUAGE_MODELS[quality] ? quality : 'Beter'
  if (languageModelPromises.has(key)) return languageModelPromises.get(key)
  const promise = ensureLanguageModelInternal(key, id).finally(() => languageModelPromises.delete(key))
  languageModelPromises.set(key, promise)
  return promise
}

function findWhisperCli() {
  if (whisperCliPath && fsSync.existsSync(whisperCliPath)) return whisperCliPath
  return null
}

function findLlamaCli() {
  const roots = [path.join(paths().components, 'language'), path.join(process.resourcesPath, 'language'), path.join(app.getAppPath(), 'language')]
  for (const root of roots) {
    if (!fsSync.existsSync(root)) continue
    const stack = [root]
    while (stack.length) {
      const current = stack.pop()
      for (const entry of fsSync.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name)
        if (entry.isDirectory()) stack.push(full)
        else if (['llama-cli', 'main'].includes(entry.name) && fsSync.statSync(full).isFile()) return full
      }
    }
  }
  return null
}

async function executableArchitecture(file) {
  const result = await runBoundedProcess('/usr/bin/file', ['-b', file], { stdoutLimit: 32 * 1024, stderrLimit: 16 * 1024, timeoutMs: 15000 })
  return result.stdout.trim()
}

async function ensureTranscriptionRuntime() {
  if (process.platform !== 'darwin') throw new ProvisioningPhaseError('speech-platform','Transcriptiecomponent voor dit platform is nog niet beschikbaar')
  const arch = process.arch === 'arm64' ? 'arm64' : 'x64'
  const hashes = { arm64: 'd033bd3f590cad50f39957bf86354f87b44394cb001e3f78a7b47264358103e3', x64: 'f0f2ab6c2e92b7022ac02f0759a7a38f3ea110764e00b05a6f0d6c1dcadd571c' }
  const asset = `whisper-cpp-darwin-${arch}.zip`, archive = path.join(paths().components, asset), target = path.join(paths().components, 'transcription'), logger = getProvisioningLogger()
  await logger.write('speech-readiness','checking',{asset,arch,target})
  const existing = await readInstalledWhisper(target,{expectedSha256:hashes[arch],arch,validateLaunch:true})
  if (existing) { whisperCliPath=existing.executable; await logger.write('speech-readiness','ready',{asset,arch,executable:existing.executable,source:'existing'}); return whisperCliPath }
  await fs.mkdir(paths().components, { recursive: true })
  sendProvisioning({ status: 'downloading', stage: 'speech-runtime', percent: 2, message: 'Opnameverwerking voorbereiden…' })
  await diagnostic('component-download', { component: 'speech', asset, arch })
  const url=`https://github.com/sjoerdteunisse/whisper.cpp/releases/download/v1.0.0/${asset}`
  await logger.write('speech-download','started',{asset,arch,url,archive})
  try {
    await downloadFile(url, archive, progress => sendProvisioning({ status: 'downloading', stage: 'speech-runtime', percent: 2 + Math.round(progress * 13), message: 'Opnameverwerking voorbereiden…' }))
    await logger.write('speech-download','completed',{asset,arch,archive,size:(await fs.stat(archive)).size})
    whisperCliPath=await installWhisperRuntime({archive,expectedSha256:hashes[arch],arch,componentsDir:paths().components,asset,logger})
    await fs.rm(archive,{force:true})
    return whisperCliPath
  } catch(error) {
    await logger.write(error.phase||'speech-install','failed',{asset,arch,message:error.message,code:error.code||null})
    throw error
  }
}

async function ensureLanguageRuntime() {
  if (process.platform !== 'darwin') throw new Error('Taalcomponent voor dit platform is nog niet beschikbaar')
  const arch = process.arch === 'arm64' ? 'arm64' : 'x64', tag = 'b8145', assetName = `llama-${tag}-bin-macos-${arch}.tar.gz`
  sendProvisioning({ status: 'downloading', stage: 'notes-runtime', percent: 16, message: 'Slimme notities voorbereiden…' })
  const release = await fetchJson(`https://api.github.com/repos/ggml-org/llama.cpp/releases/tags/${tag}`)
  const asset = (release.assets || []).find(item => item.name === assetName)
  if (!asset?.browser_download_url || !String(asset.digest || '').startsWith('sha256:')) throw new Error(`Officiële taalcomponent ontbreekt voor ${arch}`)
  const archive = path.join(paths().components, assetName), target = path.join(paths().components, 'language'), marker = path.join(target, '.recordr-verified')
  await diagnostic('component-download', { component: 'language', asset: assetName, arch, size: asset.size || null, digest: asset.digest || null })
  const expected = asset.digest.slice(7)
  const existing = findLlamaCli()
  try { if (existing && (await fs.readFile(marker, 'utf8')).trim() === expected) return existing } catch {}
  await fs.rm(target, { recursive: true, force: true })
  await downloadFile(asset.browser_download_url, archive, progress => sendProvisioning({ status: 'downloading', stage: 'notes-runtime', percent: 16 + Math.round(progress * 18), message: 'Slimme notities voorbereiden…' }))
  const actual = await hashFile(archive, 'sha256')
  if (actual !== expected) { await fs.rm(archive, { force: true }); throw new Error('Controle van de taalcomponent is mislukt') }
  await fs.mkdir(target, { recursive: true }); await runBoundedProcess('/usr/bin/tar', ['-xzf', archive, '-C', target], { stdoutLimit: 64 * 1024, stderrLimit: 128 * 1024, timeoutMs: 120000 })
  await fs.rm(archive, { force: true })
  const cli = findLlamaCli(); if (!cli) throw new Error('Lokale taalcomponent ontbreekt na installatie')
  const info = await executableArchitecture(cli)
  if (arch === 'arm64' && !info.includes('arm64')) throw new Error('Verkeerde taalcomponent voor Apple Silicon')
  if (arch === 'x64' && !info.includes('x86_64')) throw new Error('Verkeerde taalcomponent voor Intel')
  await fs.writeFile(marker, `${expected}\n`, 'utf8')
  return cli
}

async function provisionLocalProcessing(force = false) {
  if (provisioningPromise) return force ? provisioningPromise.then(() => provisionLocalProcessing(false), () => provisionLocalProcessing(false)) : provisioningPromise
  provisioningPromise = (async () => {
    try {
      await diagnostic('provisioning-start', { force })
      sendProvisioning({ status: 'checking', stage: 'checking', percent: 0, message: 'Lokale verwerking controleren…', ready: false })
      await ensureTranscriptionRuntime(); sendProvisioning({ status: 'downloading', stage: 'notes-runtime', percent: 15, message: 'Slimme notities voorbereiden…' }); await ensureLanguageRuntime()
      const settings = await readJson(paths().settings, { quality: 'Beter', keepAudio: true })
      sendProvisioning({ status: 'downloading', stage: 'speech-data', percent: 34, message: 'Spraakherkenning voorbereiden…' }); await ensureTranscriptionModel(settings.quality, null)
      sendProvisioning({ status: 'downloading', stage: 'notes-data', percent: 60, message: 'Slimme notities voorbereiden…' }); await ensureLanguageModel(settings.quality, null)
      sendProvisioning({ status: 'ready', stage: 'ready', percent: 100, message: 'Lokale verwerking gereed', ready: true, error: null })
      await diagnostic('provisioning-ready')
      return true
    } catch (error) {
      await diagnostic('provisioning-error', { code: error.code || null, message: error.message })
      const errorPhase=error.phase||provisioningState.stage||'unknown'
      await getProvisioningLogger().write(errorPhase,'provisioning-failed',{message:error.message,code:error.code||null})
      sendProvisioning({ status: 'error', stage: provisioningState.stage || 'error', errorPhase, percent: provisioningState.percent || 0, message: 'Voorbereiden niet gelukt', error: error.message, logPath:getProvisioningLogger().file, ready: false })
      throw error
    } finally { provisioningPromise = null }
  })()
  return provisioningPromise
}

function parseSrt(text) {
  return text.trim().split(/\r?\n\r?\n+/).map((block, index) => {
    const lines = block.split(/\r?\n/).filter(Boolean)
    const timeLine = lines.find(line => line.includes('-->')) || ''
    const [start = '00:00:00,000', end = '00:00:00,000'] = timeLine.split('-->').map(value => value.trim())
    const value = lines.slice(lines.indexOf(timeLine) + 1).join(' ').trim()
    return { time: start.replace(',', '.').replace(/^00:/, ''), startSeconds: srtSeconds(start), endSeconds: srtSeconds(end), who: 'Spreker', color: ['violet', 'coral', 'mint'][index % 3], text: value }
  }).filter(item => item.text)
}

function srtSeconds(value) {
  const match = String(value).match(/(\d+):(\d+):(\d+)[,.](\d+)/)
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) + Number(match[4]) / 1000 : 0
}

function meetingMemory(transcript) {
  const sentences = transcript.flatMap(item => item.text.split(/(?<=[.!?])\s+/)).map(text => text.trim()).filter(text => text.length > 12)
  const decisions = uniqueText(sentences.filter(text => /\b(besluit|besloten|afgesproken|akkoord|we kiezen|gaat door|wordt ingepland|staat gepland)\b/i.test(text)), 5)
  const actions = uniqueText(sentences.filter(text => /\b(ik zal|ik ga|we moeten|actiepunt|oppakken|regelen|sturen|controleren|afstemmen|inplannen)\b/i.test(text)), 6)
  const questions = uniqueText(sentences.filter(text => /\?$|\b(open vraag|nog uitzoeken|onduidelijk|hoe gaan|wanneer|wie gaat)\b/i.test(text)), 5)
  const important = uniqueText(sentences.filter(text => text.length > 28 && !questions.includes(text)), 6)
  return { important, decisions, actions, questions, compact: important.slice(-3).join(' '), processedSegments: transcript.length, updatedAt: new Date().toISOString() }
}

function consolidateMeeting(transcript) {
  const memory = meetingMemory(transcript)
  const summary = memory.important.length ? memory.important.slice(0, 3).join(' ') : transcript.slice(0, 3).map(item => item.text).join(' ')
  const actions = memory.actions.map(text => {
    const ownerMatch = text.match(/^([A-ZÀ-Ý][a-zà-ÿ]+)\s+(?:zal|gaat|moet)/)
    const dueMatch = text.match(/\b(vandaag|morgen|maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag|volgende week|voor \w+)\b/i)
    return { task: text, owner: ownerMatch?.[1] || 'Nog te bepalen', due: dueMatch?.[1] || 'Niet genoemd' }
  })
  return { summary: summary || 'Er is gesproken tekst vastgelegd.', decisions: memory.decisions, actions, openQuestions: memory.questions, meetingMemory: memory }
}

async function runLocalLlm({ cli, model, prompt, tokens = 700 }) {
  await fs.chmod(cli, 0o755)
  const safeTokens = Math.max(64, Math.min(Number(tokens) || 700, 1200))
  const safePrompt = String(prompt).slice(-24000)
  const args = ['-m', model, '-p', `/no_think\n${safePrompt}`, '-n', String(safeTokens), '-c', '4096', '--temp', '0.15', '--no-display-prompt']
  const result = await runBoundedProcess(cli, args, { stdoutLimit: 1024 * 1024, stderrLimit: 256 * 1024, timeoutMs: 12 * 60 * 1000 })
  return result.stdout
}

async function updateMemoryWithLlm({ previous, transcript, cli, model }) {
  const prompt = `Je onderhoudt compacte Nederlandse vergadernotities. Gebruik uitsluitend feiten uit het transcript. Markeer een besluit alleen als het echt is afgesproken. Verzin nooit eigenaren of deadlines. Geef uitsluitend JSON met dit schema:\n{"important":[""],"decisions":[""],"actions":[""],"questions":[""],"compact":""}\nBestaande compacte memory:\n${JSON.stringify(previous || {})}\nNieuw vastgesteld transcript:\n${transcript.slice(-12000)}`
  const result = extractJson(await runLocalLlm({ cli, model, prompt, tokens: 650 }))
  return {
    important: cleanStringList(result.important, 8), decisions: cleanStringList(result.decisions, 8),
    actions: cleanStringList(result.actions, 10), questions: cleanStringList(result.questions, 8),
    compact: String(result.compact || '').slice(0, 1800), updatedAt: new Date().toISOString(), engine: 'local-llm',
  }
}

async function buildHierarchicalMemory(transcript, cli, model, initial = {}, checkpointPath = null) {
  let memory = initial, processedBlocks = 0
  if (checkpointPath) {
    try { const checkpoint = JSON.parse(await fs.readFile(checkpointPath, 'utf8')); memory = checkpoint.memory || memory; processedBlocks = checkpoint.processedBlocks || 0 } catch {}
  }
  let blockIndex = 0
  for (const block of transcriptBlocks(transcript, 8000, 2000)) {
    if (blockIndex++ < processedBlocks) continue
    memory = await updateMemoryWithLlm({ previous: memory, transcript: block, cli, model }); processedBlocks++
    if (checkpointPath) await writeJsonAtomic(checkpointPath, { processedBlocks, memory, updatedAt: new Date().toISOString() })
  }
  return { ...memory, processedBlocks }
}

async function consolidateWithLlm(transcript, memory, cli, model) {
  const ending = transcript.slice(-30).map(item => `[${item.time}] ${item.text}`).join('\n')
  const prompt = `Maak definitieve Nederlandse vergaderresultaten. Gebruik alleen de aangeleverde meeting memory en transcriptpassage. Vermeld een eigenaar of deadline uitsluitend wanneer letterlijk genoemd; gebruik anders "Niet genoemd". Geef uitsluitend JSON:\n{"summary":"maximaal 180 woorden","decisions":[""],"actions":[{"task":"","owner":"","due":""}],"openQuestions":[""]}\nMeeting memory:\n${JSON.stringify(memory)}\nLaatste transcriptpassage:\n${ending.slice(-10000)}`
  const result = extractJson(await runLocalLlm({ cli, model, prompt, tokens: 1100 }))
  const actions = Array.isArray(result.actions) ? result.actions.slice(0, 20).map(action => ({ task: String(action.task || '').trim(), owner: String(action.owner || 'Niet genoemd').trim(), due: String(action.due || 'Niet genoemd').trim() })).filter(action => action.task) : []
  return { summary: String(result.summary || '').trim(), decisions: cleanStringList(result.decisions, 20), actions, openQuestions: cleanStringList(result.openQuestions, 15), meetingMemory: memory, analysisEngine: 'local-llm' }
}

async function runWhisper(cli, modelPath, inputPath, prefix, preferredLanguage = null) {
  const run = async language => {
    await fs.rm(`${prefix}.srt`, { force: true })
    const result = await runBoundedProcess(cli, ['-m', modelPath, '-f', inputPath, '-l', language, '-osrt', '-of', prefix], { stdoutLimit: 128 * 1024, stderrLimit: 512 * 1024, timeoutMs: 3 * 60 * 60 * 1000 })
    const segments = parseSrt(await fs.readFile(`${prefix}.srt`, 'utf8'))
    return { segments, detection: parseWhisperLanguage(result.stderr) }
  }
  if (preferredLanguage) {
    const result = await run(preferredLanguage)
    return { segments: result.segments, language: preferredLanguage, confidence: 1, usedFallback: false }
  }
  const automatic = await run('auto')
  const resolved = resolveLanguage(automatic.detection, 'nl', 0.55)
  if (!resolved.usedFallback) return { segments: automatic.segments, ...resolved }
  const fallback = await run('nl')
  return { segments: fallback.segments, ...resolved }
}

async function createLiveSlice(session, startSeconds, endSeconds) {
  await session.writes
  const startByte = Math.floor(startSeconds * session.sampleRate * 2)
  const endByte = Math.min(session.bytes, Math.floor(endSeconds * session.sampleRate * 2))
  const length = Math.max(0, endByte - startByte)
  const handle = await fs.open(session.tempPath, 'r')
  const data = Buffer.alloc(length)
  await handle.read(data, 0, length, 44 + startByte); await handle.close()
  const target = path.join(paths().transcripts, `live-${session.id}.wav`)
  await fs.writeFile(target, Buffer.concat([wavHeader(data.length, session.sampleRate), data]))
  return target
}

async function processLiveSession(id) {
  const live = recordingSessions.get(id)
  if (!live || live.liveStopped || live.liveRunning || !live.modelPath) return
  const duration = live.bytes / (live.sampleRate * 2)
  if (duration < 5 || duration - (live.lastLiveDuration || 0) < 5) return
  live.liveRunning = true
  try {
    const start = Math.max(0, duration - 32)
    const slice = await createLiveSlice(live, start, duration)
    const prefix = path.join(paths().transcripts, `live-${id}`)
    const whisperResult = await runWhisper(live.cli, live.modelPath, slice, prefix, live.detectedLanguage || null)
    live.detectedLanguage = whisperResult.language
    live.languageConfidence = whisperResult.confidence
    live.languageFallback = whisperResult.usedFallback
    const segments = whisperResult.segments.map((item, index) => ({ ...item, startSeconds: item.startSeconds + start, endSeconds: item.endSeconds + start, time: formatTranscriptTime(item.startSeconds + start), color: ['violet','coral','mint'][index % 3] }))
    if (live.liveStopped) return
    const stableCutoff = Math.max(0, duration - 5)
    const stable = segments.filter(item => item.endSeconds <= stableCutoff && item.startSeconds >= (live.confirmedUntil || 0) - 1)
    for (const item of stable) {
      const duplicate = live.confirmed.some(old => Math.abs(old.startSeconds - item.startSeconds) < 1.5 || old.text.toLowerCase() === item.text.toLowerCase())
      if (!duplicate) live.confirmed.push(item)
    }
    if (stable.length) live.confirmedUntil = Math.max(live.confirmedUntil || 0, ...stable.map(item => item.endSeconds))
    live.tentative = segments.filter(item => item.endSeconds > stableCutoff)
    live.memoryCounter = (live.memoryCounter || 0) + 1
    live.lastLiveDuration = duration
    sendTranscription({ id, status: 'live', confirmed: live.confirmed, tentative: live.tentative, memory: live.memory, language: live.detectedLanguage, languageName: languageName(live.detectedLanguage), languageFallback: Boolean(record.languageFallback || whisperResult.usedFallback) })
    if ((!live.memory.updatedAt || live.memoryCounter % 3 === 0) && !live.memoryRunning && live.confirmed.length) {
      live.memoryRunning = true
      Promise.resolve(live.languagePromise).then(async model => {
        if (!model || live.liveStopped) return
        const pendingCount = live.confirmed.length - (live.memoryProcessed || 0)
        const newText = pendingCount > 0 ? live.confirmed.slice(-pendingCount).map(item => `[${item.time}] ${item.text}`).join('\n') : ''
        if (!newText) return
        live.memory = await updateMemoryWithLlm({ previous: live.memory, transcript: newText, cli: live.languageCli, model })
        live.memoryProcessed = live.confirmed.length
        sendTranscription({ id, status: 'live', confirmed: live.confirmed, tentative: live.tentative, memory: live.memory })
      }).catch(() => {}).finally(() => { live.memoryRunning = false })
    }
  } catch (error) {
    sendTranscription({ id, status: 'live-warning', message: 'Live tekst loopt zo weer bij.' })
  } finally { live.liveRunning = false }
}

function formatTranscriptTime(seconds) {
  const minutes = Math.floor(seconds / 60), secs = Math.floor(seconds % 60)
  return `${String(minutes).padStart(2,'0')}:${String(secs).padStart(2,'0')}`
}

async function startLiveSession(id) {
  const live = recordingSessions.get(id)
  if (!live || live.liveTimer) return
  await provisionLocalProcessing()
  const settings = await readJson(paths().settings, { quality: 'Beter', keepAudio: true })
  live.confirmed = []; live.tentative = []; live.confirmedUntil = 0; live.memory = meetingMemory([])
  live.cli = findWhisperCli(); if (!live.cli) throw new Error('Lokale spraakherkenning ontbreekt')
  live.modelPath = await ensureTranscriptionModel(settings.quality, id)
  live.languageCli = findLlamaCli()
  if (!live.languageCli) throw new Error('Lokale taalverwerking ontbreekt; installeer Recordr opnieuw')
  live.languagePromise = ensureLanguageModel(settings.quality, id)
  live.liveTimer = setInterval(() => processLiveSession(id), 9000)
  setTimeout(() => processLiveSession(id), 6000)
}

async function updateRecordingById(id, update) {
  const recordings = await readJson(paths().data, [])
  const index = recordings.findIndex(item => item.id === id)
  if (index < 0) return null
  recordings[index] = { ...recordings[index], ...update, audioPath: recordings[index].audioPath }
  await writeJsonAtomic(paths().data, recordings)
  return recordings[index]
}

async function runTranscription(id) {
  if (transcriptionJobs.has(id)) return transcriptionJobs.get(id)
  const job = (async () => {
    try {
      await provisionLocalProcessing()
      const recordings = await readJson(paths().data, [])
      const record = recordings.find(item => item.id === id)
      if (!record) throw new Error('Opname niet gevonden')
      if (!record.audioPath?.endsWith('.wav')) throw new Error('Deze oudere opname gebruikt nog niet het nieuwe transcriptieformaat')
      const settings = await readJson(paths().settings, { quality: 'Beter', keepAudio: true })
      await updateRecordingById(id, { status: 'preparing', transcriptionError: null })
      const modelPath = await ensureTranscriptionModel(settings.quality, id)
      const languageModelPath = await ensureLanguageModel(settings.quality, id)
      const cli = findWhisperCli()
      if (!cli) throw new Error('De lokale spraakherkenning ontbreekt; installeer Recordr opnieuw')
      const languageCli = findLlamaCli()
      if (!languageCli) throw new Error('De lokale taalverwerking ontbreekt; installeer Recordr opnieuw')
      await fs.chmod(cli, 0o755)
      const prefix = path.join(paths().transcripts, id)
      await fs.rm(`${prefix}.srt`, { force: true })
      sendTranscription({ id, status: 'finalizing-transcript', percent: 35, message: 'Transcript definitief maken…' })
      await updateRecordingById(id, { status: 'finalizing' })
      const whisperResult = await runWhisper(cli, modelPath, record.audioPath, prefix, record.detectedLanguage || null)
      let transcript = whisperResult.segments
      if (!transcript.length) throw new Error('Er is geen gesproken tekst herkend')
      transcript = await diarizeWav(record.audioPath, transcript)
      sendTranscription({ id, status: 'finalizing-notes', percent: 78, message: 'Notities en actiepunten samenvoegen…' })
      let consolidated
      try {
        const checkpointPath = path.join(paths().transcripts, `${id}.memory.json`)
        const memory = await buildHierarchicalMemory(transcript, languageCli, languageModelPath, record.liveMemory || {}, checkpointPath)
        consolidated = await consolidateWithLlm(transcript, memory, languageCli, languageModelPath)
      } catch (languageError) {
        consolidated = { ...consolidateMeeting(transcript), analysisEngine: 'rules-fallback', analysisWarning: languageError.message }
      }
      const speakerNames = { ...(record.speakerNames || {}) }
      for (const item of transcript) if (item.speakerId && !speakerNames[item.speakerId]) speakerNames[item.speakerId] = item.who
      const updated = await updateRecordingById(id, { status: 'consolidated', transcript, speakerNames, detectedLanguage: whisperResult.language, detectedLanguageName: languageName(whisperResult.language), languageFallback: Boolean(record.languageFallback || whisperResult.usedFallback), ...consolidated, transcriptionError: null, transcribedAt: new Date().toISOString() })
      sendTranscription({ id, status: 'complete', percent: 100, message: 'Vergadering gereed', recording: updated })
      return updated
    } catch (error) {
      await updateRecordingById(id, { status: 'transcription-error', transcriptionError: error.message })
      sendTranscription({ id, status: 'error', percent: 0, message: error.message })
      throw error
    } finally { transcriptionJobs.delete(id) }
  })()
  transcriptionJobs.set(id, job)
  return job
}

function sendCommand(command) {
  if (!mainWindow || mainWindow.isDestroyed()) return
  mainWindow.webContents.send('recordr:command', command)
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
}

function buildMenu() {
  const template = [
    {
      label: APP_NAME,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { label: 'Instellingen…', accelerator: 'CmdOrCtrl+,', click: () => sendCommand('settings') },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' },
        { type: 'separator' }, { role: 'quit' },
      ],
    },
    {
      label: 'Bestand',
      submenu: [
        { label: 'Nieuwe opname', accelerator: 'CmdOrCtrl+N', click: () => sendCommand('new-recording') },
        { label: 'Stop opname', accelerator: 'CmdOrCtrl+.', click: () => sendCommand('stop-recording') },
        { type: 'separator' },
        { label: 'Exporteer notulen…', accelerator: 'CmdOrCtrl+E', click: () => sendCommand('export') },
        { type: 'separator' }, { role: 'close' },
      ],
    },
    { label: 'Wijzig', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'Weergave', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }] },
    { label: 'Venster', submenu: [{ role: 'minimize' }, { role: 'zoom' }, { type: 'separator' }, { role: 'front' }] },
    { label: 'Help', submenu: [{ label: 'Open gegevensmap', click: async () => { await ensureStorage(); shell.openPath(paths().root) } }] },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1050,
    minHeight: 700,
    show: false,
    title: APP_NAME,
    backgroundColor: '#F7F5EF',
    ...platformAdapter.windowOptions,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
    },
  })

  mainWindow.loadFile(path.join(__dirname, '..', 'index.html'))
  mainWindow.once('ready-to-show', () => mainWindow.show())
  mainWindow.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' } })
}

ipcMain.handle('recordr:get-state', async () => {
  const retention = await enforceRetention()
  return {
    recordings: await readJson(paths().data, []),
    settings: { ...DEFAULT_SETTINGS, ...(await readJson(paths().settings, DEFAULT_SETTINGS)) },
    platform: process.platform,
    version: app.getVersion(),
    storagePath: paths().root,
    retentionDays: DEFAULT_RETENTION_DAYS,
    retention,
    provisioning: provisioningState,
    recovery: lastRecoveryResult,
  }
})

ipcMain.handle('recordr:microphone-status', async () => {
  return platformAdapter.microphoneStatus()
})

ipcMain.handle('recordr:request-microphone', async () => {
  return platformAdapter.requestMicrophone()
})

ipcMain.handle('recordr:preflight', async () => {
  await ensureStorage()
  const storage = await storageHealth(paths().audio, MIN_START_BYTES)
  const microphone = await platformAdapter.microphoneStatus()
  return { storage, microphone, provisioning: provisioningState, ok: storage.ok && microphone !== 'denied' }
})

ipcMain.handle('recordr:recording-started', () => {
  if (recordingPowerBlocker === null) recordingPowerBlocker = powerSaveBlocker.start('prevent-display-sleep')
  platformAdapter.setRecordingIndicator(true)
  return true
})

ipcMain.handle('recordr:begin-recording', async (_event, payload = {}) => {
  await ensureStorage()
  const health = await storageHealth(paths().audio, MIN_START_BYTES)
  if (!health.writable) throw new Error('Recordr kan niet schrijven naar de lokale opnamemap')
  if (!health.enoughSpace) throw new Error('Er is minder dan 1 GB vrije schijfruimte; maak eerst ruimte vrij')
  const id = crypto.randomUUID()
  const extension = payload.format === 'wav' ? 'wav' : (String(payload.mime || '').includes('ogg') ? 'ogg' : 'webm')
  const tempPath = path.join(paths().audio, `.${id}.${extension}.part`)
  const sampleRate = Number(payload.sampleRate) || 16000
  await fs.writeFile(tempPath, extension === 'wav' ? wavHeader(0, sampleRate) : Buffer.alloc(0))
  const createdAt = new Date().toISOString(), journalPath = path.join(paths().sessions, `${id}.json`)
  const journal = { id, title: payload.title || 'Nieuwe vergadering', createdAt, expiresAt: new Date(Date.parse(createdAt) + DEFAULT_RETENTION_DAYS * 86400000).toISOString(), format: extension, sampleRate, tempPath }
  await fs.writeFile(journalPath, JSON.stringify(journal, null, 2), 'utf8')
  recordingSessions.set(id, { id, extension, sampleRate, tempPath, journalPath, writes: Promise.resolve(), bytes: 0, lastHealthCheck: 0 })
  return { id, extension }
})

ipcMain.handle('recordr:append-audio-chunk', async (_event, { id, chunk }) => {
  const session = recordingSessions.get(id)
  if (!session) throw new Error('Onbekende opnamesessie')
  const buffer = Buffer.from(chunk)
  if (Date.now() - session.lastHealthCheck > 30000) {
    session.lastHealthCheck = Date.now()
    const health = await storageHealth(paths().audio, MIN_CONTINUE_BYTES)
    if (!health.ok) { sendTranscription({ id, status: 'recording-health-error', message: health.writable ? 'Bijna geen vrije schijfruimte meer' : 'Schrijven naar de opnamemap is niet meer mogelijk' }); throw new Error('Opname veilig gestopt door opslagprobleem') }
  }
  session.bytes += buffer.length
  session.writes = session.writes.then(() => fs.appendFile(session.tempPath, buffer))
  await session.writes
  return session.bytes
})

ipcMain.handle('recordr:finish-recording', async (_event, payload) => {
  const session = recordingSessions.get(payload.id)
  if (!session) throw new Error('Onbekende opnamesessie')
  session.liveStopped = true
  if (session.liveTimer) clearInterval(session.liveTimer)
  await session.writes
  if (session.extension === 'wav') {
    const handle = await fs.open(session.tempPath, 'r+')
    await handle.write(wavHeader(session.bytes, session.sampleRate), 0, 44, 0)
    await handle.close()
  }
  const createdAt = payload.createdAt || new Date().toISOString()
  const fileName = `${createdAt.slice(0, 19).replace(/[:T]/g, '-')}-${safeName(payload.title)}.${session.extension}`
  const audioPath = path.join(paths().audio, fileName)
  await fs.rename(session.tempPath, audioPath)
  await fs.rm(session.journalPath, { force: true })
  recordingSessions.delete(payload.id)

  const recordings = await readJson(paths().data, [])
  const record = {
    id: payload.id, title: payload.title || 'Nieuwe vergadering', createdAt,
    expiresAt: new Date(Date.parse(createdAt) + DEFAULT_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    durationSeconds: payload.durationSeconds || 0, people: 0,
    audioPath, audioFileName: fileName, status: 'recorded',
    summary: '', decisions: [], actions: [], transcript: [], liveMemory: session.memory || meetingMemory([]), detectedLanguage: session.detectedLanguage || null, detectedLanguageName: session.detectedLanguage ? languageName(session.detectedLanguage) : null, languageFallback: Boolean(session.languageFallback),
  }
  recordings.unshift(record)
  await writeJsonAtomic(paths().data, recordings)
  return record
})

ipcMain.handle('recordr:abort-recording', async (_event, id) => {
  const session = recordingSessions.get(id)
  if (!session) return false
  if (session.liveTimer) clearInterval(session.liveTimer)
  try { await session.writes } catch {}
  await fs.rm(session.tempPath, { force: true })
  await fs.rm(session.journalPath, { force: true })
  recordingSessions.delete(id)
  return true
})

ipcMain.handle('recordr:recording-stopped', () => {
  if (recordingPowerBlocker !== null && powerSaveBlocker.isStarted(recordingPowerBlocker)) powerSaveBlocker.stop(recordingPowerBlocker)
  recordingPowerBlocker = null
  platformAdapter.setRecordingIndicator(false)
  return true
})

ipcMain.handle('recordr:save-recording', async (_event, payload) => {
  await ensureStorage()
  const id = payload.id || crypto.randomUUID()
  const createdAt = payload.createdAt || new Date().toISOString()
  const extension = payload.extension === 'ogg' ? 'ogg' : 'webm'
  const fileName = `${createdAt.slice(0, 19).replace(/[:T]/g, '-')}-${safeName(payload.title)}.${extension}`
  const audioPath = path.join(paths().audio, fileName)
  const bytes = Buffer.from(payload.audio)
  await fs.writeFile(audioPath, bytes)

  const recordings = await readJson(paths().data, [])
  const record = {
    id, title: payload.title || 'Nieuwe vergadering', createdAt,
    expiresAt: new Date(Date.parse(createdAt) + DEFAULT_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString(),
    durationSeconds: payload.durationSeconds || 0, people: 0,
    audioPath, audioFileName: fileName, status: 'recorded',
    summary: '', decisions: [], actions: [], transcript: [],
  }
  recordings.unshift(record)
  await writeJsonAtomic(paths().data, recordings)
  return { ...record, audioUrl: `recordr-audio://${encodeURIComponent(id)}` }
})

ipcMain.handle('recordr:list-recordings', async () => {
  await enforceRetention()
  return readJson(paths().data, [])
})

ipcMain.handle('recordr:get-audio', async (_event, id) => {
  const recordings = await readJson(paths().data, [])
  const record = recordings.find(item => item.id === id)
  if (!record?.audioPath) return null
  const data = await fs.readFile(record.audioPath)
  const mime = record.audioPath.endsWith('.wav') ? 'audio/wav' : record.audioPath.endsWith('.ogg') ? 'audio/ogg' : 'audio/webm'
  return { data, mime }
})

ipcMain.handle('recordr:transcribe-recording', async (_event, id) => {
  runTranscription(id).catch(() => {})
  return { started: true }
})

ipcMain.handle('recordr:start-live-transcription', async (_event, id) => {
  startLiveSession(id).catch(error => sendTranscription({ id, status: 'live-warning', message: error.message }))
  return { started: true }
})

ipcMain.handle('recordr:transcription-status', async (_event, id) => {
  const recordings = await readJson(paths().data, [])
  const record = recordings.find(item => item.id === id)
  return record ? { status: record.status, error: record.transcriptionError || null } : null
})

ipcMain.handle('recordr:provisioning-status', () => provisioningState)
ipcMain.handle('recordr:retry-provisioning', async () => {
  provisionLocalProcessing(true).catch(() => {})
  return { started: true }
})
ipcMain.handle('recordr:show-provisioning-log', async () => {
  await ensureStorage()
  const file=getProvisioningLogger().file
  try { await fs.access(file); shell.showItemInFolder(file); return true } catch { shell.openPath(paths().diagnostics); return false }
})

ipcMain.handle('recordr:update-recording', async (_event, update) => {
  const recordings = await readJson(paths().data, [])
  const index = recordings.findIndex(item => item.id === update.id)
  if (index < 0) return null
  const safe = { ...update }
  delete safe.audioPath; delete safe.createdAt; delete safe.expiresAt
  if ('summary' in safe) safe.summary = String(safe.summary).slice(0, 10000)
  if (Array.isArray(safe.decisions)) safe.decisions = safe.decisions.slice(0,100).map(item=>String(item).slice(0,2000))
  if (Array.isArray(safe.actions)) safe.actions = safe.actions.slice(0,100).map(item=>({ task:String(item.task||'').slice(0,2000), owner:String(item.owner||'Niet genoemd').slice(0,100), due:String(item.due||'Niet genoemd').slice(0,100) }))
  if (Array.isArray(safe.transcript)) safe.transcript = safe.transcript.slice(0,100000).map(item=>({ ...item, text:String(item.text||'').slice(0,5000), who:String(item.who||'Spreker').slice(0,100), speakerId:String(item.speakerId||'speaker-1').slice(0,100) }))
  recordings[index] = { ...recordings[index], ...safe, audioPath: recordings[index].audioPath, createdAt: recordings[index].createdAt, expiresAt: recordings[index].expiresAt }
  await writeJsonAtomic(paths().data, recordings)
  return recordings[index]
})

ipcMain.handle('recordr:rename-recording', async (_event, { id, title }) => {
  const cleaned = String(title || '').replace(/\s+/g, ' ').trim().slice(0, 100)
  if (!cleaned) throw new Error('Geef de vergadering een naam')
  const updated = await updateRecordingById(id, { title: cleaned, updatedAt: new Date().toISOString() })
  if (!updated) throw new Error('Vergadering niet gevonden')
  return updated
})

ipcMain.handle('recordr:delete-recording', async (_event, id) => {
  const recordings = await readJson(paths().data, [])
  const record = recordings.find(item => item.id === id)
  if (!record) return false
  const result = await dialog.showMessageBox(mainWindow, {
    type: 'warning', buttons: ['Annuleer', 'Verwijder'], defaultId: 0, cancelId: 0,
    title: 'Opname verwijderen?', message: `Weet je zeker dat je “${record.title}” wilt verwijderen?`,
    detail: 'Audio, transcript, samenvatting, notities en alle afgeleide gegevens worden definitief verwijderd.'
  })
  if (result.response !== 1) return false
  await removeAudioArtifact(paths().audio, record.audioPath)
  await removeTranscriptArtifacts(paths().transcripts, id)
  await writeJsonAtomic(paths().data, recordings.filter(item => item.id !== id))
  return true
})

ipcMain.handle('recordr:save-settings', async (_event, settings) => {
  await ensureStorage()
  const previous = { ...DEFAULT_SETTINGS, ...(await readJson(paths().settings, DEFAULT_SETTINGS)) }
  const safe = { quality: ['Goed', 'Beter', 'Best'].includes(settings.quality) ? settings.quality : 'Beter', keepAudio: settings.keepAudio !== false, audioDeviceId: String(settings.audioDeviceId || '').slice(0,500), audioDeviceLabel: String(settings.audioDeviceLabel || 'Standaardmicrofoon').slice(0,200) }
  await writeJsonAtomic(paths().settings, safe)
  if (previous.quality !== safe.quality) setTimeout(() => provisionLocalProcessing(true).catch(() => {}), 50)
  return safe
})

ipcMain.handle('recordr:export-text', async (_event, { title, text }) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Exporteer notulen', defaultPath: `${safeName(title)}.txt`,
    filters: [{ name: 'Tekstbestand', extensions: ['txt'] }],
  })
  if (result.canceled || !result.filePath) return { canceled: true }
  await fs.writeFile(result.filePath, text, 'utf8')
  return { canceled: false, filePath: result.filePath }
})

ipcMain.handle('recordr:show-in-folder', async (_event, id) => {
  const recordings = await readJson(paths().data, [])
  const record = recordings.find(item => item.id === id)
  if (record?.audioPath) shell.showItemInFolder(record.audioPath)
  return Boolean(record?.audioPath)
})

app.setName(APP_NAME)
app.whenReady().then(async () => {
  await ensureStorage()
  lastRecoveryResult = await cleanStaleSessions()
  await enforceRetention()
  retentionTimer = setInterval(async () => {
    try {
      const result = await enforceRetention()
      if (result.removedRecordings || result.orphanAudio || result.orphanTranscripts) mainWindow?.webContents.send('recordr:retention', result)
    } catch {}
  }, 6 * 60 * 60 * 1000)
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => callback(permission === 'media'))
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => permission === 'media')
  buildMenu()
  createWindow()
  setTimeout(() => provisionLocalProcessing().catch(() => {}), 800)
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
app.on('before-quit', () => { if (retentionTimer) clearInterval(retentionTimer) })
