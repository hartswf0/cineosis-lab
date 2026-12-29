exec(open('/tmp/claude-0/s/267548595198/scratchpad/ad/film.py').read())
def T0(n,i):return i/info(n)[0]
TURN=[1102,856,1085,1178,1224,1221,972,1220,1198,1229,607,125,1065,1101,272,1236,1074,1083,22,791,552,1222,1073,474,279,461,16,348,864,1214,733]
IDX={}
for y,n,j,h in json.load(open(S+'ad/pick.json'))[1]:IDX[n]=j

def steady(n,i,need=20):
    q=np.load(S+f'ad/lm/{n}.npy');ok=np.isfinite(q[:,0,0]);e=q[:,[468,473]].mean(1);j=np.r_[0,np.linalg.norm(np.diff(e,axis=0),axis=1)];h=np.linalg.norm(q[:,152]-e,axis=1);ok&=~(np.nan_to_num(j)>h*.25);best=None
    for a in sorted(range(len(q)-need),key=lambda a:abs(a-i)):
        if ok[a:a+need].all():return a
    return i
IDX={n:steady(n,j) for n,j in IDX.items() if os.path.exists(S+f'ad/lm/{n}.npy') and len(np.load(S+f'ad/lm/{n}.npy'))>25}
FEX=(960,415);FH=430
def first_turn():
    n=TURN[0];M,_=pinned(n,IDX[n],FH,*FEX);return float(np.hypot(M[0,0],M[0,1])),np.linalg.solve(M[:,:2],np.array([W/2,H/2])-M[:,2])
FALL=Fall([
 Shot(1240,0,T0(1240,157),'eye',at=(.5,.47),sc=1.1,cut=.95,tail=195,lift=1.55),
 Shot(356,4,.3,wipe='clock',tail=-60,spin=-40),
 Shot(509,7,1.,tail=150,spin=60),
 Shot(1176,10,4.,cut=1.0,tail=20,spin=-90,at=(.45,.5)),
 Shot(937,12,3.4,tail=200,spin=30),
 Shot(1028,14,.1,tail=-20,spin=-30,at=(.5,.42)),
 Shot(690,16,.3,tail=170,spin=40,at=(.43,.45),sc=1.16),
 Shot(920,18,.05,'fix',cut=(145,113,113),tail=-40,spin=-60),
 Shot(776,19.5,4.,tail=160,spin=90),
 Shot(1063,21,1.5,tail=10,spin=-40,at=(.42,.5)),
 Shot(607,23,T0(607,0),'mouth',stop=.95,at=(.5,.5),tail=190),
 Shot(1064,24.5,T0(1064,8),'mouth',stop=.75,tail=-10,spin=25),
 Shot(1241,25.75,T0(1241,61),'mouth',tail=160,spin=-25,stop=.2),
 Shot(1229,26.75,T0(1229,78),'mouth',stop=.7,tail=20,spin=25),
 Shot(TURN[0],28,T0(TURN[0],IDX[TURN[0]]),'none',arrive=first_turn(),spin=-20)],28)
# ---- one head, many people. Beats 28-36
def cues(b0,plan):
    o=[];b=b0
    for n,d in plan:
        for _ in range(n):o.append(b);b+=d
    return o
ON=cues(28,[(2,1),(4,.5),(8,.25),(14,.125)])      # 30 heads, each half as long as before
ON=[round(x*15)/15 for x in ON];HEADS=TURN[:len(ON)-1]+[TURN[-1]]
def eyes_at(b):
    k=max(i for i,o in enumerate(ON) if o<=b+1e-6);n=HEADS[k];i=int(np.clip(IDX[n]+(b-ON[k])*.5*info(n)[0],0,len(lm(n))-1));return pinned(n,i,FH,*FEX)[1],k
def specs(img,E,w=11,f=1.):
    a,b=E;d=np.linalg.norm(b-a);r=d*.40;t=np.linspace(0,2*np.pi,70);L=a+np.stack([-np.cos(t),-np.sin(t)*1.0],1)*r;Rr=b+np.stack([-np.cos(t),-np.sin(t)],1)*r;h=np.linspace(0,np.pi,30)
    x=np.linspace(0,1,40)[:,None];inl=np.hstack([lerp(-40,a[0]-r,x),a[1]+np.sin(x*np.pi)*-46]);u=(a[0]+r,a[1]);v=(b[0]-r,b[1]);top=a+np.stack([-np.cos(h),-np.sin(h)],1)*r;br=np.stack([lerp(u[0],v[0],(1-np.cos(h))/2),lerp(u[1],v[1],(1-np.cos(h))/2)-np.sin(h)*r*.22],1);t2=b+np.stack([-np.cos(h),-np.sin(h)],1)*r;out=np.hstack([lerp(b[0]+r,W+40,x),b[1]-np.sin(x*np.pi)*46])
    return stroke(img,part(np.vstack([inl,L,top,br,Rr,t2,out]),f),w)
