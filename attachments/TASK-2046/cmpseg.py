# 新舊兩次錄影：畫面差（每 1 秒一格，0–255 平均差）與聲音差
import av,sys,numpy as np
from concurrent.futures import ProcessPoolExecutor
def fr(p):
    o=[]
    with av.open(p) as c:
        c.streams.video[0].thread_type='AUTO'
        for i,f in enumerate(c.decode(video=0)):
            if i%60==30: o.append(f.reformat(480,270,'gray').to_ndarray().astype(np.int16))
    return o
def job(s):
    a,b=fr(f'prev/{s}/{s}.mp4'),fr(f'out/{s}/{s}.mp4'); d=[round(float(abs(x-y).mean()),1) for x,y in zip(a,b)]
    A,B=(np.fromfile(f'{k}/{s}/{s}.f32',np.float32).reshape(2,-1) for k in('prev','out')); n=min(A.shape[1],B.shape[1])//4800*4800
    e=lambda x:20*np.log10(np.sqrt((x[:,:n].reshape(2,-1,4800)**2).mean((0,2)))+1e-6); p,q=e(A),e(B)
    return f'{s:9} 畫面差 {d}\n          最大聲 {p.max():.1f} ⇒ {q.max():.1f} dB，中位 {np.median(p):.1f} ⇒ {np.median(q):.1f}'
if __name__=='__main__':
    with ProcessPoolExecutor(4) as x: [print(r) for r in x.map(job,sys.argv[1:])]
