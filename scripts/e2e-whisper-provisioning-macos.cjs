#!/usr/bin/env node
const fs = require('fs/promises')
const fsSync = require('fs')
const os = require('os')
const path = require('path')
const https = require('https')
const crypto = require('crypto')
const { installWhisperRuntime } = require('../electron/services/whisper-runtime.cjs')
const { createProvisioningLogger } = require('../electron/services/provisioning-log.cjs')
const { runBoundedProcess } = require('../electron/services/process-runner.cjs')

function download(url,target,redirects=0){return new Promise((resolve,reject)=>{if(redirects>8)return reject(Error('redirect limit'));const request=https.get(url,{headers:{'User-Agent':'Recordr-E2E'}},response=>{if([301,302,303,307,308].includes(response.statusCode)){response.resume();return resolve(download(new URL(response.headers.location,url).toString(),target,redirects+1))}if(response.statusCode!==200){response.resume();return reject(Error(`HTTP ${response.statusCode}`))}const output=fsSync.createWriteStream(target);response.pipe(output);output.on('finish',()=>output.close(resolve));output.on('error',reject)});request.setTimeout(120000,()=>request.destroy(Error('timeout')));request.on('error',reject)})}
function hash(file,algorithm){return new Promise((resolve,reject)=>{const h=crypto.createHash(algorithm),input=fsSync.createReadStream(file);input.on('data',c=>h.update(c));input.on('end',()=>resolve(h.digest('hex')));input.on('error',reject)})}

async function main(){
  if(process.platform!=='darwin') throw Error('Deze E2E-test vereist macOS')
  const arch=process.arch==='arm64'?'arm64':'x64'
  const hashes={arm64:'d033bd3f590cad50f39957bf86354f87b44394cb001e3f78a7b47264358103e3',x64:'f0f2ab6c2e92b7022ac02f0759a7a38f3ea110764e00b05a6f0d6c1dcadd571c'}
  const root=await fs.mkdtemp(path.join(os.tmpdir(),'recordr-whisper-e2e-')),components=path.join(root,'Components'),logs=path.join(root,'Logs')
  await fs.mkdir(components,{recursive:true})
  const asset=`whisper-cpp-darwin-${arch}.zip`,archive=path.join(root,asset)
  await download(`https://github.com/sjoerdteunisse/whisper.cpp/releases/download/v1.0.0/${asset}`,archive)
  const executable=await installWhisperRuntime({archive,expectedSha256:hashes[arch],arch,componentsDir:components,asset,logger:createProvisioningLogger(logs)})
  const model=path.join(root,'ggml-tiny.bin')
  await download('https://huggingface.co/ggerganov/whisper.cpp/resolve/6034871ec87c84e342efab769d4c5c06cd126db3/ggml-tiny.bin?download=true',model)
  const modelSha1=await hash(model,'sha1')
  if(modelSha1!=='bd577a113a864445d4c299885e0cb97d4ba92b5f') throw Error(`model checksum mismatch ${modelSha1}`)
  const audio=path.resolve(__dirname,'../tests/fixtures/synthetic-two-speaker.wav'),prefix=path.join(root,'synthetic-result')
  await runBoundedProcess(executable,['-m',model,'-f',audio,'-l','nl','-otxt','-of',prefix],{stdoutLimit:256*1024,stderrLimit:512*1024,timeoutMs:5*60*1000})
  await fs.access(`${prefix}.txt`)
  const fileInfo=(await runBoundedProcess('/usr/bin/file',['-b',executable],{stdoutLimit:32768,stderrLimit:16384,timeoutMs:15000})).stdout.trim()
  console.log(JSON.stringify({ok:true,arch,asset,executable:path.relative(root,executable),fileInfo,log:path.relative(root,path.join(logs,'provisioning.jsonl'))},null,2))
  await fs.rm(root,{recursive:true,force:true})
}
main().catch(error=>{console.error(error.stack||error);process.exit(1)})
