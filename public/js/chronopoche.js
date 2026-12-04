// Défi n°6 (myDiL Lille) — Ctrl+Alt+Lab : la Chrono-Poche
// L'assistant du plan : une vieille console portable de 1989, usée et rafistolée en 2041
// avec une IA de poche, une antenne et un scanner temporel.
//  - verrouillée tant qu'on ne l'a pas achetée (40 Chronos, aussi achetable depuis la console)
//  - une fois débloquée, elle donne des informations sur TOUS les objets du musée, même ceux pas encore restaurés
//  - son IA répond aux questions en français (compréhension de la question + recherche dans le catalogue, sans service externe)
//  - jumeau numérique : sa télémétrie (batterie, signal, température, scanner) arrive du serveur en direct
import { etat, sauver, possede, depenser, annoncer, abonner } from './state.js';
import { OBJETS, SALLES, MYSTERES, objet, nomSalle } from './data.js';
import { echapper, bip } from './util.js';

const ID = 'chrono-poche';
const MENU = [
  { id: 'catalogue', nom: 'CATALOGUE' },
  { id: 'question', nom: 'DEMANDER A L\'IA' },
  { id: 'scanner', nom: 'SCANNER TEMPOREL' },
  { id: 'collection', nom: 'MA COLLECTION' },
  { id: 'visite', nom: 'VISITE GUIDEE' },
  { id: 'appareil', nom: 'APPAREIL' },
];

const CATALOGUE = [...OBJETS].sort((a, b) => a.annee - b.annee); // trié une fois pour toutes
const catalogue = () => CATALOGUE;
const SOUVENIRS = OBJETS.filter((o) => !o.special); // la console elle-même n'est pas un souvenir du musée
const debloquee = () => possede(ID) || etat.visiteLibre;

// ======================================================================
// L'IA de poche : comprend la question, cherche dans le catalogue, répond
// ======================================================================
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ');
const MOTS_VIDES = new Set(('le la les un une des de du d l a au aux et ou en sur dans pour par avec que qui quoi quel quelle quels quelles est '
  + 'ce cet cette ces c mon ma mes me moi tu te toi il elle on nous vous parle parler dis dire montre montrer peux peut objet objets invention '
  + 'inventions musee chose truc stp svp plait y ai as sont etait qu j je sais savoir connais connaitre explique expliquer raconte quoi '
  + 'comment pourquoi ya il faut fait faire').split(' '));
const SYNONYMES = {
  eau: ['dessalement', 'mer', 'soif'], soif: ['dessalement'], mer: ['dessalement'],
  sante: ['vaccin', 'arn', 'diagnostic', 'crispr', 'proteines', 'sang'], medecine: ['vaccin', 'diagnostic', 'crispr', 'proteines'],
  maladie: ['vaccin', 'diagnostic'], virus: ['vaccin', 'arn'], adn: ['crispr', 'genetiques'], gene: ['crispr'], genetique: ['crispr', 'drepanocytose'],
  espace: ['lune', 'comete', 'telescope', 'trou', 'planete', 'fusee', 'galaxies'], univers: ['telescope', 'trou', 'ondes', 'galaxies'],
  etoile: ['telescope', 'trou', 'ondes'], planete: ['pluton', 'lune'], astronomie: ['telescope', 'trou', 'pluton', 'ondes'],
  ia: ['alphago', 'alphafold', 'traducteur'], intelligence: ['alphago', 'alphafold', 'traducteur'], robot: ['philae', 'alphago'],
  energie: ['solaire', 'fusion', 'batterie', 'sodium'], electricite: ['solaire', 'fusion', 'batterie'], climat: ['solaire', 'fusion', 'dessalement', 'ferme', 'accord'],
  nourriture: ['ferme', 'tomates', 'legumes'], manger: ['ferme', 'legumes'], agriculture: ['ferme', 'graine'],
  langue: ['traducteur', 'langues'], traduction: ['traducteur'], telephone: ['smartphone'], portable: ['smartphone'],
  ordinateur: ['quantique', 'alphago'], informatique: ['quantique', 'smartphone', 'alphago'], ecole: ['lycee', 'quantique'],
  jeu: ['go', 'alphago'], einstein: ['ondes'], nobel: ['crispr'], recyclage: ['fusee', 'recycler'],
  paludisme: ['paludisme', 'vaccin'], moustique: ['paludisme'], asteroide: ['dimorphos', 'asteroides', 'bouclier'], meteorite: ['asteroides', 'bouclier'],
  defense: ['bouclier', 'dimorphos'], cop: ['cop21', 'accord'], accord: ['accord', 'cop21'], rechauffement: ['accord', 'rechauffement'],
  programmer: ['raspberry', 'programmation'], programmation: ['raspberry', 'programmation'], chatbot: ['dialoguer', 'intelligence'],
};

