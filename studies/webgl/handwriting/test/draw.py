import json,math,sys
from PIL import Image,ImageDraw,ImageFont
L=json.load(open('/tmp/hwt/layout.json'));S=int(sys.argv[2]) if len(sys.argv)>2 else 40;M=.7;LH=1.85
W=int((12+2*M)*S);H=int((1.35+len(L['lines'])*LH+.3)*S)
im=Image.new('RGB',(W,H),(247,243,234));d=ImageDraw.Draw(im)
f=ImageFont.truetype('/usr/share/fonts/opentype/tlwg/Loma.otf',int(0.877*S))
for li,ln in enumerate(L['lines']):
    by=(1.35+li*LH)*S;d.line([(0,by),(W,by)],fill=(225,220,210))
    for it in ln:
        X=(M+it['x'])*S
        if it['font']: d.text((X+.035*S,by),it['font'],fill=(150,150,150),font=f,anchor='ls');continue
        for p in it['pieces']:
            j=p['jit'];xs=[v for s in p['s'] for v in s[0::2]];cx=(min(xs)+max(xs))/2;cy=-.25
            cr=math.cos(j['r'])*j['s'];sr=math.sin(j['r'])*j['s']
            for s in p['s']:
                pts=[]
                for k in range(0,len(s),2):
                    dx=s[k]-cx+math.sin(k/2*.9+j['p1'])*.006;dy=s[k+1]-cy+math.cos(k/2*1.1+j['p2'])*.006
                    pts.append((X+(p['ox']+cx+dx*cr-dy*sr)*S,by+(p['oy']+cy+dx*sr+dy*cr+j['dy'])*S))
                if len(pts)==1: x,y=pts[0];d.ellipse([x-2,y-2,x+2,y+2],fill=(51,58,73))
                else: d.line(pts,fill=(51,58,73),width=max(2,int(S*.044)),joint='curve')
im.save(sys.argv[1])
