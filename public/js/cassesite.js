// Défi n°3 (Capgemini) — Casse-site, le vrai : on casse le musée lui-même.
// La balle rebondit sur les VRAIS éléments de la page : titres, paragraphes, cartels, vitrines, boutons, post-it…
// Chaque balise a sa résistance (un bouton casse en 1 coup, un paragraphe en 2, une vitrine en 3) et se fissure avant de casser.
// Derrière chaque élément cassé apparaît sa balise HTML sur un écran vert de 2046 : on casse le site de 2026
// pour trouver le code du futur dessous. Bonus : un lien cassé accélère la balle, une vitrine lâche des Chronos,
// la Chrono-Poche lance une deuxième balle. À la fin, le musée se restaure tout seul : rien n'est perdu.
import { gagner, annoncer, possede } from './state.js';
import { bip } from './util.js';
import { arreterPingu } from './pingu.js';

const RESISTANCE = [
  ['.vitrine', 3], ['.post-it', 2], ['.salle-icone', 2], ['h1', 2], ['h2', 2], ['h3', 2], ['p', 2],
  ['button', 1], ['a', 1], ['.badge', 1], ['.annee', 1], ['ul', 2], ['form', 2],
];
const SELECTEUR_BRIQUE = RESISTANCE.map(([s]) => s).join(', ');
const VITESSE = 430;
let partie = null;

export function arreterCasseSite() {
  if (!partie) return;
  partie.stop();
  partie = null;
}

export function boutonCasseSite(zone) {
  zone.innerHTML = `<p><button type="button" class="secondaire" id="casser-page">Casser cette page</button>
    <span class="note"> Défi Casse-site : la balle casse les vrais éléments du musée… qui se restaure ensuite tout seul.</span></p>`;
  zone.querySelector('#casser-page').addEventListener('click', lancerCasseSite);
}

