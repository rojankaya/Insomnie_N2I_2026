// Défi n°11 (Lasergame-Evolution) — Dédale : les Réserves du musée
// Les souvenirs effacés ne sont pas perdus : ils dorment dans des caisses, au sous-sol, dans les réserves.
// Mission : trouver la caisse du souvenir choisi et la rapporter au monte-charge avant la ronde du gardien (le chrono).
//  - labyrinthe 2D (plan d'archives façon papier bleu), le même pour tout le monde pendant la nuit
//  - des portes d'archives datées : chaque porte fait ce que fait l'invention de son année,
//    puis, au passage suivant, produit un « souvenir altéré » (un autre effet) : l'effet change et l'apparence ne dit rien
//  - une suite d'années secrète rapporte un bonus
//  - les caisses empilées se détruisent au laser (raccourcis), tirer dans une étagère fait perdre 3 s
//  - des gardiens robots patrouillent : on les évite, ou on les étourdit au pistolet laser (façon laser game)
//  - brouillard de mémoire, scanner de la Chrono-Poche, pseudo et classement enregistrés sur le serveur
import { etat, sauver, gagner, possede, annoncer } from './state.js';
import { OBJETS, objet as trouverObjet } from './data.js';
import { echapper, bip } from './util.js';
import { sprite, explorateur, gardien as spriteGardien, plaque, vignette } from './reserves-pixel.js';

const W = 21, H = 15, C = 32;
const LARG = W * C, HAUT = H * C;
const DUREE = 120;              // secondes avant la ronde du gardien
const RAYON_VUE = 2.3;          // brouillard : on ne voit que les cases proches
const RAYON_GARDIEN = 4.5;      // les lampes des gardiens se voient de plus loin
const OUBLI = 15;               // une case vue s'efface de la mémoire en 15 s
const NB_GARDIENS = 3;
const CADENCE = 0.9;            // pistolet laser : munitions infinies, mais 0,9 s entre deux tirs
const CADENCE_RAPIDE = 0.3;     // pendant l'effet « fusion »
const TIR_GARDIEN = 3.2;        // un gardien tire au plus toutes les 3,2 s
const VISEE_GARDIEN = 1;        // et il lui faut 1 s pour viser quand il vient de vous repérer
const COMBO = [2007, 2012, 2020];

// Chaque porte : l'effet de l'invention de son année, puis un « souvenir altéré » au passage suivant
const PORTES = {
  2007: { invention: 'smartphone', effet: ['gps', 'batterie'] },
  2012: { invention: 'crispr', effet: ['percant', 'mutation'] },
  2015: { invention: 'fusee', effet: ['retour', 'faille'] },
  2019: { invention: 'trou-noir', effet: ['aspiration', 'attraction'] },
  2020: { invention: 'arnm', effet: ['bouclier', 'secondaire'] },
  2022: { invention: 'fusion', effet: ['energie', 'surchauffe'] },
  2031: { invention: 'traducteur', effet: ['panneaux', 'brouillage'] },
  2039: { invention: 'lune', effet: ['gravite', 'eclipse'] },
};
const EFFETS = {
  gps: 'GPS : le chemin vers votre objectif s\'affiche 5 s',
  batterie: 'Batterie à plat : votre vue se réduit 6 s',
  percant: 'Ciseaux génétiques : votre laser traverse tout pendant 8 s',
  mutation: 'Mutation : commandes inversées 6 s',
  retour: 'Fusée réutilisable : retour à la porte précédente',
  faille: 'Faille temporelle : téléportation au hasard',
  aspiration: 'Trou noir : tous les gardiens sont étourdis 5 s',
  attraction: 'Trou noir altéré : tous les gardiens foncent sur vous 8 s',
  bouclier: 'Vaccin : un bouclier absorbe le prochain tir',
  secondaire: 'Effet secondaire : immobilisé 1,5 s',
  energie: 'Fusion : tir rapide pendant 6 s',
  surchauffe: 'Surchauffe : laser coupé 5 s',
  panneaux: 'Traducteur : les panneaux des réserves se lisent, la carte se dévoile 4 s',
  brouillage: 'Brouillage : points inversés 6 s',
  gravite: 'Gravité lunaire : vous gagnez 10 s',
  eclipse: 'Éclipse : vous perdez 10 s',
};
const MALUS = ['batterie', 'mutation', 'faille', 'attraction', 'secondaire', 'surchauffe', 'brouillage', 'eclipse'];

