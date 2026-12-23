# Fetches the real place around an airport: aerial photos, ground height, water and buildings, turned to match the game's runway.
#   python3 tools/sat2.py innsbruck raw/     needs: pip install numpy opencv-python-headless requests pyproj
# Game frame: threshold at (0,0), landing toward -z, +x to the right. Every source allows commercial use; credits are in src/sat.js.
import sys, os, time, json, math, numpy as np, cv2, requests
from pyproj import Transformer; from concurrent.futures import ThreadPoolExecutor
US = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'; EOX = 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'
AT = 'https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg'; FR = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'
NZ = 'https://basemaps.linz.govt.nz/v1/tiles/%s/WebMercatorQuad/{z}/{x}/{y}.webp?api=d01m8md2xa9fhj49e2v49pwynfm'   # the open key LINZ prints in its own public catalogue
# a: landing end, b: far end (OurAirports, public domain). tiles: best photos first
SITES = {'orlando': dict(a=(28.448299, -81.327003), b=(28.4153, -81.326599), L=3659, epsg=32617, far=[(US, 14)], near=[(US, 16)]),
 'desert': dict(a=(34.916291, -117.862419), b=(34.894565, -117.905), L=4579, epsg=32611, far=[(US, 14)], near=[(US, 16)]),
 'vegas': dict(a=(36.076333, -115.121), b=(36.076333, -115.171333), L=4522, epsg=32611, far=[(US, 14)], near=[(US, 16)]),
 'denver': dict(a=(39.864101, -104.687), b=(39.896999, -104.687), L=3658, epsg=32613, far=[(US, 14)], near=[(US, 16)]),
 'innsbruck': dict(a=(47.261632, 11.357028), b=(47.258801, 11.330922), L=2000, epsg=32632, far=[(AT, 14)], near=[(AT, 17)]),
 'queenstown': dict(a=(-45.020123, 168.734924), b=(-45.016441, 168.758362), L=1890, epsg=32759, far=[(NZ % 'otago-2019-2021-0.3m', 14), (NZ % 'otago-2017-2019-0.3m', 14), (NZ % 'otago-2013-2014-0.4m', 14)], near=[(NZ % 'otago-2021-0.1m', 17), (NZ % 'otago-2018-0.1m', 17), (NZ % 'otago-2019-2021-0.3m', 17), (NZ % 'otago-2017-2019-0.3m', 17)]),
 'maarten': dict(a=(18.039389, -63.1197), b=(18.042464, -63.098216), L=2300, epsg=32620, far=[(FR, 15)], near=[(FR, 17)]),
 'london': dict(a=(51.464957, -.434048), b=(51.46478, -.486808), L=3660, epsg=32630, far=[], near=[]),
 'keflavik': dict(a=(63.964487, -22.605428), b=(63.99186, -22.605407), L=3054, epsg=32627, far=[], near=[]),
 'tromso': dict(a=(69.693779, 18.925903), b=(69.672371, 18.911621), L=2450, epsg=32634, far=[], near=[]),
 'hokkaido': dict(a=(42.788399, 141.688004), b=(42.7616, 141.692993), L=3000, epsg=32654, far=[], near=[])}
name, out = sys.argv[1], sys.argv[2]; S = SITES[name]; os.makedirs(out, exist_ok=True); L = S['L']; UA = {'User-Agent': 'FullFlaps/1.0 (https://fullflaps.app)'}; ses = requests.Session(); ses.headers.update(UA)
T = Transformer.from_crs(4326, S['epsg'], always_xy=True); A = np.array(T.transform(S['a'][1], S['a'][0])); B = np.array(T.transform(S['b'][1], S['b'][0])); f = (B - A) / np.linalg.norm(B - A); r = np.array([f[1], -f[0]]); print('surveyed', np.linalg.norm(B - A), 'heading', np.degrees(np.arctan2(f[0], f[1])) % 360)
WM = Transformer.from_crs(S['epsg'], 3857, always_xy=True); LL = Transformer.from_crs(S['epsg'], 4326, always_xy=True); C = 20037508.342789244
def tile(u, z, x, y):
    for k in range(4):
        try:
            q = ses.get(u.format(z=z, x=x, y=y), timeout=40)
            if q.status_code in (404, 204, 400): return None
            im = cv2.imdecode(np.frombuffer(q.content, np.uint8), cv2.IMREAD_UNCHANGED)
            if im is not None: return im
        except Exception: pass
        time.sleep(1 + 2 * k)
