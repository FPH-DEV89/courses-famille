(() => {
  const U = "https://nsejfmvmlgpnvcikyyub.supabase.co/rest/v1/rpc/";
  const K = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5zZWpmbXZtbGdwbnZjaWt5eXViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzODAzMjIsImV4cCI6MjExMTk1NjMyMn0.Oc0sC22jrSkJRM0f_o6XwgDU5sRMh2j1mhVOSH37PV0";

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
      const cle = x.coche ? "✔ Pris" : (x.rayon || "Divers");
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

  const state = {
    onglet: "liste",
    listeId: null,
    articles: [],
    frequents: [],
    presence: [],
    enCourses: false,
    busy: false
  };
  let presenceTimer = null;

  const elBandeau = document.getElementById("bandeau");
  const elBtnCourses = document.getElementById("btn-courses");
  const elListe = document.getElementById("l");
  const elForm = document.getElementById("f");
  const elInput = document.getElementById("n");
  const elVider = document.getElementById("v");
  const elFreq = document.getElementById("freq");
  const elMenus = document.getElementById("menus");
  const elTabs = document.getElementById("tabs");
  const vues = {
    liste: document.getElementById("vue-liste"),
    frequents: document.getElementById("vue-frequents"),
    menus: document.getElementById("vue-menus")
  };

  const renderPresence = () => {
    const txt = formaterPresence(state.presence, prenom);
    elBandeau.hidden = !txt;
    elBandeau.textContent = txt;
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
    elMenus.innerHTML = '<p class="vide">Menus de la semaine.</p>';
  };

  const setOnglet = tab => {
    if (!vues[tab]) return;
    state.onglet = tab;
    Object.keys(vues).forEach(k => {
      vues[k].hidden = k !== tab;
    });
    elForm.hidden = tab !== "liste";
    elTabs.querySelectorAll("button").forEach(btn => {
      btn.classList.toggle("on", btn.dataset.tab === tab);
    });
    load();
  };

  const ensureListe = async () => {
    if (state.listeId !== null) return state.listeId;
    const listes = await rpc("listes_lire");
    if (Array.isArray(listes) && listes.length) {
      state.listeId = listes[0].id;
    }
    return state.listeId;
  };

  const refreshPresence = async () => {
    const presents = await rpc("presence_lire");
    if (Array.isArray(presents)) {
      state.presence = presents;
      renderPresence();
    }
  };

  const load = async () => {
    if (state.busy) return;
    try {
      await refreshPresence();
      if (state.onglet === "liste") {
        const listeId = await ensureListe();
        if (listeId === null) return;
        const articles = await rpc("articles_lire", { p_liste: listeId });
        if (!Array.isArray(articles)) return;
        state.articles = articles;
        renderArticles();
      } else if (state.onglet === "frequents") {
        const frequents = await rpc("frequents_lire");
        if (!Array.isArray(frequents)) return;
        state.frequents = frequents;
        renderFrequents();
      } else {
        renderMenus();
      }
    } catch (_) {}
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
      const listeId = await ensureListe();
      if (listeId === null) return;
      await rpc("article_ajouter", {
        p_liste: listeId,
        p_nom: item.nom,
        p_rayon: item.rayon || rayon(item.nom),
        p_qte: "",
        p_par: prenom
      });
    } finally {
      state.busy = false;
    }
    setOnglet("liste");
  };

  elListe.onclick = async ev => {
    const li = ev.target.closest("li");
    if (!li) return;
    const id = Number(li.dataset.i);
    const article = state.articles.find(a => a.id === id);
    if (!article) return;
    state.busy = true;
    try {
      if (ev.target.classList.contains("x")) {
        await rpc("article_supprimer", { p_id: id });
      } else {
        await rpc("article_etat", { p_id: id, p_coche: !article.coche });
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
      const listeId = await ensureListe();
      if (listeId === null) return;
      await rpc("article_ajouter", {
        p_liste: listeId,
        p_nom: nom,
        p_rayon: rayon(nom),
        p_qte: qte,
        p_par: prenom
      });
    } finally {
      state.busy = false;
    }
    load();
  };

  elVider.onclick = async () => {
    if (state.listeId === null) return;
    state.busy = true;
    try {
      await rpc("coches_vider", { p_liste: state.listeId });
    } finally {
      state.busy = false;
    }
    load();
  };

  load();
  setInterval(load, 4000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      if (state.enCourses && prenom) pingPresence(true);
      load();
    }
  });
})();
