sw_vers | tail -2; cat z-* > a.zip; ditto -xk a.zip x; A="x/Agentum 2.app"; ls "$A/Contents/MacOS"; codesign -dv --entitlements - "$A" 2>&1 | grep -v "^Exec\|Sealed"; codesign -dv v2/koffi/koffi.node 2>&1 | tail -4
B="$A/Contents/MacOS/$(ls "$A/Contents/MacOS" | head -1)"
xattr -w com.apple.quarantine "0081;00000000;Chrome;" v2/koffi/koffi.node; for q in karantinsiz; do xattr -d com.apple.quarantine v2/koffi/koffi.node; ELECTRON_RUN_AS_NODE=1 "$B" -e 'const k=require(process.cwd()+"/v2/koffi/koffi.node");console.log("koffi",Object.keys(k).length,process.versions.electron);const l=k.load("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices");console.log("yuklandi",!!l, l.func("bool AXIsProcessTrusted()")())' ; done
exit 0