// ---------- un labyrinthe différent chaque nuit, le même pour tous les joueurs ----------
function hasardGraine(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function melanger(liste, rng) {
  for (let i = liste.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [liste[i], liste[j]] = [liste[j], liste[i]]; }
  return liste;
}
const VOISINS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const traversable = (c) => c !== undefined && c !== '#' && c !== '%';

function distances(g, depart) {
  const d = g.map((l) => l.map(() => Infinity));
  d[depart.y][depart.x] = 0;
  const file = [depart];
  for (let i = 0; i < file.length; i++) {
    const { x, y } = file[i];
    for (const [dx, dy] of VOISINS) {
      const nx = x + dx, ny = y + dy;
      if (traversable(g[ny]?.[nx]) && d[ny][nx] === Infinity) { d[ny][nx] = d[y][x] + 1; file.push({ x: nx, y: ny }); }
    }
  }
  return d;
}

function genererReserves() {
  // la Nuit de l'Info court sur deux dates : on décale de 12 h pour garder le même labyrinthe toute la nuit
  const jour = new Date(Date.now() - 12 * 3600e3).toISOString().slice(0, 10);
  const rng = hasardGraine(Number(jour.replace(/-/g, '')));
  const g = Array.from({ length: H }, () => Array(W).fill('#'));
  const pile = [[1, 1]];
  g[1][1] = '.';
  while (pile.length) {
    const [x, y] = pile[pile.length - 1];
    const possibles = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dy]) => [x + dx, y + dy, dx, dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && g[ny][nx] === '#');
    if (!possibles.length) { pile.pop(); continue; }
    const [nx, ny, dx, dy] = possibles[Math.floor(rng() * possibles.length)];
    g[y + dy / 2][x + dx / 2] = '.';
    g[ny][nx] = '.';
    pile.push([nx, ny]);
  }
  // quelques passages en plus (pour semer les gardiens) et des piles de caisses à faire tomber (raccourcis)
  const separations = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (g[y][x] === '#' && ((g[y][x - 1] === '.' && g[y][x + 1] === '.') || (g[y - 1][x] === '.' && g[y + 1][x] === '.'))) separations.push([x, y]);
  }
  melanger(separations, rng);
  separations.slice(0, 16).forEach(([x, y]) => { g[y][x] = '.'; });
  separations.slice(16, 30).forEach(([x, y]) => { g[y][x] = '%'; });

  const depart = { x: 1, y: 1 };
  const dist = distances(g, depart);
  // portes d'archives : dans des couloirs, loin du départ, espacées
  const couloirs = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (g[y][x] !== '.' || dist[y][x] < 4 || dist[y][x] === Infinity) continue;
    const horiz = g[y][x - 1] !== '#' && g[y][x + 1] !== '#' && g[y - 1][x] === '#' && g[y + 1][x] === '#';
    const vert = g[y - 1][x] !== '#' && g[y + 1][x] !== '#' && g[y][x - 1] === '#' && g[y][x + 1] === '#';
    if (horiz || vert) couloirs.push({ x, y });
  }
  melanger(couloirs, rng);
  const annees = melanger(Object.keys(PORTES).map(Number), rng);
  const portes = {};
  for (const c of couloirs) {
    const n = Object.keys(portes).length;
    if (n >= annees.length) break;
    if (Object.keys(portes).some((k) => { const [px, py] = k.split(',').map(Number); return Math.abs(px - c.x) + Math.abs(py - c.y) < 4; })) continue;
    portes[`${c.x},${c.y}`] = { annee: annees[n], passages: 0 };
    g[c.y][c.x] = 'D';
  }
  // la caisse du souvenir : au fond des réserves
  const max = Math.max(...dist.flat().filter((v) => v !== Infinity));
  const loin = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === '.' && dist[y][x] >= max * 0.7) loin.push({ x, y });
  const caisse = loin[Math.floor(rng() * loin.length)];
  g[caisse.y][caisse.x] = 'O';
  g[depart.y][depart.x] = 'M'; // le monte-charge
  return { g, portes, depart, dist };
}

function choisirSouvenir(id) {
  const o = id ? trouverObjet(id) : null;
  if (o && !o.special && !o.legendaire && !possede(o.id)) return o;
  const effaces = OBJETS.filter((x) => !x.special && !x.legendaire && !possede(x.id));
  return effaces.length ? effaces[Math.floor(Math.random() * effaces.length)] : null;
}

function htmlMission(souvenir) {
  return `<p class="mission-surtitre">Mission</p>
          ${souvenir
            ? `<h3>Ramener « ${echapper(souvenir.nom)} »</h3>
               <p>Trouvez sa caisse dorée au fond des réserves, puis rapportez-la au <strong>monte-charge</strong> (votre point de départ) avant la ronde du gardien.
               Réussi : le souvenir est restauré gratuitement.</p>`
            : '<h3>Ronde libre</h3><p>Tous les souvenirs sont déjà restaurés. La caisse dorée contient des Chronos : rapportez-la au monte-charge.</p>'}
          <p class="note">Les <strong>gardiens robots</strong> (rouges) patrouillent. Évitez-les, ou étourdissez-les 5 s au pistolet laser (munitions infinies, un tir toutes les 0,9 s). Ils mettent 1 s à viser puis tirent toutes les 3 s environ : s'ils vous touchent, vous perdez 8 s et lâchez la caisse.</p>`;
}