def turn(b):
    k=max(i for i,o in enumerate(ON) if o<=b+1e-6);n0=HEADS[0];i0=int(np.clip(IDX[n0]+(min(b,31)-28)*.5*info(n0)[0],0,len(lm(n0))-1));img=warp(*padded(lit(n0,i0),pinned(n0,i0,FH,*FEX)[0]))
    for j in range(max(0,k-13),k+1):
        n=HEADS[j];fps,G=clip(n);e=min(b,ON[min(j+3,len(ON)-1)]+.1);i=int(np.clip(IDX[n]+(e-ON[j])*.5*fps,0,min(len(G),len(lm(n)))-1));img=place(img,lit(n,i),pinned(n,i,FH,*FEX)[0],j>0)
    k_=np.clip(96/max(1,img[::8,::8].mean()),.55,1.7);img=cv2.convertScaleAbs(img,alpha=float(k_**sm((b-28)/2)))   # even brightness, so the fast part does not flash
    E=np.mean([eyes_at(max(28,b-d/15))[0] for d in(0,.5,1,1.5)],0);return specs(img,E,11,sm((b-28)/1.2))

# ---- three reels of a face. Beats 36-40, then the pilot holds until 44
LOCK=219;REEL=[[22,1166,552,1083,493,LOCK],[791,1222,299,13,1240,894,LOCK],[1110,1064,1101,1219,279,272,1236,LOCK]]
STEP=[[36,36.5,37,37.5,38,38.5],[36,36.25,36.75,37.25,37.75,38.25,39],[36,36.5,36.75,37,37.5,38,38.5,39.5]]
CX0,CX1=500,1420;BY=[(36,446),(460,612),(626,1044)];SFH=560;SEX=(960,320)
def full(n,b,on,fh=SFH,e=SEX):
    fps,G=clip(n);i=int(np.clip(IDX[n]+(b-on)*.5*fps,0,min(len(G),len(lm(n)))-1));return warp(lit(n,i),pinned(n,i,fh,*e)[0]),pinned(n,i,fh,*e)[1]
PIL0=38.5;IDX[LOCK]=8
def reels(b):
    img=np.full((H,W,3),255,np.uint8);c=sm((b-39.62)/.3)     # the gaps close when all three agree
    for r,(ns,st,(y0,y1)) in enumerate(zip(REEL,STEP,BY)):
        k=max(i for i,s_ in enumerate(st) if s_<=b+1e-6);d=np.clip((b-st[k])/.22,0,1);d=1-(1-d)**3;w=CX1-CX0;sg=1 if r%2 else -1
        y0=int(lerp(y0,[36,453,619][r],c));y1=int(lerp(y1,[453,619,1044][r],c))
        a=full(ns[k],b,PIL0 if ns[k]==LOCK else st[k])[0][y0:y1,CX0:CX1];o=int(round(w*(1-d)))
        if o and k:
            p=full(ns[k-1],b,st[k-1])[0][y0:y1,CX0:CX1];row=np.full_like(a,255)
            if sg>0:row[:,:w-o]=a[:,o:] if 0 else a[:,:w-o];row=np.hstack([p[:,w-o:],np.full((y1-y0,0,3),255,np.uint8),a[:,:w-o]]) if 0 else np.hstack([p[:,w-o:],a[:,:w-o]])
            else:row=np.hstack([a[:,o:],p[:,:o]])
        else:row=a
        img[y0:y1,CX0:CX1]=row
    for j,y in enumerate((453,619)):   # the line, holding the reels apart, then pulled out
        a_=sm((b-36)/.6);z_=sm((b-39.3-.1*j)/.45);x=np.linspace(lerp(-40,W+40,z_),lerp(-40,W+40,a_),60);q=np.stack([x,y+np.sin(x/W*np.pi*2+j*np.pi)*46*np.clip(np.abs(x-W/2)/460-1,0,1)],1)
        if z_<1:img=stroke(img,q if j==0 else q,12,shadow=False)
    return img
