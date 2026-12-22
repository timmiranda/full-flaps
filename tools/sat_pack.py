# Turns the fetched photos into the game's files: fills gaps over the sea, evens out water, finds the coastline.
#   python3 tools/sat_pack.py spaceport raw/     writes photos/*.jpg|png and src/landmask.js
import sys, os, base64, numpy as np, cv2
name, d = sys.argv[1], sys.argv[2]; rd = lambda n, m=1: cv2.imread(f'{d}/{name}-{n}', m); G = lambda im, s: cv2.GaussianBlur(im, (0, 0), s)
far, near, gi = rd('far-raw.jpg'), rd('sharp-raw.jpg'), rd('gi.png'); base, cov = rd('near-raw.jpg'), rd('sharp-ok.png', 0)
g, n = gi[..., 2].astype(np.float32), gi[..., 1].astype(np.float32); none = cv2.dilate((gi.min(-1) > 250).astype(np.uint8), np.ones((5, 5))); none = cv2.morphologyEx(none, cv2.MORPH_OPEN, np.ones((25, 25)))
wet = (((g - n) / (g + n + 1) > .02) & (n < 95)).astype(np.uint8) | none; wet = cv2.medianBlur(wet, 3); k, lab, st, _ = cv2.connectedComponentsWithStats(wet); wet[np.isin(lab, np.where(st[:, 4] < 14)[0])] = 0
soft = G(wet.astype(np.float32), .8); H, W = far.shape[:2]; big = cv2.resize(soft, (W, H), interpolation=cv2.INTER_CUBIC).clip(0, 1); hole = cv2.dilate(((far.max(-1) < 10) & (cv2.resize(none, (W, H)) > 0)).astype(np.uint8), np.ones((13, 13)))
def sea(im, m, hole, s):                       # one smooth water colour, keeping a little of the real shallows
    f = im.astype(np.float32); w = ((m > .8) & (hole == 0)).astype(np.float32); q = 8; S = lambda a: cv2.resize(a, (im.shape[1] // q, im.shape[0] // q), interpolation=cv2.INTER_AREA); up = lambda a: cv2.resize(a, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_CUBIC)
    num, den = S(f * w[..., None]), S(w); a = [G(num, x / q) / (G(den, x / q)[..., None] + 1e-4) for x in (s, s * 6)]; c = np.where(G(den, s / q)[..., None] > .02, a[0] * .35 + a[1] * .65, a[1]); deep = np.array([70, 58, 34], np.float32); far_ = G(den, s * 6 / q)[..., None] < .004; c = np.where(far_, deep, c); c = up(G(c.astype(np.float32), 6)); keep = np.clip(f - up(G(num, 3) / (G(den, 3)[..., None] + 1e-3)), -14, 14) * w[..., None] * .5
    t = m[..., None]; t = np.maximum(t, hole[..., None]); return f * (1 - t) + (c + keep) * t
far = sea(far, big, hole, 220)
c2 = cov > 250; mb, sb = base[c2].mean(0), base[c2].std(0); mn, sn = near[c2].mean(0), near[c2].std(0); near = np.where(c2[..., None], (near.astype(np.float32) - mn) / sn * sb + mb, base); a = G(cv2.erode(c2.astype(np.float32), np.ones((25, 25))), 8)[..., None]; near = near * a + base * (1 - a)
h, w = near.shape[:2]; R, cz = 15500, -2286; u, v = np.meshgrid(((np.arange(w) + .5) / w * 2 - 1) * 1500, -1100 + ((np.arange(h) + .5) / h * 2 - 1) * 4500); near = sea(near, cv2.remap(big, ((u + R) / (2 * R) * W - .5).astype(np.float32), ((v - cz + R) / (2 * R) * H - .5).astype(np.float32), cv2.INTER_CUBIC).clip(0, 1), np.zeros((h, w), np.uint8), 500)
grade = lambda im: np.clip(255 * (np.clip(im, 0, 255) / 255) ** .86 * np.array([.97, 1.0, 1.03]), 0, 255).astype(np.uint8)
os.makedirs('photos', exist_ok=True); far, near = grade(far), grade(near); J = lambda p, im, q: cv2.imwrite(f'photos/{name}-{p}', im, [1, q, cv2.IMWRITE_JPEG_PROGRESSIVE, 1, cv2.IMWRITE_JPEG_OPTIMIZE, 1])
J('far.jpg', far, 78); J('near.jpg', near, 78); J('far-s.jpg', cv2.resize(far, (2048, 2048), interpolation=3), 78); J('near-s.jpg', cv2.resize(near, (1024, 3072), interpolation=3), 80); cv2.imwrite(f'photos/{name}-water.png', (soft * 255).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 9])
bits = cv2.resize(wet.astype(np.float32), (256, 256), interpolation=cv2.INTER_AREA) > .5; b = np.packbits(bits.ravel(), bitorder='little').tobytes()
open('src/landmask.js', 'w').write("// Real coastlines, made by tools/sat_pack.py: 256 x 256 bits over 31 km, 1 = water.\nexport const WET = { " + f"{name}: '{base64.b64encode(b).decode()}'" + " };\n")
print('water', wet.mean().round(3), {p: os.path.getsize('photos/' + p) // 1024 for p in os.listdir('photos')}); cv2.imwrite('/tmp/op/pk.png', np.hstack([cv2.resize(far, (900, 900), interpolation=3), cv2.resize(near, (300, 900), interpolation=3), cv2.cvtColor(cv2.resize((soft * 255).astype(np.uint8), (900, 900), interpolation=3), 8)]))
