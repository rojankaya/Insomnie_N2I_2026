// Défi n°3 (Capgemini) — Casse-site : le Mur de l'Oubli
// Les briques sont les problèmes du monde. Chaque brique cassée révèle l'invention du musée qui y répond.
// Briques spéciales : Eurêka (raquette élargie), dorée (beaucoup de points), bug temporel (commandes inversées).
import { etat, sauver, gagner } from './state.js';
import { objet } from './data.js';
import { bip } from './util.js';

const PROBLEMES = [
  { mot: 'CO₂', solution: 'solaire' },
  { mot: 'Soif', solution: 'dessalement' },
  { mot: 'Épidémie', solution: 'arnm' },
  { mot: 'Faim', solution: 'ferme' },
  { mot: 'Charbon', solution: 'fusion' },
  { mot: 'Barrières', solution: 'traducteur' },
  { mot: 'Gaspillage', solution: 'fusee' },
  { mot: 'Diagnostic', solution: 'puce' },
  { mot: 'Stockage', solution: 'sodium' },
  { mot: 'Mystère', solution: 'ondes' },
  { mot: 'Paludisme', solution: 'paludisme' },
  { mot: 'Astéroïde', solution: 'dart' },
  { mot: 'Réchauffement', solution: 'accord-paris' },
  { mot: 'Maladie rare', solution: 'crispr-soin' },
];

const W = 640, H = 440, COLS = 8, LIGNES = 5, MARGE = 20, ESPACE = 6;
const BW = (W - 2 * MARGE - (COLS - 1) * ESPACE) / COLS, BH = 26;
const VITESSES = { lente: 260, normale: 340, rapide: 430 };
const MAX_CHRONOS = 80;

