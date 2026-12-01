// Windows adapter is intentionally dependency-free so the shared main process
// can be packaged for Windows later without changing recording, storage,
// retention or transcription services.
module.exports = {
  id: 'win32',
  windowOptions: { titleBarStyle: 'default' },
  async microphoneStatus() { return 'unknown' },
  async requestMicrophone() { return true },
  setRecordingIndicator() {},
}
