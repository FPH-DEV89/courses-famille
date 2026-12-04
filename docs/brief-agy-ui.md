Tu travailles dans une petite web-app de liste de courses familiale (HTML/JS sans framework, sans dependance npm). Fichiers actuels: index.html (CSS + JS inline), manifest.json. Backend Supabase deja pret (ne touche PAS a migrations/, tests/backend.py, scripts/, secrets/, anon.txt, docs/). Francais partout dans l'UI. Pas de commentaire inutile.

OBJECTIF: refondre le frontend pour utiliser les NOUVELLES fonctions RPC et ajouter les fonctionnalites ci-dessous. Fais UN commit par etape (T0..T4), message court.

API (POST https://nsejfmvmlgpnvcikyyub.supabase.co/rest/v1/rpc/<fn>, en-tetes apikey + Authorization: Bearer <ANON>, ANON = la constante K deja dans index.html; corps JSON; toujours p_foyer = code du foyer). Reponse 204 = vide.
- listes_lire() -> [{id,foyer,nom}] ; liste_creer(p_nom)
- articles_lire(p_liste) -> [{id,nom,rayon,qte,par,coche,liste_id}]
- article_ajouter(p_liste,p_nom,p_rayon,p_qte,p_par) (dedoublonne cote serveur, casse ignoree) ; article_etat(p_id,p_coche boolean) ; article_supprimer(p_id) ; coches_vider(p_liste)
- frequents_lire() -> [{nom,rayon,n}] ; presence_ping(p_par,p_actif) ; presence_lire() -> [{par}] (gens en courses depuis < 2 min)
- menus_lire(p_debut 'YYYY-MM-DD' = lundi de la semaine) -> [{jour,repas('midi'|'soir'),plat,ingredients[]}] ; menu_enregistrer(p_jour,p_repas,p_plat,p_ing text[]) (plat vide = supprime) ; menu_vers_liste(p_liste,p_debut,p_par)
Les anciennes fonctions (liste, ajouter, basculer, supprimer, vider_coches) ne doivent plus etre utilisees.

T0 STRUCTURE: decouper en index.html (squelette + CSS), app.js (logique), emoji.js (les tables E/R, emo(), rayon() existantes, inchangees). Demander le prenom au 1er lancement (prompt), le garder dans localStorage.prenom. Tout texte utilisateur echappe avant innerHTML. N'ecris JAMAIS de regex avec \b dans une chaine JS.
T1 QUANTITES: fonction pure parseQte(s) -> {nom,qte}: "2 lait"->{lait,2} ; "lait x6"->{lait,x6}... plus precisement qte = le nombre/'xN'/'500g' repere en debut ou fin; "500g farine"->{farine,500g}; "Lait"->{Lait,''}; "3" seul -> nom '3', qte ''. Affiche qte en gras avant le nom. Utilise-la dans la saisie. Exporte-la pour test (window.parseQte).
T2 ONGLETS + FREQUENTS: barre d'onglets en bas ou en haut: Liste | Frequents | Menus. Frequents: liste des frequents_lire() avec emoji; un tap appelle article_ajouter (serveur gere le doublon) puis revient sur la liste.
T3 PRENOM + EN COURSES: p_par = prenom sur chaque ajout; afficher le prenom en petit gris a droite de chaque ligne. Bouton "Je fais les courses" (bascule): quand actif, presence_ping(prenom,true) toutes les 30 s; en le desactivant presence_ping(prenom,false). Bandeau vert en haut "<prenom> fait les courses" si presence_lire() contient quelqu'un d'autre que moi (lire dans la boucle de rafraichissement existante, 4 s).
T4 PLUSIEURS LISTES: onglets de listes en haut sous le titre (listes_lire), bouton "+" pour creer (prompt), la derniere liste choisie en localStorage. Toutes les operations visent la liste courante. Cocher = article_etat(id, !coche) avec etat explicite.
MENUS (dans l'onglet Menus): semaine courante (lundi->dimanche), navigation semaine precedente/suivante; 7 jours x midi/soir; tap sur une case = prompt "Plat" puis prompt "Ingredients (separes par des virgules)", enregistre via menu_enregistrer; case affichant plat; bouton "Ajouter les ingredients a la liste" -> menu_vers_liste(liste courante, lundi, prenom).

Garde: polling 4 s + visibilitychange, ?v=2 non requis, code foyer dans le hash puis localStorage comme actuellement.
NE FAIS PAS de hors-ligne ni de service worker (je m'en charge). Termine par un resume de ce qui est fait.
