import json,sys,numpy as np
from PIL import Image,ImageDraw,ImageFont
sys.path.insert(0,'/tmp/hwt')
FONT='/usr/share/fonts/opentype/tlwg/Loma.otf'
CELL=dict(x0=-.15,x1=1.15,y0=-1.05,y1=.45);GH_X=.2
f100=ImageFont.truetype(FONT,100)
l,t,r,b=f100.getbbox('ก',anchor='ls');asc=-t;FS=50/asc;GHR=GH_X+r/100*FS
R=120;W=round((CELL['x1']-CELL['x0'])*R);H=round((CELL['y1']-CELL['y0'])*R);ox=-CELL['x0']*R;oy=-CELL['y0']*R
font=ImageFont.truetype(FONT,round(FS*R))
def mask(s,x):
    im=Image.new('L',(W,H),0);d=ImageDraw.Draw(im);d.text((x,oy),s,fill=255,font=font,anchor='ls');return (np.array(im)>110).astype(np.uint8)
def dil(m,r):
    o=m.copy()
    for dy in range(-r,r+1):
        for dx in range(-r,r+1): o|=np.roll(np.roll(m,dy,0),dx,1)
    return o
def zs(m):
    m=m.copy();ch=True
    while ch:
        ch=False
        for ps in (0,1):
            P=[np.roll(np.roll(m,-dy,0),-dx,1) for dx,dy in [(0,-1),(1,-1),(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1)]]
            B=sum(P.astype(int) for P in [P[k] for k in range(8)])
            A=sum(((P[k]==0)&(P[(k+1)%8]==1)).astype(int) for k in range(8))
            if ps==0: c=(P[0]&P[2]&P[4])|(P[2]&P[4]&P[6])
            else: c=(P[0]&P[2]&P[6])|(P[0]&P[4]&P[6])
            d=(m==1)&(B>=2)&(B<=6)&(A==1)&(c==0)
            if d.any(): m[d]=0;ch=True
    return m
N=[(1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)]
def trace(m):
    vis=np.zeros_like(m);out=[]
    on=set(zip(*np.nonzero(m)))
    def nb(p,f):
        y,x=p;return [(y+dy,x+dx) for dx,dy in N if (y+dy,x+dx) in on and f((y+dy,x+dx))]
    while True:
        start=None
        for p in sorted(on):
            if not vis[p] and len(nb(p,lambda q:not vis[q]))<=1: start=p;break
        if start is None:
            for p in sorted(on):
                if not vis[p]: start=p;break
        if start is None: break
        path=[start];vis[start]=1;cur=start;d=(0,0)
        while True:
            c=nb(cur,lambda q:not vis[q])
            if not c: break
            best=max(c,key=lambda q:((q[1]-cur[1])*d[0]+(q[0]-cur[0])*d[1])/np.hypot(q[1]-cur[1],q[0]-cur[0])+(0 if (q[1]-cur[1]) and (q[0]-cur[0]) else .3))
            d=(best[1]-cur[1],best[0]-cur[0])
            for j in c:
                if j!=best and abs(j[1]-best[1])<=1 and abs(j[0]-best[0])<=1: vis[j]=1
            vis[best]=1;path.append(best);cur=best
        out.append(path)
    return out
def rdp(a,eps):
    n=len(a)//2
    if n<3: return a
    keep=[0]*n;keep[0]=keep[-1]=1;st=[(0,n-1)]
    while st:
        i,j=st.pop();md=0;mi=-1;ax,ay,bx,by=a[2*i],a[2*i+1],a[2*j],a[2*j+1];L=np.hypot(bx-ax,by-ay) or 1e-9
        for k in range(i+1,j):
            dd=abs((bx-ax)*(ay-a[2*k+1])-(ax-a[2*k])*(by-ay))/L
            if dd>md: md=dd;mi=k
        if md>eps: keep[mi]=1;st+=[(i,mi),(mi,j)]
    o=[]
    for k in range(n):
        if keep[k]: o+= [a[2*k],a[2*k+1]]
    return o
r3=lambda v:round(v,3)
chars=json.load(open('/tmp/hwt/all.json'))
NIK='\u0e4d';marks=set('\u0e31\u0e34\u0e35\u0e36\u0e37\u0e47\u0e4d\u0e48\u0e49\u0e4a\u0e4b\u0e4c\u0e38\u0e39\u0e3a')
g={}
for c in chars:
    if c in marks:
        base='กา' if c==NIK else 'ก';full='กำ' if c==NIK else 'ก'+c
        m=mask(full,ox+GH_X*R)&(1-dil(mask(base,ox+GH_X*R),2))
    else:
        w=font.getlength(c);m=mask(c,ox+.5*R-w/2)
    sk=zs(m);strokes=[]
    for p in trace(sk):
        if len(p)<3: continue
        pts=[((q[1]-ox)/R,(q[0]-oy)/R) for q in p];sm=[]
        for k in range(len(pts)):
            a=pts[max(0,k-1)];bb=pts[k];dd=pts[min(len(pts)-1,k+1)]
            sm+=[r3((a[0]+2*bb[0]+dd[0])/4),r3((a[1]+2*bb[1]+dd[1])/4)]
        strokes.append([r3(v) for v in rdp(sm,.006)])
    if strokes:
        slant=[[r3(v*.985) if j%2 else r3(v-(st[j+1]+.25)*.07) for j,v in enumerate(st)] for st in strokes]
        g[c]=[{'s':strokes},{'s':slant}]
json.dump({'v':1,'g':g,'FS':FS,'GHR':GHR},open('/tmp/hwt/store.json','w'),ensure_ascii=False)
print('glyphs',len(g),'FS',FS,'GHR',GHR, 'missing',[c for c in chars if c not in g])
