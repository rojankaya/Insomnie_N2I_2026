// Routeur et pages du musée : plan, salles, boutique, à propos.
import { etat, sauver, abonner, depenser, possede, reinitialiser, annoncer } from './state.js';
import { SALLES, SALLE_2046, OBJETS, MYSTERES, objetsDe, objet } from './data.js';
import { pageCasino } from './casino.js';
import { pageCasseBriques } from './cassebriques.js';
import { pageDedale } from './dedale.js';
import { montrerChronoPoche } from './chronopoche.js';
import { boutonPingu, arreterPingu } from './pingu.js';
import { echapper, prixEffectif } from './util.js';

function sallesRestaurees() { return SALLES.filter((s) => objetsDe(s.id).some((o) => possede(o.id))).length; }
function vision2046Ouverte() { return etat.visiteLibre || sallesRestaurees() === SALLES.length; }

// ---------- en-tête ----------
const solde = document.getElementById('solde');
const caseLibre = document.getElementById('visite-libre');
function majEntete() {
  solde.textContent = etat.chronos;
  caseLibre.checked = etat.visiteLibre;
}
abonner(majEntete);
majEntete();
caseLibre.addEventListener('change', () => {
  etat.visiteLibre = caseLibre.checked;
  sauver();
  annoncer(etat.visiteLibre ? 'Visite libre activée : tous les souvenirs sont visibles sans jouer.' : 'Visite libre désactivée.');
  route();
});
document.getElementById('reinitialiser').addEventListener('click', () => {
  if (confirm('Recommencer la visite ? Vos Chronos et objets seront remis à zéro.')) { reinitialiser(); location.hash = '#/'; route(); }
});

// ---------- pages ----------
function pagePlan(main) {
  const total = OBJETS.length;
  const possedes = etat.objets.length;
  main.innerHTML = `
    <section class="intro">
      <h1>Bienvenue, voyageur du temps</h1>
      <p>En tapant n'importe quoi dans le prompt d'une obscure IA, vous avez été projeté en <strong>2046</strong>.
      Vous y avez vu les plus belles réussites de l'Humanité… puis vous êtes revenu en 2026. Vos souvenirs s'effacent déjà.</p>
      <p>Jouez pour gagner des <strong>Chronos</strong>, tentez votre chance au casino, puis achetez les objets de vos souvenirs
      pour les exposer dans le musée. Chaque objet exposé restaure un souvenir.</p>
      <p class="note">Vous préférez visiter sans jouer ? Cochez <strong>Visite libre</strong> en haut de la page : tout le musée devient visible.</p>
    </section>

    <h2>Votre assistante : la Chrono-Poche</h2>
    <div id="chrono-poche"></div>

    <h2>Souvenirs restaurés : ${possedes} / ${total}</h2>
    <div class="barre" role="img" aria-label="${possedes} souvenirs restaurés sur ${total}"><span style="width:${Math.round((possedes / total) * 100)}%"></span></div>

    <h2>Plan du musée</h2>
    <div class="grille">
      ${SALLES.map((s) => {
        const objs = objetsDe(s.id);
        const n = objs.filter((o) => possede(o.id)).length;
        return `<a class="carte salle-carte ${n ? '' : 'brouillee'}" href="#/salle/${s.id}">
          <span class="icone" aria-hidden="true">${s.icone}</span>
          <h3>${s.nom}</h3>
          <p>${s.resume}</p>
          <p><strong>${n} / ${objs.length}</strong> souvenirs restaurés${n ? '' : ' · salle encore dans le brouillard'}</p>
        </a>`;
      }).join('')}
      <a class="carte salle-carte ${vision2046Ouverte() ? '' : 'verrouillee'}" href="#/salle/vision">
        <span class="icone" aria-hidden="true">${SALLE_2046.icone}</span>
        <h3>${SALLE_2046.nom}</h3>
        <p>${SALLE_2046.resume}</p>
        <p><strong>${vision2046Ouverte() ? 'Ouverte' : `Verrouillée · ${sallesRestaurees()} / ${SALLES.length} salles restaurées`}</strong></p>
      </a>
    </div>

    <h2>Gagner des Chronos</h2>
    <div class="grille">
      <a class="carte" href="#/jeu/casse-briques"><h3>Le Mur de l'Oubli</h3><p>Casse-briques : chaque brique est un problème du monde, chaque brique cassée révèle une solution.</p></a>
      <a class="carte" href="#/jeu/dedale"><h3>Le Couloir du Temps</h3><p>Labyrinthe contre la montre : chaque porte est une année entre 2006 et 2046.</p></a>
      <a class="carte" href="#/salle/numerique"><h3>Pingu, gardien de nuit</h3><p>Dans chaque salle, réveillez Pingu : il saute de cartel en cartel pour rattraper les souvenirs qui s'envolent.</p></a>
      <a class="carte" href="#/casino"><h3>Le Casino du Temps</h3><p>Roue des Inventions, machine à sous quantique et 21 de 2046. Chaque partie peut débloquer une mémoire mystère.</p></a>
    </div>

    <h2>Le Cabinet des mémoires mystère : ${etat.mysteres.length} / ${MYSTERES.length}</h2>
    <p>Ces souvenirs ne s'achètent pas. Ils se cachent dans les jeux du <a href="#/casino">Casino du Temps</a> : chaque partie a une petite chance d'en libérer un.</p>

    ${etat.journal.length ? `<h2>Derniers mouvements</h2><ul>${etat.journal.map((j) => `<li>${echapper(j.texte)}</li>`).join('')}</ul>` : ''}
  `;
  return montrerChronoPoche(main.querySelector('#chrono-poche'));
}

