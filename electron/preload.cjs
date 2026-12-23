/* eslint-disable @typescript-eslint/no-require-imports */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('nexusDesktop', {
  isDesktop: true,
  getInfo: () => ipcRenderer.invoke('nexus:get-info'),
  revealDataFolder: () => ipcRenderer.invoke('nexus:reveal-data-folder'),
  saveBackup: (suggestedName, json) =>
    ipcRenderer.invoke('nexus:save-backup', { suggestedName, json }),
  openBackup: () => ipcRenderer.invoke('nexus:open-backup'),
  writeSnapshot: (json) => ipcRenderer.invoke('nexus:write-snapshot', json),
});
