// Visite guidée : la Chrono-Poche emmène le visiteur de 2006 à 2046, un souvenir à la fois.
// (Le sujet national cite les « visites guidées » parmi les formes possibles du musée.)
// Les souvenirs restaurés sont racontés en entier. Une fois la Chrono-Poche débloquée (ou en visite libre),
// elle se souvient de tout ; sinon, les souvenirs effacés restent flous, avec un lien pour aller les chercher.
import { etat, possede } from './state.js';
import { OBJETS, nomSalle } from './data.js';
import { echapper, symbole, badgeObjet, lireAVoixHaute, arreterLecture, voixDisponible } from './util.js';

// lecture automatique : sans voix, 9 s par souvenir ; avec la voix, on passe à la suite quand elle a fini de lire
const DUREE_ETAPE = 9000;
const PAUSE_APRES_VOIX = 1200;

export function pageVisite(main) {
  const etapes = OBJETS.filter((o) => !o.special).sort((a, b) => a.annee - b.annee || a.nom.localeCompare(b.nom));
  const sesouvient = () => possede('chrono-poche') || etat.visiteLibre;
  let i = 0, auto = false, minuteur = null;

  main.innerHTML = `
    <header class="salle-entete visite-entete">
      <span class="salle-icone" aria-hidden="true">${symbole('▤')}</span>
      <div><p class="surtitre">Avec la Chrono-Poche · ${etapes.length} étapes</p><h1>Visite guidée, de 2006 à 2046</h1>
      <p>Un souvenir à la fois, dans l'ordre du temps. Flèches ← → pour avancer, ou lecture automatique.</p></div>
    </header>
    <ol class="visite-frise" id="frise-visite" aria-label="Étapes de la visite"></ol>
    <div class="visite-scene" id="scene"></div>
    <div class="actions visite-actions">
      <button type="button" class="secondaire" id="v-prec">← Précédent</button>
      <button type="button" id="v-suiv">Suivant →</button>
      <button type="button" class="secondaire" id="v-auto" aria-pressed="false">Lecture automatique</button>
      ${voixDisponible() ? '<button type="button" class="secondaire" id="v-ecouter">Écouter</button>' : ''}
    </div>`;

  const frise = main.querySelector('#frise-visite');
  frise.innerHTML = etapes.map((o, k) => `<li><button type="button" class="lien" data-etape="${k}" aria-label="Étape ${k + 1} : ${o.annee}">${o.annee}</button></li>`).join('');
  frise.querySelectorAll('[data-etape]').forEach((b) => b.addEventListener('click', () => aller(Number(b.dataset.etape))));

  function commentaire(o, k) {
    const avant = etapes[k - 1];
    let debut = k === 0 ? 'Bienvenue ! Je vous emmène de 2006 à 2046, un souvenir à la fois. ' : '';
    if (avant) debut += avant.annee === o.annee ? 'La même année, ' : `Avançons de ${o.annee - avant.annee} an${o.annee - avant.annee > 1 ? 's' : ''}. `;
    const ou = `Nous sommes en ${o.annee}, ${o.salle === 'vision' ? 'dans la dernière salle' : `dans la ${nomSalle(o.salle)}`}.`;
    if (possede(o.id) || sesouvient()) {
      const verif = o.legendaire ? 'C\'est la raison d\'être de ce musée.'
        : o.futur ? 'Ce souvenir vient de mon futur : chez vous, il n\'existe pas encore.' : 'Celui-là, vous pouvez le vérifier : il a vraiment eu lieu.';
      return `${debut}${ou} ${o.texte} ${verif}`;
    }
    return `${debut}${ou} Ici, ma mémoire est floue… Ce souvenir s'est effacé. Restaurez-le à la boutique, ou allez le chercher dans les réserves.`;
  }

  function afficher() {
    const o = etapes[i];
    const connu = possede(o.id) || sesouvient();
    const texte = commentaire(o, i);
    main.querySelector('#scene').innerHTML = `
      <article class="carte cartel ${connu ? 'expose' : 'efface'} salle-${o.salle}">
        <div class="vitrine" aria-hidden="true">${connu ? `<span class="lumiere"></span><span class="objet-icone">${symbole(o.icone || '◆')}</span>` : '<span class="objet-icone">?</span><span class="toile"></span>'}<span class="socle"></span></div>
        <span class="annee">${o.annee} · ${echapper(nomSalle(o.salle))}</span>
        <h3>${connu ? echapper(o.nom) : 'Souvenir effacé'}</h3>
        ${connu ? badgeObjet(o) : ''}
        ${connu ? '' : `<div class="actions">${o.legendaire ? '' : `<a class="bouton secondaire" href="#/reserves/${o.id}">Le chercher dans les réserves</a> `}<a class="bouton secondaire" href="#/boutique">Boutique</a></div>`}
      </article>
      <aside class="visite-guide">
        <p class="visite-guide-nom"><span aria-hidden="true">${symbole('▤')}</span> La Chrono-Poche raconte</p>
        <p class="bulle" id="bulle" aria-live="polite">${echapper(texte)}</p>
        <p class="note">Étape ${i + 1} sur ${etapes.length}</p>
      </aside>`;
    frise.querySelectorAll('[data-etape]').forEach((b, k) => {
      b.classList.toggle('active', k === i);
      b.classList.toggle('connue', possede(etapes[k].id) || sesouvient());
      if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    main.querySelector('#v-prec').disabled = i === 0;
    main.querySelector('#v-suiv').textContent = i === etapes.length - 1 ? 'Fin de la visite' : 'Suivant →';
    const ecouter = main.querySelector('#v-ecouter');
    if (ecouter) { ecouter.textContent = 'Écouter'; delete ecouter.dataset.libelle; }
    if (auto) programmerSuite(texte);
  }

  // étape suivante en lecture automatique : après la voix (avec un délai de secours si elle ne finit jamais), sinon après 9 s
  function programmerSuite(texte) {
    clearTimeout(minuteur);
    const suivante = () => { clearTimeout(minuteur); if (auto) minuteur = setTimeout(() => aller(i + 1), PAUSE_APRES_VOIX); };
    if (voixDisponible()) {
      lireAVoixHaute(texte, null, suivante);
      minuteur = setTimeout(() => aller(i + 1), Math.max(DUREE_ETAPE, texte.length * 110));
    } else minuteur = setTimeout(() => aller(i + 1), DUREE_ETAPE);
  }

  function aller(k) {
    arreterLecture();
    if (k >= etapes.length) { arreterAuto(); main.querySelector('#bulle').textContent = 'Fin de la visite. Merci d\'avoir voyagé avec moi ! Le musée vous attend pour restaurer les souvenirs qui manquent.'; return; }
    i = Math.max(0, k);
    afficher();
  }
  function arreterAuto() {
    clearTimeout(minuteur); auto = false;
    const b = main.querySelector('#v-auto');
    if (b) { b.textContent = 'Lecture automatique'; b.setAttribute('aria-pressed', 'false'); }
  }

  main.querySelector('#v-prec').addEventListener('click', () => aller(i - 1));
  main.querySelector('#v-suiv').addEventListener('click', () => aller(i + 1));
  main.querySelector('#v-auto').addEventListener('click', (e) => {
    if (auto) { arreterAuto(); arreterLecture(); return; }
    e.currentTarget.textContent = 'Pause';
    e.currentTarget.setAttribute('aria-pressed', 'true');
    auto = true;
    afficher();
  });
  main.querySelector('#v-ecouter')?.addEventListener('click', (e) => lireAVoixHaute(main.querySelector('#bulle').textContent, e.currentTarget));
  const clavier = (e) => {
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (e.key === 'ArrowRight') aller(i + 1);
    if (e.key === 'ArrowLeft') aller(i - 1);
  };
  document.addEventListener('keydown', clavier);
  afficher();

  return () => { auto = false; clearTimeout(minuteur); arreterLecture(); document.removeEventListener('keydown', clavier); };
}
