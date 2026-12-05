"""Construit db/<3 premiers caractères hex>.json à partir de la base d'avions OpenSky.
Lancé par .github/workflows/base-avions.yml (GitHub a accès à Internet, pas le navigateur ni le relais).
Chaque fichier : {hex: [immat, msn, n° de ligne, construction, 1er vol, moteurs, immatriculé depuis,
catégorie, propriétaire, exploitant, constructeur, modèle, type OACI]}"""
import csv, io, json, os, re, sys, urllib.request, zipfile, xml.etree.ElementTree as ET

UA = {'User-Agent': 'contrail-db-builder (github.com/nolanberclaz-sketch/contrail)'}
def get(url, t=600):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=t) as r:
        return r.read()

def candidates():
    # 1) le plus récent « aircraft-database-complete-AAAA-MM.csv » du dépôt S3 public d'OpenSky
    try:
        x = get('https://s3.opensky-network.org/data-samples?list-type=2&prefix=metadata/', 60)
        keys = [e.text for e in ET.fromstring(x).iter() if e.tag.endswith('Key')]
        keys = sorted(k for k in keys if re.search(r'aircraft-database-complete-\d{4}-\d{2}\.csv$', k))
        for k in reversed(keys[-3:]):
            yield 'https://s3.opensky-network.org/data-samples/' + k
    except Exception as e:
        print('liste S3 impossible :', e)
    # 2) anciennes adresses
    yield 'https://opensky-network.org/datasets/metadata/aircraftDatabase.csv'
    yield 'https://opensky-network.org/datasets/metadata/aircraftDatabase.zip'

raw = None
for u in candidates():
    try:
        print('essai', u); raw = get(u)
        if u.endswith('.zip'):
            z = zipfile.ZipFile(io.BytesIO(raw)); raw = z.read([n for n in z.namelist() if n.endswith('.csv')][0])
        if len(raw) > 5_000_000:
            print('ok', len(raw), 'octets'); break
    except Exception as e:
        print('échec :', e)
    raw = None
if raw is None:
    sys.exit('Aucune source OpenSky disponible')

text = raw.decode('utf-8', 'replace')
first = text.split('\n', 1)[0]
q = "'" if first.startswith("'") else '"'
rd = csv.reader(io.StringIO(text), quotechar=q)
head = [h.strip().strip("'\"").lower() for h in next(rd)]
ix = {h: i for i, h in enumerate(head)}
def col(r, *names):
    for n in names:
        i = ix.get(n)
        if i is not None and i < len(r):
            v = r[i].strip()
            if v and v.lower() not in ('none', 'null', 'nan', 'unknown'):
                return v
    return ''

shards, n = {}, 0
for r in rd:
    hx = col(r, 'icao24').lower()
    if not re.fullmatch(r'[0-9a-f]{6}', hx):
        continue
    rec = [col(r, 'registration'), col(r, 'serialnumber'), col(r, 'linenumber'), col(r, 'built'),
           col(r, 'firstflightdate'), col(r, 'engines'), col(r, 'registered'), col(r, 'categorydescription'),
           col(r, 'owner'), col(r, 'operator'), col(r, 'manufacturername'), col(r, 'model'), col(r, 'typecode')]
    if not any(rec[1:8]):
        continue          # rien d'utile en plus de ce que donnent adsbdb / adsb.lol
    while rec and rec[-1] == '':
        rec.pop()
    shards.setdefault(hx[:3], {})[hx] = rec; n += 1

os.makedirs('db', exist_ok=True)
for f in os.listdir('db'):
    if f.endswith('.json'):
        os.remove(os.path.join('db', f))
for k, v in shards.items():
    with open(f'db/{k}.json', 'w', encoding='utf-8') as fh:
        json.dump(v, fh, ensure_ascii=False, separators=(',', ':'))
json.dump({'avions': n, 'fichiers': len(shards), 'source': u}, open('db/_info.json', 'w'))
print(n, 'avions dans', len(shards), 'fichiers')
