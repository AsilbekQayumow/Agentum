#!/bin/zsh -il
cd "${0:A:h}" || exit 1
stopx() { echo "$1"; echo "Yopish uchun Enter bosing."; read; exit 1; }
command -v node >/dev/null || stopx "Node.js topilmadi. nodejs.org dan o'rnating."
command -v claude >/dev/null || stopx "Claude Code topilmadi. O'rnating: npm install -g @anthropic-ai/claude-code"
want=$(node -p "require('./package.json').devDependencies.electron")
have=$(node -p "try{require('./node_modules/electron/package.json').version}catch{''}")
[ "$want" = "$have" ] || npm install || stopx "Electron o'rnatilmadi. Internetni tekshiring."
npm start || stopx "Ilova xato bilan yopildi."
