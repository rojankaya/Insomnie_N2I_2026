// Petites fonctions partagées entre les pages.
import { etat } from './state.js';

export const echapper = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function prixEffectif(o) { return o.prix; }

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
