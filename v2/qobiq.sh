set -e; C=${2:?chiqish papkasi}; V=$(cd "$(dirname "$0")" && pwd); rm -rf $C/app; mkdir -p $C/app; cp $V/boot.js $V/kanal.js $C/kanal-kalit.pem $C/app/; cp -r $C/ilova $C/app/ilova
python3 - "$1" "$V" "$C" <<'P'
import json,sys
p=json.load(open(''+sys.argv[2]+'/package.json')); p['version']=sys.argv[1]; p['main']='boot.js'; b=p['build']; b['files']=['boot.js','kanal.js','kanal-kalit.pem','ilova/**','img/**']; b['asarUnpack']=['ilova/**']; b['mac'].update({'icon':'img/icon.png','extendInfo':{'NSAppleEventsUsageDescription':'Agentum opens Terminal for sign-in, types text you send from your phone and turns the Mac off when you ask.','NSScreenCaptureUsageDescription':'Your phone shows this screen when you control the Mac.'}}); json.dump(p,open(''+sys.argv[3]+'/app/package.json','w'),indent=1)
P
cp -r $V/img $C/app/img
