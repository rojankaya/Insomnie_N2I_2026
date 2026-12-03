// Routeur et pages du musée : plan, salles, boutique, à propos.
import { etat, sauver, abonner, depenser, possede, reinitialiser, annoncer } from './state.js';
import { SALLES, SALLE_2046, OBJETS, MYSTERES, objetsDe, objet } from './data.js';
import { pageCasino } from './casino.js';
import { pageCasseBriques } from './cassebriques.js';
import { pageDedale } from './dedale.js';
import { montrerChronoPoche } from './chronopoche.js';
import { boutonPingu, arreterPingu } from './pingu.js';
import { echapper, prixEffectif } from './util.js';

// la Chrono-Poche (objet spécial) n'est pas un « souvenir » : elle ne compte ni dans les salles ni dans la progression
const souvenirs = () => OBJETS.filter((o) => !o.special);
const texteSymbole = (c) => `${c}\uFE0E`; // force l'affichage en symbole, pas en émoji
function sallesRestaurees() { return SALLES.filter((s) => objetsDe(s.id).some((o) => !o.special && possede(o.id))).length; }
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
  main.innerHTML = `
    <section class="lettre">
      <p class="lettre-date">Rouen, la nuit du 3 au 4 décembre 2026</p>
      <h1>Bienvenue, voyageur du temps</h1>
      <p>En tapant n'importe quoi dans le prompt d'une obscure IA, vous avez été projeté en <strong>2046</strong>.
      Vous y avez vu les plus belles réussites de l'Humanité… puis vous êtes revenu en 2026. Vos souvenirs s'effacent déjà.</p>
      <p>Jouez pour gagner des <strong>Chronos</strong>, tentez votre chance au casino, puis achetez les objets de vos souvenirs
      pour les exposer dans le musée. Chaque objet exposé restaure un souvenir.</p>
      <p class="lettre-signature">Le conservateur, qui compte sur vous</p>
      <p class="note">Vous préférez visiter sans jouer ? Cochez <strong>Visite libre</strong> en haut de la page : tout le musée devient visible.</p>
    </section>

    <h2>Votre assistante : la Chrono-Poche</h2>
    <div id="chrono-poche"></div>

    <h2 id="compteur-titre"></h2>
    <div class="barre" id="compteur-barre" role="img"><span></span></div>

    <h2>Plan du musée</h2>
    <div class="grille plan-salles" id="plan-salles"></div>

    <h2>Gagner des Chronos</h2>
    <div class="grille">
      <a class="carte" href="#/jeu/casse-briques"><h3>Le Mur de l'Oubli</h3><p>Casse-briques : chaque brique est un problème du monde, chaque brique cassée révèle une solution.</p></a>
      <a class="carte" href="#/jeu/dedale"><h3>Le Couloir du Temps</h3><p>Labyrinthe dans le brouillard de votre mémoire : chaque porte est une année entre 2006 et 2046.</p></a>
      <a class="carte" href="#/salle/numerique"><h3>Pingu, gardien de nuit</h3><p>Dans chaque salle, réveillez Pingu : il saute de balise en balise pour rattraper les souvenirs qui s'envolent.</p></a>
      <a class="carte" href="#/casino"><h3>Le Casino du Temps</h3><p>Frise des Inventions, machine à sous quantique et 21 de 2046. La frise peut libérer une mémoire mystère.</p></a>
    </div>

    <h2 id="mysteres-titre"></h2>
    <p>Ces souvenirs ne s'achètent pas. Ils se cachent dans la Frise des Inventions du <a href="#/casino">Casino du Temps</a> : chaque tour a 1 chance sur 20 d'en libérer un.</p>

    <div id="journal"></div>
  `;

  // les compteurs se mettent à jour tout seuls (ex. achat de la Chrono-Poche depuis la console)
  function majCompteurs() {
    const total = souvenirs().length;
    const n = souvenirs().filter((o) => possede(o.id)).length;
    main.querySelector('#compteur-titre').textContent = `Souvenirs restaurés : ${n} / ${total}`;
    const barre = main.querySelector('#compteur-barre');
    barre.setAttribute('aria-label', `${n} souvenirs restaurés sur ${total}`);
    barre.firstElementChild.style.width = `${Math.round((n / total) * 100)}%`;
    main.querySelector('#plan-salles').innerHTML = SALLES.map((s) => {
      const objs = objetsDe(s.id).filter((o) => !o.special);
      const k = objs.filter((o) => possede(o.id)).length;
      return `<a class="carte salle-carte salle-${s.id} ${k ? '' : 'brouillee'}" href="#/salle/${s.id}">
        <span class="salle-bandeau" aria-hidden="true"><span class="icone">${texteSymbole(s.icone)}</span></span>
        <h3>${s.nom}</h3>
        <p>${s.resume}</p>
        <p><strong>${k} / ${objs.length}</strong> souvenirs restaurés${k ? '' : ' · salle encore dans le brouillard'}</p>
      </a>`;
    }).join('') + `<a class="carte salle-carte salle-vision ${vision2046Ouverte() ? '' : 'verrouillee'}" href="#/salle/vision">
        <span class="salle-bandeau" aria-hidden="true"><span class="icone">${texteSymbole(SALLE_2046.icone)}</span></span>
        <h3>${SALLE_2046.nom}</h3>
        <p>${SALLE_2046.resume}</p>
        <p><strong>${vision2046Ouverte() ? 'Ouverte' : `Verrouillée · ${sallesRestaurees()} / ${SALLES.length} salles restaurées`}</strong></p>
      </a>`;
    main.querySelector('#mysteres-titre').textContent = `Le Cabinet des mémoires mystère : ${etat.mysteres.length} / ${MYSTERES.length}`;
    main.querySelector('#journal').innerHTML = etat.journal.length
      ? `<h2>Carnet de bord</h2><ul class="carnet">${etat.journal.map((j) => `<li>${echapper(j.texte)}</li>`).join('')}</ul>` : '';
  }
  majCompteurs();
  const desabonner = abonner(majCompteurs);
  const fermerPoche = montrerChronoPoche(main.querySelector('#chrono-poche'));
  return () => { desabonner(); if (typeof fermerPoche === 'function') fermerPoche(); };
}

