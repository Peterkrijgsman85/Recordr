const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs/promises')
const os = require('os')
const path = require('path')
const { storageHealth } = require('../electron/services/system-health.cjs')

test('checks write access and available disk space in the actual recording directory', async () => {
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),'recordr-health-'))
  const health=await storageHealth(directory,1)
  assert.equal(health.writable,true);assert.equal(health.enoughSpace,true);assert.ok(health.availableBytes>0)
  await fs.rm(directory,{recursive:true,force:true})
})
