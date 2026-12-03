# Musée des Souvenirs du Futur · équipe Insomnie · Nuit de l'Info 2026

> En tapant n'importe quoi dans le prompt d'une obscure IA, vous avez été projeté en 2046.
> De retour en 2026, vos souvenirs s'effacent : reconstruisez le musée des réussites de l'Humanité avant qu'il ne soit trop tard.

Réponse au sujet national 2026 : un musée des réussites de l'Humanité entre 2006 et 2046, **ouvert à toutes et tous**, qui se dévoile petit à petit.

## Le principe

1. On joue aux mini-jeux pour gagner des **Chronos** (monnaie fictive, jamais d'argent réel).
2. On peut les miser au **Casino du Temps**, dont la frise-roulette cache des **mémoires mystère** rares.
3. On achète à la **boutique** les objets de ses souvenirs : inventions, découvertes, aventures humaines.
4. Chaque objet acheté est **exposé dans sa salle** et restaure un souvenir. Quand les 4 salles ont retrouvé au moins un souvenir, la salle **Vision 2046** s'ouvre.

Les objets datés avant 2026 sont des réussites réelles ; les suivants sont des souvenirs imaginés.

## Les 5 défis

| Défi | Dans le musée | Fichier |
| --- | --- | --- |
| n°1 All in sur l'expérience utilisateur (CGI) | Le **Casino du Temps**, salon de jeux du sous-sol (tapis vert, bois, cartes à jouer) : la **Frise des Inventions** (une roulette en forme de frise chronologique qui défile sous une aiguille : 10 Chronos le tour ; 60 % rien, 20 % mise rendue, 10 % double, 5 % ×5, 5 % **mémoire mystère**, seul moyen d'obtenir ces 6 souvenirs rares), la Machine à sous quantique et le 21 de 2046 (la banque tire jusqu'à égaler ou dépasser le joueur ; à égalité, la mise est rendue). Salon des probabilités, page 404 « Rien ne va plus » | `public/js/casino.js` |
| n°3 Casse-site (Capgemini) | **Le Mur de l'Oubli** : les briques sont des problèmes du monde (CO₂, soif, épidémie…), chaque brique cassée révèle l'invention qui y répond. Briques Eurêka, dorée et bug temporel | `public/js/cassebriques.js` |
| n°6 Ctrl+Alt+Lab (myDiL Lille) | **La Chrono-Poche**, assistante du plan : une console portable de 1989 usée, rafistolée en 2041 avec une IA de poche, une antenne et un scanner temporel. À débloquer (40 Chronos). Son IA répond aux questions sur tous les objets du musée, et sa télémétrie (batterie, signal, température, scanner des salles) arrive en direct du serveur : c'est son jumeau numérique | `public/js/chronopoche.js`, `server.js` (`/api/chrono-poche/*`) |
| n°11 Dédale emagresal of ze night (Lasergame-Evolution) | **Le Couloir du Temps** : labyrinthe contre la montre dans le **brouillard de mémoire** (on ne voit que les cases proches, ce qu'on a vu s'efface en 15 s), une porte = une année, effets qui changent à chaque passage, tir sur les murs fissurés, combo secret, scanner temporel de la Chrono-Poche, commandes tactiles, classement serveur | `public/js/dedale.js`, `server.js` (`/api/scores`) |
| n°24 Le pingouin prend la page ! (Kernel Panic Systems) | **Pingu, gardien de nuit** : dans chaque salle, il saute sur les vrais éléments HTML de la page (titres, paragraphes, cartels ; les boutons sont des ressorts) pour rattraper les fragments de mémoire | `public/js/pingu.js` |

## Lancer le projet

Node.js 18 ou plus, **aucune dépendance** à installer.

```bash
npm start          # ou : node server.js
# puis ouvrir http://localhost:3000
```

Variable d'environnement facultative :

| Variable | Rôle |
| --- | --- |
| `PORT` | Port d'écoute (3000 par défaut) |

Le classement du labyrinthe est enregistré dans `data/scores.json` (créé automatiquement).

## API

| Méthode | Route | Rôle |
| --- | --- | --- |
| GET | `/api/scores` | 10 meilleurs scores du Couloir du Temps |
| POST | `/api/scores` | `{ "pseudo": "...", "score": 123 }`, score vérifié (entier entre 0 et 5000) |
| GET | `/api/chrono-poche/stream` | Télémétrie de la Chrono-Poche en direct (Server-Sent Events, toutes les 2 s) |
| GET | `/api/chrono-poche/etat` | Dernière télémétrie en JSON |

Exemple de message de la Chrono-Poche :

```json
{ "id": "chrono-poche-01", "t": "2026-12-04T01:12:00.000Z", "batterie": 86, "enCharge": false, "signal": -63, "tempCpu": 40.2,
  "scanner": { "numerique": 41, "vivant": 77, "cosmos": 25, "energie": 58 }, "signalLePlusFort": "vivant", "connectes": 3 }
```

## Direction artistique

« Un musée classique, fait à la main, envahi par le futur » : papier et encre, lettre d'accueil manuscrite, notes du conservateur sur post-it,
étiquettes de prix écrites à la main, objets posés sur des socles éclairés dans des vitrines. Chaque salle a son ambiance (mur et motif) :
circuits pour le Numérique, cellules pour le Vivant, ciel étoilé pour le Cosmos, rayons de soleil pour l'Énergie.
Le futur arrive par touches : la Chrono-Poche rafistolée, le scanner temporel, les mémoires mystère. Le casino du sous-sol reste dans le même esprit : tapis vert, bois et cartes à jouer.

## Accessibilité

- **Visite libre** (case en haut de page) : tout le musée est visible sans jouer.
- Tous les jeux se jouent au clavier (flèches, Z Q S D ou W A S D, Espace) ; Pingu et le labyrinthe ont aussi des boutons tactiles. Le brouillard du labyrinthe peut être désactivé.
- Aucun clignotement, sons désactivés par défaut, animations réduites si le système le demande (`prefers-reduced-motion`).
- L'information ne passe jamais par la couleur seule (symboles et textes sur les briques, alertes en toutes lettres).
- Zone `aria-live` pour annoncer les gains, alertes et résultats aux lecteurs d'écran ; lien d'évitement ; contrastes élevés.

## Structure

```
server.js            serveur Node sans dépendance + API
public/index.html    page unique du musée
public/404.html      « Rien ne va plus »
public/css/style.css
public/js/
  app.js             routeur, plan, salles, boutique, à propos
  state.js           réserve de Chronos et objets (localStorage)
  data.js            salles et objets du musée
  util.js            fonctions partagées
  casino.js          défi n°1
  cassebriques.js    défi n°3
  chronopoche.js     défi n°6 (assistante du plan + son IA)
  dedale.js          défi n°11
  pingu.js           défi n°24
```

## Licence et crédits

Code sous licence **MIT** (voir `LICENSE`). Toutes les illustrations (pingouin, icône, console) sont dessinées par l'équipe en SVG ou en CSS ; aucune ressource externe. La Chrono-Poche est une console imaginaire, sans nom ni logo de marque.
Pingu est la mascotte du défi de Kernel Panic Systems ; le pingouin dessiné ici est une création originale de l'équipe.
