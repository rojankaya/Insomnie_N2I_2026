// Défi n°6 (myDiL) — la page du jumeau numérique de la Chrono-Poche (#/chrono-poche).
// L'objet connecté imaginaire : une console portable de 1989, rafistolée en 2041 avec une IA de poche et un scanner temporel.
// Ses mesures arrivent en direct du serveur (Server-Sent Events). Au-delà d'un seuil, l'objet réagit.
import { annoncer } from './state.js';

const REACTIONS = {
  surchauffe: { titre: 'Surchauffe', texte: 'Le processeur dépasse le seuil : le scanner temporel se coupe et l\'écran passe en mode économie pour refroidir.' },
  batterie: { titre: 'Batterie faible', texte: 'Sous le seuil, la Chrono-Poche se met en veille et lance la recharge solaire.' },
  signal: { titre: 'Signal temporel perdu', texte: 'Sous le seuil, le scanner ne peut plus localiser les souvenirs : ses mesures ne sont plus fiables.' },
};
const NOMS_SALLES = { numerique: 'Numérique', vivant: 'Vivant', cosmos: 'Cosmos', energie: 'Énergie' };

export function pageJumeau(main) {
  main.innerHTML = `
  <div class="jumeau">
    <header class="jumeau-entete">
      <p class="note"><a href="#/">← Plan du musée</a></p>
      <h1>La Chrono-Poche · jumeau numérique</h1>
      <p>Une console portable de 1989, rafistolée en 2041 avec une IA de poche, une antenne et un <strong>scanner temporel</strong> qui repère les souvenirs dans les salles du musée.
      Elle mesure la <strong>température de son processeur</strong>, sa <strong>batterie</strong> et la <strong>force du signal temporel</strong>.
      Au-delà de <strong>60 °C</strong>, elle surchauffe : son scanner se coupe et son écran passe en mode économie.</p>
    </header>

    <div class="jumeau-grille">
      <section class="carte jumeau-ecran" id="j-ecran" aria-labelledby="t-ecran">
        <h2 id="t-ecran">L'appareil</h2>
        <div class="j-console" aria-hidden="true"><div class="j-vitre" id="j-vitre">CHRONO-POCHE<br>SCANNER : ACTIF</div></div>
        <p class="j-etat" id="j-etat" role="status">Connexion à l'appareil…</p>
        <button type="button" id="j-simuler">Simuler un dépassement</button>
        <p class="note" id="j-simulation">Fait monter la température au-delà de 60 °C pendant 20 secondes, sur les vraies données en direct.</p>
      </section>

      <section class="carte" aria-labelledby="t-mesures">
        <h2 id="t-mesures">Mesures en direct</h2>
        <div id="j-mesures"></div>
        <svg class="j-courbe" id="j-courbe" viewBox="0 0 300 80" preserveAspectRatio="none" role="img" aria-label="Évolution de la température du processeur"></svg>
        <p class="note">Température des 60 dernières secondes · la ligne rouge marque le seuil de 60 °C. Mise à jour toutes les 2 s · <span id="j-heure">—</span></p>
      </section>

      <section class="carte" aria-labelledby="t-scanner">
        <h2 id="t-scanner">Scanner temporel</h2>
        <p class="note">Intensité du signal des souvenirs dans chaque salle.</p>
        <div id="j-scanner"></div>
      </section>

      <section class="carte" aria-labelledby="t-seuils">
        <h2 id="t-seuils">Seuils et réactions</h2>
        <table class="j-seuils">
          <thead><tr><th>Mesure</th><th>Seuil</th><th>Réaction de l'objet</th></tr></thead>
          <tbody>
            <tr data-alerte="surchauffe"><td>Température du processeur</td><td class="nombre">&gt; 60 °C</td><td>Surchauffe : le scanner se coupe, l'écran passe en mode économie</td></tr>
            <tr data-alerte="batterie"><td>Batterie</td><td class="nombre">&lt; 15 %</td><td>Veille et recharge solaire automatique</td></tr>
            <tr data-alerte="signal"><td>Signal temporel</td><td class="nombre">&lt; −85 dBm</td><td>Perte du signal : le scanner n'est plus fiable</td></tr>
          </tbody>
        </table>
      </section>
    </div>
  </div>`;

  const $ = (s) => main.querySelector(s);
  const historique = [];
  let alertesAvant = '';
  let source = null, secours = null;

  function jauge(nom, valeur, unite, min, max, seuil, depasse) {
    const pc = Math.max(0, Math.min(100, ((valeur - min) / (max - min)) * 100));
    const ps = ((seuil - min) / (max - min)) * 100;
    return `<div class="j-jauge ${depasse ? 'alerte' : ''}">
      <p><span>${nom}</span><strong>${valeur} ${unite}</strong></p>
      <div class="j-barre"><span style="width:${pc}%"></span><i style="left:${ps}%" title="seuil"></i></div>
    </div>`;
  }

  function afficher(t) {
    const al = t.alertes || [];
    const surchauffe = al.includes('surchauffe');
    $('#j-mesures').innerHTML =
      jauge('Température du processeur', t.tempCpu, '°C', 30, 80, t.seuils.tempCpu, surchauffe)
      + jauge('Batterie', t.batterie, `%${t.enCharge ? ' · en charge' : ''}`, 0, 100, t.seuils.batterie, al.includes('batterie'))
      + jauge('Signal temporel', t.signal, 'dBm', -100, -40, t.seuils.signal, al.includes('signal'));
    // réaction de l'objet : en surchauffe, le scanner se coupe
    $('#j-scanner').innerHTML = Object.entries(t.scanner).map(([s, v]) => `<div class="j-jauge ${surchauffe ? 'coupe' : ''}">
      <p><span>${NOMS_SALLES[s] || s}</span><strong>${surchauffe ? 'coupé' : `${v} %`}</strong></p>
      <div class="j-barre"><span style="width:${surchauffe ? 0 : v}%"></span></div></div>`).join('');
    $('#j-ecran').classList.toggle('alerte', al.length > 0);
    $('#j-vitre').innerHTML = surchauffe ? 'SURCHAUFFE !<br>SCANNER COUPÉ<br>MODE ÉCONOMIE'
      : `CHRONO-POCHE<br>SCANNER : ACTIF<br>${(NOMS_SALLES[t.signalLePlusFort] || '').toUpperCase()} : SIGNAL FORT`;
    $('#j-etat').innerHTML = al.length
      ? al.map((a) => `<strong>${REACTIONS[a].titre}.</strong> ${REACTIONS[a].texte}`).join('<br>')
      : 'Tout va bien : toutes les mesures sont sous leurs seuils.';
    main.querySelectorAll('[data-alerte]').forEach((tr) => tr.classList.toggle('actif', al.includes(tr.dataset.alerte)));
    $('#j-simuler').disabled = t.simulation > 0;
    $('#j-simulation').textContent = t.simulation > 0 ? `Dépassement simulé en cours : encore ${t.simulation} s.` : 'Fait monter la température au-delà de 60 °C pendant 20 secondes, sur les vraies données en direct.';
    $('#j-heure').textContent = new Date(t.t).toLocaleTimeString('fr-FR');
    const cle = al.join(',');
    if (cle !== alertesAvant) { annoncer(al.length ? `Alerte Chrono-Poche : ${al.map((a) => REACTIONS[a].titre).join(', ')}.` : 'Chrono-Poche : retour à la normale.'); alertesAvant = cle; }
    // courbe de température (30 dernières mesures)
    historique.push(t.tempCpu);
    if (historique.length > 30) historique.shift();
    const y = (v) => 80 - ((v - 30) / 50) * 80;
    const pts = historique.map((v, i) => `${(i / 29) * 300},${y(v).toFixed(1)}`).join(' ');
    $('#j-courbe').innerHTML = `<line x1="0" x2="300" y1="${y(t.seuils.tempCpu)}" y2="${y(t.seuils.tempCpu)}" class="j-seuil"/><polyline points="${pts}" class="j-ligne"/>`;
  }

  function connecter() {
    try {
      source = new EventSource('/api/chrono-poche/stream');
      source.onmessage = (e) => { try { afficher(JSON.parse(e.data)); } catch { /* message illisible */ } };
      source.onerror = () => {
        // pas de flux en direct : on interroge le serveur toutes les 2 s
        if (!secours) secours = setInterval(() => fetch('/api/chrono-poche/etat').then((r) => r.json()).then(afficher).catch(() => {}), 2000);
      };
    } catch { /* EventSource indisponible */ }
  }
  $('#j-simuler').addEventListener('click', async () => {
    $('#j-simuler').disabled = true;
    try { afficher(await (await fetch('/api/chrono-poche/simuler', { method: 'POST' })).json()); }
    catch { $('#j-etat').textContent = 'Le serveur de l\'appareil ne répond pas.'; $('#j-simuler').disabled = false; }
  });
  connecter();
  return () => { source?.close(); clearInterval(secours); };
}
