# film.py <版本> <輸出.mp4> [段,段]：乾淨畫面 ＋ 字幕層 ＋ 旁白 ＋ 配樂 ⇒ 成片與 .srt。換語言只跑這支，不重錄遊戲
import av,cv2,json,os,sys,threading,time,wave,shutil
import numpy as np
from fractions import Fraction
from concurrent.futures import ProcessPoolExecutor
P=os.path.dirname(os.path.abspath(__file__)); SR=48000
def layer(ver,segs,durs,fps,HH=1080):
    from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
    from urllib.parse import unquote,urlparse,parse_qs
    from playwright.sync_api import sync_playwright
    D=f'{P}/film/layer/{ver}'; shutil.rmtree(D,ignore_errors=True); [os.makedirs(f'{D}/{s}') for s in segs]; same={s:[] for s in segs}; done=threading.Event(); err=[]
    class H(SimpleHTTPRequestHandler):
        protocol_version='HTTP/1.1'
        def translate_path(s,p): r=unquote(p.split('?')[0]).lstrip('/'); return f'{P}/lines.json' if r=='lines.json' else f'{P}/web/{r}'
        def log_message(s,*a): pass
        def do_POST(s):
            u=urlparse(s.path); b=s.rfile.read(int(s.headers.get('Content-Length') or 0)); q={k:v[0] for k,v in parse_qs(u.query).items()}
            if u.path=='/layer': open(f"{D}/{q['seg']}/{int(q['k']):05}.png",'wb').write(b)
            elif u.path=='/same': same[q['seg']].append(int(q['k']))
            elif u.path=='/log':
                m=b.decode(); print(m,flush=True); m.startswith('ERR') and err.append(m)
            elif u.path=='/done': done.set()
            s.send_response(200); s.send_header('Content-Length','0'); s.end_headers()
    class T(ThreadingHTTPServer): request_queue_size=256; daemon_threads=True; allow_reuse_address=False
    srv=T(('127.0.0.1',0),H); threading.Thread(target=srv.serve_forever,daemon=True).start(); t=time.time()
    with sync_playwright() as p:
        b=p.chromium.launch(channel='chrome'); g=b.new_page(); g.on('pageerror',lambda e:err.append(str(e)))
        g.goto(f'http://127.0.0.1:{srv.server_port}/layer.html?v={ver}&fps={fps}&segs={",".join(segs)}&'+'&'.join(f'dur_{s}={durs[s]}' for s in segs)+f"&h={HH}")
        while not done.is_set() and time.time()-t<400 and not err: g.wait_for_timeout(100)
        b.close()
    srv.shutdown()
    if err or not done.is_set(): raise SystemExit('字幕層失敗 '+str(err))
    json.dump(same,open(f'{D}/same.json','w'))
def yuva(path):
    m=cv2.imread(path,cv2.IMREAD_UNCHANGED); a=m[:,:,3]; ys=np.flatnonzero(a.any(1)); xs=np.flatnonzero(a.any(0))
    if not len(ys): return None
    y0,y1=ys[0]&~1,(ys[-1]+2)&~1; x0,x1=xs[0]&~1,(xs[-1]+2)&~1; m=m[y0:y1,x0:x1].astype(np.float32); a=m[:,:,3]/255; B,G,R=m[:,:,0],m[:,:,1],m[:,:,2]
    Y=.2126*R+.7152*G+.0722*B; U=(B-Y)/1.8556; V=(R-Y)/1.5748; Y=16+Y*219/255; U=128+U*224/255; V=128+V*224/255      # BT.709、有限範圍
    h=lambda z:cv2.resize(z,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA); a2=h(a); s=np.maximum(a2,1e-4)
    return y0,y1,x0,x1,Y*a,1-a,h(U*a),h(V*a),1-a2
