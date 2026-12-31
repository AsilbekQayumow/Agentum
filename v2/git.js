// Git bilan ishlash: har vazifa o'z nusxasida, hammasi maqsad branch'ida yig'iladi
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const KEYS = /sk-ant-[\w-]{20}|sk-[A-Za-z0-9]{32}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{36}|AIza[\w-]{35}|xox[abp]-[\w-]{20}|\b\d{8,10}:AA[\w-]{33}|-----BEGIN [A-Z ]*PRIVATE KEY/;

// Agent yozib qo'ygan hook yoki sozlama ilova tomonidan ishga tushib ketmasin
const SAFE = ['-c', 'core.hooksPath=/dev/null', '-c', 'core.fsmonitor=false', '-c', 'commit.gpgsign=false'];
function git(cwd, ...args) {
  return new Promise((ok, no) => execFile('git', [...SAFE, ...args], { cwd, encoding: 'utf8', maxBuffer: 64e6, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }, (e, out, err) => {
    if (e) { e.message = (err || out || e.message).trim().slice(0, 2000); no(e); } else ok(out.replace(/\n$/, ''));
  }));
}
const can = (cwd, ...a) => git(cwd, ...a).then(() => true, () => false);
const head = (d, ref = 'HEAD') => git(d, 'rev-parse', '--verify', `${ref}^{commit}`);
async function who(d) { return (await can(d, 'config', 'user.email')) ? [] : ['-c', 'user.name=Agentum', '-c', 'user.email=agentum@localhost']; }
async function commit(d, msg) {
  await git(d, 'add', '-A'); if (!(await git(d, 'status', '--porcelain'))) return false;
  await git(d, ...(await who(d)), 'commit', '-q', '--no-verify', '-m', msg.slice(0, 200)); return true;
}
// Yangi nusxa. Papka qolib ketgan bo'lsa, tozalab qayta ochadi
async function worktree(root, dir, branch, from) {
  if (fs.existsSync(path.join(dir, '.git')) && await can(dir, 'rev-parse', 'HEAD')) return false;
  await git(root, 'worktree', 'prune'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(path.dirname(dir), { recursive: true });
  if (!branch) await git(root, 'worktree', 'add', '--detach', dir, from);
  else if (await can(root, 'rev-parse', '--verify', `refs/heads/${branch}`)) await git(root, 'worktree', 'add', dir, branch);
  else await git(root, 'worktree', 'add', '-b', branch, dir, from);
  return true;
}
async function dropTree(root, dir) { if (!fs.existsSync(dir)) return; await git(root, 'worktree', 'remove', '--force', dir).catch(() => {}); fs.rmSync(dir, { recursive: true, force: true }); await git(root, 'worktree', 'prune').catch(() => {}); }
const unmerged = async (d) => (await git(d, 'diff', '--name-only', '--diff-filter=U')).split('\n').filter(Boolean);
// Birlashtiradi. To'qnashsa, papkani avvalgi holatiga qaytarib, fayllar ro'yxatini beradi (keep: belgilar qoladi)
async function merge(d, ref, msg, { keep } = {}) {
  try { await git(d, ...(await who(d)), 'merge', '--no-ff', '--no-verify', '-m', msg.slice(0, 200), ref); return []; }
  catch (e) { const l = await unmerged(d).catch(() => []); if (!l.length) { await git(d, 'merge', '--abort').catch(() => {}); throw e; } if (!keep) await git(d, 'merge', '--abort'); return l; }
}
const dirty = async (d) => (await git(d, 'status', '--porcelain', '-uno')).split('\n').filter(Boolean).length;
async function changes(d, from, to) {
  const r = to ? [from, to] : [from], out = [];
  for (const l of (await git(d, 'diff', '--numstat', '--no-renames', ...r)).split('\n').filter(Boolean).slice(0, 300)) {
    const [add, del, ...f] = l.split('\t'), file = f.join('\t');
    out.push({ file, add, del, patch: (await git(d, 'diff', '--no-ext-diff', '--no-textconv', '--no-renames', ...r, '--', `:(top,literal)${file}`)).slice(0, 60000) });
  }
  return out;
}
const secrets = (files) => files.filter((f) => f.patch.split('\n').some((l) => l[0] === '+' && KEYS.test(l))).map((f) => f.file);
module.exports = { git, can, head, who, commit, worktree, dropTree, merge, unmerged, dirty, changes, secrets, KEYS };
