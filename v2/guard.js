// Ruxsatlar: yashil so'ramaydi, sariq bir bosishda, qizil har safar Touch ID bilan, taqiqlangani hech qachon
const fs = require('fs');
const path = require('path');
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
const SECRET = /(^|\/)(\.env(\..*)?|\.ssh|\.aws|\.gnupg|\.npmrc|\.netrc|id_rsa.*|id_ed25519.*|.*\.pem|.*\.p12|credentials(\.json)?|\.claude\.json)(\/|$)/i;
const NEVER = /(^|[\s;&|(`])(sudo|doas|mkfs\S*|diskutil|csrutil|security|launchctl|crontab)(\s|$)|\bdd\s+[^|;]*of=\/dev|\.credentials\.json/;
const RED = /\bgit\s+(push|remote)\b|\b(npm|pnpm|yarn|bun|npx|wrangler|firebase|vercel|netlify|gradlew|fastlane|eas)\b.*\b(publish|deploy|submit)\b|(^|[\s;&|(`])(ssh|scp|rsync|osascript|shutdown|reboot|killall|pkill|open)(\s|$)|\bgh\s/;
const GITOWN = /\bgit\s+(-\S+\s+(\S+\s+)?)*(commit|reset|checkout|switch|branch|rebase|merge|stash|worktree|clean|tag|config|update-ref)\b/;
const RISKY = /(^|[\s;&|(`])(rm|chmod|chown|kill|curl|wget|nc)(\s|$)/;
const NEED = /\b(npm|pnpm|yarn|bun)\s+(i|install|add|ci)\b|\bpip3?\s+install\b|\bbrew\s+install\b|\bcargo\s+add\b/;
const CMDSECRET = /(^|[\s\/'\"=<])(\.env(\.\w+)?|\.ssh|\.aws|\.gnupg|\.npmrc|\.netrc|id_rsa\S*|id_ed25519\S*|\S+\.pem|\S+\.p12|\.claude\.json)(?=$|[\s\/'\";|&)])/i;
const FREE = new Set(['TodoWrite', 'TaskCreate', 'TaskUpdate', 'TaskList', 'TaskGet', 'TaskOutput', 'TaskStop', 'BashOutput', 'KillShell', 'ToolSearch', 'StructuredOutput']);
function real(p) { let c = path.resolve(p); const rest = []; for (;;) { try { return path.join(fs.realpathSync(c), ...rest); } catch { const up = path.dirname(c); if (up === c) return path.resolve(p); rest.unshift(path.basename(c)); c = up; } } }
const inside = (p, d) => { const r = path.relative(real(d), real(p)); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
const ok = { level: 'green' }, no = (reason) => ({ level: 'never', reason });
// x: {dir, reads:[], mode, pack, sandbox, page:()=>url}
function judge(tool, input, cwd, x) {
  const abs = (f) => path.resolve(cwd, f || '.');
  if (FREE.has(tool)) return ok;
  if (tool === 'WebSearch') return ok;
  if (tool === 'WebFetch') { const h = hostOf(input.url); return h ? { level: 'yellow', what: 'site', text: String(input.url), key: `site ${h}` } : no('Not a web address.'); }
  if (tool === 'Skill') return (x.pack && String(input.skill || '').startsWith(`agentum-${x.pack}:`)) || /^agentum-ahd:/.test(input.skill || '') ? ok : { level: 'yellow', what: 'tool', text: `Skill ${input.skill}` };
  if (tool.startsWith('mcp__maydon__')) return ok;
  if (tool.startsWith('mcp__brauzer__')) {
    const op = tool.slice(14), at = x.page?.() || '', url = op === 'ochish' ? String(input.url || '') : at;
    if (op === 'ochish' ? !url || (/^https?:/.test(url) && LOCAL.test(hostOf(url))) : !at || LOCAL.test(hostOf(at)) || !['bosish', 'yozish'].includes(op)) return ok;
    return { level: 'yellow', what: 'site', text: op === 'ochish' ? url : `${hostOf(at)}: ${input.element || op}`, key: op === 'ochish' ? `site ${hostOf(url)}` : '' };
  }
  if (['Read', 'Glob', 'Grep', 'LS'].includes(tool)) {
    const f = abs(input.file_path || input.path), pat = `${tool === 'Glob' ? input.pattern || '' : ''} ${input.glob || ''}`;
    if (SECRET.test(real(f)) || SECRET.test(f) || /\.env\b/.test(pat)) return no('Password and key files are never readable.');
    if ([x.dir, ...x.reads].some((d) => inside(f, d)) && !/\.\.|(^|\s)[/~]/.test(pat)) return ok;
    return { level: 'yellow', what: 'read', text: `${f} ${pat}`.trim(), key: `read ${f}` };
  }
  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
    const f = abs(input.file_path || input.notebook_path), rel = path.relative(real(x.dir), real(f));
    if (x.mode !== 'write') return no('This agent only reads.');
    if (SECRET.test(real(f))) return no('Password and key files are never writable.');
    if (inside(f, x.dir)) return /^\.(git|claude|mcp\.json)(\/|$)/.test(rel) ? no('This file controls the agents, so they cannot change it.') : ok;
    return { level: 'red', what: 'write', text: f };
  }
  if (tool === 'Bash' || tool === 'Monitor') {
    const c = String(input.command || '').trim();
    if (x.mode !== 'write' && !/^git (status|diff|log|show)( +(?!.*(output|ext-diff))[\w ./:~^-]+)?$/.test(c)) return no('This agent only reads.');
    if (NEVER.test(c) || CMDSECRET.test(c)) return no('This command is never allowed.');
    if (GITOWN.test(c)) return no('Agentum saves versions itself. Do not run this git command.');
    if (RED.test(c)) return { level: 'red', what: 'command', text: c };
    if (!x.sandbox) return { level: RISKY.test(c) ? 'red' : 'yellow', what: 'command', text: c, key: `run ${c}` };
    if (input.dangerouslyDisableSandbox) return { level: 'red', what: 'command', text: c };
    if (NEED.test(c)) return { level: 'yellow', what: 'install', text: c, key: `run ${c}` };
    return ok;
  }
  return { level: 'yellow', what: 'tool', text: `${tool} ${JSON.stringify(input).slice(0, 1500)}` };
}
module.exports = { judge, inside, real, SECRET, LOCAL, hostOf };
