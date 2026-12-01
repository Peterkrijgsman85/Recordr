const { app, systemPreferences } = require('electron')

module.exports = {
  id: 'darwin',
  windowOptions: {
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 18, y: 18 },
    vibrancy: 'sidebar',
    visualEffectState: 'active',
  },
  async microphoneStatus() { return systemPreferences.getMediaAccessStatus('microphone') },
  async requestMicrophone() { return systemPreferences.askForMediaAccess('microphone') },
  setRecordingIndicator(active) { app.dock?.setBadge(active ? '●' : '') },
}
