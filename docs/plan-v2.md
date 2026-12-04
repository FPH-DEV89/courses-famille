# Courses famille v2: plan (7 fonctionnalités)

**Objectif:** couple = 2 iPhones, une appli de courses qui remplace Bring et y ajoute les menus de la semaine.
**Stack (inchangée):** HTML/JS sans framework, Supabase (projet `nsejfmvmlgpnvcikyyub`), GitHub Pages `FPH-DEV89/courses-famille`.
**Skills:** supabase-pages-mini-app (modèle d'accès par code), agy-cli-dev-delegation (code UI), security-hardening-checklist (RPC), webapp-testing (e2e), verification-before-completion (preuve avant de dire « fini »).

## Contraintes globales
- Accès: RLS activé SANS policy; tout passe par fonctions `security definer` qui exigent `length(p_foyer) >= 16`. Chaque nouvelle fonction: `revoke all from public; grant execute to anon`.
- Échapper tout texte utilisateur avant `innerHTML`. Pas de `\b` dans les chaînes JS (voir skill).
- Aucune dépendance npm dans l'appli. Français partout.
- Migrations SQL idempotentes dans `migrations/NN-nom.sql`, appliquées via l'API Management.
- Chaque tâche finit par: test e2e sur l'URL LIVE (session navigateur nommée), nettoyage des lignes de test, commit + push, vérif du fichier déployé par `curl`.
- Tout fichier précaché par `sw.js` modifié => incrémenter `CACHE_NAME`.

## Structure de fichiers (T0)
- `index.html` (squelette + CSS), `app.js` (logique), `emoji.js` (mots → émojis/rayons), `sw.js` (cache hors ligne), `manifest.json`.
- `tests/e2e.mjs`: scénario Playwright (PLAYWRIGHT_MODULE=C:/Users/Admin/pw-tools/node_modules/playwright) contre l'URL live avec le code du foyer de test.

## T0: socle + prénom (prérequis de 2, 6)
- Découper `index.html` en `app.js` / `emoji.js`. Demander le prénom au 1er lancement, stocké dans `localStorage.prenom`.
- Test: rechargement => le prénom n'est plus demandé; l'ajout d'un article fonctionne comme avant.

## T1: quantités (#3)
- SQL: `alter table articles add column qte text`; `ajouter(p_foyer,p_nom,p_rayon,p_qte)`.
- `parseQte(s) -> {nom,qte}` dans `app.js`: « 2 lait », « lait x6 », « farine 500g ». Affichage: qte en gras avant le nom.
- Tests unitaires de `parseQte` dans `tests/e2e.mjs` (assert): « 2 lait », « lait x6 », « 500g farine », « 3 » (nom vide refusé), « Lait » (qte vide).

## T2: fréquents (#1)
- SQL: table `habitudes(foyer, nom, rayon, n int, derniere timestamptz, primary key(foyer,nom))`. `vider_coches` fait l'upsert (n+1) AVANT de supprimer. Fonction `frequents(p_foyer)` renvoie les 30 plus fréquents.
- UI: onglet « Fréquents »; un tap remet l'article sur la liste (sans doublon si déjà présent non coché).
- Test: ajouter, cocher, vider => apparaît dans Fréquents avec n=1; retap => sur la liste; 2e tap => pas de doublon.

## T3: qui a ajouté + « en courses » (#2)
- SQL: `articles.par text`; table `presence(foyer, par, vu timestamptz)`; `courses_en_cours(p_foyer,p_par)` (heartbeat) et `liste(...)` renvoie aussi qui est en courses (vu < 2 min).
- UI: prénom discret sur chaque ligne; bouton « Je fais les courses » (heartbeat 30 s, bandeau chez l'autre « Prénom est en courses »).
- Test: deux sessions de navigateur, prénoms différents; le bandeau apparaît chez B après le clic chez A et disparaît 2 min après l'arrêt.

## T4: plusieurs listes (#4)
- SQL: table `listes(id, foyer, nom)`; `articles.liste_id` (migration: liste « Courses » par défaut pour l'existant); toutes les fonctions prennent `p_liste`.
- UI: onglets en haut (Supermarché, Marché, Pharmacie + « + »).
- Test: un article ajouté dans « Pharmacie » n'apparaît pas dans « Supermarché »; la migration garde les articles existants.

## T5: menus de la semaine (#5)
- SQL: table `menus(id, foyer, jour date, repas text check in ('midi','soir'), plat text, ingredients text[])`; fonctions `menus(p_foyer, p_debut date)`, `menu_enregistrer`, `menu_vers_liste(p_foyer, p_liste, p_debut)` (ajoute les ingrédients absents).
- UI: onglet « Menus » (7 jours x midi/soir, éditable) + bouton « Ajouter les ingrédients à la liste ».
- Hermes: cron samedi 17h (Europe/Paris) propose le menu, l'écrit en base avec la clé service (`secrets/`), et m'envoie un résumé Telegram. Contraintes de menu: réponses de Florian aux 3 questions (exclusions, nb de repas, budget).
- Test: remplir 2 plats, « ajouter à la liste » => les ingrédients arrivent une seule fois (relancer = pas de doublon).

## T6: hors ligne (#6)
- `sw.js`: cache du squelette (stale-while-revalidate). `app.js`: copie locale de la dernière liste + file d'actions en attente (`localStorage.file`) rejouée dans l'ordre au retour du réseau; l'identifiant local temporaire est remplacé par l'id serveur.
- Test: Playwright `context.setOffline(true)`, ajouter + cocher, repasser en ligne => l'autre session voit les changements, sans doublon.

## T7: notifications (#7), après T1-T6, avec feu vert
- Web Push iOS: exige iOS >= 16.4 ET l'appli installée sur l'écran d'accueil. Il faut: clés VAPID, abonnement stocké (`push_abos(foyer, par, abo jsonb)`), `sw.js` (événement `push`), et une Edge Function déclenchée à l'ajout d'article qui envoie à l'AUTRE personne.
- Risque: seul point que je ne peux pas valider sans les iPhones réels. Point de décision après T6.
- Test: abonnement des deux iPhones par vous; ajout d'un article chez l'un => notification chez l'autre.

## Ordre et exécution
T0 → T1 → T2 → T3 → T4 → T5 → T6 → T7. Chaque tâche = livrable testé et en ligne; vous pouvez essayer entre deux.
Code UI: délégué à `agy` (worktree par tâche, brief numéroté, relecture de tout le diff avant fusion). SQL, sécurité, tests et déploiement: moi. Les tâches touchent toutes `app.js`, donc exécution en série, pas en parallèle.

## Review Focus (ce qui peut mordre)
- Deux personnes cochent le même article en même temps: `basculer` inverse l'état; préférer `coche = p_etat` explicite (corriger en T0/T3).
- Articles identiques ajoutés deux fois (« Lait » + « lait »): dédoublonnage insensible à la casse (T1).
- Migration T4: aucune perte des articles existants (test sur copie des données).
- Code du foyer perdu ou fuité: prévoir une fonction de rotation du code (hors plan, à ajouter si besoin).
- Hors ligne puis conflit de suppression (l'autre a vidé les articles cochés): l'action rejouée sur un id disparu est ignorée sans erreur.
