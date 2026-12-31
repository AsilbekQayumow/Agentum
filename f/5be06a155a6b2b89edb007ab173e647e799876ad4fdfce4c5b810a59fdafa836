const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('kursor', { on: (f) => ipcRenderer.on('kursor', (_e, k, v) => f(k, v)) });
