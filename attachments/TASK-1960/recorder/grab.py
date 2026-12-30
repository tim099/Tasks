import av,sys
from PIL import Image
o=sys.argv[1]; L=[a.rsplit('@',1) for a in sys.argv[2:]]; C=Image.new('RGB',(1600,450*-(-len(L)//2)))
for i,(f,t) in enumerate(L):
    c=av.open(f); st=c.streams.video[0]; t=float(t); c.seek(int(max(0,t-.5)/st.time_base),stream=st)
    for x in c.decode(st):
        if x.time>=t-.001: C.paste(x.to_image().resize((800,450),1),(i%2*800,i//2*450)); break
C.save(o,quality=90)
