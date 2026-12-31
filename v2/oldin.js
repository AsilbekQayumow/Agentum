const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  call: (name, ...a) => ipcRenderer.invoke('call', String(name), a),
  onState: (f) => ipcRenderer.on('state', (_e, s) => f(s)),
  onGo: (f) => ipcRenderer.on('go', (_e, x) => f(x)),
});
