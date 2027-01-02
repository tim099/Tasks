# python join.py <輸出資料夾> <段a> <段b> …：把分開錄的幾鏡接成一段（畫面高碼率、聲音原樣接）
import av,sys,os,glob,numpy as np
out,*S=sys.argv[1:]; os.makedirs(f'out/{out}'); o=av.open(f'out/{out}/{out}.mp4','w'); v=None; k=0; A=[]
for n0 in S:
    F=glob.glob(f'out/{n0}/*.mp4')[0]; i=av.open(F); s=i.streams.video[0]; R=s.average_rate; c=0
    if v is None: v=o.add_stream('h264_nvenc',rate=R,options={'preset':'p6','rc':'vbr','cq':'15'}); v.width,v.height,v.pix_fmt=s.width,s.height,'yuv420p'
    for n,f in enumerate(i.decode(video=0)):
        if n==0: continue                     # 第 0 格是上一鏡殘留，用第 1 格補
        for _ in range(2 if n==1 else 1):
            g=f.reformat(format='yuv420p'); g.pts=k; g.time_base=1/R; k+=1; c+=1; [o.mux(p) for p in v.encode(g)]
    L=int(c/float(R)*48000); q=np.fromfile(F[:-3]+'f32',np.float32).reshape(2,-1)[:,:L]; q=np.pad(q,((0,0),(0,L-q.shape[1]))); e=np.ones(L,np.float32); e[:240]=np.linspace(0,1,240); e[-240:]=np.linspace(1,0,240); A.append(q*e)
[o.mux(p) for p in v.encode(None)]; o.close(); np.concatenate(A,1).astype(np.float32).tofile(f'out/{out}/{out}.f32'); print('接好',k,'格')
