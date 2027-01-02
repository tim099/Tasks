# qa.py <段> <輸出>：丟掉第一格黑畫面，1080p60、30 MB 以下試看檔
import av,sys,numpy as np
from fractions import Fraction
n0,out=sys.argv[1:3]; i=av.open(f'out/{n0}/{n0}.mp4'); o=av.open(out,'w',options={'movflags':'+faststart'})
v=o.add_stream('h264_nvenc',rate=60,options={'preset':'p6','rc':'vbr','cq':'26','maxrate':'12M','bufsize':'20M'}); v.bit_rate=10_000_000; v.width,v.height,v.pix_fmt=1920,1080,'yuv420p'
a=o.add_stream('aac',rate=48000,layout='stereo'); a.bit_rate=160000; k=0
for n,f in enumerate(i.decode(video=0)):
    for _ in range(0 if n==0 else 2 if n==1 else 1):
        g=f.reformat(format='yuv420p'); g.pts=k; g.time_base=Fraction(1,60); k+=1; [o.mux(p) for p in v.encode(g)]
[o.mux(p) for p in v.encode(None)]
p=np.fromfile(f'out/{n0}/{n0}.f32',np.float32).reshape(2,-1)[:,:k*800]
for j in range(0,p.shape[1],1024):
    b=av.AudioFrame.from_ndarray(np.ascontiguousarray(p[:,j:j+1024]),format='fltp',layout='stereo'); b.sample_rate=48000; b.pts=j; [o.mux(x) for x in a.encode(b)]
[o.mux(x) for x in a.encode(None)]; o.close(); print(k)
