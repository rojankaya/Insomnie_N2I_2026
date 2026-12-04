# Musée des Souvenirs du Futur · équipe Insomnie · Nuit de l'Info 2026

> En tapant n'importe quoi dans le prompt d'une obscure IA, vous avez été projeté en 2046.
> De retour en 2026, vos souvenirs s'effacent : reconstruisez le musée des réussites de l'Humanité avant qu'il ne soit trop tard.

Réponse au sujet national 2026 : un musée des réussites de l'Humanité entre 2006 et 2046, **ouvert à toutes et tous**, qui se dévoile petit à petit.

**Site en ligne :** à compléter dès le déploiement (voir « Déployer » plus bas).
**Équipe :** Insomnie, INSA Rouen Normandie. **Défis :** n°1 (CGI), n°3 (Capgemini), n°6 (myDiL), n°11 (Lasergame-Evolution), n°24 (Kernel Panic Systems).

## Le principe

1. On joue aux mini-jeux pour gagner des **Chronos** (monnaie fictive, jamais d'argent réel).
2. On peut les miser au **Casino du Temps**, dont la frise-roulette cache des **mémoires mystère** rares.
3. On achète à la **boutique** les objets de ses souvenirs : inventions, découvertes, aventures humaines.
4. Chaque objet acheté est **exposé dans sa salle** et restaure un souvenir. Quand les 4 salles ont retrouvé au moins un souvenir, la salle **Vision 2046** s'ouvre.

Le musée compte **29 souvenirs** répartis en 4 salles (Numérique, Vivant, Cosmos, Énergie & Climat) plus la salle Vision 2046 : 19 réussites réelles (2006-2023) et 10 souvenirs du futur (2029-2046), dont les dates s'appuient sur des jalons réels.

## Les 5 défis

| Défi | Dans le musée | Fichier |
| --- | --- | --- |
| n°1 All in sur l'expérience utilisateur (CGI) | Le **Casino du Temps**, salon de jeux du sous-sol (tapis vert, filets dorés, jetons), quatre tables : **I. la Frise des Inventions** (roulette en forme de frise : 10 Chronos le tour ; 60 % rien, 20 % mise rendue, 10 % double, 5 % ×5, 5 % **mémoire mystère**, seul moyen d'obtenir ces 6 souvenirs rares) ; **II. le Pari chronologique** (le seul jeu où l'on gagne en connaissant l'histoire : quelle invention est la plus ancienne, ou en quelle année) ; **III. la Machine à sous des souvenirs** (les rouleaux montrent les objets du musée, une salle complète donne une anecdote) ; **IV. le 21 de 2046** avec **trois joueurs IA** qui expliquent chacune de leurs décisions : la Voyageuse (audacieuse), l'Archiviste (stratégie de base) et R-21, un robot qui compte les cartes du sabot et calcule son risque exact de dépasser 21. Salon des probabilités (retours calculés), page 404 « Rien ne va plus » | `public/js/casino.js`, `public/js/casino-ia.js` |
| n°3 Casse-site (Capgemini) | **« Casser cette page »**, le Casse-site pour de vrai : dans n'importe quelle salle, un bouton transforme la page en casse-briques et la balle casse les **vrais éléments du site** (titres, post-it, vitrines, liens, formulaire). Chaque élément a ses points de vie et se fissure, laisse voir sa balise HTML sur l'écran vert de 2046, les liens cassés accélèrent la balle, les vitrines lâchent des Chronos à rattraper ; à la fin, le musée se restaure tout seul | `public/js/cassesite.js` |
| n°6 Ctrl+Alt+Lab (myDiL Lille) | **La Chrono-Poche**, assistante du plan : une console portable de 1989 usée, rafistolée en 2041 avec une IA de poche, une antenne et un scanner temporel. Son **jumeau numérique** a sa propre page, **`/#/chrono-poche`** : température du processeur, batterie, signal temporel et scanner des salles arrivent en direct du serveur. Au-delà de **60 °C**, elle surchauffe : son scanner se coupe et son écran passe en mode économie (batterie < 15 % : veille et recharge ; signal < −85 dBm : scanner non fiable). Bouton **« Simuler un dépassement »** : la température monte au-delà du seuil pendant 20 s, sur les vraies données en direct | `public/js/jumeau.js`, `public/js/chronopoche.js`, `server.js` (`/api/chrono-poche/*`) |
| n°11 Dédale emagresal of ze night (Lasergame-Evolution) | **Les Réserves du musée** (en pixel art : parquet, étagères de livres, cartons, coffre doré, petit explorateur et robots gardiens) : depuis un cartel effacé, on descend chercher la caisse du souvenir dans un labyrinthe (plan d'archives, le même pour tous pendant la nuit) et on la rapporte au monte-charge avant la ronde : réussi, le souvenir est restauré gratuitement. **Gardiens robots** de sécurité qui patrouillent, vous prennent en chasse et tirent au laser ; on les évite ou on les étourdit au **pistolet laser** (munitions infinies, un tir toutes les 0,9 s ; les gardiens visent 1 s puis tirent toutes les 3,2 s). Portes d'archives datées dont l'effet est celui de l'invention de l'année (GPS, laser perçant, bouclier vaccin, trou noir, tir rapide…) puis un « souvenir altéré » au passage suivant, piles de caisses à détruire au laser, suite secrète, brouillard de mémoire, scanner de la Chrono-Poche, commandes tactiles, mode « gardiens pacifiques », classement serveur | `public/js/dedale.js`, `server.js` (`/api/scores`) |
| n°24 Le pingouin prend la page ! (Kernel Panic Systems) | **Pingu, gardien de nuit** : sur la page d'accueil et dans chaque salle, il saute sur les vrais éléments HTML de la page (titres, paragraphes, cartels ; les boutons sont des ressorts) pour rattraper les fragments de mémoire. Chaque balise a son effet : ressorts (le bouton s'écrase avec un « boing ! »), turbos, tapis roulants, dates qui donnent de l'élan pour un double saut, colle, et maintenant **échelles** (la liste `<ul>` du plan de la salle, ↑ ↓ pour grimper) et **murs** (le formulaire `<form>` de recherche, infranchissable). Chaque salle est pensée comme un niveau, avec des éléments de musée ordinaires : cartels accrochés à des hauteurs qui dessinent le thème de la salle (puce, double hélice, trajectoire de lancement, course du soleil), une pièce maîtresse plus large, des panneaux « Le saviez-vous ? », un banc avec audioguide (ressort) et la navigation vers la salle suivante (turbos). Les fragments sont posés exprès : au-dessus du banc (seul un rebond y mène), au-dessus d'une date (il faut le double saut), au milieu de l'échelle, en amont d'un tapis roulant, sur un souvenir qui s'efface, au sommet du mur, sur une corniche. Le visuel officiel de Pingu est pris automatiquement s'il est déposé dans `public/img/` (voir plus bas) | `public/js/pingu.js` |

