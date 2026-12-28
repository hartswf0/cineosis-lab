"""Motion vectors and local changes through time, independent of the directed search."""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
import cv2 as cv,numpy as np,json,time
from pathlib import Path
cv.setNumThreads(1)
base=Path(__file__).resolve().parent
def scan(g):
 # spatial flow on successive 1/6s cells. Separate peripheral translation from centre.
 sm=np.empty((len(g),48,64),'u1')
 for j,q in enumerate(g):sm[j]=cv.resize(q,(64,48),interpolation=cv.INTER_AREA)
 x=np.arange(64)-31.5;y=np.arange(48)-23.5;xx,yy=np.meshgrid(x,y)
 r2=xx*xx+yy*yy
 edge=(abs(xx)>24)|(abs(yy)>18);inside=(abs(xx)<19)&(abs(yy)<15)
 a=np.zeros((len(sm),12),'f')
 a[:,0]=sm.mean((1,2))/255;a[:,1]=sm.std((1,2))/100
 a[:,2]=sm[:,inside].mean(1)/255
 d=np.abs(np.diff(sm.astype('f'),axis=0))
 a[1:,3]=d.mean((1,2))/60
 den=r2[inside].sum()
 for j in range(1,len(sm)):
  v=cv.calcOpticalFlowFarneback(sm[j-1],sm[j],None,.5,2,11,2,5,1.1,0)
  e=v[edge];drift=e.mean(0);m=v[inside]-drift
  dx=m[:,0];dy=m[:,1]
  a[j,4:6]=drift;a[j,6:8]=m.mean(0)
  a[j,8]=(xx[inside]@dy-yy[inside]@dx)/den*16
  a[j,9]=(xx[inside]@dx+yy[inside]@dy)/den*16
  a[j,10]=np.mean(np.abs(e-drift));a[j,11]=np.mean(np.abs(m))
 a[0,3:]=a[1,3:]
 return a
