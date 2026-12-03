// Défi n°1 (CGI) — Le Casino du Temps
// Trois jeux de casino au service du musée :
//  - la Frise des Inventions : une roulette en forme de frise chronologique, on mise sur une époque
//  - la Machine à sous quantique : trois rouleaux de symboles du futur
//  - le 21 de 2046 : un blackjack simplifié contre la banque
// Chaque partie a une petite chance (1 sur 25) de libérer une mémoire mystère, introuvable ailleurs.
// Le Salon des probabilités montre les vraies chances de chaque jeu.
// Aucun argent réel : les Chronos sont une monnaie fictive.
import { etat, sauver, depenser, gagner, annoncer } from './state.js';
import { MYSTERES } from './data.js';
import { echapper, bip } from './util.js';

// La Frise des Inventions : un tour coûte 10 Chronos. Les 20 cases d'un cycle donnent exactement les probabilités :
// 12 « trou de mémoire » (60 %), 4 « mise rendue » (20 %), 2 « double » (10 %), 1 « ×5 » (5 %), 1 « mémoire mystère » (5 %).
// C'est le SEUL jeu qui libère des mémoires mystère.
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
const REPETITIONS = 14; // la frise répète les 5 cases pour pouvoir défiler longtemps
const LARGEUR_CASE = 150;
const SYMBOLES = [
  { id: 'atome', s: '⚛', nom: 'Atome', poids: 5 },
  { id: 'etoile', s: '✦', nom: 'Étoile', poids: 5 },
  { id: 'soleil', s: '☀', nom: 'Soleil', poids: 5 },
  { id: 'sablier', s: '⧗', nom: 'Sablier', poids: 4 },
  { id: 'orbite', s: '◎', nom: 'Orbite', poids: 4 },
  { id: '2046', s: '2046', nom: '2046', poids: 1 },
];
const POIDS_TOTAL = SYMBOLES.reduce((a, s) => a + s.poids, 0);
const COULEURS = ['♠', '♥', '♦', '♣'];
const RANGS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];

