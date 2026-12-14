// Test T7: node tests/push.mjs (foyer jetable; SUPABASE_ACCESS_TOKEN requis pour compter les lignes)
import { createECDH, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const P = "nsejfmvmlgpnvcikyyub", B = `https://${P}.supabase.co/`;
const K = readFileSync("anon.txt", "utf8").trim();
const F = "test-" + randomBytes(16).toString("base64url");
const H = { apikey: K, Authorization: "Bearer " + K, "Content-Type": "application/json" };
const post = (path, body) => fetch(B + path, { method: "POST", headers: H, body: JSON.stringify(body) });
const rpc = (fn, a) => post("rest/v1/rpc/" + fn, { p_foyer: F, ...a });
const sql = q => fetch(`https://api.supabase.com/v1/projects/${P}/database/query`, { method: "POST",
  headers: { Authorization: "Bearer " + process.env.SUPABASE_ACCESS_TOKEN, "Content-Type": "application/json", "User-Agent": "courses" },
  body: JSON.stringify({ query: q }) }).then(r => r.json());
const ecdh = createECDH("prime256v1"); ecdh.generateKeys();
const abo = (ep) => ({ endpoint: ep, keys: { p256dh: ecdh.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") } });
const n = async () => Number((await sql(`select count(*) c from push_abos where foyer='${F}'`))[0].c);

try {
  // abonnement refuse: endpoint non https, foyer trop court
  await rpc("push_abonner", { p_par: "A", p_abo: abo("http://x.test/a") });
  await post("rest/v1/rpc/push_abonner", { p_foyer: "court", p_par: "A", p_abo: abo("https://x.test/a") });
  assert.equal(await n(), 0, "abonnement invalide accepte");
  // abonnement A (endpoint qui repond 410 = mort) et idempotence
  await rpc("push_abonner", { p_par: "A", p_abo: abo("https://httpbin.org/status/410") });
  await rpc("push_abonner", { p_par: "A", p_abo: abo("https://httpbin.org/status/410") });
  assert.equal(await n(), 1, "doublon d'abonnement");
  // foyer invalide => 400 ; B n'a rien ajoute => aucun envoi
  assert.equal((await post("functions/v1/push", { foyer: "court", par: "B" })).status, 400);
  assert.deepEqual(await (await post("functions/v1/push", { foyer: F, par: "B" })).json(), { sent: 0 });
  assert.equal(await n(), 1, "envoi sans article");
  // B ajoute un article => push vers A: l'endpoint 410 est tente puis l'abonnement est supprime
  const L = await (await rpc("listes_lire", {})).json();
  await rpc("article_ajouter", { p_liste: L[0].id, p_nom: "Lait", p_rayon: "Frais", p_qte: "2", p_par: "B" });
  const r = await post("functions/v1/push", { foyer: F, par: "B" });
  assert.equal(r.status, 200, await r.text());
  assert.equal(await n(), 0, "abonnement mort (410) non supprime: le push n'a pas ete tente");
  // B n'est pas notifie de ses propres ajouts
  await rpc("push_abonner", { p_par: "B", p_abo: abo("https://httpbin.org/status/410") });
  await post("functions/v1/push", { foyer: F, par: "B" });
  assert.equal(await n(), 1, "B notifie de son propre ajout");
  console.log("OK push");
} finally {
  await sql(`delete from push_abos where foyer='${F}'; delete from articles where foyer='${F}'; delete from listes where foyer='${F}'`);
}
