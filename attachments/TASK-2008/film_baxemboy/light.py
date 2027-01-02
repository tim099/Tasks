# python light.py <來源.mp4> <輸出.mp4> [Mbps 8]：試看版，碼率壓低、檔頭放前面（點開就能播）
import av,sys
i=av.open(sys.argv[1]); M=float(sys.argv[3]) if len(sys.argv)>3 else 8; s=i.streams.video[0]; a=i.streams.audio[0]; o=av.open(sys.argv[2],'w',options={'movflags':'+faststart'})
v=o.add_stream('h264_nvenc',rate=s.average_rate,options={'preset':'p7','rc':'vbr','maxrate':str(int(M*1.5e6)),'bufsize':str(int(M*2e6)),'g':'60'}); v.bit_rate=int(M*1e6); v.width,v.height,v.pix_fmt=s.width,s.height,'yuv420p'
b=o.add_stream_from_template(a) if hasattr(o,'add_stream_from_template') else o.add_stream(template=a); k=0
for p in i.demux(s,a):
    if p.stream.type=='audio':
        if p.dts is not None: p.stream=b; o.mux(p)
        continue
    for f in p.decode(): f.pts=k; f.time_base=1/s.average_rate; k+=1; [o.mux(x) for x in v.encode(f)]
[o.mux(x) for x in v.encode(None)]; o.close(); print(sys.argv[2],k,'格')
