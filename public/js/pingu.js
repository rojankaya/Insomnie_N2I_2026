// Défi n°24 (Kernel Panic Systems) — Le pingouin prend la page !
// Pingu, gardien de nuit du musée, se promène sur la page d'une salle.
// Les vrais éléments HTML deviennent le décor du jeu, et chaque balise a son effet :
//   <p>                     sol normal
//   <button>                ressort : le propulse très haut
//   <a>                     turbo : il court presque deux fois plus vite pendant 3 secondes
//   <h3>                    tapis roulant : pousse Pingu vers la gauche ou la droite (la balise ne bouge pas)
//   .annee, .badge          téléporteur : envoie Pingu sur un autre téléporteur de la page
//   p.note, .voile          colle : Pingu avance lentement et saute moins haut
//   <h1>, <h2>              glace : ça glisse, Pingu a du mal à s'arrêter
//   <article class="efface"> souvenir effacé : la plateforme s'efface 0,7 s après son arrivée, puis revient
// Mission : rattraper les fragments de mémoire qui s'envolent (des Chronos à la clé).
// Pingouin dessiné par l'équipe (SVG original).
import { gagner, annoncer } from './state.js';
import { bip } from './util.js';

const SVG_PINGU = `<svg viewBox="0 0 36 44" aria-hidden="true">
  <ellipse cx="18" cy="25" rx="14" ry="17" fill="#141820"/>
  <ellipse cx="18" cy="28" rx="9" ry="12" fill="#f5f7fb"/>
  <circle cx="18" cy="12" r="10" fill="#141820"/>
  <circle cx="14.5" cy="11" r="3" fill="#fff"/><circle cx="21.5" cy="11" r="3" fill="#fff"/>
  <circle cx="15.2" cy="11.5" r="1.4" fill="#000"/><circle cx="22.2" cy="11.5" r="1.4" fill="#000"/>
  <path d="M15 15 L21 15 L18 19 Z" fill="#ff9f1c"/>
  <ellipse cx="12" cy="42" rx="5" ry="2" fill="#ff9f1c"/><ellipse cx="24" cy="42" rx="5" ry="2" fill="#ff9f1c"/>
  <path d="M8 3 Q18 -3 28 3 L26 5 Q18 1 10 5 Z" fill="#ffd166"/>
</svg>`;

const GRAVITE = 1900, SAUT = 760, RESSORT = 1120, VITESSE = 280, TURBO = 1.9, NB_FRAGMENTS = 6;

// Effet de chaque balise. L'ordre compte : la première règle qui correspond l'emporte.
const TYPES = [
  { type: 'fantome', test: (e) => e.matches('article.efface'), nom: 'souvenir effacé', legende: 'pointillés gris : s\'efface' },
  { type: 'ressort', test: (e) => e.tagName === 'BUTTON', nom: 'ressort', legende: 'vert : ressort' },
  { type: 'turbo', test: (e) => e.tagName === 'A', nom: 'turbo', legende: 'jaune : turbo' },
  { type: 'tapis', test: (e) => e.tagName === 'H3', nom: 'tapis roulant', legende: 'rose fléché : tapis roulant' },
  { type: 'teleporteur', test: (e) => e.matches('.annee, .badge'), nom: 'téléporteur', legende: 'violet : téléporteur' },
  { type: 'colle', test: (e) => e.matches('p.note, .voile'), nom: 'colle', legende: 'marron : colle' },
  { type: 'glace', test: (e) => e.tagName === 'H1' || e.tagName === 'H2', nom: 'glace', legende: 'blanc : glisse' },
  { type: 'sol', test: () => true, nom: 'sol', legende: 'bleu : sol' },
];
// Les cartels eux-mêmes ne sont pas des plateformes (sinon leur bord cacherait les balises à l'intérieur),
// sauf les souvenirs effacés : quand ils s'effacent, Pingu tombe sur les balises qu'ils contiennent.
const SELECTEUR = 'h1, h2, h3, p, article.efface, button, a, .annee, .badge';

let partie = null;

export function boutonPingu(zone) {
  zone.innerHTML = `<p><button type="button" class="secondaire" id="reveiller-pingu">Réveiller Pingu, le gardien de nuit</button>
    <span class="note"> Chaque balise de la page a son effet : les boutons sont des ressorts, les liens des turbos, les titres des cartels des tapis roulants, les années des téléporteurs…</span></p>`;
  zone.querySelector('#reveiller-pingu').addEventListener('click', demarrer);
}