MW,MH=96,72;TW1=20.
def tilepos():
    q=lms(1240)[FI(56)];a=TG(q[473][None])[0];return a
def TG(p):  # where the woman's face sits in the finished picture, in cells
    return (p-np.array([152,126]))*TGS+np.array([MW/2,MH/2])
TGS=MW/214.
def FI(b):return int(np.clip(76+(b-44)*.5*30*.9,0,215))
tone=lambda t:np.clip(6+215*np.clip((t-22)/88.,0,1)**1.25,6,221)
@functools.lru_cache(1)
def grid():
    T=np.memmap(S+'ad/tiles.u8',np.uint8,'r',shape=(1382,8,120,160,3));p=S+'ad/grid.npz'
    if os.path.exists(p):z=np.load(p);return T,z['A'],z['m'],z['P']
    m=np.array([[T[n,j,::6,::6].mean() for j in range(8)] for n in range(1382)]);sd=np.array([T[n,0,::6,::6].std() for n in range(1382)]);rng=np.random.default_rng(4);L=target(FI(54));Yr=json.load(open(S+'game/site/films.json'))['films'];ok=np.array([n for n in np.flatnonzero((m[:,0]>18)&(sd>14)) if not Yr[n][1] or int(Yr[n][1])<1992 and n not in(472,535,365,103,411,196,229,754,404,1093)]);order=ok[np.argsort(m[ok].mean(1))];A=np.zeros((MH,MW),int);use=np.zeros(1382)
    q=np.argsort(L.ravel()+rng.normal(0,5,L.size));  # dark films where she is dark, bright where she is bright; everyone gets used
    pos=np.linspace(0,len(order)-1,len(q));
    for r_,c in enumerate(q):A.flat[c]=order[int(np.clip(pos[r_]+rng.normal(0,18),0,len(order)-1))]
    for y in range(MH):
        for x in range(1,MW):
            if A[y,x]==A[y,x-1]:A[y,x]=order[rng.integers(len(order))]
    np.savez(p,A=A,m=m,P=rng.integers(0,8,(MH,MW)));return T,A,m,np.load(p)['P']
@functools.lru_cache(40)
def target(i):
    g=cv2.cvtColor(clip(1240)[1][i],cv2.COLOR_BGR2GRAY);M=np.array([[TGS,0,MW/2-152*TGS],[0,TGS,MH/2-126*TGS]]);k=4;M2=M*k;t=cv2.warpAffine(cv2.GaussianBlur(g,(0,0),.6),M2,(MW*k,MH*k),flags=cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE);t=cv2.resize(t,(MW,MH),interpolation=cv2.INTER_AREA).astype(np.float32);return tone(t)
def zoomw(b):
    u=np.clip((b-44)/7.6,0,1);p=1-(1-u)**2.8;return np.exp(lerp(np.log(1920.),np.log(TW1),p)+3.2*np.clip((b-52.1)/1.9,0,1)**2.4)
