const { contextBridge, ipcRenderer } = require('electron');
const IN = ['open', 'close', 'back', 'look', 'restart'], OUT = ['answer', 'fail', 'hand', 'gone', 'live', 'dark', 'log', 'restarted'];
contextBridge.exposeInMainWorld('host', { on: (n, f) => { if (IN.includes(n)) { ipcRenderer.removeAllListeners(`host:${n}`); ipcRenderer.on(`host:${n}`, (_e, x) => f(x)); } }, send: (n, x) => { if (OUT.includes(n)) ipcRenderer.send(`host:${n}`, x); } });
