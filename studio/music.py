# Original background music for the films, written and played by this file. No samples, no licences, nothing to credit.
#   python3 studio/music.py departure 28.4 32.2 out.wav      track, seconds to the end card, total seconds
# The tempo bends a little so the last big chord lands exactly when the end card appears.
import sys, numpy as np, soundfile as sf
from functools import lru_cache
from scipy.signal import fftconvolve, butter, sosfilt
SR = 44100; R = np.random.default_rng(7); hz = lambda m: 440 * 2 ** ((m - 69) / 12)
band = lambda x, lo, hi: sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
high = lambda x, f: sosfilt(butter(4, f, 'high', fs=SR, output='sos'), x)
low = lambda x, f: sosfilt(butter(2, f, 'low', fs=SR, output='sos'), x, axis=0)
ramp = lambda n, a, r: np.minimum(1, np.arange(n) / max(1, a * SR)) * np.minimum(1, (n - np.arange(n)) / max(1, r * SR))
def saws(m, d, top, decay, spread, a, r, ph=0):          # sums sine partials, so it never sounds harsh; decay darkens the note as it rings
    n = int(d * SR); t = np.arange(n) / SR; o = np.zeros((n, 2)); q = np.random.default_rng(m * 13 + ph)
    for c, pan in ((-1, .22), (0, .5), (1, .78)):
        f = hz(m + c * spread)
        for k in range(1, min(40, int(top * 1.6 / f) + 1) + 1):
            g = 1 / k / (1 + (k * f / top) ** 4) * np.exp(-t * decay * (1 + .35 * k)) if decay else 1 / k / (1 + (k * f / top) ** 4)
            s = np.sin(2 * np.pi * k * f * t + q.random() * 6.28) * g; o[:, 0] += s * (1 - pan); o[:, 1] += s * pan
    return o * ramp(n, a, r)[:, None] * .5
@lru_cache(None)
def pluck(m, d): return saws(m, d, 5200, 3.6, .06, .003, .03)
@lru_cache(None)
def pad(m, d): return saws(m, d, 1500, 0, .11, .09, .16)
@lru_cache(None)
def stab(m, d): return saws(m, d, 3800, 1.1, .12, .005, .08)
@lru_cache(None)
def lead(m, d):
    n = int(d * SR); t = np.arange(n) / SR; v = .004 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t * 3 - .5, 0, 1); p = 2 * np.pi * hz(m) * (t + v / 5.2 / 6); s = sum(np.sin(k * p) / k / (1 + (k * hz(m) / 2600) ** 4) for k in range(1, 12)); return np.repeat((s * ramp(n, .012, .07) * .5)[:, None], 2, 1)
@lru_cache(None)
def keys(m, d):                                           # soft electric piano
    n = int(d * SR); t = np.arange(n) / SR; w = 2 * np.pi * hz(m) * t; s = np.sin(w + 1.5 * np.exp(-t * 5) * np.sin(w)) * np.exp(-t * 1.5) + .16 * np.sin(w * 4.0) * np.exp(-t * 9); tr = 1 + .16 * np.sin(2 * np.pi * 4.6 * t); return np.stack([s * tr, s * (2 - tr)], 1) * ramp(n, .003, .12)[:, None] * .5
@lru_cache(None)
def bass(m, d, top=700):
    n = int(d * SR); t = np.arange(n) / SR; f = hz(m); s = np.sin(2 * np.pi * f * t) * 1.1 + sum(np.sin(2 * np.pi * k * f * t) / k / (1 + (k * f / top) ** 3) * np.exp(-t * 2.2 * k * .5) for k in range(2, 14)); return np.repeat((np.tanh(s * .9) * ramp(n, .005, .03))[:, None], 2, 1)
def drum(kind):
    n = int(.9 * SR); t = np.arange(n) / SR; x = R.standard_normal(n); z = {
    'kick': lambda: np.tanh(1.7 * np.sin(2 * np.pi * (47 * t + 105 / 34 * (1 - np.exp(-34 * t)))) * np.exp(-t * 7.5)) + .12 * high(x, 3000) * np.exp(-t * 260),
    'soft': lambda: np.sin(2 * np.pi * (45 * t + 60 / 26 * (1 - np.exp(-26 * t)))) * np.exp(-t * 9),
    'clap': lambda: band(x, 900, 5200) * (sum(np.where(t > d, np.exp(-(t - d) * 190), 0) for d in (0, .011, .021)) * .7 + np.where(t > .03, np.exp(-(t - .03) * 19), 0)) * .95,
    'snare': lambda: band(x, 700, 7500) * np.exp(-t * 13) * .8 + np.sin(2 * np.pi * 186 * t) * np.exp(-t * 22) * .7,
    'gated': lambda: (band(x, 400, 6500) * .75 + np.sin(2 * np.pi * 172 * t) * np.exp(-t * 16)) * np.where(t < .2, 1 - t * 1.6, np.exp(-(t - .2) * 60) * .68),
    'rim': lambda: band(x, 1200, 4200) * np.exp(-t * 48) * 1.1 + np.sin(2 * np.pi * 410 * t) * np.exp(-t * 60) * .5,
    'hat': lambda: high(x, 7800) * np.exp(-t * 62) * .5, 'open': lambda: high(x, 7000) * np.exp(-t * 13) * .42}[kind](); return np.repeat(z[:, None], 2, 1) * np.minimum(1, (n - np.arange(n)) / 900)[:, None]