def mosaic(b,tw=None):
    T,A,m,P=grid();tw=tw or zoomw(b);th=tw*.75;I=np.floor(tilepos()).astype(int);ct=I+.5;V=TW1/tw;c=ct+(np.array([MW/2,MH/2])-ct)*(V-TW1/1920)/(1-TW1/1920);x0,y0=W/2-c[0]*tw,H/2-c[1]*th;img=np.zeros((H,W,3),np.uint8);L=target(FI(b));f=sm((np.log(1920)-np.log(tw))/3.2);tick=int((b-44)*.5*8)
    for y in range(max(0,int(-y0//th)),min(MH,int((H-y0)//th)+1)):
        for x in range(max(0,int(-x0//tw)),min(MW,int((W-x0)//tw)+1)):
            X0,X1,Y0,Y1=[int(round(v)) for v in(x0+x*tw,x0+(x+1)*tw,y0+y*th,y0+(y+1)*th)]
            if X1<=0 or Y1<=0 or X0>=W or Y0>=H:continue
            if (x,y)==tuple(I):
                g=lit(LOCK,int(np.clip(IDX[LOCK]+(b-PIL0)*.5*info(LOCK)[0],0,110)));mu=100.;h,w=g.shape[:2]
            else:
                n=A[y,x];j=(tick+P[y,x])%8;g=T[n,j];mu=m[n,j];h,w=120,160
            k=(L[y,x]+3)/(mu+3);k=lerp(1,np.clip(k,.12,2.6),f);vx0,vy0,vx1,vy1=max(X0,0),max(Y0,0),min(X1,W),min(Y1,H);Mx=np.array([[(X1-X0)/w,0,X0-vx0],[0,(Y1-Y0)/h,Y0-vy0]],float);sx=(X1-X0)/w
            t=cv2.warpAffine(np.ascontiguousarray(g),Mx,(vx1-vx0,vy1-vy0),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE) if sx>.7 else cv2.resize(np.ascontiguousarray(g),(X1-X0,Y1-Y0),interpolation=cv2.INTER_AREA)[vy0-Y0:vy1-Y0,vx0-X0:vx1-X0]
            img[vy0:vy1,vx0:vx1]=cv2.convertScaleAbs(t,alpha=float(k),beta=float(f*L[y,x]*.10))
    if f>.3:   # her own light and shade, finer than a tile
        i=FI(b);g=cv2.cvtColor(clip(1240)[1][i],cv2.COLOR_BGR2GRAY);s=TGS*tw;sy=TGS*th;M2=np.array([[s,0,x0+tw*(MW/2-152*TGS)],[0,sy*tw/th*.75/.75 if 0 else TGS*th,y0+th*(MH/2-126*TGS)]],float);fine=tone(warp(cv2.GaussianBlur(g,(0,0),.7),M2).astype(np.float32));q=cv2.warpAffine(L,np.array([[tw,0,x0+tw/2-.5],[0,th,y0+th/2-.5]],float),(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE);k=np.clip((fine+14)/(q+14),.45,1.8);img=np.clip(img*(1+(k-1)*sm((f-.3)/.5))[...,None],0,255).astype(np.uint8)
    return img
def pil_rect(b):
    """the pilot's film: from the locked face to a full tile"""
    n=LOCK;fps,G=clip(n);i=int(np.clip(IDX[n]+(b-PIL0)*.5*fps,0,110));A=pinned(n,i,SFH,*SEX)[0];h,w=G[0].shape[:2];B=np.array([[1920/w,0,0],[0,1440/h,-180]],float);t=sm((b-40)/3.6);M=A*(1-t)+B*t;g=warp(lit(n,i),M);x0,x1,y0,y1=[int(round(lerp(a,c,t))) for a,c in((CX0,0),(CX1,W),(36,-180),(1044,1260))];img=np.full((H,W,3),255,np.uint8);y0,y1=max(y0,0),min(y1,H);img[y0:y1,x0:x1]=g[y0:y1,x0:x1];return img

# ---- words, name, finish
FT='/usr/share/fonts/opentype/inter/InterDisplay-'
@functools.lru_cache(8)
def word(t,size,wt='SemiBold',track=-.02):
    f=ImageFont.truetype(FT+wt+'.otf',size);x=0;pos=[]
    for i,c in enumerate(t):pos.append(x);x+=f.getlength(t[i:i+2])-f.getlength(t[i+1:i+2])+track*size if i+1<len(t) else f.getlength(c)
    im=Image.new('L',(int(x)+20,int(size*1.4)));d=ImageDraw.Draw(im)
    for c,p_ in zip(t,pos):d.text((10+p_,int(size*.1)),c,255,font=f)
    return np.array(im).astype(np.float32)/255
def put(img,a,x,y,col,al=1.):
    h,w=a.shape;x,y=int(x),int(y);r_=img[y:y+h,x:x+w];m=(a[:r_.shape[0],:r_.shape[1]]*al)[...,None];r_[:]=(r_*(1-m)+np.array(col,np.float32)*m).astype(np.uint8)
LOGO=np.array([[4,17],[9,4],[12,26],[22,9]],float)   # the game's own squiggle: M4 17c5-13 8 9 18-8
def bez(P,t):t=t[:,None];return (1-t)**3*P[0]+3*(1-t)**2*t*P[1]+3*(1-t)*t*t*P[2]+t**3*P[3]
def name(b):
    img=np.full((H,W,3),255,np.uint8);u=(b-54);k=17.;P=bez(LOGO,np.linspace(0,1,90));P=(P-np.array([13,13]))*k+np.array([W/2,350]);tail=np.linspace(0,1,40)[:,None];st=np.array([-60,760.]);c=P[0]+np.array([-150,390.]) ;e=(1-tail)**2*st+2*tail*(1-tail)*c+tail**2*P[0];L=np.vstack([e,P[1:]])
    head=1-(1-np.clip(u/1.5,0,1))**3;q=part(L,head);keep=sm((u-.7)/.9);n0=int(len(e)*keep);q=q[min(n0,len(q)-2):];img=stroke(img,q,58,shadow=False)
    a=word('Thread Count',150);o=sm((u-1)/.4);put(img,a,W/2-a.shape[1]/2,560+18*(1-o),(10,10,10),o);a=word('874 old films. One line.',66,'Medium',-.012);o=sm((u-1.8)/.35);put(img,a,W/2-a.shape[1]/2,768,(40,40,40),o);return img
def geo2(b):
    tw=zoomw(b);th=tw*.75;ct=np.floor(tilepos())+.5;V=TW1/tw;c=ct+(np.array([MW/2,MH/2])-ct)*(V-TW1/1920)/(1-TW1/1920);return tw,np.array([W/2-c[0]*tw,H/2-c[1]*th])
def loop(img,b):
    """the line comes back for her eye, and we go in again"""
    if b<=50.7:return img
    tw,o=geo2(b);q=lms(1240)[FI(b)];c=o+TG(q[473][None])[0]*np.array([tw,tw*.75]);R=np.linalg.norm(q[474:478]-q[473],axis=1).mean()*TGS*tw*2.1;op=sm((b-52.5)/1.0)
    if op>0:cv2.circle(img,tuple(int(v*16) for v in c),int(R*op*16),(255,255,255),-1,cv2.LINE_AA,4)
    a=np.linspace(-np.pi/2,1.5*np.pi,120);ring=c+R*np.stack([np.cos(a),np.sin(a)],1);t=np.linspace(0,1,50)[:,None];e=np.array([-80,ring[0][1]+120]);cc=np.array([c[0]-420,ring[0][1]-6]);w_=(1-t)**2*e+2*t*(1-t)*cc+t*t*ring[0];return stroke(img,part(np.vstack([w_,ring[1:]]),sm((b-50.7)/1.5)),lerp(13,36,sm(np.log(R/90)/2.4)))
def titled(img,b):
    if b<3.1:
        a=word('Look closer.',132);o=sm((b-.1)/.4)*(1-sm((b-2.3)/.35));put(img,a,120,H-270,(255,255,255),o)
    return img
def scene(b):
    if b<28:
        return titled(FALL.at(b),b)
    if b<36:return turn(b)
    if b<40:return reels(b)
    if b<44:return pil_rect(b)
    if b<54:return loop(mosaic(b),b)
    return name(b)
yy,xx=np.mgrid[:H,:W].astype(np.float32);VIG=(1-.20*np.clip((((xx-W/2)/(W/2))**2+((yy-H/2)/(H/2))**2)/2,0,1)**1.4)[...,None]
def finish(img,b,i):
    f=img.astype(np.float32);k=1. if b<36 else .5 if b<54 else 0
    if 36<=b<44 or b>=54:white=img.min(2)>250
    if b<36:f*=VIG
    bl=cv2.GaussianBlur(f,(0,0),2.2);f=f+(f-bl)*.35*k
    r_=np.random.default_rng(1000+i);g=cv2.resize(r_.normal(0,1,(H*2//3,W*2//3)).astype(np.float32),(W,H),interpolation=cv2.INTER_LINEAR);y=f.mean(2);amp=(4+11*np.clip(y/255*(1-y/255)*4,0,1))*k;f+=(g*amp)[...,None];o=np.clip(f,0,255).astype(np.uint8)
    if 36<=b<44 or b>=54:o[white]=img[white]
    return o
def frame(i):
    b=i/15.;n=1
    if b<28:v=FALL.speed(b);n=5 if v>1.6 else 3 if v>.8 else 1
    elif 44<=b<50:n=3 if b<47.5 else 2
    elif 52.6<b<54:n=4
    if n==1:return finish(scene(b),b,i)
    a=0
    if b<28:
        for j in range(n):a=a+FALL.at(min(max(0,b+(j/n-.5+.5/n)*.55/15),27.999),False).astype(np.float32)
        return finish(titled(FALL.line((a/n).astype(np.uint8),b),b),b,i)
    if 52.6<b<54:
        for j in range(n):a=a+mosaic(min(b+(j/n-.375)*.55/15,53.999)).astype(np.float32)
        return finish(loop((a/n).astype(np.uint8),b),b,i)
    for j in range(n):a=a+scene(min(b+(j/n-.5+.5/n)*.55/15,44-1e-3 if b<44 else 99) if b!=44 else 44+j/n*.03).astype(np.float32)
    return finish((a/n).astype(np.uint8),b,i)
