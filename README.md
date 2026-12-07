# Bataille des Champions

Jeu d'arcade 16 bits en duel, jouable directement dans le navigateur : un joueur contre l'IA, deux joueurs sur le même clavier, ou **duel en ligne à distance**.

**Jouer en ligne : https://bataille-champions.vercel.app**

## Le principe

Frappez le dessous des plateformes pour renverser les monstres, puis poussez-les hors de l'arène. Le premier à **5 points** l'emporte, ou le dernier survivant (3 cœurs chacun) : ce sont les réglages par défaut, tout se paramètre.

- Sept héros aux aptitudes distinctes : Chevalier d'Azur (équilibré), Éclaireur Carmin (vitesse et saut), Golem d'Ocre (onde de choc élargie), Mage de Jade (agile), Funambule Violet (saut géant, frappe précise), Le Gardien (solide), Archer Sylvestre (précis).
- Huit coloris au choix pour chaque héros (Origine, Or, Argent, Rubis, Émeraude, Saphir, Améthyste, Onyx), dans un second temps, à la manière des frères de couleur d'antan. Deux joueurs au même héros et au même coloris : le second change automatiquement.
- Six arènes : Égouts classiques, Bastion glacé (inertie), Forge souterraine (rythme effréné), Station orbitale (gravité réduite), Canopée sauvage (escalier vertical), Citadelle des sables (étages serrés) ; choix de l'arène, ou « Au hasard ». Le **fond** (couleurs du décor) se choisit indépendamment de la disposition : d'origine, celui d'une autre arène, ou au hasard.
- Trois types d'ennemis, un bloc POW, des pièces bonus, des combos.
- Bruitages synthétisés en direct (Web Audio API), sans aucun fichier audio.
- Contrôles tactiles sur téléphone, en portrait comme en paysage.
- **Affichage** réglable (propre à chaque appareil) : arène entière (par défaut), vue rapprochée ×1,5, très proche ×2, ou **écran partagé** en duel local. Touche `V` pour changer de vue, touche `F` (ou bouton) pour le plein écran.
- **Rendu graphique** à trois niveaux (propre à chaque appareil, touche `G` ou bouton « Rendu ») : **Années 90** (sobre, le rendu d'origine), **Poussé** (halos, accessoires des héros comme la baguette lumineuse du Mage de Jade, étoiles des monstres étourdis, traînées de glisse) et **Flamboyant** (cheveux de flamme de l'Éclaireur Carmin, étincelles, décor animé propre à chaque arène, vignettage). Ce n'est pas de la 3D : le même jeu en deux dimensions, plus ou moins paré.
- **Intro** au démarrage (deux signatures animées), qui se passe d'une touche, d'un clic, d'un toucher ou d'un bouton de manette, et se désactive dans le menu (case « Afficher l'intro au démarrage »).
- **Manettes** (Gamepad API) : première manette = joueur 1, seconde = joueur 2, côte à côte sur le même écran. Croix ou stick pour se déplacer, A/B/X/Y pour sauter, Start pour la pause. Dans les menus, la croix (ou le stick) déplace la sélection et A valide (A lance ou relance la partie) ; au clavier, les flèches et Entrée font de même.

## Pause et réglages

`Échap`, `Start` à la manette ou le bouton pause en haut à gauche ouvrent le menu commun de la salle de jeux : reprendre, volume des bruitages (le jeu n'a pas de musique), difficulté, plein écran, commandes, retour au titre, salle de jeux. La partie est entièrement figée pendant ce temps.

- La **difficulté** (Facile, Normal, Difficile) est le même réglage que le curseur « Difficulté (IA) » du menu principal : elle ne concerne que le duel contre l'IA.
- Le bouton « Son » coupe tout ; son état et le volume sont mémorisés.
- **En ligne** : la pause de l'hôte fige la partie des deux côtés. L'invité peut ouvrir le menu, mais la partie continue.
- Quitter une manche en cours (bouton « Menu Principal », retour au titre, salle de jeux) demande confirmation : une manche n'est pas sauvegardée.
- À la fin d'une manche, Entrée, les flèches et A sont ignorées un instant pour ne pas relancer en sautant.

## Réglages de la partie

Le menu propose d'abord des **réglages rapides** (préréglages et six curseurs : vitesse du jeu, vitesse des personnages, puissance de saut, vies, points pour gagner, difficulté de l'IA), puis, dans « Réglages avancés », tous les curseurs : **vitesse du jeu** (de ×0,8 à ×2,5, ×1 étant le rythme d'origine), vitesse des personnages, puissance de saut, gravité, vitesse et nombre des monstres, fréquence des monstres et des pièces, durée de vie des pièces, nombre de vies, points pour gagner, durée d'étourdissement, charges du bloc POW, invulnérabilité après blessure, difficulté de l'IA. Quatre préréglages : **Arcade d'antan** (déplacement et saut plus lourds, pièces rares, jeu plus posé ; c'est le standard au premier lancement, proche du jeu d'origine), **Détente**, **Classique** et **Réflexe**. Les réglages sont mémorisés dans le navigateur ; en duel en ligne, ceux de l'hôte s'appliquent aux deux joueurs.

## Duel en ligne

Choisir « Duel en ligne » : l'**hôte** crée une partie et partage le code à 5 caractères (ou le lien « Copier le lien ») ; l'**invité** saisit le code et choisit son héros. L'hôte choisit l'arène et les réglages, puis lance le duel. L'hôte est le joueur 1 (à gauche), l'invité le joueur 2 (à droite).

- Les deux joueurs se connectent en même temps, sans compte ni installation.
- Liaison directe de navigateur à navigateur (WebRTC, bibliothèque [PeerJS](https://peerjs.com) chargée à la demande) ; le courtier public de PeerJS ne sert qu'à la mise en relation, il ne voit pas la partie.
- L'hôte calcule la partie et envoie l'état à l'invité ; l'invité envoie ses touches. Une bonne connexion des deux côtés est préférable ; sans relais TURN, certains réseaux très restrictifs (entreprise, 4G stricte) peuvent empêcher la liaison.
- Commandes en ligne : flèches ou Q/D/Z/Espace, au choix, pour l'hôte comme pour l'invité.

## Commandes

Clavier :

| | Gauche | Droite | Saut |
|---|---|---|---|
| Joueur 1 | Q ou A | D | Z, W ou Espace |
| Joueur 2 | ← | → | ↑ ou Entrée |

`Échap` : pause. `F` : plein écran. `V` : vue. `G` : rendu.

Le menu affiche aussi les commandes **selon l'appareil** : clavier, manette, tactile, avec le nombre de manettes détectées.

Manette et Steam Deck : le jeu lit la manette standard du navigateur. Sur Steam Deck, passer par le modèle de commandes « Manette » de Steam, ou « Clavier WASD » (Z/Q/D et Espace) en mode ordinateur.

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
index.html              la page (HTML et CSS) : menu, intro, écran de jeu
js/socle.js             menu commun « Salle de jeux » (copie à l'identique, ne pas modifier ici)
js/jeu-1.js ... jeu-6.js  le jeu en six morceaux chargés dans l'ordre (audio, données, réglages, moteur, rendu, entrées, duel en ligne, menu commun)
manifest.webmanifest    métadonnées d'installation
sw.js                   service worker (mode hors ligne)
icons/                  icônes de l'application
vercel.json             en-têtes et réglages d'hébergement
```

Les données du jeu (héros, coloris, arènes) sont regroupées dans `js/jeu-1.js` : `HEROES`, `SKINS` et `LEVELS` ; les réglages sont décrits par `DEFAULT_SETTINGS`, `PRESETS` et `SETTING_DEFS`. Ajouter un héros ou une arène revient à ajouter un objet à l'un de ces tableaux.

## Déploiement

Le dépôt est relié à Vercel : chaque `git push` sur `main` met le jeu en ligne automatiquement. Le site est purement statique ; il se déplace sans modification vers GitHub Pages, Netlify, Cloudflare Pages ou n'importe quel hébergement de fichiers.

La version est affichée en bas du menu (pied de page) : elle permet de vérifier d'un coup d'œil que l'appareil joue bien la dernière mise en ligne.

Après une modification de `index.html`, des scripts ou du CSS, incrémenter `VERSION` dans `sw.js` pour que les joueurs ayant installé l'application reçoivent la nouvelle version.
## Pistes d'évolution

- Niveaux plus longs que l'écran (la caméra et l'écran partagé sont prêts à les accueillir)
- Nouveaux héros, arènes et ennemis (les tableaux `HEROES` et `LEVELS` se complètent à volonté)
- Duel en ligne : relais TURN pour les réseaux restrictifs, reconnexion après coupure
- Icônes PNG pour l'écran d'accueil de l'iPhone
- Tableau des meilleurs scores
- Séparer le script en modules

## Licence

[MIT](LICENSE) - Louis Rouanet, [arx-systema.fr](https://www.arx-systema.fr)
