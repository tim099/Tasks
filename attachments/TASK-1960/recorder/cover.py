# cover.py <影片> <秒> <輸出>：取一格做封面（1920×1080）
import av,sys,glob
from PIL import Image,ImageDraw,ImageFont,ImageFilter
v,t,o=sys.argv[1],float(sys.argv[2]),sys.argv[3]; c=av.open(v); im=None
for f in c.decode(video=0):
    if f.time>=t: im=f.to_image(); break
im=im.resize((1920,1080),Image.LANCZOS).convert('RGB'); F=sorted(glob.glob('C:/Windows/Fonts/NotoSerif'+('TC' if len(sys.argv)>4 else 'SC')+'*'))[-1]
def font(n):
    x=ImageFont.truetype(F,n)
    try: x.set_variation_by_axes([900])
    except Exception: pass
    return x
sh=Image.new('L',im.size,0); d=ImageDraw.Draw(sh); a,b=font(190),font(74); T,S=('接舷戰 × 縱火船','這艘船，生來就是要炸掉的') if len(sys.argv)>4 else ('接舷战 × 纵火船','这艘船，生来就是要炸掉的')
d.text((960,820),T,font=a,fill=255,anchor='mm',stroke_width=14); d.text((960,985),S,font=b,fill=255,anchor='mm',stroke_width=10)
im.paste((10,6,2),(0,0),sh.filter(ImageFilter.GaussianBlur(14)).point(lambda x:min(255,int(x*1.3))))
d=ImageDraw.Draw(im); d.text((960,820),T,font=a,fill=(255,214,120),anchor='mm',stroke_width=5,stroke_fill=(60,26,6)); d.text((960,985),S,font=b,fill=(255,250,238),anchor='mm',stroke_width=3,stroke_fill=(40,20,8))
im.save(o); print(im.size)
