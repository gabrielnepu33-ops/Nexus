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
  syncGetStatus: () => ipcRenderer.invoke('nexus:sync-get-status'),
  syncChooseFolder: () => ipcRenderer.invoke('nexus:sync-choose-folder'),
  syncUpdateConfig: (patch) => ipcRenderer.invoke('nexus:sync-update-config', patch),
  syncClearFolder: () => ipcRenderer.invoke('nexus:sync-clear-folder'),
  syncRevealFolder: () => ipcRenderer.invoke('nexus:sync-reveal-folder'),
  syncReadFile: () => ipcRenderer.invoke('nexus:sync-read-file'),
  syncWriteFile: (payload) => ipcRenderer.invoke('nexus:sync-write-file', payload),
  syncMarkPulled: (payload) => ipcRenderer.invoke('nexus:sync-mark-pulled', payload),
});
