#!/bin/zsh
# Firebase'ga kirish: brauzer ochiladi, Google akkauntingizni tanlab ruxsat berasiz. Parol yoki kod hech qayerga yozilmaydi.
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v npx >/dev/null; then echo "Node.js kerak: https://nodejs.org saytidan o'rnating va qayta oching."; read -r; exit 1; fi
npx -y firebase-tools@latest login && echo "\nTayyor. Claude'ga qaytib, 'kirdim' deb yozing."
read -r
