const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Legacy chat API
  getApiConfig: () => ipcRenderer.invoke('get-api-config'),

  // Launcher control panel API
  launcher: {
    getStatus: () => ipcRenderer.invoke('launcher:status'),
    start: () => ipcRenderer.invoke('launcher:start'),
    stop: () => ipcRenderer.invoke('launcher:stop'),
    getLogs: () => ipcRenderer.invoke('launcher:logs'),
    getStats: () => ipcRenderer.invoke('launcher:stats'),
    openChat: () => ipcRenderer.invoke('launcher:open-chat'),
    onServerLogs: (callback) => {
      const handler = (_, data) => callback(data);
      ipcRenderer.on('server-logs', handler);
      return () => ipcRenderer.removeListener('server-logs', handler);
    },
    onServerStopped: (callback) => {
      const handler = () => callback();
      ipcRenderer.on('server-stopped', handler);
      return () => ipcRenderer.removeListener('server-stopped', handler);
    },
  },

  // Chat window API
  chat: {
    getStatus: () => ipcRenderer.invoke('chat:status'),
  },
});
