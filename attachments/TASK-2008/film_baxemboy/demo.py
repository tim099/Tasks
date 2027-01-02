# demo.py <輸出> <wav=標籤>… ：每款一段，第一段畫面＋海聲＋旁白，左上角標名字
import av,sys,wave,numpy as np
from fractions import Fraction
from PIL import Image,ImageDraw,ImageFont
F='../film4/out/dawn/dawn'; W,H=1280,720
base=[]; ci=av.open(F+'.mp4'); ci.streams.video[0].thread_type='AUTO'
for n,f in enumerate(ci.decode(video=0)):
    if n>=24 and n%2==0: base.append(f.reformat(W,H,'yuv420p').to_ndarray())
sea=np.fromfile(F+'.f32',np.float32).reshape(2,-1)
o=av.open(sys.argv[1],'w',options={'movflags':'+faststart'}); v=o.add_stream('h264_nvenc',rate=30,options={'preset':'p6','rc':'vbr','cq':'30','maxrate':'3M','bufsize':'6M'}); v.bit_rate=1_200_000; v.width,v.height,v.pix_fmt=W,H,'yuv420p'
a=o.add_stream('aac',rate=48000,layout='stereo'); a.bit_rate=160000; A=[]; k=0
big=ImageFont.truetype('C:/Windows/Fonts/msjhbd.ttc',44)
for arg in sys.argv[2:]:
    p,label=arg.split('=',1); w=wave.open(p); r=w.getframerate(); x=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768
    if w.getnchannels()==2: x=x.reshape(-1,2).mean(1)
    x=np.interp(np.arange(0,len(x)/r,1/48000)*r,np.arange(len(x)),x); act=x[np.abs(x)>.02]; x*=.11/np.sqrt((act**2).mean()); x=np.tanh(x*1.0)   # 每款響度拉齊
    secs=len(x)/48000+2.2; N=int(secs*30); seg=np.zeros((2,N*1600),np.float32); L=sea.shape[1]; idx=np.arange(seg.shape[1])%(2*L-2); idx=np.where(idx<L,idx,2*L-2-idx); seg+=sea[:,idx]*.9
    s=int(1.1*48000); e=min(s+len(x),seg.shape[1]); seg[:,s:e]+=x[:e-s]; A.append(seg); print(label,round(len(x)/48000,1),'秒')
    la=Image.new('L',(W,120),128); ImageDraw.Draw(la).text((36,30),label,font=big,fill=235,stroke_width=4,stroke_fill=16); la=np.asarray(la); mk=la!=128
    for i in range(N):
        im=base[min(i*len(base)//N,len(base)-1)].copy(); im[:120][mk]=la[mk]
        g=av.VideoFrame.from_ndarray(im,format='yuv420p'); g.pts=k; g.time_base=Fraction(1,30); k+=1; [o.mux(q) for q in v.encode(g)]
[o.mux(q) for q in v.encode(None)]; P=np.concatenate(A,1); print('峰值',abs(P).max())
for j in range(0,P.shape[1],1024):
    b=av.AudioFrame.from_ndarray(np.ascontiguousarray(P[:,j:j+1024]),format='fltp',layout='stereo'); b.sample_rate=48000; b.pts=j; [o.mux(q) for q in a.encode(b)]
[o.mux(q) for q in a.encode(None)]; o.close()
