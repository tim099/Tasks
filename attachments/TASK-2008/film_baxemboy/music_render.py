# python -X utf8 render.py <曲 id> <輸出.wav> [只留哪些樂器,…] ：用遊戲那三支 js 離線錄一遍
import sys,os,base64,wave,numpy as np
from playwright.sync_api import sync_playwright
W='D:/Unity/Blocksail-wt/summit-eastmusic/world/'; tid,out=sys.argv[1:3]; only=sys.argv[3].split(',') if len(sys.argv)>3 else None
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True); g=b.new_page(); g.goto('about:blank'); g.evaluate('window.clamp=(x,a,b)=>Math.min(b,Math.max(a,x));window.AC=null')
    for f in ('hmusic','hchamber','hmusic_east'): g.add_script_tag(path=W+f+'.js')
    s=g.evaluate('''async([id,only,A0,A1])=>{const tn=tuneById(id),E=tuneEvents(tn),spb=60/tn.Q,ev=only?E.ev.filter(e=>only.includes(e[4])):E.ev,N=Math.ceil((E.len*spb+5)*48000),o=new Float32Array(N*2),S=6,T=7,J=[];
      for(let a=0;a<E.len*spb;a+=S)if(a>=A0&&a<A1)J.push(a);
      const one=async a=>{const ac=new OfflineAudioContext(2,(S+T)*48000,48000);for(const e of ev){const t=e[0]*spb;if(t>=a&&t<a+S)bgmNote(ac,ac.destination,e[4],440*Math.pow(2,(e[2]-69)/12),t-a+0.05,Math.max(.05,e[1]*spb-.02),e[5]*(tn.vol||1));}
        const r=await ac.startRendering();for(let c=0;c<2;c++){const x=r.getChannelData(c),k0=Math.round(a*48000);for(let i=0;i<x.length&&k0+i<N;i++)o[(k0+i)*2+c]+=x[i];}};
      await Promise.all([0,1,2].map(async()=>{while(J.length)await one(J.shift())}));
      const u=new Uint8Array(o.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)}''',[tid,only,*map(float,(os.environ.get('WIN') or '0,999').split(','))]); b.close()
x=np.frombuffer(base64.b64decode(s),'<f4').reshape(-1,2)
# A 加權 RMS
X=np.fft.rfft(x[:,0]); f=np.fft.rfftfreq(len(x),1/48000); A=12194**2*f**4/((f**2+20.6**2)*np.sqrt((f**2+107.7**2)*(f**2+737.9**2))*(f**2+12194**2))*1.2589
y=np.fft.irfft(X*A,len(x)); rms=lambda v:20*np.log10(np.sqrt((v**2).mean())+1e-9)
secs=[round(float(rms(y[i*48000:(i+4)*48000])),1) for i in range(0,len(x)//48000-4,4)]
print(tid,only or '','峰',round(float(abs(x).max()),3),'A-RMS',round(float(rms(y)),1),secs if not only else '')
w=wave.open(out,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(48000); w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes()); w.close()
