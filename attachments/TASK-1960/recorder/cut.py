# 剪接：把各段（無聲 mp4 ＋ 原音 f32）接起來、混配樂、母帶、輸出成片
import av,numpy as np,sys,os,json
from fractions import Fraction
P=os.path.dirname(os.path.abspath(__file__)); SR=48000; J=json.load(open(P+'/cut.json',encoding='utf-8')); OUT=sys.argv[1]; pick=sys.argv[2].split(',') if len(sys.argv)>2 else None
segs=[s for s in J['segs'] if not pick or s in pick]; A=[]; marks={}; t=0
for s in segs:
    a=np.fromfile(f'{P}/out/{s}/{s}.f32',np.float32).reshape(2,-1).copy(); a*=10**(J.get('gain',{}).get(s,0)/20); n=int(SR*.03); r=np.linspace(0,1,n); a[:,:n]*=r; a[:,-n:]*=r[::-1]; marks[s]=t; t+=a.shape[1]/SR; A.append(a)
g=np.concatenate(A,1); N=g.shape[1]
def db(x): return 20*np.log10(np.sqrt((x**2).mean())+1e-9)
print('segs',{k:round(v,2) for k,v in marks.items()},'dur',round(N/SR,2),'game rms',round(db(g),1),'peak',round(float(abs(g).max()),2))
g*=10**((-19-db(g))/20)
m=np.zeros_like(g)
for q in J['music']:
    if q['seg'] not in marks: continue
    b=np.fromfile(f"{P}/out/music_{q['id']}.f32",np.float32).reshape(2,-1); at=int((marks[q['seg']]+q.get('at',0))*SR); n=min(int(q['len']*SR),N-at); 
    if at<0: n+=at; at=0
    i=(np.arange(n)+int(q.get('from',.1)*SR)); i%=b.shape[1]; x=b[:,i]*10**((q.get('db',-20)-db(b[:,:SR*30]))/20); e=np.ones(n); f=int(q.get('fin',.5)*SR); h=int(q.get('fout',1.5)*SR); e[:f]*=np.linspace(0,1,f); e[-h:]*=np.linspace(1,0,h); m[:,at:at+n]+=x*e
# 爆炸、混戰大聲時配樂讓一點
w=SR//10; env=np.sqrt(np.maximum(0,np.convolve(np.add.reduceat((g**2).mean(0),np.arange(0,N,w))/w,[.25,.5,.25],'same')).repeat(w)[:N]); m*=1/(1+np.clip(env/.18,0,1.5)*.6)
x=g+m; x*=10**((-15-db(x))/20); lim=.84; a=abs(x); k=lim*.75; x=np.where(a<=k,x,np.sign(x)*(k+(lim-k)*np.tanh((a-k)/(lim-k)))).astype(np.float32)
print('final rms',round(db(x),1),'peak',round(float(abs(x).max()),2),'per 2s',[round(db(x[:,i:i+2*SR]),1) for i in range(0,N,2*SR)])
v0=av.open(f'{P}/out/{segs[0]}/{segs[0]}.mp4').streams.video[0]; fps=round(float(v0.average_rate)); o=av.open(OUT,'w',options={'movflags':'+faststart'})
v=o.add_stream('libx264',rate=fps,options={'crf':'17','preset':'medium','profile':'high'}); v.width,v.height,v.pix_fmt=v0.width,v0.height,'yuv420p'; v.codec_context.color_primaries=1; v.codec_context.color_trc=1; v.codec_context.colorspace=1; v.thread_count=8
au=o.add_stream('aac',rate=SR); au.bit_rate=256000; au.layout='stereo'; c=0; ai=0
def audio(upto):
    global ai
    while ai<min(upto,N):
        y=x[:,ai:ai+1024]; f=av.AudioFrame.from_ndarray(np.ascontiguousarray(y),format='fltp',layout='stereo'); f.sample_rate=SR; f.pts=ai; f.time_base=Fraction(1,SR); [o.mux(p) for p in au.encode(f)]; ai+=1024
for s in segs:
    i=av.open(f'{P}/out/{s}/{s}.mp4')
    for f in i.decode(video=0): h=f.reformat(format='yuv420p'); h.pts=c; h.time_base=Fraction(1,fps); c+=1; [o.mux(p) for p in v.encode(h)]; audio(int(c/fps*SR))
[o.mux(p) for p in v.encode(None)]; audio(N); [o.mux(p) for p in au.encode(None)]; o.close(); print('frames',c,'sec',round(c/fps,2),'MB',round(os.path.getsize(OUT)/1e6,1))