def seg_job(j):
    ver,s,out,lim=j; D=f'{P}/film/layer/{ver}'; same=set(json.load(open(f'{D}/same.json'))[s]); i=av.open(f'{P}/out/{s}/{s}.mp4'); st=i.streams.video[0]; st.thread_type='AUTO'; fps=round(float(st.average_rate)); o=av.open(out,'w')
    v=o.add_stream('h264_nvenc',rate=fps,options={'preset':'p6','tune':'hq','rc':'vbr','cq':'21','maxrate':'28M','bufsize':'40M','profile':'high'}); v.bit_rate=20_000_000; v.width,v.height,v.pix_fmt=st.width,st.height,'yuv420p'; cc=v.codec_context; cc.color_range=1; cc.color_primaries=cc.color_trc=cc.colorspace=1; n=0; L=None; R=av.video.reformatter.VideoReformatter(); hit=0
    def frames():                                                                                                   # 第 0 格是上一幕的殘影（錄的時候鏡頭剛換好、天氣還沒畫進去）⇒ 用第 1 格頂替
        k=0
        for f in i.decode(st):
            k+=1
            if k==2: yield f
            if k>1: yield f
    for f in frames():
        if n>=lim: break
        f=R.reformat(f,format='yuv420p',src_colorspace='ITU709',dst_colorspace='ITU709',src_color_range='JPEG' if f.color_range==2 else 'MPEG',dst_color_range='MPEG'); p=f'{D}/{s}/{n:05}.png'
        if os.path.exists(p): L=yuva(p)
        elif n not in same: L=None
        if L:
            hit+=1; y0,y1,x0,x1,Y,A,U,V,A2=L; a=f.to_ndarray(); h,w=st.height,st.width; q=a[y0:y1,x0:x1]; q[:]=np.clip(q*A+Y+.5,0,255)
            for k,C in ((0,U),(1,V)): pl=a[h+k*h//4:h+(k+1)*h//4].reshape(h//2,w//2); q=pl[y0//2:y1//2,x0//2:x1//2]; q[:]=np.clip(q*A2+C+.5,0,255)
            f=av.VideoFrame.from_ndarray(a,format='yuv420p')
        f.color_range=1; f.colorspace=1; f.pts=n; f.time_base=Fraction(1,fps); n+=1; [o.mux(x) for x in v.encode(f)]
    [o.mux(x) for x in v.encode(None)]; o.close(); return s,n,hit
def db(x): return 20*np.log10(np.sqrt((x**2).mean())+1e-9)
def env(x,w): n=x.shape[1]; e=np.sqrt(np.add.reduceat((x**2).mean(0),np.arange(0,n,w))/w); return np.convolve(np.pad(e,2,'edge'),[.1,.2,.4,.2,.1],'valid').repeat(w)[:n]
def sound(J,C,ver,segs,marks,N):
    A=[]
    for s in segs:
        a=np.fromfile(f'{P}/out/{s}/{s}.f32',np.float32).reshape(2,-1)[:,:round(C.get('trim',{}).get(s,1e6)*SR)]*10**(C['gain'].get(s,0)/20); n=int(SR*.03); r=np.linspace(0,1,n); a[:,:n]*=r; a[:,-n:]*=r[::-1]; A.append(a)
    g=np.concatenate(A,1); assert g.shape[1]==N,(g.shape,N); g*=10**((-19-db(g))/20); m=np.zeros_like(g); d=np.zeros_like(g)
    for q in C['music']:
        if q['seg'] not in marks: continue
        b=np.fromfile(f"{P}/out/music_{q['id']}.f32",np.float32).reshape(2,-1); at=max(0,int((marks[q['seg']]+q.get('at',0))*SR)); n=min(int(q['len']*SR),N-at); i=(np.arange(n)+int(q.get('from',.1)*SR))%b.shape[1]
        x=b[:,i]*10**((q['db']-db(b[:,:SR*30]))/20); e=np.ones(n); f=int(q['fin']*SR); h=int(q['fout']*SR); e[:f]*=np.linspace(0,1,f); e[-h:]*=np.linspace(1,0,h); m[:,at:at+n]+=x*e
    say=J['versions'][ver].get('say'); cues=[]
    if say:
        T=json.load(open(f'{P}/film/say/{say}/len.json'))
        for l in J['lines']:
            if l['id'] not in T or l['seg'] not in marks: continue
            k=T[l['id']]; w=wave.open(f"{P}/film/say/{say}/{l['id']}.wav"); y=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768; sr=w.getframerate(); y=y[int(max(0,k['start']-.02)*sr):int((k['end']+.05)*sr)]
            y=np.interp(np.arange(int(len(y)*SR/sr))*sr/SR,np.arange(len(y)),y).astype(np.float32); y*=10**((-15.5-db(y[abs(y)>.01]))/20); at=int((marks[l['seg']]+l['t0']+.08)*SR); y=y[:N-at]; d[:,at:at+len(y)]+=y; cues.append((l['id'],at/SR,(at+len(y))/SR))
    talk=np.clip(env(d,SR//50)/.05,0,1); w=int(SR*.12); c=np.cumsum(np.pad(talk,(w,w),'edge')); talk=((c[2*w:]-c[:-2*w])/(2*w))[:N]; talk=np.clip(talk*1.6,0,1)
    m*=1/(1+np.clip(env(g,SR//10)/.18,0,1.5)*.6); bed=(g*10**(-9*talk/20)+m*10**(-7*talk/20))
    more=np.zeros(N)                                                                                                # 旁白至少比底高 9 dB：不夠的那幾句底再退（最多 8 dB）
    for i,a,b in cues: q=slice(int(a*SR),int(b*SR)); more[max(0,q.start-SR//10):q.stop]=np.clip(9-(db(d[:,q])-db(bed[:,q])),0,8)
    c=np.cumsum(np.pad(more,(w,w),'edge')); bed*=10**(-((c[2*w:]-c[:-2*w])/(2*w))[:N]/20)
    x=bed+d; k0=10**((-15-db(x))/20); x*=k0; lim=.84; a=abs(x); k=lim*.75; x=np.where(a<=k,x,np.sign(x)*(k+(lim-k)*np.tanh((a-k)/(lim-k)))).astype(np.float32)
    for i,a,b in cues: q=slice(int(a*SR),int(b*SR)); print(f'  {i:8}{a:6.2f}–{b:5.2f} 旁白 {db(d[:,q]*k0):6.1f} 底 {db(bed[:,q]*k0):6.1f} 差 {db(d[:,q])-db(bed[:,q]):5.1f}')
    print('音軌',round(db(x),1),'峰值',round(float(abs(x).max()),2)); return x
def srt(J,ver,marks,out):
    f=lambda t:'%02d:%02d:%02d,%03d'%(t//3600,t//60%60,t%60,round(t%1*1000)%1000)
    for lang in ('zh-Hans','zh-Hant','en'):
        L=[(marks[l['seg']]+l['t0'],marks[l['seg']]+l['t1'],l['text'][lang]) for l in J['lines'] if l['seg'] in marks and l['style'].get('kind')!='logo']
        open(f'{out[:-4]}.{lang}.srt','w',encoding='utf-8').write('\n'.join(f'{i}\n{f(a)} --> {f(b)}\n{t}\n' for i,(a,b,t) in enumerate(L,1)))
if __name__=='__main__':
    ver,OUT=sys.argv[1:3]; J=json.load(open(P+'/lines.json',encoding='utf-8')); C=json.load(open(P+'/cut.json',encoding='utf-8')); only=[a for a in sys.argv[3:] if a[0]!='-']; segs=[s for s in C['segs'] if not only or s in only[0].split(',')]; t=time.time()
    n={}; marks={}; k=0
    for s in segs: c=av.open(f'{P}/out/{s}/{s}.mp4').streams.video[0]; n[s]=c.frames if s not in C.get('trim',{}) else round(C['trim'][s]*round(float(c.average_rate))); fps=round(float(c.average_rate)); marks[s]=k/fps; k+=n[s]
    fast='--sound' in sys.argv                                                                                      # --sound：畫面用上次的，只重混聲音
    if not fast: layer(ver,segs,{s:n[s]/fps for s in segs},fps,c.height)
    print('字幕層',round(time.time()-t,1),'秒'); os.makedirs(f'{P}/film/parts',exist_ok=True)
    with ProcessPoolExecutor(3) as ex:
        F=ex.map(seg_job,[(ver,s,f'{P}/film/parts/{ver}_{s}.mp4',n[s]) for s in segs]) if not fast else (); x=sound(J,C,ver,segs,marks,round(k/fps*SR))
        for s,c,h in F: assert c==n[s],(s,c,n[s]); print(s,c,'格，有字',h)
    I=[av.open(f'{P}/film/parts/{ver}_{s}.mp4') for s in segs]; assert len({bytes(i.streams.video[0].codec_context.extradata) for i in I})==1
    o=av.open(OUT,'w',options={'movflags':'+faststart'}); v=o.add_stream_from_template(I[0].streams.video[0]); au=o.add_stream('aac',rate=SR); au.bit_rate=256000; au.layout='stereo'; c=0; ai=0; N=x.shape[1]; TB=Fraction(1,90000)
    def audio(upto):
        global ai
        while ai<min(upto,N): f=av.AudioFrame.from_ndarray(np.ascontiguousarray(x[:,ai:ai+1024]),format='fltp',layout='stereo'); f.sample_rate=SR; f.pts=ai; f.time_base=Fraction(1,SR); [o.mux(p) for p in au.encode(f)]; ai+=1024
    for i,s in zip(I,segs):
        m=0; d0=None
        for p in i.demux(video=0):
            if p.size==0: continue
            a,b=float(p.pts*p.time_base)*fps,float(p.dts*p.time_base)*fps; p.stream=v; p.time_base=TB; p.pts=int(round((c+round(a))*90000/fps)); p.dts=int(round((c+round(b))*90000/fps)); p.duration=90000//fps; o.mux(p); m+=1; audio(int((c+m)/fps*SR))
        c+=n[s]
    audio(N); [o.mux(p) for p in au.encode(None)]; o.close(); srt(J,ver,marks,OUT); print('完成',c,'格',round(c/fps,2),'秒',round(os.path.getsize(OUT)/1e6,1),'MB，用了',round(time.time()-t,1),'秒')
