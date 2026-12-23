# Checks which free photo sources answer, and saves a sample of each.
import requests, os, csv, io, re, math, sys
os.makedirs('raw', exist_ok=True); g = lambda u, **k: requests.get(u, timeout=60, headers={'user-agent': 'FullFlaps/1.0 (fullflaps.app)'}, **k)
def tile(lat, lon, z): n = 2 ** z; return int((lon + 180) / 360 * n), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
R = list(csv.DictReader(io.StringIO(g('https://davidmegginson.github.io/ourairports-data/runways.csv').text)))
for a in ['KMCO', 'LOWI', 'NZQN', 'KEDW', 'KLAS', 'KDEN', 'EGLL', 'BIKF', 'ENTC', 'RJCC', 'TNCM', 'KTTS']:
    for r in R:
        if r['airport_ident'] == a: print(a, *[r[k] for k in ('length_ft', 'width_ft', 'le_ident', 'le_latitude_deg', 'le_longitude_deg', 'le_elevation_ft', 'le_displaced_threshold_ft', 'he_ident', 'he_latitude_deg', 'he_longitude_deg', 'he_elevation_ft', 'he_displaced_threshold_ft')])
S = {'maarten': (18.041, -63.109, 16, 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}'),
     'innsbruck': (47.26, 11.344, 16, 'https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg'),
     'eox_london': (51.4647, -.46, 14, 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'),
     'eox_tromso': (69.683, 18.919, 14, 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'),
     'eox_maarten': (18.041, -63.109, 14, 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'),
     'jrc': (18.041, -63.109, 13, 'https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/{z}/{x}/{y}.png'),
     'dem': (47.26, 11.344, 12, 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'),
     'usgs_vegas': (36.08, -115.14, 16, 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}')}
for k, (la, lo, z, u) in S.items():
    x, y = tile(la, lo, z)
    for i in range(3):
        for j in range(3):
            try: r = g(u.format(z=z, x=x + i - 1, y=y + j - 1)); open(f'raw/{k}_{i}{j}', 'wb').write(r.content); (i == j == 1) and print(k, r.status_code, len(r.content), r.headers.get('content-type'))
            except Exception as e: print(k, str(e)[:120])
B = 'https://nz-imagery.s3.ap-southeast-2.amazonaws.com/'; t = g(B + '?list-type=2&prefix=otago/&delimiter=/').text; P = re.findall(r'<Prefix>(otago/[^<]+)</Prefix>', t); print(P)
for p in P:
    if re.search('queenstown|otago_20', p): q = g(B + f'?list-type=2&prefix={p}rgb/2193/&max-keys=5').text; print(p, re.findall(r'<Key>([^<]+)</Key>', q)[:5], g(B + p + 'rgb/2193/collection.json').text[:900])