function cartel(o) {
  const visible = possede(o.id) || etat.visiteLibre;
  const badge = o.legendaire ? '<span class="badge legendaire">Légendaire</span>'
    : o.futur ? '<span class="badge futur">Souvenir du futur</span>' : '<span class="badge reel">Réussite réelle</span>';
  if (visible) {
    return `<article class="carte cartel">
      <span class="annee">${o.annee}</span>
      <h3>${o.nom}</h3>
      ${badge}
      <p class="texte">${o.texte}</p>
      ${possede(o.id) ? '<p class="note">Exposé dans votre musée</p>' : ''}
    </article>`;
  }
  const prix = prixEffectif(o);
  return `<article class="carte cartel efface" aria-label="Souvenir effacé de ${o.annee}">
    <span class="annee">${o.annee}</span>
    <h3 aria-hidden="true">Souvenir effacé</h3>
    <p class="voile">Ce souvenir s'est effacé. Achetez-le pour le restaurer.</p>
    <div class="actions">
      <button type="button" data-acheter="${o.id}" ${etat.chronos < prix ? 'disabled' : ''}>Restaurer · ${prix} Chronos</button>
    </div>
  </article>`;
}

function pageSalle(main, id) {
  if (id === 'vision') {
    if (!vision2046Ouverte()) {
      main.innerHTML = `<h1>${SALLE_2046.nom}</h1>
        <p class="alerte">La porte reste close. Restaurez au moins un souvenir dans chaque salle (${sallesRestaurees()} / ${SALLES.length}).</p>
        <p><a href="#/">Retour au plan</a></p>`;
      return;
    }
    const o = objet('musee-2046');
    main.innerHTML = `<h1>${SALLE_2046.nom}</h1>
      <p class="intro">Vous y êtes : la salle de 2046. Le dernier souvenir est le plus précieux, il rappelle pourquoi ce musée existe.</p>
      <div class="grille" id="cartels">${cartel(o)}</div>
      ${possede(o.id) ? '<p class="succes">Vous avez reconstruit le Musée des Souvenirs du Futur. Merci, Nuitudiant !</p>' : ''}
      <div id="zone-pingu"></div>`;
  } else {
    const s = SALLES.find((x) => x.id === id);
    if (!s) return pageIntrouvable(main);
    main.innerHTML = `<h1><span aria-hidden="true">${s.icone}</span> ${s.nom}</h1>
      <p>${s.resume}</p>
      <div id="zone-pingu"></div>
      <div class="grille" id="cartels">${objetsDe(s.id).filter((o) => !o.special).sort((a, b) => a.annee - b.annee).map(cartel).join('')}</div>
      <p class="note">Il vous manque des Chronos ? <a href="#/jeu/casse-briques">Casse-briques</a>, <a href="#/jeu/dedale">Couloir du Temps</a> ou Pingu juste au-dessus.</p>`;
  }
  main.querySelectorAll('[data-acheter]').forEach((b) => b.addEventListener('click', () => acheter(b.dataset.acheter)));
  const zp = main.querySelector('#zone-pingu');
  if (zp) boutonPingu(zp);
}

function acheter(id) {
  const o = objet(id);
  if (!o || possede(id)) return;
  const prix = prixEffectif(o);
  if (!depenser(prix, `achat : ${o.nom}`)) { annoncer(`Il vous manque ${prix - etat.chronos} Chronos.`); return; }
  etat.objets.push(id);
  sauver();
  annoncer(`Souvenir restauré : ${o.nom}. Il est exposé dans la ${o.salle === 'vision' ? 'salle Vision 2046' : SALLES.find((s) => s.id === o.salle).nom}.`);
  route();
}

