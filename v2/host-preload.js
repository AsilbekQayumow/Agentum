const { contextBridge, ipcRenderer } = require('electron'); const cam = process.argv.includes('--agentum-kamera'), P = cam ? 'kam' : 'host';
const IN = ['open', 'close', 'back', 'look', 'restart', 'renew'], OUT = ['answer', 'fail', 'hand', 'gone', 'live', 'dark', 'log', 'restarted', 'mic', 'piece', 'rec'];
contextBridge.exposeInMainWorld('host', { cam, on: (n, f) => { if (IN.includes(n)) { ipcRenderer.removeAllListeners(`${P}:${n}`); ipcRenderer.on(`${P}:${n}`, (_e, x) => f(x)); } }, send: (n, x) => { if (OUT.includes(n)) ipcRenderer.send(`${P}:${n}`, x); } });
