# Bataille des Champions

Jeu d'arcade 16 bits en duel, jouable directement dans le navigateur : un joueur contre l'IA, ou deux joueurs sur le même clavier.

**Jouer en ligne : https://bataille-champions.vercel.app**

## Le principe

Frappez le dessous des plateformes pour renverser les monstres, puis poussez-les hors de l'arène. Le premier à **5 points** l'emporte, ou le dernier survivant (3 cœurs chacun).

- Trois héros aux aptitudes distinctes : Chevalier d'Azur (équilibré), Éclaireur Carmin (vitesse et saut), Golem d'Ocre (onde de choc élargie).
- Trois arènes : Égouts classiques, Bastion glacé (inertie), Forge souterraine (rythme effréné).
- Trois types d'ennemis, un bloc POW, des pièces bonus, des combos.
- Bruitages synthétisés en direct (Web Audio API), sans aucun fichier audio.
- Contrôles tactiles sur téléphone.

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
icons/                  icône de l'application
vercel.json             en-têtes et réglages d'hébergement
```

Les données du jeu (héros, arènes) sont regroupées en tête du script : `HEROES` et `LEVELS`. Ajouter un héros ou une arène revient à ajouter un objet à l'un de ces tableaux.

## Déploiement

Le dépôt est relié à Vercel : chaque `git push` sur `main` met le jeu en ligne automatiquement. Le site est purement statique ; il se déplace sans modification vers GitHub Pages, Netlify, Cloudflare Pages ou n'importe quel hébergement de fichiers.

Après une modification de `index.html`, incrémenter `VERSION` dans `sw.js` pour que les joueurs ayant installé l'application reçoivent la nouvelle version.

## Pistes d'évolution

- Mode en ligne à deux joueurs
- Manettes (Gamepad API)
- Nouveaux héros, arènes et ennemis
- Tableau des meilleurs scores
- Séparer le script en modules

## Licence

[MIT](LICENSE) - Louis Rouanet, [arx-systema.fr](https://www.arx-systema.fr)
