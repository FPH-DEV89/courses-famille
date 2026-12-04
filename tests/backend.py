"""Test backend: python tests/backend.py (utilise un foyer de test jetable, nettoye a la fin)."""
import json, secrets, urllib.request
BASE = 'https://nsejfmvmlgpnvcikyyub.supabase.co/rest/v1/'
K = open('anon.txt').read().strip()
F = 'test-' + secrets.token_urlsafe(16)

def rpc(fn, **a):
    a.setdefault('p_foyer', F)
    r = urllib.request.Request(BASE + 'rpc/' + fn, data=json.dumps(a).encode(),
        headers={'apikey': K, 'Authorization': 'Bearer ' + K, 'Content-Type': 'application/json'})
    b = urllib.request.urlopen(r).read()
    return json.loads(b) if b else None

L = rpc('listes_lire')
assert len(L) == 1 and L[0]['nom'] == 'Courses'
l1 = L[0]['id']
rpc('liste_creer', p_nom='Pharmacie'); rpc('liste_creer', p_nom='pharmacie')
assert len(rpc('listes_lire')) == 2, 'doublon de liste (casse)'
l2 = [x for x in rpc('listes_lire') if x['nom'] == 'Pharmacie'][0]['id']

rpc('article_ajouter', p_liste=l1, p_nom='Lait', p_rayon='Frais', p_qte='6', p_par='Flo')
rpc('article_ajouter', p_liste=l1, p_nom='lait', p_rayon='Frais', p_qte='', p_par='X')
a = rpc('articles_lire', p_liste=l1)
assert len(a) == 1 and a[0]['qte'] == '6' and a[0]['par'] == 'Flo', a
rpc('article_ajouter', p_liste=l2, p_nom='Doliprane', p_rayon='', p_qte='', p_par='Flo')
assert len(rpc('articles_lire', p_liste=l1)) == 1, 'fuite entre listes'

rpc('article_etat', p_id=a[0]['id'], p_coche=True); rpc('article_etat', p_id=a[0]['id'], p_coche=True)
assert rpc('articles_lire', p_liste=l1)[0]['coche'] is True, 'etat explicite'
rpc('coches_vider', p_liste=l1)
assert rpc('articles_lire', p_liste=l1) == []
fr = rpc('frequents_lire'); assert fr[0]['nom'] == 'Lait' and fr[0]['n'] == 1, fr
rpc('article_ajouter', p_liste=l1, p_nom='Lait', p_rayon='Frais', p_qte='', p_par='Flo')
rpc('article_etat', p_id=rpc('articles_lire', p_liste=l1)[0]['id'], p_coche=True); rpc('coches_vider', p_liste=l1)
assert rpc('frequents_lire')[0]['n'] == 2

rpc('presence_ping', p_par='Flo', p_actif=True)
assert rpc('presence_lire') == [{'par': 'Flo'}]
rpc('presence_ping', p_par='Flo', p_actif=False)
assert rpc('presence_lire') == []

rpc('menu_enregistrer', p_jour='2026-12-07', p_repas='midi', p_plat='Pates', p_ing=['Pates', 'Gruyere'])
rpc('menu_enregistrer', p_jour='2026-12-07', p_repas='soir', p_plat='Soupe', p_ing=['pates', 'Poireau'])
assert len(rpc('menus_lire', p_debut='2026-12-07')) == 2
for _ in range(2):  # relancer ne doit pas dupliquer
    rpc('menu_vers_liste', p_liste=l1, p_debut='2026-12-07', p_par='Menu')
n = sorted(x['nom'].lower() for x in rpc('articles_lire', p_liste=l1))
assert n == ['gruyere', 'pates', 'poireau'], n

assert rpc('articles_lire', p_foyer='trop-court', p_liste=l1) == []  # code < 16
assert rpc('articles_lire', p_foyer='autre-foyer-' + 'x' * 10, p_liste=l1) == []  # autre foyer
for t in ('articles', 'listes', 'habitudes', 'presence', 'menus'):
    r = urllib.request.Request(BASE + t + '?select=*', headers={'apikey': K, 'Authorization': 'Bearer ' + K})
    assert json.loads(urllib.request.urlopen(r).read()) == [], t + ' lisible en direct'
print('OK backend')
