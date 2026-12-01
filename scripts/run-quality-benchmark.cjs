const fs = require('fs')
const path = require('path')
const { performance } = require('perf_hooks')
const { transcriptBlocks } = require('../electron/services/transcript-chunks.cjs')
const root = path.resolve(__dirname, '..')
const set = JSON.parse(fs.readFileSync(path.join(root, 'quality/nl-meeting-set.json'), 'utf8'))
const candidatePath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'quality/baseline-results.json')
const candidates = JSON.parse(fs.readFileSync(candidatePath, 'utf8'))
const thresholds = JSON.parse(fs.readFileSync(path.join(root, 'quality/thresholds.json'), 'utf8'))
const norm = text => String(text).toLowerCase().replace(/[^a-zà-ž0-9\s]/gi, '').replace(/\s+/g, ' ').trim()
function editDistance(a,b){const d=Array.from({length:a.length+1},()=>Array(b.length+1).fill(0));for(let i=0;i<=a.length;i++)d[i][0]=i;for(let j=0;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]}
const metrics=[]
for(const item of set.cases){const result=candidates[item.id];if(!result)throw Error(`Geen resultaat voor ${item.id}`);const reference=norm(item.transcript.join(' ')).split(' '),hypothesis=norm(result.transcript).split(' ');const all=norm([result.summary,...result.decisions,...result.actions,...result.openQuestions].join(' '));const facts=item.requiredFacts.filter(f=>all.includes(norm(f))).length/item.requiredFacts.length;const hallucinations=item.forbiddenFacts.filter(f=>all.includes(norm(f))).length/Math.max(1,item.forbiddenFacts.length);metrics.push({id:item.id,wordErrorRate:editDistance(reference,hypothesis)/reference.length,factRecall:facts,hallucinationRate:hallucinations})}
const before=process.memoryUsage().heapUsed,start=performance.now();let blocks=0;for(const block of transcriptBlocks(Array.from({length:100000},(_,i)=>({time:String(i),text:'synthetisch Nederlands vergadersegment '.repeat(8)})))){if(block.length>8000)throw Error('chunk te groot');blocks++}const elapsed=performance.now()-start,growth=(process.memoryUsage().heapUsed-before)/1024/1024
const aggregate={wordErrorRate:metrics.reduce((s,m)=>s+m.wordErrorRate,0)/metrics.length,factRecall:metrics.reduce((s,m)=>s+m.factRecall,0)/metrics.length,hallucinationRate:metrics.reduce((s,m)=>s+m.hallucinationRate,0)/metrics.length,chunkingMilliseconds:elapsed,heapGrowthMB:Math.max(0,growth),blocks}
console.log(JSON.stringify({cases:metrics,aggregate,thresholds},null,2))
if(aggregate.wordErrorRate>thresholds.maxWordErrorRate||aggregate.factRecall<thresholds.minFactRecall||aggregate.hallucinationRate>thresholds.maxHallucinationRate||elapsed>thresholds.maxChunkingMilliseconds||growth>thresholds.maxHeapGrowthMB)process.exit(1)