export function lancerCasseSite() {
  arreterCasseSite();
  arreterPingu(); // les deux jeux utilisent les mêmes touches : un seul à la fois
  const main = document.getElementById('contenu');
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const crees = [];   // tout ce qu'on ajoute à la page (retiré à la fin)
  const creer = (classe, parent = document.body) => { const d = document.createElement('div'); d.className = classe; parent.appendChild(d); crees.push(d); return d; };

  // on se place en haut de la page et on bloque le défilement pendant la partie
  window.scrollTo({ top: 0, behavior: 'instant' });
  const debordementAvant = document.body.style.overflow;
  document.body.style.overflow = 'hidden';

  const entete = document.querySelector('.entete');
  const haut = () => Math.max(0, entete && getComputedStyle(entete).position === 'sticky' ? entete.getBoundingClientRect().bottom : 0);

  // ---------- les briques : les éléments visibles de la page ----------
  const briques = [];
  const plafond = haut();
  for (const el of main.querySelectorAll(SELECTEUR_BRIQUE)) {
    // on garde l'élément le plus extérieur : un élément dont un parent (dans le contenu) est déjà une brique est ignoré
    const parent = el.parentElement.closest(SELECTEUR_BRIQUE);
    if (parent && main.contains(parent)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 20 || r.height < 10 || r.bottom < plafond + 4 || r.top > innerHeight - 140) continue;
    const resistance = RESISTANCE.find(([s]) => el.matches(s))[1];
    briques.push({ el, pv: resistance, max: resistance, rect: r, fissure: null, vivante: true });
  }

  const voile = creer('cs-voile');           // capte la souris pendant la partie (on ne clique pas sur les liens)
  const raquette = creer('cs-raquette');
  const hud = creer('cs-hud');
  hud.setAttribute('role', 'status');
  const R = { w: 140, h: 14, x: innerWidth / 2 - 70 };
  let balles = [], pieces = [], eclats = [], vies = 3, points = 0, raf, dernier, fini = false, rapideJusqua = 0;
  const touches = { gauche: false, droite: false };

  function nouvelleBalle(collee = true, dx = 0) {
    const el = creer('cs-balle');
    const b = { el, x: R.x + R.w / 2 + dx, y: innerHeight - 46 - 9, vx: 0, vy: 0, r: 9, collee };
    balles.push(b);
    return b;
  }
  function lancer() {
    for (const b of balles) {
      if (!b.collee) continue;
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.9;
      b.vx = Math.cos(a) * VITESSE; b.vy = Math.sin(a) * VITESSE; b.collee = false;
    }
  }
  nouvelleBalle();
  if (possede('chrono-poche')) nouvelleBalle(true, 24); // la Chrono-Poche lance une deuxième balle

  function majHud(texte) {
    const restantes = briques.filter((b) => b.vivante).length;
    hud.innerHTML = `<strong>Casse-site</strong> · briques : ${restantes} / ${briques.length} · vies : ${'●'.repeat(vies)}${'○'.repeat(3 - vies)} · points : ${points}
      <span class="note">${texte || 'Souris ou ← → : raquette · Espace : lancer · Échap : quitter'}</span>
      <button type="button" class="secondaire" id="cs-quitter">Quitter</button>`;
    hud.querySelector('#cs-quitter').addEventListener('click', () => restaurer(true));
  }
  majHud();
  annoncer(`Casse-site : ${briques.length} éléments de la page deviennent des briques. Espace pour lancer la balle, Échap pour quitter.`);

  // ---------- casser ----------
  function frapper(br) {
    br.pv -= 1;
    if (br.pv > 0) {
      if (!br.fissure) br.fissure = creer('cs-fissure');
      const r = br.rect;
      Object.assign(br.fissure.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      br.fissure.dataset.niveau = String(br.max - br.pv);
      bip(420, 0.04);
      return;
    }
    br.vivante = false;
    points += br.max * 10;
    bip(br.max > 2 ? 300 : 620, 0.07);
    const r = br.rect;
    br.fissure?.remove();
    br.el.style.visibility = 'hidden';
    // derrière : la balise HTML, sur l'écran vert de 2046
    const trace = creer('cs-trace');
    Object.assign(trace.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    trace.textContent = `<${br.el.tagName.toLowerCase()}${br.el.classList[0] && !br.el.classList[0].startsWith('pingu') ? ` class="${br.el.classList[0]}"` : ''}>`;
    br.trace = trace;
    // éclats de papier
    if (!reduit) {
      for (let i = 0; i < 8; i++) {
        const e = creer('cs-eclat');
        eclats.push({ el: e, x: r.left + Math.random() * r.width, y: r.top + Math.random() * r.height, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 260, rot: Math.random() * 360, vr: (Math.random() - 0.5) * 600, vie: 1.1 });
      }
    }
    // bonus cachés dans la page
    if (br.el.tagName === 'A') { rapideJusqua = performance.now() + 6000; majHud('Lien cassé : balle rapide pendant 6 s !'); }
    else if (br.el.matches('.vitrine')) {
      const p = creer('cs-piece');
      p.textContent = '⧗';
      pieces.push({ el: p, x: r.left + r.width / 2, y: r.top + r.height / 2 });
      majHud('Une vitrine lâche des Chronos : rattrapez la pièce avec la raquette !');
    } else majHud();
    if (briques.every((b) => !b.vivante)) restaurer(false, true);
  }

  // ---------- boucle de jeu ----------
  function maj(dt, t) {
    const dir = (touches.droite ? 1 : 0) - (touches.gauche ? 1 : 0);
    R.x = Math.max(0, Math.min(innerWidth - R.w, R.x + dir * 620 * dt));
    const ry = innerHeight - 46;
    const facteur = t < rapideJusqua ? 1.45 : 1;
    const plafond = haut();
    for (const b of balles) {
      if (b.collee) { b.x = R.x + R.w / 2; b.y = ry - b.r; continue; }
      b.x += b.vx * dt * facteur; b.y += b.vy * dt * facteur;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
      if (b.x > innerWidth - b.r) { b.x = innerWidth - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y < plafond + b.r) { b.y = plafond + b.r; b.vy = Math.abs(b.vy); }
      // raquette : l'angle dépend de l'endroit touché
      if (b.vy > 0 && b.y + b.r >= ry && b.y + b.r <= ry + R.h + 10 && b.x >= R.x - b.r && b.x <= R.x + R.w + b.r) {
        const v = Math.hypot(b.vx, b.vy);
        const a = -Math.PI / 2 + ((b.x - (R.x + R.w / 2)) / (R.w / 2)) * 1.05;
        b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.y = ry - b.r;
      }
      for (const br of briques) {
        if (!br.vivante) continue;
        const r = br.rect;
        if (b.x + b.r > r.left && b.x - b.r < r.right && b.y + b.r > r.top && b.y - b.r < r.bottom) {
          const rx = Math.min(b.x + b.r - r.left, r.right - (b.x - b.r));
          const ryv = Math.min(b.y + b.r - r.top, r.bottom - (b.y - b.r));
          if (rx < ryv) b.vx = -b.vx; else b.vy = -b.vy;
          frapper(br);
          break;
        }
      }
      if (b.y - b.r > innerHeight) b.perdue = true;
    }
    for (const b of balles.filter((x) => x.perdue)) b.el.remove();
    balles = balles.filter((x) => !x.perdue);
    if (!balles.length && !fini) {
      vies -= 1;
      if (vies <= 0) { restaurer(false, false); return; }
      nouvelleBalle();
      majHud('Balle perdue ! Espace pour relancer.');
    }
    // pièces de Chronos qui tombent
    for (const p of pieces) {
      p.y += 220 * dt;
      if (p.y >= ry - 8 && p.y <= ry + R.h && p.x >= R.x && p.x <= R.x + R.w) { p.prise = true; gagner(5, 'pièce d\'une vitrine cassée'); bip(1100, 0.08); }
      if (p.y > innerHeight || p.prise) p.el.remove();
    }
    pieces = pieces.filter((p) => !p.prise && p.y <= innerHeight);
    // éclats
    for (const e of eclats) { e.vy += 900 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.rot += e.vr * dt; e.vie -= dt; }
    for (const e of eclats.filter((x) => x.vie <= 0)) e.el.remove();
    eclats = eclats.filter((x) => x.vie > 0);
  }

  function dessiner() {
    Object.assign(raquette.style, { left: `${R.x}px`, top: `${innerHeight - 46}px`, width: `${R.w}px` });
    for (const b of balles) Object.assign(b.el.style, { left: `${b.x - b.r}px`, top: `${b.y - b.r}px` });
    for (const p of pieces) Object.assign(p.el.style, { left: `${p.x - 13}px`, top: `${p.y - 13}px` });
    for (const e of eclats) Object.assign(e.el.style, { left: `${e.x}px`, top: `${e.y}px`, transform: `rotate(${e.rot}deg)`, opacity: String(Math.max(0, e.vie)) });
  }

  function boucle(t) {
    const dt = Math.min(0.033, (t - (dernier || t)) / 1000);
    dernier = t;
    if (!fini) maj(dt, t);
    dessiner();
    raf = requestAnimationFrame(boucle);
  }

  // ---------- fin : le musée se restaure tout seul ----------
  function restaurer(immediat, victoire) {
    if (fini && !immediat) return;
    fini = true;
    const gain = Math.min(60, Math.floor(points / 10)) + (victoire ? 20 : 0);
    if (gain && !partie?.paye) { gagner(gain, 'Casse-site'); if (partie) partie.paye = true; }
    balles.forEach((b) => b.el.remove()); balles = [];
    raquette.remove();
    const cassees = briques.filter((b) => !b.vivante || b.fissure);
    if (immediat || reduit) { fermer(); return; }
    majHud(`${victoire ? 'Page entièrement cassée !' : 'Plus de vies.'} Le musée se restaure… +${gain} Chronos.`);
    cassees.forEach((b, i) => {
      setTimeout(() => {
        b.fissure?.remove(); b.fissure = null;
        b.trace?.remove();
        b.el.style.visibility = '';
        b.el.classList.add('cs-restaure');
      }, 120 + i * 70);
    });
    setTimeout(() => {
      hud.innerHTML = `<strong>Le musée est restauré.</strong> ${victoire ? 'Bravo, page entièrement cassée !' : ''} Score : ${points} · +${gain} Chronos.
        <button type="button" id="cs-rejouer">Rejouer</button> <button type="button" class="secondaire" id="cs-fin">Fermer</button>`;
      hud.querySelector('#cs-rejouer').addEventListener('click', lancerCasseSite);
      hud.querySelector('#cs-fin').addEventListener('click', arreterCasseSite);
      annoncer(`Le musée est restauré. Score ${points}, ${gain} Chronos gagnés.`);
    }, 250 + cassees.length * 70);
  }

  function fermer() {
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', bas);
    document.removeEventListener('keyup', hautTouche);
    window.removeEventListener('resize', mesurer);
    crees.forEach((d) => d.remove());
    for (const b of briques) { b.el.style.visibility = ''; b.el.classList.remove('cs-restaure'); }
    document.body.style.overflow = debordementAvant;
    if (partie) partie = null;
  }

  // ---------- commandes ----------
  const bas = (e) => {
    if (e.key === 'Escape') { restaurer(true); return; }
    if (e.key === 'ArrowLeft' || e.key === 'q' || e.key === 'a') { touches.gauche = true; e.preventDefault(); }
    if (e.key === 'ArrowRight' || e.key === 'd') { touches.droite = true; e.preventDefault(); }
    if (e.key === ' ') { e.preventDefault(); lancer(); }
  };
  const hautTouche = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'q' || e.key === 'a') touches.gauche = false;
    if (e.key === 'ArrowRight' || e.key === 'd') touches.droite = false;
  };
  const mesurer = () => { for (const b of briques) if (b.vivante) b.rect = b.el.getBoundingClientRect(); };
  voile.addEventListener('pointermove', (e) => { R.x = Math.max(0, Math.min(innerWidth - R.w, e.clientX - R.w / 2)); });
  voile.addEventListener('click', lancer);
  document.addEventListener('keydown', bas);
  document.addEventListener('keyup', hautTouche);
  window.addEventListener('resize', mesurer);
  document.activeElement?.blur?.();
  raf = requestAnimationFrame(boucle);

  partie = { stop: fermer, paye: false };
}
