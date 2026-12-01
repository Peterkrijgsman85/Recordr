const fs = require('fs/promises')
const fsSync = require('fs')
const path = require('path')
const crypto = require('crypto')
const { runBoundedProcess } = require('./process-runner.cjs')

class ProvisioningPhaseError extends Error {
  constructor(phase, message, cause = null) { super(message); this.name = 'ProvisioningPhaseError'; this.code = 'PROVISIONING_FAILED'; this.phase = phase; this.cause = cause }
}

async function sha256(file) {
  return new Promise((resolve,reject) => { const hash=crypto.createHash('sha256'), input=fsSync.createReadStream(file); input.on('data',chunk=>hash.update(chunk)); input.on('end',()=>resolve(hash.digest('hex'))); input.on('error',reject) })
}

async function walk(root) {
  const results=[]
  async function visit(directory) {
    for (const entry of await fs.readdir(directory,{withFileTypes:true})) {
      const full=path.join(directory,entry.name)
      if (entry.isDirectory()) await visit(full)
      else results.push({full,name:entry.name,isSymlink:entry.isSymbolicLink()})
    }
  }
  await visit(root); return results
}

async function locateWhisperExecutable(root, runProcess = runBoundedProcess) {
  const priority=['whisper-cli','whisper-cli-bin','main','whisper']
  const files=await walk(root)
  for (const name of priority) {
    for (const entry of files.filter(item=>item.name===name)) {
      try {
        const resolved=await fs.realpath(entry.full)
        if (!resolved.startsWith(`${path.resolve(root)}${path.sep}`)) continue
        const stat=await fs.stat(resolved)
        if (stat.isFile()) return { candidate:entry.full,resolved,relative:path.relative(root,resolved),sourceName:name,isSymlink:entry.isSymlink }
      } catch {}
    }
  }
  if (process.platform === 'darwin') {
    for (const entry of files) {
      try { const info=(await runProcess('/usr/bin/file',['-b',entry.full],{stdoutLimit:32768,stderrLimit:16384,timeoutMs:15000})).stdout; if(info.includes('Mach-O')&&info.includes('executable')) { const resolved=await fs.realpath(entry.full); return {candidate:entry.full,resolved,relative:path.relative(root,resolved),sourceName:entry.name,isSymlink:entry.isSymlink} } } catch {}
    }
  }
  return null
}

function architectureMatches(info, arch) { return arch === 'arm64' ? /arm64/.test(info) : /x86_64/.test(info) }

async function validateExecutable(executable, arch, runProcess = runBoundedProcess) {
  await fs.chmod(executable,0o755)
  const info=process.platform==='darwin' ? (await runProcess('/usr/bin/file',['-b',executable],{stdoutLimit:32768,stderrLimit:16384,timeoutMs:15000})).stdout.trim() : 'test executable'
  if (process.platform==='darwin'&&!architectureMatches(info,arch)) throw new ProvisioningPhaseError('speech-architecture',`Spraakcomponent heeft de verkeerde architectuur: ${info}`)
  const help=await runProcess(executable,['--help'],{stdoutLimit:512*1024,stderrLimit:512*1024,timeoutMs:30000})
  return { info, helpBytes:Buffer.byteLength(help.stdout)+Buffer.byteLength(help.stderr) }
}

async function atomicReplace(staging, target) {
  const backup=`${target}.previous-${Date.now()}`
  let hadTarget=false
  try { await fs.access(target); hadTarget=true; await fs.rename(target,backup) } catch {}
  try { await fs.rename(staging,target); if(hadTarget) await fs.rm(backup,{recursive:true,force:true}) }
  catch(error){ if(hadTarget) await fs.rename(backup,target).catch(()=>{}); throw error }
}

async function installWhisperRuntime({ archive, expectedSha256, arch, componentsDir, asset, logger, runProcess = runBoundedProcess, extractArchive = null }) {
  const phase=(name,status,details={})=>logger?.write(name,status,{asset,arch,...details})
  const actual=await sha256(archive)
  await phase('speech-checksum','checked',{expectedSha256,actualSha256:actual})
  if(actual!==expectedSha256) throw new ProvisioningPhaseError('speech-checksum','Controle van de gedownloade spraakcomponent is mislukt')
  const target=path.join(componentsDir,'transcription'), staging=path.join(componentsDir,`.transcription-staging-${Date.now()}-${process.pid}`)
  await fs.rm(staging,{recursive:true,force:true}); await fs.mkdir(staging,{recursive:true})
  try {
    await phase('speech-extract','started',{staging})
    if (extractArchive) await extractArchive(archive,staging)
    else await runProcess('/usr/bin/ditto',['-x','-k',archive,staging],{stdoutLimit:128*1024,stderrLimit:128*1024,timeoutMs:120000})
    const files=await walk(staging); await phase('speech-extract','completed',{fileCount:files.length,names:files.slice(0,80).map(item=>path.relative(staging,item.full))})
    const located=await locateWhisperExecutable(staging,runProcess)
    if(!located) throw new ProvisioningPhaseError('speech-locate','whisper-cli of het compatibele uitvoerbestand ontbreekt in het pakket')
    await phase('speech-locate','completed',{relative:located.relative,sourceName:located.sourceName,isSymlink:located.isSymlink})
    const validation=await validateExecutable(located.resolved,arch,runProcess)
    await phase('speech-executable','validated',validation)
    const manifest={version:1,asset,arch,sha256:actual,executable:located.relative,sourceName:located.sourceName,installedAt:new Date().toISOString(),validation}
    await fs.writeFile(path.join(staging,'runtime.json'),JSON.stringify(manifest,null,2),'utf8')
    await atomicReplace(staging,target)
    const installed=await readInstalledWhisper(target,{expectedSha256,arch,runProcess,validateLaunch:true})
    if(!installed) throw new ProvisioningPhaseError('speech-readiness','Spraakcomponent kon na installatie niet vanaf de definitieve locatie worden gestart')
    await phase('speech-ready','completed',{executable:installed.executable,manifest:installed.manifest})
    return installed.executable
  } catch(error) {
    await fs.rm(staging,{recursive:true,force:true}).catch(()=>{})
    if(error instanceof ProvisioningPhaseError) throw error
    throw new ProvisioningPhaseError('speech-install',error.message,error)
  }
}

async function readInstalledWhisper(target,{expectedSha256,arch,runProcess=runBoundedProcess,validateLaunch=false}={}) {
  try {
    const manifest=JSON.parse(await fs.readFile(path.join(target,'runtime.json'),'utf8'))
    if(expectedSha256&&manifest.sha256!==expectedSha256) return null
    if(arch&&manifest.arch!==arch) return null
    const executable=path.resolve(target,manifest.executable)
    if(!executable.startsWith(`${path.resolve(target)}${path.sep}`)) return null
    const stat=await fs.stat(executable); if(!stat.isFile()) return null
    await fs.access(executable,fsSync.constants.X_OK)
    if(validateLaunch) await validateExecutable(executable,arch,runProcess)
    return {executable,manifest}
  } catch { return null }
}

module.exports={ProvisioningPhaseError,sha256,walk,locateWhisperExecutable,architectureMatches,validateExecutable,installWhisperRuntime,readInstalledWhisper}
