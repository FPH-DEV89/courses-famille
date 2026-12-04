"""Applique un fichier SQL sur le projet Supabase courses: python scripts/sql.py migrations/02-v2.sql"""
import json, os, sys, urllib.request, urllib.error
P = 'nsejfmvmlgpnvcikyyub'
r = urllib.request.Request(f'https://api.supabase.com/v1/projects/{P}/database/query',
    data=json.dumps({'query': open(sys.argv[1], encoding='utf-8').read()}).encode(),
    headers={'Authorization': 'Bearer ' + os.environ['SUPABASE_ACCESS_TOKEN'], 'Content-Type': 'application/json', 'User-Agent': 'courses'})
try:
    print(urllib.request.urlopen(r).read()[:500].decode())
except urllib.error.HTTPError as e:
    print('ERREUR', e.read()[:800].decode()); sys.exit(1)
