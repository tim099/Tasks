# say.py <語言>：合成旁白，量長度；塞不進那一格就加快語速重念
import json,subprocess,sys,wave,os
P=os.path.dirname(os.path.abspath(__file__)); lang=sys.argv[1]; J=json.load(open(P+'/lines.json',encoding='utf-8')); out=f'{P}/film/say/{lang}'; os.makedirs(out,exist_ok=True)
L=[(l,l.get('say',l['text']).get(lang)) for l in J['lines']]; L=[(l,t) for l,t in L if t]; rate={l['id']:J.get('rate',{}).get(lang,4) for l,_ in L}
def go(rows):
    f=f'{out}/batch.json'; json.dump(rows,open(f,'w',encoding='utf-8'),ensure_ascii=False)
    subprocess.run(['uv','run','-q','--no-project','--python','3.11','python','-W','ignore','-X','utf8',os.environ.get('TTS','D:/Unity/Senate/tools/tts/tts.py'),'--root',os.environ['LOCALAPPDATA']+'/Senate/tts','--uv','uv','--op','batch','--input',f,'--out',out],check=True,stdout=subprocess.DEVNULL)
def dur(i):
    import array
    w=wave.open(f'{out}/{i}.wav'); a=array.array('h',w.readframes(w.getnframes())); k=[j for j in range(0,len(a),240) if max(map(abs,a[j:j+240]))>250]; return k[0]/w.getframerate(),(k[-1]+240)/w.getframerate()
v=J['voices'][lang]
for n in range(3):
    go([dict(v,id=l['id'],text=t,**({'rate':'%+d%%'%rate[l['id']]} if v['engine']=='edge' else {})) for l,t in L]); bad=0
    for l,t in L:
        a,b=dur(l['id']); room=l['t1']-l['t0']-.1
        if b-a>room and v['engine']=='edge': rate[l['id']]=min(40,round(((1+rate[l['id']]/100)*(b-a)/room-1)*100)+3); bad+=1
    if not bad: break
r={}
for l,t in L: a,b=dur(l['id']); r[l['id']]=dict(start=round(a,3),end=round(b,3),rate=rate[l['id']]); print(l['id'],round(b-a,2),'/',round(l['t1']-l['t0'],2),rate[l['id']],t)
json.dump(r,open(f'{out}/len.json','w'))
