# Défi Dédale emagresal of ze night · Équipe Insomnie

**Les Réserves du musée**, un labyrinthe en pixel art du « Musée des Souvenirs du Futur » (Nuit de l'Info 2026, INSA Rouen Normandie).

- **Page du jeu :** ADRESSE DU SITE/#/reserves
- **Code (Git) :** https://github.com/rojankaya/Insomnie_N2I_2026 (fichiers `public/js/dedale.js` et `public/js/reserves-pixel.js`, classement dans `server.js`)

## Lancer une partie

1. Ouvrir la page du jeu (ou le menu du site → « Les Réserves »).
2. Cliquer sur **« Commencer la mission »**. La mission du jour s'affiche à droite du plan : ramener la caisse dorée d'un souvenir effacé.
3. Jouer au clavier (flèches, Z Q S D ou W A S D) ou avec les boutons tactiles sous le plan.
4. À la fin, saisir son **pseudo** pour entrer au **classement du serveur** (10 meilleurs scores).

Aucun compte, aucune installation. Une légende en pixel art sous le jeu présente chaque élément.

## Commandes

| Touche | Action |
| --- | --- |
| Flèches, Z Q S D ou W A S D | Se déplacer |
| Espace | Tirer au pistolet laser, dans la direction du regard (munitions infinies, un tir toutes les 0,9 s) |
| C | Scanner temporel : révèle la carte 3 fois par partie (si la Chrono-Poche a été achetée au musée, ou en visite libre) |

Options à cocher : **brouillard de mémoire** (activé par défaut ; on ne voit que les cases proches et la carte s'oublie au bout de 15 s) et **gardiens pacifiques** (ils patrouillent mais ne tirent pas).

## Le but

- Trouver la **caisse dorée** au fond des réserves (+30 points) et la rapporter au **monte-charge** rayé jaune et noir, le point de départ, avant la fin des **120 secondes**.
- Mission réussie : +50 points, plus 2 points par seconde restante, et le souvenir est restauré gratuitement dans le musée.
- Les points rapportent aussi des Chronos, la monnaie du musée (jusqu'à 40 par partie).
- Le labyrinthe change chaque jour, mais il est **le même pour tout le monde pendant la nuit** : on peut comparer les scores.

## Gardiens robots et laser (lasergame)

- 3 robots gardiens patrouillent. S'ils vous voient, ils vous prennent en chasse, visent pendant 1 s puis tirent (au plus toutes les 3,2 s).
- **Touché par un gardien :** −8 secondes et **vous lâchez la caisse** à côté de vous.
- **Toucher un gardien au laser :** il est étourdi 5 s (il devient gris avec des « z ») et vous gagnez +15 points.
- **Tirer sur une étagère ou un mur :** le tir est renvoyé, −3 secondes.
- **Tirer sur une pile de cartons :** elle se renverse et ouvre un raccourci (+5 points).

## Actions et séquences cachées

### Les portes d'archives

Chaque porte porte une année sur sa plaque de laiton. La première fois qu'on la franchit, elle donne +10 points et **l'effet de l'invention de cette année**. Aux passages suivants, elle donne un **« souvenir altéré »** : un autre effet, souvent un piège, sans que l'apparence de la porte change.

| Année | Invention | 1er passage | Passages suivants (souvenir altéré) |
| --- | --- | --- | --- |
| 2007 | Smartphone | GPS : le chemin vers l'objectif s'affiche 5 s | Batterie à plat : vue réduite 6 s |
| 2012 | CRISPR | Laser perçant 8 s : il traverse les gardiens et **détruit les étagères** | Mutation : commandes inversées 6 s |
| 2015 | Fusée réutilisable | Retour à la porte précédente | Faille temporelle : téléportation au hasard |
| 2019 | Trou noir | Tous les gardiens étourdis 5 s | Tous les gardiens foncent sur vous 8 s |
| 2020 | Vaccin à ARN | Bouclier : absorbe le prochain tir | Effet secondaire : immobilisé 1,5 s |
| 2022 | Fusion | Tir rapide 6 s (un tir toutes les 0,3 s) | Surchauffe : laser coupé 5 s |
| 2031 | Traducteur | Les panneaux se lisent : la carte se dévoile 4 s | Brouillage : points inversés 6 s |
| 2039 | Village lunaire | Gravité lunaire : +10 secondes | Éclipse : −10 secondes |

### La suite secrète

Franchir pour la première fois, **à la suite**, les portes **2007 → 2012 → 2020** (smartphone, ciseaux génétiques, vaccin) donne **+50 points et 20 Chronos**.

### Astuces

- La porte 2019 au premier passage neutralise tous les gardiens : idéale juste avant de récupérer la caisse.
- La porte 2012 (laser perçant) permet de creuser un raccourci à travers les étagères pour le retour.
- Une porte déjà franchie devient un piège : on peut s'en servir exprès (2015 altérée téléporte au hasard, ce qui peut sauver une partie mal engagée).
- Le monte-charge reste encadré en jaune même dans le brouillard.

## Classement

Les scores sont enregistrés sur le serveur (`GET` et `POST /api/scores`) : pseudo, score vérifié (entier de 0 à 5000) et limite de 10 envois par minute pour éviter le spam.

## Accessibilité

Tout se joue au clavier ou au tactile, le brouillard peut être désactivé, les sons sont coupés par défaut, les animations sont réduites si le système le demande, et les événements sont annoncés aux lecteurs d'écran.
