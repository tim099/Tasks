# 掃畫面最底下：有沒有一段平的、顏色跟天空一樣（浪面在鏡頭前破掉）
import av,sys,numpy as np
from concurrent.futures import ProcessPoolExecutor
def job(a):
    s,d=a; r=[]
    with av.open(f'{d}/{s}/{s}.mp4') as c:
        c.streams.video[0].thread_type='AUTO'
        for i,f in enumerate(c.decode(video=0)):
            if i%3: continue
            x=f.reformat(320,180,'rgb24').to_ndarray().astype(np.int16); sky=np.median(x[2:14].reshape(-1,3),0); b=x[-5:].mean(0)
            k=(abs(b-sky).max(1)<14); run=m=0
            for q in k: run=run+1 if q else 0; m=max(m,run)
            if m>40 and np.ptp(x[-5:][:,k].mean(2))<40: r.append((round(i/60,2),m))
    return s,r
if __name__=='__main__':
    d=sys.argv[1]
    with ProcessPoolExecutor(5) as x:
        for s,r in x.map(job,[(s,d) for s in sys.argv[2:]]): print(s,len(r),r[:6],r[-2:])
