// Ilovani o'zidan yangilash: GitHub Releases, imzo tekshiruvi, zaxira va ochilmasa avtomatik qaytarish.
const { spawn, execFile } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO = 'AsilbekQayumow/Agentum', ZIP = 'Agentum-Mac.zip', INFO = 'agentum.json';
const KEY = fs.readFileSync(path.join(__dirname, 'ochiq-kalit.pem'), 'utf8');
const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const signed = (i) => Buffer.from(`agentum\n${i.version}\n${i.sha256}`);
// Faqat shu ilovaning maxfiy kaliti bilan imzolangan versiya o'rnatiladi
function verify(info, key = KEY) { return /^\d+\.\d+\.\d+$/.test(info?.version) && /^[a-f0-9]{64}$/.test(info?.sha256) && typeof info.sig === 'string' && crypto.verify(null, signed(info), key, Buffer.from(info.sig, 'base64')); }

async function check(current, { base = 'https://api.github.com', key } = {}) {
  const r = await fetch(`${base}/repos/${REPO}/releases/latest`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'Agentum' }, signal: AbortSignal.timeout(15000) });
  if (r.status === 404) return null; if (!r.ok) throw new Error(`GitHub javob bermadi (${r.status}).`);
  const j = await r.json(), get = (n) => j.assets?.find((a) => a.name === n)?.browser_download_url; if (!get(ZIP) || !get(INFO)) return null;
  const info = await (await fetch(get(INFO), { signal: AbortSignal.timeout(15000) })).json();
  if (!verify(info, key)) throw new Error('Yangi versiyaning imzosi noto‘g‘ri. O‘rnatilmadi.');
  return newer(info.version, current) ? { version: info.version, sha256: info.sha256, url: get(ZIP), notes: String(j.body || '').slice(0, 2000) } : null;
}
async function download(up, dir, progress = () => {}) {
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const r = await fetch(up.url), total = +r.headers.get('content-length') || 0, f = path.join(dir, ZIP), h = crypto.createHash('sha256'); if (!r.ok) throw new Error(`Yuklab bo‘lmadi (${r.status}).`);
  const out = fs.createWriteStream(f); let n = 0;
  for await (const c of r.body) { h.update(c); n += c.length; if (n > 6e8) throw new Error('Fayl juda katta.'); if (!out.write(c)) await new Promise((ok) => out.once('drain', ok)); progress(total ? n / total : 0); }
  await new Promise((ok, no) => out.end((e) => (e ? no(e) : ok())));
  if (h.digest('hex') !== up.sha256) { fs.rmSync(f, { force: true }); throw new Error('Fayl buzilgan yoki almashtirilgan. O‘rnatilmadi.'); }
  return f;
}
const run = (b, a) => new Promise((ok, no) => execFile(b, a, { timeout: 180000 }, (e, o, x) => (e ? no(new Error((x || e.message).trim())) : ok(String(o).trim()))));
// Eskisini chetga oladi, yangisini qo'yadi, 60 soniyada ochilmasa eskisini qaytaradi
const SCRIPT = `#!/bin/sh
PID="$1"; APP="$2"; NEW="$3"; OLD="$4"; MARK="$5"; OPEN="\${6:-open}"
i=0; while kill -0 "$PID" 2>/dev/null; do i=$((i+1)); [ $i -gt 60 ] && exit 1; sleep 0.5; done
rm -rf "$OLD" "$MARK"
mv "$APP" "$OLD" || { "$OPEN" "$APP"; exit 1; }
if ! mv "$NEW" "$APP"; then rm -rf "$APP"; mv "$OLD" "$APP"; "$OPEN" "$APP"; exit 1; fi
"$OPEN" "$APP"
i=0; while [ ! -f "$MARK" ]; do i=$((i+1)); if [ $i -gt "\${7:-120}" ]; then pkill -f "$APP/Contents/MacOS/" 2>/dev/null; rm -rf "$APP"; mv "$OLD" "$APP"; echo qaytarildi > "$MARK.xato"; "$OPEN" "$APP"; exit 1; fi; sleep 0.5; done
rm -rf "$OLD"
`;
const appPath = (exe = process.execPath) => exe.match(/^(.*?\.app)\//)?.[1];
async function install(zip, { version, dir, exe, quit }) {
  const app = appPath(exe); if (!app) throw new Error('Yangilash faqat o‘rnatilgan ilovada ishlaydi.');
  if (/AppTranslocation|^\/Volumes\//.test(app)) throw new Error('Avval Agentum’ni Applications papkasiga ko‘chirib, o‘sha yerdan oching.');
  try { fs.accessSync(path.dirname(app), fs.constants.W_OK); } catch { throw new Error('Ilova turgan papkaga yozish huquqi yo‘q.'); }
  const at = path.join(dir, 'yangi'); fs.mkdirSync(at, { recursive: true }); await run('ditto', ['-x', '-k', zip, at]);
  const next = path.join(at, 'Agentum.app'), plist = path.join(next, 'Contents/Info.plist');
  const read = (k) => run('plutil', ['-extract', k, 'raw', '-o', '-', plist]);
  if (await read('CFBundleIdentifier') !== 'uz.agentum.app' || await read('CFBundleShortVersionString') !== version) throw new Error('Yuklangan ilova kutilganidan boshqa.');
  await run('codesign', ['--verify', '--deep', next]);
  const s = path.join(dir, 'almashtir.sh'); fs.writeFileSync(s, SCRIPT, { mode: 0o700 });
  spawn('/bin/sh', [s, String(process.pid), app, next, `${app}.eski`, path.join(dir, 'ochildi')], { detached: true, stdio: 'ignore', cwd: os.tmpdir() }).unref(); quit();
}
// Yangi versiya muvaffaqiyatli ochilganini bildiradi
function opened(dir) { if (!fs.existsSync(dir)) return ''; const bad = path.join(dir, 'ochildi.xato'), back = fs.existsSync(bad); fs.rmSync(bad, { force: true }); fs.writeFileSync(path.join(dir, 'ochildi'), '1'); return back ? 'Yangi versiya ochilmadi, eskisi qaytarildi.' : ''; }
module.exports = { check, download, install, opened, verify, newer, signed, SCRIPT, appPath };
