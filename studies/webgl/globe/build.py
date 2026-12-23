# build globe study: template.html + data/ -> index.html (python3 build.py)
# data/ was taken from the built page of Dec 18 (wind tile of 2026-12-17 03:00 UTC, coast from drift index.html)
import json,os
D=os.path.dirname(os.path.abspath(__file__))
s=open(os.path.join(D,'template.html'),encoding='utf-8').read()
w=json.load(open(os.path.join(D,'data','wind.json')))
s=s.replace('/*__WIND__*/',json.dumps({'meta':w['meta'],'b64':w['b64']}))
s=s.replace('/*__COAST_RAW__*/',open(os.path.join(D,'data','coast_raw.txt')).read().strip())
s=s.replace('/*__COAST_SEA__*/',open(os.path.join(D,'data','coast_sea.txt')).read().strip())
s=s.replace('/*__ELEV__*/','null')   # terrain removed (his decision); see archive/terrain-r15
assert '/*__' not in s
out=os.environ.get('OUT',os.path.join(D,'index.html'))
open(out,'w',encoding='utf-8').write(s);print(out,len(s))