## Lancer le projet en local

Node.js 18 ou plus, **aucune dépendance** à installer.

```bash
npm start          # ou : node server.js
# puis ouvrir http://localhost:3000
```

Variable d'environnement facultative :

| Variable | Rôle |
| --- | --- |
| `PORT` | Port d'écoute (3000 par défaut) |
| `TRUST_PROXY` | Mettre `1` si le site est déployé derrière un hébergeur ou un proxy (Render, Railway, nginx…) : la limite anti-spam des scores lit alors la vraie adresse du visiteur dans `X-Forwarded-For`. Sans proxy, laisser vide (sinon n'importe qui peut contourner la limite) |

Le classement du labyrinthe est enregistré dans `data/scores.json` (créé automatiquement, non versionné).

## Déployer

Le site a besoin d'un hébergement Node (le classement des Réserves et la télémétrie de la Chrono-Poche passent par le serveur).
Le dépôt contient un `render.yaml` : sur [Render](https://render.com), « New » → « Blueprint », choisir ce dépôt, valider.
Render lance `node server.js` avec `TRUST_PROXY=1`. Sur l'offre gratuite, le classement repart de zéro quand le service redémarre.

Le serveur garde les fichiers du site en mémoire, les compresse (gzip) et répond « 304 » quand le navigateur a déjà la bonne version. Un fichier modifié sur le disque est relu automatiquement.

## API

| Méthode | Route | Rôle |
| --- | --- | --- |
| GET | `/api/scores` | 10 meilleurs scores des Réserves |
| POST | `/api/scores` | `{ "pseudo": "...", "score": 123 }`, score vérifié (entier entre 0 et 5000) |
| GET | `/api/chrono-poche/stream` | Télémétrie de la Chrono-Poche en direct (Server-Sent Events, toutes les 2 s) |
| GET | `/api/chrono-poche/etat` | Dernière télémétrie en JSON (avec `seuils` et `alertes`) |
| POST | `/api/chrono-poche/simuler` | Simule une surchauffe de 20 s (bouton « Simuler un dépassement ») |
| GET | `/api/pingu-visuel` | `{ "fichier": "/img/pingu-officiel.png" }` si le visuel officiel est présent, sinon `null` |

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
- **Visite guidée** (`#/visite`) : la Chrono-Poche raconte les souvenirs un par un, de 2006 à 2046 (flèches ← →, lecture automatique).
- Bouton **Écouter** sur chaque cartel et dans la visite : lecture à voix haute (synthèse vocale du navigateur, en français).
- Dans chaque salle : **recherche** dans les cartels et **plan de la salle** pour aller directement à un objet.
- Tous les jeux se jouent au clavier (flèches, Z Q S D ou W A S D, Espace) ; Pingu et le labyrinthe ont aussi des boutons tactiles. Le brouillard du labyrinthe peut être désactivé.
- Aucun clignotement, sons désactivés par défaut, animations réduites si le système le demande (`prefers-reduced-motion`).
- L'information ne passe jamais par la couleur seule (symboles et textes, alertes en toutes lettres).
- Zone `aria-live` pour annoncer les gains, alertes et résultats aux lecteurs d'écran ; lien d'évitement ; contrastes élevés.

## Structure

```
server.js            serveur Node sans dépendance + API
render.yaml          déploiement sur Render
public/index.html    page unique du musée
public/404.html      « Rien ne va plus »
public/css/style.css
public/js/
  app.js             routeur, plan, salles, boutique, à propos
  state.js           réserve de Chronos et objets (localStorage)
  data.js            salles et objets du musée
  util.js            fonctions partagées
  casino.js          défi n°1 (les quatre tables)
  casino-ia.js       défi n°1 (les joueurs IA du 21)
  chronopoche.js     défi n°6 (assistante du plan + son IA)
  jumeau.js          défi n°6 (page du jumeau numérique, #/chrono-poche)
  dedale.js          défi n°11 (les Réserves du musée)
  reserves-pixel.js  sprites en pixel art des Réserves (16 × 16, dessinés en texte)
  pingu.js           défi n°24
  cassesite.js       défi n°3 (« Casser cette page »)
  visite.js          visite guidée 2006 → 2046
public/img/          favicon (+ visuel officiel de Pingu, à déposer)
```

## Visuel officiel de Pingu

Le défi n°24 demande d'utiliser le visuel de Pingu fourni par Kernel Panic Systems (à demander sur leur Discord).
Il suffit de déposer le fichier dans `public/img/` sous le nom `pingu-officiel.png` (ou `.svg`, `.webp`) :
le serveur le détecte (`/api/pingu-visuel`) et Pingu l'utilise à la place du pingouin dessiné, sans toucher au code.

## Licence et crédits

Code sous licence **MIT** (voir `LICENSE`). Toutes les illustrations (pingouin, icône, console, sprites des Réserves) sont dessinées par l'équipe en SVG, en CSS ou en pixel art ; les sons sont synthétisés dans le navigateur (Web Audio), les icônes sont des caractères Unicode et les polices celles du système : aucune ressource externe. La Chrono-Poche est une console imaginaire, sans nom ni logo de marque.
Pingu est la mascotte du défi de Kernel Panic Systems ; le pingouin dessiné ici est une création originale de l'équipe.
