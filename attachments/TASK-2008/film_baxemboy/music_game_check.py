# 遊戲裡實測：開北線尾戰役 ⇒ 放〈北線尾〉；打完／換沒有明鄭的戰役 ⇒ 不放。只回靜態檔，不碰存檔
import os,sys,time,threading
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from urllib.parse import unquote
from playwright.sync_api import sync_playwright
W=['D:/Unity/Blocksail-wt/summit-eastmusic','D:/Unity/Blocksail']; t0=time.time()
def log(*a): print(round(time.time()-t0,1),*a,flush=True)
class H(SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def translate_path(s,p):
        r=unquote(p.split('?')[0].split('#')[0]).lstrip('/'); return next((f for f in (os.path.join(w,r) for w in W) if os.path.isfile(f)),W[0]+'/none')
    def log_message(s,*a): pass
    def do_POST(s): s.rfile.read(int(s.headers.get('Content-Length') or 0)); s.send_response(404); s.send_header('Content-Length','0'); s.end_headers()
class T(ThreadingHTTPServer): request_queue_size=256; daemon_threads=True; handle_error=lambda *a:None; allow_reuse_address=False
srv=T(('127.0.0.1',0),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=False,args=['--use-angle=d3d11','--ignore-gpu-blocklist','--mute-audio','--autoplay-policy=no-user-gesture-required','--window-position=-2400,0'])
    g=b.new_page(viewport={'width':960,'height':540}); g.on('pageerror',lambda e:log('PERR',str(e)[:200])); g.on('console',lambda m:log('CON',m.text[:200]) if m.type=='error' and '404' not in m.text else None)
    g.goto(f'http://127.0.0.1:{srv.server_port}/hglobe.html?campaign=1',wait_until='commit')
    g.wait_for_function('()=>window.BSW?.instance?.ids?.length&&window.BSW.hbgm&&window.BS_SHIPS_CFG?.records',timeout=90000); g.wait_for_timeout(4000); log('頁面好了',g.evaluate('()=>BSW.instance.all().map(c=>c.id)'))
    L='''id=>{document.querySelector('#campaignPage')?.close?.();const I=BSW.instance;const c=I.preset(id);window.__e=null;window.__run=I.launch(c,BS_SHIPS_CFG.records,{hint(){},finish(r){window.__done=r},error(e){window.__e=String(e)}})}'''
    st='()=>({...BSW.hbgm.state(),p:BSW.scenario?.p?.flags||null,err:window.__e,running:RUNNING,uses:BGM?[...new Set(tuneEvents(BGM.tn).ev.slice(0,BGM.k).map(e=>e[4]))]:null})'
    for id in sys.argv[1:] or ['baxemboy_zheng','strait']:
        g.evaluate(L,id); log('開',id)
        g.wait_for_function('()=>window.__e||BSW.scenario&&!BSW.scenario.parked&&BSW.hbattle.foes().length',timeout=120000); g.keyboard.press('Shift')
        for k in range(3): g.wait_for_timeout(5000); log(g.evaluate(st))
        g.screenshot(path=f'game_{id}.jpg',type='jpeg',quality=80); g.evaluate('()=>__run.close()'); g.wait_for_timeout(1500)
    b.close()
os._exit(0)
