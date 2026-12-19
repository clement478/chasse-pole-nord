/* =====================================================================
   Bureau des cadeaux du Pôle Nord — application des participants
   Tout le contenu (énigmes, codes, indices) vient du serveur : rien de
   secret n'est écrit dans ce fichier.
   ===================================================================== */
(function () {
  "use strict";

  var API = (window.CHASSE_API || "").replace(/\/+$/, "");
  var CLE_NUMERO = "pn25:numero";
  var scene = document.getElementById("scene");

  /* ---------------------------------------------------------------
     Outils
     --------------------------------------------------------------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function paras(texte, classe) {
    return String(texte || "").split(/\n\n/).map(function (b) {
      return "<p" + (classe ? ' class="' + classe + '"' : "") + ">" + esc(b).replace(/\n/g, "<br>") + "</p>";
    }).join("");
  }
  function deux(n) { return (n < 10 ? "0" : "") + n; }
  function chrono(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    return deux(Math.floor(s / 60)) + ":" + deux(s % 60);
  }
  function gabarit(txt, vars) { return String(txt == null ? "" : txt).replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; }); }
  function tempsCourt(ms) {
    var t = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(t / 60);
    return m > 0 ? m + " min " + deux(t % 60) + " s" : t + " s";
  }
  function dureeLongue(ms) {
    if (ms == null) return "un temps indéterminé";
    var m = Math.round(ms / 60000), h = Math.floor(m / 60), j = Math.floor(h / 24);
    if (j > 0) return j + (j > 1 ? " jours " : " jour ") + (h % 24) + " h";
    if (h > 0) return h + " h " + deux(m % 60) + " min";
    return m < 1 ? "moins d'une minute" : m + " min";
  }
  function lireNumero() { try { return window.localStorage.getItem(CLE_NUMERO) || ""; } catch (e) { return mem.numero || ""; } }
  function ecrireNumero(v) { try { if (v) window.localStorage.setItem(CLE_NUMERO, v); else window.localStorage.removeItem(CLE_NUMERO); } catch (e) { mem.numero = v; } }
  var mem = {};

  var timers = [];
  function viderTimers() { timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); timers = []; }
  function apres(ms, fn) { var t = setTimeout(fn, ms); timers.push(t); return t; }
  function chaque(ms, fn) { var t = setInterval(fn, ms); timers.push(t); return t; }

  function appel(chemin, corps) {
    return fetch(API + chemin, {
      method: corps === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json" },
      body: corps === undefined ? undefined : JSON.stringify(corps)
    }).then(function (r) {
      return r.json().then(function (j) { return { status: r.status, j: j }; });
    });
  }

  function monter(html, lier) {
    viderTimers();
    scene.innerHTML = '<div class="ecran">' + html + "</div>";
    window.scrollTo(0, 0);
    if (lier) lier(scene.firstChild);
  }

  function erreurReseau(reessayer) {
    monter(
      '<div class="erreur-reseau">Connexion au serveur du Pôle Nord impossible. Vérifiez le réseau, puis réessayez.</div>' +
      '<button type="button" class="btn-principal btn-large" id="reessayer">Réessayer</button>',
      function (r) { r.querySelector("#reessayer").addEventListener("click", reessayer); }
    );
  }

  /* ---------------------------------------------------------------
     En-tête
     --------------------------------------------------------------- */
  var ADM = null;
  function majEntete(dossier) {
    if (!ADM) return;
    document.getElementById("adm-l1").textContent = ADM.ligne1;
    document.getElementById("adm-l2").textContent = ADM.ligne2;
    document.getElementById("adm-l3").textContent = ADM.ligne3;
    document.getElementById("adm-dossier").textContent =
      "DOSSIER N° " + (dossier || ADM.dossierGenerique) + (ADM.dossierSuffixe ? " · " + ADM.dossierSuffixe : "");
  }

  /* ---------------------------------------------------------------
     Accueil : saisie du numéro de dossier
     --------------------------------------------------------------- */
  var TEXTES = null;
  function vueAccueil(message) {
    var A = TEXTES.accueil;
    majEntete(null);
    var blocs = String(A.introduction).split(/\n\n/).map(function (b, n) {
      return "<p" + (n === 0 ? ' class="accroche"' : "") + ">" + esc(b) + "</p>";
    }).join("");
    monter(
      '<article class="dossier" data-onglet="' + esc(A.pastille) + '">' +
      '<div class="texte-officiel">' + blocs + "</div><hr>" +
      '<div class="texte-officiel">' + paras(A.delegation) + "</div><hr>" +
      "<h2>" + esc(A.titreDossier) + "</h2>" +
      '<form class="champ" id="form-dossier" autocomplete="off" novalidate>' +
      '<label for="numero">' + esc(A.libelleDossier) + "</label>" +
      '<input id="numero" name="numero" type="text" inputmode="text" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="30" placeholder="' + esc(A.placeholderDossier) + '">' +
      '<p class="aide-champ">' + esc(A.aideDossier) + "</p>" +
      '<div class="retour-saisie" id="retour" aria-live="polite">' + (message ? "<p>" + esc(message) + "</p>" : "") + "</div>" +
      '<button type="submit" class="btn-principal btn-large">' + esc(A.bouton) + "</button></form>" +
      "</article>",
      function (r) {
        var champ = r.querySelector("#numero");
        var retour = r.querySelector("#retour");
        r.querySelector("#form-dossier").addEventListener("submit", function (e) {
          e.preventDefault();
          var v = champ.value.trim();
          if (!v) { champ.classList.remove("secoue"); void champ.offsetWidth; champ.classList.add("secoue"); champ.focus(); return; }
          ouvrir(v, function (msg) {
            retour.innerHTML = "<p>" + esc(msg) + "</p>";
            champ.classList.remove("secoue"); void champ.offsetWidth; champ.classList.add("secoue");
            champ.select();
          });
        });
      }
    );
  }

  function ouvrir(numero, echec) {
    appel("/api/etat", { numero: numero }).then(function (r) {
      if (r.j && r.j.ok) {
        ecrireNumero(numero);
        afficher(r.j);
      } else if (r.j && r.j.message) {
        if (echec) echec(r.j.message);
        else { ecrireNumero(""); vueAccueil(r.j.message); }
      } else if (echec) echec("Réponse inattendue du serveur.");
    }).catch(function () {
      if (echec) echec("Connexion au serveur du Pôle Nord impossible.");
      else erreurReseau(function () { ouvrir(numero, echec); });
    });
  }

  function quitter() {
    ecrireNumero("");
    vueAccueil();
  }

  /* ---------------------------------------------------------------
     Affichage d'une étape
     --------------------------------------------------------------- */
  var VUE = null;
  function afficher(vue) {
    VUE = vue;
    majEntete(vue.parcours.dossier);
    var e = vue.etape;
    if (e.type === "bienvenue") return vueBienvenue(vue);
    if (e.type === "enigme") return vueEnigme(vue);
    if (e.type === "blocage") return vueBlocage(vue);
    return vueFin(vue);
  }

  function suivi(vue) {
    var p = vue.progression, h = "";
    for (var k = 0; k < p.total; k++) {
      var cls = "piece" + (k < p.resolues ? " faite" : k === p.resolues ? " courante" : "");
      h += '<span class="' + cls + '"></span>';
    }
    var txt = p.resolues === 0 ? "aucune énigme résolue" : p.resolues + " énigme" + (p.resolues > 1 ? "s" : "") + " résolue" + (p.resolues > 1 ? "s" : "");
    return '<div class="suivi"><div class="pieces" aria-hidden="true">' + h + '</div><p class="suivi-ligne">Dossier ' + esc(vue.parcours.nom) + " · " + txt + " sur " + p.total + "</p></div>";
  }
  function lienRetour(vue) {
    return '<p class="retour-ligne"><button type="button" class="lien-retour" data-quitter>' + esc((vue.ui && vue.ui.retour) || "Revenir à l'écran de démarrage") + "</button></p>";
  }
  function lierRetour(r) {
    var b = r.querySelector("[data-quitter]");
    if (b) b.addEventListener("click", quitter);
  }

  /* ---------- énigme ---------- */
  function contenuEnigme(e) {
    var pres = e.presentation || "texte";
    if (pres === "reference") {
      var parts = String(e.texte).split(/\n\n/);
      return '<div class="indice reference"><p class="titre-ref">' + esc(parts[0]) + "</p>" +
        (parts.length > 1 ? '<p class="horaire">' + esc(parts.slice(1).join(" ")) + "</p>" : "") + "</div>";
    }
    if (pres === "coordonnees") return '<div class="indice coordonnees"><p class="coord">' + esc(e.texte) + "</p></div>";
    return '<div class="indice ' + esc(pres) + '"><div class="indice-texte">' + paras(e.texte) + "</div></div>";
  }

  function htmlIndices(vue) {
    var e = vue.etape, ui = vue.ui || {};
    if (!e.indices.total) return "";
    var liste = e.indices.utilises.map(function (t) {
      return '<div class="conseil"><b>Courgette</b>' + esc(t) + "</div>";
    }).join("");
    var reste = e.indices.total - e.indices.utilises.length;
    var attente = e.indices.attenteMs || 0;
    var etiquette = reste <= 0 ? (ui.plusDindice || "Plus aucun indice disponible.")
      : attente > 0 ? gabarit(ui.attenteIndice || "Prochain indice dans {temps}", { temps: tempsCourt(attente) })
      : (ui.boutonIndice || "Demander un indice");
    return '<section class="aide" aria-label="' + esc(ui.titreIndices || "Indices") + '"><h3>' + esc(ui.titreIndices || "Indices") + "</h3>" +
      '<div id="liste-indices">' + liste + "</div>" +
      '<button type="button" class="btn-indice" id="btn-indice"' + (reste <= 0 || attente > 0 ? " disabled" : "") + ">" + esc(etiquette) + "</button></section>";
  }

  var timerIndice = null;
  function lierIndices(r, vue) {
    var bi = r.querySelector("#btn-indice");
    if (timerIndice) { clearInterval(timerIndice); timerIndice = null; }
    if (!bi) return;
    var ui = vue.ui || {}, e = vue.etape;
    var reste = e.indices.total - e.indices.utilises.length;
    var attente = e.indices.attenteMs || 0;
    if (reste > 0 && attente > 0) {
      var fin = Date.now() + attente;
      timerIndice = setInterval(function () {
        var ms = fin - Date.now();
        if (ms <= 0) {
          clearInterval(timerIndice); timerIndice = null;
          bi.disabled = false; bi.textContent = ui.boutonIndice || "Demander un indice";
        } else bi.textContent = gabarit(ui.attenteIndice || "Prochain indice dans {temps}", { temps: tempsCourt(ms) });
      }, 1000);
      timers.push(timerIndice);
    }
    bi.addEventListener("click", function () {
      bi.disabled = true;
      appel("/api/indice", { numero: lireNumero() }).then(function (res) {
        if (res.j && res.j.vue) { VUE = res.j.vue; rafraichirIndices(r, res.j.vue); }
        else bi.disabled = false;
      }).catch(function () { bi.disabled = false; });
    });
  }

  function rafraichirIndices(r, vue) {
    var zone = r.querySelector(".aide");
    if (!zone) return;
    var tmp = document.createElement("div");
    tmp.innerHTML = htmlIndices(vue);
    zone.parentNode.replaceChild(tmp.firstChild, zone);
    lierIndices(r, vue);
  }

  /* ---------- saisie bloquée pendant une pause (trop d'essais) ---------- */
  function bloquerSaisie(champ, bouton, retour, ms, message) {
    champ.disabled = true; bouton.disabled = true;
    if (message) retour.innerHTML = "<p>" + esc(message) + "</p>";
    var fin = Date.now() + ms;
    var t = setInterval(function () {
      if (Date.now() >= fin) {
        clearInterval(t);
        champ.disabled = false; bouton.disabled = false; retour.innerHTML = ""; champ.value = ""; champ.focus();
      }
    }, 400);
    timers.push(t);
  }

  /* ---------- écran de bienvenue du dossier ---------- */
  function vueBienvenue(vue) {
    var e = vue.etape;
    monter(
      '<article class="dossier" data-onglet="DOSSIER ' + esc(vue.parcours.nom) + '">' +
      "<h1>" + esc(e.titre) + "</h1>" +
      '<div class="texte-officiel">' + paras(e.texte) + "</div>" +
      '<button type="button" class="btn-principal btn-large" id="commencer">' + esc(e.bouton) + "</button></article>" + lienRetour(vue),
      function (r) {
        lierRetour(r);
        var b = r.querySelector("#commencer");
        b.addEventListener("click", function () {
          b.disabled = true;
          appel("/api/bienvenue", { numero: lireNumero() }).then(function (res) {
            if (res.j && res.j.vue) afficher(res.j.vue); else b.disabled = false;
          }).catch(function () { b.disabled = false; });
        });
      }
    );
  }

  function vueEnigme(vue) {
    var e = vue.etape, ui = vue.ui || {};
    monter(
      suivi(vue) +
      '<article class="dossier" data-onglet="ÉNIGME ' + e.n + " SUR " + e.total + '">' +
      contenuEnigme(e) +
      '<form class="saisie" id="form-code" autocomplete="off" novalidate>' +
      '<label for="code">' + esc(e.saisie.libelle) + "</label>" +
      '<div class="saisie-ligne"><input id="code" name="code" type="text" inputmode="text" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="40" placeholder="' + esc(e.saisie.placeholder) + '">' +
      '<button class="btn-principal" type="submit">' + esc(ui.boutonValider || "Valider") + "</button></div>" +
      '<div class="retour-saisie" id="retour" aria-live="polite"></div></form>' +
      htmlIndices(vue) +
      (e.plainte ? '<p class="plainte">' + esc(e.plainte) + "</p>" : "") +
      "</article>" + lienRetour(vue),
      function (r) {
        lierRetour(r);
        var champ = r.querySelector("#code"), retour = r.querySelector("#retour"), form = r.querySelector("#form-code");
        var occupe = false;
        function secouer() { champ.classList.remove("secoue"); void champ.offsetWidth; champ.classList.add("secoue"); }
        form.addEventListener("submit", function (ev) {
          ev.preventDefault();
          if (occupe) return;
          var saisie = champ.value.trim();
          if (!saisie) { secouer(); champ.focus(); return; }
          occupe = true;
          appel("/api/repondre", { numero: lireNumero(), saisie: saisie }).then(function (res) {
            occupe = false;
            var j = res.j;
            if (!j || !j.ok) { retour.innerHTML = "<p>" + esc((j && j.message) || "Réponse inattendue.") + "</p>"; return; }
            if (j.resultat === "valide") return vueValidation(j);
            if (j.resultat === "fin") return afficher(j.vue);
            if (j.resultat === "pause") { champ.value = ""; return form._pause(j.attenteMs, j.message); }
            retour.innerHTML = "<p>" + esc(j.message) + "</p>";
            retour.classList.remove("change"); void retour.offsetWidth; retour.classList.add("change");
            champ.value = ""; secouer(); champ.focus();
          }).catch(function () { occupe = false; retour.innerHTML = "<p>Connexion au serveur impossible. Réessayez.</p>"; });
        });
        lierIndices(r, vue);
        var bouton = form.querySelector('button[type="submit"]');
        if (e.pauseMs > 0) bloquerSaisie(champ, bouton, retour, e.pauseMs, e.pauseMessage);
        form._pause = function (ms, msg) { bloquerSaisie(champ, bouton, retour, ms, msg); };
      }
    );
  }

  /* ---------- validation d'un code ---------- */
  function vueValidation(j) {
    var msgs = j.messages || [];
    var vue = j.vue;
    monter(
      '<article class="dossier validation" data-onglet="">' +
      '<svg class="coche" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="M19 33l9 9 17-19" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
      msgs.map(function (m) { return '<p class="message">' + esc(m) + "</p>"; }).join("") +
      '<button type="button" class="btn-principal btn-large" id="continuer">' + esc(j.bouton || "Passer à l'énigme suivante") + "</button></article>",
      function (r) { r.querySelector("#continuer").addEventListener("click", function () { afficher(vue); }); }
    );
  }

  /* ---------- fin du parcours ---------- */
  function vueFin(vue) {
    var e = vue.etape, cert = e.certificat;
    monter(
      suivi(vue) +
      '<article class="dossier fin" data-onglet="' + esc((e.titre || "DOSSIER TRANSMIS").toUpperCase()) + '">' +
      '<p class="gros">' + esc(e.message) + "</p>" +
      (cert ? '<button type="button" class="btn-secondaire btn-large" id="voir-cert">' + esc(cert.bouton) + "</button>" : "") +
      "</article>" + lienRetour(vue),
      function (r) {
        lierRetour(r);
        var b = r.querySelector("#voir-cert");
        if (b) b.addEventListener("click", function () { vueCertificat(vue); });
      }
    );
  }

  function vueCertificat(vue) {
    var e = vue.etape, c = e.certificat, b = e.bilan;
    var date = new Date(b.finLe || Date.now()).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    var texte = gabarit(c.texte, { dossier: b.dossier, parcours: b.parcours, duree: dureeLongue(b.dureeMs), erreurs: b.erreurs, indices: b.indices });
    monter(
      '<article class="dossier" data-onglet="CERTIFICAT">' +
      '<div class="champ no-print"><label for="nom-cert">' + esc(c.libelleNom) + "</label>" +
      '<input id="nom-cert" type="text" maxlength="40" autocomplete="off" placeholder="' + esc(c.placeholderNom) + '" style="text-transform:none;letter-spacing:0;font-family:inherit"></div>' +
      '<div class="certificat" id="certificat">' +
      '<p class="cert-sous">' + esc(c.sousTitre) + "</p>" +
      "<h1>" + esc(c.titre) + "</h1>" +
      '<p class="cert-nom" id="cert-nom"></p>' +
      '<p class="cert-texte">' + esc(texte) + "</p>" +
      '<p class="cert-pied">' + esc(c.pied) + " · " + esc(date) + "</p>" +
      '<p class="cert-signature">' + esc(c.signature) + "</p></div>" +
      '<button type="button" class="btn-principal btn-large no-print" id="imprimer">' + esc(c.imprimer) + "</button>" +
      '<p class="retour-ligne no-print"><button type="button" class="lien-retour" id="cert-retour">' + esc(c.retour || "Retour") + "</button></p></article>",
      function (r) {
        var nom = r.querySelector("#nom-cert"), cible = r.querySelector("#cert-nom");
        nom.addEventListener("input", function () { cible.textContent = nom.value.trim(); });
        r.querySelector("#imprimer").addEventListener("click", function () {
          document.body.classList.add("impr-cert");
          window.print();
          setTimeout(function () { document.body.classList.remove("impr-cert"); }, 600);
        });
        r.querySelector("#cert-retour").addEventListener("click", function () { vueFin(vue); });
      }
    );
  }

  /* ---------- procédure de validation ---------- */
  function action(corps, echec) {
    corps.numero = lireNumero();
    return appel("/api/blocage", corps).then(function (res) {
      var j = res.j;
      if (j && j.vue) afficher(j.vue);
      if (j && j.ok === false && j.message && echec) echec(j.message);
    }).catch(function () { if (echec) echec("Connexion au serveur impossible. Réessayez."); });
  }

  function vueBlocage(vue) {
    var e = vue.etape;
    if (e.phase === "form") return blocageFormulaire(vue);
    if (e.phase === "recap") return blocageRecap(vue);
    if (e.phase === "attente") return blocageAttente(vue);
    return blocageResultat(vue);
  }

  function blocageFormulaire(vue) {
    var e = vue.etape, qs = "";
    e.questions.forEach(function (q, n) {
      qs += '<fieldset class="question" data-q="' + esc(q.id) + '"><legend><span class="nq">' + (n + 1) + ".</span>" + esc(q.texte) + "</legend>";
      q.reponses.forEach(function (rep, k) {
        qs += '<label class="option"><input type="radio" name="' + esc(q.id) + '" value="' + k + '"' + (e.reponses[q.id] === k ? " checked" : "") + "><span>" + esc(rep) + "</span></label>";
      });
      qs += "</fieldset>";
    });
    monter(
      suivi(vue) +
      '<article class="dossier" data-onglet="' + esc(e.pastille) + '">' +
      "<h1>" + esc(e.titre) + "</h1>" +
      '<p class="texte-officiel">' + esc(e.intro) + "</p>" +
      '<form id="form-proc" novalidate>' + qs +
      '<p class="erreur-formulaire" id="err-form" role="alert" hidden></p>' +
      '<button type="submit" class="btn-principal btn-large">' + esc(e.bouton) + "</button></form></article>" + lienRetour(vue),
      function (r) {
        lierRetour(r);
        var form = r.querySelector("#form-proc"), err = r.querySelector("#err-form");
        form.addEventListener("change", function (ev) {
          var fs = ev.target.closest && ev.target.closest(".question");
          if (fs) fs.classList.remove("manquante");
        });
        form.addEventListener("submit", function (ev) {
          ev.preventDefault();
          var reponses = {}, premier = null;
          e.questions.forEach(function (q) {
            var fs = form.querySelector('[data-q="' + q.id + '"]');
            var c = form.querySelector('input[name="' + q.id + '"]:checked');
            if (c) reponses[q.id] = parseInt(c.value, 10);
            fs.classList.toggle("manquante", !c);
            if (!c && !premier) premier = fs;
          });
          if (premier) {
            err.textContent = "Les cinq questions sont obligatoires. Un dossier incomplet ne saurait être instruit.";
            err.hidden = false;
            if (premier.scrollIntoView) premier.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
          }
          action({ action: "formulaire", reponses: reponses }, function (m) { err.textContent = m; err.hidden = false; });
        });
      }
    );
  }

  function blocageRecap(vue) {
    var e = vue.etape;
    var lignes = e.lignes.map(function (l) { return '<p class="ligne"><b>' + esc(l.libelle) + " :</b> " + esc(l.valeur) + "</p>"; }).join("");
    monter(
      suivi(vue) +
      '<article class="dossier" data-onglet="' + esc(e.pastille) + '">' +
      "<h1>" + esc(e.titre) + "</h1>" +
      '<p class="texte-officiel">' + esc(e.intro) + "</p>" +
      '<div class="encart analyse"><h2>' + esc(e.titreAnalyse) + "</h2>" + lignes +
      '<p class="pause">' + esc(e.messagePause) + "</p></div>" +
      '<button type="button" class="btn-principal btn-large" id="lancer">' + esc(e.bouton) + "</button></article>" + lienRetour(vue),
      function (r) {
        lierRetour(r);
        var b = r.querySelector("#lancer");
        b.addEventListener("click", function () { b.disabled = true; action({ action: "lancer" }, function () { b.disabled = false; }); });
      }
    );
  }

  function blocageAttente(vue) {
    var e = vue.etape;
    var fin = Date.now() + e.resteMs;
    monter(
      suivi(vue) +
      '<article class="dossier" data-onglet="' + esc(e.pastille) + '">' +
      "<h1>" + esc(e.titre) + "</h1>" +
      '<p class="texte-officiel">' + esc(e.intro) + "</p>" +
      '<div class="compte"><span class="chrono" id="chrono" role="timer">' + chrono(e.resteMs) + "</span></div>" +
      '<div class="progression" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="barre"></i></div>' +
      '<p class="etat-fictif" id="etat"></p>' +
      '<button type="button" class="btn-principal btn-large" id="resultat" disabled style="margin-top:0">' + esc(e.bouton) + "</button>" +
      '<p class="note-bas" id="retour-attente">' + esc(e.noteBas) + "</p></article>" + lienRetour(vue),
      function (r) {
        lierRetour(r);
        var prog = r.querySelector(".progression"), el = r.querySelector("#chrono"), barre = r.querySelector("#barre"), etat = r.querySelector("#etat"), bouton = r.querySelector("#resultat"), note = r.querySelector("#retour-attente");
        var msgs = e.messages || [], n = 0, termine = false;
        function afficherEtat() {
          if (!msgs.length) return;
          etat.textContent = msgs[n % msgs.length];
          etat.classList.remove("change"); void etat.offsetWidth; etat.classList.add("change");
          n += 1;
        }
        function tic() {
          var reste = fin - Date.now();
          if (reste > e.dureeMs) reste = e.dureeMs;
          if (reste <= 0) {
            el.textContent = "00:00";
            barre.style.width = "100%";
            if (!termine) { termine = true; bouton.disabled = false; }
            return;
          }
          var t = chrono(reste);
          if (el.textContent !== t) el.textContent = t;
          var pct = Math.min(100, Math.max(0, (1 - reste / e.dureeMs) * 100));
          barre.style.width = pct.toFixed(2) + "%";
          prog.setAttribute("aria-valuenow", Math.round(pct));
        }
        afficherEtat();
        chaque((e.messageToutesLesSecondes || 18) * 1000, afficherEtat);
        tic();
        chaque(250, tic);
        bouton.addEventListener("click", function () {
          bouton.disabled = true;
          action({ action: "resultat" }, function (m) { note.textContent = m; bouton.disabled = false; });
        });
      }
    );
  }

  function blocageResultat(vue) {
    var e = vue.etape;
    monter(
      suivi(vue) +
      '<article class="dossier verdict" data-onglet="' + esc(e.pastille) + '">' +
      '<p class="gros">' + esc(e.gros) + "</p>" +
      '<p class="ligne">' + esc(e.ligne1) + "</p>" +
      '<p class="ligne">' + esc(e.ligne2) + "</p>" +
      '<div class="cloture">' + paras(e.cloture) + "</div>" +
      '<button type="button" class="btn-principal btn-large" id="poursuivre">' + esc(e.bouton) + "</button></article>" + lienRetour(vue),
      function (r) {
        lierRetour(r);
        var b = r.querySelector("#poursuivre");
        b.addEventListener("click", function () { b.disabled = true; action({ action: "continuer" }, function () { b.disabled = false; }); });
      }
    );
  }

  /* ---------------------------------------------------------------
     Démarrage
     --------------------------------------------------------------- */
  function demarrer() {
    appel("/api/accueil").then(function (res) {
      if (!res.j || !res.j.ok) throw new Error("accueil");
      ADM = res.j.administration;
      TEXTES = { accueil: res.j.accueil };
      majEntete(null);
      var n = lireNumero();
      if (n) ouvrir(n);
      else vueAccueil();
    }).catch(function () { erreurReseau(demarrer); });
  }

  // Reprise après retour sur l'onglet : on relit l'état (compte à rebours, changements décidés par l'organisateur)
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && VUE && lireNumero() && VUE.etape.type === "blocage" && VUE.etape.phase === "attente") {
      ouvrir(lireNumero());
    }
  });

  demarrer();
})();
