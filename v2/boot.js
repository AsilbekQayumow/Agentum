// Qobiq: eng yangi, imzosi va fayllari butun versiyani tanlab ochadi. O'zi kamdan-kam o'zgaradi, shuning uchun macOS ruxsatlari saqlanadi
const { app, dialog } = require('electron'); const fs = require('fs'), path = require('path'); const { Channel } = require('./kanal');
// Sinov sozlamalari o'rnatilgan ilovada ishlamaydi
if (app.isPackaged) for (const k of Object.keys(process.env)) if (k.startsWith('AB_')) delete process.env[k];
if (process.env.AB_HOME) app.setPath('userData', process.env.AB_HOME);
const own = path.join(__dirname, 'ilova').replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`), root = path.join(app.getPath('userData'), 'versiyalar');
// Ikkinchi nusxa ochilsa, versiya tanlanmaydi va urinish hisoblanmaydi
if (!app.requestSingleInstanceLock()) app.exit(0);
else {
  const ch = new Channel({ own, root, key: fs.readFileSync(path.join(__dirname, 'kanal-kalit.pem'), 'utf8'), shell: app.getVersion() }), now = ch.pick(); global.AGENTUM = ch;
  try { require(path.join(now.dir, 'main.js')); } catch (e) { if (now.dir === own) throw e; console.error(e); const s = ch.state(); s.bad.push(now.v); s.trying = null; ch.put(s); app.relaunch(); app.exit(1); }
}