D = {k: drum(k) for k in ('kick', 'soft', 'clap', 'snare', 'gated', 'rim', 'hat', 'open')}
def room(sec, bright):                                    # reverb
    n = int(sec * SR); t = np.arange(n) / SR; x = R.standard_normal((n, 2)) * np.exp(-t * 6.2 / sec)[:, None]; x[:int(.012 * SR)] = 0; return low(high(x.T, 260).T, bright) / 34
# Chords as notes from low to high, one per bar. Tunes: (beat, note, beats).
SONGS = {
 'departure': dict(bpm=120, chords=[(57, 60, 64, 69), (53, 60, 65, 69), (55, 60, 64, 67), (55, 59, 62, 67)], root=[45, 41, 36, 43],
   tune=[[(0, 76, 1.5), (1.5, 74, .5), (2, 72, 1), (3, 69, 1)], [(0, 72, 1.5), (1.5, 74, .5), (2, 76, 1), (3, 77, 1)], [(0, 79, 1.5), (1.5, 76, .5), (2, 72, 2)], [(0, 74, 1.5), (1.5, 76, .5), (2, 74, 1), (3, 71, 1)]]),
 'golden': dict(bpm=88, chords=[(53, 60, 64, 69), (52, 59, 62, 67), (50, 57, 60, 65), (48, 59, 64, 67)], root=[41, 40, 38, 36],
   tune=[[(.5, 76, .5), (1, 79, 1), (2.5, 76, .5), (3, 74, 1)], [(.5, 74, .5), (1, 71, 1.5), (3, 67, 1)], [(.5, 72, .5), (1, 74, 1), (2.5, 72, .5), (3, 69, 1)], [(.5, 71, .5), (1, 72, 2.5)]]),
 'afterburner': dict(bpm=108, chords=[(50, 57, 62, 65), (50, 58, 62, 65), (53, 57, 60, 65), (52, 55, 60, 64)], root=[38, 34, 41, 36],
   tune=[[(0, 74, 1.5), (1.5, 77, 1.5), (3, 76, 1)], [(0, 74, 2), (2, 70, 1), (3, 72, 1)], [(0, 72, 1.5), (1.5, 77, 1.5), (3, 81, 1)], [(0, 79, 2), (2, 76, 1), (3, 72, 1)]])}
