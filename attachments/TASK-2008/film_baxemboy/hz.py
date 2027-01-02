# python hz.py <mp4> [起格]：鏡頭跳動（切換以外）＋海天線細黑線
import av,sys,numpy as np
st=int(sys.argv[2]) if len(sys.argv)>2 else 0; J=[];prev=None;bad=[];n=0
for n,f in enumerate(av.open(sys.argv[1]).decode(video=0)):
    s=f.reformat(320,180,'gray').to_ndarray().astype(int)
    if prev is not None: J.append((round(float(abs(s-prev).mean()),1),n))
    prev=s
    if n>=st:
        a=f.to_ndarray(format='gray').astype(int); p=np.median(a,1); y=int(np.argmax(p[5:700]-p[13:708]))+9
        b=a[max(0,y-10):y+12]; d=(b[2:-2]<b[:-4]-12)&(b[2:-2]<b[4:]-4); c=np.cumsum(np.pad(d,((0,0),(1,0))),1); r=(c[:,26:]-c[:,:-26])>=26
        if r.any(): bad.append(n)
J.sort(reverse=True); print('格',n+1,'最大變動',J[:12],'海天線黑線格',len(bad),bad[:8])
