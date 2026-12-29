
import sys,subprocess;exec(open('/tmp/claude-0/s/267548595198/scratchpad/ad/scenes.py').read())
a,z,o,cr=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3],sys.argv[4]
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','30','-i','-','-c:v','libx264','-preset','fast','-crf',cr,'-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',o],stdin=subprocess.PIPE)
for i in range(a,z):p.stdin.write(frame(i).tobytes())
p.stdin.close();p.wait();print('ok',a,z)
