// Défi n°1 (CGI) — Le Casino du Temps
// Quatre tables au service du musée :
//  I.   la Frise des Inventions : une roulette en forme de frise chronologique (seule source des mémoires mystère)
//  II.  le Pari chronologique : on mise sur ses connaissances (quelle invention est la plus ancienne ? en quelle année ?)
//  III. la Machine à sous des souvenirs : les rouleaux montrent les objets du musée, une salle complète rapporte gros
//  IV.  le 21 de 2046 : un blackjack contre la banque, avec trois joueurs IA qui expliquent leurs décisions (casino-ia.js)
// Le Salon des probabilités montre les vraies chances de chaque jeu. Aucun argent réel : les Chronos sont une monnaie fictive.
import { etat, sauver, depenser, gagner, annoncer, possede } from './state.js';
import { MYSTERES, OBJETS, SALLES, SALLE_2046, nomSalle } from './data.js';
import { echapper, bip, symbole } from './util.js';
import { JOUEURS_IA, total, valeur, nouveauSabot, poidsComptage, NB_JEUX } from './casino-ia.js';

// ---------- I. La Frise des Inventions ----------
// Un tour coûte 10 Chronos. Les 20 cases d'un cycle donnent exactement les probabilités :
// 12 « trou de mémoire » (60 %), 4 « mise rendue » (20 %), 2 « double » (10 %), 1 « ×5 » (5 %), 1 « mémoire mystère » (5 %).
const PRIX_FRISE = 10;
const ISSUES = {
  rien: { nom: 'Trou de mémoire', detail: 'rien', mult: 0 },
  rendu: { nom: 'Mise rendue', detail: '10 Chronos', mult: 1 },
  double: { nom: 'Double', detail: '20 Chronos', mult: 2 },
  x5: { nom: '×5', detail: '50 Chronos', mult: 5 },
  mystere: { nom: 'Mémoire mystère', detail: 'un souvenir rare', mult: 0 },
};
const CYCLE = ['rien', 'rendu', 'rien', 'rien', 'double', 'rien', 'rien', 'rendu', 'rien', 'x5',
  'rien', 'rien', 'rendu', 'rien', 'rien', 'double', 'rien', 'rendu', 'rien', 'mystere'];
const PROBA = Object.fromEntries(Object.keys(ISSUES).map((k) => [k, CYCLE.filter((c) => c === k).length / CYCLE.length]));
const REPETITIONS = 14; // la frise répète le cycle pour pouvoir défiler longtemps
const LARGEUR_CASE = 150;

// ---------- II. Le Pari chronologique ----------
const GAIN_ORDRE = 1.9;   // trouver la plus ancienne des deux
const GAIN_PROCHE = 4;    // l'année à 3 ans près
const GAIN_EXACT = 10;    // l'année exacte
const ECART_PROCHE = 3;
const ANNEE_MIN = 2006, ANNEE_MAX = 2046;
const SOUVENIRS = OBJETS.filter((o) => !o.special);

// ---------- III. La Machine à sous des souvenirs ----------
// Chaque rouleau tire d'abord une salle (pondérée), puis un objet de cette salle au hasard.
const POIDS_SALLES = { numerique: 0.24, vivant: 0.24, cosmos: 0.24, energie: 0.24, vision: 0.04 };
const OBJETS_SALLE = Object.fromEntries(Object.keys(POIDS_SALLES).map((s) => [s, SOUVENIRS.filter((o) => o.salle === s)]));
const GAINS_MACHINE = { jackpot: 50, identiques: 25, salle: 4, paire: 1 };
// retour moyen exact de la machine, calculé à partir des poids (affiché dans le Salon des probabilités)
function retourMachine() {
  let r = 0;
  for (const [s, w] of Object.entries(POIDS_SALLES)) {
    const n = OBJETS_SALLE[s].length;
    const trois = w ** 3;                                // trois objets de la même salle
    const identiques = trois / (n * n);                  // … et c'est trois fois le même objet
    if (s === 'vision') r += trois * GAINS_MACHINE.jackpot;
    else r += identiques * GAINS_MACHINE.identiques + (trois - identiques) * GAINS_MACHINE.salle;
    r += 3 * w * w * (1 - w) * GAINS_MACHINE.paire;      // exactement deux objets de la même salle
  }
  return r;
}

const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
const virgule = (n, d = 2) => n.toFixed(d).replace('.', ',');
const signe = (n) => `${n >= 0 ? '+' : ''}${n}`;

// sélecteur de mise : des jetons ronds pour les montants courants, et un champ pour le reste
function htmlMise(id, valeurDefaut = 5) {
  return `<div class="mise">
    <label for="${id}">Mise</label>
    <div class="jetons" role="group" aria-label="Mises rapides">
      ${[1, 5, 10, 25, 50].map((v) => `<button type="button" class="jeton jeton-${v}" data-cible="${id}" data-valeur="${v}" aria-label="Miser ${v} Chronos">${v}</button>`).join('')}
    </div>
    <input type="number" id="${id}" min="1" step="1" value="${valeurDefaut}" inputmode="numeric"> <span class="unite">Chronos</span>
  </div>`;
}

