"""Title cards for reworked items, composed only from the mod's own sprites. Usage: build_covers.py MOD_ROOT"""
import json,os,sys,numpy as np
from PIL import Image
W=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','')
M=os.path.join(sys.argv[1],'Assets','Textures','VFX','') if len(sys.argv)>1 else sys.exit('usage: build_covers.py MOD_ROOT')
A,B=320,180; CX,CY=230,88
cat={i['id']:i for i in json.load(open(W+'data/catalog.json',encoding='utf-8'))['items']}
hx=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)],float)
bayer=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16
def noise(rng,w,h,c):
    g=rng.random((h//c+3,w//c+3)); y,x=np.mgrid[0:h,0:w]/c; i,j=y.astype(int),x.astype(int); fy,fx=y-i,x-j; fy=fy*fy*(3-2*fy); fx=fx*fx*(3-2*fx)
    return (g[i,j]*(1-fx)+g[i,j+1]*fx)*(1-fy)+(g[i+1,j]*(1-fx)+g[i+1,j+1]*fx)*fy
def back(dark,acc,seed):
    rng=np.random.default_rng(seed); w,h=A//2,B//2; y,x=np.mgrid[0:h,0:w]
    d=np.hypot((x-CX/2)/1.15,(y-CY/2)); n=noise(rng,w,h,14)*.6+noise(rng,w,h,6)*.4
    v=1.12-d/70+(n-.5)*.42; v=np.clip(v,0,.999)*4; q=np.floor(v+(bayer[y%4,x%4]-.5)*.42).clip(0,4)
    D,C=hx(dark),hx(acc); pal=np.array([D*.62,D*.9,D*.8+C*.12,D*.72+C*.24,D*.6+C*.4]).clip(0,255); im=pal[q.astype(int)]
    for k,(base,amp,c,col) in enumerate([(64,16,26,D*.62+C*.09),(74,9,15,D*.45),(82,3,8,D*.26)]):
        r=noise(rng,w+40,40,c)[k*7]; top=(base-(r[:w]-.5)*amp*2).astype(int); im[y>=top[None,:]]=col
    for _ in range(16):
        a,r=rng.random()*6.28,26+rng.random()*42; px,py=int(CX/2+np.cos(a)*r*1.2),int(CY/2+np.sin(a)*r*.9)
        if 0<=px<w and 0<=py<70: im[py,px]=C*(.55+.45*rng.random())
    return Image.fromarray(im.astype(np.uint8)).resize((A,B),0).convert('RGBA')
def fr(name,cols=1,rows=1,i=0,tint=None,flip=False,rot=0):
    im=Image.open(M+name+'.png').convert('RGBA'); w,h=im.width//cols,im.height//rows; im=im.crop((i%cols*w,i//cols*h,i%cols*w+w,i//cols*h+h))
    bb=im.getchannel('A').point(lambda v:255 if v>24 else 0).getbbox(); im=im.crop(bb) if bb else im
    if tint:
        a=np.array(im).astype(float); l=a[...,:3].mean(2,keepdims=True)/255; t=hx(tint); a[...,:3]=np.where(l<.7,t*l/.7,t+(255-t)*(l-.7)/.3); im=Image.fromarray(a.astype(np.uint8))
    if flip: im=im.transpose(0)
    if rot: im=im.rotate(rot,0,True)
    return im
def put(cv,im,x,y,h=None,dim=1.):
    if h: k=h/im.height; im=im.resize((max(1,round(im.width*k)),h),0 if k>=1 else Image.BOX)
    if dim<1: a=np.array(im).astype(float); a[...,:3]*=dim; im=Image.fromarray(a.astype(np.uint8))
    cv.alpha_composite(Image.new('RGBA',cv.size)) ; t=Image.new('RGBA',(cv.width+800,cv.height+800)); t.paste(im,(400+x-im.width//2,400+y-im.height//2)); cv.alpha_composite(t.crop((400,400,400+cv.width,400+cv.height)))
def hero(iid,k=None):
    im=Image.open(W+cat[iid]['sprite'].lstrip('./')).convert('RGBA'); im=im.crop(im.getchannel('A').getbbox())
    # fall back to the native pixel grid so every hero scales by whole numbers
    a=np.array(im)
    if im.width%2==0 and im.height%2==0 and (a[::2,::2]==a[1::2,1::2]).all(): im=im.resize((im.width//2,im.height//2),0)
    k=k or max(1,min(138//im.height,150//im.width)); im=im.resize((im.width*k,im.height*k),0)
    p=Image.new('RGBA',(im.width+8,im.height+8)); p.paste(im,(4,4)); a=np.array(p.getchannel('A'))>90; o=a.copy()
    for dy in range(-3,4):
        for dx in range(-3,4):
            if abs(dx)+abs(dy)<=4: o|=np.roll(np.roll(a,dy,0),dx,1)
    q=np.zeros((*o.shape,4),np.uint8); q[o]=(12,10,20,255); q=Image.fromarray(q); q.alpha_composite(p); return q
# id: (dark, accent, effect layer, hero scale, hero offset)
F={
'azir_sand_soldiers':('#0d2b30','#f5b83d',lambda c:(put(c,fr('vfx_azir_disc_wing_l'),CX-78,CY-6,68,.85),put(c,fr('vfx_azir_disc_wing_r'),CX+78,CY-6,68,.85),put(c,fr('vfx_azir_disc_outer'),CX,CY,166,.8)),None,(0,0)),
'thresh_death_sentence':('#2a1012','#ff7a26',lambda c:(put(c,fr('vfx_thresh_bull',1,4,1),CX,CY-6,160,.72),put(c,fr('vfx_thresh_ring'),CX,CY+52,72,.9)),None,(0,0)),
'yorick_maiden':('#19152f','#ee83c5',lambda c:(put(c,fr('vfx_yorick_ring'),CX,CY,174,.8),put(c,fr('vfx_yorick_maiden',1,40,4),CX-12,CY-4,150)),3,(52,26)),
}
if __name__=='__main__':
    out=W+'assets/covers/'; os.makedirs(out,exist_ok=True)
    for n,(d,a,f,k,(ox,oy)) in F.items():
        b=back(d,a,sum(map(ord,n))); e=Image.new('RGBA',(A,B)); f(e); c=Image.new('RGBA',(A,B)); put(c,hero(n,k),CX+ox,CY+oy)
        flat=b.copy(); flat.alpha_composite(e); flat.alpha_composite(c)
        for l,im in (('bg',b),('fx',e),('hero',c),('flat',flat)): im.resize((A*3,B*3),0).save(f'{out}{n}-{l}.webp',lossless=True,method=6)
        print(n)
    # Home page sprites: animation strips laid out left to right.
    home=W+'assets/home/'; os.makedirs(home,exist_ok=True)
    def strip(name,src,rows,pick,half=False):
        im=Image.open(M+src+'.png').convert('RGBA'); h=im.height//rows; fs=[im.crop((0,i*h,im.width,i*h+h)) for i in pick]
        if half: fs=[f.resize((f.width//2,f.height//2),0) for f in fs]
        w,h=fs[0].size; o=Image.new('RGBA',(w*len(fs),h))
        for i,f in enumerate(fs): o.paste(f,(i*w,0))
        o.save(home+name+'.webp',lossless=True,method=6); print(name,len(fs),w,h)
    strip('maiden','vfx_yorick_maiden',40,range(8),True)
    strip('tree','vfx_yorick_tree',8,[4])
    strip('gate','vfx_yorick_gate',8,[4],True)
    strip('bull','vfx_thresh_bull',4,range(4))
    strip('pillar','vfx_thresh_pillar',3,range(3))
    strip('soldier','vfx_azir_soldier',24,range(6))
    d=Image.new('RGBA',(300,140)); put(d,fr('vfx_azir_disc_wing_l'),82,62); put(d,fr('vfx_azir_disc_wing_r'),218,62); put(d,fr('vfx_azir_disc_outer'),150,70); put(d,fr('vfx_azir_disc_inner'),150,70)
    d.save(home+'disc.webp',lossless=True,method=6)
