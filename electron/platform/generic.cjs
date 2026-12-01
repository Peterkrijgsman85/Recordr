module.exports = {
  id: process.platform,
  windowOptions: {},
  async microphoneStatus() { return 'unknown' },
  async requestMicrophone() { return true },
  setRecordingIndicator() {},
}
