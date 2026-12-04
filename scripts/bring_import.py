"""Importe l'export Bring dans l'appli: listes, articles a acheter, et historique -> Fréquents. Idempotent (dedoublonnage serveur)."""
import json, urllib.request
BASE = 'https://nsejfmvmlgpnvcikyyub.supabase.co/rest/v1/'
K = open('anon.txt').read().strip()
F = open('secrets/foyer.txt').read().strip()
SKIP = {'lampe', 'plat x2', 'plats', 'barbecue', 'glaçon', 'rondelles de ouate', 'croquettes philou'}  # pas des courses alimentaires recurrentes

def rpc(fn, **a):
    a['p_foyer'] = F
    r = urllib.request.Request(BASE + 'rpc/' + fn, data=json.dumps(a).encode(),
        headers={'apikey': K, 'Authorization': 'Bearer ' + K, 'Content-Type': 'application/json'})
    b = urllib.request.urlopen(r).read()
    return json.loads(b) if b else None

nom_liste = lambda n: {'Course': 'Courses'}.get(n, n.capitalize() if n.islower() else n)
export = json.load(open('secrets/bring_export.json', encoding='utf-8'))
for o in export:
    n = nom_liste(o['liste'])
    rpc('liste_creer', p_nom=n)
    lid = [l['id'] for l in rpc('listes_lire') if l['nom'].lower() == n.lower()][0]
    for nom, spec in o['a_acheter']:
        rpc('article_ajouter', p_liste=lid, p_nom=nom, p_rayon='', p_qte=(spec or '')[:20], p_par='Bring')
    print(n, '->', len(o['a_acheter']), 'articles')

vus = {}
for o in export:
    for nom, _ in o['recents']:
        k = nom.strip().lower()
        if k and k not in SKIP:
            vus[k] = nom.strip()
sql = "insert into habitudes(foyer,nom,rayon) values " + ",".join(
    "('%s','%s','Divers')" % (F, v.replace("'", "''")) for v in vus.values()) + " on conflict (foyer, lower(nom)) do nothing"
open('secrets/import-bring.sql', 'w', encoding='utf-8').write(sql)
print('fréquents à importer:', len(vus))
