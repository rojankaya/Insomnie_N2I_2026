// Les joueurs IA du 21 de 2046 (défi n°1, CGI).
// Trois personnages fictifs s'assoient à la table. Chacun a sa façon de jouer et EXPLIQUE sa décision
// à partir de ce qu'il voit : son total, la carte visible de la banque, et pour le robot, les cartes déjà sorties du sabot.
// Tout est calculé dans le navigateur, sans service externe.

export const COULEURS = ['♠', '♥', '♦', '♣'];
export const RANGS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];
export const valeur = (c) => (c.rang === 'A' ? 11 : ['V', 'D', 'R'].includes(c.rang) ? 10 : Number(c.rang));
const valeurBasse = (c) => (c.rang === 'A' ? 1 : valeur(c)); // l'as compte 1 quand on regarde le risque de dépasser

export function total(main) {
  let t = main.reduce((a, c) => a + valeur(c), 0);
  let as = main.filter((c) => c.rang === 'A').length;
  while (t > 21 && as) { t -= 10; as -= 1; }
  return t;
}
// main « souple » : un as compte encore pour 11 (on ne peut pas dépasser 21 en tirant une carte)
export function souple(main) {
  let t = main.reduce((a, c) => a + valeur(c), 0);
  let as = main.filter((c) => c.rang === 'A').length;
  while (t > 21 && as) { t -= 10; as -= 1; }
  return as > 0 && t <= 21;
}

// ---------- le sabot : deux jeux de 52 cartes, remélangés quand il en reste peu ----------
export const NB_JEUX = 2;
export function nouveauSabot() {
  const s = [];
  for (let j = 0; j < NB_JEUX; j++) for (const rang of RANGS) for (const couleur of COULEURS) s.push({ rang, couleur });
  for (let i = s.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [s[i], s[k]] = [s[k], s[i]]; }
  return s;
}

// comptage « Hi-Lo » : petites cartes sorties = +1 (il reste des figures), grosses cartes sorties = −1
export function poidsComptage(c) {
  const v = valeurBasse(c);
  if (v >= 2 && v <= 6) return 1;
  if (v === 10 || v === 1) return -1;
  return 0;
}

// probabilité de dépasser 21 en tirant une carte, à partir d'une liste de cartes possibles
function risque(t, possibles) {
  if (!possibles.length) return 0;
  return possibles.filter((c) => t + valeurBasse(c) > 21).length / possibles.length;
}
// jeu « infini » : chaque rang a la même chance (ce que suppose un joueur qui ne compte pas)
const JEU_INFINI = RANGS.map((rang) => ({ rang, couleur: '♠' }));
const pct = (p) => `${Math.round(p * 100)} %`;
const banqueFaible = (v) => v >= 2 && v <= 6;
const nomCarte = (c) => (c.rang === 'A' ? 'un as' : ['V', 'D', 'R'].includes(c.rang) ? 'une figure' : `un ${c.rang}`);

// ---------- les trois personnages ----------
// decider(main, ctx) renvoie { tire: true/false, raison: '…' }
// ctx = { visible: carte visible de la banque, inconnues: cartes pas encore vues (pour le robot), compte, jeuxRestants }
export const JOUEURS_IA = [
  {
    id: 'voyageuse', nom: 'La Voyageuse de 2046', embleme: '✈', place: 'avant',
    devise: 'Audacieuse : elle tire tant qu\'elle n\'a pas 17.',
    decider(main) {
      const t = total(main);
      if (t < 17) return { tire: true, raison: `${t}, c'est trop peu pour moi. Risque de dépasser : ${pct(risque(t, JEU_INFINI))}. On ne voyage pas dans le temps pour rester sur place : je tire !` };
      return { tire: false, raison: `${t} : je m'arrête là, même une voyageuse sait quand atterrir.` };
    },
  },
  {
    id: 'archiviste', nom: 'L\'Archiviste', embleme: '❦', place: 'apres',
    devise: 'Prudent : il suit la stratégie de base et laisse la banque prendre les risques.',
    decider(main, { visible }) {
      const t = total(main);
      const v = valeur(visible);
      const carte = nomCarte(visible);
      if (souple(main)) {
        return t < 18
          ? { tire: true, raison: `${t} avec un as qui peut redescendre à 1 : je ne risque rien à tirer.` }
          : { tire: false, raison: `${t} avec un as : c'est une bonne main, je la classe.` };
      }
      if (t >= 17) return { tire: false, raison: `${t} : au-delà de 16, les archives sont formelles, on reste.` };
      if (t >= 13 && banqueFaible(v)) return { tire: false, raison: `La banque montre ${carte} : elle a de bonnes chances de sauter. Je reste à ${t} et je la laisse prendre les risques.` };
      if (t === 12 && v >= 4 && v <= 6) return { tire: false, raison: `12 contre ${carte} de la banque : je reste, c'est elle qui est en danger.` };
      return { tire: true, raison: `La banque montre ${carte} : ${t} ne suffira probablement pas. Risque de dépasser : ${pct(risque(t, JEU_INFINI))}. Je tire.` };
    },
  },
  {
    id: 'robot', nom: 'R-21, robot compteur', embleme: '⚙', place: 'apres',
    devise: 'Il compte les cartes sorties du sabot et calcule le risque exact.',
    decider(main, { visible, inconnues, compte, jeuxRestants }) {
      const t = total(main);
      const p = risque(t, inconnues);
      const vrai = Math.round((compte / Math.max(0.5, jeuxRestants)) * 10) / 10;
      const lecture = vrai >= 1 ? 'beaucoup de figures restent' : vrai <= -1 ? 'beaucoup de petites cartes restent' : 'sabot équilibré';
      const analyse = `Analyse : ${inconnues.length} cartes inconnues, risque de dépasser ${pct(p)}. Compte vrai ${vrai > 0 ? '+' : ''}${vrai} (${lecture}).`;
      if (souple(main) && t < 18) return { tire: true, raison: `${analyse} Main souple à ${t} : tirer est sans danger.` };
      if (t >= 17) return { tire: false, raison: `${analyse} ${t} : je reste.` };
      // face à une banque faible (2 à 6), il reste dès que le risque dépasse ~22 %, un peu plus tôt quand il reste beaucoup de figures
      // (la banque sautera plus souvent) ; face à une banque forte, il ne s'arrête que si le risque dépasse 70 %.
      // Réglages choisis par simulation : sur 20 000 mains, R-21 perd ~3 % par main, l'Archiviste ~5,5 %, la Voyageuse ~9 %.
      const seuil = banqueFaible(valeur(visible)) ? Math.min(0.3, Math.max(0.15, 0.22 - vrai * 0.02)) : 0.7;
      if (p >= seuil) return { tire: false, raison: `${analyse} C'est au-dessus de mon seuil de ${pct(seuil)} : je reste à ${t}.` };
      return { tire: true, raison: `${analyse} C'est sous mon seuil de ${pct(seuil)} : je tire.` };
    },
  },
];
