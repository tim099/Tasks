import sys,os,threading,time
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from urllib.parse import unquote,urlparse,parse_qs
from playwright.sync_api import sync_playwright
P=os.path.dirname(os.path.abspath(__file__)); MAIN='D:/Unity/Blocksail'; NAME=sys.argv[1]; QS=sys.argv[2]; LIM=float(sys.argv[3]) if len(sys.argv)>3 else 600
OUT=f'{P}/out/{NAME}'; os.makedirs(OUT,exist_ok=True); [os.remove(f'{OUT}/{f}') for f in os.listdir(OUT) if f.endswith('.jpg')]
done=threading.Event(); t0=time.time(); LOG=open(f'{P}/lab_{NAME}.txt','w',encoding='utf-8')
def log(*a): s=' '.join(str(x) for x in (round(time.time()-t0,1),)+a); print(s,flush=True); LOG.write(s+'\n'); LOG.flush()
class H(SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def translate_path(self,p):
        r=unquote(p.split('?')[0].split('#')[0]).lstrip('/'); a=os.path.join(P,'web',r); return a if os.path.isfile(a) else next((w for w in (os.path.join('D:/Unity/Blocksail-wt/summit-many',r),) if os.path.isfile(w)),os.path.join(MAIN,r))
    def log_message(self,*a): pass
    def do_GET(self):
        r=unquote(self.path.split('?')[0]).lstrip('/')
        if r=='world/hinstance_data.js':
            h=open('D:/Unity/Blocksail-wt/summit-many/world/hinstance_data.js',encoding='utf-8').read(); N=int(os.environ['N'])
            d=(h+";(()=>{const L=BSW.instanceData.campaigns,c=JSON.parse(JSON.stringify(L.find(x=>x.id==='baxemboy_zheng')));c.id='perf';delete c.ai;c.center={lon:119.85,lat:22.9};const N=%d,R=(h,s)=>Array.from({length:N},(_,i)=>({x:s*(150+120*Math.floor(i/10)),y:(i%%10-4.5)*110,h:h,kn:3}));const z=['niaochuan','shao','yunbing','haicang'],d=['graveland','hector','vink','kortenhoef'];c.blue=Array.from({length:N},(_,i)=>'blockyard_'+z[i%%4]);c.red=Array.from({length:N},(_,i)=>'blockyard_'+d[i%%4]);c.formation={blue:R(90,-1),red:R(270,1)};L.push(c)})();"%N).encode()
            self.send_response(200); self.send_header('Content-Type','text/javascript; charset=utf-8'); self.send_header('Content-Length',str(len(d))); self.end_headers(); self.wfile.write(d); return
        if r!='hglobe.html': return super().do_GET()
        h=open('D:/Unity/Blocksail-wt/summit-many/hglobe.html',encoding='utf-8').read(); k='function simSet(J) {'; assert h.count(k)==1
        d=h.replace(k,'window.__simSet=function(J){simSet(J)};window.__clouds=function(v){seaCloudsOff=!v};'+k).encode(); self.send_response(200); self.send_header('Content-Type','text/html; charset=utf-8'); self.send_header('Content-Length',str(len(d))); self.end_headers(); self.wfile.write(d)
    def do_POST(self):
        u=urlparse(self.path); b=self.rfile.read(int(self.headers.get('Content-Length') or 0))
        if u.path=='/log': log(b.decode('utf-8','replace'))
        elif u.path=='/snap': open(f"{OUT}/{float(parse_qs(u.query)['t'][0]):05.1f}.jpg",'wb').write(b)
        elif u.path=='/video': open(f'{OUT}/{NAME}.mp4','wb').write(b); log('video',len(b))
        elif u.path=='/done': done.set()
        self.send_response(200); self.send_header('Content-Length','0'); self.end_headers()
class T(ThreadingHTTPServer): request_queue_size=256; daemon_threads=True; allow_reuse_address=False
srv=T(('127.0.0.1',0),H); port=srv.server_port; threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    prof=f'{P}/profile'
    b=p.chromium.launch_persistent_context(f'{P}/prof_'+(os.environ.get('PROF') or NAME),viewport={'width':1920,'height':1080},channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
    pg=b.new_page(); pg.on('pageerror',lambda e:log('PERR',str(e)[:300])); pg.on('console',lambda m:log('CON',m.text[:200]) if m.type=='error' and '404' not in m.text else None)
    pg.goto(f'http://127.0.0.1:{port}/campaign.html?{QS}',wait_until='commit'); L=f'{P}/lab/{NAME}'; os.makedirs(L,exist_ok=True); [os.remove(f'{L}/{f}') for f in os.listdir(L)]
    pg.wait_for_function('()=>document.getElementById("start")&&!document.getElementById("setup").hidden',timeout=170000); pg.wait_for_timeout(1500); ('story=1' in QS) and pg.evaluate('()=>{const k=document.getElementById("story");k.checked=true;k.onchange()}'); pg.evaluate('()=>{const c=document.getElementById("config");c.requestSubmit?c.requestSubmit():document.getElementById("start").click()}'); pg.wait_for_function('()=>{const f=document.querySelector("#arena iframe");return f&&f.contentWindow.BSW&&f.contentWindow.BSW.encounter&&f.contentWindow.BSW.encounter.current&&f.contentWindow.BSW.encounter.current.rows.length>=12}',timeout=70000); log('READY'); log('SEA 1')
    pg.wait_for_timeout(9000)
    js='''async()=>{const W=document.querySelector("#arena iframe").contentWindow,B=W.BSW,b=B.encounter.current;const t=[],s0=b.seconds;let p=W.performance.now(),e=p+10000;await new Promise(r=>{const f=n=>{t.push(n-p);p=n;n<e?W.requestAnimationFrame(f):r()};W.requestAnimationFrame(f)});t.shift();t.sort((a,b)=>a-b);const sum=t.reduce((a,b)=>a+b,0);return {ships:b.rows.length,fps:+(1000*t.length/sum).toFixed(1),p95ms:+t[Math.floor(t.length*.95)].toFixed(1),max:+t.at(-1).toFixed(0),simPerReal:+((b.seconds-s0)/(sum/1000)).toFixed(2),tier:B.hsimtier.stat.fine+'/'+B.hsimtier.stat.coarse,quality:B.hquality?.get?.().name||'',shots:b.rows.filter(r=>r.lost>0).length,mem:Math.round((W.performance.memory||{}).usedJSHeapSize/1e6)}}'''
    for k in range(2):
        log('PERF',os.environ['N'],pg.evaluate(js)); pg.wait_for_timeout(9000)
    pg.screenshot(path=f"{P}/perf_{os.environ['N']}.jpg",type='jpeg',quality=85); b.close()
os._exit(0)