function motsCles(q) {
  const mots = norm(q).split(/\s+/).filter((m) => m.length > 1 && !MOTS_VIDES.has(m));
  const etendus = new Set(mots);
  for (const m of mots) for (const [cle, syn] of Object.entries(SYNONYMES)) if (m.startsWith(cle) || cle.startsWith(m) && m.length > 3) syn.forEach((x) => etendus.add(x));
  return [...etendus];
}

function score(o, mots) {
  const nom = ` ${norm(o.nom)} `, texte = ` ${norm(o.texte)} ${norm(nomSalle(o.salle))} `;
  let s = 0;
  for (const m of mots) {
    if (m.length < 2) continue;
    if (nom.includes(` ${m}`)) s += 3;
    else if (texte.includes(` ${m}`)) s += 1;
  }
  return s;
}

function etatObjet(o) {
  return possede(o.id) ? 'EXPOSE DANS TON MUSEE' : `PAS ENCORE RESTAURE · ${o.prix} CHRONOS`;
}

function liste(objs) {
  return objs.map((o) => `· ${o.annee} ${o.nom}${possede(o.id) ? ' ✓' : ''}`).join('\n');
}

export function repondre(question) {
  const q = norm(question).trim();
  const manquants = SOUVENIRS.filter((o) => !possede(o.id) && !o.legendaire).sort((a, b) => a.prix - b.prix);
  if (!q) return { texte: 'Pose-moi une question sur le musée. Exemples : « que me manque-t-il ? », « parle-moi de 2015 », « un objet sur l\'eau ».' };

  if (/^(bonjour|salut|coucou|hello|bonsoir|yo)\b/.test(q) && q.split(' ').length <= 3) {
    return { texte: `BIP. Bonjour, voyageur. Je suis la Chrono-Poche, ton assistante de 2041. Je connais les ${OBJETS.length} objets du musée. Que veux-tu savoir ?` };
  }
  if (/(manque|reste|acheter|pas encore|prochain|quoi faire|conseil)/.test(q)) {
    if (!manquants.length) return { texte: 'Analyse terminée : tous les souvenirs sont restaurés. Il ne reste que la légende de la salle Vision 2046.' };
    const total = manquants.reduce((a, o) => a + o.prix, 0);
    const abordable = manquants.find((o) => o.prix <= etat.chronos);
    return {
      texte: `Il te manque ${manquants.length} souvenirs (${total} Chronos en tout). Les moins chers :\n${liste(manquants.slice(0, 3))}\n`
        + (abordable ? `Avec tes ${etat.chronos} Chronos, tu peux déjà restaurer « ${abordable.nom} ».` : `Il te faut encore ${manquants[0].prix - etat.chronos} Chronos pour le premier.`),
      objet: abordable || manquants[0],
    };
  }
  if (/combien/.test(q)) {
    const reels = SOUVENIRS.filter((o) => !o.futur).length;
    const restaures = SOUVENIRS.filter((o) => possede(o.id)).length;
    return { texte: `Le musée compte ${SOUVENIRS.length} souvenirs : ${reels} réussites réelles (2006-2026) et ${SOUVENIRS.length - reels} souvenirs du futur. Tu en as restauré ${restaures}. Mémoires mystère trouvées : ${etat.mysteres.length} / ${MYSTERES.length}.` };
  }
  if (/plus cher|le plus precieux|plus rare/.test(q)) {
    const o = [...OBJETS].sort((a, b) => b.prix - a.prix)[0];
    return { texte: `Le plus précieux : « ${o.nom} » (${o.annee}), ${o.prix} Chronos. ${o.texte}`, objet: o };
  }
  if (/moins cher/.test(q)) {
    const o = (manquants[0]) || [...OBJETS].sort((a, b) => a.prix - b.prix)[0];
    return { texte: `Le moins cher${manquants.length ? ' qu\'il te manque' : ''} : « ${o.nom} » (${o.annee}), ${o.prix} Chronos.`, objet: o };
  }
  const annee = q.match(/\b(20[0-4]\d)\b/);
  if (annee) {
    const a = Number(annee[1]);
    const exacts = OBJETS.filter((o) => o.annee === a);
    if (exacts.length === 1) return { texte: `${a} : « ${exacts[0].nom} ». ${exacts[0].texte}\n${etatObjet(exacts[0])}`, objet: exacts[0] };
    if (exacts.length) return { texte: `En ${a}, je trouve ${exacts.length} souvenirs :\n${liste(exacts)}`, objet: exacts[0] };
    const proche = [...OBJETS].sort((x, y) => Math.abs(x.annee - a) - Math.abs(y.annee - a))[0];
    return { texte: `Rien de daté ${a} dans mes circuits. Le souvenir le plus proche est de ${proche.annee} : « ${proche.nom} ».`, objet: proche };
  }
  const salle = SALLES.find((s) => q.includes(s.id) || norm(s.nom).split(' ').some((m) => m.length > 4 && m !== 'salle' && q.includes(m)));
  if (salle && q.split(' ').length <= 6) {
    const objs = OBJETS.filter((o) => o.salle === salle.id && !o.special).sort((a, b) => a.annee - b.annee);
    return { texte: `${salle.nom} : ${objs.length} souvenirs.\n${liste(objs)}` };
  }
  if (/(futur|imagin|apres 2026|demain)/.test(q)) {
    const f = OBJETS.filter((o) => o.futur && !o.special);
    return { texte: `Souvenirs du futur (après 2026) :\n${liste(f.slice(0, 6))}${f.length > 6 ? `\n… et ${f.length - 6} autres.` : ''}` };
  }
  if (/(reel|vrai|existe|passe|avant 2026)/.test(q)) {
    const r = OBJETS.filter((o) => !o.futur);
    return { texte: `Réussites réelles (2006-2026) :\n${liste(r.slice(0, 7))}${r.length > 7 ? `\n… et ${r.length - 7} autres.` : ''}` };
  }
  const mots = motsCles(question);
  const classes = OBJETS.map((o) => ({ o, s: score(o, mots) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  if (classes.length) {
    const meilleur = classes[0];
    const exaequo = classes.filter((x) => x.s === meilleur.s);
    if (exaequo.length > 1 && exaequo.length <= 4) {
      return { texte: `Plusieurs souvenirs correspondent :\n${liste(exaequo.map((x) => x.o))}\nAppuie sur A pour la fiche du premier.`, objet: meilleur.o };
    }
    const o = meilleur.o;
    return { texte: `« ${o.nom} » (${o.annee}, ${nomSalle(o.salle)}). ${o.texte}\n${etatObjet(o)}`, objet: o };
  }
  return { texte: 'Mes circuits de 2041 ne trouvent rien. Essaie : « que me manque-t-il ? », « parle-moi de 2015 », « un objet sur l\'espace », « combien d\'objets ? ».' };
}

// ======================================================================
// La console
// ======================================================================
export function montrerChronoPoche(conteneur) {
  const s = { vue: debloquee() ? 'menu' : 'verrouille', index: 0, fiche: null, reponse: null, affiche: '', telem: null, retour: 'menu' };
  let frappe = null, source = null, secours = null;

  conteneur.innerHTML = `
    <div class="poche-zone">
      <div class="poche" id="poche">
        <div class="poche-antenne" aria-hidden="true"><span></span></div>
        <div class="poche-scotch" aria-hidden="true">réparé 2041</div>
        <div class="poche-ecran-cadre">
          <div class="poche-voyant" aria-hidden="true"><span class="led"></span> IA</div>
          <div class="poche-ecran" id="ecran" aria-live="off" tabindex="0" aria-label="Écran de la Chrono-Poche. Flèches pour naviguer, Entrée pour valider, Échap pour revenir."></div>
          <p class="poche-legende" aria-hidden="true">MATRICE A POINTS · MODULE TEMPOREL v2.41</p>
        </div>
        <p class="poche-marque" aria-hidden="true">CHRONO<span>·</span>POCHE <em>IA</em></p>
        <div class="poche-commandes">
          <div class="poche-croix" role="group" aria-label="Croix directionnelle">
            <button type="button" class="haut" data-touche="haut" aria-label="Haut"></button>
            <button type="button" class="gauche" data-touche="gauche" aria-label="Gauche"></button>
            <span class="centre" aria-hidden="true"></span>
            <button type="button" class="droite" data-touche="droite" aria-label="Droite"></button>
            <button type="button" class="bas" data-touche="bas" aria-label="Bas"></button>
          </div>
          <div class="poche-ab">
            <button type="button" class="b" data-touche="b" aria-label="B, retour">B</button>
            <button type="button" class="a" data-touche="a" aria-label="A, valider">A</button>
          </div>
        </div>
        <div class="poche-options">
          <button type="button" data-touche="select" aria-label="Select, appareil">SELECT</button>
          <button type="button" data-touche="start" aria-label="Start, menu">START</button>
        </div>
        <div class="poche-circuit" aria-hidden="true"></div>
        <div class="poche-hautparleur" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
      </div>
      <form class="poche-question" id="form-question">
        <label for="question">Parler à la Chrono-Poche</label>
        <div class="actions" style="padding-top:0">
          <input type="text" id="question" maxlength="140" placeholder="Ex. : un objet sur l'eau ? que me manque-t-il ?">
          <button type="submit">Demander</button>
        </div>
        <p class="note">Une fois débloquée, son IA répond sur tous les objets du musée, même ceux pas encore restaurés.</p>
      </form>
    </div>`;

  const ecran = conteneur.querySelector('#ecran');
  const champ = conteneur.querySelector('#question');
  const bouton = conteneur.querySelector('#form-question button');

  const barreEtat = () => {
    const t = s.telem;
    if (!t) return '<div class="poche-etat">BAT --% · SIG ---- · --°C</div>';
    const barres = Math.max(0, Math.min(4, Math.round((t.signal + 90) / 11)));
    return `<div class="poche-etat">${t.enCharge ? 'CHG' : 'BAT'} ${t.batterie}% · SIG ${'▮'.repeat(barres)}${'▯'.repeat(4 - barres)} · ${Math.round(t.tempCpu)}°C</div>`;
  };

  function ligne(texte, i, actif) {
    return `<button type="button" class="poche-ligne ${actif ? 'actif' : ''}" data-i="${i}">${actif ? '▶' : '&nbsp;'} ${echapper(texte)}</button>`;
  }

  function fenetre(items, rendu) {
    const n = items.length, taille = 6;
    const debut = Math.max(0, Math.min(s.index - 2, n - taille));
    return items.slice(debut, debut + taille).map((it, k) => rendu(it, debut + k, debut + k === s.index)).join('')
      + `<div class="poche-pied">${s.index + 1}/${n} · A OUVRIR · B RETOUR</div>`;
  }

  function rendre() {
    const champActif = debloquee();
    champ.disabled = !champActif; bouton.disabled = !champActif;
    let html = barreEtat();
    if (s.vue === 'verrouille') {
      const prix = objet(ID).prix;
      html += `<div class="poche-texte">*** MEMOIRE VIDE ***\n\nCette vieille console attend son module IA de 2041.\n\nDEBLOQUER : ${prix} CHRONOS\nTU AS : ${etat.chronos}\n\n${etat.chronos >= prix ? 'APPUIE SUR A POUR L\'ACHETER' : 'GAGNE DES CHRONOS DANS LES JEUX'}</div>`;
    } else if (s.vue === 'menu') {
      html += '<div class="poche-titre">MENU PRINCIPAL</div>' + fenetre(MENU, (m, i, a) => ligne(m.nom, i, a));
    } else if (s.vue === 'catalogue' || s.vue === 'collection') {
      const items = s.vue === 'catalogue' ? catalogue() : catalogue().filter((o) => possede(o.id));
      html += `<div class="poche-titre">${s.vue === 'catalogue' ? `CATALOGUE · ${items.length} OBJETS` : `MA COLLECTION · ${items.length}`}</div>`;
      html += items.length ? fenetre(items, (o, i, a) => ligne(`${o.annee} ${o.nom}${possede(o.id) ? ' ✓' : ''}`, i, a))
        : '<div class="poche-texte">Rien encore. Achète des souvenirs à la boutique !</div>';
    } else if (s.vue === 'fiche' && s.fiche) {
      const o = s.fiche;
      html += `<div class="poche-titre">${o.annee} · ${echapper(nomSalle(o.salle)).toUpperCase()}</div>
        <div class="poche-texte"><strong>${echapper(o.nom)}</strong>\n${o.legendaire ? 'LEGENDAIRE' : o.futur ? 'SOUVENIR DU FUTUR' : 'REUSSITE REELLE'}\n\n${echapper(o.texte)}\n\n${etatObjet(o)}</div>
        <div class="poche-pied">B RETOUR</div>`;
    } else if (s.vue === 'reponse') {
      html += `<div class="poche-titre">IA DE POCHE</div><div class="poche-texte">${echapper(s.affiche)}${s.affiche.length < (s.reponse?.texte.length || 0) ? '▌' : ''}</div>
        <div class="poche-pied">${s.reponse?.objet ? 'A FICHE · ' : ''}B RETOUR</div>`;
    } else if (s.vue === 'scanner') {
      const t = s.telem;
      html += '<div class="poche-titre">SCANNER TEMPOREL</div>';
      if (!t) html += '<div class="poche-texte">Calibrage en cours…</div>';
      else {
        html += SALLES.map((sa) => {
          const v = t.scanner[sa.id] ?? 0;
          const manque = OBJETS.filter((o) => o.salle === sa.id && !o.special && !possede(o.id)).length;
          return `<div class="poche-scan"><span>${echapper(sa.nom.replace('Salle ', '').replace('du ', '').replace('Énergie & Climat', 'Énergie')).toUpperCase().slice(0, 9).padEnd(9, ' ')}</span><span class="jauge">${'█'.repeat(Math.round(v / 12.5))}${'░'.repeat(8 - Math.round(v / 12.5))}</span><span>${manque}</span></div>`;
        }).join('');
        const fort = SALLES.find((x) => x.id === t.signalLePlusFort);
        html += `<div class="poche-texte">Signal le plus fort : ${echapper(fort.nom)}.\nChiffre de droite = souvenirs encore effacés.</div>`;
      }
      html += '<div class="poche-pied">MESURES EN DIRECT · B RETOUR</div>';
    } else if (s.vue === 'appareil') {
      const t = s.telem;
      html += `<div class="poche-titre">APPAREIL</div><div class="poche-texte">ID ${t?.id || 'chrono-poche-01'}
Console portable de 1989
+ module IA de poche (2041)
+ antenne longue portée
+ scanner temporel

Batterie : ${t ? `${t.batterie} %${t.enCharge ? ' (en charge)' : ''}` : '--'}
Signal : ${t ? `${t.signal} dBm` : '--'}
Processeur : ${t ? `${t.tempCpu} °C` : '--'}
Visiteurs connectés : ${t?.connectes ?? '--'}</div><div class="poche-pied">B RETOUR</div>`;
    }
    ecran.innerHTML = html;
    ecran.querySelectorAll('.poche-ligne').forEach((b) => b.addEventListener('click', () => { s.index = Number(b.dataset.i); appuyer('a'); }));
  }

  function ecrireReponse(rep) {
    s.vue = 'reponse'; s.reponse = rep; s.affiche = '';
    // l'écran se redessine toutes les 2 s (télémétrie) : on annonce la réponse une seule fois, à part
    annoncer(rep.texte);
    clearInterval(frappe);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { s.affiche = rep.texte; rendre(); return; }
    frappe = setInterval(() => {
      s.affiche = rep.texte.slice(0, s.affiche.length + 3);
      if (s.affiche.length >= rep.texte.length) { clearInterval(frappe); s.affiche = rep.texte; }
      rendre();
    }, 18);
  }

  function itemsVue() {
    if (s.vue === 'menu') return MENU;
    if (s.vue === 'catalogue') return catalogue();
    if (s.vue === 'collection') return catalogue().filter((o) => possede(o.id));
    return [];
  }

  function appuyer(t) {
    bip(t === 'a' ? 720 : t === 'b' ? 420 : 560, 0.03);
    if (s.vue === 'verrouille') {
      if (t === 'a') {
        const o = objet(ID);
        if (depenser(o.prix, 'achat : Chrono-Poche')) {
          etat.objets.push(ID); sauver();
          annoncer('Chrono-Poche débloquée. Son IA connaît maintenant tous les objets du musée.');
          ecrireReponse({ texte: 'MODULE IA CHARGE. BIP BIP.\nBonjour, voyageur ! Je connais les objets de toutes les salles, même ceux que tu as oubliés. Pose-moi une question en dessous, ou explore le CATALOGUE.' });
          return;
        }
      }
      rendre(); return;
    }
    const items = itemsVue();
    if (t === 'haut' && items.length) s.index = (s.index - 1 + items.length) % items.length;
    if (t === 'bas' && items.length) s.index = (s.index + 1) % items.length;
    if (t === 'start') { s.vue = 'menu'; s.index = 0; }
    if (t === 'select') { s.vue = 'appareil'; }
    if (t === 'b') {
      clearInterval(frappe);
      if (s.vue === 'fiche') { s.vue = s.retour; s.index = s.retourIndex || 0; } else { s.vue = 'menu'; s.index = 0; }
    }
    if (t === 'a') {
      if (s.vue === 'menu') {
        const m = MENU[s.index].id;
        if (m === 'visite') { location.hash = '#/visite'; return; }
        if (m === 'question') { champ.focus(); ecrireReponse({ texte: 'Je t\'écoute. Tape ta question dans le champ sous la console.' }); return; }
        s.vue = m; s.index = 0;
      } else if (s.vue === 'catalogue' || s.vue === 'collection') {
        if (items[s.index]) { s.retour = s.vue; s.retourIndex = s.index; s.fiche = items[s.index]; s.vue = 'fiche'; }
      } else if (s.vue === 'reponse' && s.reponse?.objet) {
        clearInterval(frappe);
        s.retour = 'menu'; s.retourIndex = 0; s.fiche = s.reponse.objet; s.vue = 'fiche';
      }
    }
    rendre();
    // annonce courte pour les lecteurs d'écran (l'écran lui-même n'est pas une zone « live »)
    if (s.vue === 'fiche' && s.fiche) annoncer(`${s.fiche.nom}, ${s.fiche.annee}. ${s.fiche.texte} ${etatObjet(s.fiche)}`);
    else if (s.vue === 'scanner' || s.vue === 'appareil') annoncer(ecran.textContent.replace(/\s+/g, ' ').slice(0, 400));
    else { const actif = ecran.querySelector('.poche-ligne.actif'); if (actif) annoncer(actif.textContent.replace('▶', '').trim()); }
  }

  conteneur.querySelectorAll('[data-touche]').forEach((b) => b.addEventListener('click', () => appuyer(b.dataset.touche)));
  ecran.addEventListener('keydown', (e) => {
    const t = { ArrowUp: 'haut', ArrowDown: 'bas', ArrowLeft: 'gauche', ArrowRight: 'droite', Enter: 'a', ' ': 'a', Escape: 'b', Backspace: 'b' }[e.key];
    if (t) { e.preventDefault(); appuyer(t); }
  });
  conteneur.querySelector('#form-question').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!debloquee()) return;
    const q = champ.value;
    champ.value = '';
    ecrireReponse(repondre(q));
  });

  // jumeau numérique : télémétrie en direct depuis le serveur, simulation locale si le serveur ne répond pas
  const recevoir = (t) => { s.telem = t; if (s.vue !== 'reponse' || !frappe) rendre(); };
  try {
    let recu = false;
    source = new EventSource('/api/chrono-poche/stream');
    source.onmessage = (e) => { recu = true; try { recevoir(JSON.parse(e.data)); } catch { /* ignoré */ } };
    source.onerror = () => {
      if (recu && source.readyState !== EventSource.CLOSED) return;
      source.close();
      secours = setInterval(() => recevoir({ id: 'chrono-poche-01 (hors ligne)', batterie: 50, enCharge: false, signal: -90, tempCpu: 37,
        scanner: Object.fromEntries(SALLES.map((x) => [x.id, Math.round(Math.random() * 100)])), signalLePlusFort: SALLES[0].id, connectes: 1 }), 2000);
    };
  } catch { /* pas de SSE */ }

  const desabonner = abonner(() => { if (s.vue === 'verrouille' && debloquee()) s.vue = 'menu'; if (!debloquee()) s.vue = 'verrouille'; rendre(); });
  rendre();

  return () => { clearInterval(frappe); clearInterval(secours); source?.close(); desabonner(); };
}
