# python splice.py <輸出資料夾> <影片.mp4[:起:迄]> …：把幾段素材照秒數接成一段（旁邊要有同名 .f32）
import av,sys,os,numpy as np
out,*S=sys.argv[1:]; os.makedirs(f'out/{out}',exist_ok=True); o=av.open(f'out/{out}/{out}.mp4','w'); v=None; k=0; A=[]
for q in S:
    F,*T=q.split('@'); i=av.open(F); s=i.streams.video[0]; s.thread_type='AUTO'; R=s.average_rate; a,b=(float(x) for x in T[0].split('-')) if T else (0,1e9); n0,n1=round(a*R),round(b*R); c=0
    if v is None: v=o.add_stream('h264_nvenc',rate=R,options={'preset':'p5','rc':'vbr','cq':'15'}); v.width,v.height,v.pix_fmt=s.width,s.height,'yuv420p'
    for n,f in enumerate(i.decode(video=0)):
        if n>=n1: break
        if n<n0 or (n==0): continue            # 每段素材的第 0 格是殘影，用下一格補
        for _ in range(2 if n==1 and n0==0 else 1):
            g=f.reformat(format='yuv420p'); g.pts=k; g.time_base=1/R; k+=1; c+=1; [o.mux(p) for p in v.encode(g)]
    x=np.fromfile(F[:-3]+'f32',np.float32).reshape(2,-1); j=round(a*48000); L=round(c/float(R)*48000); x=x[:,j:j+L]; x=np.pad(x,((0,0),(0,L-x.shape[1]))); e=np.ones(L,np.float32); e[:480]=np.linspace(0,1,480); e[-480:]=np.linspace(1,0,480); A.append(x*e); print(F[-28:],c,'格')
[o.mux(p) for p in v.encode(None)]; o.close(); np.concatenate(A,1).astype(np.float32).tofile(f'out/{out}/{out}.f32'); print('共',k)
