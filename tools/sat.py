# Fetches real aerial photos (USGS NAIP, public domain) for an airport and turns them to match the game's runway.
#   python3 tools/sat.py spaceport out/      needs: pip install numpy opencv-python-headless requests pyproj
# Game frame: threshold at (0,0), landing toward -z, +x to the right.
import sys, os, time, base64, json, numpy as np, cv2, requests
from pyproj import Transformer; from concurrent.futures import ThreadPoolExecutor
SITES = {'spaceport': dict(a=(28.632752, -80.706062), b=(28.597026, -80.682680), L=4572, epsg=32617)}
URL = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage'
name, out = sys.argv[1], sys.argv[2]; S = SITES[name]; os.makedirs(out, exist_ok=True)
T = Transformer.from_crs(4326, S['epsg'], always_xy=True); A = np.array(T.transform(S['a'][1], S['a'][0])); B = np.array(T.transform(S['b'][1], S['b'][0])); f = (B - A) / np.linalg.norm(B - A); r = np.array([f[1], -f[0]]); print('surveyed length', np.linalg.norm(B - A), 'heading', np.degrees(np.arctan2(f[0], f[1])) % 360)
TILES = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}'; END = time.time() + 60 * float(os.environ.get('MINUTES', 24)); ses = requests.Session()
def get(box, w, h, bands, fmt, tries=4):       # the live photo server: slow, so few at a time, and give up in time
    for k in range(tries):
        if time.time() > END: return None
        try:
            q = requests.get(URL, params=dict(bbox=','.join(map(str, box)), bboxSR=S['epsg'], imageSR=S['epsg'], size=f'{w},{h}', format=fmt, bandIds=bands, interpolation='RSP_BilinearInterpolation', compressionQuality=92, f='image'), timeout=170); im = cv2.imdecode(np.frombuffer(q.content, np.uint8), cv2.IMREAD_UNCHANGED)
            if im is not None: print('ok', bands, im.shape, round(float(im.mean()), 1), flush=True); return im
            print('retry', q.status_code, flush=True)
        except Exception as e: print('retry', str(e)[-40:], flush=True)
        time.sleep(5 * (k + 1))
def tile(z, x, y):                             # ready-made map tiles of the same photos: fast
    for k in range(5):
        try:
            q = ses.get(TILES.format(z=z, x=x, y=y), timeout=40); im = cv2.imdecode(np.frombuffer(q.content, np.uint8), cv2.IMREAD_COLOR)
            if im is not None: return im
        except Exception: pass
        time.sleep(1 + k)
    return np.zeros((256, 256, 3), np.uint8)
