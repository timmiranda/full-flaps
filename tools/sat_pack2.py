# Turns what tools/sat2.py fetched into the game's files: photos/<id>-*.jpg|png|json and src/ground/<id>.js
#   python3 tools/sat_pack2.py raw/ innsbruck queenstown ...
import sys, os, json, base64, math, numpy as np, cv2
RAW = sys.argv[1]; LEN = dict(orlando=3659, desert=4579, vegas=4522, denver=3658, innsbruck=2000, queenstown=1890, maarten=2300, london=3660, keflavik=3054, tromso=2450, hokkaido=3000); WID = dict(orlando=61, desert=91, vegas=46, denver=46, innsbruck=45, queenstown=45, maarten=45, london=50, keflavik=60, tromso=45, hokkaido=60)
G = lambda im, s: cv2.GaussianBlur(im, (0, 0), s); ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); lum = lambda im: im @ np.array([.114, .587, .299], np.float32); R = 15500; os.makedirs('src/ground', exist_ok=True)
def sea(im, m, s, deep=None):
    f = im.astype(np.float32); w = (m > .8).astype(np.float32); q = 8; S = lambda a: cv2.resize(a, (im.shape[1] // q, im.shape[0] // q), interpolation=cv2.INTER_AREA); up = lambda a: cv2.resize(a, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_CUBIC)
    if w.sum() < 500: return f
    num, den = S(f * w[..., None]), S(w); a = [G(num, x / q) / (G(den, x / q)[..., None] + 1e-4) for x in (s, s * 6)]; c = np.where(G(den, s / q)[..., None] > .02, a[0] * .5 + a[1] * .5, a[1])
    if deep is not None: loc = G(num, 2) / (G(den, 2)[..., None] + 1e-3); k = ss(78, 118, loc[..., 1])[..., None]; c = np.array(deep, np.float32) * (1 - k) + loc * k
    keep = np.clip(f - up(G(num, 3) / (G(den, 3)[..., None] + 1e-3)), -12, 12) * w[..., None] * (.4 if deep is None else .15); t = m[..., None]; return f * (1 - t) + (up(G(c.astype(np.float32), 3)) + keep) * t
for n in sys.argv[2:]:
    L, cz = LEN[n], -LEN[n] / 2; far, near = cv2.imread(f'{RAW}/{n}-far.jpg'), cv2.imread(f'{RAW}/{n}-near.jpg'); wet = cv2.imread(f'{RAW}/{n}-wet.png', 0); D = np.load(f'{RAW}/{n}-dem.npy').astype(np.float32); rw = np.load(f'{RAW}/{n}-rwy.npy')   # rw runs from the far end to the landing end
    if n == 'keflavik': D *= .43; rw *= .43      # this corner of the height map is in the wrong unit
    k, lab, st, _ = cv2.connectedComponentsWithStats((wet > 0).astype(np.uint8)); w2 = (wet > 0); w2[np.isin(lab, np.where(st[:, 4] < 40)[0])] = 0; soft = G(w2.astype(np.float32), .9)
    H, W = far.shape[:2]; big = cv2.resize(soft, (W, H), interpolation=cv2.INTER_CUBIC).clip(0, 1); big = ss(.3, .7, big).astype(np.float32); deep = (150, 98, 18) if n == 'maarten' else None
    h, w = near.shape[:2]; u, v = np.meshgrid(((np.arange(w) + .5) / w * 2 - 1) * 1500, -1100 + ((np.arange(h) + .5) / h * 2 - 1) * 4500); X, Y = ((u + R) / (2 * R) * W - .5).astype(np.float32), ((v - cz + R) / (2 * R) * H - .5).astype(np.float32); nw = cv2.remap(big, X, Y, cv2.INTER_CUBIC).clip(0, 1)
    far, near = sea(far, big, 220, deep), sea(near, nw, 400, deep)
    land = big < .5; m0 = lum(far)[land].mean(); g = math.log(98 / 255) / math.log(m0 / 255); g = min(1.12, max(.6, g)); print(n, 'land', round(float(m0)), 'gamma', round(g, 2))
    if n == 'desert': tone = lambda im: (lum(im)[..., None] * .55 + im * .45) * np.array([.62, .66, .70], np.float32); far, near = tone(far), tone(near); g = 1.5; far = G(far, .1) if 0 else far   # the satellite picture is overexposed here
    grade = lambda im: np.clip(255 * (np.clip(im, 0, 255) / 255) ** g * np.array([.96, 1, 1.03], np.float32), 0, 255).astype(np.float32); far, near = grade(far), grade(near)
    # land height above the runway, with the runway's own slope taken out
    z = cz + ((np.arange(1024) + .5) / 1024 * 2 - 1) * R; prof = np.interp(np.clip(z, -L, 0), np.linspace(-L, 0, 21), np.poly1d(np.polyfit(np.linspace(-L, 0, 21), rw, 1))(np.linspace(-L, 0, 21))); w1 = cv2.resize(soft, (1024, 1024), interpolation=cv2.INTER_AREA); D = np.where((w1 > .5) & (D < 0), 0, D); D = D - prof[:, None].astype(np.float32)
    if n in ('tromso', 'hokkaido'):              # these photos are from summer, and the game's Arctic is in winter
        def snow(im, alt, water): l = G(lum(im), 1.2); a = np.clip(.12 + .8 * ss(62, 118, l) + .75 * ss(150, 520, alt), 0, .94) * (1 - water); white = np.array([206, 196, 188], np.float32) * (.70 + .30 * np.clip(l / 150, 0, 1))[..., None]; return im * (1 - a[..., None]) * np.array([1.02, .93, .92], np.float32) + white * a[..., None]
        alt = cv2.resize(D, (W, H)); far = snow(far, alt, big); near = snow(near, cv2.remap(alt, X, Y, cv2.INTER_LINEAR), nw)
    N = 192; xx, zz = np.meshgrid(((np.arange(N) + .5) / N * 2 - 1) * R, cz + ((np.arange(N) + .5) / N * 2 - 1) * R); E = cv2.resize(D, (N, N), interpolation=cv2.INTER_AREA)
    dx, dz = np.maximum(0, abs(xx) - 160), np.maximum(0, np.maximum(zz - 160, -L - 160 - zz)); E *= ss(0, 420, np.hypot(dx, dz))                      # the airfield is flat
    lim = np.where(zz > -200, np.maximum(0, zz - 250) * .028 + np.maximum(0, abs(xx) - (330 + .13 * np.maximum(zz, 0))) * .7, 1e6); print('  hills trimmed under the approach:', int((E > lim + 5).sum()), 'cells, worst', round(float((E - lim).max()))); E = np.minimum(E, lim)
    q = np.zeros((N, N), np.int8); e = 0
    for j in range(N):
        e = 0 if j == 0 else int(col0)
        for i in range(N):
            d = int(max(-127, min(127, round(float(E[j, i]) - e)))); q[j, i] = d; e += d
            if i == 0: col0 = e
    bits = cv2.resize((soft > .5).astype(np.float32), (256, 256), interpolation=cv2.INTER_AREA) > .5; open(f'src/ground/{n}.js', 'w').write(f"// Real ground height and water around {n}, made by tools/sat_pack2.py.\nexport const dem = '{base64.b64encode(q.tobytes()).decode()}';\nexport const wet = '{base64.b64encode(np.packbits(bits.ravel(), bitorder='little').tobytes()).decode()}';\n")
    # buildings: the biggest and closest ones
    O = json.load(open(f'{RAW}/{n}-osm.json')); B = []; r0 = np.random.default_rng(5)
    for x, zc, a, b, an, hh, area in O['b']:
        if abs(x) < WID[n] / 2 + 70 and -L - 350 < zc < 420: continue
        hh = hh or (16 if area > 9000 else 12 if area > 3000 else 8 if area > 700 else 5.5) * (.85 + .3 * r0.random()); hh = min(hh, 380)
        if 0 < zc < 4500 and abs(x) < 260 + .13 * zc: hh = min(hh, max(4, (zc - 250) * .03))
        B.append((math.sqrt(area) * hh ** .8 / (700 + math.hypot(x, max(0, abs(zc + L / 2) - L / 2))), [round(x), round(zc), round(a), round(b), int(an), round(hh)]))
    B = [b for _, b in sorted(B, key=lambda t: -t[0])[:4200]]; json.dump(dict(b=[v for b in B for v in b], s=O['s'], t=O['t']), open(f'photos/{n}-map.json', 'w'), separators=(',', ':'))
    far, near = np.clip(far, 0, 255).astype(np.uint8), np.clip(near, 0, 255).astype(np.uint8); J = lambda p, im, qq: cv2.imwrite(f'photos/{n}-{p}', im, [1, qq, cv2.IMWRITE_JPEG_PROGRESSIVE, 1, cv2.IMWRITE_JPEG_OPTIMIZE, 1]); s2 = n in ('london', 'keflavik', 'tromso', 'hokkaido', 'desert')
    J('far.jpg', far, 74); J('far-s.jpg', cv2.resize(far, (2048, 2048), interpolation=3), 76); J('near.jpg', cv2.resize(near, (1024, 3072), interpolation=3) if s2 else near, 74 if not s2 else 84); J('near-s.jpg', cv2.resize(near, (1024, 3072), interpolation=3), 76); cv2.imwrite(f'photos/{n}-water.png', (soft * 255).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 9])
    print('  ', len(B), 'buildings', {p[len(n) + 1:]: os.path.getsize('photos/' + p) // 1024 for p in sorted(os.listdir('photos')) if p.startswith(n)}, 'ground', os.path.getsize(f'src/ground/{n}.js') // 1024)
