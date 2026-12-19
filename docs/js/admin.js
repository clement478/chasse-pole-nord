/* =====================================================================
   Page d'administration — réservée à l'organisateur
   (le mot de passe est vérifié par le serveur ; cette page seule ne
   révèle rien)
   ===================================================================== */
(function () {
  "use strict";

  var API = (window.CHASSE_API || "").replace(/\/+$/, "");
  var CLE = "pn25:admin";
  var mdp = null;
  try { mdp = window.sessionStorage.getItem(CLE); } catch (e) { /* rien */ }

  var CFG = null, RAPPORT = null, PERSO = false, VERSION = 0;
  var sale = false;
  var onglet = "suivi";
  var parcoursActif = "etoile";
  var ouverts = {};          // <details> ouverts (conservés lors des rafraîchissements)
  var minuteur = null;

  var $ = function (id) { return document.getElementById(id); };
  var contenu = $("contenu");

  /* ---------------------------------------------------------------
     Outils
     --------------------------------------------------------------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function get(obj, path) {
    return path.split(".").reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }
  function set(obj, path, val) {
    var ks = path.split("."), o = obj;
    for (var i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null) o[ks[i]] = {}; o = o[ks[i]]; }
    o[ks[ks.length - 1]] = val;
  }
  function appel(chemin, methode, corps) {
    return fetch(API + chemin, {
      method: methode || "GET",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + mdp },
      body: corps === undefined ? undefined : JSON.stringify(corps)
    }).then(function (r) { return r.json().then(function (j) { return { status: r.status, j: j }; }); });
  }
  function heure(t) { return t ? new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—"; }
  function duree(ms) {
    var s = Math.round(ms / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60), j = Math.floor(h / 24);
    if (j > 0) return j + " j " + (h % 24) + " h";
    if (h > 0) return h + " h " + (m % 60) + " min";
    return m > 0 ? m + " min " + (s % 60) + " s" : s + " s";
  }
  function heureSeule(t) { return new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }); }
  // Intitulé du séparateur de jour dans l'historique
  function libelleJour(t, now) {
    var d = new Date(t), n = new Date(now), hier = new Date(now);
    hier.setDate(n.getDate() - 1);
    if (d.toDateString() === n.toDateString()) return "Aujourd'hui";
    if (d.toDateString() === hier.toDateString()) return "Hier";
    var l = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    return l.charAt(0).toUpperCase() + l.slice(1);
  }
  // Heure seule si c'est aujourd'hui, sinon jour/mois + heure (chasse sur plusieurs jours)
  function quand(t, now) {
    if (!t) return "—";
    var d = new Date(t), n = new Date(now || Date.now());
    var h = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    if (d.toDateString() === n.toDateString()) return h;
    return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }) + " " + h;
  }
  function ilYa(t, now) {
    if (!t) return "aucune activité";
    var d = Math.max(0, now - t);
    if (d < 60000) return "il y a " + Math.round(d / 1000) + " s";
    if (d < 3600000) return "il y a " + Math.round(d / 60000) + " min";
    if (d < 86400000) return "il y a " + Math.floor(d / 3600000) + " h " + Math.round((d % 3600000) / 60000) + " min";
    return "il y a " + Math.floor(d / 86400000) + " j " + Math.floor((d % 86400000) / 3600000) + " h";
  }

  function marquerSale(v) {
    sale = v;
    $("barre-enregistrer").hidden = !v;
    $("msg-enregistrer").textContent = "Modifications non enregistrées";
  }
  window.addEventListener("beforeunload", function (e) { if (sale) { e.preventDefault(); e.returnValue = ""; } });

  /* ---------------------------------------------------------------
     Connexion
     --------------------------------------------------------------- */
  function afficherAppli() {
    $("connexion").hidden = true; $("appli").hidden = false; $("deconnexion").hidden = false;
  }
  function connecter(motDePasse, echec) {
    mdp = motDePasse;
    return appel("/api/admin/ping").then(function (r) {
      if (!r.j.ok) { mdp = null; if (echec) echec(r.j.message || "Accès refusé."); return; }
      try { window.sessionStorage.setItem(CLE, mdp); } catch (e) { /* rien */ }
      return chargerConfig().then(function () { afficherAppli(); aller("suivi"); });
    }).catch(function () { mdp = null; if (echec) echec("Serveur injoignable. Vérifiez l'adresse dans js/config.js."); });
  }
  $("form-connexion").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("err-connexion"); err.hidden = true;
    connecter($("mdp").value, function (m) { err.textContent = m; err.hidden = false; });
  });
  $("deconnexion").addEventListener("click", function () {
    try { window.sessionStorage.removeItem(CLE); } catch (e) { /* rien */ }
    window.location.reload();
  });

  function chargerConfig() {
    return appel("/api/admin/config").then(function (r) {
      if (!r.j.ok) throw new Error("config");
      CFG = r.j.config; RAPPORT = r.j.rapport; PERSO = r.j.personnalisee; VERSION = r.j.version;
    });
  }

  /* ---------------------------------------------------------------
     Navigation par onglets
     --------------------------------------------------------------- */
  $("onglets").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-onglet]");
    if (b) aller(b.getAttribute("data-onglet"));
  });
  function aller(nom) {
    onglet = nom;
    if (minuteur) { clearInterval(minuteur); minuteur = null; }
    Array.prototype.forEach.call($("onglets").querySelectorAll("button"), function (b) {
      b.classList.toggle("actif", b.getAttribute("data-onglet") === nom);
    });
    if (nom === "suivi") { vueSuivi(); minuteur = setInterval(function () { if (onglet === "suivi") rafraichirSuivi(); }, 8000); }
    else if (nom === "parcours") vueParcours();
    else if (nom === "textes") vueTextes();
    else if (nom === "cartes") vueCartes();
    else if (nom === "secours") vueSecours();
    else vueOutils();
  }

  /* ---------------------------------------------------------------
     Suivi en direct
     --------------------------------------------------------------- */
  function vueSuivi() {
    contenu.innerHTML = '<div class="bloc"><h2>Suivi en direct</h2><div id="alertes"></div><p class="petit" id="maj-suivi">Chargement…</p>' +
      '<p class="no-print" id="zone-notif"></p><div id="fiches"></div></div>';
    majBoutonNotif();
    rafraichirSuivi();
  }
  function rafraichirSuivi() {
    appel("/api/admin/suivi").then(function (r) {
      if (!r.j.ok || onglet !== "suivi") return;
      var now = r.j.now, h = "";
      traiterAlertes(r.j);
      r.j.parcours.forEach(function (p) {
        var segs = "";
        for (var k = 0; k < p.total; k++) segs += '<span class="piece' + (k < p.resolues ? " faite" : k === p.resolues && !p.termine ? " courante" : "") + '"></span>';
        var jourPrec = null, lignes = "";
        p.historique.slice().reverse().forEach(function (e) {
          var jour = new Date(e.t).toDateString();
          if (jour !== jourPrec) { lignes += '<li class="jour"><span>' + esc(libelleJour(e.t, now)) + "</span></li>"; jourPrec = jour; }
          lignes += '<li class="' + esc(e.k) + '"><time>' + heureSeule(e.t) + "</time><span>" + esc(e.txt) + (e.d ? " (en " + duree(e.d) + ")" : "") + "</span></li>";
        });
        var attente = p.blocage.phase === "attente" && !p.termine;
        h += '<section class="fiche" data-id="' + esc(p.id) + '"><header><h3>' + esc(p.nom) + " · dossier " + esc(p.dossier) + "</h3>" +
          '<span class="badge ' + (p.pret ? "ok" : "ko") + '">' + (p.pret ? "PRÊT" : "INCOMPLET") + "</span></header>" +
          '<p class="gros-etat">' + esc(p.etape) + "</p>" +
          '<div class="pieces" aria-hidden="true">' + segs + "</div>" +
          '<p class="stats">' + p.resolues + " énigme" + (p.resolues > 1 ? "s" : "") + " résolue" + (p.resolues > 1 ? "s" : "") + " sur " + p.total +
          " · " + p.erreurs + " erreur" + (p.erreurs > 1 ? "s" : "") + " de saisie · " + p.indicesUtilises + " indice" + (p.indicesUtilises > 1 ? "s" : "") + " demandé" + (p.indicesUtilises > 1 ? "s" : "") + "</p>" +
          (p.pauseMs > 0 ? '<p class="stats" style="color:#8a6a12"><b>Pause d\'essais en cours</b> (' + Math.ceil(p.pauseMs / 1000) + " s restantes)</p>" : "") +
          (p.enigmeEnCours ? '<p class="stats">Sur l\'énigme ' + p.enigmeEnCours + " depuis " + duree(p.bloqueMs) + "</p>" : "") +
          '<p class="stats">' + (p.t0 ? "Ouvert " + (quand(p.t0, now).length > 8 ? "le " : "à ") + quand(p.t0, now) + " · dernière activité " + ilYa(p.derniere, now) : "Pas encore ouvert par l'enfant") + "</p>" +
          '<div class="actions">' +
          '<button type="button" data-act="reculer">← Étape précédente</button>' +
          '<button type="button" data-act="avancer">Étape suivante →</button>' +
          '<button type="button" data-act="finir-blocage"' + (attente ? "" : " disabled") + ">Terminer le contrôle technique</button>" +
          '<button type="button" data-act="debloquer"' + (p.pauseMs > 0 ? "" : " disabled") + ">Lever la pause d'essais</button>" +
          '<button type="button" class="danger" data-act="reset">Réinitialiser ce parcours</button></div>' +
          '<details class="histo" data-histo="' + esc(p.id) + '"' + (ouverts["histo-" + p.id] ? " open" : "") + "><summary>Historique détaillé (" + p.historique.length + ")</summary><ul>" + (lignes || "<li><span>Rien pour l'instant.</span></li>") + "</ul></details></section>";
      });
      $("fiches").innerHTML = h;
      $("maj-suivi").textContent = "Mis à jour à " + heure(now) + " (actualisation automatique toutes les 8 secondes).";
    }).catch(function () { var m = $("maj-suivi"); if (m) m.textContent = "Serveur injoignable."; });
  }
  contenu.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]");
    var fiche = e.target.closest(".fiche");
    if (!b || !fiche || onglet !== "suivi") return;
    var act = b.getAttribute("data-act"), id = fiche.getAttribute("data-id");
    if (act === "reset" && !window.confirm("Réinitialiser entièrement le parcours " + id.toUpperCase() + " ? La progression de l'enfant sera perdue.")) return;
    b.disabled = true;
    appel("/api/admin/action", "POST", { parcours: id, action: act }).then(function () { rafraichirSuivi(); });
  });
  contenu.addEventListener("toggle", function (e) {
    var d = e.target;
    if (d.matches && d.matches("details.histo")) ouverts["histo-" + d.getAttribute("data-histo")] = d.open;
    if (d.matches && d.matches("details.enigme")) ouverts[d.getAttribute("data-cle")] = d.open;
  }, true);

  /* ---------------------------------------------------------------
     Alertes de blocage et notifications
     --------------------------------------------------------------- */
  var dejaNotifie = {};      // une notification par parcours, énigme et palier de seuil
  var etatPrecedent = {};    // pour détecter la fin d'un parcours
  var titreInitial = document.title;
  function notifier(titre, corps) {
    try { if ("Notification" in window && Notification.permission === "granted") new Notification(titre, { body: corps }); } catch (e) { /* rien */ }
  }
  function majBoutonNotif() {
    var z = $("zone-notif");
    if (!z) return;
    if (!("Notification" in window)) { z.innerHTML = '<span class="petit">Les notifications ne sont pas disponibles sur ce navigateur : l\'alerte reste affichée en haut de cette page.</span>'; return; }
    if (Notification.permission === "granted") { z.innerHTML = '<span class="petit">🔔 Notifications activées tant que cette page reste ouverte.</span>'; return; }
    if (Notification.permission === "denied") { z.innerHTML = '<span class="petit">Notifications bloquées dans le navigateur : l\'alerte reste affichée en haut de cette page.</span>'; return; }
    z.innerHTML = '<button type="button" class="btn-petit" id="activer-notif">Activer les notifications</button> <span class="petit">Pour être prévenu d\'un blocage ou d\'une fin de parcours, laissez cette page ouverte.</span>';
    $("activer-notif").addEventListener("click", function () { Notification.requestPermission().then(majBoutonNotif); });
  }
  function traiterAlertes(data) {
    var seuil = (data.seuilAlerteMin || 0) * 60000, html = "", nb = 0;
    data.parcours.forEach(function (p) {
      if (seuil > 0 && p.enigmeEnCours && p.bloqueMs >= seuil) {
        nb++;
        html += '<div class="rapport-box warn"><b>⚠ ' + esc(p.nom) + " bloqué" + "</b> sur l'énigme " + p.enigmeEnCours + " depuis " + duree(p.bloqueMs) + ".</div>";
        var palier = p.id + ":" + p.enigmeEnCours + ":" + Math.floor(p.bloqueMs / seuil);
        if (!dejaNotifie[palier]) { dejaNotifie[palier] = true; notifier(p.nom + " semble bloqué", "Énigme " + p.enigmeEnCours + " depuis " + duree(p.bloqueMs)); }
      }
      if (p.termine && etatPrecedent[p.id] === false) {
        html += '<div class="rapport-box ok"><b>✔ ' + esc(p.nom) + "</b> a terminé son parcours.</div>";
        notifier(p.nom + " a terminé", "Le parcours est terminé.");
      } else if (p.termine) {
        html += '<div class="rapport-box ok"><b>✔ ' + esc(p.nom) + "</b> a terminé son parcours.</div>";
      }
      etatPrecedent[p.id] = !!p.termine;
    });
    var zone = $("alertes");
    if (zone) zone.innerHTML = html;
    document.title = (nb ? "⚠ (" + nb + ") " : "") + titreInitial;
  }

  /* ---------------------------------------------------------------
     Champs de formulaire génériques (liés à un chemin dans CFG)
     --------------------------------------------------------------- */
  function valeurAffichee(type, v) {
    if (type === "lignes") return (Array.isArray(v) ? v : []).join("\n");
    if (type === "speciales") return (Array.isArray(v) ? v : []).map(function (x) { return x.reponse + " = " + x.message; }).join("\n");
    return v == null ? "" : v;
  }
  function champ(path, label, o) {
    o = o || {};
    var type = o.type || "ligne";
    var v = valeurAffichee(type, get(CFG, path));
    var aide = o.aide ? "<small>" + esc(o.aide) + "</small>" : "";
    var attrs = ' data-path="' + esc(path) + '" data-type="' + esc(type) + '"';
    var champHtml;
    if (type === "choix") {
      champHtml = "<select" + attrs + ">" + o.options.map(function (op) {
        return '<option value="' + esc(op[0]) + '"' + (String(v) === op[0] ? " selected" : "") + ">" + esc(op[1]) + "</option>";
      }).join("") + "</select>";
    } else if (type === "ligne" || type === "nombre") {
      champHtml = '<input' + attrs + ' type="' + (type === "nombre" ? "number" : "text") + '" value="' + esc(v) + '" style="text-transform:none;letter-spacing:0;font-family:inherit">';
    } else {
      champHtml = "<textarea" + attrs + ' rows="' + (o.rows || 4) + '">' + esc(v) + "</textarea>";
    }
    return '<label class="champ-a"><span>' + esc(label) + "</span>" + champHtml + aide + "</label>";
  }
  function lireChamp(el) {
    var type = el.getAttribute("data-type"), v = el.value;
    if (type === "nombre") return v === "" ? "" : Number(v);
    if (type === "choix" && (v === "true" || v === "false")) return v === "true";
    if (type === "lignes") return v.split("\n").map(function (l) { return l.replace(/\s+$/, ""); });
    if (type === "speciales") {
      return v.split("\n").map(function (l) {
        var i = l.indexOf("=");
        if (i < 1) return null;
        return { reponse: l.slice(0, i).trim(), message: l.slice(i + 1).trim() };
      }).filter(function (x) { return x && x.reponse && x.message; });
    }
    return v;
  }
  contenu.addEventListener("input", function (e) {
    var el = e.target;
    if (!el.getAttribute || !el.getAttribute("data-path")) return;
    set(CFG, el.getAttribute("data-path"), lireChamp(el));
    marquerSale(true);
  });
  contenu.addEventListener("change", function (e) {
    var el = e.target;
    if (el.tagName === "SELECT" && el.getAttribute("data-path")) { set(CFG, el.getAttribute("data-path"), el.value); marquerSale(true); }
  });

  /* ---------------------------------------------------------------
     Onglet Parcours
     --------------------------------------------------------------- */
  var PRESENTATIONS = [["texte", "Texte simple"], ["poeme", "Poème / lignes espacées"], ["reference", "Référence (titre + horaire)"], ["coordonnees", "Coordonnées (police fixe)"], ["faux", "Faux indice (encadré)"]];

  function vueParcours() {
    var ids = Object.keys(CFG.parcours);
    if (ids.indexOf(parcoursActif) < 0) parcoursActif = ids[0];
    var base = "parcours." + parcoursActif;
    var p = CFG.parcours[parcoursActif];
    var h = '<div class="bloc"><h2>Parcours</h2><div class="sous-onglets">' + ids.map(function (id) {
      return '<button type="button" data-parcours="' + esc(id) + '" class="' + (id === parcoursActif ? "actif" : "") + '">' + esc(CFG.parcours[id].nom || id) + "</button>";
    }).join("") + "</div>" + rapportParcoursHtml(parcoursActif) +
      '<div class="grille2">' + champ(base + ".nom", "Nom du parcours") +
      champ(base + ".dossier", "Numéro de dossier", { aide: "À imprimer sous le QR code. L'enfant le saisit après l'écran d'accueil : c'est ce qui l'enferme dans son parcours." }) + "</div>" +
      "<h3>Écran de bienvenue (après la saisie du numéro de dossier)</h3>" +
      '<p class="petit">Laissez le titre et le texte vides pour supprimer cet écran.</p>' +
      champ(base + ".bienvenue.titre", "Titre", { aide: "Variables : {nom} (nom du parcours) et {dossier} (numéro). Elles suivent automatiquement un changement de nom." }) +
      champ(base + ".bienvenue.texte", "Texte", { type: "texte", rows: 4, aide: "Variables : {nom} et {dossier}." }) +
      champ(base + ".bienvenue.bouton", "Bouton") +
      "<h3>Énigmes (" + p.enigmes.length + ")</h3>";
    p.enigmes.forEach(function (e, i) {
      var b = base + ".enigmes." + i, cle = "enigme-" + parcoursActif + "-" + i, finale = i === p.enigmes.length - 1;
      var apercu = String(e.texte || "").replace(/\s+/g, " ").slice(0, 70);
      h += '<details class="enigme" data-cle="' + cle + '"' + (ouverts[cle] ? " open" : "") + "><summary><span>Énigme " + (i + 1) + (finale ? " (finale)" : "") + "</span><small>" + esc(apercu || "à compléter") + "</small></summary><div class=\"interieur\">" +
        champ(b + ".texte", "Énigme (texte affiché à l'enfant)", { type: "texte", rows: 6 }) +
        '<div class="grille2">' +
        champ(b + ".presentation", "Présentation", { type: "choix", options: PRESENTATIONS }) +
        champ(b + ".cachette", "Cachette (pour vous seul, jamais envoyée à l'enfant)") + "</div>" +
        champ(b + ".codes", finale ? "Réponse(s) acceptée(s)" : "Code(s) accepté(s) : un par ligne", { type: "lignes", rows: 2, aide: finale ? "La bonne réponse attendue. Majuscules, accents et espaces sont ignorés." : "Le code relevé dans la cachette. Majuscules, accents, espaces et tirets sont ignorés. Ne sera jamais visible dans le site public." }) +
        (finale ? champ(b + ".messageSucces", "Message affiché quand la réponse est juste", { aide: "Phrase qui indique la cachette finale." }) : "") +
        champ(b + ".indices", "Indices de Courgette : un par ligne, dans l'ordre", { type: "lignes", rows: 5, aide: "Chaque clic sur « Demander un indice » révèle la ligne suivante. Mélangez les utiles et les inutiles." }) +
        champ(b + ".reponsesSpeciales", "Réponses spéciales (ne valident pas) : « réponse = message »", { type: "speciales", rows: 4, aide: finale ? "Pour les autres couleurs préférées de la famille, une par ligne : couleur = message." : "Facultatif : un message sur mesure pour une saisie précise." }) +
        champ(b + ".messagesErreur", "Messages en cas d'erreur (facultatif)", { type: "lignes", rows: 3, aide: "S'il est vide, les messages généraux (onglet Textes) sont utilisés." }) +
        "</div></details>";
    });
    h += "</div>";
    contenu.innerHTML = h;
  }
  contenu.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-parcours]");
    if (b && onglet === "parcours") { parcoursActif = b.getAttribute("data-parcours"); vueParcours(); }
  });

  function rapportParcoursHtml(id) {
    var r = RAPPORT && RAPPORT.parcours && RAPPORT.parcours[id];
    if (!r) return "";
    if (r.pret) return '<div class="rapport-box ok">✔ Ce parcours est complet : les enfants peuvent l\'ouvrir.</div>';
    return '<div class="rapport-box warn"><b>Parcours fermé aux enfants tant qu\'il est incomplet.</b> À compléter :<ul>' + r.manques.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul></div>";
  }

  /* ---------------------------------------------------------------
     Onglet Textes
     --------------------------------------------------------------- */
  function bloc(titre, champs, intro) {
    return '<div class="bloc"><h2>' + esc(titre) + "</h2>" + (intro ? '<p class="petit">' + intro + "</p>" : "") + champs.join("") + "</div>";
  }
  function vueTextes() {
    var T = "textes.", B = "blocage.", h = "";
    h += bloc("Contrôle technique : messages qui défilent", [
      champ(B + "etape3.messages", "Messages (un par ligne)", { type: "lignes", rows: 12, aide: "Ils s'affichent l'un après l'autre sous le compte à rebours, en boucle." }),
      champ(B + "etape3.messageToutesLesSecondes", "Changer de message toutes les … secondes", { type: "nombre" })
    ]);
    h += bloc("Réglages du jeu", [
      '<div class="grille2">' +
      champ("reglages.delaiPremierIndiceSecondes", "Délai avant le premier indice (secondes)", { type: "nombre", aide: "Temps écoulé depuis le début de l'énigme. 0 = disponible tout de suite." }) +
      champ("reglages.delaiIndiceSecondes", "Délai entre deux indices (secondes)", { type: "nombre", aide: "Le bouton affiche un compte à rebours entre deux indices. 0 = aucun délai." }) +
      champ("reglages.essaisAvantPause", "Erreurs de code avant une pause", { type: "nombre", aide: "Erreurs consécutives sur une énigme. 0 = pas de limite." }) +
      champ("reglages.pauseSecondes", "Durée de la pause (secondes)", { type: "nombre" }) +
      champ("reglages.essaisNumero", "Numéros de dossier erronés avant blocage", { type: "nombre", aide: "Par adresse réseau (le Wi-Fi de la maison compte pour une seule). 0 = pas de limite." }) +
      champ("reglages.pauseNumeroSecondes", "Durée du blocage des numéros (secondes)", { type: "nombre" }) +
      champ("reglages.alerteBlocageMinutes", "Alerte si un enfant reste sur une énigme plus de … minutes", { type: "nombre", aide: "Affichée dans l'onglet Suivi, avec notification si vous l'avez activée. 0 = pas d'alerte." }) + "</div>"
    ], "Ces réglages s'appliquent immédiatement après l'enregistrement.");
    h += bloc("Procédure de validation (blocage)", [
      '<div class="grille2">' +
      champ(B + "apres", "Placée après l'énigme n° (1 à 5)", { type: "nombre", aide: "Évitez de la mettre juste avant l'énigme farceuse." }) +
      champ(B + "dureeSecondes", "Durée en secondes", { type: "nombre", aide: "900 = 15 minutes. Mettez 10 pour vos essais, puis remettez 900." }) + "</div>"
    ]);
    ["etape1", "etape2", "etape3", "resultat"].forEach(function (k) {
      var titres = { etape1: "Étape 1 : formulaire", etape2: "Étape 2 : récapitulatif", etape3: "Étape 3 : compte à rebours", resultat: "Résultat" };
      var champs = {
        etape1: [["pastille", "Étiquette"], ["titre", "Titre"], ["intro", "Introduction"], ["bouton", "Bouton"], ["erreur", "Message si le formulaire est incomplet"]],
        etape2: [["pastille", "Étiquette"], ["titre", "Titre"], ["intro", "Introduction"], ["titreAnalyse", "Titre du récapitulatif"], ["messagePause", "Message du lutin en pause"], ["bouton", "Bouton"]],
        etape3: [["pastille", "Étiquette"], ["titre", "Titre"], ["intro", "Introduction"], ["bouton", "Bouton"], ["noteBas", "Note en bas de page"], ["tropTot", "Message si le résultat est demandé trop tôt"]],
        resultat: [["pastille", "Étiquette"], ["gros", "Grande phrase"], ["ligne1", "Ligne 1"], ["ligne2", "Ligne 2"], ["cloture", "Texte de clôture"], ["bouton", "Bouton"]]
      }[k];
      h += bloc(titres[k], champs.map(function (c) { return champ(B + k + "." + c[0], c[1], { type: ["intro", "cloture", "ligne2", "messagePause", "erreur"].indexOf(c[0]) >= 0 ? "texte" : "ligne", rows: 3 }); }));
    });
    h += bloc("Questions du formulaire (5)", CFG.blocage.questions.map(function (q, i) {
      return "<h3>Question " + (i + 1) + "</h3>" + champ(B + "questions." + i + ".texte", "Question") +
        champ(B + "questions." + i + ".libelle", "Libellé court (récapitulatif de l'étape 2)") +
        champ(B + "questions." + i + ".reponses", "Réponses proposées (une par ligne)", { type: "lignes", rows: 4 });
    }), "Le formulaire n'a aucune influence sur la suite : seules les réponses sont reprises dans le récapitulatif.");
    h += bloc("Certificat de fin", [
      champ("textes.certificat.actif", "Afficher le bouton « certificat » à la fin du parcours", { type: "choix", options: [["true", "Oui"], ["false", "Non"]] }),
      champ("textes.certificat.bouton", "Texte du bouton"),
      champ("textes.certificat.sousTitre", "Sous-titre"),
      champ("textes.certificat.titre", "Titre"),
      champ("textes.certificat.texte", "Texte du certificat", { type: "texte", rows: 5, aide: "Variables : {dossier} {parcours} {duree} {erreurs} {indices}" }),
      champ("textes.certificat.pied", "Pied (suivi de la date)"),
      champ("textes.certificat.signature", "Signature"),
      champ("textes.certificat.libelleNom", "Libellé du champ nom"),
      champ("textes.certificat.placeholderNom", "Exemple du champ nom"),
      champ("textes.certificat.imprimer", "Bouton d'impression"),
      champ("textes.certificat.retour", "Lien de retour")
    ], "Le nom saisi par l'enfant n'est ni enregistré ni envoyé : il n'apparaît que sur son écran.");
    h += bloc("Écran d'accueil", [
      champ(T + "accueil.pastille", "Étiquette"),
      champ(T + "accueil.introduction", "Texte du Père Noël", { type: "texte", rows: 10 }),
      champ(T + "accueil.delegation", "Texte sur Courgette", { type: "texte", rows: 5 }),
      champ(T + "accueil.titreDossier", "Titre de la zone de saisie"),
      champ(T + "accueil.libelleDossier", "Libellé du champ"),
      champ(T + "accueil.aideDossier", "Aide sous le champ"),
      champ(T + "accueil.placeholderDossier", "Texte d'exemple du champ"),
      champ(T + "accueil.bouton", "Bouton"),
      champ(T + "accueil.dossierInconnu", "Message : numéro inconnu", { type: "texte", rows: 2 }),
      champ(T + "accueil.dossierFerme", "Message : parcours pas encore ouvert", { type: "texte", rows: 2 }),
      champ(T + "accueil.tropDessais", "Message : trop de numéros erronés", { type: "texte", rows: 2, aide: "Variable : {secondes}" })
    ]);
    h += bloc("Énigmes : libellés", ["libelleCode", "placeholderCode", "libelleReponse", "placeholderReponse", "boutonValider", "boutonIndice", "attenteIndice", "indiceTropTot", "titreIndices", "plusDindice", "titreFin", "retour"].map(function (k) {
      var noms = { libelleCode: "Libellé du champ code", placeholderCode: "Exemple du champ code", libelleReponse: "Libellé du champ de la dernière énigme", placeholderReponse: "Exemple du champ de la dernière énigme", boutonValider: "Bouton de validation", boutonIndice: "Bouton indice", attenteIndice: "Bouton indice pendant le délai ({temps})", indiceTropTot: "Message si l'indice est demandé trop tôt ({temps})", titreIndices: "Titre de la zone des indices", plusDindice: "Message : plus d'indice", titreFin: "Étiquette de fin de parcours", retour: "Lien de retour à l'accueil" };
      return champ(T + "enigme." + k, noms[k]);
    }));
    h += bloc("Messages de validation", [
      champ(T + "validation.erreurs", "Messages d'erreur (un par ligne, utilisés à tour de rôle)", { type: "lignes", rows: 4 }),
      champ(T + "validation.pause", "Message de pause après trop d'erreurs", { type: "texte", rows: 2, aide: "Variable : {secondes}" }),
      champ(T + "validation.succes", "Messages de réussite (deux lignes)", { type: "lignes", rows: 3 }),
      champ(T + "validation.boutonSuite", "Bouton après une réussite")
    ]);
    h += bloc("En-tête et notes de bas d'énigme", [
      champ(T + "administration.ligne1", "En-tête, ligne 1"), champ(T + "administration.ligne2", "En-tête, ligne 2 (titre)"),
      champ(T + "administration.ligne3", "En-tête, ligne 3"), champ(T + "administration.dossierSuffixe", "Fin de la ligne dossier"),
      champ(T + "administration.dossierGenerique", "Numéro affiché avant l'ouverture du dossier"),
      champ(T + "plaintes", "Notes de bas d'énigme (une ligne par énigme)", { type: "lignes", rows: 6, aide: "La ligne 1 s'affiche sous l'énigme 1, la ligne 2 sous l'énigme 2, etc. Une ligne vide = rien." })
    ]);
    contenu.innerHTML = h;
  }

  /* ---------------------------------------------------------------
     Onglet Cartes QR
     --------------------------------------------------------------- */
  function vueCartes() {
    var def = window.location.href.replace(/admin\.html.*$/, "").replace(/[#?].*$/, "");
    contenu.innerHTML = '<div class="bloc"><h2>Cartes à imprimer</h2><p class="petit no-print">Un même QR code pour les deux parcours ; seul le numéro de dossier imprimé dessous change. Collez ici l\'adresse publique du site si elle est différente.</p>' +
      '<label class="champ-a no-print"><span>Adresse du site</span><input id="url-site" type="text" value="' + esc(def) + '" style="text-transform:none;letter-spacing:0;font-family:inherit"></label>' +
      '<div class="cartes" id="cartes"></div><p class="actions no-print"><button type="button" id="imprimer">Imprimer les cartes</button></p></div>';
    function dessiner() {
      var url = $("url-site").value.trim(), h = "";
      var svg = "";
      try { var q = qrcode(0, "M"); q.addData(url); q.make(); svg = q.createSvgTag(6, 2); } catch (e) { svg = "<p>Adresse trop longue ou invalide.</p>"; }
      Object.keys(CFG.parcours).forEach(function (id) {
        var p = CFG.parcours[id];
        h += '<div class="carte-imprimee"><p class="petit-titre">BUREAU DES CADEAUX · PÔLE NORD</p><div class="qr">' + svg + '</div><p class="num">DOSSIER N° ' + esc(p.dossier || "—") + '</p><p class="nom">' + esc(p.nom) + "</p></div>";
      });
      $("cartes").innerHTML = h;
    }
    $("url-site").addEventListener("input", dessiner);
    $("imprimer").addEventListener("click", function () { window.print(); });
    dessiner();
  }

  /* ---------------------------------------------------------------
     Onglet Secours : fiche imprimable (codes, cachettes, indices)
     --------------------------------------------------------------- */
  function vueSecours() {
    var h = '<div class="bloc secours"><h2 class="no-print">Fiche de secours</h2>' +
      '<p class="petit no-print"><b>Contient tous les codes en clair.</b> À imprimer et à garder sur vous en cas de panne du serveur ou du réseau, puis à détruire après la chasse.</p>' +
      '<p class="actions no-print"><button type="button" id="imprimer-secours">Imprimer la fiche</button></p>' +
      '<div class="fiche-secours"><h1>Fiche de secours · Bureau des cadeaux</h1>' +
      '<p class="petit">Site : ' + esc(window.location.href.replace(/admin\.html.*$/, "")) + " · Administration : …/admin.html · Blocage de " + Math.round(Number(CFG.blocage.dureeSecondes) / 60 * 10) / 10 + " min placé après l'énigme " + CFG.blocage.apres + "</p>";
    Object.keys(CFG.parcours).forEach(function (id, k) {
      var p = CFG.parcours[id];
      h += '<section class="secours-parcours"' + (k > 0 ? ' style="break-before:page"' : "") + "><h2>" + esc(p.nom) + " · dossier n° " + esc(p.dossier) + "</h2>" +
        "<table><thead><tr><th>N°</th><th>Énigme</th><th>Cachette</th><th>Code / réponse</th></tr></thead><tbody>";
      p.enigmes.forEach(function (e, i) {
        var codes = (e.codes || []).filter(Boolean).join(" ou ");
        var texte = String(e.texte || "").replace(/\s+/g, " ");
        if (texte.length > 150) texte = texte.slice(0, 147) + "…";
        h += "<tr><td>" + (i + 1) + "</td><td>" + esc(texte || "—") + "</td><td>" + esc(e.cachette || "—") + "</td><td><b>" + esc(codes || "—") + "</b>" +
          (i === p.enigmes.length - 1 && e.messageSucces ? "<br><small>→ " + esc(e.messageSucces) + "</small>" : "") + "</td></tr>";
        var ind = (e.indices || []).filter(Boolean);
        if (ind.length) h += '<tr class="indices"><td></td><td colspan="3"><small>Indices : ' + ind.map(function (t, n) { return (n + 1) + ") " + esc(t); }).join(" · ") + "</small></td></tr>";
      });
      h += "</tbody></table></section>";
    });
    h += "</div></div>";
    contenu.innerHTML = h;
    $("imprimer-secours").addEventListener("click", function () { window.print(); });
  }

  /* ---------------------------------------------------------------
     Onglet Outils
     --------------------------------------------------------------- */
  function vueOutils() {
    contenu.innerHTML = '<div class="bloc"><h2>Outils</h2>' +
      '<p class="petit">Configuration enregistrée sur le serveur : <b>' + (PERSO ? "oui (personnalisée)" : "non (configuration d'origine)") + "</b></p>" +
      '<h3>Sauvegarde</h3><div class="actions"><button type="button" id="exporter">Exporter la configuration (fichier JSON)</button></div>' +
      '<label class="champ-a" style="margin-top:1rem"><span>Importer une configuration</span><textarea id="zone-import" rows="5" placeholder="Collez ici le contenu d\'un fichier exporté"></textarea></label>' +
      '<div class="actions"><button type="button" id="importer">Charger dans les formulaires</button></div>' +
      '<h3>Configuration d\'origine</h3><p class="petit">Recharge les textes, énigmes et codes fournis avec le site dans les formulaires (rien n\'est enregistré tant que vous ne cliquez pas sur « Enregistrer »).</p><div class="actions"><button type="button" id="defaut">Recharger la configuration d\'origine</button></div>' +
      '<h3>Avant la chasse</h3><div class="actions"><button type="button" class="danger" id="reset-tout">Réinitialiser tous les parcours</button></div>' +
      '<p class="petit">Remet à zéro la progression des deux enfants. Pensez aussi à remettre la durée du blocage à 900 secondes.</p>' +
      '<div id="rapport-outils"></div></div>';
    $("exporter").addEventListener("click", function () {
      var blob = new Blob([JSON.stringify(CFG, null, 2)], { type: "application/json" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "chasse-configuration.json"; a.click();
    });
    $("importer").addEventListener("click", function () {
      try {
        var c = JSON.parse($("zone-import").value);
        if (!c.parcours || !c.blocage || !c.textes) throw new Error("x");
        CFG = c; marquerSale(true);
        $("rapport-outils").innerHTML = '<div class="rapport-box ok">Configuration chargée dans les formulaires. Cliquez sur « Enregistrer » pour l\'appliquer.</div>';
      } catch (e) { $("rapport-outils").innerHTML = '<div class="rapport-box ko">Ce contenu n\'est pas une configuration valide.</div>'; }
    });
    $("defaut").addEventListener("click", function () {
      if (!window.confirm("Remplacer le contenu des formulaires par la configuration d'origine ?")) return;
      appel("/api/admin/defaut").then(function (r) { CFG = r.j.config; marquerSale(true); $("rapport-outils").innerHTML = '<div class="rapport-box ok">Configuration d\'origine chargée. Cliquez sur « Enregistrer » pour l\'appliquer.</div>'; });
    });
    $("reset-tout").addEventListener("click", function () {
      if (!window.confirm("Réinitialiser la progression de TOUS les parcours ?")) return;
      appel("/api/admin/reset-tout", "POST", {}).then(function () { $("rapport-outils").innerHTML = '<div class="rapport-box ok">Tous les parcours sont réinitialisés.</div>'; });
    });
  }

  /* ---------------------------------------------------------------
     Enregistrement
     --------------------------------------------------------------- */
  function rapportHtml(r) {
    var h = "";
    if (r.erreurs && r.erreurs.length) h += '<div class="rapport-box ko"><b>Enregistrement refusé :</b><ul>' + r.erreurs.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul></div>";
    if (r.avertissements && r.avertissements.length) h += '<div class="rapport-box warn"><b>À vérifier :</b><ul>' + r.avertissements.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul></div>";
    Object.keys(r.parcours || {}).forEach(function (id) {
      var p = r.parcours[id];
      if (!p.pret && p.manques && p.manques.length) h += '<div class="rapport-box warn"><b>Parcours ' + esc(CFG.parcours[id].nom || id) + " incomplet (fermé aux enfants) :</b><ul>" + p.manques.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul></div>";
    });
    return h;
  }
  $("btn-enregistrer").addEventListener("click", function () {
    var btn = $("btn-enregistrer"); btn.disabled = true;
    appel("/api/admin/config", "PUT", { config: CFG, version: VERSION }).then(function (r) {
      btn.disabled = false;
      var zone = document.getElementById("zone-rapport");
      if (!zone) { zone = document.createElement("div"); zone.id = "zone-rapport"; contenu.insertBefore(zone, contenu.firstChild); }
      if (r.j.ok) {
        RAPPORT = r.j.rapport; PERSO = true; VERSION = r.j.version; marquerSale(false);
        zone.innerHTML = '<div class="rapport-box ok">✔ Configuration enregistrée à ' + heure(Date.now()) + ".</div>" + rapportHtml(r.j.rapport);
      } else if (r.j.conflit) {
        zone.innerHTML = '<div class="rapport-box ko"><b>Enregistrement refusé :</b> ' + esc(r.j.message) + '<p><button type="button" class="btn-petit" id="recharger-config">Recharger la version du serveur</button></p></div>';
        $("msg-enregistrer").textContent = "Conflit de version : rechargez";
        var bt = document.getElementById("recharger-config");
        if (bt) bt.addEventListener("click", function () { window.location.reload(); });
      } else {
        zone.innerHTML = rapportHtml(r.j.rapport || { erreurs: [r.j.message || "Échec de l'enregistrement."] });
        $("msg-enregistrer").textContent = "Enregistrement refusé : voir le détail en haut de page";
      }
      window.scrollTo(0, 0);
    }).catch(function () { btn.disabled = false; $("msg-enregistrer").textContent = "Serveur injoignable"; });
  });

  /* ---------------------------------------------------------------
     Démarrage
     --------------------------------------------------------------- */
  if (mdp) connecter(mdp, function () { mdp = null; });
})();
