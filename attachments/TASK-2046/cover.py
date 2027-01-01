# cover3.py <影片> <秒> <輸出> [tc]：取一格做封面（1920×1080），字放下方海面
import av,sys,glob
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageEnhance
v,t,o=sys.argv[1],float(sys.argv[2]),sys.argv[3]; tc=len(sys.argv)>4; c=av.open(v)
for f in c.decode(video=0):
    if f.time>=t: im=f.to_image(); break
im=im.resize((1920,1080),Image.LANCZOS).convert('RGB').point(lambda x:min(255,int(255*(x/255)**.78*1.06))); im=ImageEnhance.Color(im).enhance(1.2)
F=sorted(glob.glob('C:/Windows/Fonts/NotoSerif'+('TC' if tc else 'SC')+'*'))[-1]
def font(n):
    x=ImageFont.truetype(F,n)
    try: x.set_variation_by_axes([900])
    except Exception: pass
    return x
R=[((960,845),('這道浪，比船還高' if tc else '这道浪，比船还高'),196,(255,214,120)),((960,1000),('微風 → 颱風 → 瘋狗浪' if tc else '微风 → 台风 → 疯狗浪'),80,(255,250,238))]
sh=Image.new('L',im.size,0); d=ImageDraw.Draw(sh); [d.text(p,s,anchor='mm',font=font(n),fill=255,stroke_width=n//14) for p,s,n,_ in R]
im.paste((4,8,14),(0,0),sh.filter(ImageFilter.GaussianBlur(16)).point(lambda x:min(255,int(x*1.3))))
d=ImageDraw.Draw(im); [d.text(p,s,anchor='mm',font=font(n),fill=k,stroke_width=max(3,n//40),stroke_fill=(50,22,6)) for p,s,n,k in R]
im.save(o); print(im.size)
