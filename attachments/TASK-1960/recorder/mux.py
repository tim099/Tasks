import sys,av,numpy as np
from fractions import Fraction
def mux(vid,pcm,out):
    a=np.fromfile(pcm,np.float32).reshape(2,-1); i=av.open(vid); o=av.open(out,'w',options={'movflags':'+faststart'}); vs=i.streams.video[0]
    v=o.add_stream_from_template(vs); s=o.add_stream('aac',rate=48000); s.bit_rate=256000; s.layout='stereo'
    for p in i.demux(vs):
        if p.dts is None: continue
        p.stream=v; o.mux(p)
    for k in range(0,a.shape[1],1024):
        f=av.AudioFrame.from_ndarray(np.ascontiguousarray(a[:,k:k+1024]),format='fltp',layout='stereo'); f.sample_rate=48000; f.pts=k; f.time_base=Fraction(1,48000); [o.mux(q) for q in s.encode(f)]
    [o.mux(q) for q in s.encode(None)]; o.close(); i.close()
    print(out,'peak %.3f'%np.abs(a).max(),'rms/s',[round(20*np.log10(np.sqrt((a[:,k:k+48000]**2).mean())+1e-9),1) for k in range(0,a.shape[1],48000)])
if __name__=='__main__': mux(*sys.argv[1:4])
