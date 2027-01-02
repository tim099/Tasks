import sys,os,threading,time
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from urllib.parse import unquote,urlparse,parse_qs
from playwright.sync_api import sync_playwright
P=os.path.dirname(os.path.abspath(__file__)); MAIN='D:/Unity/Blocksail'; BASE=os.environ.get('WT') or 'D:/Unity/Blocksail-wt/summit-film'; NAME=sys.argv[1]; QS=sys.argv[2]; LIM=float(sys.argv[3]) if len(sys.argv)>3 else 600
OUT=f'{P}/out/{NAME}'; os.makedirs(OUT,exist_ok=True); [os.remove(f'{OUT}/{f}') for f in os.listdir(OUT) if f.endswith('.jpg')]
done=threading.Event(); t0=time.time(); LOG=open(f'{P}/lab_{NAME}.txt','w',encoding='utf-8')
def log(*a): s=' '.join(str(x) for x in (round(time.time()-t0,1),)+a); print(s,flush=True); LOG.write(s+'\n'); LOG.flush()
class H(SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def translate_path(self,p):
        r=unquote(p.split('?')[0].split('#')[0]).lstrip('/'); a=os.path.join(P,'web',r); return a if os.path.isfile(a) else next((w for w in (os.path.join(BASE,r),os.path.join('D:/Unity/Blocksail',r)) if os.path.isfile(w)),os.path.join(MAIN,r))
    def log_message(self,*a): pass
    def end_headers(self):
        if '/trailer/' in self.path or 'promo.html' in self.path: self.send_header('Cache-Control','no-store')
        super().end_headers()
    def do_GET(self):
        r=unquote(self.path.split('?')[0]).lstrip('/')
        if r=='world/hsea.js':                                         # 只在錄影時：霧的濃淡、能見度、厚度由分鏡逐格給
            h=open(BASE+'/world/hsea.js',encoding='utf-8').read()
            for x,y in (("fog:fog?1:0,ws:(storm","fog:p.fogAt??(fog?1:0),ws:(storm"),("C.fog += (fog - C.fog) * ef;","C.fog += (fog - C.fog) * (BSW.scenario&&BSW.scenario.p.fogAt!=null?1:ef);"),("SET.fogVis)), fogH","(BSW.scenario&&BSW.scenario.p.fogVis)||SET.fogVis)), fogH"),("Math.max(0.01, SET.fogThick), fw)","Math.max(0.01, (BSW.scenario&&BSW.scenario.p.fogThick)||SET.fogThick), fw)")):
                assert h.count(x)==1,x; h=h.replace(x,y)
            d=h.encode(); self.send_response(200); self.send_header('Content-Type','text/javascript; charset=utf-8'); self.send_header('Content-Length',str(len(d))); self.end_headers(); self.wfile.write(d); return
        if r=='world/hcrew.js':                                        # 只在錄影時：艙內鏡頭（__near 0.25）不畫中彈閃紅
            h=open(BASE+'/world/hcrew.js',encoding='utf-8').read(); x='var flash = Math.max('; assert h.count(x)==1
            d=h.replace(x,'if (window.__near === 0.25 && s === 0 && px * px + py * py + pz * pz < 4.4) continue; var flash = window.__near ? 0 : Math.max(').encode(); self.send_response(200); self.send_header('Content-Type','text/javascript; charset=utf-8'); self.send_header('Content-Length',str(len(d))); self.end_headers(); self.wfile.write(d); return
        if r=='world/hgun.js':                                         # 只在錄影時：彈孔放大 HOLE 倍、彈重 SHOT 倍（小砲在遠處咬不進船板），戰損在畫面上看得出來（兩邊的砲都一樣）
            h=open(BASE+'/world/hgun.js',encoding='utf-8').read(); x='+GS.hole || 1, GS.big'; w='+GS.shot || 10.9, RELOAD'; assert h.count(x)==1 and h.count(w)==1; h=h.replace(w,'(+GS.shot || 10.9) * '+(os.environ.get('SHOT') or '4')+', RELOAD')
            d=h.replace(x,'(+GS.hole || 1) * '+(os.environ.get('HOLE') or '1.8')+', GS.big').encode(); self.send_response(200); self.send_header('Content-Type','text/javascript; charset=utf-8'); self.send_header('Cache-Control','no-store'); self.send_header('Content-Length',str(len(d))); self.end_headers(); self.wfile.write(d); return
        if r!='hglobe.html': return super().do_GET()
        h=open(BASE+'/hglobe.html',encoding='utf-8').read(); k='function simSet(J) {'; assert h.count(k)==1
        h=h.replace('var near = Math.max(5, Math.min(cam.dist, ','var near = window.__near || Math.max(5, Math.min(cam.dist, '); assert h.count('window.__near ||')==2; q='var lift = eyeLift(eye, ex, probe);'; assert h.count(q)==1; h=h.replace(q,'var lift = window.__near ? null : eyeLift(eye, ex, probe);')   # 艙內鏡頭：近裁切、抬高都放開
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
    b=p.chromium.launch_persistent_context(f'{P}/prof_'+(os.environ.get('PROF') or NAME),viewport={'width':1280,'height':720},channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding'])
    pg=b.new_page(); pg.on('pageerror',lambda e:log('PERR',str(e)[:300])); pg.on('console',lambda m:log('CON',m.text[:200]) if m.type=='error' and '404' not in m.text else None)
    pg.goto(f'http://127.0.0.1:{port}/promo.html?lab=1&{QS}',wait_until='commit'); L=f'{P}/lab/{NAME}'; os.makedirs(L,exist_ok=True); [os.remove(f'{L}/{f}') for f in os.listdir(L)]
    pg.wait_for_function('()=>window.__s||window.__err',timeout=170000); log('READY',pg.evaluate('()=>window.__err||window.__s.info()')); log('SEA',pg.evaluate('async()=>{if(window.__s.ready)await window.__s.ready();return Math.round(performance.now()/1000)}')); open(f'{L}/ready','w').close()
    while time.time()-t0<LIM and not os.path.exists(f'{L}/quit'):
        for f in sorted(os.listdir(L)):
            if not f.endswith('.js'): continue
            try: r=pg.evaluate('async()=>{const s=window.__s,V=s.V,B=s.B0,E=Trailer;'+open(f'{L}/{f}',encoding='utf-8').read()+'}')
            except Exception as e: r='ERR '+str(e)[:600]
            os.remove(f'{L}/{f}'); n=f[:-3]
            if n.startswith('p'): pg.wait_for_timeout(350); pg.screenshot(path=f'{L}/{n}.jpg',type='jpeg',quality=85)
            if n.startswith('b') and isinstance(r,dict):
                t1=time.time(); st=[]
                for k in range(int(r['n'])):
                    while time.time()-t1<k*r['ms']/1000: pg.wait_for_timeout(15)
                    pg.screenshot(path=f'{L}/{n}_{k:02d}.jpg',type='jpeg',quality=85)
                    st.append(pg.evaluate('ids=>ids.map(i=>__s.T.at(i).concat(__s.ship(i).c.slice(0,2).map(Math.round)))',r['ids']))
                r['st']=st
            import json; open(f'{L}/{n}.out','w',encoding='utf-8').write(json.dumps(r,ensure_ascii=False))
        pg.wait_for_timeout(100)
    b.close()
os._exit(0)