export function arreterPingu() {
  if (!partie) return;
  partie.stop();
  partie = null;
}

function demarrer() {
  arreterPingu();
  const main = document.getElementById('contenu');
  const corps = document.body;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const elPingu = document.createElement('div');
  elPingu.id = 'pingu';
  elPingu.innerHTML = SVG_PINGU;
  corps.appendChild(elPingu);

  const hud = document.createElement('div');
  hud.className = 'pingu-hud';
  hud.innerHTML = `<span><strong>Pingu</strong> · fragments : <span id="pingu-score">0</span> / ${NB_FRAGMENTS}</span>
    <span class="pingu-effet" id="pingu-effet">sur : —</span>
    <span class="note">← → se déplacer · ↑ ou Espace sauter · ↓ descendre · Échap quitter</span>
    <span>
      <button type="button" class="secondaire" data-tactile="gauche" aria-label="Aller à gauche">◀</button>
      <button type="button" class="secondaire" data-tactile="saut" aria-label="Sauter">⤒</button>
      <button type="button" class="secondaire" data-tactile="bas" aria-label="Descendre">⤓</button>
      <button type="button" class="secondaire" data-tactile="droite" aria-label="Aller à droite">▶</button>
    </span>
    <button type="button" id="pingu-stop">Rendormir Pingu</button>
    <span class="note pingu-legende">${TYPES.map((t) => t.legende).join(' · ')}</span>`;
  corps.appendChild(hud);
  const elEffet = hud.querySelector('#pingu-effet');

  // ---------- plateformes : une par balise, avec son effet ----------
  const plats = new Map(); // élément -> plateforme
  let nTapis = 0;
  function decouvrir() {
    for (const e of main.querySelectorAll(SELECTEUR)) {
      if (plats.has(e) || e.closest('.pingu-hud')) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 24 || r.height < 8) continue;
      const def = TYPES.find((t) => t.test(e));
      const q = { el: e, type: def.type, nom: def.nom, solide: true, x1: null };
      plats.set(e, q);
      e.classList.add('pingu-plateforme', `pingu-${def.type}`);
      if (def.type === 'tapis') { q.sens = (nTapis++ % 2) ? -1 : 1; e.classList.add(q.sens < 0 ? 'vers-gauche' : 'vers-droite'); }
    }
  }
  decouvrir();
  const sol = { type: 'sol', nom: 'sol du musée', solide: true, dx: 0, dy: 0 };

  function majPlateformes(t) {
    const sy = window.scrollY, sx = window.scrollX;
    // 1) effets visuels (opacité des souvenirs effacés)…
    for (const [e, q] of plats) {
      if (!e.isConnected) { plats.delete(e); continue; }
      if (q.type === 'fantome') {
        const depuis = q.declenche == null ? -1 : t - q.declenche;
        q.solide = !(depuis > 700 && depuis < 3700);
        if (depuis >= 3700) q.declenche = null;
        e.style.opacity = !q.solide ? '0.2' : depuis >= 0 ? '0.6' : '';
      }
    }
    // 2) …puis on lit toutes les positions : une seule mise en page par image au lieu d'une par balise
    for (const [e, q] of plats) {
      const r = e.getBoundingClientRect();
      const x1 = r.left + sx, y = r.top + sy;
      q.dx = q.x1 == null ? 0 : x1 - q.x1;
      q.dy = q.y == null ? 0 : y - q.y;
      q.x1 = x1; q.x2 = r.right + sx; q.y = y;
    }
    const r = main.getBoundingClientRect();
    sol.x1 = r.left + sx - 2000; sol.x2 = r.right + sx + 2000; sol.y = r.bottom + sy;
  }
  majPlateformes(performance.now());

  const depart = [...plats.values()].find((q) => q.type === 'glace') || sol;
  const p = { x: depart.x1 + 20, y: depart.y - 44, vx: 0, vy: 0, w: 36, h: 44, sur: null, turboJusqua: 0 };
  const touches = { gauche: false, droite: false, saut: false, bas: false };
  const demandes = new Set(); // un appui très bref compte quand même (il est lu à l'image suivante)
  let fragments = [], attrapes = 0, raf, dernier, minuteurDecouverte, effetAffiche = '';

  function placerFragments() {
    fragments.forEach((f) => f.el.remove());
    const candidates = [...plats.values()].filter((q) => q.x2 - q.x1 > 60);
    fragments = [];
    for (let i = 0; i < NB_FRAGMENTS && candidates.length; i++) {
      const q = candidates[Math.floor(Math.random() * candidates.length)];
      const f = { x: q.x1 + 15 + Math.random() * (q.x2 - q.x1 - 30), y: q.y - 40 - Math.random() * 50, el: document.createElement('div'), phase: Math.random() * 6 };
      f.el.className = 'fragment';
      f.el.textContent = '✦';
      f.el.setAttribute('aria-hidden', 'true');
      corps.appendChild(f.el);
      fragments.push(f);
    }
    attrapes = 0;
    hud.querySelector('#pingu-score').textContent = '0';
  }
  placerFragments();

  function afficherEffet(t) {
    const turbo = t < p.turboJusqua;
    const texte = t < (p.flashJusqua || 0) ? p.flashTexte : `sur : ${p.sur ? p.sur.nom : 'en l\'air'}${turbo ? ' · TURBO' : ''}`;
    if (texte !== effetAffiche) { elEffet.textContent = texte; effetAffiche = texte; }
    elPingu.classList.toggle('turbo', turbo);
  }

  function atterrir(q, t) {
    if (q.type === 'ressort') {
      p.vy = -RESSORT; p.sur = null; p.flashJusqua = t + 700; p.flashTexte = 'RESSORT !';
      bip(880, 0.05);
      return;
    }
    p.vy = 0; p.sur = q;
    if (q.type === 'turbo') { if (t > p.turboJusqua) bip(1100, 0.06); p.turboJusqua = t + 3000; }
    if (q.type === 'fantome' && q.declenche == null) { q.declenche = t; bip(300, 0.08); }
    if (q.type === 'teleporteur' && t > (p.teleAttente || 0)) {
      const autres = [...plats.values()].filter((x) => x.type === 'teleporteur' && x !== q && x.x2 - x.x1 > 20);
      if (autres.length) {
        const cible = autres[Math.floor(Math.random() * autres.length)];
        p.x = (cible.x1 + cible.x2) / 2 - p.w / 2; p.y = cible.y - p.h; p.sur = cible;
        p.teleAttente = t + 1500; p.flashJusqua = t + 800; p.flashTexte = 'TÉLÉPORTÉ !';
        bip(1500, 0.1);
      }
    }
  }

  function maj(dt, t) {
    majPlateformes(t);
    const dir = (touches.droite ? 1 : 0) - (touches.gauche ? 1 : 0);
    const vitesse = VITESSE * (t < p.turboJusqua ? TURBO : 1) * (p.sur?.type === 'colle' ? 0.4 : 1);
    // sur la glace, Pingu accélère et freine lentement ; ailleurs il répond tout de suite
    const adherence = p.sur?.type === 'glace' ? 2.2 : p.sur ? 22 : 9;
    p.vx += (dir * vitesse - p.vx) * Math.min(1, adherence * dt);
    if (dir) elPingu.classList.toggle('gauche', dir < 0);

    // posé sur une plateforme : il y reste (et le tapis roulant le pousse)
    if (p.sur) {
      const q = p.sur;
      const centre = p.x + p.w / 2;
      if (!q.solide || centre < q.x1 - 2 || centre > q.x2 + 2) p.sur = null;
      else { p.y = q.y - p.h; if (q.type === 'tapis') p.x += q.sens * 150 * dt; }
    }
    const veutSauter = touches.saut || demandes.has('saut');
    const veutDescendre = touches.bas || demandes.has('bas');
    demandes.clear();
    if (veutSauter && p.sur) { p.vy = -SAUT * (p.sur.type === 'colle' ? 0.65 : 1); p.sur = null; bip(600, 0.05); }
    // flèche du bas : traverser la plateforme pour descendre (sauf le sol du musée)
    if (veutDescendre && p.sur && p.sur !== sol) { p.ignore = p.sur; p.ignoreJusqua = t + 300; p.sur = null; p.vy = 80; }

    const ancienBas = p.y + p.h;
    p.x += p.vx * dt;
    if (!p.sur) {
      p.vy += GRAVITE * dt;
      p.y += p.vy * dt;
      if (p.vy >= 0) {
        const candidates = [...plats.values(), sol];
        for (const q of candidates) {
          if (!q.solide || (q === p.ignore && t < p.ignoreJusqua)) continue;
          const centre = p.x + p.w / 2;
          const marge = 2 + Math.abs(q.dy || 0);
          if (centre >= q.x1 && centre <= q.x2 && ancienBas <= q.y + marge && p.y + p.h >= q.y) {
            p.y = q.y - p.h;
            atterrir(q, t);
            break;
          }
        }
      }
    }
    const largeurPage = document.documentElement.scrollWidth;
    p.x = Math.max(0, Math.min(largeurPage - p.w, p.x));
    // touché en passant : un lien donne le turbo même sans s'y poser
    for (const q of plats.values()) {
      if (q.type === 'turbo' && p.x < q.x2 && p.x + p.w > q.x1 && p.y < q.y + 20 && p.y + p.h > q.y - 4) {
        if (t > p.turboJusqua) bip(1100, 0.06);
        p.turboJusqua = t + 3000;
      }
    }

    for (const f of fragments) {
      if (f.pris) continue;
      if (Math.abs(p.x + p.w / 2 - (f.x + 13)) < 26 && Math.abs(p.y + p.h / 2 - (f.y + 13)) < 30) {
        f.pris = true; f.el.remove(); attrapes += 1;
        hud.querySelector('#pingu-score').textContent = attrapes;
        gagner(4, 'fragment rattrapé par Pingu');
        bip(1040, 0.08);
        if (attrapes === fragments.length) {
          gagner(10, 'tous les fragments de la salle');
          annoncer('Tous les fragments sont rattrapés ! De nouveaux souvenirs s\'envolent…');
          setTimeout(placerFragments, 800);
        }
      }
    }
    afficherEffet(t);

    // la caméra suit Pingu
    const haut = window.scrollY, bas = haut + window.innerHeight;
    // défilement instantané : le défilement « doux » de la page, relancé à chaque image, rendait la caméra saccadée
    if (p.y < haut + 100 || p.y + p.h > bas - 160) window.scrollTo({ top: p.y - window.innerHeight / 2, behavior: 'instant' });
  }

  function dessiner(t) {
    elPingu.style.left = `${p.x}px`;
    elPingu.style.top = `${p.y}px`;
    for (const f of fragments) {
      if (f.pris) continue;
      const flotte = reduit ? 0 : Math.sin(t / 400 + f.phase) * 4;
      f.el.style.left = `${f.x}px`;
      f.el.style.top = `${f.y + flotte}px`;
    }
  }

  function boucle(t) {
    const dt = Math.min(0.033, (t - (dernier || t)) / 1000);
    dernier = t;
    maj(dt, t);
    dessiner(t);
    raf = requestAnimationFrame(boucle);
  }

  const CLES = { ArrowLeft: 'gauche', q: 'gauche', a: 'gauche', ArrowRight: 'droite', d: 'droite', ArrowUp: 'saut', ' ': 'saut', z: 'saut', w: 'saut', ArrowDown: 'bas', s: 'bas' };
  const bas = (e) => {
    if (e.key === 'Escape') { arreterPingu(); return; }
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    const k = CLES[e.key] || CLES[e.key.toLowerCase?.()];
    if (k) { touches[k] = true; demandes.add(k); e.preventDefault(); }
  };
  const haut = (e) => { const k = CLES[e.key] || CLES[e.key.toLowerCase?.()]; if (k) touches[k] = false; };
  document.addEventListener('keydown', bas);
  document.addEventListener('keyup', haut);
  minuteurDecouverte = setInterval(decouvrir, 800); // nouvelles balises (ex. cartel restauré)

  hud.querySelectorAll('[data-tactile]').forEach((b) => {
    const k = b.dataset.tactile;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); touches[k] = true; demandes.add(k); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, () => { touches[k] = false; }));
  });
  hud.querySelector('#pingu-stop').addEventListener('click', arreterPingu);

  document.activeElement?.blur?.();
  raf = requestAnimationFrame(boucle);
  annoncer('Pingu est réveillé. Flèches pour se déplacer, flèche du haut ou Espace pour sauter, Échap pour quitter. Chaque balise a son effet : ressort, turbo, tapis roulant, téléporteur, colle, glace ou souvenir qui s\'efface.');

  partie = {
    stop() {
      cancelAnimationFrame(raf);
      clearInterval(minuteurDecouverte);
      document.removeEventListener('keydown', bas);
      document.removeEventListener('keyup', haut);
      elPingu.remove();
      hud.remove();
      fragments.forEach((f) => f.el.remove());
      for (const [e, q] of plats) {
        e.classList.remove('pingu-plateforme', `pingu-${q.type}`, 'vers-gauche', 'vers-droite');
        e.style.transform = '';
        e.style.opacity = '';
      }
      annoncer('Pingu est retourné dormir.');
    },
  };
}