export function pageCasseBriques(main) {
  main.innerHTML = `
    <h1>Le Mur de l'Oubli</h1>
    <p class="post-it">Envie de casser pour de vrai ? <a href="#/salle/cosmos/casser">Le Casse-site</a> transforme une salle du musée en mur de briques : chaque titre, cartel et bouton se fissure sous la balle.</p>
    <p>Un mur de problèmes cache la Salle Énergie & Climat. Cassez les briques pour retrouver les solutions inventées entre 2006 et 2046.</p>
    <div class="zone-jeu">
      <canvas id="jeu" width="${W}" height="${H}" role="img" aria-label="Casse-briques : raquette en bas, briques de problèmes en haut. Utilisez les flèches gauche et droite, Espace pour lancer ou mettre en pause."></canvas>
      <div class="panneau">
        <p><strong>Score :</strong> <span id="score">0</span> · <strong>Vies :</strong> <span id="vies">3</span></p>
        <label>Vitesse de la balle
          <select id="vitesse"><option value="lente">Lente</option><option value="normale" selected>Normale</option><option value="rapide">Rapide</option></select>
        </label>
        <button type="button" id="demarrer">Lancer la partie (Espace)</button>
        <p class="note">Commandes : flèches ← → (ou A / D) ou la souris. Espace : lancer / pause.<br>
        Briques spéciales : <strong>✦ Eurêka</strong> élargit la raquette, <strong>★ dorée</strong> rapporte 50 points, <strong>⚠ bug temporel</strong> inverse les commandes 5 secondes.</p>
        <p id="etat-jeu" aria-live="polite"></p>
        <h2>Solutions révélées</h2>
        <ul id="solutions" aria-live="polite"></ul>
        <label class="bascule"><input type="checkbox" id="sons" ${etat.sons ? 'checked' : ''}> Sons discrets</label>
      </div>
    </div>`;

  const canvas = main.querySelector('#jeu');
  const ctx = canvas.getContext('2d');
  const elScore = main.querySelector('#score');
  const elVies = main.querySelector('#vies');
  const elEtat = main.querySelector('#etat-jeu');
  const elSolutions = main.querySelector('#solutions');
  main.querySelector('#sons').addEventListener('change', (e) => { etat.sons = e.target.checked; sauver(); });

  let briques, balle, raquette, score, vies, enJeu, pause, fini, revelees, effets, touches, raf, dernier;

  function nouvellePartie() {
    briques = [];
    for (let l = 0; l < LIGNES; l++) {
      for (let c = 0; c < COLS; c++) {
        const p = PROBLEMES[(l * COLS + c) % PROBLEMES.length];
        const r = Math.random();
        const type = r < 0.06 ? 'eureka' : r < 0.12 ? 'or' : r < 0.17 ? 'bug' : 'normal';
        briques.push({ x: MARGE + c * (BW + ESPACE), y: 50 + l * (BH + ESPACE), vie: true, type, p });
      }
    }
    raquette = { x: W / 2 - 50, w: 100, h: 12, y: H - 30 };
    score = 0; vies = 3; enJeu = false; pause = false; fini = false;
    revelees = new Set(); effets = { large: 0, inverse: 0 }; touches = {};
    elSolutions.innerHTML = '';
    replacerBalle();
    majTexte();
    elEtat.textContent = 'Appuyez sur Espace ou sur le bouton pour lancer la balle.';
  }

  function replacerBalle() {
    balle = { x: raquette.x + raquette.w / 2, y: raquette.y - 9, r: 8, vx: 0, vy: 0, collee: true };
  }

  function lancer() {
    if (fini) { nouvellePartie(); return; }
    if (balle.collee) {
      const v = VITESSES[main.querySelector('#vitesse').value] || VITESSES.normale;
      const angle = (-Math.PI / 2) + (Math.random() - 0.5) * 0.8;
      balle.vx = Math.cos(angle) * v; balle.vy = Math.sin(angle) * v; balle.collee = false;
      enJeu = true; pause = false;
      elEtat.textContent = '';
    } else {
      pause = !pause;
      elEtat.textContent = pause ? 'Pause.' : '';
    }
  }

  function majTexte() { elScore.textContent = score; elVies.textContent = vies; }

  function casser(b) {
    b.vie = false;
    let pts = 10;
    if (b.type === 'or') pts = 50;
    if (b.type === 'eureka') effets.large = 10;
    if (b.type === 'bug') { effets.inverse = 5; elEtat.textContent = 'Bug temporel ! Commandes inversées pendant 5 secondes.'; }
    score += pts;
    bip(b.type === 'or' ? 990 : 520);
    if (!revelees.has(b.p.mot)) {
      revelees.add(b.p.mot);
      const o = objet(b.p.solution);
      const li = document.createElement('li');
      li.textContent = `${b.p.mot} → ${o.nom} (${o.annee})`;
      elSolutions.appendChild(li);
    }
    majTexte();
    if (briques.every((x) => !x.vie)) terminer(true);
  }

  function terminer(victoire) {
    fini = true; enJeu = false;
    let gain = Math.min(MAX_CHRONOS, Math.floor(score / 10) + (victoire ? 20 : 0));
    if (score > 0) gain = Math.max(1, gain);
    if (gain) gagner(gain, 'casse-briques');
    elEtat.textContent = `${victoire ? 'Mur détruit, bravo !' : 'Partie terminée.'} Score ${score} : +${gain} Chronos. Espace pour rejouer.`;
  }

  function maj(dt) {
    effets.large = Math.max(0, effets.large - dt);
    effets.inverse = Math.max(0, effets.inverse - dt);
    raquette.w = effets.large > 0 ? 150 : 100;
    let dir = (touches.droite ? 1 : 0) - (touches.gauche ? 1 : 0);
    if (effets.inverse > 0) dir = -dir;
    raquette.x = Math.max(0, Math.min(W - raquette.w, raquette.x + dir * 460 * dt));
    if (balle.collee) { balle.x = raquette.x + raquette.w / 2; return; }

    balle.x += balle.vx * dt; balle.y += balle.vy * dt;
    if (balle.x < balle.r) { balle.x = balle.r; balle.vx = Math.abs(balle.vx); }
    if (balle.x > W - balle.r) { balle.x = W - balle.r; balle.vx = -Math.abs(balle.vx); }
    if (balle.y < balle.r) { balle.y = balle.r; balle.vy = Math.abs(balle.vy); }

    // raquette : l'angle dépend de l'endroit touché
    if (balle.vy > 0 && balle.y + balle.r >= raquette.y && balle.y + balle.r <= raquette.y + raquette.h + 8
        && balle.x >= raquette.x - balle.r && balle.x <= raquette.x + raquette.w + balle.r) {
      const v = Math.hypot(balle.vx, balle.vy);
      const t = (balle.x - (raquette.x + raquette.w / 2)) / (raquette.w / 2);
      const angle = -Math.PI / 2 + t * 1.05;
      balle.vx = Math.cos(angle) * v; balle.vy = Math.sin(angle) * v;
      balle.y = raquette.y - balle.r;
      bip(400, 0.03);
    }

    for (const b of briques) {
      if (!b.vie) continue;
      if (balle.x + balle.r > b.x && balle.x - balle.r < b.x + BW && balle.y + balle.r > b.y && balle.y - balle.r < b.y + BH) {
        const recouvX = Math.min(balle.x + balle.r - b.x, b.x + BW - (balle.x - balle.r));
        const recouvY = Math.min(balle.y + balle.r - b.y, b.y + BH - (balle.y - balle.r));
        if (recouvX < recouvY) balle.vx = -balle.vx; else balle.vy = -balle.vy;
        casser(b);
        break;
      }
    }

    if (balle.y - balle.r > H) {
      vies -= 1; majTexte();
      if (vies <= 0) terminer(false);
      else { replacerBalle(); elEtat.textContent = `Balle perdue. Il reste ${vies} vie${vies > 1 ? 's' : ''}. Espace pour relancer.`; }
    }
  }

  function dessiner() {
    ctx.clearRect(0, 0, W, H);
    // sur un petit écran le canvas est réduit : on grossit le texte pour qu'il reste lisible
    const echelle = canvas.clientWidth ? canvas.clientWidth / W : 1;
    const taille = Math.round(Math.min(22, Math.max(12, 12 / echelle)));
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const b of briques) {
      if (!b.vie) continue;
      const couleur = b.type === 'or' ? '#ffd166' : b.type === 'eureka' ? '#6ee7a8' : b.type === 'bug' ? '#ff8a8a' : '#3a4a6e';
      ctx.fillStyle = couleur;
      ctx.fillRect(b.x, b.y, BW, BH);
      ctx.fillStyle = b.type === 'normal' ? '#f3f5fa' : '#111';
      const prefixe = b.type === 'or' ? '★ ' : b.type === 'eureka' ? '✦ ' : b.type === 'bug' ? '⚠ ' : '';
      ctx.fillText(ajuster(prefixe + b.p.mot, BW - 4, taille), b.x + BW / 2, b.y + BH / 2 + 1);
    }
    ctx.fillStyle = effets.inverse > 0 ? '#ff8a8a' : '#7bdff2';
    ctx.fillRect(raquette.x, raquette.y, raquette.w, raquette.h);
    ctx.beginPath(); ctx.arc(balle.x, balle.y, balle.r, 0, Math.PI * 2); ctx.fillStyle = '#ffd166'; ctx.fill();
    if (pause || fini || balle.collee) {
      ctx.fillStyle = '#b8c2d9'; ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(fini ? 'Espace pour rejouer' : pause ? 'Pause' : 'Espace pour lancer', W / 2, H - 70);
    }
  }

  // réduit la police puis coupe le mot avec « … » s'il dépasse de la brique
  function ajuster(texte, largeurMax, taille) {
    let t = taille;
    ctx.font = `700 ${t}px system-ui, sans-serif`;
    while (ctx.measureText(texte).width > largeurMax && t > Math.max(10, taille * 0.75)) { t -= 1; ctx.font = `700 ${t}px system-ui, sans-serif`; }
    let mot = texte;
    while (ctx.measureText(mot).width > largeurMax && mot.length > 2) mot = mot.slice(0, -2) + '…';
    return mot;
  }

  function boucle(t) {
    const dt = Math.min(0.033, (t - (dernier || t)) / 1000);
    dernier = t;
    if (enJeu && !pause && !fini) maj(dt); else if (!fini) { raquette.x = Math.max(0, Math.min(W - raquette.w, raquette.x)); if (balle.collee) maj(dt); }
    dessiner();
    raf = requestAnimationFrame(boucle);
  }

  const bas = (e) => {
    if (['ArrowLeft', 'a', 'A', 'q', 'Q'].includes(e.key)) { touches.gauche = true; e.preventDefault(); }
    if (['ArrowRight', 'd', 'D'].includes(e.key)) { touches.droite = true; e.preventDefault(); }
    // Espace lance la balle, sauf si le focus est sur un contrôle de formulaire (qui gère déjà Espace)
    if (e.key === ' ' && !['INPUT', 'SELECT', 'BUTTON', 'TEXTAREA', 'A'].includes(document.activeElement?.tagName)) { e.preventDefault(); lancer(); }
  };
  const haut = (e) => {
    if (['ArrowLeft', 'a', 'A', 'q', 'Q'].includes(e.key)) touches.gauche = false;
    if (['ArrowRight', 'd', 'D'].includes(e.key)) touches.droite = false;
  };
  const souris = (e) => {
    const r = canvas.getBoundingClientRect();
    // le canvas a un cadre (bordure) : on mesure à l'intérieur du cadre
    const x = ((e.clientX - r.left - canvas.clientLeft) / (canvas.clientWidth || r.width)) * W;
    raquette.x = Math.max(0, Math.min(W - raquette.w, x - raquette.w / 2));
  };
  document.addEventListener('keydown', bas);
  document.addEventListener('keyup', haut);
  canvas.addEventListener('pointermove', souris);
  canvas.addEventListener('click', lancer);
  main.querySelector('#demarrer').addEventListener('click', () => { lancer(); canvas.focus?.(); });

  nouvellePartie();
  raf = requestAnimationFrame(boucle);

  return () => {
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', bas);
    document.removeEventListener('keyup', haut);
  };
}
