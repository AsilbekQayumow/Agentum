const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('veil', { on: (f) => ipcRenderer.on('veil:view', (_e, o) => f(o)), unlock: () => ipcRenderer.send('veil:unlock') });
