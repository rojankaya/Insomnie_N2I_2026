// Défi n°11 (Lasergame-Evolution) — Dédale : le Couloir du Temps
// Labyrinthe contre la montre. Chaque porte est une année entre 2006 et 2046.
// Les portes ont des effets qui changent à chaque passage, leur apparence ne dit rien de leur effet,
// une séquence secrète déclenche un bonus, et on peut tirer sur les murs fissurés pour gagner du temps.
// Classement enregistré sur le serveur.
import { etat, sauver, gagner, possede } from './state.js';
import { OBJETS } from './data.js';
import { echapper, bip } from './util.js';

const CARTE = [
  '#################',
  '#P..#.....D.....#',
  '#.#.#.###.#####.#',
  '#.#...#.D.#...#.#',
  '#.#####.###.#.#.#',
  '#...D...%...#.D.#',
  '###.#####.###.#.#',
  '#...#...D.#...#.#',
  '#.###.#####.###.#',
  '#.D.%.....D...%.#',
  '#.#####.#####.#.#',
  '#.....D.#.....#S#',
  '#################',
];
const ANNEES = [2007, 2012, 2015, 2020, 2022, 2031, 2039, 2044];
const COMBO = [2007, 2012, 2020];
const C = 36;
const LARG = CARTE[0].length * C, HAUT = CARTE.length * C;
const DUREE = 90;
const RAYON_VUE = 2.3;   // brouillard de mémoire : on ne voit que les cases proches
const OUBLI = 15000;     // une case vue s'efface de la mémoire en 15 s
const DUREE_SCAN = 3000; // le scanner de la Chrono-Poche révèle portes et murs fissurés 3 s

const EFFETS = {
  bonus: { nom: 'Découverte majeure', texte: '+30 points' },
  malus: { nom: 'Krach des souvenirs', texte: '−15 points' },
  inverse: { nom: 'Panne mondiale d\'Internet', texte: 'commandes inversées 8 s' },
  pointsInverses: { nom: 'Bug de l\'an 2038', texte: 'points inversés 8 s' },
  teleport: { nom: 'Faille temporelle', texte: 'téléportation !' },
  temps: { nom: 'Ralentisseur temporel', texte: '+10 secondes' },
  laser: { nom: 'Accessoire : laser', texte: '+3 tirs' },
};
const LISTE_EFFETS = Object.keys(EFFETS);

function inventionDe(annee) { return OBJETS.find((o) => o.annee === annee); }

