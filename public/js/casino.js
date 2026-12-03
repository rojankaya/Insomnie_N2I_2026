// Défi n°1 (CGI) — Le Casino du Temps
// Trois jeux de casino au service du musée :
//  - la Roue des Inventions : on mise sur une époque
//  - la Machine à sous quantique : trois rouleaux de symboles du futur
//  - le 21 de 2046 : un blackjack simplifié contre la banque
// Chaque partie a une petite chance (1 sur 25) de libérer une mémoire mystère, introuvable ailleurs.
// Le Salon des probabilités montre les vraies chances de chaque jeu.
// Aucun argent réel : les Chronos sont une monnaie fictive.
import { etat, sauver, depenser, gagner, annoncer } from './state.js';
import { EPOQUES, MYSTERES } from './data.js';
import { echapper, bip } from './util.js';

const CHANCE_MYSTERE = 0.04; // 1 chance sur 25 par partie
const CASES = [...EPOQUES, { id: 'zero', nom: 'Zéro temporel', zero: true }];
const MULT_ROUE = 4;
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
  // un verrou par table : on peut jouer au 21 pendant que la roue tourne
  const occupe = { roue: false, slots: false, b21: false };

  main.innerHTML = `
  <div class="casino">
    <header class="casino-entete">
      <p class="casino-sur">Niveau −2046 du musée · ouvert toute la nuit</p>
      <h1 class="neon">Casino du Temps</h1>
      <p>On y mise des <strong>Chronos</strong>, jamais d'argent réel. Les tables cachent aussi des <strong>mémoires mystère</strong> :
      chaque partie a <strong>1 chance sur 25</strong> d'en libérer une.</p>
      <p class="casino-reserve">Réserve : <strong id="c-solde">${etat.chronos}</strong> Chronos</p>
    </header>

    <div id="revelation" aria-live="polite"></div>

    <div class="tables">
      <section class="table-jeu" aria-labelledby="t-roue">
        <h2 id="t-roue">Roue des Inventions</h2>
        <div class="roue-zone">
          <div class="pointeur" aria-hidden="true"></div>
          <div class="roue-disque" id="disque" aria-hidden="true">
            ${CASES.map((c, i) => `<span style="transform: rotate(${i * 72 + 36}deg) translateY(-92px)">${c.zero ? 'Zéro' : c.nom}</span>`).join('')}
          </div>
        </div>
        <form id="f-roue" class="panneau">
          <fieldset class="choix-epoque">
            <legend>Votre époque</legend>
            ${EPOQUES.map((e, i) => `<label><input type="radio" name="epoque" value="${e.id}" ${i === 0 ? 'checked' : ''}> ${e.nom}</label>`).join('')}
          </fieldset>
          <label>Mise (Chronos) <input type="number" id="mise-roue" min="1" step="1" value="5" inputmode="numeric"></label>
          <button type="submit">Lancer la roue</button>
          <p class="resultat" id="r-roue" aria-live="polite"></p>
        </form>
        <p class="note">5 cases dont le Zéro temporel. Votre époque sort : ×${MULT_ROUE} la mise.</p>
      </section>

      <section class="table-jeu rose" aria-labelledby="t-slots">
        <h2 id="t-slots">Machine à sous quantique</h2>
        <div class="machine" id="machine" role="img" aria-label="Rouleaux : en attente">
          <div class="rouleau">⚛</div><div class="rouleau">✦</div><div class="rouleau">☀</div>
        </div>
        <form id="f-slots" class="panneau">
          <label>Mise (Chronos) <input type="number" id="mise-slots" min="1" step="1" value="5" inputmode="numeric"></label>
          <button type="submit">Tirer le levier</button>
          <p class="resultat" id="r-slots" aria-live="polite"></p>
        </form>
        <p class="note">3 symboles identiques : ×8 · deux identiques : mise rendue · trois <strong>2046</strong> : ×50 et une mémoire mystère garantie.</p>
      </section>

      <section class="table-jeu" aria-labelledby="t-21">
        <h2 id="t-21">Le 21 de 2046</h2>
        <p class="main-titre">Banque · <span id="total-banque">—</span></p>
        <div class="main-cartes" id="main-banque"></div>
        <p class="main-titre">Vous · <span id="total-joueur">—</span></p>
        <div class="main-cartes" id="main-joueur"></div>
        <div class="panneau">
          <label>Mise (Chronos) <input type="number" id="mise-21" min="1" step="1" value="5" inputmode="numeric"></label>
          <div class="actions">
            <button type="button" id="b-distribuer">Distribuer</button>
            <button type="button" class="secondaire" id="b-tirer" disabled>Carte</button>
            <button type="button" class="secondaire" id="b-rester" disabled>Je reste</button>
          </div>
          <p class="resultat" id="r-21" aria-live="polite"></p>
        </div>
        <p class="note">Approchez 21 sans dépasser. La banque tire jusqu'à 17. Un 21 servi d'emblée paie ×2,5 et augmente la chance de mémoire mystère.</p>
      </section>
    </div>

    <section aria-labelledby="t-coffre" class="coffre">
      <h2 id="t-coffre" class="titre-neon">Le Coffre des mémoires mystère · <span id="n-mysteres">${etat.mysteres.length}</span> / ${MYSTERES.length}</h2>
      <div class="grille" id="coffre"></div>
    </section>

    <section aria-labelledby="t-proba">
      <h2 id="t-proba" class="titre-neon">Le Salon des probabilités</h2>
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
  function tenterMystere(source, chance = CHANCE_MYSTERE) {
    etat.stats.parties = (etat.stats.parties || 0) + 1;
    const restantes = MYSTERES.filter((m) => !etat.mysteres.includes(m.id));
    if (!restantes.length || Math.random() >= chance) { sauver(); afficherProba(); return; }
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
    afficherProba();
  }

  function afficherCoffre() {
    $('#n-mysteres').textContent = etat.mysteres.length;
    $('#coffre').innerHTML = MYSTERES.map((m) => {
      const ouvert = etat.mysteres.includes(m.id);
      if (ouvert || etat.visiteLibre) {
        return `<article class="carte mystere"><span class="annee">${m.annee}</span><h3>${m.nom}</h3><p>${m.texte}</p>
          ${ouvert ? '' : '<p class="note">Visible grâce à la visite libre</p>'}</article>`;
      }
      return '<article class="carte mystere verrouille"><span class="annee">????</span><h3>Mémoire verrouillée</h3><p>Elle se cache quelque part sur les tables du casino.</p></article>';
    }).join('');
  }

  // ---------- Roue des Inventions ----------
  const disque = $('#disque');
  let rotation = 0;
  $('#f-roue').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (occupe.roue) return;
    const sortie = $('#r-roue');
    const mise = prendreMise($('#mise-roue'), sortie);
    if (!mise) return;
    occupe.roue = true;
    const choix = main.querySelector('input[name="epoque"]:checked').value;
    const k = Math.floor(Math.random() * CASES.length);
    const tirage = CASES[k];
    // la case k doit s'arrêter sous le pointeur (en haut)
    const cible = (360 - (k * 72 + 36) + (Math.random() - 0.5) * 50 + 360) % 360;
    rotation += 1440 + ((cible - (rotation % 360)) + 360) % 360;
    disque.style.transform = `rotate(${rotation}deg)`;
    sortie.textContent = 'La roue tourne…';
    // le résultat est réglé même si on quitte la page pendant que la roue tourne
    const resoudre = () => {
      etat.stats.tours += 1;
      etat.stats.sorties[tirage.id] = (etat.stats.sorties[tirage.id] || 0) + 1;
      if (tirage.id === choix) {
        const gain = mise * MULT_ROUE;
        etat.stats.gains += gain - mise;
        gagner(gain, 'roue des inventions');
        bip(880, 0.15);
        sortie.textContent = `${tirage.nom} ! Vous remportez ${gain} Chronos.`;
      } else {
        etat.stats.gains -= mise;
        bip(220, 0.12);
        sortie.textContent = `${tirage.nom}. La banque garde vos ${mise} Chronos.`;
      }
      majSolde();
      tenterMystere('Roue des Inventions');
      occupe.roue = false;
    };
    enSuspens.add(resoudre);
    await attendre(reduit() ? 0 : 3100);
    if (enSuspens.delete(resoudre)) resoudre();
  });

  // ---------- Machine à sous quantique ----------
  function symboleAuHasard() {
    let r = Math.random() * POIDS_TOTAL;
    for (const s of SYMBOLES) { r -= s.poids; if (r < 0) return s; }
    return SYMBOLES[0];
  }
  function afficherSymbole(el, s) {
    el.textContent = s.s;
    el.classList.toggle('petit', s.id === '2046');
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
      rouleaux.forEach((r, i) => { delete r.dataset.arret; afficherSymbole(r, final[i]); });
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
      etat.stats.slots.tours += 1;
      etat.stats.slots.gains += gain - mise;
      if (gain) gagner(gain, 'machine à sous quantique');
      bip(gain > mise ? 990 : gain ? 600 : 220, 0.12);
      sortie.textContent = texte + '.';
      majSolde();
      tenterMystere('Machine à sous quantique', trois && ids[0] === '2046' ? 1 : CHANCE_MYSTERE);
      occupe.slots = false;
    };
    enSuspens.add(resoudre);
    sortie.textContent = 'Les rouleaux tournent…';
    if (!reduit()) {
      const anim = setInterval(() => rouleaux.forEach((r, i) => { if (!r.dataset.arret) afficherSymbole(r, SYMBOLES[Math.floor(Math.random() * SYMBOLES.length)]); }), 70);
      minuteurs.add(anim);
      for (let i = 0; i < 3; i++) {
        await attendre(i === 0 ? 700 : 380);
        rouleaux[i].dataset.arret = '1';
        afficherSymbole(rouleaux[i], final[i]);
        bip(500 + i * 120, 0.04);
      }
      clearInterval(anim); minuteurs.delete(anim);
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
    tenterMystere('Le 21 de 2046', resultat === 'blackjack' ? 0.25 : CHANCE_MYSTERE);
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
    while (total(partie21.banque) < 17) {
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
    const pAuMoinsUne = Math.round((1 - (1 - CHANCE_MYSTERE) ** 10) * 100);
    $('#proba').innerHTML = `
      <p>Au casino, la banque gagne toujours sur la durée. Voici combien chaque jeu vous rend, en moyenne, pour 1 Chronos misé :</p>
      <table>
        <caption class="sr-only">Retour moyen de chaque jeu</caption>
        <thead><tr><th>Jeu</th><th>Pourquoi</th><th class="nombre">Retour moyen</th><th class="nombre">Votre bilan</th></tr></thead>
        <tbody>
          <tr><td>Roue des Inventions</td><td>1 chance sur 5, payée ×4</td><td class="nombre">0,80</td><td class="nombre">${s.gains >= 0 ? '+' : ''}${s.gains} (${n} tours)</td></tr>
          <tr><td>Machine à sous quantique</td><td>Le 2046 n'a qu'1 chance sur 24 par rouleau</td><td class="nombre">0,75</td><td class="nombre">${s.slots.gains >= 0 ? '+' : ''}${s.slots.gains} (${s.slots.tours} tirages)</td></tr>
          <tr><td>Le 21 de 2046</td><td>Vous jouez avant la banque : si vous dépassez, vous perdez même si elle dépasse aussi</td><td class="nombre">≈ 0,96</td><td class="nombre">${s.blackjack.gains >= 0 ? '+' : ''}${s.blackjack.gains} (${s.blackjack.mains} mains)</td></tr>
        </tbody>
      </table>
      <p><strong>Mémoires mystère :</strong> 1 chance sur 25 par partie (4 %). En 10 parties, vous avez environ ${pAuMoinsUne} % de chances d'en libérer au moins une ;
      il faut 25 parties en moyenne pour la première. Vous avez joué ${s.parties || 0} parties.</p>
      <details><summary>Sorties de la roue : théorie et observations</summary>
        <table><thead><tr><th>Case</th><th class="nombre">Probabilité</th><th class="nombre">Sorties observées</th></tr></thead>
        <tbody>${CASES.map((c) => { const k = s.sorties[c.id] || 0; return `<tr><td>${c.nom}</td><td class="nombre">20 %</td><td class="nombre">${k}${n ? ` (${Math.round((k / n) * 100)} %)` : ''}</td></tr>`; }).join('')}</tbody></table>
        <p>${n >= 20 ? 'Plus vous jouez, plus les sorties se rapprochent de 20 % : c\'est la loi des grands nombres.' : 'Jouez plus de tours pour voir les fréquences se rapprocher de 20 %.'}</p>
      </details>`;
  }

  afficherCoffre();
  afficherProba();
  return () => {
    minuteurs.forEach(clearInterval);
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