function pageBoutique(main) {
  const groupes = [...SALLES, SALLE_2046];
  main.innerHTML = `<h1>Boutique des souvenirs</h1>
    <p>Chaque objet acheté est exposé dans sa salle et restaure un souvenir.</p>
    ${groupes.map((s) => `<h2>${s.nom}</h2><div class="grille">${OBJETS.filter((o) => o.salle === s.id).map((o) => {
      const prix = prixEffectif(o);
      const deja = possede(o.id);
      const bloque = o.legendaire && !vision2046Ouverte();
      return `<article class="carte">
        <span class="annee">${o.annee}</span>
        <h3>${o.nom}</h3>
        ${o.special ? '<span class="badge legendaire">Objet connecté</span>' : o.futur ? '<span class="badge futur">Souvenir du futur</span>' : '<span class="badge reel">Réussite réelle</span>'}
        <p>${deja || etat.visiteLibre ? o.texte : 'Souvenir flou… achetez-le pour le revoir clairement.'}</p>
        <div class="actions">
          ${deja ? '<span class="succes">Exposé</span>'
            : bloque ? '<span class="note">Disponible quand la salle Vision 2046 est ouverte</span>'
            : `<button type="button" data-acheter="${o.id}" ${etat.chronos < prix ? 'disabled' : ''}>Acheter · ${prix} Chronos</button>
               ${etat.chronos < prix ? `<span class="note">Il manque ${prix - etat.chronos}</span>` : ''}`}
        </div>
      </article>`;
    }).join('')}</div>`).join('')}`;
  main.querySelectorAll('[data-acheter]').forEach((b) => b.addEventListener('click', () => acheter(b.dataset.acheter)));
}

function pageAPropos(main) {
  main.innerHTML = `<h1>À propos</h1>
    <p>Le Musée des Souvenirs du Futur répond au sujet national de la Nuit de l'Info 2026 : imaginer le musée des réussites de l'Humanité entre 2006 et 2046.
    Les objets datés avant 2026 sont des réussites réelles ; les suivants sont des souvenirs imaginés.</p>
    <h2>Accessibilité</h2>
    <ul>
      <li><strong>Visite libre</strong> : tout le musée est visible sans jouer.</li>
      <li>Tous les jeux se jouent au clavier ; aucun effet ne clignote ; les sons sont désactivés par défaut.</li>
      <li>Les informations ne passent jamais par la couleur seule.</li>
    </ul>
    <h2>Défis relevés</h2>
    <ul>
      <li>n°1 All in sur l'expérience utilisateur (CGI) : le Casino du Temps (roue, machine à sous, 21) et ses mémoires mystère.</li>
      <li>n°3 Casse-site (Capgemini) : le Mur de l'Oubli.</li>
      <li>n°6 Ctrl+Alt+Lab (myDiL Lille) : la Chrono-Poche, assistante du plan : une console portable rafistolée avec une IA de poche, dont la télémétrie arrive en direct (jumeau numérique).</li>
      <li>n°11 Dédale emagresal of ze night (Lasergame-Evolution) : le Couloir du Temps.</li>
      <li>n°24 Le pingouin prend la page ! (Kernel Panic Systems) : Pingu, gardien de nuit.</li>
    </ul>
    <h2>Licence et crédits</h2>
    <p>Code sous licence MIT. Graphismes et pingouin dessinés par l'équipe (SVG), aucune ressource externe.</p>`;
}

function pageIntrouvable(main) {
  main.innerHTML = `<h1>Rien ne va plus</h1><p>Cette salle n'existe pas… ou alors elle s'est effacée de vos souvenirs.</p><p><a class="bouton" href="#/">Retour au plan</a></p>`;
}

// ---------- routeur ----------
let nettoyage = null;
function route() {
  if (typeof nettoyage === 'function') { try { nettoyage(); } catch { /* rien */ } }
  nettoyage = null;
  arreterPingu();
  const main = document.getElementById('contenu');
  const h = location.hash.replace(/^#/, '') || '/';
  const [, a, b] = h.split('/');
  let res;
  if (!a) res = pagePlan(main);
  else if (a === 'salle') res = pageSalle(main, b);
  else if (a === 'boutique') res = pageBoutique(main);
  else if (a === 'casino') res = pageCasino(main);
  else if (a === 'jeu' && b === 'casse-briques') res = pageCasseBriques(main);
  else if (a === 'jeu' && b === 'dedale') res = pageDedale(main);
  else if (a === 'vitrine') { location.hash = '#/'; return; }
  else if (a === 'a-propos') res = pageAPropos(main);
  else res = pageIntrouvable(main);
  nettoyage = res;
  document.querySelectorAll('.menu a').forEach((l) => {
    if (l.getAttribute('href') === `#${h}`) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current');
  });
  const titre = main.querySelector('h1');
  document.title = `${titre ? titre.textContent.trim() : 'Musée'} · Musée des Souvenirs du Futur`;
}

window.addEventListener('hashchange', () => { route(); document.getElementById('contenu').focus({ preventScroll: true }); window.scrollTo(0, 0); });
route();