def play(name, hit, total):
    S = SONGS[name]; bars = max(4, round(hit * S['bpm'] / 240)); beat = hit / bars / 4; n = int(total * SR); B = {k: np.zeros((n + SR * 3, 2)) for k in ('drums', 'music', 'bass', 'send')}; kicks = []
    def put(bus, t, x, g, send=0):
        i = int(t * SR)
        if t < 0 or i >= n: return
        B[bus][i:i + len(x)] += x[:len(B[bus]) - i] * g
        if send: B['send'][i:i + len(x)] += x[:len(B[bus]) - i] * g * send
    calm = {int(bars * .6), int(bars * .6) + 1} if bars > 9 else set()      # two bars to breathe before the last push
    for b in range(bars):
        T = b * 4 * beat; c, r = S['chords'][b % 4], S['root'][b % 4]; full = b >= 2 and b not in calm; last = b == bars - 1; tune = S['tune'][b % 4]; sing = full and (b - 2) // 4 % 2 == 0 or last
        if name == 'departure':
            for m in c: put('music', T, pad(m, 4 * beat + .1), .085, .5)
            pat = [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2]
            for i, p in enumerate(pat): put('music', T + i * beat / 4, pluck(c[p] + 12, .42), (.17 if i % 4 == 0 else .12) * (1 if full else .75), .45)
            if full:
                for i in range(4): put('drums', T + i * beat, D['kick'], .5); kicks.append(T + i * beat); put('drums', T + (i + .5) * beat, D['open'], .2)
                for i in (1, 3): put('drums', T + i * beat, D['clap'], .36, .12)
                for i in range(16): put('drums', T + i * beat / 4, D['hat'], .1 + .05 * (i % 2))
                for i in (.5, 1.5, 2.5, 3.5, 3.75): put('bass', T + i * beat, bass(r + 12 if i == 3.75 else r, beat * (.24 if i > 3 else .46)), .34)
            else: put('bass', T, bass(r, 4 * beat), .2); [put('drums', T + (i + .5) * beat, D['hat'], .13) for i in range(4)]
            if sing: [put('music', T + q * beat, pluck(m + 0, l * beat + .35), .24, .6) for q, m, l in tune]
        if name == 'golden':
            sw = lambda i: i * beat / 2 + (beat * .09 if i % 2 else 0)
            for q, l in ((0, 2.4), (2.5, 1.5)): [put('music', T + q * beat + j * .012, keys(m, l * beat + .2), .15, .35) for j, m in enumerate(c)]
            put('bass', T, bass(r + (12 if r < 30 else 0), beat * 1.6, 380), .3); put('bass', T + 2.5 * beat, bass(r + (12 if r < 30 else 0), beat * 1.1, 380), .26)
            if b >= 1 and b not in calm:
                for i in (0, 2.5): put('drums', T + i * beat, D['soft'], .5); kicks.append(T + i * beat)
                for i in (1, 3): put('drums', T + i * beat + .012, D['rim'], .3, .25)
                for i in range(8): put('drums', T + sw(i), D['hat'], .1 if i % 2 else .16)
            if sing or b % 8 > 5: [put('music', T + q * beat, keys(m, l * beat + .5), .24, .6) for q, m, l in tune]
        if name == 'afterburner':
            for m in c: put('music', T, pad(m, 4 * beat + .1), .1, .5)
            for i in range(8): put('bass', T + i * beat / 2, bass(r + (12 if i % 2 else 0), beat * .44, 900), .3 if full else .2)
            for i in range(16): put('music', T + i * beat / 4, pluck(c[(0, 1, 2, 3, 2, 1, 2, 3)[i % 8]] + 12, .3), .085, .5)
            if full:
                for i in (0, 2) + ((3.5,) if b % 2 else ()): put('drums', T + i * beat, D['kick'], .52); kicks.append(T + i * beat)
                for i in (1, 3): put('drums', T + i * beat, D['gated'], .3, .3)
                for i in range(8): put('drums', T + i * beat / 2, D['hat'], .17 if i % 2 else .12)
            if sing: [put('music', T + q * beat, lead(m, l * beat + .05), .15, .7) for q, m, l in tune]
        if last or b + 1 in calm or b + 1 == 2:                          # drum fill into the next part
            for i in (3, 3.25, 3.5, 3.75): put('drums', T + i * beat, D['snare'], .1 + (i - 3) * .26)
    for m in S['chords'][0] + tuple(x + 12 for x in S['chords'][0][1:]): put('music', hit, (keys if name == 'golden' else stab)(m, max(1, total - hit + .8)), .16, .8)   # the landing chord, on the end card
    put('bass', hit, bass(S['root'][0], max(1, total - hit)), .3); put('drums', hit, D['kick'], .6); put('drums', hit, D['open'], .3, .8)
    for q, m, l in S['tune'][0]: put('music', hit + (q + .0) * beat, keys(m, 1.4), .17, .8)
    t = np.arange(n + SR * 3) / SR; duck = np.ones(len(t))                 # everything leans back on each kick
    for k in kicks: i = int(k * SR); j = min(len(t), i + int(.3 * SR)); duck[i:j] = np.minimum(duck[i:j], .45 + .55 * np.clip((t[i:j] - k) / .24, 0, 1) ** 1.4)
    s = B['send']; e = int(beat * .75 * SR); echo = np.zeros_like(s); echo[e:, 0] += s[:-e, 1] * .42; echo[2 * e:, 1] += s[:-2 * e, 0] * .28
    ir = room(2.4 if name != 'golden' else 1.5, 5200); wet = np.stack([fftconvolve((s + echo)[:, k], ir[:, k])[:len(t)] for k in (0, 1)], 1)
    mus = B['music'] + echo * .6 + wet; mus = high(mus.T, 110).T
    if name == 'golden': mus = low(mus, 5200)
    x = (mus * 1.9 + B['bass'] * .62) * (duck if name != 'golden' else .5 + .5 * duck)[:, None] + B['drums']; x = high(x[:n].T, 34).T; x = x + .5 * high(x.T, 5000).T; x[-int(.7 * SR):] *= np.linspace(1, 0, int(.7 * SR))[:, None] ** 1.5
    x *= .9 / np.quantile(np.abs(x), .9995); return np.tanh(x * 1.15) * .82
if __name__ == '__main__': name, hit, total, out = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]; sf.write(out, play(name, hit, total), SR, subtype='PCM_16')