// Un cartel = une vitrine (l'objet sur son socle éclairé) + l'étiquette du musée
function cartel(o) {
  const visible = possede(o.id) || etat.visiteLibre;
  const badge = o.legendaire ? '<span class="badge legendaire">Légendaire</span>'
    : o.futur ? '<span class="badge futur">Souvenir du futur</span>' : '<span class="badge reel">Réussite réelle</span>';
  if (visible) {
    return `<article class="carte cartel ${possede(o.id) ? 'expose' : ''}">
      <div class="vitrine" aria-hidden="true"><span class="lumiere"></span><span class="objet-icone">${texteSymbole(o.icone || '◆')}</span><span class="socle"></span></div>
      <span class="annee">${o.annee}</span>
      <h3>${o.nom}</h3>
      ${badge}
      <p class="texte">${o.texte}</p>
      ${possede(o.id) ? '<p class="note">Exposé dans votre musée</p>' : '<p class="note">Visible grâce à la visite libre</p>'}
    </article>`;
  }
  const prix = prixEffectif(o);
  return `<article class="carte cartel efface" aria-label="Souvenir effacé de ${o.annee}">
    <div class="vitrine" aria-hidden="true"><span class="objet-icone">?</span><span class="socle"></span><span class="toile"></span></div>
    <span class="annee">${o.annee}</span>
    <h3 aria-hidden="true">Souvenir effacé</h3>
    <p class="voile">Le socle est vide, il ne reste que la poussière. Achetez ce souvenir pour le restaurer.</p>
    <div class="actions">
      <button type="button" data-acheter="${o.id}" ${etat.chronos < prix ? 'disabled' : ''}>Restaurer · ${prix} Chronos</button>
    </div>
  </article>`;
}

function enteteSalle(s, sousTitre) {
  return `<header class="salle-entete salle-${s.id}">
      <span class="salle-icone" aria-hidden="true">${texteSymbole(s.icone)}</span>
      <div><p class="surtitre">${sousTitre}</p><h1>${s.nom}</h1><p>${s.resume}</p></div>
    </header>
    <aside class="post-it" aria-label="Note du conservateur"><span class="post-it-titre">Note du conservateur</span>${s.note}</aside>`;
}

function pageSalle(main, id) {
  if (id === 'vision') {
    if (!vision2046Ouverte()) {
      main.innerHTML = `${enteteSalle(SALLE_2046, 'Salle fermée')}
        <p class="alerte">La porte reste close. Restaurez au moins un souvenir dans chaque salle (${sallesRestaurees()} / ${SALLES.length}).</p>
        <p><a href="#/">Retour au plan</a></p>`;
      return;
    }
    const o = objet('musee-2046');
    main.innerHTML = `${enteteSalle(SALLE_2046, 'Dernière salle')}
      <div id="zone-pingu"></div>
      <div class="grille galerie salle-vision" id="cartels">${cartel(o)}</div>
      ${possede(o.id) ? '<p class="succes">Vous avez reconstruit le Musée des Souvenirs du Futur. Merci, Nuitudiant !</p>' : ''}`;
  } else {
    const s = SALLES.find((x) => x.id === id);
    if (!s) return pageIntrouvable(main);
    const objs = objetsDe(s.id).filter((o) => !o.special).sort((a, b) => a.annee - b.annee);
    const k = objs.filter((o) => possede(o.id)).length;
    main.innerHTML = `${enteteSalle(s, `${k} souvenir${k > 1 ? 's' : ''} restauré${k > 1 ? 's' : ''} sur ${objs.length}`)}
      <div id="zone-pingu"></div>
      <div class="grille galerie salle-${s.id}" id="cartels">${objs.map(cartel).join('')}</div>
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
    <p>Chaque objet acheté est exposé dans sa salle et restaure un souvenir. Les étiquettes sont écrites à la main, les prix sont fermes.</p>
    ${groupes.map((s) => `<h2>${s.nom}</h2><div class="grille">${OBJETS.filter((o) => o.salle === s.id).map((o) => {
      const prix = prixEffectif(o);
      const deja = possede(o.id);
      const bloque = o.legendaire && !vision2046Ouverte();
      return `<article class="carte etiquette ${deja ? 'vendu' : ''}">
        <span class="etiquette-icone" aria-hidden="true">${texteSymbole(o.icone || '◆')}</span>
        <span class="annee">${o.annee}</span>
        <h3>${o.nom}</h3>
        ${o.special ? '<span class="badge legendaire">Objet connecté</span>' : o.futur ? '<span class="badge futur">Souvenir du futur</span>' : '<span class="badge reel">Réussite réelle</span>'}
        <p>${deja || etat.visiteLibre ? o.texte : 'Souvenir flou… achetez-le pour le revoir clairement.'}</p>
        <div class="actions">
          ${deja ? '<span class="tampon">Exposé</span>'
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
      <li>n°1 All in sur l'expérience utilisateur (CGI) : le Casino du Temps (frise-roulette, machine à sous, 21) et ses mémoires mystère.</li>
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
