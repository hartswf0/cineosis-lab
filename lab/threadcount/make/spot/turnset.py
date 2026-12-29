import pickle,json,numpy as np,cv2,os,glob
S='/tmp/claude-0/s/267548595198/scratchpad/';OK=[1228,856,1085,1178,125,972,607,1198,1220,1065,540,1134,859,346,1102,1063,474,791,299,1241,1219,1101,782,28,272,22,552,348,142,1236,1083,1223,1074,1222,1064,853,836,857,1073,1240,493,145,25,977,1214,881,16,733,461,104,13,1211,1239,894]
F=json.load(open(S+'game/site/films.json'))['films'];who={}
i=0
for f in F:
    for _ in f[4]:who[i]=f[0],f[1];i+=1
O=S+'game/site/turn';os.makedirs(O,exist_ok=True);[os.remove(p) for p in glob.glob(O+'/*')];J=[]
for n,i,a,b,ch,y,o,fh,g in pickle.load(open(S+'ad/people.pkl','rb')):
    if n==219:print('219',who[n])
    if n not in OK:continue
    h,w=g.shape[:2];a,b,ch=map(np.array,(a,b,ch));e=(a+b)/2;x0,y0=np.clip([e[0]-3.4*fh,e[1]-1.5*fh],0,None).astype(int);x1,y1=int(min(w,e[0]+3.4*fh)),int(min(h,e[1]+2.4*fh));p=g[y0:y1,x0:x1]
    f=g[int(max(0,e[1]-.6*fh)):int(ch[1]),int(max(0,e[0]-.6*fh)):int(e[0]+.6*fh)];p=cv2.convertScaleAbs(p,alpha=float(np.clip(122/max(f.mean(),1),.62,2.2)));k=min(1,480/p.shape[0]);p=cv2.resize(p,None,fx=k,fy=k,interpolation=cv2.INTER_AREA);H=p.shape[0]
    cv2.imwrite(f'{O}/{n}.webp',p,[cv2.IMWRITE_WEBP_QUALITY,74]);r=lambda v,q:[round(float((v[0]-x0)*k/H),4),round(float((v[1]-y0)*k/H),4)];J.append([n,*r(a,0),*r(b,0),round(float(fh*k/H),4),round(p.shape[1]/H,4)])
    print(n,who[n],end='; ')
json.dump(J,open(O+'/turn.json','w'),separators=(',',':'));print(len(J),sum(os.path.getsize(p) for p in glob.glob(O+'/*'))//1024,'KB')
