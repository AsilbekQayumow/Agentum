const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('line', { on: (f) => ipcRenderer.on('liniya', (_e, k, v) => f(k, v)), send: (k, v) => ipcRenderer.send('liniya', k, v) });
