import sys,glob
from PIL import Image
d,*T=sys.argv[1:]; L=sorted(glob.glob(f'out/{d}/0*.jpg')); q=lambda t:min(L,key=lambda x:abs(float(x[-9:-4])-t)); n=(len(T)+2)//3
s=Image.new('RGB',(1800,338*n))
for i,t in enumerate(T): s.paste(Image.open(q(float(t))).convert('RGB').resize((600,337)),(i%3*600,i//3*338))
s.save('z2.jpg',quality=88)