def grid(cx, cz, hw, hl, W, H): u, v = np.meshgrid((np.arange(W) + .5) / W * 2 - 1, (np.arange(H) + .5) / H * 2 - 1); x, z = cx + u * hw, cz + v * hl; return WM.transform(A[0] + x * r[0] - z * f[0], A[1] + x * r[1] - z * f[1])
def mosaic(u, z, G, near=False):   # colour (BGR) and coverage
    X, Y = G; n = 256 * 2 ** z; px, py = (X + C) / (2 * C) * n, (C - Y) / (2 * C) * n; x0, y0 = int(px.min() // 256) - 1, int(py.min() // 256) - 1; x1, y1 = int(px.max() // 256) + 1, int(py.max() // 256) + 1; src = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256, 4), np.uint8)
    need = {(int(a), int(b)) for a, b in zip(px[::16, ::16].ravel() // 256, py[::16, ::16].ravel() // 256)}; need = [(a, b) for a, b in {(a + i, b + j) for a, b in need for i in (-1, 0, 1) for j in (-1, 0, 1)} if x0 <= a <= x1 and y0 <= b <= y1]; got = 0
    with ThreadPoolExecutor(10) as ex:
        for (a, b), im in zip(need, ex.map(lambda q: tile(u, z, *q), need)):
            if im is None: continue
            if im.shape[0] != 256: im = cv2.resize(im, (256, 256), interpolation=cv2.INTER_AREA)
            if im.ndim == 2: im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
            if im.shape[2] == 3: blank = cv2.morphologyEx(((im.min(-1) > 252) | (im.max(-1) < 2)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9))) if near is not None else np.zeros((256, 256), np.uint8); im = np.dstack([im, 255 * (1 - blank)])
            src[(b - y0) * 256:(b - y0 + 1) * 256, (a - x0) * 256:(a - x0 + 1) * 256] = im; got += 1
    k = float(np.hypot(px[0, 1] - px[0, 0], py[0, 1] - py[0, 0])); print(u[8:40], 'zoom', z, got, '/', len(need), 'shrink', round(k, 2), flush=True); src = cv2.GaussianBlur(src, (0, 0), k * .42) if k > 1.2 else src
    im = cv2.remap(src, (px - x0 * 256 - .5).astype(np.float32), (py - y0 * 256 - .5).astype(np.float32), cv2.INTER_CUBIC); return im[..., :3], im[..., 3]
def layered(srcs, G, size):        # detailed photos over the satellite picture, with colours matched where they meet
    base, cov = mosaic(EOX, 14, G); base = base.astype(np.float32); done = np.zeros(base.shape[:2], np.float32); top = np.zeros_like(base)
    for u, z in srcs:
        im, c = mosaic(u, z, G); c = cv2.GaussianBlur(cv2.erode((c > 250).astype(np.float32), np.ones((9, 9))), (0, 0), 3) if (c < 250).any() else np.ones(c.shape, np.float32); w = c * (1 - done); top += im * w[..., None]; done += w
        if done.min() > .99: break
    m = done > .98; print('detail covers', round(float(m.mean()), 3))
    if m.any() and not m.all(): mu, sd = base[m].mean(0), base[m].std(0); t = top[m]; base = (base - mu) / (sd + 1) * t.std(0) + t.mean(0)
    return np.clip(top + base * (1 - done[..., None]), 0, 255).astype(np.uint8), done
R = 15500; cz = -L / 2; GF = grid(0, cz, R, R, 4096, 4096); far, _ = layered(S['far'], GF, 4096); cv2.imwrite(f'{out}/{name}-far.jpg', far, [1, 92])
near, _ = layered(S['near'], grid(0, -1100, 1500, 4500, 2048, 6144), 0); cv2.imwrite(f'{out}/{name}-near.jpg', near, [1, 92])
GW = grid(0, cz, R, R, 2048, 2048); w, a = mosaic('https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/{z}/{x}/{y}.png', 13, GW, None); wet = ((a > 128) & (w[..., 0].astype(int) > w[..., 2].astype(int) + 10)).astype(np.uint8) * 255
def dem(G):                        # terrarium tiles must be read exactly, never blurred while packed
    z = 12; X, Y = G; n = 256 * 2 ** z; px, py = (X + C) / (2 * C) * n, (C - Y) / (2 * C) * n; x0, y0, x1, y1 = [int(v // 256) for v in (px.min() - 2, py.min() - 2, px.max() + 2, py.max() + 2)]; src = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
    J = [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]
    with ThreadPoolExecutor(10) as ex:
        for (x, y), im in zip(J, ex.map(lambda q: tile('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', z, *q), J)): im = im.astype(np.float32); src[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = im[..., 2] * 256 + im[..., 1] + im[..., 0] / 256 - 32768
    return cv2.remap(src, (px - x0 * 256 - .5).astype(np.float32), (py - y0 * 256 - .5).astype(np.float32), cv2.INTER_LINEAR)
h = dem(grid(0, cz, R, R, 1024, 1024)); np.save(f'{out}/{name}-dem.npy', h.astype(np.float32)); rw = dem(tuple(np.array(v) for v in grid(0, cz, 1, L / 2, 1, 21))); print('runway heights', rw.ravel().round(1), 'range', h.min(), h.max()); np.save(f'{out}/{name}-rwy.npy', rw.ravel())
wet = np.maximum(wet, ((cv2.resize(h, (2048, 2048)) < -.7) * 255).astype(np.uint8)) if name in ('maarten', 'keflavik', 'tromso') else wet; cv2.imwrite(f'{out}/{name}-wet.png', wet); print('water', round(float((wet > 0).mean()), 3))
# real buildings, control towers and aircraft stands
c = np.array([A + x * r - z * f for x in (-4200, 4200) for z in (4600, -L - 4200)]); lo = LL.transform(c[:, 0], c[:, 1]); bb = f'{min(lo[1])},{min(lo[0])},{max(lo[1])},{max(lo[0])}'
Q = f'[out:json][timeout:170];(way["building"]({bb});way["aeroway"="parking_position"]({bb});nwr["aeroway"="control_tower"]({bb});nwr["man_made"="tower"]["tower:type"="aircraft_control"]({bb});nwr["building"="control_tower"]({bb}););out tags geom;'; J = None
for k in range(14):
    try:
        q = requests.post(['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'][k % 3], data={'data': Q}, headers=UA, timeout=200); print('buildings', q.status_code, len(q.content), flush=True)
        if q.ok: J = q.json()['elements']; break
    except Exception as e: print(str(e)[:90], flush=True)
    time.sleep(15)
blds, stands, towers = [], [], []; loc = lambda g: np.array([[((p := np.array(T.transform(a['lon'], a['lat'])) - A) @ r), -(p @ f)] for a in g])
num = lambda s: float(''.join(ch for ch in str(s).split(';')[0] if ch in '0123456789.') or 0)
for e in J or []:
    g = e.get('geometry') or ([{'lat': e['lat'], 'lon': e['lon']}] if 'lat' in e else [{'lat': e['center']['lat'], 'lon': e['center']['lon']}] if 'center' in e else None)
    if not g: continue
    t = e.get('tags', {}); p = loc(g)
    if t.get('aeroway') == 'parking_position':
        if len(p) > 1: d = p[-1] - p[-2]; stands.append([round(float(p[-1][0])), round(float(p[-1][1])), round(float(np.degrees(np.arctan2(d[0], -d[1]))))])
        continue
    if 'control' in t.get('building', '') + t.get('aeroway', '') + t.get('tower:type', ''): towers.append([round(float(p[:, 0].mean())), round(float(p[:, 1].mean())), num(t.get('height', 0))]); continue
    if len(p) < 4: continue
    area = abs(np.sum(p[:-1, 0] * p[1:, 1] - p[1:, 0] * p[:-1, 1])) / 2; (cx, cy), (w_, d_), an = cv2.minAreaRect(p.astype(np.float32))
    if area < 70 or w_ < 4 or d_ < 4: continue
    hh = num(t.get('height', 0)) or num(t.get('building:levels', 0)) * 3.3 or 0; fill = area / (w_ * d_); k = math.sqrt(min(1, max(.45, fill))); blds.append([round(cx), round(cy), round(w_ * k, 1), round(d_ * k, 1), round(an), round(hh, 1), round(area)])
json.dump(dict(b=blds, s=stands, t=towers), open(f'{out}/{name}-osm.json', 'w'), separators=(',', ':')); print('buildings', len(blds), 'with height', sum(b[5] > 0 for b in blds), 'stands', len(stands), 'towers', towers); print({p: os.path.getsize(f'{out}/{p}') for p in os.listdir(out)})