export function pageCasino(main) {
  const minuteurs = new Set();
  const enSuspens = new Set(); // parties lancées dont le résultat n'est pas encore affiché
  // un verrou par table : on peut jouer au 21 pendant que la frise défile
  const occupe = { roue: false, slots: false, b21: false };

  main.innerHTML = `
  <div class="casino">
    <header class="casino-entete">
      <p class="casino-sur">Sous-sol du musée · salon de jeux</p>
      <h1>Le Casino du Temps</h1>
      <p>On y mise des <strong>Chronos</strong>, jamais d'argent réel. Seule la <strong>Frise des Inventions</strong> peut libérer
      une <strong>mémoire mystère</strong>, avec 1 chance sur 20 à chaque tour.</p>
      <nav class="programme" aria-label="Les tables du salon">
        <button type="button" data-table="table-frise"><span>I</span> La Frise</button>
        <button type="button" data-table="table-pari"><span>II</span> Le Pari chronologique</button>
        <button type="button" data-table="table-machine"><span>III</span> La Machine</button>
        <button type="button" data-table="table-21"><span>IV</span> Le 21</button>
      </nav>
      <p class="casino-reserve">Réserve : <strong id="c-solde">${etat.chronos}</strong> Chronos</p>
    </header>

    <div id="revelation" aria-live="polite"></div>

    <div class="tables">
      <section class="table-jeu table-large" id="table-frise" aria-labelledby="t-roue">
        <p class="table-numero">Table I</p>
        <h2 id="t-roue">La Frise des Inventions</h2>
        <p class="sous-titre">Une roulette en forme de frise chronologique. Un tour : <strong>${PRIX_FRISE} Chronos</strong>.
        60 % rien · 20 % mise rendue · 10 % double · 5 % ×5 · 5 % <strong>une mémoire mystère</strong>, introuvable ailleurs.</p>
        <div class="tapis">
          <div class="frise" id="frise" aria-hidden="true">
            <div class="frise-aiguille"></div>
            <div class="frise-piste" id="piste">
              ${Array.from({ length: REPETITIONS * CYCLE.length }, (_, i) => {
                const id = CYCLE[i % CYCLE.length];
                return `<div class="case-frise ${id}" data-i="${i}"><div><strong>${ISSUES[id].nom}</strong><small>${ISSUES[id].detail}</small></div></div>`;
              }).join('')}
            </div>
          </div>
        </div>
        <form id="f-roue" class="panneau-ligne">
          <button type="submit">Lancer la frise · ${PRIX_FRISE} Chronos</button>
          <p class="resultat" id="r-roue" aria-live="polite"></p>
        </form>
      </section>

      <section class="table-jeu" id="table-pari" aria-labelledby="t-pari">
        <p class="table-numero">Table II</p>
        <h2 id="t-pari">Le Pari chronologique</h2>
        <p class="sous-titre">Le seul jeu du salon où l'on gagne en connaissant l'histoire.</p>
        <div class="pari-modes" role="radiogroup" aria-label="Type de pari">
          <button type="button" role="radio" aria-checked="true" data-mode="ordre">Le plus ancien <small>×${virgule(GAIN_ORDRE, 1)}</small></button>
          <button type="button" role="radio" aria-checked="false" data-mode="annee">L'année <small>±${ECART_PROCHE} ans ×${GAIN_PROCHE} · exacte ×${GAIN_EXACT}</small></button>
        </div>
        <div class="tapis tapis-pari"><div class="pari-duel" id="pari-duel"></div></div>
        <div class="pari-annee" id="pari-annee" hidden>
          <label for="pari-curseur">Votre estimation : <output id="pari-valeur">2026</output></label>
          <input type="range" id="pari-curseur" min="${ANNEE_MIN}" max="${ANNEE_MAX}" value="2026" step="1">
        </div>
        <form id="f-pari" class="panneau">
          ${htmlMise('mise-pari')}
          <button type="submit" id="b-pari">Parier</button>
          <p class="resultat" id="r-pari" aria-live="polite"></p>
        </form>
      </section>

      <section class="table-jeu" id="table-machine" aria-labelledby="t-slots">
        <p class="table-numero">Table III</p>
        <h2 id="t-slots">La Machine à sous des souvenirs</h2>
        <p class="sous-titre">Les rouleaux montrent les objets du musée.</p>
        <div class="tapis tapis-machine"><div class="machine" id="machine" role="img" aria-label="Rouleaux : en attente">
          ${[0, 1, 2].map(() => '<div class="rouleau"><div class="bande"></div></div>').join('')}
        </div><div class="levier" id="levier" aria-hidden="true"><span class="boule"></span></div></div>
        <form id="f-slots" class="panneau">
          ${htmlMise('mise-slots')}
          <button type="submit">Tirer le levier</button>
          <p class="resultat" id="r-slots" aria-live="polite"></p>
          <p class="anecdote" id="anecdote-slots" hidden></p>
        </form>
        <ul class="gains-machine">
          <li><span>3 × le même objet</span> ×${GAINS_MACHINE.identiques}</li>
          <li><span>3 objets d'une même salle</span> ×${GAINS_MACHINE.salle} + anecdote</li>
          <li><span>2 objets d'une même salle</span> mise rendue</li>
          <li><span>3 × Musée de 2046</span> ×${GAINS_MACHINE.jackpot}</li>
        </ul>
      </section>

      <section class="table-jeu table-large" id="table-21" aria-labelledby="t-21">
        <p class="table-numero">Table IV</p>
        <h2 id="t-21">Le 21 de 2046</h2>
        <p class="sous-titre">Trois joueurs IA partagent la table. Chacun joue à sa façon, avec ses propres jetons fictifs, et explique sa décision.</p>
        <div class="tapis tapis-21">
          <div class="banque-zone">
            <p class="main-titre">Banque · <span id="total-banque">—</span></p>
            <div class="main-cartes" id="main-banque"></div>
            <p class="sabot" id="sabot"></p>
          </div>
          <div class="sieges" id="sieges"></div>
        </div>
        <div class="panneau panneau-21">
          ${htmlMise('mise-21')}
          <div class="actions">
            <button type="button" id="b-distribuer">Distribuer</button>
            <button type="button" class="secondaire" id="b-tirer" disabled>Carte</button>
            <button type="button" class="secondaire" id="b-rester" disabled>Je reste</button>
          </div>
          <p class="resultat" id="r-21" aria-live="polite"></p>
        </div>
        <p class="note">Approchez 21 sans dépasser. Contre vous, la banque tire jusqu'à égaler ou dépasser votre total (égalité : mise rendue) ;
        si vous avez déjà sauté, elle tire jusqu'à 17 pour les autres joueurs. Un 21 servi d'emblée paie ×2,5. Deux jeux de cartes dans le sabot.</p>
        <details class="ia-strategies"><summary>Comment jouent les IA ?</summary>
          <ul>${JOUEURS_IA.map((j) => `<li><strong>${symbole(j.embleme)} ${j.nom}</strong> (${j.place === 'avant' ? 'joue avant vous' : 'joue après vous'}) : ${j.devise}</li>`).join('')}</ul>
          <p>R-21 compte les cartes avec la méthode Hi-Lo : chaque petite carte sortie (2 à 6) ajoute 1, chaque grosse carte (10, figure, as) retire 1.
          Il connaît ainsi la composition exacte des cartes qui restent et calcule son risque de dépasser 21.</p>
        </details>
      </section>
    </div>

    <section aria-labelledby="t-coffre" class="coffre">
      <h2 id="t-coffre">Le Coffre des mémoires mystère · <span id="n-mysteres">${etat.mysteres.length}</span> / ${MYSTERES.length}</h2>
      <div class="grille" id="coffre"></div>
    </section>

    <section aria-labelledby="t-proba" class="salon-proba">
      <h2 id="t-proba">Le Salon des probabilités</h2>
      <div id="proba"></div>
    </section>

    <p><label class="bascule"><input type="checkbox" id="sons" ${etat.sons ? 'checked' : ''}> Sons discrets</label></p>
  </div>`;

  const $ = (s) => main.querySelector(s);
  $('#sons').addEventListener('change', (e) => { etat.sons = e.target.checked; sauver(); });
  const majSolde = () => { $('#c-solde').textContent = etat.chronos; };
  // programme des tables : on fait défiler jusqu'à la table (pas de lien #…, le routeur s'en servirait)
  main.querySelectorAll('[data-table]').forEach((b) => b.addEventListener('click', () => {
    const t = main.querySelector(`#${b.dataset.table}`);
    t.scrollIntoView({ behavior: reduit() ? 'auto' : 'smooth', block: 'start' });
    t.querySelector('button:not([disabled]), input')?.focus({ preventScroll: true });
  }));
  // jetons de mise
  main.querySelectorAll('.jeton').forEach((j) => j.addEventListener('click', () => {
    const champ = main.querySelector(`#${j.dataset.cible}`);
    champ.value = j.dataset.valeur;
    j.closest('.jetons').querySelectorAll('.jeton').forEach((x) => x.classList.toggle('choisi', x === j));
  }));

  function prendreMise(champ, sortie) {
    const mise = Math.floor(Number(champ.value));
    if (!Number.isFinite(mise) || mise < 1) { sortie.textContent = 'La mise doit être d\'au moins 1 Chronos.'; return 0; }
    if (!depenser(mise, 'mise au casino')) {
      sortie.innerHTML = `Réserve insuffisante (${etat.chronos} Chronos). <a href="#/jeu/casse-briques">Gagnez des Chronos</a> en jouant.`;
      return 0;
    }
    majSolde();
    return mise;
  }

  // ---------- mémoires mystère ----------
  // libère une mémoire mystère (case « mémoire mystère » de la frise). Renvoie false si le coffre est déjà plein.
  function libererMystere(source) {
    const restantes = MYSTERES.filter((m) => !etat.mysteres.includes(m.id));
    if (!restantes.length) return false;
    const m = restantes[Math.floor(Math.random() * restantes.length)];
    etat.mysteres.push(m.id);
    sauver();
    bip(1200, 0.25);
    $('#revelation').innerHTML = `<div class="revelation">
      <p class="titre">Mémoire mystère libérée · ${echapper(source)}</p>
      <p class="annee">${m.annee}</p>
      <h3>${echapper(m.nom)}</h3>
      <p>${echapper(m.texte)}</p>
      <button type="button" class="secondaire" id="fermer-revelation">Ranger dans le coffre</button>
    </div>`;
    $('#fermer-revelation').addEventListener('click', () => { $('#revelation').innerHTML = ''; });
    annoncer(`Mémoire mystère libérée : ${m.nom}, ${m.annee}.`);
    afficherCoffre();
    return true;
  }

  function afficherCoffre() {
    $('#n-mysteres').textContent = etat.mysteres.length;
    $('#coffre').innerHTML = MYSTERES.map((m) => {
      const ouvert = etat.mysteres.includes(m.id);
      if (ouvert || etat.visiteLibre) {
        return `<article class="carte mystere"><span class="annee">${m.annee}</span><h3>${m.nom}</h3><p>${m.texte}</p>
          ${ouvert ? '' : '<p class="note">Visible grâce à la visite libre</p>'}</article>`;
      }
      return '<article class="carte mystere verrouille"><span class="annee">????</span><h3>Mémoire verrouillée</h3><p>Elle se cache dans la Frise des Inventions.</p></article>';
    }).join('');
  }

  // ======================================================================
  // I. Frise des Inventions
  // ======================================================================
  const frise = $('#frise');
  const piste = $('#piste');
  let position = CYCLE.length + 4; // index de la case sous l'aiguille
  let decalage = 0;                // petit écart pour ne pas toujours s'arrêter pile au centre
  function placer(index, anime) {
    const largeur = frise.clientWidth || 600;
    const x = index * LARGEUR_CASE + LARGEUR_CASE / 2 - largeur / 2 + decalage;
    piste.style.transition = anime ? 'transform 3.2s cubic-bezier(.12, .75, .15, 1)' : 'none';
    piste.style.transform = `translateX(${-x}px)`;
  }
  placer(position, false);
  const auRedimensionnement = () => placer(position, false);
  window.addEventListener('resize', auRedimensionnement);

  $('#f-roue').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (occupe.roue) return;
    const sortie = $('#r-roue');
    if (!depenser(PRIX_FRISE, 'tour de frise')) {
      sortie.innerHTML = `Il faut ${PRIX_FRISE} Chronos pour lancer la frise (vous en avez ${etat.chronos}). <a href="#/jeu/casse-briques">Gagnez des Chronos</a> en jouant.`;
      return;
    }
    majSolde();
    occupe.roue = true;
    const k = Math.floor(Math.random() * CYCLE.length);
    const issue = CYCLE[k];
    piste.querySelectorAll('.gagnante').forEach((c) => c.classList.remove('gagnante'));
    // on revient discrètement au début de la frise (même case, même aspect), puis on la fait défiler
    placer(CYCLE.length + (position % CYCLE.length), false);
    void piste.offsetWidth;
    position = CYCLE.length * (REPETITIONS - 3) + k;
    decalage = Math.round((Math.random() - 0.5) * LARGEUR_CASE * 0.6);
    placer(position, !reduit());
    const caseGagnante = piste.querySelector(`[data-i="${position}"]`);
    sortie.textContent = 'La frise défile…';
    // le résultat est réglé même si on quitte la page pendant que la frise défile
    const resoudre = () => {
      etat.stats.tours += 1;
      etat.stats.sorties[issue] = (etat.stats.sorties[issue] || 0) + 1;
      let gain = PRIX_FRISE * ISSUES[issue].mult;
      if (issue === 'mystere') {
        if (libererMystere('Frise des Inventions')) sortie.textContent = 'Mémoire mystère ! Un souvenir rare rejoint votre coffre.';
        else { gain = PRIX_FRISE * 5; sortie.textContent = `Mémoire mystère… mais votre coffre est déjà plein : ${gain} Chronos à la place.`; }
      } else if (gain) {
        sortie.textContent = `${ISSUES[issue].nom} : vous récupérez ${gain} Chronos.`;
      } else {
        sortie.textContent = 'Trou de mémoire : la frise garde vos 10 Chronos.';
      }
      etat.stats.gains += gain - PRIX_FRISE;
      if (gain) gagner(gain, 'frise des inventions'); else sauver();
      bip(issue === 'mystere' ? 1200 : gain > PRIX_FRISE ? 880 : gain ? 600 : 220, 0.15);
      majSolde();
      afficherProba();
      occupe.roue = false;
    };
    enSuspens.add(resoudre);
    await attendre(reduit() ? 0 : 3300);
    caseGagnante?.classList.add('gagnante');
    if (enSuspens.delete(resoudre)) resoudre();
  });

  // ======================================================================
  // II. Pari chronologique
  // ======================================================================
  const pari = { mode: 'ordre', a: null, b: null, choix: null, revele: false };
  const auHasard = (l) => l[Math.floor(Math.random() * l.length)];
  function nouvelleManche() {
    pari.a = auHasard(SOUVENIRS);
    // deux objets d'années différentes, pas trop éloignées pour que le duel reste intéressant
    const autres = SOUVENIRS.filter((o) => o.annee !== pari.a.annee);
    const proches = autres.filter((o) => Math.abs(o.annee - pari.a.annee) <= 15);
    pari.b = auHasard(proches.length ? proches : autres);
    pari.choix = null; pari.revele = false;
    $('#b-pari').textContent = 'Parier';
    afficherPari();
  }
  function cartePari(o, cle) {
    const etatObjet = possede(o.id) ? 'Exposé dans votre musée' : 'Souvenir à restaurer';
    const choisi = pari.choix === cle;
    const bon = pari.revele && pari.mode === 'ordre' && o.annee === Math.min(pari.a.annee, pari.b.annee);
    return `<button type="button" class="pari-carte salle-${o.salle} ${choisi ? 'choisie' : ''} ${pari.revele ? 'revelee' : ''} ${bon ? 'bonne' : ''}"
        data-choix="${cle}" ${pari.mode === 'annee' || pari.revele ? 'disabled' : ''} aria-pressed="${choisi}">
      <span class="pari-icone" aria-hidden="true">${symbole(o.icone || '◆')}</span>
      <span class="pari-nom">${echapper(o.nom)}</span>
      <span class="pari-salle">${echapper(nomSalle(o.salle))}</span>
      <span class="pari-annee-revelee">${pari.revele ? o.annee : '? ? ? ?'}</span>
      ${pari.revele ? `<span class="pari-etat">${etatObjet}</span>` : pari.mode === 'ordre' ? `<span class="pari-consigne">${choisi ? 'Votre choix' : 'Le plus ancien ?'}</span>` : ''}
    </button>`;
  }
  function afficherPari() {
    const duel = $('#pari-duel');
    duel.classList.toggle('seul', pari.mode === 'annee');
    duel.innerHTML = pari.mode === 'ordre'
      ? `${cartePari(pari.a, 'a')}<span class="pari-ou" aria-hidden="true">ou</span>${cartePari(pari.b, 'b')}`
      : cartePari(pari.a, 'a');
    duel.querySelectorAll('[data-choix]').forEach((c) => c.addEventListener('click', () => { pari.choix = c.dataset.choix; afficherPari(); }));
    $('#pari-annee').hidden = pari.mode !== 'annee' || pari.revele;
  }
  main.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    if (pari.revele) nouvelleManche();
    pari.mode = b.dataset.mode; pari.choix = null;
    main.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    $('#r-pari').textContent = '';
    afficherPari();
  }));
  $('#pari-curseur').addEventListener('input', (e) => { $('#pari-valeur').textContent = e.target.value; });
  $('#f-pari').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const sortie = $('#r-pari');
    if (pari.revele) { nouvelleManche(); sortie.textContent = ''; return; }
    if (pari.mode === 'ordre' && !pari.choix) { sortie.textContent = 'Choisissez d\'abord l\'invention qui vous semble la plus ancienne.'; return; }
    const mise = prendreMise($('#mise-pari'), sortie);
    if (!mise) return;
    let gain = 0, texte;
    if (pari.mode === 'ordre') {
      const choisi = pari[pari.choix], autre = pari[pari.choix === 'a' ? 'b' : 'a'];
      const juste = choisi.annee < autre.annee;
      gain = juste ? Math.round(mise * GAIN_ORDRE) : 0;
      texte = juste ? `Bien vu : ${choisi.annee} avant ${autre.annee}. Vous gagnez ${gain} Chronos.`
        : `Raté : « ${autre.nom} » date de ${autre.annee}, avant ${choisi.annee}.`;
    } else {
      const estimation = Number($('#pari-curseur').value);
      const ecart = Math.abs(estimation - pari.a.annee);
      gain = ecart === 0 ? mise * GAIN_EXACT : ecart <= ECART_PROCHE ? mise * GAIN_PROCHE : 0;
      texte = ecart === 0 ? `Année exacte : ${pari.a.annee} ! Vous gagnez ${gain} Chronos.`
        : ecart <= ECART_PROCHE ? `${pari.a.annee}, à ${ecart} an${ecart > 1 ? 's' : ''} près : vous gagnez ${gain} Chronos.`
        : `C'était ${pari.a.annee} (vous aviez dit ${estimation}, ${ecart} ans d'écart).`;
    }
    pari.revele = true;
    etat.stats.pari.manches += 1;
    etat.stats.pari.gains += gain - mise;
    if (gain) gagner(gain, 'pari chronologique'); else sauver();
    bip(gain > mise ? 880 : gain ? 600 : 220, 0.12);
    sortie.textContent = texte;
    $('#b-pari').textContent = 'Manche suivante';
    afficherPari();
    majSolde();
    afficherProba();
  });
  nouvelleManche();

  // ======================================================================
  // III. Machine à sous des souvenirs
  // ======================================================================
  function objetAuHasard() {
    let r = Math.random();
    for (const [s, w] of Object.entries(POIDS_SALLES)) { r -= w; if (r < 0) return auHasard(OBJETS_SALLE[s]); }
    return auHasard(OBJETS_SALLE.numerique);
  }
  const HAUTEUR_SYMBOLE = 96;
  const htmlSymbole = (o) => `<span class="sym salle-${o.salle}" data-id="${o.id}">${symbole(o.icone || '◆')}</span>`;
  function afficherSymbole(el, o) { el.innerHTML = `<div class="bande">${htmlSymbole(o)}</div>`; }
  const rouleaux = [...main.querySelectorAll('.rouleau')];
  rouleaux.forEach((r) => afficherSymbole(r, objetAuHasard()));
  // animation d'un rouleau : une bande d'objets défile puis s'arrête sur l'objet tiré, avec un léger rebond
  function faireTourner(el, final, duree, nb) {
    const actuel = SOUVENIRS.find((o) => o.id === el.querySelector('.sym')?.dataset.id) || SOUVENIRS[0];
    const suite = [actuel, ...Array.from({ length: nb }, objetAuHasard), final];
    el.innerHTML = `<div class="bande">${suite.map(htmlSymbole).join('')}</div>`;
    const bande = el.firstElementChild;
    bande.style.transform = 'translateY(0)';
    void bande.offsetHeight;
    bande.style.transition = `transform ${duree}ms cubic-bezier(.25, .8, .3, 1.12)`;
    bande.style.transform = `translateY(${-(suite.length - 1) * HAUTEUR_SYMBOLE}px)`;
    el.classList.add('tourne');
    minuteurs.add(setTimeout(() => el.classList.remove('tourne'), duree * 0.75));
  }
  function anecdote(salle) {
    if (salle === 'vision') return SALLE_2046.note;
    const s = SALLES.find((x) => x.id === salle);
    return auHasard(s.saviez);
  }
  $('#f-slots').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (occupe.slots) return;
    const sortie = $('#r-slots');
    const mise = prendreMise($('#mise-slots'), sortie);
    if (!mise) return;
    occupe.slots = true;
    rouleaux.forEach((r) => r.classList.remove('gagnant'));
    $('#anecdote-slots').hidden = true;
    const final = [objetAuHasard(), objetAuHasard(), objetAuHasard()];
    const resoudre = () => {
      rouleaux.forEach((r, i) => afficherSymbole(r, final[i]));
      $('#machine').setAttribute('aria-label', `Rouleaux : ${final.map((o) => o.nom).join(', ')}`);
      const salles = final.map((o) => o.salle);
      const identiques = final.every((o) => o.id === final[0].id);
      const memeSalle = salles.every((s) => s === salles[0]);
      const salleDouble = !memeSalle && salles.find((s, i) => salles.indexOf(s) !== i);
      let gain = 0, texte;
      if (memeSalle && salles[0] === 'vision') { gain = mise * GAINS_MACHINE.jackpot; texte = `JACKPOT 2046 ! Trois fois le musée du futur : ${gain} Chronos`; }
      else if (identiques) { gain = mise * GAINS_MACHINE.identiques; texte = `Trois fois « ${final[0].nom} » : ${gain} Chronos`; }
      else if (memeSalle) { gain = mise * GAINS_MACHINE.salle; texte = `${nomSalle(salles[0])} au complet : ${gain} Chronos`; }
      else if (salleDouble) { gain = mise; texte = `Deux objets de la ${nomSalle(salleDouble)} : mise rendue`; }
      else texte = `${final.map((o) => o.nom).join(' · ')} : perdu`;
      rouleaux.forEach((r, i) => {
        if (memeSalle || salles.filter((s) => s === salles[i]).length > 1) r.classList.add('gagnant');
      });
      if (memeSalle) {
        const a = $('#anecdote-slots');
        a.innerHTML = `<strong>${salles[0] === 'vision' ? 'Le mot du conservateur' : 'Le saviez-vous ?'}</strong> ${echapper(anecdote(salles[0]))}`;
        a.hidden = false;
      }
      const machine = $('#machine');
      machine.classList.remove('victoire', 'jackpot');
      void machine.offsetWidth;
      if (memeSalle) machine.classList.add(salles[0] === 'vision' || identiques ? 'jackpot' : 'victoire');
      etat.stats.slots.tours += 1;
      etat.stats.slots.gains += gain - mise;
      if (gain) gagner(gain, 'machine à sous des souvenirs'); else sauver();
      bip(gain > mise ? 990 : gain ? 600 : 220, 0.12);
      sortie.textContent = `${texte}.`;
      majSolde();
      afficherProba();
      occupe.slots = false;
    };
    enSuspens.add(resoudre);
    sortie.textContent = 'Les rouleaux tournent…';
    if (!reduit()) {
      const levier = $('#levier');
      levier.classList.add('tire');
      minuteurs.add(setTimeout(() => levier.classList.remove('tire'), 350));
      const durees = [1000, 1450, 1900];
      rouleaux.forEach((r, i) => {
        faireTourner(r, final[i], durees[i], 14 + i * 6);
        minuteurs.add(setTimeout(() => bip(500 + i * 120, 0.05), durees[i] * 0.85));
      });
      await attendre(durees[2] + 150);
    }
    if (enSuspens.delete(resoudre)) resoudre();
  });

  // ======================================================================
  // IV. Le 21 de 2046, avec les joueurs IA
  // ======================================================================
  const SIEGES = [JOUEURS_IA[0], { id: 'joueur', nom: 'Vous', embleme: '★' }, JOUEURS_IA[1], JOUEURS_IA[2]];
  const piles = Object.fromEntries(JOUEURS_IA.map((j) => [j.id, 100])); // jetons fictifs des IA (pour la soirée)
  const MISE_IA = 10;
  let sabot = nouveauSabot();
  let compte = 0;          // compte Hi-Lo des cartes visibles
  let partie21 = null;

  function tirer(visible = true) {
    if (!sabot.length) { sabot = nouveauSabot(); compte = 0; }
    const c = sabot.pop();
    if (visible) compte += poidsComptage(c);
    return c;
  }

  function htmlCarte(c, cachee) {
    if (cachee) return '<div class="carte-holo cachee" aria-label="Carte cachée">⧗</div>';
    const rouge = c.couleur === '♥' || c.couleur === '♦';
    return `<div class="carte-holo ${rouge ? 'rouge' : ''}" aria-label="${c.rang} ${({ '♠': 'pique', '♥': 'cœur', '♦': 'carreau', '♣': 'trèfle' })[c.couleur]}"><span>${c.rang}</span><span class="couleur">${c.couleur}</span></div>`;
  }
  function htmlSieges() {
    $('#sieges').innerHTML = SIEGES.map((s) => `<div class="siege ${s.id === 'joueur' ? 'vous' : 'ia'}" data-siege="${s.id}">
      <p class="siege-nom"><span class="embleme" aria-hidden="true">${symbole(s.embleme)}</span> ${s.nom}</p>
      <p class="siege-pile">${s.id === 'joueur' ? '&nbsp;' : `${piles[s.id]} jetons fictifs`}</p>
      <div class="main-cartes"></div>
      <p class="siege-total"></p>
      <p class="parole"></p>
    </div>`).join('');
  }
  const siege = (id) => $(`[data-siege="${id}"]`);
  function dire(id, texte, classe = '') {
    const p = siege(id).querySelector('.parole');
    p.textContent = texte;
    p.className = `parole ${classe}`;
  }
  function afficher21() {
    const p = partie21;
    $('#sabot').textContent = `Sabot : ${sabot.length} cartes · ${NB_JEUX} jeux`;
    if (!p) return;
    $('#main-banque').innerHTML = p.banque.map((c, i) => htmlCarte(c, i === 1 && !p.revele)).join('');
    $('#total-banque').textContent = p.revele ? total(p.banque) : `${valeur(p.banque[0])} + ?`;
    for (const s of SIEGES) {
      const el = siege(s.id);
      el.querySelector('.main-cartes').innerHTML = p.mains[s.id].map((c) => htmlCarte(c)).join('');
      const t = total(p.mains[s.id]);
      el.querySelector('.siege-total').textContent = t > 21 ? `${t} · dépassé` : t;
      el.classList.toggle('actif', p.tour === s.id);
    }
  }
  function boutons21(enJeu) {
    $('#b-distribuer').disabled = enJeu || !!partie21;
    $('#b-tirer').disabled = !enJeu;
    $('#b-rester').disabled = !enJeu;
  }

  // règlement de la main du visiteur (les règles et les gains n'ont pas changé)
  function regler(p, resultat, texte) {
    let gain = 0;
    if (resultat === 'blackjack') gain = Math.floor(p.mise * 2.5);
    else if (resultat === 'gagne') gain = p.mise * 2;
    else if (resultat === 'egalite') gain = p.mise;
    etat.stats.blackjack.mains += 1;
    etat.stats.blackjack.gains += gain - p.mise;
    if (gain) gagner(gain, 'le 21 de 2046'); else sauver();
    bip(gain > p.mise ? 880 : gain ? 600 : 220, 0.12);
    $('#r-21').textContent = texte;
    dire('joueur', texte, gain > p.mise ? 'gagne' : gain ? '' : 'perdu');
    p.humain = 'regle';
    majSolde();
    afficherProba();
  }

  // une décision d'IA ; renvoie true si elle a tiré une carte (et doit donc rejouer)
  function etapeIA(p, j) {
    const main21 = p.mains[j.id];
    if (total(main21) > 21) return false;
    const inconnues = p.revele ? [...sabot] : [...sabot, p.banque[1]];
    const d = j.decider(main21, { visible: p.banque[0], inconnues, compte, jeuxRestants: inconnues.length / 52 });
    dire(j.id, d.raison);
    if (!d.tire) return false;
    main21.push(tirer());
    afficher21();
    if (total(main21) > 21) { dire(j.id, `${d.raison} … ${total(main21)} : dépassé !`, 'perdu'); return false; }
    return true;
  }
  // une IA joue toute sa main, avec un temps de lecture entre deux décisions ; s'arrête si la partie a été réglée entre-temps
  async function jouerIA(p, j) {
    p.tour = j.id; afficher21();
    for (;;) {
      await attendre(reduit() ? 0 : 1100);
      if (partie21 !== p) return false;
      if (!etapeIA(p, j)) break;
    }
    await attendre(reduit() ? 0 : 700);
    return partie21 === p;
  }

  const cibleBanque = (p) => (p.humain === 'reste' ? total(p.mains.joueur) : 17);
  function reveler(p) { if (!p.revele) { p.revele = true; compte += poidsComptage(p.banque[1]); } }

  function conclure(p) {
    p.tour = null;
    const tb = total(p.banque);
    if (p.humain === 'reste') {
      const tj = total(p.mains.joueur);
      if (tb > 21) regler(p, 'gagne', `La banque saute à ${tb} : vous gagnez !`);
      else if (tj > tb) regler(p, 'gagne', `${tj} contre ${tb} : vous gagnez !`);
      else if (tj === tb) regler(p, 'egalite', `${tj} partout : égalité, mise rendue.`);
      else regler(p, 'perdu', `${tj} contre ${tb} : la banque gagne.`);
    }
    // les IA : comparaison classique avec la banque, sur leurs jetons fictifs
    for (const j of JOUEURS_IA) {
      const t = total(p.mains[j.id]);
      const issue = t > 21 ? -1 : tb > 21 || t > tb ? 1 : t === tb ? 0 : -1;
      piles[j.id] += issue * MISE_IA;
      const bilan = issue > 0 ? `gagne ${MISE_IA} jetons` : issue < 0 ? `perd ${MISE_IA} jetons` : 'égalité';
      const el = siege(j.id).querySelector('.parole');
      el.textContent = `${t > 21 ? `${t}, dépassé` : `${t} contre ${tb}`} : ${bilan}.`;
      el.className = `parole ${issue > 0 ? 'gagne' : issue < 0 ? 'perdu' : ''}`;
      siege(j.id).querySelector('.siege-pile').textContent = `${piles[j.id]} jetons fictifs`;
    }
    afficher21();
    partie21 = null;
    occupe.b21 = false;
    boutons21(false);
    $('#b-distribuer').focus({ preventScroll: true });
  }

  // après le visiteur : les IA suivantes jouent, puis la banque retourne sa carte et tire
  async function suite(p) {
    for (const j of JOUEURS_IA.filter((x) => x.place === 'apres')) { if (!(await jouerIA(p, j))) return; }
    p.tour = 'banque';
    reveler(p); afficher21();
    while (total(p.banque) < 21 && total(p.banque) < cibleBanque(p)) {
      await attendre(reduit() ? 0 : 600);
      if (partie21 !== p) return;
      p.banque.push(tirer()); afficher21();
    }
    await attendre(reduit() ? 0 : 400);
    if (partie21 === p) conclure(p);
  }

  $('#b-distribuer').addEventListener('click', async () => {
    if (occupe.b21) return;
    const mise = prendreMise($('#mise-21'), $('#r-21'));
    if (!mise) return;
    occupe.b21 = true;
    if (sabot.length < 30) { sabot = nouveauSabot(); compte = 0; annoncer('Le croupier remélange le sabot.'); }
    const mains = Object.fromEntries(SIEGES.map((s) => [s.id, []]));
    const banque = [];
    for (let tourDonne = 0; tourDonne < 2; tourDonne++) {
      for (const s of SIEGES) mains[s.id].push(tirer());
      banque.push(tirer(tourDonne === 0)); // la deuxième carte de la banque est cachée
    }
    const p = { mise, mains, banque, revele: false, humain: 'en-jeu', tour: null };
    partie21 = p;
    htmlSieges();
    SIEGES.forEach((s) => dire(s.id, ''));
    afficher21();
    boutons21(false);
    $('#r-21').textContent = '';
    const tj = total(mains.joueur);
    if (tj === 21) {
      // 21 servi d'emblée : la main est réglée tout de suite, comme avant (la banque le vérifie avec sa carte cachée)
      const tb = total(banque);
      regler(p, tb === 21 ? 'egalite' : 'blackjack', tb === 21 ? 'Deux 21 servis : égalité, mise rendue.' : '21 servi d\'emblée ! Vous gagnez ×2,5.');
    }
    if (!(await jouerIA(p, JOUEURS_IA[0]))) return; // la Voyageuse joue avant vous
    if (p.humain === 'regle') { suite(p); return; }
    p.tour = 'joueur'; afficher21();
    dire('joueur', 'À vous : carte ou je reste ?');
    $('#r-21').textContent = 'À vous : carte ou je reste ?';
    boutons21(true);
    $('#b-tirer').focus({ preventScroll: true });
  });
  $('#b-tirer').addEventListener('click', () => {
    const p = partie21;
    if (!p || p.tour !== 'joueur') return;
    p.mains.joueur.push(tirer());
    afficher21();
    const t = total(p.mains.joueur);
    if (t > 21) { boutons21(false); regler(p, 'perdu', `${t} : vous dépassez 21, la banque gagne.`); suite(p); }
    else if (t === 21) $('#b-rester').focus();
  });
  $('#b-rester').addEventListener('click', () => {
    const p = partie21;
    if (!p || p.tour !== 'joueur') return;
    p.humain = 'reste';
    boutons21(false);
    dire('joueur', `Je reste à ${total(p.mains.joueur)}.`);
    suite(p);
  });
  htmlSieges();
  afficher21();

  // ======================================================================
  // Salon des probabilités
  // ======================================================================
  function afficherProba() {
    const s = etat.stats;
    const n = s.tours;
    const retourFrise = Object.entries(ISSUES).reduce((a, [k, v]) => a + PROBA[k] * v.mult, 0);
    const pAuMoinsUne = Math.round((1 - (1 - PROBA.mystere) ** 10) * 100);
    const auHasardAnnee = (1 / (ANNEE_MAX - ANNEE_MIN + 1)) * GAIN_EXACT + ((2 * ECART_PROCHE) / (ANNEE_MAX - ANNEE_MIN + 1)) * GAIN_PROCHE;
    $('#proba').innerHTML = `
      <p>Au casino, la banque gagne toujours sur la durée. Voici combien chaque jeu vous rend, en moyenne, pour 1 Chronos misé :</p>
      <table>
        <caption class="sr-only">Retour moyen de chaque jeu</caption>
        <thead><tr><th>Table</th><th>Pourquoi</th><th class="nombre">Retour moyen</th><th class="nombre">Votre bilan</th></tr></thead>
        <tbody>
          <tr><td>I. Frise des Inventions</td><td>60 % de trous de mémoire ; en échange, c'est le seul jeu qui donne des mémoires mystère</td><td class="nombre">${virgule(retourFrise)} + mystère</td><td class="nombre">${signe(s.gains)} (${n} tours)</td></tr>
          <tr><td>II. Pari chronologique</td><td>Le seul jeu qui dépend de vous. Au hasard : ${virgule(GAIN_ORDRE / 2)} pour le plus ancien, ${virgule(auHasardAnnee)} pour l'année. Si vous connaissez le musée, vous battez la banque.</td><td class="nombre">dépend de vous</td><td class="nombre">${signe(s.pari.gains)} (${s.pari.manches} manches)</td></tr>
          <tr><td>III. Machine des souvenirs</td><td>Chaque rouleau tire une salle (24 % chacune, 4 % pour Vision 2046), puis un objet de la salle</td><td class="nombre">${virgule(retourMachine())}</td><td class="nombre">${signe(s.slots.gains)} (${s.slots.tours} tirages)</td></tr>
          <tr><td>IV. Le 21 de 2046</td><td>La banque tire jusqu'à vous égaler ou vous dépasser : vous ne gagnez que si elle saute au-delà de 21. Les IA jouent avec leurs propres jetons : elles ne changent pas vos chances.</td><td class="nombre">≈ 0,90</td><td class="nombre">${signe(s.blackjack.gains)} (${s.blackjack.mains} mains)</td></tr>
        </tbody>
      </table>
      <p><strong>Mémoires mystère :</strong> 1 chance sur 20 par tour de frise (5 %). En 10 tours, vous avez environ ${pAuMoinsUne} % de chances d'en libérer au moins une ;
      il faut 20 tours en moyenne (200 Chronos) pour la première.</p>
      <details><summary>Sorties de la frise : théorie et observations</summary>
        <table><thead><tr><th>Case</th><th class="nombre">Probabilité</th><th class="nombre">Sorties observées</th></tr></thead>
        <tbody>${Object.entries(ISSUES).map(([k, v]) => { const c = s.sorties[k] || 0; return `<tr><td>${v.nom}</td><td class="nombre">${Math.round(PROBA[k] * 100)} %</td><td class="nombre">${c}${n ? ` (${Math.round((c / n) * 100)} %)` : ''}</td></tr>`; }).join('')}</tbody></table>
        <p>${n >= 50 ? 'Plus vous jouez, plus les sorties se rapprochent des probabilités : c\'est la loi des grands nombres.' : 'Jouez plus de tours pour voir les fréquences se rapprocher des probabilités.'}</p>
      </details>`;
  }

  afficherCoffre();
  afficherProba();
  return () => {
    minuteurs.forEach((m) => { clearInterval(m); clearTimeout(m); });
    window.removeEventListener('resize', auRedimensionnement);
    // on quitte la page : les parties en cours sont réglées tout de suite (la mise n'est jamais perdue sans résultat)
    for (const resoudre of [...enSuspens]) { enSuspens.delete(resoudre); resoudre(); }
    const p = partie21;
    if (p) {
      if (p.humain === 'reste') {
        // le visiteur était resté : les IA et la banque finissent instantanément, la main est réglée normalement
        for (const j of JOUEURS_IA.filter((x) => x.place === 'apres')) while (etapeIA(p, j));
        reveler(p);
        while (total(p.banque) < 21 && total(p.banque) < cibleBanque(p)) p.banque.push(tirer());
        conclure(p);
      } else if (p.humain === 'en-jeu') {
        // main de 21 abandonnée avant d'avoir décidé : la moitié de la mise est rendue, comme un « abandon » au blackjack
        const rendu = Math.floor(p.mise / 2);
        etat.stats.blackjack.mains += 1;
        etat.stats.blackjack.gains += rendu - p.mise;
        if (rendu) gagner(rendu, 'main de 21 abandonnée');
        sauver();
      }
      partie21 = null;
    }
  };
}
