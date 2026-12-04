// Routeur et pages du musée : plan, salles, boutique, à propos.
import { etat, sauver, abonner, depenser, possede, reinitialiser, annoncer } from './state.js';
import { SALLES, SALLE_2046, OBJETS, MYSTERES, objetsDe, objet } from './data.js';
import { pageCasino } from './casino.js';
import { pageReserves } from './dedale.js';
import { montrerChronoPoche } from './chronopoche.js';
import { pageJumeau } from './jumeau.js';
import { boutonPingu, arreterPingu } from './pingu.js';
import { echapper, symbole, badgeObjet, lireAVoixHaute, arreterLecture, voixDisponible } from './util.js';
import { boutonCasseSite, lancerCasseSite, arreterCasseSite } from './cassesite.js';
import { pageVisite } from './visite.js';

// la Chrono-Poche (objet spécial) n'est pas un « souvenir » : elle ne compte ni dans les salles ni dans la progression
const souvenirs = () => OBJETS.filter((o) => !o.special);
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
// lien d'évitement : il donne le focus au contenu sans changer l'adresse (sinon le routeur affichait le plan)
document.querySelector('.evitement').addEventListener('click', (e) => {
  e.preventDefault();
  const main = document.getElementById('contenu');
  main.focus();
  main.scrollIntoView();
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
      <p><a class="bouton" href="#/visite">Suivre la visite guidée</a></p>
      <p class="note">Vous préférez visiter sans jouer ? Cochez <strong>Visite libre</strong> en haut de la page : tout le musée devient visible.</p>
    </section>

    <div id="zone-pingu"></div>

    <h2>Votre assistante : la Chrono-Poche</h2>
    <div id="chrono-poche"></div>
    <p class="note">Ses mesures en direct, ses seuils et ses réactions : <a href="#/chrono-poche">le jumeau numérique de la Chrono-Poche</a>.</p>

    <h2 id="compteur-titre"></h2>
    <div class="barre" id="compteur-barre" role="img"><span></span></div>

    <h2>Plan du musée</h2>
    <div class="grille plan-salles" id="plan-salles"></div>

    <h2>Gagner des Chronos</h2>
    <div class="grille">
      <a class="carte" href="#/salle/cosmos/casser"><h3>Casser cette page</h3><p>Dans chaque salle, la balle casse les vrais éléments du site : titres, cartels, boutons. Le musée se restaure à la fin.</p></a>
      <a class="carte" href="#/reserves"><h3>Les Réserves du musée</h3><p>Descendez chercher un souvenir effacé dans le labyrinthe des réserves, en évitant les gardiens robots… ou en les étourdissant au laser.</p></a>
      <a class="carte" href="#/salle/numerique"><h3>Pingu, gardien de nuit</h3><p>Dans chaque salle, réveillez Pingu : il saute de balise en balise pour rattraper les souvenirs qui s'envolent.</p></a>
      <a class="carte" href="#/casino"><h3>Le Casino du Temps</h3><p>Frise des Inventions, Pari chronologique, machine à sous des souvenirs et 21 de 2046 avec des joueurs IA. La frise peut libérer une mémoire mystère.</p></a>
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
        <span class="salle-bandeau" aria-hidden="true"><span class="icone">${symbole(s.icone)}</span></span>
        <h3>${s.nom}</h3>
        <p>${s.resume}</p>
        <p><strong>${k} / ${objs.length}</strong> souvenirs restaurés${k ? '' : ' · salle encore dans le brouillard'}</p>
      </a>`;
    }).join('') + `<a class="carte salle-carte salle-vision ${vision2046Ouverte() ? '' : 'verrouillee'}" href="#/salle/vision">
        <span class="salle-bandeau" aria-hidden="true"><span class="icone">${symbole(SALLE_2046.icone)}</span></span>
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
  boutonPingu(main.querySelector('#zone-pingu')); // Pingu joue aussi sur la page d'accueil (défi n°24)
  return () => { desabonner(); if (typeof fermerPoche === 'function') fermerPoche(); };
}

// Un cartel = une vitrine (l'objet sur son socle éclairé) + l'étiquette du musée.
// options : phare (pièce maîtresse, deux fois plus large) et decalage (hauteur d'accrochage, en pixels)
function cartel(o, { phare = false, decalage = 0 } = {}) {
  const visible = possede(o.id) || etat.visiteLibre;
  const classes = `${phare ? ' phare' : ''}`;
  const style = decalage ? ` style="--decalage: ${decalage}px"` : '';
  const annee = `${o.annee}${phare ? ' · pièce maîtresse' : ''}`;
  if (visible) {
    return `<article class="carte cartel${classes} ${possede(o.id) ? 'expose' : ''}"${style} data-cartel="${o.id}" data-texte="${echapper(`${o.nom} ${o.annee} ${o.texte}`.toLowerCase())}">
      <div class="vitrine" aria-hidden="true"><span class="lumiere"></span><span class="objet-icone">${symbole(o.icone || '◆')}</span><span class="socle"></span></div>
      <span class="annee">${annee}</span>
      <h3>${o.nom}</h3>
      ${badgeObjet(o)}
      <p class="texte">${o.texte}</p>
      ${possede(o.id) ? '<p class="note">Exposé dans votre musée</p>' : '<p class="note">Visible grâce à la visite libre</p>'}
      ${voixDisponible() ? `<div class="actions"><button type="button" class="secondaire ecouter" data-ecouter="${o.id}">Écouter</button></div>` : ''}
    </article>`;
  }
  const prix = o.prix;
  return `<article class="carte cartel efface${classes}"${style} aria-label="Souvenir effacé de ${o.annee}" data-cartel="${o.id}" data-texte="${o.annee} souvenir effacé">
    <div class="vitrine" aria-hidden="true"><span class="objet-icone">?</span><span class="socle"></span><span class="toile"></span></div>
    <span class="annee">${annee}</span>
    <h3 aria-hidden="true">Souvenir effacé</h3>
    <p class="voile">Le socle est vide, il ne reste que la poussière. Achetez ce souvenir pour le restaurer.</p>
    <div class="actions">
      <button type="button" data-acheter="${o.id}" ${etat.chronos < prix ? 'disabled' : ''}>Restaurer · ${prix} Chronos</button>
      ${o.legendaire ? '' : `<a class="bouton secondaire" href="#/reserves/${o.id}">Le chercher dans les réserves</a>`}
    </div>
  </article>`;
}

function enteteSalle(s, sousTitre) {
  return `<header class="salle-entete salle-${s.id}">
      <span class="salle-icone" aria-hidden="true">${symbole(s.icone)}</span>
      <div><p class="surtitre">${sousTitre}</p><h1>${s.nom}</h1><p>${s.resume}</p></div>
    </header>
    <aside class="post-it" aria-label="Note du conservateur"><span class="post-it-titre">Note du conservateur</span>${s.note}</aside>`;
}

// La galerie d'une salle : les cartels dans l'ordre du temps, accrochés à des hauteurs qui dessinent la forme du thème,
// avec la pièce maîtresse et deux panneaux « Le saviez-vous ? » glissés dans le parcours
function galerie(s, objs) {
  const elements = objs.map((o) => ({ o }));
  elements.splice(Math.min(2, elements.length), 0, { fait: s.saviez[0] });
  elements.push({ fait: s.saviez[1] });
  const decalages = s.accrochage.decalages;
  return elements.map((e, i) => {
    const decalage = decalages[i % decalages.length];
    if (e.o) return cartel(e.o, { phare: e.o.id === s.phare, decalage });
    return `<aside class="carte saviez-vous" style="--decalage: ${decalage}px" aria-label="Le saviez-vous ?">
      <p class="saviez-titre">Le saviez-vous ?</p><p>${e.fait}</p></aside>`;
  }).join('');
}

// En bas de chaque salle : un banc avec l'audioguide, puis la suite de la visite
function finDeSalle(s, objs) {
  const i = SALLES.indexOf(s);
  const avant = SALLES[i - 1];
  const apres = SALLES[i + 1] || (vision2046Ouverte() ? SALLE_2046 : null);
  return `
    <div class="banc">
      <p class="banc-assise"><strong>Banc</strong> · Asseyez-vous un instant : l'audioguide raconte la salle en une minute.</p>
      ${voixDisponible() ? '<button type="button" class="secondaire" id="audioguide">Écouter l\'audioguide</button>' : '<a class="bouton secondaire" href="#/visite">Suivre la visite guidée</a>'}
    </div>
    <p class="note">Il vous manque des Chronos ? <a href="#/reserves">Réserves</a>, « Casser cette page » ou Pingu juste au-dessus. Un souvenir effacé peut aussi se récupérer gratuitement dans les réserves.</p>
    <nav class="suite-visite" aria-label="Suite de la visite">
      ${avant ? `<a href="#/salle/${avant.id}">← ${avant.nom}</a>` : '<a href="#/">← Plan du musée</a>'}
      ${apres ? `<a href="#/salle/${apres.id}">${apres.nom} →</a>` : '<a href="#/">Retour au plan →</a>'}
    </nav>`;
}

function texteAudioguide(s, objs) {
  const vus = objs.filter((o) => possede(o.id) || etat.visiteLibre);
  const effaces = objs.length - vus.length;
  return `Bienvenue dans la ${s.nom}. ${s.resume} Les cartels sont accrochés ${s.accrochage.nom}. `
    + (vus.length ? `Vous pouvez y voir : ${vus.map((o) => `${o.nom}, en ${o.annee}`).join(' ; ')}. ` : '')
    + (effaces ? `${effaces} souvenir${effaces > 1 ? 's sont' : ' est'} encore effacé${effaces > 1 ? 's' : ''}. ` : '')
    + `Le mot du conservateur : ${s.note}`;
}

function pageSalle(main, id, casser = false) {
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
      <div class="salle-outils">
        <div id="zone-pingu"></div>
        <div id="zone-casse"></div>
        <form class="recherche-salle" role="search">
          <label for="filtre-salle">Chercher dans la salle</label>
          <input type="text" id="filtre-salle" placeholder="ex. comète, 2015…" autocomplete="off">
          <button type="submit" class="secondaire">Chercher</button>
        </form>
        <nav aria-label="Plan de la salle"><p class="plan-salle-titre">Plan de la salle</p>
          <ul class="plan-salle">${objs.map((o) => `<li><button type="button" class="lien" data-aller="${o.id}">${o.annee} · ${possede(o.id) || etat.visiteLibre ? echapper(o.nom) : 'souvenir effacé'}</button></li>`).join('')}</ul>
        </nav>
      </div>
      <p class="note accrochage">Accrochage : ${s.accrochage.nom}.</p>
      <div class="grille galerie accrochee salle-${s.id}" id="cartels">${galerie(s, objs)}</div>
      ${finDeSalle(s, objs)}`;
    main.querySelector('#audioguide')?.addEventListener('click', (e) => lireAVoixHaute(texteAudioguide(s, objs), e.currentTarget));
  }
  main.querySelectorAll('[data-acheter]').forEach((b) => b.addEventListener('click', () => acheter(b.dataset.acheter)));
  const zp = main.querySelector('#zone-pingu');
  if (zp) boutonPingu(zp);
  const zc = main.querySelector('#zone-casse');
  if (zc) boutonCasseSite(zc);
  // écouter un cartel (synthèse vocale)
  main.querySelectorAll('[data-ecouter]').forEach((b) => b.addEventListener('click', () => {
    const o = objet(b.dataset.ecouter);
    lireAVoixHaute(`${o.nom}. ${o.annee}. ${o.texte}`, b);
  }));
  // plan de la salle : aller à un cartel
  main.querySelectorAll('[data-aller]').forEach((b) => b.addEventListener('click', () => {
    const c = main.querySelector(`[data-cartel="${b.dataset.aller}"]`);
    c?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    c?.classList.add('repere');
    setTimeout(() => c?.classList.remove('repere'), 1600);
  }));
  // recherche dans la salle : on n'affiche que les cartels qui correspondent
  const form = main.querySelector('.recherche-salle');
  if (form) {
    const filtrer = () => {
      const q = main.querySelector('#filtre-salle').value.trim().toLowerCase();
      let n = 0;
      main.querySelectorAll('[data-cartel]').forEach((c) => { const ok = !q || c.dataset.texte.includes(q); c.hidden = !ok; if (ok) n += 1; });
      annoncer(q ? `${n} cartel${n > 1 ? 's' : ''} trouvé${n > 1 ? 's' : ''}.` : 'Tous les cartels sont affichés.');
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); filtrer(); });
    main.querySelector('#filtre-salle').addEventListener('input', () => { if (!main.querySelector('#filtre-salle').value) filtrer(); });
  }
  if (casser) {
    // l'adresse redevient celle de la salle : sinon chaque achat (qui redessine la page) relançait une partie
    history.replaceState(null, '', `#/salle/${id}`);
    setTimeout(() => { if (zc?.isConnected) lancerCasseSite(); }, 400);
  }
}