export function pageDedale(main) {
  main.innerHTML = `
    <h1>Le Couloir du Temps</h1>
    <p>Votre mémoire est un labyrinthe. Trouvez la sortie vers 2046 avant la fin du chrono, en franchissant un maximum de portes.
    Attention : l'apparence d'une porte ne dit rien de son effet, et l'effet change à chaque passage.</p>
    <div class="zone-jeu">
      <div class="jeu-colonne">
        <canvas id="dedale" width="${LARG}" height="${HAUT}" tabindex="0" role="img" aria-label="Labyrinthe vu de dessus. Flèches pour se déplacer, Espace pour tirer, C pour scanner."></canvas>
        <div class="croix-tactile" role="group" aria-label="Commandes tactiles">
          <button type="button" data-cmd="haut" aria-label="Haut">↑</button>
          <button type="button" data-cmd="gauche" aria-label="Gauche">←</button>
          <button type="button" data-cmd="bas" aria-label="Bas">↓</button>
          <button type="button" data-cmd="droite" aria-label="Droite">→</button>
          <button type="button" data-cmd="tir" class="secondaire">Tir</button>
          <button type="button" data-cmd="scan" class="secondaire">Scan</button>
        </div>
      </div>
      <div class="panneau">
        <p><strong>Temps :</strong> <span id="temps">${DUREE}</span> s · <strong>Points :</strong> <span id="points">0</span> · <strong>Tirs :</strong> <span id="tirs">5</span></p>
        <p id="effets" class="note"></p>
        <button type="button" id="jouer">Commencer</button>
        <label class="bascule"><input type="checkbox" id="brouillard" checked> Brouillard de mémoire</label>
        <p class="note">Vous ne voyez que les cases proches, et ce que vous avez vu s'efface de votre mémoire au bout de 15 secondes.
        Décochez la case pour jouer avec tout le labyrinthe visible.</p>
        <p><button type="button" class="secondaire" id="scanner">Scanner temporel (C)</button> <span id="scans" class="note"></span></p>
        <p class="note">Flèches (ou Z Q S D / W A S D) : se déplacer · Espace : tirer dans la direction du regard.
        Un mur fissuré (hachuré) se détruit, un mur plein vous fait perdre 3 secondes. Une suite d'années secrète rapporte gros…</p>
        <div id="porte" aria-live="polite"></div>
        <div id="fin"></div>
        <h2>Meilleurs explorateurs du temps</h2>
        <div id="classement"><p class="note">Chargement…</p></div>
      </div>
    </div>`;

  const canvas = main.querySelector('#dedale');
  const ctx = canvas.getContext('2d');
  const el = (s) => main.querySelector(s);
  let grille, joueur, regard, points, tirs, tempsRestant, enCours, fini, portes, franchies, sequence, effetsActifs, tir, minuteur, raf;
  let vu, scans, scanJusqua;

  function initialiser() {
    grille = CARTE.map((l) => l.split(''));
    portes = {};
    let i = 0;
    grille.forEach((ligne, y) => ligne.forEach((c, x) => {
      if (c === 'P') { joueur = { x, y }; grille[y][x] = '.'; }
      if (c === 'D') {
        // deux effets successifs tirés au hasard : l'effet change à chaque passage
        const a = LISTE_EFFETS[Math.floor(Math.random() * LISTE_EFFETS.length)];
        let b = LISTE_EFFETS[Math.floor(Math.random() * LISTE_EFFETS.length)];
        if (b === a) b = 'bonus';
        portes[`${x},${y}`] = { annee: ANNEES[i++ % ANNEES.length], effets: [a, b], passages: 0 };
      }
    }));
    regard = { dx: 1, dy: 0 };
    vu = grille.map((l) => l.map(() => 0));
    scans = possede('chrono-poche') || etat.visiteLibre ? 3 : 0;
    scanJusqua = 0;
    points = 0; tirs = 5; tempsRestant = DUREE; enCours = false; fini = false;
    franchies = new Set(); sequence = []; effetsActifs = { inverse: 0, pointsInverses: 0 }; tir = null;
    el('#porte').innerHTML = ''; el('#fin').innerHTML = '';
    majHud();
  }

  function majHud() {
    if (el('#scanner')) majScanner();
    el('#temps').textContent = Math.ceil(tempsRestant);
    el('#points').textContent = points;
    el('#tirs').textContent = tirs;
    const a = [];
    if (effetsActifs.inverse > 0) a.push(`Commandes inversées (${Math.ceil(effetsActifs.inverse)} s)`);
    if (effetsActifs.pointsInverses > 0) a.push(`Points inversés (${Math.ceil(effetsActifs.pointsInverses)} s)`);
    el('#effets').textContent = a.join(' · ');
  }

  function ajouterPoints(n) { points = Math.max(0, points + (effetsActifs.pointsInverses > 0 ? -n : n)); }

  function passerPorte(x, y) {
    const p = portes[`${x},${y}`];
    const effet = p.effets[p.passages % 2];
    p.passages += 1;
    let combo = '';
    if (!franchies.has(p.annee)) {
      franchies.add(p.annee);
      ajouterPoints(10);
      sequence.push(p.annee);
      if (sequence.slice(-3).join() === COMBO.join()) {
        points += 50;
        gagner(30, 'combo secret du Couloir du Temps');
        combo = '<p class="succes">Combo secret 2007 → 2012 → 2020 : +50 points et 30 Chronos !</p>';
      }
    }
    appliquer(effet);
    const inv = inventionDe(p.annee);
    el('#porte').innerHTML = `<div class="carte"><span class="annee">Porte ${p.annee}</span>
      ${inv ? `<h3>${echapper(inv.nom)}</h3><p>${echapper(inv.texte)}</p>` : ''}
      <p><strong>${EFFETS[effet].nom}</strong> : ${EFFETS[effet].texte}</p></div>${combo}`;
    bip(effet === 'malus' ? 200 : 700);
  }

  function appliquer(effet) {
    if (effet === 'bonus') ajouterPoints(30);
    if (effet === 'malus') ajouterPoints(-15);
    if (effet === 'inverse') effetsActifs.inverse = 8;
    if (effet === 'pointsInverses') effetsActifs.pointsInverses = 8;
    if (effet === 'temps') tempsRestant += 10;
    if (effet === 'laser') tirs += 3;
    if (effet === 'teleport') {
      const libres = [];
      grille.forEach((l, y) => l.forEach((c, x) => { if (c === '.') libres.push({ x, y }); }));
      joueur = libres[Math.floor(Math.random() * libres.length)];
    }
    majHud();
  }

  function deplacer(dx, dy) {
    if (!enCours) return;
    if (effetsActifs.inverse > 0) { dx = -dx; dy = -dy; }
    regard = { dx, dy };
    const nx = joueur.x + dx, ny = joueur.y + dy;
    const c = grille[ny]?.[nx];
    if (!c || c === '#' || c === '%') return;
    joueur = { x: nx, y: ny };
    if (c === 'D') passerPorte(nx, ny);
    if (c === 'S') terminer(true);
  }

  function tirer() {
    if (!enCours || tirs <= 0) return;
    tirs -= 1;
    let x = joueur.x, y = joueur.y;
    do { x += regard.dx; y += regard.dy; } while (grille[y]?.[x] && !['#', '%'].includes(grille[y][x]));
    tir = { x1: joueur.x, y1: joueur.y, x2: x, y2: y, t: 0.15 };
    const bord = y === 0 || x === 0 || y === grille.length - 1 || x === grille[0].length - 1;
    if (grille[y]?.[x] === '%') { grille[y][x] = '.'; ajouterPoints(5); el('#porte').innerHTML = '<p class="succes">Mur fissuré détruit : raccourci ouvert !</p>'; bip(900); }
    else if (grille[y]?.[x] === '#') { tempsRestant = Math.max(0, tempsRestant - 3); el('#porte').innerHTML = `<p class="alerte">${bord ? 'Le mur d\'enceinte' : 'Ce mur'} est indestructible : −3 secondes.</p>`; bip(150); }
    majHud();
  }

  function terminer(sortie) {
    enCours = false; fini = true;
    clearInterval(minuteur);
    if (sortie) points += Math.ceil(tempsRestant) * 2;
    points = Math.min(points, 5000);
    majHud();
    const chronos = Math.min(60, Math.floor(points / 5));
    if (chronos) gagner(chronos, 'Couloir du Temps');
    el('#fin').innerHTML = `
      <p class="${sortie ? 'succes' : 'alerte'}">${sortie ? 'Vous avez atteint 2046 !' : 'Le temps est écoulé, la mémoire se referme.'}
      Score : <strong>${points}</strong> · +${chronos} Chronos.</p>
      <form id="form-score" class="panneau">
        <label>Votre pseudo pour le classement <input type="text" id="pseudo" maxlength="20" required value="${echapper(etat.pseudo || '')}"></label>
        <div class="actions"><button type="submit">Enregistrer mon score</button>
        <button type="button" class="secondaire" id="rejouer">Rejouer</button></div>
      </form>`;
    el('#rejouer').addEventListener('click', demarrer);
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
    initialiser();
    enCours = true;
    clearInterval(minuteur);
    minuteur = setInterval(() => {
      if (!enCours) return;
      tempsRestant -= 0.25;
      effetsActifs.inverse = Math.max(0, effetsActifs.inverse - 0.25);
      effetsActifs.pointsInverses = Math.max(0, effetsActifs.pointsInverses - 0.25);
      if (tempsRestant <= 0) { tempsRestant = 0; terminer(false); }
      majHud();
    }, 250);
    canvas.focus();
  }

  function dessiner() {
    ctx.clearRect(0, 0, LARG, HAUT);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    grille.forEach((l, y) => l.forEach((c, x) => {
      const px = x * C, py = y * C;
      if (c === '#') { ctx.fillStyle = '#2a3858'; ctx.fillRect(px, py, C, C); }
      else if (c === '%') {
        ctx.fillStyle = '#2a3858'; ctx.fillRect(px, py, C, C);
        ctx.save();
        ctx.beginPath(); ctx.rect(px, py, C, C); ctx.clip(); // les hachures restent dans leur case
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
        for (let k = -C; k < C; k += 9) { ctx.beginPath(); ctx.moveTo(px + k, py + C); ctx.lineTo(px + k + C, py); ctx.stroke(); }
        ctx.restore();
      } else if (c === 'D') {
        ctx.fillStyle = '#1f2c49'; ctx.fillRect(px + 3, py + 3, C - 6, C - 6);
        ctx.strokeStyle = '#7bdff2'; ctx.lineWidth = 2; ctx.strokeRect(px + 3, py + 3, C - 6, C - 6);
        ctx.fillStyle = '#f3f5fa'; ctx.font = '600 11px system-ui, sans-serif';
        ctx.fillText(String(portes[`${x},${y}`].annee), px + C / 2, py + C / 2);
      } else if (c === 'S') {
        ctx.fillStyle = '#6ee7a8'; ctx.fillRect(px + 2, py + 2, C - 4, C - 4);
        ctx.fillStyle = '#0d1424'; ctx.font = '700 11px system-ui, sans-serif'; ctx.fillText('2046', px + C / 2, py + C / 2);
      }
    }));
    if (tir && tir.t > 0) {
      ctx.strokeStyle = '#ff8a8a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(tir.x1 * C + C / 2, tir.y1 * C + C / 2); ctx.lineTo(tir.x2 * C + C / 2, tir.y2 * C + C / 2); ctx.stroke();
      tir.t -= 1 / 60;
    }
    ctx.fillStyle = effetsActifs.inverse > 0 ? '#ff8a8a' : '#ffd166';
    ctx.beginPath(); ctx.arc(joueur.x * C + C / 2, joueur.y * C + C / 2, C / 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0d1424';
    ctx.beginPath(); ctx.arc(joueur.x * C + C / 2 + regard.dx * 6, joueur.y * C + C / 2 + regard.dy * 6, 4, 0, Math.PI * 2); ctx.fill();
    dessinerBrouillard();
    if (!enCours && !fini) {
      ctx.fillStyle = 'rgba(13,20,36,.75)'; ctx.fillRect(0, HAUT / 2 - 30, LARG, 60);
      ctx.fillStyle = '#f3f5fa'; ctx.font = '16px system-ui, sans-serif'; ctx.fillText('Appuyez sur « Commencer »', LARG / 2, HAUT / 2);
    }
    raf = requestAnimationFrame(dessiner);
  }

  // ---------- brouillard de mémoire ----------
  function dessinerBrouillard() {
    if (!el('#brouillard').checked || (!enCours && !fini)) return;
    const maintenant = performance.now();
    grille.forEach((l, y) => l.forEach((c, x) => {
      if (Math.hypot(x - joueur.x, y - joueur.y) <= RAYON_VUE) vu[y][x] = maintenant;
    }));
    grille.forEach((l, y) => l.forEach((c, x) => {
      const age = maintenant - vu[y][x];
      let opacite;
      if (age < 50) opacite = 0;                                  // visible maintenant
      else if (vu[y][x]) opacite = Math.min(0.93, 0.4 + (age / OUBLI) * 0.53); // souvenir qui s'efface
      else opacite = 0.96;                                         // jamais vu
      if (opacite) { ctx.fillStyle = `rgba(6, 9, 18, ${opacite})`; ctx.fillRect(x * C, y * C, C, C); }
    }));
    const scanActif = maintenant < scanJusqua;
    grille.forEach((l, y) => l.forEach((c, x) => {
      // la sortie 2046 brille toujours un peu à travers le brouillard : on sait où aller
      if (c === 'S') { ctx.strokeStyle = 'rgba(110, 231, 168, .75)'; ctx.lineWidth = 2; ctx.strokeRect(x * C + 4, y * C + 4, C - 8, C - 8); }
      if (scanActif && (c === 'D' || c === '%')) {
        ctx.setLineDash([4, 3]); ctx.strokeStyle = c === 'D' ? '#7bdff2' : '#ffd166'; ctx.lineWidth = 2;
        ctx.strokeRect(x * C + 3, y * C + 3, C - 6, C - 6); ctx.setLineDash([]);
        if (c === 'D') { ctx.fillStyle = '#7bdff2'; ctx.font = '600 11px system-ui, sans-serif'; ctx.fillText(String(portes[`${x},${y}`].annee), x * C + C / 2, y * C + C / 2); }
      }
    }));
    // le joueur reste visible par-dessus le brouillard
    ctx.fillStyle = effetsActifs.inverse > 0 ? '#ff8a8a' : '#ffd166';
    ctx.beginPath(); ctx.arc(joueur.x * C + C / 2, joueur.y * C + C / 2, C / 3, 0, Math.PI * 2); ctx.fill();
  }

  function majScanner() {
    const b = el('#scanner');
    const dispo = possede('chrono-poche') || etat.visiteLibre;
    b.disabled = !enCours || scans <= 0;
    el('#scans').textContent = dispo ? `${scans} scan${scans > 1 ? 's' : ''} restant${scans > 1 ? 's' : ''}` : 'Achetez la Chrono-Poche pour scanner.';
  }

  function scanner() {
    if (!enCours || scans <= 0) return;
    scans -= 1;
    scanJusqua = performance.now() + DUREE_SCAN;
    bip(1300, 0.1);
    el('#porte').innerHTML = '<p class="succes">Scanner temporel : portes et murs fissurés révélés 3 secondes.</p>';
    majScanner();
  }

  const clavier = (e) => {
    if (!enCours) return;
    const k = e.key;
    const dirs = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
      z: [0, -1], w: [0, -1], s: [0, 1], q: [-1, 0], a: [-1, 0], d: [1, 0] };
    const d = dirs[k] || dirs[k.toLowerCase?.()];
    if (d) { e.preventDefault(); deplacer(d[0], d[1]); }
    if (k === ' ') { e.preventDefault(); tirer(); }
    if (k === 'c' || k === 'C') { e.preventDefault(); scanner(); }
  };
  document.addEventListener('keydown', clavier);
  el('#jouer').addEventListener('click', demarrer);
  el('#scanner').addEventListener('click', () => { scanner(); canvas.focus(); });
  // commandes tactiles (téléphone, tablette) : le labyrinthe était injouable sans clavier
  main.querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => {
    const cmd = b.dataset.cmd;
    if (!enCours) return;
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

  return () => {
    cancelAnimationFrame(raf);
    clearInterval(minuteur);
    document.removeEventListener('keydown', clavier);
  };
}
