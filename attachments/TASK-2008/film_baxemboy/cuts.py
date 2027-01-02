# python cuts.py <影片.mp4> [起 迄]：找每個剪接點，量切過去之後頭幾格的差（殘影＝切完又跳一次）
import av,sys,numpy as np
i=av.open(sys.argv[1]); s=i.streams.video[0]; s.thread_type='AUTO'; p=None; D=[]
for f in i.decode(video=0):
    g=f.reformat(96,54,'gray').to_ndarray().astype(float); D.append(0 if p is None else abs(g-p).mean()); p=g
D=np.array(D)
for n in np.where(D>22)[0]: 
    if n and D[n-1]<22 or n==0: print(n,round(n/60,3),[round(float(x),1) for x in D[n:n+7]])