const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));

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
      <p>On y mise des <strong>Chronos</strong>, jamais d'argent réel. Les tables cachent aussi des <strong>mémoires mystère</strong> :
      seule la <strong>Frise des Inventions</strong> peut en libérer une, avec 1 chance sur 20 à chaque tour.</p>
      <p class="casino-reserve">Réserve : <strong id="c-solde">${etat.chronos}</strong> Chronos</p>
    </header>

    <div id="revelation" aria-live="polite"></div>

    <div class="tables">
      <section class="table-jeu table-large" aria-labelledby="t-roue">
        <h2 id="t-roue">La Frise des Inventions</h2>
        <p class="note">Une roulette en forme de frise chronologique : un tour coûte <strong>${PRIX_FRISE} Chronos</strong>, la frise défile et s'arrête sous l'aiguille.
        60 % : trou de mémoire (rien) · 20 % : mise rendue · 10 % : double · 5 % : ×5 · 5 % : <strong>une mémoire mystère</strong>, que l'on ne trouve nulle part ailleurs.</p>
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
        <form id="f-roue" class="panneau panneau-ligne">
          <button type="submit">Lancer la frise · ${PRIX_FRISE} Chronos</button>
          <p class="resultat" id="r-roue" aria-live="polite"></p>
        </form>
      </section>

      <section class="table-jeu" aria-labelledby="t-slots">
        <h2 id="t-slots">Machine à sous quantique</h2>
        <div class="tapis tapis-machine"><div class="machine" id="machine" role="img" aria-label="Rouleaux : en attente">
          <div class="rouleau"><div class="bande"><span class="sym">⚛</span></div></div><div class="rouleau"><div class="bande"><span class="sym">✦</span></div></div><div class="rouleau"><div class="bande"><span class="sym">☀</span></div></div>
        </div><div class="levier" id="levier" aria-hidden="true"><span class="boule"></span></div></div>
        <form id="f-slots" class="panneau">
          <label>Mise (Chronos) <input type="number" id="mise-slots" min="1" step="1" value="5" inputmode="numeric"></label>
          <button type="submit">Tirer le levier</button>
          <p class="resultat" id="r-slots" aria-live="polite"></p>
        </form>
        <p class="note">3 symboles identiques : ×8 · deux identiques : mise rendue · trois <strong>2046</strong> : ×50.</p>
      </section>

      <section class="table-jeu" aria-labelledby="t-21">
        <h2 id="t-21">Le 21 de 2046</h2>
        <div class="tapis">
          <p class="main-titre">Banque · <span id="total-banque">—</span></p>
          <div class="main-cartes" id="main-banque"></div>
          <p class="main-titre">Vous · <span id="total-joueur">—</span></p>
          <div class="main-cartes" id="main-joueur"></div>
        </div>
        <div class="panneau">
          <label>Mise (Chronos) <input type="number" id="mise-21" min="1" step="1" value="5" inputmode="numeric"></label>
          <div class="actions">
            <button type="button" id="b-distribuer">Distribuer</button>
            <button type="button" class="secondaire" id="b-tirer" disabled>Carte</button>
            <button type="button" class="secondaire" id="b-rester" disabled>Je reste</button>
          </div>
          <p class="resultat" id="r-21" aria-live="polite"></p>
        </div>
        <p class="note">Approchez 21 sans dépasser. La banque tire des cartes jusqu'à égaler ou dépasser votre total, ou jusqu'à sauter au-delà de 21. Si elle vous égale, c'est une égalité (mise rendue). Un 21 servi d'emblée paie ×2,5.</p>
      </section>
    </div>

    <section aria-labelledby="t-coffre" class="coffre">
      <h2 id="t-coffre">Le Coffre des mémoires mystère · <span id="n-mysteres">${etat.mysteres.length}</span> / ${MYSTERES.length}</h2>
      <div class="grille" id="coffre"></div>
    </section>

    <section aria-labelledby="t-proba">
      <h2 id="t-proba">Le Salon des probabilités</h2>
      <div id="proba"></div>
    </section>

    <p><label class="bascule"><input type="checkbox" id="sons" ${etat.sons ? 'checked' : ''}> Sons discrets</label></p>
  </div>`;

  const $ = (s) => main.querySelector(s);
  $('#sons').addEventListener('change', (e) => { etat.sons = e.target.checked; sauver(); });
  const majSolde = () => { $('#c-solde').textContent = etat.chronos; };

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

  // ---------- Frise des Inventions ----------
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

  // ---------- Machine à sous quantique ----------
  function symboleAuHasard() {
    let r = Math.random() * POIDS_TOTAL;
    for (const s of SYMBOLES) { r -= s.poids; if (r < 0) return s; }
    return SYMBOLES[0];
  }
  const HAUTEUR_SYMBOLE = 96;
  const htmlSymbole = (s) => `<span class="sym ${s.id === '2046' ? 'petit' : ''}">${s.s}</span>`;
  function afficherSymbole(el, s) {
    el.innerHTML = `<div class="bande">${htmlSymbole(s)}</div>`;
  }
  // animation d'un rouleau : une bande de symboles défile puis s'arrête sur le symbole tiré, avec un léger rebond
  function faireTourner(el, final, duree, nbSymboles) {
    const actuel = SYMBOLES.find((x) => x.s === el.querySelector('.sym')?.textContent) || SYMBOLES[0];
    const suite = [actuel, ...Array.from({ length: nbSymboles }, () => SYMBOLES[Math.floor(Math.random() * SYMBOLES.length)]), final];
    el.innerHTML = `<div class="bande">${suite.map(htmlSymbole).join('')}</div>`;
    const bande = el.firstElementChild;
    bande.style.transform = 'translateY(0)';
    void bande.offsetHeight;
    bande.style.transition = `transform ${duree}ms cubic-bezier(.25, .8, .3, 1.12)`;
    bande.style.transform = `translateY(${-(suite.length - 1) * HAUTEUR_SYMBOLE}px)`;
    el.classList.add('tourne');
    minuteurs.add(setTimeout(() => el.classList.remove('tourne'), duree * 0.75));
  }
  $('#f-slots').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (occupe.slots) return;
    const sortie = $('#r-slots');
    const mise = prendreMise($('#mise-slots'), sortie);
    if (!mise) return;
    occupe.slots = true;
    const rouleaux = [...main.querySelectorAll('.rouleau')];
    rouleaux.forEach((r) => r.classList.remove('gagnant'));
    const final = [symboleAuHasard(), symboleAuHasard(), symboleAuHasard()];
    const resoudre = () => {
      rouleaux.forEach((r, i) => afficherSymbole(r, final[i]));
      $('#machine').setAttribute('aria-label', `Rouleaux : ${final.map((s) => s.nom).join(', ')}`);

      const ids = final.map((s) => s.id);
      const trois = ids[0] === ids[1] && ids[1] === ids[2];
      const deux = !trois && (ids[0] === ids[1] || ids[1] === ids[2] || ids[0] === ids[2]);
      let gain = 0, texte;
      if (trois && ids[0] === '2046') { gain = mise * 50; texte = `JACKPOT 2046 ! ${gain} Chronos`; }
      else if (trois) { gain = mise * 8; texte = `Trois ${final[0].nom} : ${gain} Chronos`; }
      else if (deux) { gain = mise; texte = 'Une paire : mise rendue'; }
      else texte = `${final.map((s) => s.nom).join(' · ')} : perdu`;
      if (trois || deux) {
        rouleaux.forEach((r, i) => { if (ids.filter((x) => x === ids[i]).length > 1) r.classList.add('gagnant'); });
      }
      const machine = $('#machine');
      machine.classList.remove('victoire', 'jackpot');
      void machine.offsetWidth;
      if (trois) machine.classList.add(ids[0] === '2046' ? 'jackpot' : 'victoire');
      etat.stats.slots.tours += 1;
      etat.stats.slots.gains += gain - mise;
      if (gain) gagner(gain, 'machine à sous quantique');
      bip(gain > mise ? 990 : gain ? 600 : 220, 0.12);
      sortie.textContent = texte + '.';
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

  // ---------- Le 21 de 2046 ----------
  let partie21 = null;
  const tirerCarte = () => ({ rang: RANGS[Math.floor(Math.random() * 13)], couleur: COULEURS[Math.floor(Math.random() * 4)] });
  const valeur = (c) => (c.rang === 'A' ? 11 : ['V', 'D', 'R'].includes(c.rang) ? 10 : Number(c.rang));
  function total(main21) {
    let t = main21.reduce((a, c) => a + valeur(c), 0);
    let as = main21.filter((c) => c.rang === 'A').length;
    while (t > 21 && as) { t -= 10; as -= 1; }
    return t;
  }
  function htmlCarte(c, cachee) {
    if (cachee) return '<div class="carte-holo cachee" aria-label="Carte cachée">⧗</div>';
    const rouge = c.couleur === '♥' || c.couleur === '♦';
    return `<div class="carte-holo ${rouge ? 'rouge' : ''}" aria-label="${c.rang} ${({ '♠': 'pique', '♥': 'cœur', '♦': 'carreau', '♣': 'trèfle' })[c.couleur]}"><span>${c.rang}</span><span class="couleur">${c.couleur}</span></div>`;
  }
  function afficher21(revele) {
    const p = partie21;
    $('#main-joueur').innerHTML = p.joueur.map((c) => htmlCarte(c)).join('');
    $('#main-banque').innerHTML = p.banque.map((c, i) => htmlCarte(c, i === 1 && !revele)).join('');
    $('#total-joueur').textContent = total(p.joueur);
    $('#total-banque').textContent = revele ? total(p.banque) : `${valeur(p.banque[0])} + ?`;
  }
  function boutons21(enJeu) {
    $('#b-distribuer').disabled = enJeu;
    $('#b-tirer').disabled = !enJeu;
    $('#b-rester').disabled = !enJeu;
  }
  function finir21(resultat, texte) {
    const p = partie21;
    afficher21(true);
    boutons21(false);
    let gain = 0;
    if (resultat === 'blackjack') gain = Math.floor(p.mise * 2.5);
    else if (resultat === 'gagne') gain = p.mise * 2;
    else if (resultat === 'egalite') gain = p.mise;
    etat.stats.blackjack.mains += 1;
    etat.stats.blackjack.gains += gain - p.mise;
    if (gain) gagner(gain, 'le 21 de 2046');
    bip(gain > p.mise ? 880 : gain ? 600 : 220, 0.12);
    $('#r-21').textContent = texte;
    majSolde();
    sauver();
    afficherProba();
    partie21 = null;
    occupe.b21 = false;
  }
  $('#b-distribuer').addEventListener('click', () => {
    if (occupe.b21) return;
    const mise = prendreMise($('#mise-21'), $('#r-21'));
    if (!mise) return;
    occupe.b21 = true;
    partie21 = { mise, joueur: [tirerCarte(), tirerCarte()], banque: [tirerCarte(), tirerCarte()] };
    afficher21(false);
    boutons21(true);
    $('#r-21').textContent = 'Carte ou je reste ?';
    const tj = total(partie21.joueur), tb = total(partie21.banque);
    if (tj === 21) finir21(tb === 21 ? 'egalite' : 'blackjack', tb === 21 ? 'Deux 21 servis : égalité, mise rendue.' : '21 servi d\'emblée ! Vous gagnez ×2,5.');
    else $('#b-tirer').focus();
  });
  $('#b-tirer').addEventListener('click', () => {
    if (!partie21) return;
    partie21.joueur.push(tirerCarte());
    afficher21(false);
    const t = total(partie21.joueur);
    if (t > 21) finir21('perdu', `${t} : vous dépassez 21, la banque gagne.`);
    else if (t === 21) $('#b-rester').focus();
  });
  $('#b-rester').addEventListener('click', async () => {
    if (!partie21) return;
    boutons21(false);
    afficher21(true);
    // la banque tire tant qu'elle est en dessous du joueur : elle s'arrête dès qu'elle l'égale (égalité), le dépasse, ou dépasse 21
    while (total(partie21.banque) < 21 && total(partie21.banque) < total(partie21.joueur)) {
      await attendre(reduit() ? 0 : 500);
      partie21.banque.push(tirerCarte());
      afficher21(true);
    }
    const tj = total(partie21.joueur), tb = total(partie21.banque);
    if (tb > 21) finir21('gagne', `La banque saute à ${tb} : vous gagnez !`);
    else if (tj > tb) finir21('gagne', `${tj} contre ${tb} : vous gagnez !`);
    else if (tj === tb) finir21('egalite', `${tj} partout : égalité, mise rendue.`);
    else finir21('perdu', `${tj} contre ${tb} : la banque gagne.`);
  });

  // ---------- Salon des probabilités ----------
  function afficherProba() {
    const s = etat.stats;
    const n = s.tours;
    const retourFrise = Object.entries(ISSUES).reduce((a, [k, v]) => a + PROBA[k] * v.mult, 0);
    const pAuMoinsUne = Math.round((1 - (1 - PROBA.mystere) ** 10) * 100);
    $('#proba').innerHTML = `
      <p>Au casino, la banque gagne toujours sur la durée. Voici combien chaque jeu vous rend, en moyenne, pour 1 Chronos misé :</p>
      <table>
        <caption class="sr-only">Retour moyen de chaque jeu</caption>
        <thead><tr><th>Jeu</th><th>Pourquoi</th><th class="nombre">Retour moyen</th><th class="nombre">Votre bilan</th></tr></thead>
        <tbody>
          <tr><td>Frise des Inventions</td><td>60 % de trous de mémoire ; en échange, c'est le seul jeu qui donne des mémoires mystère</td><td class="nombre">${retourFrise.toFixed(2).replace('.', ',')} + mystère</td><td class="nombre">${s.gains >= 0 ? '+' : ''}${s.gains} (${n} tours)</td></tr>
          <tr><td>Machine à sous quantique</td><td>Le 2046 n'a qu'1 chance sur 24 par rouleau</td><td class="nombre">0,75</td><td class="nombre">${s.slots.gains >= 0 ? '+' : ''}${s.slots.gains} (${s.slots.tours} tirages)</td></tr>
          <tr><td>Le 21 de 2046</td><td>La banque tire jusqu'à vous égaler ou vous dépasser : vous ne gagnez que si elle saute au-delà de 21. En restant vers 16, on perd environ 10 % des mises</td><td class="nombre">≈ 0,90</td><td class="nombre">${s.blackjack.gains >= 0 ? '+' : ''}${s.blackjack.gains} (${s.blackjack.mains} mains)</td></tr>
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
    if (partie21) {
      // main de 21 abandonnée : la moitié de la mise est rendue, comme un « abandon » au blackjack
      const rendu = Math.floor(partie21.mise / 2);
      etat.stats.blackjack.mains += 1;
      etat.stats.blackjack.gains += rendu - partie21.mise;
      if (rendu) gagner(rendu, 'main de 21 abandonnée');
      sauver();
      partie21 = null;
    }
  };
}
