import sys, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
# Kullanım: python3 mozaik-tiles.py <taban.png> <tr|en> <çıktı klasörü> <STOIKOS merkez y>
# STOIKOS harfleri kodla mozaik taşlarından dizilir (yapay zekâya yazı yazdırılmaz).
BASE,LANG,OUT,CY=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4])
FONTS='/home/user/stoikos-app/node_modules/@expo-google-fonts/'
W,H=1080,1920; FPS=30; DUR=4.5; K=4
base=Image.open(BASE).convert('RGB')
word='STOIKOS'; fs=118; track=24
while True:
    f=ImageFont.truetype(FONTS+'cinzel/Cinzel_700Bold.ttf',fs*K)
    ws=[f.getbbox(c)[2]-f.getbbox(c)[0] for c in word]; tw=sum(ws)+track*K*(len(word)-1)
    if tw<=700*K: break
    fs-=2
big=Image.new('L',(W*K,H*K),0); d=ImageDraw.Draw(big); x=(W*K-tw)//2; centers=[]
for c,w in zip(word,ws):
    bb=f.getbbox(c); d.text((x-bb[0],CY*K-(bb[1]+bb[3])//2),c,font=f,fill=255); centers.append((x+w/2)/K); x+=w+track*K
ringb=ImageChops.subtract(big.filter(ImageFilter.MaxFilter(4*K+1)),big)
mask=big.resize((W,H),Image.LANCZOS); ring=ringb.resize((W,H),Image.LANCZOS)
T=8; G=1
GOLD=[(214,168,72),(201,150,58),(226,186,98),(188,136,48),(232,200,120),(176,124,44)]
DARK=[(58,40,24),(70,48,28),(46,32,20)]
rnd=random.Random(7); tiles=[]
grid=Image.new('RGBA',(W,H),(0,0,0,0)); gd=ImageDraw.Draw(grid)
mpx=mask.load(); rpx=ring.load()
for gy in range(0,H,T):
  for gx in range(0,W,T):
    # hücre kaplaması
    m=max(mpx[min(W-1,gx+dx),min(H-1,gy+dy)] for dx in (1,T//2,T-2) for dy in (1,T//2,T-2))
    r=max(rpx[min(W-1,gx+dx),min(H-1,gy+dy)] for dx in (1,T//2,T-2) for dy in (1,T//2,T-2))
    if m>30: pal=GOLD
    elif r>30: pal=DARK
    else: continue
    col=rnd.choice(pal); k=0.9+0.2*rnd.random(); col=tuple(min(255,int(v*k)) for v in col)
    gd.rectangle([gx,gy,gx+T-G-1,gy+T-G-1],fill=col+(255,))
    cx=gx+T/2; li=min(range(len(centers)),key=lambda i:abs(centers[i]-cx))
    ang=rnd.uniform(0,2*math.pi); dist=rnd.uniform(380,900)
    tiles.append(dict(x=gx,y=gy,col=col,sx=cx+math.cos(ang)*dist*0.8,sy=gy-abs(math.sin(ang))*dist-200,st=0.15+li*0.13+rnd.uniform(0,0.35),rot=rnd.uniform(-160,160)))
# son hâl: taş ızgarası harf + kontur biçimine kırpılır (kenarlar düzgün)
alpha=ImageChops.lighter(mask,ring)
final=Image.new('RGBA',(W,H),(0,0,0,0)); final.paste(grid,(0,0),ImageChops.multiply(alpha,grid.getchannel('A')))
# derzlere hafif gölge
FLY=0.85
def ease(t): return 1-(1-t)**3
cache={}
def timg(col):
    if col not in cache:
        s=T-G; im=Image.new('RGBA',(s,s),col+(255,)); dd=ImageDraw.Draw(im)
        dd.line([(0,0),(s-1,0)],fill=tuple(min(255,v+30) for v in col)+(255,)); cache[col]=im
    return cache[col]
tag={'tr':'Stoacı Yaşam Rehberi','en':'Your Stoic Life Guide'}[LANG]
ft=ImageFont.truetype(FONTS+'cormorant-garamond/CormorantGaramond_500Medium.ttf',54)
fu=ImageFont.truetype(FONTS+'jost/Jost_400Regular.ttf',34)
def text_layer(a):
    L=Image.new('RGBA',(W,H),(0,0,0,0)); dd=ImageDraw.Draw(L)
    for s,fn,y,col in [(tag,ft,CY+105,(74,52,28)),('stoikos.app',fu,CY+180,(110,82,48))]:
        bb=dd.textbbox((0,0),s,font=fn); dd.text(((W-(bb[2]-bb[0]))//2-bb[0],y),s,font=fn,fill=col+(int(255*a),))
    return L
last=max(t['st'] for t in tiles)+FLY
n=int(DUR*FPS)
for i in range(n):
    t=i/FPS; fr=base.convert('RGBA')
    fa=max(0,min(1,(t-last)/0.35))   # kırpılmış son hâle geçiş
    if fa<1:
        L=Image.new('RGBA',(W,H),(0,0,0,0))
        for tl in tiles:
            p=(t-tl['st'])/FLY
            if p<=0: continue
            p=min(1,p); e=ease(p); im=timg(tl['col'])
            if p<1:
                im=im.rotate(tl['rot']*(1-e),expand=True,resample=Image.BICUBIC)
                a=min(1,p*3)
                if a<1: im=im.copy(); im.putalpha(im.getchannel('A').point(lambda v:int(v*a)))
            x=tl['sx']+(tl['x']-tl['sx'])*e; y=tl['sy']+(tl['y']-tl['sy'])*e
            L.alpha_composite(im,(int(x),int(y)))
        if fa>0: L.putalpha(L.getchannel('A').point(lambda v:int(v*(1-fa))))
        fr.alpha_composite(L)
    if fa>0:
        F=final.copy(); F.putalpha(F.getchannel('A').point(lambda v:int(v*fa))); fr.alpha_composite(F)
    ta=max(0,min(1,(t-last-0.15)/0.7))
    if ta>0: fr.alpha_composite(text_layer(ta))
    fr.convert('RGB').save(f'{OUT}/f{i:04d}.png')
print('fs',fs,'tiles',len(tiles),'last',round(last,2))
