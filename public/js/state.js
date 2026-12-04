// État du visiteur : réserve de Chronos, objets achetés, réglages.
// Sauvegardé dans le navigateur (localStorage). Si le stockage est indisponible,
// le musée fonctionne quand même : l'état reste en mémoire le temps de la visite.

const CLE = 'insomnie-n2i-2026-v1';
const DEFAUT = {
  chronos: 60,          // on commence avec un peu de quoi jouer
  objets: [],           // ids des objets achetés (exposés dans les salles)
  mysteres: [],         // ids des mémoires mystère débloquées au casino
  visiteLibre: false,   // mode accessibilité : tout voir sans jouer
  sons: false,
  // statistiques du casino, pour le salon des probabilités
  stats: { tours: 0, gains: 0, sorties: {}, slots: { tours: 0, gains: 0 }, blackjack: { mains: 0, gains: 0 }, pari: { manches: 0, gains: 0 }, parties: 0 },
  journal: [],          // dernières entrées « + 12 Chronos (réserves du musée) »
};

function charger() {
  try {
    const brut = localStorage.getItem(CLE);
    if (!brut) return structuredClone(DEFAUT);
    const lu = JSON.parse(brut);
    // copie profonde : sinon les statistiques partagent des objets avec DEFAUT et « Recommencer » ne remet pas tout à zéro
    return { ...structuredClone(DEFAUT), ...lu, stats: { ...structuredClone(DEFAUT.stats), ...(lu.stats || {}) } };
  } catch {
    return structuredClone(DEFAUT);
  }
}

export const etat = charger();
const abonnes = new Set();

export function sauver() {
  try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* stockage indisponible */ }
  for (const f of abonnes) f(etat);
}

export function abonner(f) { abonnes.add(f); return () => abonnes.delete(f); }

function noter(texte) {
  etat.journal.unshift({ texte, t: Date.now() });
  etat.journal = etat.journal.slice(0, 8);
}

export function gagner(n, raison) {
  n = Math.max(0, Math.round(n));
  if (!n) return 0;
  etat.chronos += n;
  noter(`+${n} Chronos · ${raison}`);
  sauver();
  annoncer(`${n} Chronos gagnés (${raison}). Réserve : ${etat.chronos}.`);
  return n;
}

export function depenser(n, raison) {
  n = Math.round(n);
  if (n <= 0 || etat.chronos < n) return false;
  etat.chronos -= n;
  noter(`−${n} Chronos · ${raison}`);
  sauver();
  return true;
}

export function possede(id) { return etat.objets.includes(id); }

export function reinitialiser() {
  Object.assign(etat, structuredClone(DEFAUT));
  sauver();
}

// Annonce pour les lecteurs d'écran (zone aria-live dans index.html)
export function annoncer(texte) {
  const zone = document.getElementById('annonce');
  if (!zone) return;
  zone.textContent = '';
  setTimeout(() => { zone.textContent = texte; }, 50);
}