function acheter(id) {
  const o = objet(id);
  if (!o || possede(id)) return;
  const prix = o.prix;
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
      const prix = o.prix;
      const deja = possede(o.id);
      const bloque = o.legendaire && !vision2046Ouverte();
      return `<article class="carte etiquette ${deja ? 'vendu' : ''}">
        <span class="etiquette-icone" aria-hidden="true">${symbole(o.icone || '◆')}</span>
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
      <li><strong>Visite guidée</strong> : la Chrono-Poche raconte les souvenirs un par un, de 2006 à 2046.</li>
      <li>Bouton <strong>Écouter</strong> sur les cartels : lecture à voix haute.</li>
      <li>Dans chaque salle : recherche dans les cartels et plan de la salle.</li>
      <li>Tous les jeux se jouent au clavier ; aucun effet ne clignote ; les sons sont désactivés par défaut.</li>
      <li>Les informations ne passent jamais par la couleur seule.</li>
    </ul>
    <h2>Défis relevés</h2>
    <ul>
      <li>n°1 All in sur l'expérience utilisateur (CGI) : le Casino du Temps (frise-roulette, machine à sous, 21) et ses mémoires mystère.</li>
      <li>n°3 Casse-site (Capgemini) : « Casser cette page » dans chaque salle, la balle casse les vrais éléments du site.</li>
      <li>n°6 Ctrl+Alt+Lab (myDiL Lille) : la Chrono-Poche, assistante du plan : une console portable rafistolée avec une IA de poche, dont la télémétrie arrive en direct (jumeau numérique).</li>
      <li>n°11 Dédale emagresal of ze night (Lasergame-Evolution) : les Réserves du musée : un labyrinthe où l'on récupère un souvenir effacé, gardé par des robots de sécurité qu'on évite ou qu'on étourdit au pistolet laser.</li>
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
  arreterCasseSite();
  arreterLecture();
  const main = document.getElementById('contenu');
  const h = location.hash.replace(/^#/, '') || '/';
  const [, a, b, c] = h.split('/');
  let res;
  if (!a) res = pagePlan(main);
  else if (a === 'salle') res = pageSalle(main, b, c === 'casser');
  else if (a === 'visite') res = pageVisite(main);
  else if (a === 'chrono-poche') res = pageJumeau(main);
  else if (a === 'boutique') res = pageBoutique(main);
  else if (a === 'casino') res = pageCasino(main);
  // l'ancien onglet Casse-briques : on envoie vers le Casse-site d'une salle
  else if (a === 'jeu' && b === 'casse-briques') { location.replace('#/salle/cosmos/casser'); return; }
  else if (a === 'reserves') res = pageReserves(main, b);
  else if (a === 'jeu' && b === 'dedale') { location.hash = '#/reserves'; return; }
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
