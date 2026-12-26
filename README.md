# Bataille des Champions

Jeu d'arcade 16 bits en duel, jouable directement dans le navigateur : un joueur contre l'IA, deux joueurs sur le même clavier, **duel en ligne à distance**, ou en équipe : sept modes (**Défense de zone**, **Capture du drapeau** et, depuis la version 5.0, **Roi de la zone**, **Drapeau voyageur**, **Tenir la mallette**, **Centre hacker** et **Décapsuleur**).

**Jouer en ligne : https://bataille-champions.vercel.app**

## Le principe

Frappez le dessous des plateformes pour renverser les monstres, puis poussez-les hors de l'arène. Le premier à **5 points** l'emporte, ou le dernier survivant (3 cœurs chacun) : ce sont les réglages par défaut, tout se paramètre.

- Douze héros aux aptitudes distinctes, chacun avec son portrait à la sélection : Chevalier d'Azur (équilibré), Éclaireur Carmin (vitesse et saut), Golem d'Ocre (onde de choc élargie), Mage de Jade (agile), Funambule Violet (saut géant, frappe précise), Le Gardien (solide), Archer Sylvestre (précis), Lancelin des Bois (lame et écu), Sentinelle des Astres (armure), Frère Tancrède (moine lutteur), Messire Véloce (course), Maître Gaspard (artisan).
- Huit coloris au choix pour chaque héros (Origine, Or, Argent, Rubis, Émeraude, Saphir, Améthyste, Onyx), dans un second temps, à la manière des frères de couleur d'antan. Deux joueurs au même héros et au même coloris : le second change automatiquement.
- Neuf arènes, chacune avec son décor peint et sa vignette à la sélection : Égouts classiques, Bastion glacé (inertie), Forge souterraine (rythme effréné), Station orbitale (gravité réduite), Canopée sauvage (escalier vertical), Citadelle des sables (étages serrés), Aqueduc des Césars, Cloître de nuit, Remparts du port ; choix de l'arène, ou « Au hasard ». Le **fond** (couleurs du décor) se choisit indépendamment de la disposition : d'origine, celui d'une autre arène, ou au hasard.
- Quatre types d'ennemis (dont la **tortue**, verte, parfois rouge : la rouge est plus rapide et saute), un bloc POW, des combos.
- **Seule la pièce rapporte un point** : un monstre vaincu ne donne rien, mais une pièce sort alors d'un des deux tuyaux du haut, au hasard, et il faut aller la prendre avant qu'elle ne disparaisse. Les pièces ne tombent plus d'elles-mêmes (le curseur de fréquence des pièces a disparu des réglages). Faire perdre un cœur à l'adversaire ne rapporte plus de point non plus (il perd seulement son cœur).
- **Étoile angélique** : un objet rare (en moyenne une par minute, réglable ou désactivable par le curseur « Étoile angélique (rareté) ») qui sort d'un tuyau et se balade en rebondissant. La prendre rend invincible pendant 8 secondes (durée affichée dans le bandeau du haut et par un halo autour du héros, qui clignote pendant les deux dernières secondes) et tue les monstres au toucher, chacun laissant sa pièce. Le bot la cherche aussi.
- **Marteau frénétique** (version 5.0) : un second objet rare, plus rare encore que l'étoile (curseur « Marteau frénétique (rareté) », réglable de « Jamais » à « Très fréquent », « Rare » par défaut). Il sort aussi d'un tuyau du haut et rebondit ; le prendre arme le héros pendant **7 secondes** (durée affichée dans le bandeau du haut sous la forme « MARTEAU n s », marteau animé devant le héros). Le héros frappe alors tout seul, un coup toutes les 0,4 seconde, devant lui (portée courte) : un monstre touché est écrasé et laisse sa pièce (comme s'il avait été tué). Le gros monstre-capsule du Décapsuleur encaisse un coup par balancement puis est écrasé quand il est renversé. Avec la collision entre personnages activée, un coup repousse aussi l'adversaire (aucun dégât) ; désactivée, il ne touche que les monstres. Le héros étourdi ne frappe plus ; le marteau est perdu en cas de K.O. Le bot le cherche et s'en sert sur les monstres. Disponible en duel (contre l'IA, à deux, en ligne) et dans les cinq nouveaux modes en équipe, pas dans la Défense de zone ni la Capture du drapeau d'origine.
- **Collision entre personnages** : case « Collision entre personnages » dans les réglages et dans le menu Pause (mémorisée). Désactivée, les héros se traversent : plus de rebond quand ils se percutent en duel, plus de poussée entre adversaires dans les modes en équipe.
- Les pièces, les tortues et l'étoile concernent le duel (contre l'IA, à deux, en ligne) ; Défense de zone et Capture du drapeau gardent leur propre décompte.
- Bruitages synthétisés en direct (Web Audio API), sans aucun fichier audio.
- Une **bande-annonce** animée (bouton « 🎬 Bande-annonce » en haut) : les héros, les arènes, les boss, la course et les modes, dessinés par le code du jeu.
- Contrôles tactiles sur téléphone, en portrait comme en paysage, pour un ou deux joueurs sur le même écran.
- **Affichage** réglable (propre à chaque appareil) : arène entière (par défaut), vue rapprochée ×1,5, très proche ×2, ou **écran partagé** en duel local. Touche `V` pour changer de vue, touche `F` (ou bouton) pour le plein écran.
- **Rendu graphique** à trois niveaux (propre à chaque appareil, touche `G` ou bouton « Rendu ») : **Années 90** (sobre, le rendu d'origine), **Poussé** (halos, accessoires des héros comme la baguette lumineuse du Mage de Jade, étoiles des monstres étourdis, traînées de glisse) et **Flamboyant** (cheveux de flamme de l'Éclaireur Carmin, étincelles, décor animé propre à chaque arène, vignettage). Ce n'est pas de la 3D : le même jeu en deux dimensions, plus ou moins paré.
- **Intro** au démarrage (deux signatures animées), qui se passe d'une touche, d'un clic, d'un toucher ou d'un bouton de manette, et se désactive dans le menu (case « Afficher l'intro au démarrage »).
- **Manettes** (Gamepad API) : première manette = joueur 1, seconde = joueur 2, côte à côte sur le même écran. Croix ou stick pour se déplacer, A/B/X/Y pour sauter, Start pour la pause. Dans les menus, la croix (ou le stick) de n'importe quelle manette branchée déplace la sélection et A valide, donc les deux joueurs peuvent choisir leur héros chacun avec sa manette (A lance ou relance la partie) ; au clavier, les flèches et Entrée font de même.

## Comment jouer

À la **première partie**, trois ou quatre bulles s'affichent sur l'écran de jeu : où est votre héros, quoi presser, comment marquer et le piège à éviter. La partie est figée tant qu'elles sont là ; « Passer » les ferme (aussi Échap ou B). Le duel, la Défense de zone et la Capture du drapeau ont chacun leurs bulles, montrées une fois par appareil, jamais au lancement d'un duel en ligne.

- Bouton **Comment jouer** sur l'écran titre : un tour d'horizon, puis l'aide à l'écran revient à la partie suivante.
- Menu pause, entrée **Comment jouer** : les bulles de l'écran où l'on se trouve. En ligne, comme pour le menu, seul l'hôte fige la partie.
- Les commandes nommées sont celles de l'appareil utilisé (clavier, manette ou tactile).

## Modes en équipe : sept modes

Depuis l'écran titre, bloc « Modes en équipe ». Un écran de préparation permet de choisir le mode, le format (**1 contre 1** ou **2 contre 2**), l'arène, et qui occupe chaque place (Joueur 1, Joueur 2 ou IA), chaque humain choisissant son héros : J1 contre J2, J1 contre l'IA, J1 et J2 ensemble contre deux IA, J1 et IA contre J2 et IA. Équipes **Azur** et **Rubis**. Ces modes se jouent **sur un seul appareil**, pas en ligne. Au tactile, deux joueurs tiennent sur le même écran : boutons de J1 à gauche (bordés de bleu), de J2 à droite (bordés de rouge).

- **Défense de zone** : 1 point par seconde tant que seule votre équipe est dans la zone ; à deux équipes dedans, personne ne marque. La zone se déplace toutes les 25 secondes. Premier à **40**, ou meilleur score après 3 minutes.
- **Capture du drapeau** : rapportez le drapeau adverse à votre base pendant que le vôtre y est. Un porteur touché le lâche ; un drapeau à terre rentre quand son équipe le touche, ou seul au bout de 6 secondes. Premier à **3**, ou meilleur score après 4 minutes.
- **Égalité** au temps : une minute de plus, le prochain point gagne ; sinon match nul.
- **Attaquer, modes classiques (Zone et Drapeau)** : sauter sur la tête d'un adversaire ou lui envoyer un monstre renversé le met K.O. (retour à la base 2 secondes plus tard). Frapper sous sa brique, déclencher le bloc POW ou le contact d'un monstre l'étourdit et lui fait lâcher le drapeau : le toucher alors le met K.O. Pas de tir ami.
- Moins de monstres qu'en duel, pas de pièces (sauf au Décapsuleur), le bloc POW se recharge toutes les 30 secondes. Les bases et les zones sont placées là où tous les héros de la partie peuvent monter avec les réglages en cours.

### Les cinq nouveaux modes (version 5.0)

Ils se choisissent dans l'écran de préparation (groupe « Nouveaux modes »), ont leurs propres bulles d'aide et leur ligne dans Records, et partagent **la règle d'étourdissement** et le **marteau frénétique** :

- **Étourdir, puis K.O.** : un saut sur la tête d'un combattant non étourdi l'**étourdit** (environ 1,8 seconde, il lâche ce qu'il porte, ne peut plus bouger) et vous fait rebondir ; un second saut sur un combattant déjà étourdi le met **K.O.** Le toucher de côté ne suffit plus. Un monstre qui marche étourdit ; un monstre renversé que l'on envoie sur un adversaire l'étourdit d'abord, puis le met K.O. s'il l'est déjà.
- **Roi de la zone** : comme la Défense de zone, mais avec la règle d'étourdissement et le marteau : 1 point par seconde seul dans la zone, qui change de place toutes les 20 secondes. Premier à **45**, ou meilleur score après 3 minutes.
- **Drapeau voyageur** (« le drapeau change de place ») : **un seul** drapeau, doré, au centre au départ. Le rapporter à sa base rapporte 1 point ; il réapparaît ailleurs dans l'arène. Non pris, il change de place au bout de 25 secondes ; lâché au sol, au bout de 10. Premier à **4**, ou meilleur score après 4 minutes.
- **Tenir la mallette** (clin d'œil à *Perfect Dark*, « Hold the Briefcase ») : le porteur de la mallette rapporte 1 point par seconde à son équipe ; l'étourdir la lui fait lâcher. Libre elle change de place après 15 secondes, à terre après 10. Premier à **50**, ou meilleur score après 3 minutes.
- **Centre hacker** (clin d'œil à *Perfect Dark*, « Hacker Central » : la télécommande) : prenez la télécommande, portez-la jusqu'à la console au centre de l'arène et restez dessus **4 secondes** : 1 point. Quitter la console fait redescendre la jauge deux fois plus vite qu'elle ne monte ; être étourdi la remet à zéro et fait lâcher la télécommande. Après chaque piratage, console et télécommande changent de place. Premier à **3**, ou meilleur score après 4 minutes.
- **Décapsuleur** (clin d'œil à *Perfect Dark*, « Pop a Cap », adapté) : un **monstre-capsule**, gros crabe à bouchon, arrive 4 secondes après le départ. Trois coups sous sa brique le rendent chaque fois plus rapide et plus furieux, puis il est renversé ; un coup de pied sur lui fait sauter son bouchon, une **grosse pièce qui vaut 5 points**, et il disparaît (il revient 12 secondes plus tard). Les monstres ordinaires laissent une pièce de 1 point. Seules les pièces rapportent des points, comme en duel. Premier à **15**, ou meilleur score après 3 minutes 30.
- **L'IA** joue les cinq modes : elle va chercher l'objet, escorte le porteur ou chasse celui qui le tient, reste sur la console, vise la grosse pièce, retourne les monstres par en dessous et achève les adversaires étourdis d'un saut sur la tête.
- L'**IA** suit la difficulté choisie (Facile, Normal, Difficile) ; à deux, elle se répartit les rôles.
- En vue rapprochée, une flèche indique la zone, les drapeaux, la mallette, la télécommande, la console ou le monstre-capsule hors de l'écran.

**Course au drapeau** (sixième des nouveaux modes) : une longue piste à parcourir, et la première équipe qui touche le drapeau gagne la manche (au bout de 3 minutes, la plus avancée). Deux pistes traversent les arènes du jeu, la Voie des Cités et la Voie des Cimes, avec leur décor, la glace et la faible pesanteur ; trois longueurs de piste tirée au sort. Au choix : le sens (droite, gauche ou hasard), 1 à 3 manches gagnantes, plus ou moins de monstres. Une chute renvoie au dernier fanion ; sauter sur un monstre donne de l'élan ; les caisses frappées par dessous offrent élan, étoile ou foudre, les meilleurs bonus allant aux retardataires. Les héros courent presque à la même allure. À deux sur le même écran, l'image se partage en deux moitiés. Code : `js/course.js`, contrôle : `node outils/controle_course.mjs`.

Le code est dans `js/equipes.js` (règles, préparation, dessin) et `js/equipes_ia.js` (l'IA apprend au lancement les sauts possibles de chaque héros en rejouant la vraie physique du jeu).

## Aventure : la Reconquête (version 5.2)

Seul ou à deux sur le même appareil (les deux héros dans le même camp), trois quartiers et neuf étapes (puis une revanche), ouvertes l'une après l'autre : chasser des monstres, ramasser des pièces, tenir sur la glace, puis un boss.

| Boss | Ce qu'il fait | Sa faiblesse |
|---|---|---|
| **Gorgulus**, le singe du beffroi | lance des tonneaux et bondit d'un étage à l'autre | renvoyez-lui ses tonneaux |
| **Basilic**, le roi lézard | marche, bondit et crache des boules de feu | l'étourdir sous ses pieds |
| **Ignivolus**, le dragon d'airain | vole et lâche des braises | attendre qu'il se pose |

Règle commune : frapper la brique sous les pieds du boss (ou le bloc POW) l'étourdit, puis un saut sur sa tête le blesse. Les cœurs dépendent de la difficulté (5, 4 ou 3). À deux, un héros à terre se relève au bout de 7 secondes tant que l'autre tient. Un cœur sort parfois d'un tuyau quand il en manque un ; seul, une chute est pardonnée une fois (second souffle). À mi-vie, un boss devient furieux. Chaque étape garde ses étoiles (trois sans une égratignure) et son meilleur temps. Après le dragon s'ouvre la revanche des trois boss à la suite. La progression est mémorisée et emportée par le code de sauvegarde. Les boss et le Champion ont chacun leur thème, écrit pour le jeu et joué par le code (volume « Musique » du menu Pause). Créations originales : aucun nom, personnage ni image d'un autre jeu. L'aventure ne se joue pas en ligne.

## Tournoi des Champions (version 5.2)

Un ou deux joueurs, huit combattants : quart, demie et finale en duels ordinaires. À deux, chacun est dans sa moitié du tableau : ils ne peuvent se rencontrer qu'en finale. Le vainqueur défie le **Champion du Colisée** : six couronnes, et chaque pièce que prend son adversaire en fait tomber une ; les siennes lui en rendent une ; les monstres ne le blessent que si on les lui lance ; toutes les 18 secondes il saisit le marteau frénétique. Les adversaires s'aiguisent d'un tour à l'autre, et à mi-couronnes le Champion devient furieux : plus vif, le marteau plus souvent. Le tournoi en cours est mémorisé : on le reprend plus tard.

## Records et sauvegarde

Menu pause, entrée **Records** : victoires contre l'IA, meilleure série et victoire la plus rapide en duel (par difficulté), plus grand nombre de monstres renversés en une manche, victoires et défaites en Zone et au Drapeau, plus belle victoire dans chacun, et victoires et défaites dans chacun des cinq nouveaux modes. « Nouveau record ! » s'affiche à la fin de la partie.

- Seules les parties **terminées** comptent ; une partie quittée n'enregistre rien. Le duel en ligne n'est pas compté.
- La difficulté retenue est la plus basse utilisée pendant la partie. La victoire la plus rapide demande au moins 5 points à atteindre et 3 cœurs.
- Les modes en équipe comptent quand tous les humains sont du même côté, face à des IA seules ; les matchs nuls ne comptent pas.

Menu pause, entrée **Sauvegarde** : un code à copier pour emporter records, réglages, affichage, son et composition des équipes sur un autre appareil, puis à coller là-bas.

## Pause et réglages

`Échap`, `Start` à la manette ou le bouton pause en haut à gauche ouvrent le menu commun de la salle de jeux : reprendre, comment jouer, volume des bruitages (le jeu n'a pas de musique), difficulté, plein écran, records, sauvegarde, commandes, retour au titre, salle de jeux. La partie est entièrement figée pendant ce temps.

- La **difficulté** (Facile, Normal, Difficile) est le même réglage que le curseur « Difficulté (IA) » du menu principal : elle concerne le duel contre l'IA et l'IA des modes en équipe. Dans le duel : **Facile** hésite (une décision toutes les 10 images) ; **Normal** esquive les monstres qui viennent vers lui, va chercher les pièces (y compris sur une autre plateforme, en suivant les trajets appris des modes en équipe) et vise le monstre étourdi le plus proche ; **Difficile** décide à chaque image, prend aussi les pièces en hauteur, renverse de préférence les monstres dont le coup partira vers le joueur et déclenche le bloc POW quand deux monstres marchent au sol.
- Le bouton « Son » coupe tout ; son état et le volume sont mémorisés.
- **En ligne** : la pause de l'hôte fige la partie des deux côtés. L'invité peut ouvrir le menu, mais la partie continue.
- Quitter une manche en cours (bouton « Menu Principal », retour au titre, salle de jeux) demande confirmation : une manche n'est pas sauvegardée.
- À la fin d'une manche, Entrée, les flèches et A sont ignorées un instant pour ne pas relancer en sautant.

## Réglages de la partie

Le menu propose d'abord des **réglages rapides** (préréglages et six curseurs : vitesse du jeu, vitesse des personnages, puissance de saut, vies, points pour gagner, difficulté de l'IA), puis, dans « Réglages avancés », tous les curseurs : **vitesse du jeu** (de ×0,8 à ×2,5, ×1 étant le rythme d'origine), vitesse des personnages, puissance de saut, gravité, vitesse et nombre des monstres, fréquence des monstres, rareté de l'étoile angélique, durée de vie des pièces, collision entre personnages, nombre de vies, points pour gagner, durée d'étourdissement, charges du bloc POW, invulnérabilité après blessure, difficulté de l'IA. Quatre préréglages : **Arcade d'antan** (déplacement et saut plus lourds, jeu plus posé ; c'est le standard au premier lancement, proche du jeu d'origine), **Détente**, **Classique** et **Réflexe**. Les réglages sont mémorisés dans le navigateur ; en duel en ligne, ceux de l'hôte s'appliquent aux deux joueurs.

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

En équipe : mêmes touches ; sans Joueur 2, les flèches pilotent aussi le Joueur 1. Sur l'écran de préparation, `Échap` ou B revient au titre.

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
js/parcours.js          écrans et mise en place communs au tournoi et à l'aventure
js/tournoi.js           tableau du tournoi et Champion du Colisée
js/aventure.js          étapes, boss, dessin et progression de l'aventure
js/guide.js             bulles « Comment jouer » (textes et cibles de chaque écran)
js/records.js           records et « Nouveau record ! »
js/equipes_ia.js        IA des modes en équipe (déplacements entre plateformes, rôles)
js/equipes.js           les sept modes en équipe (règles, objets, console, monstre-capsule, dessin)
css/tailwind.css        feuille Tailwind compilée (ne pas modifier à la main)
outils/construire-css.sh  recompile css/tailwind.css après l'ajout de classes Tailwind (Node requis)
outils/controle.mjs     contrôle de bout en bout sans son (Playwright, navigateur invisible : `node outils/controle.mjs [dossier_de_captures]`) : points sur la pièce seule, tuyaux, tortues, étoile, option de collision, deux manettes simulées, bouton pause et Start, duel en ligne (codage de l'état), rendu à tous les niveaux, parties complètes IA contre IA
outils/controle_modes.mjs  contrôle de la version 5.0 sans son (`node outils/controle_modes.mjs [rapide] [dossier_de_captures]`) : marteau frénétique, règle d'étourdissement, règles de chacun des cinq nouveaux modes, aide à l'écran, deux manettes simulées, parties bots contre bots de chaque mode sur plusieurs graines (1 contre 1 et 2 contre 2)
outils/controle_parcours.mjs  contrôle du tournoi et de l'aventure sans son, dont les trois boss combattus aux seules commandes
outils/verifier_acces.js  contrôle que toutes les plateformes de chaque arène sont atteignables par chaque héros (à lancer après tout changement d'arène ou de héros)
manifest.webmanifest    métadonnées d'installation
sw.js                   service worker (mode hors ligne)
icons/                  icônes de l'application
vercel.json             en-têtes et réglages d'hébergement
```

Les données du jeu (héros, coloris, arènes) sont regroupées dans `js/jeu-1.js` : `HEROES`, `SKINS` et `LEVELS` ; les réglages sont décrits par `DEFAULT_SETTINGS`, `PRESETS` et `SETTING_DEFS`. Ajouter un héros ou une arène revient à ajouter un objet à l'un de ces tableaux, puis à lancer `node outils/verifier_acces.js` : règle retenue, jamais plus de 118 px entre deux étages utiles.

Les héros sont dessinés un peu plus grands que leur boîte de collision (32 x 42, inchangée) et leur taille suit celle de l'écran ; chacun a son visage (visière, lunettes, casquette, heaume, capuche) et une expression (yeux écarquillés en l'air, croix après un coup, sourire du vainqueur). Au premier lancement sur un petit écran, la vue est « Rapprochée ».

## Déploiement

Le dépôt est relié à Vercel : chaque `git push` sur `main` met le jeu en ligne automatiquement. Le site est purement statique ; il se déplace sans modification vers GitHub Pages, Netlify, Cloudflare Pages ou n'importe quel hébergement de fichiers.

La version est affichée en bas du menu (pied de page) : elle permet de vérifier d'un coup d'œil que l'appareil joue bien la dernière mise en ligne.

Après une modification de `index.html`, des scripts ou du CSS, incrémenter `VERSION` dans `sw.js` et le `?v=` des fichiers de `index.html` (version 5.0 du 14 décembre 2026) pour que les joueurs ayant installé l'application reçoivent la nouvelle version ; le service worker ignore la chaîne `?v=` pour trouver ses fichiers en cache.
## Pistes d'évolution

- Niveaux plus longs que l'écran (la caméra et l'écran partagé sont prêts à les accueillir)
- Nouveaux héros, arènes et ennemis (les tableaux `HEROES` et `LEVELS` se complètent à volonté)
- Duel en ligne : relais TURN pour les réseaux restrictifs, reconnexion après coupure
- Icônes PNG pour l'écran d'accueil de l'iPhone
- Modes en équipe en ligne
- Séparer le script en modules

## Licence

[MIT](LICENSE) - Louis Rouanet, [arx-systema.fr](https://www.arx-systema.fr)
