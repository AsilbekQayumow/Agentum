cat z-* > a.zip; ditto -xk a.zip x; A="$PWD/x/Agentum 2.app"; B="$A/Contents/MacOS/Agentum 2"; U="$HOME/Library/Application Support/Agentum 2"
"$B" --remote-debugging-port=9444 > l1 2>&1 & sleep 40
K='(()=>{const b=[...document.querySelectorAll("button,[data-a]")].filter(x=>/update/i.test(x.innerText)).pop();if(!b)return "yoq";b.click();return b.outerHTML.slice(0,200)})()'
for i in 1 2 3 4; do node c.js "$K"; sleep 15; done; node c.js 'document.body.innerText.slice(0,600)'
find "$U" -name "kirit.js" -o -name "koffi.node"; sleep 5; pkill -f "MacOS/Agentum 2"; sleep 4
"$B" --remote-debugging-port=9444 > l2 2>&1 & sleep 30; curl -s localhost:9444/json | grep '"url"'; node c.js 'document.body.innerText.slice(0,300)'; grep -iv "gpu\|XPC" l2 | head; pkill -f "MacOS/Agentum 2"; exit 0