WM = Transformer.from_crs(S['epsg'], 3857, always_xy=True)
def frame(cx, cz, hw, hl, W, H): u, v = np.meshgrid((np.arange(W) + .5) / W * 2 - 1, (np.arange(H) + .5) / H * 2 - 1); x, z = cx + u * hw, cz + v * hl; return A[0] + x * r[0] - z * f[0], A[1] + x * r[1] - z * f[1]      # top row is the far end (-z), left column is -x
def mosaic(cx, cz, hw, hl, W, H, z):
    E, N = frame(cx, cz, hw, hl, W, H); X, Y = WM.transform(E, N); C = 20037508.342789244; n = 256 * 2 ** z; px, py = (X + C) / (2 * C) * n, (C - Y) / (2 * C) * n; x0, y0 = int(px.min() // 256) - 1, int(py.min() // 256) - 1; x1, y1 = int(px.max() // 256) + 1, int(py.max() // 256) + 1; src = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256, 3), np.uint8); need = {(int(a), int(b)) for a, b in zip(px[::16, ::16].ravel() // 256, py[::16, ::16].ravel() // 256)}; need = {(a + i, b + j) for a, b in need for i in (-1, 0, 1) for j in (-1, 0, 1) if x0 <= a + i <= x1 and y0 <= b + j <= y1}
    with ThreadPoolExecutor(16) as ex:
        for (a, b), im in zip(need, ex.map(lambda q: tile(z, *q), need)): src[(b - y0) * 256:(b - y0 + 1) * 256, (a - x0) * 256:(a - x0 + 1) * 256] = im
    k = np.hypot(px[0, 1] - px[0, 0], py[0, 1] - py[0, 0]); print('mosaic zoom', z, len(need), 'tiles', src.shape, 'shrink', round(float(k), 2), 'mean', src.mean().round(1), flush=True); src = cv2.GaussianBlur(src, (0, 0), k * .45) if k > 1.2 else src
    return cv2.remap(src, (px - x0 * 256 - .5).astype(np.float32), (py - y0 * 256 - .5).astype(np.float32), cv2.INTER_CUBIC)
def live(cx, cz, hw, hl, W, H, res, bands, fmt, into, t=900):
    c = np.array([A + x * r - z * f for x in (cx - hw, cx + hw) for z in (cz - hl, cz + hl)]); lo, hi = c.min(0) - 50, c.max(0) + 50; n = np.ceil((hi - lo) / res).astype(int); ch = 1 if into.ndim == 2 else 3; src = np.zeros((n[1], n[0], ch), np.uint8); ok = np.zeros((n[1], n[0]), np.uint8); jobs = []
    for j in range(0, n[1], t):
        for i in range(0, n[0], t):
            w, h = int(min(t, n[0] - i)), int(min(t, n[1] - j)); X, Y = lo[0] + i * res, hi[1] - j * res; box = (X, Y - h * res, X + w * res, Y); q = np.array([[box[0], box[1]], [box[0], box[3]], [box[2], box[1]], [box[2], box[3]]]) - A; gx, gz = q @ r - cx, -(q @ f) - cz
            if gx.min() > hw or gx.max() < -hw or gz.min() > hl or gz.max() < -hl: continue
            jobs.append((abs((gx.min() + gx.max()) / 2 + cx) + abs((gz.min() + gz.max()) / 2) * .3, i, j, w, h, box))
    jobs.sort(); print('live', bands, len(jobs), 'pieces', flush=True)
    with ThreadPoolExecutor(3) as ex:
        for (_, i, j, w, h, box), im in zip(jobs, ex.map(lambda q: get(q[5], q[3], q[4], bands, fmt), jobs)):
            if im is None: continue
            im = im if im.ndim == 3 else im[..., None]; src[j:j + h, i:i + w] = im[..., :ch]; ok[j:j + h, i:i + w] = 255
    E, N = frame(cx, cz, hw, hl, W, H); mx, my = ((E - lo[0]) / res - .5).astype(np.float32), ((hi[1] - N) / res - .5).astype(np.float32); img = cv2.remap(src, mx, my, cv2.INTER_CUBIC); m = cv2.remap(cv2.erode(ok, np.ones((3, 3))), mx, my, cv2.INTER_LINEAR); print('covered', round(float((m > 250).mean()), 3), flush=True)
    into[m > 250] = img[m > 250]; return m
R = 15500; cz = -S['L'] / 2; far = mosaic(0, cz, R, R, 4096, 4096, 14); near = mosaic(0, -1100, 1500, 4500, 2048, 6144, 16)
for n2, im in (('far', far), ('near', near)): cv2.imwrite(f'{out}/{name}-{n2}-raw.jpg', im, [1, 90])
gi = np.zeros((2048, 2048, 3), np.uint8); mk = live(0, cz, R, R, 2048, 2048, 16, '1,3,2', 'png', gi); cv2.imwrite(f'{out}/{name}-gi.png', gi); cv2.imwrite(f'{out}/{name}-gi-ok.png', mk)     # green, near infrared, blue: water is dark in infrared
sharp = near.copy(); mk = live(0, -1100, 1500, 4500, 2048, 6144, 1.4, '0,1,2', 'jpg', sharp); cv2.imwrite(f'{out}/{name}-sharp-raw.jpg', sharp, [1, 92]); cv2.imwrite(f'{out}/{name}-sharp-ok.png', mk)
print({p: os.path.getsize(f'{out}/{p}') for p in os.listdir(out)})
