# Bataille des Champions

Jeu d'arcade 16 bits en duel, jouable directement dans le navigateur : un joueur contre l'IA, deux joueurs sur le même clavier, ou **duel en ligne à distance**.

**Jouer en ligne : https://bataille-champions.vercel.app**

## Le principe

Frappez le dessous des plateformes pour renverser les monstres, puis poussez-les hors de l'arène. Le premier à **5 points** l'emporte, ou le dernier survivant (3 cœurs chacun) : ce sont les réglages par défaut, tout se paramètre.

- Six héros aux aptitudes distinctes : Chevalier d'Azur (équilibré), Éclaireur Carmin (vitesse et saut), Golem d'Ocre (onde de choc élargie), Mage de Jade (agile), Funambule Violet (saut géant, frappe précise), Gardien d'Argent (solide).
- Six arènes : Égouts classiques, Bastion glacé (inertie), Forge souterraine (rythme effréné), Station orbitale (gravité réduite), Canopée sauvage (escalier vertical), Citadelle des sables (étages serrés) ; choix de l'arène, ou « Au hasard ».
- Trois types d'ennemis, un bloc POW, des pièces bonus, des combos.
- Bruitages synthétisés en direct (Web Audio API), sans aucun fichier audio.
- Contrôles tactiles sur téléphone.

## Réglages de la partie

Le panneau « Réglages de la partie » du menu permet de paramétrer : vitesse des personnages, puissance de saut, gravité, vitesse et nombre des monstres, fréquence des monstres et des pièces, durée de vie des pièces, nombre de vies, points pour gagner, durée d'étourdissement, charges du bloc POW, invulnérabilité après blessure, niveau de l'IA. Trois préréglages : **Détente**, **Classique**, **Réflexe**. Les réglages sont mémorisés dans le navigateur.

## Duel en ligne

Choisir « Duel en ligne » : l'**hôte** crée une partie et partage le code à 5 caractères (ou le lien « Copier le lien ») ; l'**invité** saisit le code et choisit son héros. L'hôte choisit l'arène et les réglages, puis lance le duel. L'hôte est le joueur 1 (à gauche), l'invité le joueur 2 (à droite).

- Les deux joueurs se connectent en même temps, sans compte ni installation.
- Liaison directe de navigateur à navigateur (WebRTC, bibliothèque [PeerJS](https://peerjs.com) chargée à la demande) ; le courtier public de PeerJS ne sert qu'à la mise en relation, il ne voit pas la partie.
- L'hôte calcule la partie et envoie l'état à l'invité ; l'invité envoie ses touches. Une bonne connexion des deux côtés est préférable ; sans relais TURN, certains réseaux très restrictifs (entreprise, 4G stricte) peuvent empêcher la liaison.
- Commandes en ligne : flèches ou Q/D/Z/Espace, au choix, pour l'hôte comme pour l'invité.

## Commandes

| | Gauche | Droite | Saut |
|---|---|---|---|
| Joueur 1 | Q ou A | D | Z, W ou Espace |
| Joueur 2 | ← | → | ↑ ou Entrée |

## Installer comme une application

Le jeu est une application web progressive (PWA) : il s'installe et fonctionne ensuite hors ligne.

- **Ordinateur** (Chrome, Edge) : icône d'installation dans la barre d'adresse, ou menu ⋮ puis « Installer Bataille des Champions ».
- **iPhone** (Safari) : bouton Partager puis « Sur l'écran d'accueil ».
- **Android** (Chrome) : menu ⋮ puis « Installer l'application ».

## Lancer en local

Aucune dépendance, aucune étape de compilation.

```bash
git clone https://github.com/Louis75011/bataille-champions.git
cd bataille-champions
python3 -m http.server 8080
# puis ouvrir http://localhost:8080
```

Le service worker exige `http://localhost` ou HTTPS : ouvrir le fichier directement (`file://`) fonctionne pour jouer, mais sans l'installation.

## Structure

```
index.html              le jeu (HTML, CSS, JavaScript, Canvas 2D)
manifest.webmanifest    métadonnées d'installation
sw.js                   service worker (mode hors ligne)
icons/                  icônes de l'application
vercel.json             en-têtes et réglages d'hébergement
```

Les données du jeu (héros, arènes) sont regroupées en tête du script : `HEROES` et `LEVELS` ; les réglages sont décrits par `DEFAULT_SETTINGS`, `PRESETS` et `SETTING_DEFS`. Ajouter un héros ou une arène revient à ajouter un objet à l'un de ces tableaux.

## Déploiement

Le dépôt est relié à Vercel : chaque `git push` sur `main` met le jeu en ligne automatiquement. Le site est purement statique ; il se déplace sans modification vers GitHub Pages, Netlify, Cloudflare Pages ou n'importe quel hébergement de fichiers.

Après une modification de `index.html`, incrémenter `VERSION` dans `sw.js` pour que les joueurs ayant installé l'application reçoivent la nouvelle version.

## Pistes d'évolution

- Manettes (Gamepad API)
- Nouveaux héros, arènes et ennemis (les tableaux `HEROES` et `LEVELS` se complètent à volonté)
- Duel en ligne : relais TURN pour les réseaux restrictifs, reconnexion après coupure
- Icônes PNG pour l'écran d'accueil de l'iPhone
- Tableau des meilleurs scores
- Séparer le script en modules

## Licence

[MIT](LICENSE) - Louis Rouanet, [arx-systema.fr](https://www.arx-systema.fr)
