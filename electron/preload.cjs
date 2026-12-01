const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('recordrDesktop', {
  isDesktop: true,
  getState: () => ipcRenderer.invoke('recordr:get-state'),
  microphoneStatus: () => ipcRenderer.invoke('recordr:microphone-status'),
  requestMicrophone: () => ipcRenderer.invoke('recordr:request-microphone'),
  preflight: () => ipcRenderer.invoke('recordr:preflight'),
  recordingStarted: () => ipcRenderer.invoke('recordr:recording-started'),
  recordingStopped: () => ipcRenderer.invoke('recordr:recording-stopped'),
  beginRecording: payload => ipcRenderer.invoke('recordr:begin-recording', payload),
  appendAudioChunk: payload => ipcRenderer.invoke('recordr:append-audio-chunk', payload),
  finishRecording: payload => ipcRenderer.invoke('recordr:finish-recording', payload),
  abortRecording: id => ipcRenderer.invoke('recordr:abort-recording', id),
  saveRecording: payload => ipcRenderer.invoke('recordr:save-recording', payload),
  listRecordings: () => ipcRenderer.invoke('recordr:list-recordings'),
  getAudio: id => ipcRenderer.invoke('recordr:get-audio', id),
  transcribeRecording: id => ipcRenderer.invoke('recordr:transcribe-recording', id),
  startLiveTranscription: id => ipcRenderer.invoke('recordr:start-live-transcription', id),
  transcriptionStatus: id => ipcRenderer.invoke('recordr:transcription-status', id),
  provisioningStatus: () => ipcRenderer.invoke('recordr:provisioning-status'),
  retryProvisioning: () => ipcRenderer.invoke('recordr:retry-provisioning'),
  showProvisioningLog: () => ipcRenderer.invoke('recordr:show-provisioning-log'),
  updateRecording: update => ipcRenderer.invoke('recordr:update-recording', update),
  renameRecording: payload => ipcRenderer.invoke('recordr:rename-recording', payload),
  deleteRecording: id => ipcRenderer.invoke('recordr:delete-recording', id),
  saveSettings: settings => ipcRenderer.invoke('recordr:save-settings', settings),
  exportText: payload => ipcRenderer.invoke('recordr:export-text', payload),
  showInFolder: id => ipcRenderer.invoke('recordr:show-in-folder', id),
  onCommand: callback => {
    const listener = (_event, command) => callback(command)
    ipcRenderer.on('recordr:command', listener)
    return () => ipcRenderer.removeListener('recordr:command', listener)
  },
  onTranscription: callback => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('recordr:transcription', listener)
    return () => ipcRenderer.removeListener('recordr:transcription', listener)
  },
  onRetention: callback => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('recordr:retention', listener)
    return () => ipcRenderer.removeListener('recordr:retention', listener)
  },
  onProvisioning: callback => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on('recordr:provisioning', listener)
    return () => ipcRenderer.removeListener('recordr:provisioning', listener)
  },
})
