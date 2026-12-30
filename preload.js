const { contextBridge, ipcRenderer } = require('electron');
const names = 'state pick switch closeProject send add remove start plan debate choose stop answer diff merge pr undo discard settings auth login figma folder command exec stopCmd files file attach preview memory setMemory dictate link telegram copy check install sample lessons setLessons give park unpark more approvePlan rejectPlan closeDebate nightCheck nightStart nightStop nightSeen byeStop web phone checkUpdate update account cloud'.split(' ');
contextBridge.exposeInMainWorld('api', {
  call: (n, ...a) => (names.includes(n) ? ipcRenderer.invoke(n, ...a) : Promise.resolve({ error: "Noma'lum amal" })),
  onState: (f) => ipcRenderer.on('state', (_e, s) => f(s)),
  onBye: (f) => ipcRenderer.on('bye', (_e, x) => f(x)),
  onGo: (f) => ipcRenderer.on('go', (_e, id) => f(id)),
});
