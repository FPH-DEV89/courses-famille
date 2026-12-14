// Notifie l'AUTRE personne du foyer quand un article vient d'etre ajoute. Appel: POST {foyer, par}.
import webpush from "npm:web-push@3.6.7";

const URL_ = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = { apikey: KEY, Authorization: "Bearer " + KEY };
webpush.setVapidDetails("mailto:contact.fphweb@gmail.com", Deno.env.get("VAPID_PUBLIC")!, Deno.env.get("VAPID_PRIVATE")!);

const get = (q: string) => fetch(`${URL_}/rest/v1/${q}`, { headers: H }).then(r => { if (!r.ok) throw new Error(q + " " + r.status); return r.json(); });
const enc = encodeURIComponent;

Deno.serve(async req => {
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type" };
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const { foyer, par } = await req.json();
    if (typeof foyer !== "string" || foyer.length < 16 || typeof par !== "string" || !par) return new Response("bad", { status: 400, headers: cors });
    // Preuve d'un vrai ajout: un article de `par` cree il y a moins de 2 min (anti-spam, le texte vient de la base)
    const since = new Date(Date.now() - 120_000).toISOString();
    const [art] = await get(`articles?select=nom,qte&foyer=eq.${enc(foyer)}&par=eq.${enc(par)}&created_at=gte.${enc(since)}&order=created_at.desc&limit=1`);
    if (!art) return new Response(JSON.stringify({ sent: 0 }), { headers: cors });
    const abos = await get(`push_abos?select=endpoint,abo&foyer=eq.${enc(foyer)}&par=neq.${enc(par)}`);
    const payload = JSON.stringify({ title: "Courses", body: `${par} a ajouté ${art.qte ? art.qte + " " : ""}${art.nom}` });
    let sent = 0;
    await Promise.all(abos.map(async (a: { endpoint: string; abo: webpush.PushSubscription }) => {
      try { await webpush.sendNotification(a.abo, payload, { TTL: 3600 }); sent++; }
      catch (e) {
        // 404/410 = abonnement mort: on le retire; autre erreur: on garde
        if (e.statusCode === 404 || e.statusCode === 410)
          await fetch(`${URL_}/rest/v1/push_abos?foyer=eq.${enc(foyer)}&endpoint=eq.${enc(a.endpoint)}`, { method: "DELETE", headers: H });
      }
    }));
    return new Response(JSON.stringify({ sent }), { headers: cors });
  } catch (e) {
    return new Response(String(e), { status: 500, headers: cors });
  }
});
