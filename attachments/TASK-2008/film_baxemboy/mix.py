# python -X utf8 mix.py <段> <輸出.mp4> <配樂.wav> <配樂從第幾秒起> [配樂音量 0.55] ：試看版（照原本格率）＋遊戲音效＋配樂
import av,sys,wave,numpy as np
n0,out,mw,off=sys.argv[1:5]; vol=float(sys.argv[5]) if len(sys.argv)>5 else .55
import glob; F=glob.glob(f'out/{n0}/*.mp4')[0]; i=av.open(F); s=i.streams.video[0]; o=av.open(out,'w',options={'movflags':'+faststart'}); R=s.average_rate
v=o.add_stream('h264_nvenc',rate=R,options={'preset':'p6','rc':'vbr','cq':'24'}); v.width,v.height,v.pix_fmt=s.width,s.height,'yuv420p'; a=o.add_stream('aac',rate=48000,layout='stereo'); a.bit_rate=192000; k=0
for n,f in enumerate(i.decode(video=0)):
    if n==0: continue
    for _ in range(2 if n==1 else 1):
        g=f.reformat(format='yuv420p'); g.pts=k; g.time_base=1/R; k+=1; [o.mux(p) for p in v.encode(g)]
[o.mux(p) for p in v.encode(None)]
L=int(k/float(R)*48000); g=np.zeros((2,L),np.float32); q=np.fromfile(F[:-3]+'f32',np.float32).reshape(2,-1)[:,:L]; g[:,:q.shape[1]]=q
w=wave.open(mw); m=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).T.astype(np.float32)/32768; m=m[:,int(float(off)*48000):][:,:L]; m=np.pad(m,((0,0),(0,L-m.shape[1])))
fi,fo=24000,96000; e=np.ones(L,np.float32); e[:fi]=np.linspace(0,1,fi); e[-fo:]=np.linspace(1,0,fo)
# 砲聲大的時候配樂讓一點（0.15 秒平滑的遊戲音量）
h=np.convolve(np.abs(g).max(0)[::48],np.ones(150)/150,'same'); duck=np.interp(np.arange(L),np.arange(len(h))*48,1/(1+2.5*h)).astype(np.float32)
x=g+m*e*vol*duck; x=np.where(abs(x)>.8,np.sign(x)*(.8+.2*np.tanh((abs(x)-.8)/.2)),x).astype(np.float32); r=lambda y:round(float(20*np.log10(np.sqrt((y**2).mean())+1e-9)),1); print('格',k,'遊戲音',r(g),'配樂',r(m*e*vol*duck),'峰',round(float(abs(x).max()),2))
for j in range(0,L,1024):
    b=av.AudioFrame.from_ndarray(np.ascontiguousarray(x[:,j:j+1024]),format='fltp',layout='stereo'); b.sample_rate=48000; b.pts=j; [o.mux(z) for z in a.encode(b)]
[o.mux(z) for z in a.encode(None)]; o.close()
