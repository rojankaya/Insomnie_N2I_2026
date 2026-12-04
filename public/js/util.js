// Petites fonctions partagées entre les pages.
import { etat } from './state.js';

export const echapper = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// force l'affichage d'un caractère en symbole texte, pas en émoji
export const symbole = (c) => `${c}\uFE0E`;

// étiquette d'un objet : objet connecté, légendaire, souvenir du futur ou réussite réelle
export function badgeObjet(o) {
  if (o.special) return '<span class="badge legendaire">Objet connecté</span>';
  if (o.legendaire) return '<span class="badge legendaire">Légendaire</span>';
  return o.futur ? '<span class="badge futur">Souvenir du futur</span>' : '<span class="badge reel">Réussite réelle</span>';
}

// Son court et discret (désactivé par défaut, réglage dans les jeux)
let ctxAudio = null;
export function bip(freq = 660, duree = 0.06) {
  if (!etat.sons) return;
  try {
    ctxAudio = ctxAudio || new AudioContext();
    const o = ctxAudio.createOscillator();
    const g = ctxAudio.createGain();
    o.frequency.value = freq;
    g.gain.value = 0.04;
    o.connect(g).connect(ctxAudio.destination);
    o.start();
    o.stop(ctxAudio.currentTime + duree);
  } catch { /* pas de son, tant pis */ }
}

// Lecture à voix haute (synthèse vocale du navigateur, aucune dépendance)
export const voixDisponible = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
let boutonEnCours = null;
let lectureEnCours = null; // la lecture « officielle » : une lecture arrêtée ne déclenche pas son rappel
export function arreterLecture() {
  if (!voixDisponible()) return;
  lectureEnCours = null;
  window.speechSynthesis.cancel();
  if (boutonEnCours) { boutonEnCours.textContent = boutonEnCours.dataset.libelle || 'Écouter'; boutonEnCours = null; }
}
// finie() est appelée quand la lecture se termine d'elle-même (pas quand on l'arrête)
export function lireAVoixHaute(texte, bouton, finie) {
  if (!voixDisponible()) return;
  const memeBouton = bouton && bouton === boutonEnCours;
  arreterLecture();
  if (memeBouton) return; // deuxième clic : on arrête
  const u = new SpeechSynthesisUtterance(texte);
  u.lang = 'fr-FR';
  const voix = window.speechSynthesis.getVoices().find((v) => v.lang && v.lang.toLowerCase().startsWith('fr'));
  if (voix) u.voice = voix;
  if (bouton) {
    bouton.dataset.libelle = bouton.dataset.libelle || bouton.textContent;
    bouton.textContent = 'Arrêter';
    boutonEnCours = bouton;
  }
  u.onend = () => {
    if (bouton && boutonEnCours === bouton) { bouton.textContent = bouton.dataset.libelle; boutonEnCours = null; }
    if (finie && lectureEnCours === u) { lectureEnCours = null; finie(); }
  };
  lectureEnCours = u;
  window.speechSynthesis.speak(u);
}
