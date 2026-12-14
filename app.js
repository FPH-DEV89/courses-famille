(() => {
  const U = "https://nsejfmvmlgpnvcikyyub.supabase.co/rest/v1/rpc/";
  const K = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5zZWpmbXZtbGdwbnZjaWt5eXViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzODAzMjIsImV4cCI6MjExMTk1NjMyMn0.Oc0sC22jrSkJRM0f_o6XwgDU5sRMh2j1mhVOSH37PV0";
  const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

  const QTE_TOKEN = "(?:[x×]\\s?\\d+|\\d+[x×]|\\d+(?:[.,]\\d+)?(?:\\s?(?:kg|mg|ml|cl|dl|g|l))?)";
  const RE_DEBUT_QTE = new RegExp("^(" + QTE_TOKEN + ")\\s+(.+)$", "i");
  const RE_FIN_QTE = new RegExp("^(.+?)\\s+(" + QTE_TOKEN + ")$", "i");

  const parseQte = s => {
    const t = String(s ?? "").trim();
    if (!t) return { nom: "", qte: "" };
    const m1 = RE_DEBUT_QTE.exec(t);
    if (m1) return { nom: m1[2].trim(), qte: m1[1].trim() };
    const m2 = RE_FIN_QTE.exec(t);
    if (m2) return { nom: m2[1].trim(), qte: m2[2].trim() };
    return { nom: t, qte: "" };
  };
  if (typeof window !== "undefined") window.parseQte = parseQte;

  const formatDate = d => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const j = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + j;
  };

  const formatCourt = d =>
    String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0");

  const lundiDe = date => {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
  };

  const ajouterJours = (date, n) => {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + n);
    return d;
  };

  const parseIngredients = s =>
    String(s ?? "")
      .split(",")
      .map(x => x.trim())
      .filter(Boolean);

  const formaterPresence = (presents, moi) => {
    const me = String(moi || "").trim().toLowerCase();
    const autres = (Array.isArray(presents) ? presents : [])
      .map(x => String(x?.par || "").trim())
      .filter(p => p && p.toLowerCase() !== me);
    if (!autres.length) return "";
    if (autres.length === 1) return autres[0] + " fait les courses";
    return autres.join(", ") + " font les courses";
  };

  const grouperArticles = articles => {
    const groupes = {};
    articles.forEach(x => {
      const cle = x.coche ? "✔ Pris" : (x.rayon && x.rayon !== "Divers" ? x.rayon : rayon(x.nom));
      (groupes[cle] ??= []).push(x);
    });
    const cles = Object.keys(groupes).sort((p, q) => (p === "✔ Pris") - (q === "✔ Pris") || p.localeCompare(q));
    return cles.map(cle => ({ titre: cle, items: groupes[cle] }));
  };

  let code = location.hash.slice(1) || localStorage.code;
  if (!code || code.length < 16) {
    code = (prompt("Code du foyer (16+ caractères, le même pour toute la famille) :") || "").trim();
  }
  if (code.length < 16) {
    document.body.innerHTML = "Code trop court. Recharge la page.";
    return;
  }
  localStorage.code = code;
  history.replaceState(0, "", location.pathname);

  let prenom = (localStorage.prenom || "").trim();
  if (!prenom) {
    prenom = (prompt("Ton prénom :") || "").trim().slice(0, 30);
    if (prenom) localStorage.prenom = prenom;
  }

  const rpc = async (fn, args = {}) => {
    const res = await fetch(U + fn, {
      method: "POST",
      headers: {
        apikey: K,
        Authorization: "Bearer " + K,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ p_foyer: code, ...args })
    });
    if (!res.ok) throw new Error("RPC " + fn + " " + res.status);
    return res.status === 204 ? null : res.json();
  };

  const lire = (k, d) => { try { return JSON.parse(localStorage[k] || d); } catch (_) { return JSON.parse(d); } };
  const file = () => lire("file", "[]");
  const setFile = f => { localStorage.file = JSON.stringify(f); };
  let flushing = false;
  // shortcut: une action rejetee par le serveur est abandonnee (pas de reessai), ok pour une liste de courses
  const flush = async () => {
    if (flushing) return;
    flushing = true;
    try {
      const f = file();
      while (f.length) {
        try { const { tmp, ...args } = f[0].args; await rpc(f[0].fn, args); } catch (e) { if (e instanceof TypeError) break; }
        f.shift();
        setFile(f);
      }
    } finally { flushing = false; }
  };
  const ecrire = async (fn, args, local) => {
    try {
      await flush();
      if (file().length) throw new TypeError("hors ligne");
      await rpc(fn, args);
    } catch (e) {
      if (!(e instanceof TypeError)) throw e;
      setFile([...file(), { fn, args }]);
      local();
      renderPresence();
    }
  };

  const savedListeId = Number(localStorage.listeId);
  const state = {
    onglet: "liste",
    listes: [],
    listeId: Number.isFinite(savedListeId) && savedListeId > 0 ? savedListeId : null,
    articles: [],
    frequents: [],
    presence: [],
    semaine: lundiDe(new Date()),
    menus: [],
    stockCat: "",
    stock: [],
    menuInfo: "",
    enCourses: false,
    busy: false
  };
  let presenceTimer = null;

  const elBandeau = document.getElementById("bandeau");
  const elBtnCourses = document.getElementById("btn-courses");
  const elListes = document.getElementById("listes");
  const elListe = document.getElementById("l");
  const elForm = document.getElementById("f");
  const elInput = document.getElementById("n");
  const elVider = document.getElementById("v");
  const elFreq = document.getElementById("freq");
  const elMenus = document.getElementById("menus");
  const elStock = document.getElementById("stock");
  const elTodo = document.getElementById("todo");
  const elTabs = document.getElementById("tabs");
  const vues = {
    liste: document.getElementById("vue-liste"),
    frequents: document.getElementById("vue-frequents"),
    menus: document.getElementById("vue-menus"),
    todo: document.getElementById("vue-todo"),
    stock: document.getElementById("vue-stock")
  };

  const renderPresence = () => {
    const n = file().length;
    const txt = n ? "Hors ligne : " + n + " modification(s) en attente" : formaterPresence(state.presence, prenom);
    elBandeau.hidden = !txt;
    elBandeau.textContent = txt;
  };

  const renderListes = () => {
    elListes.innerHTML = state.listes.map(l =>
      '<button type="button" class="ltab' + (Number(l.id) === state.listeId ? " on" : "") + '" data-lid="' + Number(l.id) + '">' + esc(l.nom) + "</button>"
    ).join("") + '<button type="button" class="ltab ltab-add" data-add-liste="1" aria-label="Nouvelle liste">+</button>';
  };

  const renderArticles = () => {
    const groupes = grouperArticles(state.articles);
    if (!groupes.length) {
      elListe.innerHTML = '<p class="vide">Liste vide.</p>';
      return;
    }
    elListe.innerHTML = groupes.map(g =>
      "<h2>" + esc(g.titre) + "</h2><ul>" + g.items.map(x =>
        '<li class="' + (x.coche ? "c" : "") + '" data-i="' + Number(x.id) + '">' +
        '<input type="checkbox" ' + (x.coche ? "checked" : "") + '>' +
        "<span>" + emo(x.nom) + " " + (x.qte ? "<strong>" + esc(x.qte) + "</strong> " : "") + esc(x.nom) + "</span>" +
        (x.par ? '<small class="par">' + esc(x.par) + "</small>" : "") +
        '<button class="x" type="button" aria-label="Supprimer">✕</button></li>'
      ).join("") + "</ul>"
    ).join("");
  };

  const renderFrequents = () => {
    if (!state.frequents.length) {
      elFreq.innerHTML = '<li class="vide">Aucun article fréquent pour le moment.</li>';
      return;
    }
    elFreq.innerHTML = state.frequents.map((x, idx) =>
      '<li data-idx="' + idx + '">' +
      "<span>" + emo(x.nom) + " " + esc(x.nom) + "</span>" +
      '<small class="cnt">×' + (Number(x.n) || 1) + "</small></li>"
    ).join("");
  };

  const renderMenus = () => {
    const parCle = {};
    state.menus.forEach(m => {
      parCle[m.jour + "|" + m.repas] = m;
    });
    const fin = ajouterJours(state.semaine, 6);
    const nav =
      '<div class="semaine-nav">' +
      '<button type="button" data-sem="-7" aria-label="Semaine précédente">‹</button>' +
      "<strong>Semaine du " + esc(formatCourt(state.semaine)) + " au " + esc(formatCourt(fin)) + "</strong>" +
      '<button type="button" data-sem="7" aria-label="Semaine suivante">›</button>' +
      "</div>";

    const caseHtml = (iso, repas, label) => {
      const m = parCle[iso + "|" + repas];
      const ings = m && Array.isArray(m.ingredients) && m.ingredients.length
        ? '<div class="ings">' + esc(m.ingredients.join(", ")) + "</div>"
        : "";
      return '<button type="button" class="case-menu' + (m ? " rempli" : "") + '" data-jour="' + iso + '" data-repas="' + repas + '">' +
        "<small>" + label + "</small>" +
        '<div class="plat">' + (m ? esc(m.plat) : "+") + "</div>" +
        ings + (m ? '<span class="avis">' + [[1, "👍"], [-1, "👎"]].map(([v, e]) =>
          '<span role="button" aria-label="' + (v > 0 ? "J'aime" : "Je n'aime pas") + '" data-avis="' + v + '"' + (m.avis === v ? ' class="on"' : "") + ">" + e + "</span>").join("") + "</span>" : "") + "</button>";
    };

    const joursHtml = JOURS.map((nomJour, i) => {
      const d = ajouterJours(state.semaine, i);
      const iso = formatDate(d);
      return '<div class="menu-jour">' +
        '<div class="jour-titre">' + nomJour + " <span>" + formatCourt(d) + "</span></div>" +
        '<div class="repas-row">' +
        caseHtml(iso, "midi", "Midi") +
        caseHtml(iso, "soir", "Soir") +
        "</div></div>";
    }).join("");

    elMenus.innerHTML = nav + joursHtml +
      '<button type="button" class="btn-menu-liste" data-vers-liste="1">Ajouter les ingrédients à la liste</button>' +
      (state.menuInfo ? '<p class="menu-info">' + esc(state.menuInfo) + "</p>" : "");
  };

  const elCat = document.getElementById("stock-cat");
  elCat.onchange = () => { state.stockCat = elCat.value; renderStock(); };
  const renderStock = () => {
    const auj = formatDate(new Date());
    const dans = d => Math.round((new Date(d) - new Date(auj)) / 864e5);
    const cats = [...new Set(state.stock.map(x => rayon(x.nom)))].sort();
    if (!cats.includes(state.stockCat)) state.stockCat = "";
    elCat.innerHTML = '<option value="">Toutes les catégories</option>' + cats.map(c => '<option value="' + esc(c) + '">' + esc(c) + "</option>").join("");
    const garde = state.stock.filter(x => !state.stockCat || rayon(x.nom) === state.stockCat);
    elCat.value = state.stockCat || "";
    elStock.innerHTML = garde.length ? garde.map(x => {
      const j = x.dlc ? dans(x.dlc) : null;
      const cl = j === null ? "" : j <= 1 ? " rouge" : j <= 4 ? " orange" : "";
      return '<li data-i="' + Number(x.id) + '"><span>' + emo(x.nom) + " " + esc(x.nom) + "</span>" +
        '<small class="dlc' + cl + '">' + (x.dlc ? (j < 0 ? "périmé " : "") + x.dlc.split("-").reverse().slice(0, 2).join("/") : "sans DLC") + "</small>" +
        '<button class="x" type="button" aria-label="Supprimer">✕</button></li>';
    }).join("") : '<li class="vide">Stock vide.</li>';
  };

  const renderTodo = () => {
    const auj = formatDate(new Date());
    const noms = [...new Set([prenom, ...state.todo.map(x => x.pour)].filter(Boolean))];
    document.getElementById("todo-noms").innerHTML = noms.map(n => '<option value="' + esc(n) + '">').join("");
    const grp = {};
    state.todo.forEach(x => {
      const k = x.fait ? "✔ Fait" : !x.echeance ? "Sans date" : x.echeance < auj ? "En retard" : x.echeance === auj ? "Aujourd'hui" : x.echeance.split("-").reverse().join("/");
      (grp[k] ??= []).push(x);
    });
    elTodo.innerHTML = state.todo.length ? Object.entries(grp).map(([k, a]) =>
      '<div class="todo-j' + (k === "En retard" ? " rouge" : "") + '">' + esc(k) + "</div><ul>" + a.map(x =>
        '<li data-i="' + Number(x.id) + '"' + (x.fait ? ' class="c"' : "") + '><input type="checkbox" aria-label="Fait"' + (x.fait ? " checked" : "") + "><span>" + esc(x.titre) + "</span>" +
        (x.pour ? '<small class="pour">' + esc(x.pour) + "</small>" : "") +
        '<button class="x" type="button" aria-label="Supprimer">✕</button></li>').join("") + "</ul>").join("") : '<li class="vide">Rien à faire 🎉</li>';
  };

  const setOnglet = tab => {
    if (!vues[tab]) return;
    state.onglet = tab;
    state.menuInfo = "";
    Object.keys(vues).forEach(k => {
      vues[k].hidden = k !== tab;
    });
    elForm.hidden = tab !== "liste";
    if (tab === "todo") state.todo = lire("cacheTodo", "[]"), renderTodo();
    if (tab === "stock") state.stock = lire("cacheStock", "[]"), renderStock();
    elTabs.querySelectorAll("button").forEach(btn => {
      btn.classList.toggle("on", btn.dataset.tab === tab);
    });
    load();
  };

  const refreshListes = async preferNom => {
    const listes = await rpc("listes_lire");
    if (!Array.isArray(listes) || !listes.length) return state.listeId;
    state.listes = listes;
    localStorage.cacheListes = JSON.stringify(listes);
    if (preferNom) {
      const creee = listes.find(l => l.nom.toLowerCase() === preferNom.toLowerCase());
      if (creee) state.listeId = Number(creee.id);
    }
    if (!listes.some(l => Number(l.id) === state.listeId)) {
      state.listeId = Number(listes[0].id);
    }
    localStorage.listeId = String(state.listeId);
    renderListes();
    return state.listeId;
  };

  const refreshPresence = async () => {
    try {
      const presents = await rpc("presence_lire");
      if (Array.isArray(presents)) {
        state.presence = presents;
        renderPresence();
      }
    } catch (_) {}
  };

  // relit la derniere liste connue et y rejoue la file d'attente (affichage hors ligne)
  const depuisCache = () => {
    if (state.onglet !== "liste") return;
    if (!state.listes.length) {
      state.listes = lire("cacheListes", "[]");
      if (state.listes.length) {
        if (!state.listes.some(l => Number(l.id) === state.listeId)) state.listeId = Number(state.listes[0].id);
        renderListes();
      }
    }
    if (!state.listeId) return;
    let a = lire("cacheArt" + state.listeId, "[]");
    file().forEach(({ fn, args }) => {
      if (fn === "article_ajouter" && args.p_liste === state.listeId)
        a.push({ id: args.tmp, nom: args.p_nom, rayon: args.p_rayon, qte: args.p_qte, par: args.p_par, coche: false });
      else if (fn === "article_etat") a = a.map(x => (x.id === args.p_id ? { ...x, coche: args.p_coche } : x));
      else if (fn === "article_supprimer") a = a.filter(x => x.id !== args.p_id);
      else if (fn === "coches_vider" && args.p_liste === state.listeId) a = a.filter(x => !x.coche);
    });
    state.articles = a;
    renderArticles();
  };

  const load = async () => {
    if (state.busy) return;
    await flush();
    renderPresence();
    if (file().length) {
      if (!state.articles.length) depuisCache();
      return;
    }
    try {
      const [listeId] = await Promise.all([refreshListes(), refreshPresence()]);
      if (state.onglet === "liste") {
        if (listeId === null) return;
        const articles = await rpc("articles_lire", { p_liste: listeId });
        if (!Array.isArray(articles)) return;
        state.articles = articles;
        localStorage["cacheArt" + listeId] = JSON.stringify(articles);
        renderArticles();
      } else if (state.onglet === "frequents") {
        const frequents = await rpc("frequents_lire");
        if (!Array.isArray(frequents)) return;
        state.frequents = frequents;
        renderFrequents();
      } else if (state.onglet === "todo") {
        const todo = await rpc("todo_lire");
        if (!Array.isArray(todo)) return;
        state.todo = todo;
        localStorage.cacheTodo = JSON.stringify(todo);
        renderTodo();
      } else if (state.onglet === "stock") {
        const stock = await rpc("stock_lire");
        if (!Array.isArray(stock)) return;
        state.stock = stock;
        localStorage.cacheStock = JSON.stringify(stock);
        renderStock();
      } else if (state.onglet === "menus") {
        const menus = await rpc("menus_lire", { p_debut: formatDate(state.semaine) });
        if (!Array.isArray(menus)) return;
        state.menus = menus;
        renderMenus();
      }
    } catch (_) {
      depuisCache();
    }
  };

  const pingPresence = actif => rpc("presence_ping", { p_par: prenom, p_actif: actif }).catch(() => {});

  elBtnCourses.onclick = async () => {
    if (!state.enCourses) {
      if (!prenom) {
        prenom = (prompt("Ton prénom :") || "").trim().slice(0, 30);
        if (!prenom) return;
        localStorage.prenom = prenom;
      }
      state.enCourses = true;
      elBtnCourses.classList.add("actif");
      elBtnCourses.setAttribute("aria-pressed", "true");
      await pingPresence(true);
      clearInterval(presenceTimer);
      presenceTimer = setInterval(() => pingPresence(true), 30000);
    } else {
      state.enCourses = false;
      elBtnCourses.classList.remove("actif");
      elBtnCourses.setAttribute("aria-pressed", "false");
      clearInterval(presenceTimer);
      presenceTimer = null;
      await pingPresence(false);
    }
  };

  elListes.onclick = async ev => {
    const addBtn = ev.target.closest("button[data-add-liste]");
    if (addBtn) {
      const nom = (prompt("Nom de la nouvelle liste :") || "").trim().slice(0, 40);
      if (!nom) return;
      state.busy = true;
      try {
        await rpc("liste_creer", { p_nom: nom });
        await refreshListes(nom);
      } finally {
        state.busy = false;
      }
      load();
      return;
    }
    const tabBtn = ev.target.closest("button[data-lid]");
    if (!tabBtn) return;
    const id = Number(tabBtn.dataset.lid);
    if (id === state.listeId) return;
    state.listeId = id;
    localStorage.listeId = String(id);
    state.menuInfo = "";
    renderListes();
    if (state.onglet === "liste") load();
  };

  elTabs.onclick = ev => {
    const btn = ev.target.closest("button[data-tab]");
    if (!btn) return;
    setOnglet(btn.dataset.tab);
  };

  elFreq.onclick = async ev => {
    const li = ev.target.closest("li[data-idx]");
    if (!li) return;
    const item = state.frequents[Number(li.dataset.idx)];
    if (!item) return;
    state.busy = true;
    try {
      const listeId = state.listeId ?? await refreshListes();
      if (listeId === null) return;
      await rpc("article_ajouter", {
        p_liste: listeId,
        p_nom: item.nom,
        p_rayon: item.rayon || rayon(item.nom),
        p_qte: "",
        p_par: prenom
      });
      notifier();
    } finally {
      state.busy = false;
    }
    setOnglet("liste");
  };

  // photo reduite (1280 px) puis lecture par l'Edge Function extract-label de TraqHACCP (nom + DLC)
  const SCAN = "https://hxwwihttelptohorakto.supabase.co/functions/v1/extract-label";
  const SCAN_K = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh4d3dpaHR0ZWxwdG9ob3Jha3RvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk3MDczODMsImV4cCI6MjEwNTI4MzM4M30.Px-2i-M0F135a0P1ZWzFIaZAidXGquQSo_a2I85C1xg";
  const lireEtiquette = async f => {
    const bmp = await createImageBitmap(f);
    const r = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * r); c.height = Math.round(bmp.height * r);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const res = await fetch(SCAN, {
      method: "POST",
      headers: { apikey: SCAN_K, Authorization: "Bearer " + SCAN_K, "Content-Type": "application/json" },
      body: JSON.stringify({ image: c.toDataURL("image/jpeg", 0.8).split(",")[1], mimeType: "image/jpeg" }),
      signal: AbortSignal.timeout(25000)
    });
    const j = await res.json();
    if (!res.ok || !j.success) throw new Error(j.error || "scan " + res.status);
    return j.data;
  };

  const ajouterStock = async (nom0, dlc0) => {
    const nom = (prompt("Produit", nom0) || "").trim().slice(0, 80);
    if (!nom) return;
    const dlc = (prompt("DLC (AAAA-MM-JJ, vide si aucune)", dlc0) || "").trim();
    if (dlc && !/^\d{4}-\d\d-\d\d$/.test(dlc)) return alert("Date invalide : " + dlc);
    await rpc("stock_ajouter", { p_nom: nom, p_dlc: dlc });
    load();
  };

  document.getElementById("stock-add").onclick = () => ajouterStock("", "");
  document.getElementById("scan").onchange = async ev => {
    const f = ev.target.files[0];
    ev.target.value = "";
    if (!f) return;
    let d = {};
    try { d = await lireEtiquette(f); } catch (e) { alert("Scan impossible (" + e.message + "), saisis à la main."); }
    ajouterStock(d.name || "", d.dlcDate || "");
  };

  document.getElementById("todo-f").onsubmit = async ev => {
    ev.preventDefault();
    const t = document.getElementById("todo-t"), d = document.getElementById("todo-d"), p = document.getElementById("todo-p");
    await rpc("todo_ajouter", { p_titre: t.value, p_echeance: d.value, p_pour: p.value });
    t.value = d.value = p.value = "";
    load();
  };

  elTodo.onclick = async ev => {
    const li = ev.target.closest("li[data-i]");
    if (!li) return;
    const p_id = Number(li.dataset.i);
    if (ev.target.classList.contains("x")) await rpc("todo_supprimer", { p_id });
    else if (ev.target.type === "checkbox") await rpc("todo_etat", { p_id, p_fait: ev.target.checked });
    else return;
    load();
  };

  elStock.onclick = async ev => {
    if (!ev.target.classList.contains("x")) return;
    await rpc("stock_supprimer", { p_id: Number(ev.target.closest("li").dataset.i) });
    load();
  };

  document.getElementById("recette-m").onclick = () => {
    const dlg = document.getElementById("recette"); dlg.close();
    const b = elMenus.querySelector('button[data-jour="' + dlg.dataset.jour + '"][data-repas="' + dlg.dataset.repas + '"]');
    b.dataset.edit = "1"; b.click(); delete b.dataset.edit;
  };
  elMenus.onclick = async ev => {
    const navBtn = ev.target.closest("button[data-sem]");
    if (navBtn) {
      state.semaine = ajouterJours(state.semaine, Number(navBtn.dataset.sem));
      state.menuInfo = "";
      load();
      return;
    }
    const versBtn = ev.target.closest("button[data-vers-liste]");
    if (versBtn) {
      state.busy = true;
      try {
        const listeId = state.listeId ?? await refreshListes();
        if (listeId === null) return;
        await rpc("menu_vers_liste", {
          p_liste: listeId,
          p_debut: formatDate(state.semaine),
          p_par: prenom
        });
        notifier();
        const listeCourante = state.listes.find(l => Number(l.id) === listeId);
        state.menuInfo = "Ingrédients ajoutés à " + (listeCourante ? listeCourante.nom : "la liste") + " ✔";
        renderMenus();
      } finally {
        state.busy = false;
      }
      return;
    }
    const caseBtn = ev.target.closest("button[data-jour]");
    if (!caseBtn) return;
    const jour = caseBtn.dataset.jour;
    const repas = caseBtn.dataset.repas;
    const pouce = ev.target.closest("[data-avis]");
    if (pouce) {
      const m = state.menus.find(x => x.jour === jour && x.repas === repas);
      const v = Number(pouce.dataset.avis);
      state.busy = true;
      try { await rpc("menu_avis", { p_jour: jour, p_repas: repas, p_avis: m && m.avis === v ? 0 : v }); } finally { state.busy = false; }
      load();
      return;
    }
    const existant = state.menus.find(m => m.jour === jour && m.repas === repas);
    if (existant && existant.recette && !caseBtn.dataset.edit) {
      document.getElementById("recette-t").textContent = existant.plat;
      document.getElementById("recette-c").textContent = existant.recette;
      const dlg = document.getElementById("recette");
      dlg.dataset.jour = jour; dlg.dataset.repas = repas;
      dlg.showModal();
      return;
    }
    const platRaw = prompt("Plat", existant ? existant.plat : "");
    if (platRaw === null) return;
    const plat = platRaw.trim().slice(0, 120);
    let ing = [];
    if (plat) {
      const defIng = existant && Array.isArray(existant.ingredients) ? existant.ingredients.join(", ") : "";
      const ingRaw = prompt("Ingrédients (séparés par des virgules)", defIng);
      if (ingRaw === null) return;
      ing = parseIngredients(ingRaw);
    }
    state.busy = true;
    try {
      await rpc("menu_enregistrer", {
        p_jour: jour,
        p_repas: repas,
        p_plat: plat,
        p_ing: ing
      });
    } finally {
      state.busy = false;
    }
    load();
  };

  elListe.onclick = async ev => {
    const li = ev.target.closest("li");
    if (!li) return;
    const id = Number(li.dataset.i);
    const article = state.articles.find(a => Number(a.id) === id);
    if (!article) return;
    state.busy = true;
    try {
      if (ev.target.classList.contains("x")) {
        await ecrire("article_supprimer", { p_id: id }, () => {
          state.articles = state.articles.filter(a => Number(a.id) !== id);
          // shortcut: un article cree hors ligne (id < 0) est retire de la file au lieu d'etre supprime sur le serveur
          setFile(file().filter(a => !(a.fn === "article_ajouter" && a.args.tmp === id && a.fn !== "article_supprimer")));
          renderArticles();
        });
      } else if (id > 0) { // shortcut: cocher un article cree hors ligne attend la synchro
        await ecrire("article_etat", { p_id: id, p_coche: !article.coche }, () => {
          article.coche = !article.coche;
          renderArticles();
        });
      }
    } finally {
      state.busy = false;
    }
    load();
  };

  elForm.onsubmit = async ev => {
    ev.preventDefault();
    const { nom, qte } = parseQte(elInput.value);
    elInput.value = "";
    if (!nom) return;
    state.busy = true;
    try {
      const listeId = state.listeId ?? await refreshListes();
      if (listeId === null) return;
      const args = { p_liste: listeId, p_nom: nom, p_rayon: rayon(nom), p_qte: qte, p_par: prenom };
      await ecrire("article_ajouter", args, () => {
        const tmp = -Date.now();
        setFile(file().map((a, i, t) => (i === t.length - 1 ? { ...a, args: { ...a.args, tmp } } : a)));
        state.articles.push({ id: tmp, nom, rayon: args.p_rayon, qte, par: prenom, coche: false, liste_id: listeId });
        renderArticles();
      });
      notifier();
    } finally {
      state.busy = false;
    }
    load();
  };

  elVider.onclick = async () => {
    if (state.listeId === null) return;
    state.busy = true;
    try {
      await ecrire("coches_vider", { p_liste: state.listeId }, () => {
        state.articles = state.articles.filter(a => !a.coche);
        renderArticles();
      });
    } finally {
      state.busy = false;
    }
    load();
  };

  // Web Push: l'autre personne est prevenue a chaque ajout (iOS >= 16.4, appli sur l'ecran d'accueil)
  const VAPID = "BCKMKnaX7_k-IraTEZV7PSZnXY8tanY6ZUsPpSRAV1w8DGI6obvjYK7bGsLxCjggLBg18birso3VQAvBR-R7mRc";
  const elNotif = document.getElementById("btn-notif");
  const abonner = async () => {
    const reg = await navigator.serviceWorker.ready;
    const key = Uint8Array.from(atob(VAPID.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
    const abo = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await rpc("push_abonner", { p_par: prenom, p_abo: abo.toJSON() });
  };
  const notifier = () => fetch(U.replace("/rest/v1/rpc/", "/functions/v1/push"), {
    method: "POST",
    headers: { apikey: K, Authorization: "Bearer " + K, "Content-Type": "application/json" },
    body: JSON.stringify({ foyer: code, par: prenom })
  }).catch(() => {});
  const pushOk = "serviceWorker" in navigator && "PushManager" in window;
  if (pushOk && Notification.permission === "granted") abonner().catch(() => {});
  else if (Notification.permission !== "denied") {
    elNotif.hidden = false;
    elNotif.onclick = async () => {
      if (!pushOk) return alert("Pour les notifications : iOS 16.4 minimum, puis Partager > Sur l'écran d'accueil, et rouvre l'appli depuis l'icône.");
      if (!prenom) return alert("Renseigne d'abord ton prénom (recharge la page).");
      try {
        if (await Notification.requestPermission() !== "granted") return;
        await abonner();
        elNotif.hidden = true;
      } catch (e) { alert("Notifications impossibles : " + e.message); }
    };
  }

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  window.addEventListener("online", load);
  load();
  setInterval(load, 4000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      if (state.enCourses && prenom) pingPresence(true);
      load();
    }
  });
})();
