function loadPlatformAdapter(platform = process.platform) {
  if (platform === 'darwin') return require('./macos.cjs')
  if (platform === 'win32') return require('./windows.cjs')
  return require('./generic.cjs')
}

module.exports = { loadPlatformAdapter }
