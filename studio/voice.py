# Speaks a list of lines with Kokoro, an open (Apache 2.0) voice that runs on this computer. No account, no fees.
#   python3 studio/voice.py lines.json outdir     lines.json: {"voice":"af_heart","speed":1.05,"lines":["...", ...]}
# The voice files download once into studio/voice/.
import json, os, sys, urllib.request
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voice'); os.makedirs(here, exist_ok=True)
base = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
for f in ('kokoro-v1.0.fp16.onnx', 'voices-v1.0.bin'):
    p = os.path.join(here, f)
    if not os.path.exists(p): urllib.request.urlretrieve(base + f, p + '.part'); os.rename(p + '.part', p)
D = json.load(open(sys.argv[1])); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
k = Kokoro(os.path.join(here, 'kokoro-v1.0.fp16.onnx'), os.path.join(here, 'voices-v1.0.bin')); res = []
for i, s in enumerate(D['lines']):
    a, sr = k.create(s, voice=D.get('voice', 'af_heart'), speed=D.get('speed', 1.05), lang='en-gb' if D.get('voice', 'a')[0] == 'b' else 'en-us')
    on = np.where(np.abs(a) > .012)[0]; a = a[max(0, on[0] - 600): on[-1] + 1800]          # trim silence
    a = a * (.7 / max(.05, np.abs(a).max())); sf.write(f'{out}/{i}.wav', a, sr); res.append(round(len(a) / sr, 3))
json.dump(res, open(f'{out}/durations.json', 'w')); print(res)
