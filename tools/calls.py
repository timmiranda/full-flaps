# The cockpit voices: height callouts and warnings, spoken by Kokoro and put through a small cockpit speaker. Writes sounds/calls.mp3 and src/calls.js
#   python3 tools/calls.py
import json, os, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
from scipy.signal import butter, sosfilt
V = 'studio/voice/'; k = Kokoro(V + 'kokoro-v1.0.fp16.onnx', V + 'voices-v1.0.bin'); SR = 24000
LOW = {'100': 'One hundred.', '50': 'Fifty.', '40': 'Forty.', '30': 'Thirty.', '20': 'Twenty.', '10': 'Ten.'}
WARN = {'PULL UP': 'Pull up!', 'BANK': 'Bank angle.', 'SINK RATE': 'Sink rate.', 'TOO LOW': 'Too low. Terrain.', 'STALL': 'Stall. Stall.'}
SETS = {
  'bo': ('am_michael', .95, {'1000': 'One thousand.', '500': 'Five hundred.', 'app': 'Approaching minimums.', 'min': 'Minimums.', **LOW, '50': 'Fifty!', **WARN}),
  'ab': ('bm_lewis', 1.0, {'1000': 'One thousand.', '500': 'Five hundred.', '400': 'Four hundred.', 'above': 'Hundred above.', 'min': 'Minimum.', **LOW, '50': 'Fifty!', 'retard': 'Retard!', **WARN, 'PULL UP': 'Pull up!'}),
  'ga': ('af_sarah', .95, {'500': 'Five hundred.', 'min': 'Minimums. Minimums.', **LOW}),
  'fe': ('bm_george', 1.05, {'500': 'Five hundred feet.', '100': 'One hundred.', '50': 'Fifty.', '40': 'Forty.', '30': 'Thirty.', '20': 'Twenty.', '15': 'Fifteen.'}),
  'plt': ('am_fenrir', 1.05, {'5000': 'Five thousand feet.', '3000': 'Three thousand.', '2000': 'Two thousand. Pre-flare.', '1000': 'One thousand.', '500': 'Five hundred.', **LOW, '5': 'Five.', 'td': 'Touchdown.'}),
  'mil': ('af_bella', 1.0, {'alt': 'Altitude. Altitude.', **WARN}),
  'lso': ('am_adam', 1.12, {'ball': 'Roger ball.', 'bolter': 'Bolter! Bolter! Bolter!'}) }
hp, lp = butter(2, 260, 'hp', fs=SR, output='sos'), butter(4, 4600, 'lp', fs=SR, output='sos')
def speaker(a):
    on = np.where(np.abs(a) > .015)[0]; a = a[max(0, on[0] - 240): on[-1] + 1200]; a = sosfilt(lp, sosfilt(hp, a)); a = a / (np.abs(a).max() + 1e-6)
    a = np.tanh(a * 1.9); a *= .13 / np.sqrt(np.mean(a[np.abs(a) > .05] ** 2)); a = np.clip(a, -.95, .95)   # even loudness from word to word
    f = 240; a[:f] *= np.linspace(0, 1, f); a[-f * 3:] *= np.linspace(1, 0, f * 3); return a.astype(np.float32)
out, M, at = [], {}, 0
for s, (v, sp, L) in SETS.items():
    M[s] = {}
    for key, text in L.items():
        a, sr = k.create(text, voice=v, speed=sp, lang='en-gb' if v[0] == 'b' else 'en-us'); a = speaker(a); M[s][key] = [round(at / SR, 3), round(len(a) / SR, 3)]; gap = np.zeros(SR // 5, np.float32); out += [a, gap]; at += len(a) + len(gap)
os.makedirs('sounds', exist_ok=True); sf.write('/tmp/calls.wav', np.concatenate(out), SR); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/calls.wav', '-c:a', 'libmp3lame', '-b:a', '40k', 'sounds/calls.mp3'], check=True)
open('src/calls.js', 'w').write('// Made by tools/calls.py: where each callout sits in sounds/calls.mp3, [start, length] in seconds.\nexport const CALLS = ' + json.dumps(M, separators=(',', ':')) + ';\n'); print(at / SR, 's', os.path.getsize('sounds/calls.mp3') // 1024, 'KB')
for s in M: print(s, {k: v[1] for k, v in M[s].items()})
