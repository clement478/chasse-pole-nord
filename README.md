# Bureau des cadeaux du Pôle Nord

Chasse au trésor de Noël sous forme de portail administratif fictif, à ouvrir sur smartphone grâce à un QR code. Deux parcours indépendants, six énigmes chacun, une procédure de validation de 15 minutes, des indices à la demande et une page d'administration pour régler le contenu et suivre l'avancement de chaque participant.

> Ce dépôt contient **uniquement la partie publique** (pages vues par les participants et page d'administration). Les énigmes, les codes et la progression sont conservés par un petit serveur séparé (voir « Architecture »). **Aucun secret ne doit être ajouté à ce dépôt.**

## Sommaire

1. [Architecture](#architecture)
2. [Contenu du dépôt](#contenu-du-dépôt)
3. [Mettre le site en ligne avec GitHub Pages (pas à pas)](#mettre-le-site-en-ligne-avec-github-pages-pas-à-pas)
4. [Relier le site au serveur](#relier-le-site-au-serveur)
5. [Mettre à jour le site](#mettre-à-jour-le-site)
6. [Générer le QR code et les cartes](#générer-le-qr-code-et-les-cartes)
7. [Tester en local](#tester-en-local)
8. [Sécurité : ce qui est public, ce qui ne l'est pas](#sécurité--ce-qui-est-public-ce-qui-ne-lest-pas)
9. [Dépannage](#dépannage)
10. [Licences des composants tiers](#licences-des-composants-tiers)

## Architecture

```
Téléphone de l'enfant                    GitHub Pages                 Serveur (Cloudflare Worker + base D1)
────────────────────                    ────────────                 ────────────────────────────────
ouvre le QR code  ───────────────────▶  index.html, css, js          (aucun contact)
saisit son n° de dossier ───────────────────────────────────────────▶ identifie le parcours
envoie un code, un indice… ─────────────────────────────────────────▶ vérifie, enregistre, répond
                                                                      garde : énigmes, codes, indices,
Page admin (organisateur) ─▶ admin.html ────────── mot de passe ────▶ progression, chronomètre de 15 min
```

- **GitHub Pages** n'héberge que des fichiers statiques : tout ce qu'ils contiennent est lisible par n'importe qui. C'est pourquoi il n'y a ici ni code, ni énigme, ni cachette.
- **Le serveur** est un « Worker » Cloudflare gratuit avec une base de données D1. Il est décrit dans le guide organisateur (`ORGANISATEUR.md`, **non publié**). Le mot de passe de l'administration y est défini comme secret : il n'apparaît jamais dans le site.
- La progression est enregistrée **côté serveur** : un participant peut fermer son navigateur ou changer de téléphone sans rien perdre, et le chronomètre de 15 minutes ne repart pas de zéro.

## Contenu du dépôt

```
README.md                  ce document
docs/                      le site publié par GitHub Pages
├── index.html             pages des participants
├── admin.html             page d'administration (protégée par mot de passe côté serveur)
├── css/                   styles
├── js/
│   ├── config.js          ← SEUL fichier à modifier : adresse du serveur
│   ├── app.js             application des participants
│   ├── admin.js           application d'administration
│   └── qrcode.js          génération du QR code (bibliothèque tierce)
└── fonts/                 police Inter (hébergée localement, aucune requête externe)
.gitignore                 empêche de publier par erreur le guide organisateur, le serveur, etc.
```

Le dossier s'appelle `docs/` parce que GitHub Pages sait publier directement ce dossier.

## Mettre le site en ligne avec GitHub Pages (pas à pas)

Aucune installation ni ligne de commande n'est nécessaire : tout se fait dans le navigateur.

### 1. Créer le dépôt

1. Connectez-vous à [github.com](https://github.com) (créez un compte gratuit si besoin).
2. Cliquez sur **+** (en haut à droite) puis **New repository**.
3. *Repository name* : par exemple `chasse-pole-nord`.
4. Visibilité : **Public** (obligatoire pour GitHub Pages avec un compte gratuit).
5. Cochez **Add a README file**, puis **Create repository**.

### 2. Envoyer les fichiers

1. Dans le dépôt, cliquez sur **Add file → Upload files**.
2. Dézippez l'archive du dépôt sur votre ordinateur, puis **glissez dans la page le dossier `docs`** (avec tout son contenu) et le fichier `.gitignore` s'il est visible.
   - Si votre navigateur n'accepte pas le glisser-déposer d'un dossier, envoyez les fichiers en conservant la même arborescence (`docs/index.html`, `docs/js/app.js`, etc.). Sur ordinateur, glisser le dossier entier fonctionne avec Chrome, Edge et Firefox récents.
3. Remplacez le fichier `README.md` proposé en dernier : glissez aussi celui de l'archive pour qu'il écrase l'ancien.
4. En bas de la page : **Commit changes**.

Vérifiez ensuite que le dépôt affiche bien un dossier `docs` qui contient `index.html`.

### 3. Activer GitHub Pages

1. Onglet **Settings** du dépôt, menu **Pages** (colonne de gauche).
2. *Build and deployment* → *Source* : **Deploy from a branch**.
3. *Branch* : **main**, dossier : **/docs**, puis **Save**.
4. Patientez une à deux minutes, puis rechargez la page : l'adresse du site s'affiche en haut, de la forme  
   `https://VOTRE-NOM.github.io/chasse-pole-nord/`

La page d'administration est à `https://VOTRE-NOM.github.io/chasse-pole-nord/admin.html`.

## Relier le site au serveur

Tant que le site n'est pas relié au serveur, les participants voient « Connexion au serveur du Pôle Nord impossible ».

1. Dans le dépôt, ouvrez `docs/js/config.js`, cliquez sur le crayon (**Edit this file**).
2. Remplacez l'adresse d'exemple par celle de votre serveur, **sans `/` final** :

   ```js
   window.CHASSE_API = "https://chasse-pole-nord.VOTRE-NOM.workers.dev";
   ```

3. **Commit changes**. Le site est mis à jour dans les une à deux minutes.

## Mettre à jour le site

- Pour modifier un fichier : ouvrez-le dans GitHub, crayon, modifiez, **Commit changes**.
- Pour remplacer plusieurs fichiers : **Add file → Upload files**, mêmes noms, mêmes dossiers.
- Le contenu de la chasse (énigmes, codes, indices, textes) **ne se modifie pas ici** mais dans la page d'administration : il n'y a donc rien à republier quand vous changez une énigme.
- Après une mise à jour, si un téléphone affiche encore l'ancienne version, rechargez la page sans cache (ou ouvrez-la dans un onglet de navigation privée).

## Générer le QR code et les cartes

1. Ouvrez `admin.html` et connectez-vous.
2. Onglet **Cartes QR** : l'adresse du site est préremplie. Vérifiez-la, puis **Imprimer les cartes**.
3. Chaque carte porte le même QR code et un **numéro de dossier différent** imprimé dessous. C'est ce numéro, saisi après l'écran d'accueil, qui enferme chaque participant dans son parcours.

## Tester en local

Un serveur de test reproduit le site et le serveur sur l'ordinateur, sans compte ni mise en ligne. Il se trouve dans l'archive du projet (dossier `local/`, non publié) :

```
node local/serveur-local.mjs   # Node.js 22 ou plus récent
```

Puis `http://localhost:8787/` (participants) et `http://localhost:8787/admin.html` (administration, mot de passe `test`). Voir le guide organisateur pour le détail.

## Sécurité : ce qui est public, ce qui ne l'est pas

| Élément | Où | Visible par un visiteur du dépôt ? |
|---|---|---|
| Pages, styles, scripts du site | `docs/` | Oui, c'est voulu |
| Adresse du serveur | `docs/js/config.js` | Oui (sans danger : le serveur filtre tout) |
| Énigmes, codes, indices, cachettes | Serveur (D1) | **Non** |
| Mot de passe d'administration | Secret du serveur | **Non** |
| Guide organisateur (codes d'origine) | Hors dépôt | **Non**, ne jamais l'ajouter |

À ne jamais publier dans ce dépôt : `ORGANISATEUR.md`, le dossier `worker/` (il contient la configuration d'origine, donc les codes en clair), le dossier `local/`, un export de configuration (`*.json`). Le fichier `.gitignore` fourni évite l'oubli dans un usage avec Git ; l'envoi par navigateur n'applique pas `.gitignore`, soyez donc attentif à ce que vous glissez.

Limites : un site statique ne peut pas empêcher qu'un visiteur lise ses propres fichiers ; la sécurité repose entièrement sur le serveur. Les numéros de dossier sont courts : si vous craignez des essais au hasard, choisissez-en de plus longs dans l'administration.

## Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| Erreur 404 à l'adresse du site | Pages pas encore activé, ou mauvais dossier | *Settings → Pages* : branche `main`, dossier `/docs` ; attendre 2 minutes |
| Page blanche ou « Chargement du dossier… » qui reste affiché | `docs/index.html` absent, ou fichiers envoyés sans leur dossier | Vérifier que `docs/js/app.js`, `docs/css/style.css` existent à ces emplacements |
| « Connexion au serveur du Pôle Nord impossible » | Adresse du serveur non renseignée ou erronée | Corriger `docs/js/config.js` (voir plus haut), tester l'adresse du serveur seule dans le navigateur : elle doit afficher `{"ok":true,…}` |
| Admin : « Mot de passe incorrect » | Secret `ADMIN_PASSWORD` différent de celui saisi | Revoir le secret dans Cloudflare |
| Admin : « ADMIN_PASSWORD n'est pas défini » | Secret absent côté serveur | Le créer puis redéployer le Worker |
| Une modification du site n'apparaît pas | Cache du navigateur ou publication en cours | Attendre 2 minutes, recharger sans cache |
| Le QR code mène à une page d'erreur | Adresse du site saisie de travers dans l'onglet *Cartes QR* | Corriger l'adresse (avec `https://` et le `/` final) et regénérer |

## Licences des composants tiers

- **Inter** (police) : SIL Open Font License 1.1 — voir `docs/fonts/LICENSE-Inter.txt`.
- **QR Code Generator for JavaScript** (Kazuhiko Arase, 2009) : licence MIT — voir l'en-tête de `docs/js/qrcode.js`. « QR Code » est une marque déposée de DENSO WAVE INCORPORATED.

Le reste du code de ce projet est fourni pour un usage familial ; adaptez-le librement.
