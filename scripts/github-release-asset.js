function run(argv) {
  var app = Application.currentApplication()
  app.includeStandardAdditions = true
  var release = JSON.parse(app.read(Path(argv[0])))
  var wanted = argv[1]
  var asset = (release.assets || []).find(function (item) { return item.name === wanted })
  if (!asset) {
    var names = (release.assets || []).map(function (item) { return item.name }).join(', ')
    throw new Error('Releasebestand niet gevonden: ' + wanted + '. Beschikbaar: ' + names)
  }
  if (!asset.browser_download_url) throw new Error('Releasebestand heeft geen download-URL: ' + wanted)
  var digest = asset.digest || ''
  if (digest.indexOf('sha256:') === 0) digest = digest.slice('sha256:'.length)
  return [asset.browser_download_url, digest, String(asset.size || 0)].join('\t')
}
