// Genere les cles VAPID dans secrets/vapid.json (une seule fois): node scripts/vapid_gen.mjs
import { generateKeyPairSync } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
if (existsSync("secrets/vapid.json")) throw new Error("secrets/vapid.json existe deja (rotation = abonnements perdus)");
const j = generateKeyPairSync("ec", { namedCurve: "prime256v1" }).privateKey.export({ format: "jwk" });
const pub = Buffer.concat([Buffer.from([4]), Buffer.from(j.x, "base64url"), Buffer.from(j.y, "base64url")]).toString("base64url");
writeFileSync("secrets/vapid.json", JSON.stringify({ public: pub, private: j.d }));
console.log("ok, cle publique:", pub);
