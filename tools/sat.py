# Fetches real aerial photos (USGS NAIP, public domain) for an airport and turns them to match the game's runway.
#   python3 tools/sat.py spaceport out/      needs: pip install numpy opencv-python-headless requests pyproj
# Game frame: threshold at (0,0), landing toward -z, +x to the right.
import sys, os, time, base64, json, numpy as np, cv2, requests
from pyproj import Transformer; from concurrent.futures import ThreadPoolExecutor
SITES = {'spaceport': dict(a=(28.632752, -80.706062), b=(28.597026, -80.682680), L=4572, epsg=32617)}
URL = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage'
name, out = sys.argv[1], sys.argv[2]; S = SITES[name]; os.makedirs(out, exist_ok=True)
T = Transformer.from_crs(4326, S['epsg'], always_xy=True); A = np.array(T.transform(S['a'][1], S['a'][0])); B = np.array(T.transform(S['b'][1], S['b'][0])); f = (B - A) / np.linalg.norm(B - A); r = np.array([f[1], -f[0]]); print('surveyed length', np.linalg.norm(B - A), 'heading', np.degrees(np.arctan2(f[0], f[1])) % 360)
def get(x0, y0, x1, y1, w, h, bands, fmt):
    t0 = time.time()
    for k in range(6):
        try:
            q = requests.get(URL, params=dict(bbox=f'{x0},{y0},{x1},{y1}', bboxSR=S['epsg'], imageSR=S['epsg'], size=f'{w},{h}', format=fmt, bandIds=bands, interpolation='RSP_BilinearInterpolation', compressionQuality=92, f='image'), timeout=60)
            im = cv2.imdecode(np.frombuffer(q.content, np.uint8), cv2.IMREAD_UNCHANGED)
            if im is not None: print(bands, w, h, im.shape, round(im.mean(), 1), f'{time.time() - t0:.1f}s', flush=True); return im
            print('retry', q.status_code, q.content[:160], flush=True)
        except Exception as e: print('retry', str(e)[:120], flush=True)
        time.sleep(2 * (k + 1))
    raise SystemExit('could not fetch')
def layer(cx, cz, hw, hl, W, H, res):          # centre and half size in the game frame, output pixels, metres per source pixel
    c = np.array([A + x * r - z * f for x in (cx - hw, cx + hw) for z in (cz - hl, cz + hl)]); lo, hi = c.min(0) - 50, c.max(0) + 50; n = np.ceil((hi - lo) / res).astype(int); src = np.zeros((n[1], n[0], 4), np.uint8); t = 1000
    jobs = []
    for j in range(0, n[1], t):
        for i in range(0, n[0], t):
            w, h = int(min(t, n[0] - i)), int(min(t, n[1] - j)); x0, y1 = lo[0] + i * res, hi[1] - j * res; box = (x0, y1 - h * res, x0 + w * res, y1)
            q = np.array([[box[0], box[1]], [box[0], box[3]], [box[2], box[1]], [box[2], box[3]]]) - A; gx, gz = q @ r - cx, -(q @ f) - cz
            if gx.min() > hw or gx.max() < -hw or gz.min() > hl or gz.max() < -hl: continue       # corner the runway-aligned square doesn't touch
            jobs += [(i, j, w, h, box, '0,1,2', 'jpg'), (i, j, w, h, box, '3', 'png')]
    def one(q): i, j, w, h, box, bd, fm = q; return q, get(*box, w, h, bd, fm)
    with ThreadPoolExecutor(10) as ex:
        for (i, j, w, h, box, bd, fm), im in ex.map(one, jobs):
            if bd == '3': src[j:j + h, i:i + w, 3] = im if im.ndim == 2 else im[..., 0]
            else: src[j:j + h, i:i + w, :3] = im[..., :3] if im.ndim == 3 else im[..., None]
    # the picture's top row is the far end (-z), left column is -x
    u, v = np.meshgrid((np.arange(W) + .5) / W * 2 - 1, (np.arange(H) + .5) / H * 2 - 1); x, z = cx + u * hw, cz + v * hl
    E, N = A[0] + x * r[0] - z * f[0], A[1] + x * r[1] - z * f[1]; mx, my = ((E - lo[0]) / res - .5).astype(np.float32), ((hi[1] - N) / res - .5).astype(np.float32)
    k = hw * 2 / W / res; blur = cv2.GaussianBlur(src, (0, 0), k * .45) if k > 1.2 else src; return cv2.remap(blur, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
R = 15500; cz = -S['L'] / 2; far = layer(0, cz, R, R, 4096, 4096, 7.0); near = layer(0, -1100, 1500, 4500, 2048, 6144, 1.2)
g, ir = far[..., 1].astype(np.float32), far[..., 3].astype(np.float32); none = (far.max(-1) < 4); none = cv2.morphologyEx(none.astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9)))
ndwi = (g - ir) / (g + ir + 1); np.save(f'{out}/ndwi.npy', cv2.resize(ndwi, (1024, 1024), interpolation=cv2.INTER_AREA).astype(np.float16))
water = ((ndwi > .12) | (none > 0)).astype(np.uint8); water = cv2.morphologyEx(cv2.medianBlur(water, 5), cv2.MORPH_CLOSE, np.ones((3, 3)))
n, lab, st, _ = cv2.connectedComponentsWithStats(water); small = np.isin(lab, np.where(st[:, 4] < 60)[0]); water[small] = 0
for n2, im in (('far', far), ('near', near)): cv2.imwrite(f'{out}/{name}-{n2}-raw.jpg', im[..., :3], [1, 90])
cv2.imwrite(f'{out}/{name}-none.png', none * 255); cv2.imwrite(f'{out}/{name}-water.png', cv2.resize(water * 255, (2048, 2048), interpolation=cv2.INTER_AREA)); print('water share', water.mean(), 'no photo', none.mean()); print({p: os.path.getsize(f'{out}/{p}') for p in os.listdir(out)})
