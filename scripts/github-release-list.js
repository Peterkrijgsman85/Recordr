function run(argv) {
  var app = Application.currentApplication()
  app.includeStandardAdditions = true
  var release = JSON.parse(app.read(Path(argv[0])))
  return (release.assets || []).map(function (item) { return item.name }).join(', ')
}
