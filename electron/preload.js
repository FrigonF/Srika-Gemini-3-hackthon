const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    minimize: () => ipcRenderer.send('window-minimize'),
    maximize: () => ipcRenderer.send('window-maximize'),
    close: () => ipcRenderer.send('window-close'),
    triggerKey: (key) => ipcRenderer.send('trigger-key', key),
    setGameMode: (on) => ipcRenderer.send('set-game-mode', on),
    onAdminStatus: (callback) => ipcRenderer.on('admin-status', (event, status) => callback(status)),
    onSteamStatus: (callback) => ipcRenderer.on('steam-status', (event, status) => callback(status)),
    onTekkenStatus: (callback) => ipcRenderer.on('tekken-status', (event, status) => callback(status)),
    onEmergencyStop: (callback) => ipcRenderer.on('emergency-stop-trigger', () => callback()),
    onSidecarAction: (callback) => ipcRenderer.on('sidecar-action', (event, tokens) => callback(tokens)),
    sendToMain: (channel, data) => ipcRenderer.send(channel, data),

    // NEW UNIFIED INPUT API
    sendInput: (intents) => ipcRenderer.send('input-update', intents),

    // OVERLAY SYNC API
    onOverlayUpdate: (callback) => ipcRenderer.on('overlay:update', (event, data) => callback(data))
});
