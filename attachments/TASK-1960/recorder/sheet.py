import sys,os
from PIL import Image,ImageDraw
P=os.path.dirname(os.path.abspath(__file__)); n=sys.argv[1]; col=int(sys.argv[2]) if len(sys.argv)>2 else 3
a,b=(float(sys.argv[3]),float(sys.argv[4])) if len(sys.argv)>4 else (0,1e9); d=f'{P}/out/{n}'
f=[x for x in sorted(os.listdir(d)) if x.endswith('.jpg') and a<=float(x[:-4])<=b]; step=max(1,-(-len(f)//(col*5))); f=f[::step]; w=1600//col; h=w*9//16
C=Image.new('RGB',(w*col,h*-(-len(f)//col)))
for i,x in enumerate(f):
    m=Image.open(f'{d}/{x}').resize((w,h)); ImageDraw.Draw(m).text((6,4),x[:-4],fill='yellow'); C.paste(m,(i%col*w,i//col*h))
C.save(f'{P}/sheet_{n}.jpg',quality=88); print(len(f),C.size)
