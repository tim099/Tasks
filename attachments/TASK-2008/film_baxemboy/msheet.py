# python msheet.py <影片.mp4> 秒 秒 … → z2.jpg（直接從成片抽格）
import av,sys
from PIL import Image
f,*T=sys.argv[1:]; i=av.open(f); R=float(i.streams.video[0].average_rate); W={round(float(t)*R):n for n,t in enumerate(T)}
s=Image.new('RGB',(1800,338*((len(T)+2)//3)))
for k,g in enumerate(i.decode(video=0)):
    if k in W: n=W[k]; s.paste(g.to_image().resize((600,337)),(n%3*600,n//3*338))
s.save('z2.jpg',quality=88)
