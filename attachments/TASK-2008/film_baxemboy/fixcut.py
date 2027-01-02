# python fixcut.py <段> <輸出段> 格:幾格 …：剪接點頭幾格鏡頭還沒到位 ⇒ 用下一張正確的畫面補（長度、聲音不變）
import av,sys,os,shutil
a,b,*S=sys.argv[1:]; B={int(x.split(':')[0])+j for x in S for j in range(int(x.split(':')[1]))}; os.makedirs(f'out/{b}',exist_ok=True)
i=av.open(f'out/{a}/{a}.mp4'); s=i.streams.video[0]; s.thread_type='AUTO'; R=s.average_rate; o=av.open(f'out/{b}/{b}.mp4','w'); v=o.add_stream('h264_nvenc',rate=R,options={'preset':'p5','rc':'vbr','cq':'15'}); v.width,v.height,v.pix_fmt=s.width,s.height,'yuv420p'; k=w=0
for n,f in enumerate(i.decode(video=0)):
    w+=1
    if n in B: continue
    for _ in range(w): g=f.reformat(format='yuv420p'); g.pts=k; g.time_base=1/R; k+=1; [o.mux(p) for p in v.encode(g)]
    w=0
[o.mux(p) for p in v.encode(None)]; o.close(); shutil.copy(f'out/{a}/{a}.f32',f'out/{b}/{b}.f32'); print('共',k)
