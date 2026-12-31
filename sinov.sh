sw_vers; uname -m; csrutil status
echo "== eski yordamchi (osascript)"; ( sleep 2; echo '{"k":"move","x":200,"y":200,"i":1}'; sleep 1; echo '{"k":"click","x":200,"y":200,"btn":"left","n":1,"mods":[],"i":2}'; sleep 1 ) | osascript -l JavaScript qol.js; echo "chiqish kodi $?"
echo "== funksiyalar"; for f in CGPreflightPostEventAccess CGEventCreateMouseEvent CGPointMake CGEventPost CGEventSetFlags CGEventCreateScrollWheelEvent CGWarpMouseCursorPosition CGSetDisplayTransferByFormula CGEventSetIntegerValueField CGEventCreateKeyboardEvent; do echo "$f $(osascript -l JavaScript -e "ObjC.import('Cocoa');ObjC.import('CoreGraphics');typeof \$.$f" 2>&1)"; done
echo "== koffi"; npm i koffi >/dev/null 2>&1; node koffi-sinov.js
