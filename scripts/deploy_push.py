"""Deploie l'Edge Function push et ses secrets VAPID: python scripts/deploy_push.py"""
import json, os, urllib.request, urllib.error
P = 'nsejfmvmlgpnvcikyyub'
TOK = open(os.path.expandvars(r'%LOCALAPPDATA%\hermes\secrets\supabase_token.txt')).read().strip()
V = json.load(open('secrets/vapid.json'))
API = f'https://api.supabase.com/v1/projects/{P}/'

def call(path, data, ctype, **kw):
    r = urllib.request.Request(API + path, data=data, method='POST', headers={'Authorization': 'Bearer ' + TOK, 'Content-Type': ctype, 'User-Agent': 'courses', **kw})
    try: return urllib.request.urlopen(r).read().decode()[:300]
    except urllib.error.HTTPError as e: raise SystemExit('ERREUR ' + e.read()[:800].decode())

call('secrets', json.dumps([{'name': 'VAPID_PUBLIC', 'value': V['public']}, {'name': 'VAPID_PRIVATE', 'value': V['private']}]).encode(), 'application/json')
src = open('supabase/functions/push/index.ts', 'rb').read()
B = 'dep' + os.urandom(6).hex()
meta = json.dumps({'entrypoint_path': 'index.ts', 'name': 'push', 'verify_jwt': True}).encode()
body = (f'--{B}\r\nContent-Disposition: form-data; name="metadata"\r\nContent-Type: application/json\r\n\r\n'.encode() + meta +
        f'\r\n--{B}\r\nContent-Disposition: form-data; name="file"; filename="index.ts"\r\nContent-Type: application/typescript\r\n\r\n'.encode() + src + f'\r\n--{B}--\r\n'.encode())
print(call('functions/deploy?slug=push', body, f'multipart/form-data; boundary={B}'))