export function pageReserves(main, idObjet) {
  let souvenir = choisirSouvenir(idObjet);
  main.innerHTML = `
    <header class="salle-entete reserves-entete">
      <span class="salle-icone" aria-hidden="true">⇅︎</span>
      <div><p class="surtitre">Sous-sol · accès réservé au personnel</p><h1>Les Réserves du musée</h1>
      <p>Les souvenirs effacés ne sont pas perdus : ils dorment dans des caisses, au fond des réserves. Mais la sécurité de 2046 veille.</p></div>
    </header>
    <div class="zone-jeu">
      <div class="jeu-colonne">
        <canvas id="dedale" width="${LARG}" height="${HAUT}" tabindex="0" role="img" aria-label="Plan des réserves vu de dessus. Flèches pour se déplacer, Espace pour tirer au laser, C pour scanner."></canvas>
        <div class="croix-tactile" role="group" aria-label="Commandes tactiles">
          <button type="button" data-cmd="haut" aria-label="Haut">↑</button>
          <button type="button" data-cmd="gauche" aria-label="Gauche">←</button>
          <button type="button" data-cmd="bas" aria-label="Bas">↓</button>
          <button type="button" data-cmd="droite" aria-label="Droite">→</button>
          <button type="button" data-cmd="tir" class="secondaire">Laser</button>
          <button type="button" data-cmd="scan" class="secondaire">Scan</button>
        </div>
        <ul class="legende-pixel" aria-label="Légende du plan"></ul>
      </div>
      <div class="panneau">
        <div class="carte mission">
          ${htmlMission(souvenir)}
        </div>
        <p class="hud"><strong>Temps :</strong> <span id="temps">${DUREE}</span> s · <strong>Points :</strong> <span id="points">0</span><br>
          <strong>Laser :</strong> <span id="laser"></span> · <strong>Caisse :</strong> <span id="porte-caisse">à trouver</span></p>
        <p id="effets" class="note"></p>
        <button type="button" id="jouer">Commencer la mission</button>
        <label class="bascule"><input type="checkbox" id="brouillard" checked> Brouillard de mémoire (on ne voit que les cases proches)</label>
        <label class="bascule"><input type="checkbox" id="pacifiques"> Gardiens pacifiques (ils patrouillent mais ne tirent pas)</label>
        <p><button type="button" class="secondaire" id="scanner">Scanner temporel (C)</button> <span id="scans" class="note"></span></p>
        <p class="note">Flèches (ou Z Q S D / W A S D) : se déplacer · Espace : tirer au laser · C : scanner.
        Chaque porte d'archives agit comme l'invention de son année… la première fois. Une pile de caisses se détruit au laser, une étagère vous coûte 3 s. Une suite d'années secrète rapporte gros.</p>
        <div id="porte" aria-live="polite"></div>
        <div id="fin"></div>
        <h2>Meilleurs explorateurs des réserves</h2>
        <div id="classement"><p class="note">Chargement…</p></div>
      </div>
    </div>`;

  const canvas = main.querySelector('#dedale');
  const ctx = canvas.getContext('2d');
  const el = (s) => main.querySelector(s);
  const caseBrouillard = el('#brouillard'), casePacifiques = el('#pacifiques');
  ctx.imageSmoothingEnabled = false; // pixel art : pas de flou à l'agrandissement
  // le parquet et les murs de briques du bâtiment ne changent jamais : dessinés une fois, puis recopiés à chaque image
  const bord = (x, y) => x === 0 || y === 0 || x === W - 1 || y === H - 1;
  const fond = document.createElement('canvas');
  fond.width = LARG; fond.height = HAUT;
  {
    const f = fond.getContext('2d');
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) f.drawImage(sprite(bord(x, y) ? 'bord' : 'sol', x, y), x * C, y * C);
  }
  let versGauche = false;
  const porteAvecPlaque = () => {
    const c = document.createElement('canvas'); c.width = C; c.height = C;
    const g2 = c.getContext('2d'); g2.drawImage(sprite('porte'), 0, 0); g2.drawImage(plaque('2015'), 0, 8);
    return c;
  };
  main.querySelector('.legende-pixel').innerHTML = [
    [explorateur(false), 'Vous'], [spriteGardien(0, false), 'Gardien'], [sprite('coffre'), 'Caisse du souvenir'],
    [sprite('monteCharge'), 'Monte-charge'], [porteAvecPlaque(), 'Porte d\'archives'], [sprite('cartons'), 'Cartons (laser)'], [sprite('etagere'), 'Étagère'],
  ].map(([image, nom]) => `<li><img src="${vignette(image)}" alt="" width="32" height="32">${nom}</li>`).join('');
  let carte, g, portes, depart, joueur, regard, points, temps, enCours, fini, porte, gardiens, lasers, vu, scans, effets, sequence, franchies, dernierePorte, minuteur, raf;

  function initialiser() {
    carte = genererReserves();
    g = carte.g.map((l) => [...l]);
    portes = JSON.parse(JSON.stringify(carte.portes));
    depart = carte.depart;
    joueur = { x: depart.x, y: depart.y, invulnerable: 0 };
    regard = { dx: 1, dy: 0 };
    points = 0; temps = DUREE; enCours = false; fini = false; porte = false;
    lasers = []; sequence = []; franchies = new Set(); dernierePorte = null;
    effets = { gps: 0, batterie: 0, percant: 0, mutation: 0, attraction: 0, immobile: 0, energie: 0, surchauffe: 0, panneaux: 0, brouillage: 0, scan: 0, bouclier: false, cadence: 0 };
    vu = g.map((l) => l.map(() => -Infinity));
    scans = possede('chrono-poche') || etat.visiteLibre ? 3 : 0;
    // les gardiens commencent loin du monte-charge
    const libres = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === '.' && carte.dist[y][x] >= 9 && carte.dist[y][x] !== Infinity) libres.push({ x, y });
    gardiens = [];
    let essais = 0;
    while (gardiens.length < NB_GARDIENS && libres.length && essais++ < 200) {
      const c = libres[Math.floor(Math.random() * libres.length)];
      if (gardiens.some((b) => Math.abs(b.x - c.x) + Math.abs(b.y - c.y) < 5)) continue;
      gardiens.push({ x: c.x, y: c.y, dir: [1, 0], pas: 0, etourdi: 0, recharge: 2.5, voyait: false });
    }
    el('#porte').innerHTML = ''; el('#fin').innerHTML = '';
    majHud();
  }

  // ---------- tableau de bord ----------
  function majHud() {
    el('#temps').textContent = Math.max(0, Math.ceil(temps));
    el('#points').textContent = points;
    el('#laser').textContent = effets.surchauffe > 0 ? 'coupé (surchauffe)' : effets.cadence > 0 ? 'recharge…' : effets.energie > 0 ? 'prêt · tir rapide' : 'prêt';
    el('#porte-caisse').textContent = porte ? 'en main ✓' : 'à trouver';
    const a = [];
    if (effets.bouclier) a.push('Bouclier');
    if (effets.percant > 0) a.push(`Laser perçant (${Math.ceil(effets.percant)} s)`);
    if (effets.mutation > 0) a.push(`Commandes inversées (${Math.ceil(effets.mutation)} s)`);
    if (effets.brouillage > 0) a.push(`Points inversés (${Math.ceil(effets.brouillage)} s)`);
    if (effets.attraction > 0) a.push(`Gardiens attirés (${Math.ceil(effets.attraction)} s)`);
    if (effets.batterie > 0) a.push(`Vue réduite (${Math.ceil(effets.batterie)} s)`);
    el('#effets').textContent = a.join(' · ');
    el('#scanner').disabled = !enCours || scans <= 0;
    el('#scans').textContent = possede('chrono-poche') || etat.visiteLibre ? `${scans} scan${scans > 1 ? 's' : ''} restant${scans > 1 ? 's' : ''}` : 'Achetez la Chrono-Poche pour scanner.';
  }

  function ajouterPoints(n) { points = Math.max(0, points + (effets.brouillage > 0 ? -n : n)); }
  function message(html) { el('#porte').innerHTML = html; }

  // ---------- portes d'archives ----------
  function passerPorte(x, y) {
    const p = portes[`${x},${y}`];
    const def = PORTES[p.annee];
    const effet = def.effet[p.passages % 2];
    p.passages += 1;
    let combo = '';
    if (!franchies.has(p.annee)) {
      franchies.add(p.annee);
      ajouterPoints(10);
      sequence.push(p.annee);
      if (sequence.slice(-3).join() === COMBO.join()) {
        points += 50;
        gagner(20, 'suite secrète des réserves');
        combo = '<p class="succes">Suite secrète 2007 → 2012 → 2020 : +50 points et 20 Chronos !</p>';
      }
    }
    const precedente = dernierePorte;
    dernierePorte = { x, y };
    appliquer(effet, precedente);
    const inv = trouverObjet(def.invention);
    message(`<div class="carte"><span class="annee">Archives ${p.annee}${p.passages > 1 ? ' · souvenir altéré' : ''}</span>
      ${inv ? `<h3>${echapper(inv.nom)}</h3>` : ''}<p><strong>${EFFETS[effet]}</strong></p></div>${combo}`);
    bip(MALUS.includes(effet) ? 220 : 760, 0.08);
  }

  function appliquer(effet, precedente) {
    if (effet === 'gps') effets.gps = 5;
    if (effet === 'batterie') effets.batterie = 6;
    if (effet === 'percant') effets.percant = 8;
    if (effet === 'mutation') effets.mutation = 6;
    if (effet === 'retour') { const cible = precedente || depart; joueur.x = cible.x; joueur.y = cible.y; }
    if (effet === 'faille') {
      const libres = [];
      g.forEach((l, y) => l.forEach((c, x) => { if (c === '.' && !gardiens.some((b) => b.x === x && b.y === y)) libres.push({ x, y }); }));
      const c = libres[Math.floor(Math.random() * libres.length)];
      joueur.x = c.x; joueur.y = c.y;
    }
    if (effet === 'aspiration') gardiens.forEach((b) => { b.etourdi = 5; });
    if (effet === 'attraction') effets.attraction = 8;
    if (effet === 'bouclier') effets.bouclier = true;
    if (effet === 'secondaire') effets.immobile = 1.5;
    if (effet === 'energie') effets.energie = 6;
    if (effet === 'surchauffe') effets.surchauffe = 5;
    if (effet === 'panneaux') effets.panneaux = 4;
    if (effet === 'brouillage') effets.brouillage = 6;
    if (effet === 'gravite') temps += 10;
    if (effet === 'eclipse') temps = Math.max(1, temps - 10);
    majHud();
  }

  // ---------- déplacements ----------
  const libre = (x, y) => traversable(g[y]?.[x]);

  function deplacer(dx, dy) {
    if (!enCours || effets.immobile > 0) return;
    if (effets.mutation > 0) { dx = -dx; dy = -dy; }
    regard = { dx, dy };
    const nx = joueur.x + dx, ny = joueur.y + dy;
    if (!libre(nx, ny)) return;
    joueur.x = nx; joueur.y = ny;
    const c = g[ny][nx];
    if (c === 'D') passerPorte(nx, ny);
    if (c === 'O' && !porte) {
      porte = true; g[ny][nx] = '.';
      ajouterPoints(30); bip(1200, 0.12);
      message(`<p class="succes">Caisse récupérée${souvenir ? ` : « ${echapper(souvenir.nom)} »` : ''} ! Ramenez-la au monte-charge.</p>`);
      annoncer('Caisse récupérée. Ramenez-la au monte-charge, au point de départ.');
    }
    if (joueur.x === depart.x && joueur.y === depart.y && porte) { terminer(true); return; }
    toucherParGardien();
    majHud();
  }

  // ---------- pistolet laser ----------
  function rayon(x0, y0, dx, dy, percant) {
    const touches = [];
    let x = x0, y = y0;
    for (;;) {
      x += dx; y += dy;
      const c = g[y]?.[x];
      if (!c) break;
      const b = gardiens.find((v) => v.x === x && v.y === y && v.etourdi <= 0);
      if (b) { touches.push(b); if (!percant) break; }
      if (c === '#' || c === '%') break;
    }
    return { x, y, touches };
  }

  function tirer() {
    if (!enCours || effets.immobile > 0) return;
    if (effets.surchauffe > 0) { message('<p class="alerte">Laser en surchauffe !</p>'); return; }
    if (effets.cadence > 0) return; // munitions infinies, mais il faut attendre entre deux tirs
    effets.cadence = effets.energie > 0 ? CADENCE_RAPIDE : CADENCE;
    const percant = effets.percant > 0;
    const r = rayon(joueur.x, joueur.y, regard.dx, regard.dy, percant);
    lasers.push({ x1: joueur.x, y1: joueur.y, x2: r.x, y2: r.y, couleur: '#7ff6ff', t: 0.18 });
    bip(1000, 0.05);
    if (r.touches.length) {
      r.touches.forEach((b) => { b.etourdi = 5; });
      ajouterPoints(15 * r.touches.length);
      message(`<p class="succes">Touché ! ${r.touches.length > 1 ? `${r.touches.length} gardiens étourdis` : 'Gardien étourdi'} pendant 5 s.</p>`);
    }
    const c = g[r.y]?.[r.x];
    const bord = r.x === 0 || r.y === 0 || r.x === W - 1 || r.y === H - 1;
    if (!r.touches.length || percant) {
      if (c === '%') { g[r.y][r.x] = '.'; ajouterPoints(5); message('<p class="succes">Pile de caisses renversée : raccourci ouvert !</p>'); }
      else if (c === '#' && percant && !bord) { g[r.y][r.x] = '.'; message('<p class="succes">Le laser perçant traverse l\'étagère !</p>'); }
      else if (c === '#' && !r.touches.length) { temps = Math.max(1, temps - 3); message(`<p class="alerte">${bord ? 'Le mur des réserves' : 'Cette étagère'} renvoie le tir : −3 secondes.</p>`); }
    }
    majHud();
  }

  // ---------- gardiens ----------
  function voit(b) {
    // ligne de vue droite (même ligne ou même colonne, sans étagère ni caisse entre les deux), jusqu'à 7 cases
    if (b.x !== joueur.x && b.y !== joueur.y) return false;
    const d = Math.abs(b.x - joueur.x) + Math.abs(b.y - joueur.y);
    if (d > 7) return false;
    const dx = Math.sign(joueur.x - b.x), dy = Math.sign(joueur.y - b.y);
    for (let i = 1; i < d; i++) if (!libre(b.x + dx * i, b.y + dy * i)) return false;
    return true;
  }

  function pasVers(b, cible) {
    const d = distances(g, cible);
    let mieux = null;
    for (const [dx, dy] of VOISINS) {
      const nx = b.x + dx, ny = b.y + dy;
      if (libre(nx, ny) && d[ny][nx] < (mieux ? d[mieux[1]][mieux[0]] : d[b.y][b.x])) mieux = [nx, ny];
    }
    return mieux;
  }

  function bougerGardien(b) {
    const chasse = effets.attraction > 0 || voit(b);
    let suivant = chasse ? pasVers(b, joueur) : null;
    if (!suivant) {
      // patrouille : tout droit le plus souvent, sinon on tourne (sans faire demi-tour si on peut l'éviter)
      const options = VOISINS.filter(([dx, dy]) => libre(b.x + dx, b.y + dy) && !gardiens.some((o) => o !== b && o.x === b.x + dx && o.y === b.y + dy));
      const sansDemiTour = options.filter(([dx, dy]) => !(dx === -b.dir[0] && dy === -b.dir[1]));
      const toutDroit = options.find(([dx, dy]) => dx === b.dir[0] && dy === b.dir[1]);
      const liste = sansDemiTour.length ? sansDemiTour : options;
      const choix = toutDroit && Math.random() < 0.7 ? toutDroit : liste[Math.floor(Math.random() * liste.length)];
      if (choix) suivant = [b.x + choix[0], b.y + choix[1]];
    }
    if (suivant) { b.dir = [suivant[0] - b.x, suivant[1] - b.y]; b.x = suivant[0]; b.y = suivant[1]; }
  }

  function blesser(source) {
    if (joueur.invulnerable > 0) return;
    joueur.invulnerable = 1.5;
    if (effets.bouclier) { effets.bouclier = false; message('<p class="succes">Le bouclier absorbe le tir !</p>'); majHud(); return; }
    temps = Math.max(1, temps - 8);
    effets.immobile = Math.max(effets.immobile, 0.8);
    let lache = '';
    if (porte) {
      porte = false;
      // la caisse tombe là où l'on est (ou sur une case libre voisine)
      const cases = [[0, 0], ...VOISINS].map(([dx, dy]) => [joueur.x + dx, joueur.y + dy]).filter(([x, y]) => g[y]?.[x] === '.');
      const [cx, cy] = cases[0] || [joueur.x, joueur.y];
      g[cy][cx] = 'O';
      lache = ' Vous lâchez la caisse !';
    }
    bip(160, 0.2);
    message(`<p class="alerte">${source} : −8 secondes.${lache}</p>`);
    majHud();
  }

  function toucherParGardien() {
    if (gardiens.some((b) => b.etourdi <= 0 && b.x === joueur.x && b.y === joueur.y)) blesser('Un gardien vous attrape');
  }

  function tour(dt) {
    temps -= dt;
    joueur.invulnerable = Math.max(0, joueur.invulnerable - dt);
    for (const k of ['gps', 'batterie', 'percant', 'mutation', 'attraction', 'immobile', 'energie', 'surchauffe', 'panneaux', 'brouillage', 'scan']) effets[k] = Math.max(0, effets[k] - dt);
    effets.cadence = Math.max(0, effets.cadence - dt);
    const pacifiques = casePacifiques.checked;
    for (const b of gardiens) {
      if (b.etourdi > 0) { b.etourdi -= dt; continue; }
      b.recharge -= dt;
      b.pas += dt;
      const vu = voit(b);
      if (vu && !b.voyait) b.recharge = Math.max(b.recharge, VISEE_GARDIEN); // le temps de viser : on peut encore s'esquiver
      b.voyait = vu;
      const chasse = effets.attraction > 0 || vu;
      if (b.pas >= (chasse ? 0.36 : 0.55)) { b.pas = 0; bougerGardien(b); }
      if (!pacifiques && b.recharge <= 0 && voit(b)) {
        b.recharge = TIR_GARDIEN;
        lasers.push({ x1: b.x, y1: b.y, x2: joueur.x, y2: joueur.y, couleur: '#ff5a5a', t: 0.2 });
        blesser('Tir de laser d\'un gardien');
      }
    }
    toucherParGardien();
    if (temps <= 0) { temps = 0; terminer(false); return; }
    majHud();
  }

  // ---------- fin de mission ----------
  function terminer(reussi) {
    if (fini) return;
    enCours = false; fini = true;
    clearInterval(minuteur);
    let texte;
    if (reussi) {
      points += 50 + Math.ceil(temps) * 2;
      if (souvenir && !possede(souvenir.id)) {
        etat.objets.push(souvenir.id);
        sauver();
        texte = `Mission réussie ! « ${echapper(souvenir.nom)} » retrouve son socle dans le musée.`;
      } else texte = 'Mission réussie ! La caisse était pleine de Chronos.';
    } else texte = 'La ronde du gardien commence : vous remontez les mains vides. La caisse vous attend toujours.';
    points = Math.min(points, 5000);
    majHud();
    const chronos = Math.min(40, Math.floor(points / 10)) + (reussi && !souvenir ? 30 : 0);
    if (chronos) gagner(chronos, 'mission dans les réserves');
    annoncer(texte);
    el('#fin').innerHTML = `
      <p class="${reussi ? 'succes' : 'alerte'}">${texte} Score : <strong>${points}</strong> · +${chronos} Chronos.</p>
      ${reussi && souvenir ? `<p><a class="bouton secondaire" href="#/salle/${souvenir.salle}">Voir le souvenir dans sa salle</a></p>` : ''}
      <form id="form-score" class="panneau">
        <label>Votre pseudo pour le classement <input type="text" id="pseudo" maxlength="20" required value="${echapper(etat.pseudo || '')}"></label>
        <div class="actions"><button type="submit">Enregistrer mon score</button>
        <button type="button" class="secondaire" id="rejouer">Nouvelle mission</button></div>
      </form>`;
    el('#rejouer').addEventListener('click', () => {
      // nouvelle mission : un autre souvenir effacé au hasard
      if (location.hash === '#/reserves') window.dispatchEvent(new HashChangeEvent('hashchange'));
      else location.hash = '#/reserves';
    });
    el('#form-score').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const pseudo = el('#pseudo').value.trim();
      etat.pseudo = pseudo; sauver();
      try {
        const r = await fetch('/api/scores', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pseudo, score: points }) });
        const j = await r.json();
        if (!r.ok) throw new Error(j.erreur || 'erreur');
        afficherClassement(j.classement);
        el('#form-score').innerHTML = '<p class="succes">Score enregistré.</p>';
      } catch (e) {
        el('#form-score').insertAdjacentHTML('beforeend', `<p class="alerte">Impossible d'enregistrer le score : ${echapper(e.message)}</p>`);
      }
    });
  }

  function demarrer() {
    // le souvenir de la mission précédente a été restauré : la nouvelle mission en cherche un autre
    if (souvenir && possede(souvenir.id)) { souvenir = choisirSouvenir(); el('.mission').innerHTML = htmlMission(souvenir); }
    initialiser();
    enCours = true;
    el('#jouer').textContent = 'Recommencer la mission';
    clearInterval(minuteur);
    let dernier = performance.now();
    minuteur = setInterval(() => {
      const maintenant = performance.now();
      const dt = Math.min(0.25, (maintenant - dernier) / 1000);
      dernier = maintenant;
      if (enCours) tour(dt);
    }, 100);
    message(`<p class="note">Le monte-charge vous dépose dans les réserves.${souvenir ? ` La caisse « ${echapper(souvenir.nom)} » est quelque part au fond.` : ''}</p>`);
    canvas.focus();
  }

  function scanner() {
    if (!enCours || scans <= 0) return;
    scans -= 1;
    effets.scan = 3;
    bip(1300, 0.1);
    message('<p class="succes">Scanner temporel : caisses, portes et gardiens révélés 3 secondes.</p>');
    majHud();
  }

  // ---------- dessin : un plan d'archives sur papier bleu ----------
  function positionCaisse() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === 'O') return { x, y };
    return depart;
  }

  function chemin(cible) {
    const d = distances(g, cible);
    const pts = [];
    let x = joueur.x, y = joueur.y;
    for (let i = 0; i < 300 && d[y][x] > 0 && d[y][x] !== Infinity; i++) {
      const n = VOISINS.map(([dx, dy]) => [x + dx, y + dy]).find(([nx, ny]) => d[ny]?.[nx] === d[y][x] - 1);
      if (!n) break;
      [x, y] = n; pts.push([x, y]);
    }
    return pts;
  }

  function dessinerCase(c, x, y) {
    const px = x * C, py = y * C;
    if (c === '#') { if (!bord(x, y)) ctx.drawImage(sprite('etagere', x, y), px, py); }
    else if (c === '%') ctx.drawImage(sprite('cartons'), px, py);
    else if (c === 'D') {
      ctx.drawImage(sprite('porte'), px, py);
      ctx.drawImage(plaque(effets.brouillage > 0 ? '????' : String(portes[`${x},${y}`].annee)), px, py + 8);
    } else if (c === 'M') ctx.drawImage(sprite('monteCharge'), px, py);
    else if (c === 'O') ctx.drawImage(sprite('coffre'), px, py);
  }

  // petit scintillement en croix (coffre doré)
  function etincelle(x, y) {
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(x, y - 4, 2, 10); ctx.fillRect(x - 4, y, 10, 2);
  }

  function dessinerGardien(b, rebond) {
    const etourdi = b.etourdi > 0;
    ctx.drawImage(spriteGardien(b.dir[0], etourdi), b.x * C, b.y * C + (etourdi ? 0 : rebond));
    if (etourdi) { ctx.fillStyle = '#fffaf0'; ctx.font = '700 11px monospace'; ctx.fillText('z', b.x * C + C - 4, b.y * C + 5); }
  }

  // rayon laser en pixels : un trait épais bien droit avec un cœur clair
  function dessinerLaser(l) {
    const x1 = Math.min(l.x1, l.x2) * C + C / 2, x2 = Math.max(l.x1, l.x2) * C + C / 2;
    const y1 = Math.min(l.y1, l.y2) * C + C / 2, y2 = Math.max(l.y1, l.y2) * C + C / 2;
    ctx.globalAlpha = Math.min(1, l.t * 6);
    ctx.fillStyle = l.couleur;
    ctx.fillRect(x1 - 3, y1 - 3, x2 - x1 + 6, y2 - y1 + 6);
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(x1 - 1, y1 - 1, x2 - x1 + 2, y2 - y1 + 2);
    ctx.globalAlpha = 1;
  }

  function dessiner() {
    const maintenant = performance.now() / 1000;
    ctx.clearRect(0, 0, LARG, HAUT);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const rebond = Math.floor(maintenant * 3) % 2 ? 2 : 0; // petite respiration des personnages, 2 pixels
    ctx.drawImage(fond, 0, 0); // parquet et murs de briques
    g.forEach((l, y) => l.forEach((c, x) => dessinerCase(c, x, y)));
    const caisse = positionCaisse();
    if (g[caisse.y][caisse.x] === 'O' && Math.floor(maintenant * 2) % 3 === 0) etincelle(caisse.x * C + 24, caisse.y * C + 7);

    if (effets.gps > 0) {
      // le chemin du GPS : des petits pavés jaunes qui clignotent
      const allume = Math.floor(maintenant * 4) % 2;
      chemin(porte ? depart : caisse).forEach(([x, y], i) => {
        if ((i + allume) % 2) return;
        ctx.fillStyle = '#2b1e16'; ctx.fillRect(x * C + 12, y * C + 12, 8, 8);
        ctx.fillStyle = '#ffd84a'; ctx.fillRect(x * C + 14, y * C + 14, 4, 4);
      });
    }

    // brouillard de mémoire
    const brouillard = caseBrouillard.checked && (enCours || fini);
    const revele = effets.panneaux > 0 || effets.scan > 0;
    if (brouillard) {
      const r = effets.batterie > 0 ? 1.2 : RAYON_VUE, r2 = r * r;
      // un seul passage : on note les cases vues, puis on assombrit selon l'âge du souvenir
      g.forEach((l, y) => l.forEach((c, x) => {
        const dx = x - joueur.x, dy = y - joueur.y;
        if (dx * dx + dy * dy <= r2) vu[y][x] = maintenant;
        const age = maintenant - vu[y][x];
        let op = age < 0.05 ? 0 : vu[y][x] > -Infinity ? Math.min(0.92, 0.4 + (age / OUBLI) * 0.52) : 0.95;
        if (revele && ['D', '%', 'O', 'M'].includes(c)) op = Math.min(op, 0.15);
        if (op) { ctx.fillStyle = `rgba(28, 20, 44, ${op})`; ctx.fillRect(x * C, y * C, C, C); }
      }));
      ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2; ctx.strokeRect(depart.x * C + 2, depart.y * C + 2, C - 4, C - 4); // le monte-charge reste repérable
    }

    // gardiens : visibles de près (leurs lampes), quand ils vous voient, ou avec le scanner
    for (const b of gardiens) {
      if (!brouillard || effets.scan > 0 || Math.hypot(b.x - joueur.x, b.y - joueur.y) <= RAYON_GARDIEN || voit(b)) dessinerGardien(b, rebond);
    }
    // rayons laser
    for (const l of lasers) { dessinerLaser(l); l.t -= 1 / 60; }
    lasers = lasers.filter((l) => l.t > 0);
    // l'explorateur (clignote après une touche)
    const jx = joueur.x * C, jy = joueur.y * C;
    if (regard.dx) versGauche = regard.dx < 0; // en haut ou en bas, il garde son côté
    ctx.globalAlpha = joueur.invulnerable > 0 && Math.floor(maintenant * 8) % 2 ? 0.45 : 1;
    // commandes inversées : la veste vire au rouge
    ctx.drawImage(explorateur(versGauche, effets.mutation > 0 ? { u: '#d9534f' } : {}), jx, jy + rebond);
    if (effets.bouclier) {
      ctx.fillStyle = '#7ff6ff';
      ctx.fillRect(jx, jy, C, 2); ctx.fillRect(jx, jy + C - 2, C, 2); ctx.fillRect(jx, jy, 2, C); ctx.fillRect(jx + C - 2, jy, 2, C);
    }
    if (porte) ctx.drawImage(sprite('coffre'), jx + 8, jy - 10, C / 2, C / 2); // la caisse portée au-dessus de la tête
    ctx.globalAlpha = 1;

    if (!enCours && !fini) {
      ctx.fillStyle = 'rgba(43, 30, 22, .85)'; ctx.fillRect(0, HAUT / 2 - 34, LARG, 68);
      ctx.fillStyle = '#fff3b0'; ctx.font = '700 16px monospace';
      ctx.fillText('Appuyez sur « Commencer la mission »', LARG / 2, HAUT / 2);
    }
    raf = requestAnimationFrame(dessiner);
  }

  // ---------- commandes ----------
  const clavier = (e) => {
    if (!enCours) return;
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    const k = e.key;
    const dirs = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], z: [0, -1], w: [0, -1], s: [0, 1], q: [-1, 0], a: [-1, 0], d: [1, 0] };
    const d = dirs[k] || dirs[k.toLowerCase?.()];
    if (d) { e.preventDefault(); deplacer(d[0], d[1]); }
    if (k === ' ') { e.preventDefault(); tirer(); }
    if (k === 'c' || k === 'C') { e.preventDefault(); scanner(); }
  };
  document.addEventListener('keydown', clavier);
  el('#jouer').addEventListener('click', demarrer);
  el('#scanner').addEventListener('click', () => { scanner(); canvas.focus(); });
  main.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => {
    const cmd = b.dataset.cmd;
    if (cmd === 'haut') deplacer(0, -1);
    if (cmd === 'bas') deplacer(0, 1);
    if (cmd === 'gauche') deplacer(-1, 0);
    if (cmd === 'droite') deplacer(1, 0);
    if (cmd === 'tir') tirer();
    if (cmd === 'scan') scanner();
  }));

  function afficherClassement(liste) {
    el('#classement').innerHTML = liste.length ? `<table><thead><tr><th>#</th><th>Pseudo</th><th class="nombre">Score</th></tr></thead>
      <tbody>${liste.map((s, i) => `<tr><td>${i + 1}</td><td>${echapper(s.pseudo)}</td><td class="nombre">${s.score}</td></tr>`).join('')}</tbody></table>`
      : '<p class="note">Aucun score pour l\'instant. Soyez le premier !</p>';
  }
  fetch('/api/scores').then((r) => r.json()).then((j) => afficherClassement(j.classement || []))
    .catch(() => { el('#classement').innerHTML = '<p class="note">Classement indisponible (serveur injoignable).</p>'; });

  initialiser();
  raf = requestAnimationFrame(dessiner);
  // outil de test : ?debug dans l'adresse expose l'état du jeu dans la console
  if (location.search.includes('debug')) window.__reserves = { get joueur() { return joueur; }, get gardiens() { return gardiens; }, get effets() { return effets; }, get g() { return g; } };

  return () => {
    cancelAnimationFrame(raf);
    clearInterval(minuteur);
    document.removeEventListener('keydown', clavier);
  };
}
