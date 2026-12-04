"""Lit les listes Bring (lecture seule). Identifiants dans secrets/bring.xml. Usage: .venv-bring/Scripts/python.exe scripts/bring_lire.py"""
import asyncio, json, aiohttp
import xml.etree.ElementTree as ET
from bring_api import Bring

r = ET.parse('secrets/bring.xml').getroot()

async def main():
    async with aiohttp.ClientSession() as s:
        b = Bring(s, r.findtext('email'), r.findtext('password'))
        await b.login()
        out = []
        for l in (await b.load_lists()).lists:
            it = await b.get_list(l.listUuid)
            out.append({'liste': l.name,
                        'a_acheter': [(i.itemId, i.specification) for i in it.items.purchase],
                        'recents': [(i.itemId, i.specification) for i in it.items.recently]})
        json.dump(out, open('secrets/bring_export.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        for o in out:
            print(o['liste'], '- a acheter:', len(o['a_acheter']), '- recents:', len(o['recents']))

try:
    asyncio.run(main())
except Exception as e:
    print('ERREUR', type(e).__name__, str(e)[:200])
