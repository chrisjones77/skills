"""Encode a hard-cut illustration sequence for the native two-bank ICON2 player."""
import ctypes, ctypes.util, hashlib, json, re, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image

def prepare(master, expected, out):
    if hashlib.sha256(Path(master).read_bytes()).hexdigest()!=expected:
        raise ValueError('Master differs from the selected release')
    def ff(*args):
        return subprocess.check_output(['ffmpeg','-v','error',*map(str,args)])
    probe=subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',master])
    duration=float(probe)
    if not 1 <= round(duration*20) <= 65535:
        raise ValueError("Duration must fit a positive 16-bit tick count")
    out.mkdir(parents=True, exist_ok=True)
    detect=subprocess.run(['ffmpeg','-hide_banner','-i',master,'-an','-vf',
        "scale=160:90,select='gt(scene,0.08)',showinfo",'-f','null','-'],stderr=subprocess.PIPE,check=True)
    cuts=[0.]+[float(v) for v in re.findall(rb'pts_time:([\d.]+)',detect.stderr)]
    if any(b-a<.25 for a,b in zip(cuts,cuts[1:])):
        raise ValueError('Dense cuts require a reviewed cue list or motion encoding')
    frames=[]
    for t,end in zip(cuts,cuts[1:]+[duration]):
        raw=ff('-ss',t+min(.55,(end-t)*.5),'-i',master,'-frames:v',1,'-vf','scale=160:90:flags=area','-pix_fmt','rgb24','-f','rawvideo','-')
        frames.append(np.frombuffer(raw,'u1').reshape(90,160,3))
    sample=Image.fromarray(np.concatenate(frames))
    colors=np.array((sample.quantize(12).getpalette()+[0]*36)[:36]).reshape(12,3)
    pal=np.rint(np.vstack(([0,0,17],[17,34,51],[102,221,238],[238,238,238],colors))/17).astype(int)*17
    lz=ctypes.CDLL(ctypes.util.find_library('lz4') or '/opt/homebrew/opt/lz4/lib/liblz4.dylib')
    entries=[]; banks=[bytearray()]; refs=[]
    for t,rgb in zip(cuts,frames):
        idx=((rgb[:,:,None,:]-pal)**2).sum(axis=3).argmin(axis=2).astype('u1')
        packed=np.repeat(idx*17,2,axis=0)
        refs.append(packed)
        raw=packed.tobytes()
        buf=ctypes.create_string_buffer(lz.LZ4_compressBound(len(raw)))
        n=lz.LZ4_compress_default(raw,buf,len(raw),len(buf))
        if not 0<n<=16000: raise ValueError('Frame exceeds guest bank')
        if len(banks[-1])+n>16000:banks.append(bytearray())
        entries.append((round(t*20),len(banks)-1,len(banks[-1]),n,1))
        banks[-1].extend(buf.raw[:n])
    for i,bank in enumerate(banks):(out/f'movie{i}').write_bytes(bank)
    def arr(name,values):
        return 'static unsigned '+name+'[]={'+','.join(str(int(x))+'U' for x in values)+'};\n'
    header=f'#define MOVIE_FRAMES {len(entries)}\n#define MOVIE_BANKS {len(banks)}\n'
    for name,values in zip(['movie_tick','movie_bank','movie_off','movie_len','movie_key'],zip(*entries)):
        header+=arr(name,values)
    header+=arr('movie_sizes',map(len,banks))
    header+=arr('movie_palette',[(b//17<<12)|(g//17<<8)|(r//17<<4) for r,g,b in pal])
    (out/'movie.h').write_text(header)
    np.savez_compressed(out/'reference.npz',packed=refs,palette=pal,times=cuts)
    (out/'cuts.json').write_text(json.dumps(cuts))
    return duration,cuts

if __name__=='__main__':
    prepare(sys.argv[1],sys.argv[2],Path(sys.argv[3]))
