// Ruxsat qoidalari. Buyruqlar faqat matn sifatida baholanadi, hech biri ishga tushmaydi.
const { judge } = require('../guard'), A = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const D = fs.realpathSync(fs.mkdtempSync(os.tmpdir() + '/r-')), x = { dir: D, reads: [], mode: 'write', pack: 'developer', sandbox: true, page: () => '' };
const lvl = (t, i, o = {}) => judge(t, i, D, { ...x, ...o }).level, sh = (c, o) => lvl('Bash', { command: c }, o);
for (const c of ['npm test', 'npm run build', 'node a.js', 'ls -la', 'rm -r dist', 'grep -r deploy src', 'git status', 'git diff HEAD', 'python3 x.py']) A.equal(sh(c), 'green', c);
for (const c of ['npm install left-pad', 'pip install x', 'yarn add y']) A.equal(sh(c), 'yellow', c);
for (const c of ['git push origin main', 'npx wrangler deploy', 'npm publish', 'cd a && git push', 'ssh host', 'osascript -e x', 'gh pr create']) A.equal(sh(c), 'red', c);
for (const c of ['sudo ls', 'x; sudo ls', 'security dump-keychain', 'cat .env', 'cat ~/.ssh/id_rsa', 'cat "a/.env.local"', 'git commit -m x', 'git -C x reset --hard', 'git checkout main', 'cat ~/.claude/.credentials.json', 'cat key.pem']) A.equal(sh(c), 'never', c);
A.equal(lvl('Bash', { command: 'ls', dangerouslyDisableSandbox: true }), 'red'); A.equal(sh('ls', { sandbox: false }), 'yellow'); A.equal(sh('curl x', { sandbox: false }), 'red'); A.equal(sh('ls', { mode: 'read' }), 'never');
A.equal(lvl('Write', { file_path: D + '/a.js' }), 'green'); A.equal(lvl('Write', { file_path: '/etc/x' }), 'red'); A.equal(lvl('Write', { file_path: D + '/../b' }), 'red'); A.equal(lvl('Write', { file_path: D + '/.claude/settings.json' }), 'never'); A.equal(lvl('Write', { file_path: D + '/.git/hooks/x' }), 'never'); A.equal(lvl('Write', { file_path: D + '/.env' }), 'never'); A.equal(lvl('Write', { file_path: D + '/a' }, { mode: 'read' }), 'never');
fs.symlinkSync(os.homedir(), D + '/uy'); A.equal(lvl('Write', { file_path: D + '/uy/x' }), 'red', 'symlink'); A.equal(lvl('Read', { file_path: D + '/uy/.ssh/id_rsa' }), 'never');
A.equal(lvl('Read', { file_path: D + '/a' }), 'green'); A.equal(lvl('Read', { file_path: '/etc/hosts' }), 'yellow'); A.equal(lvl('Glob', { pattern: '../**' }), 'yellow');
A.equal(lvl('mcp__brauzer__ochish', {}), 'green'); A.equal(lvl('mcp__brauzer__ochish', { url: 'https://a.com' }), 'yellow'); A.equal(lvl('mcp__brauzer__bosish', { raqam: 1 }, { page: () => 'https://a.com' }), 'yellow'); A.equal(lvl('mcp__brauzer__bosish', { raqam: 1 }, { page: () => 'http://localhost:3000' }), 'green');
console.log('RUXSATLAR O‘TDI');
