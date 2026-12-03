// Défi n°6 (myDiL Lille) — Ctrl+Alt+Lab : la Vitrine Gardienne
// Objet connecté imaginaire de 2041 : un boîtier de conservation posé dans chaque salle.
// Comme dans les vrais musées, il surveille température, humidité et lumière pour protéger les objets,
// plus la « stabilité temporelle » des souvenirs. Ici c'est son jumeau numérique : le serveur simule
// les mesures et les diffuse à tous les visiteurs en direct (Server-Sent Events).
import { possede } from './state.js';
import { SALLES } from './data.js';
import { echapper } from './util.js';

const SEUILS = {
  temp: { min: 18, max: 22, unite: '°C', nom: 'Température' },
  hum: { min: 40, max: 55, unite: '%', nom: 'Humidité' },
  lux: { min: 0, max: 150, unite: 'lx', nom: 'Lumière' },
  stabilite: { min: 60, max: 100, unite: '%', nom: 'Stabilité temporelle' },
};

function horsZone(m) {
  return Object.entries(SEUILS).filter(([k, s]) => m[k] < s.min || m[k] > s.max).map(([k]) => k);
}

function nomSalle(id) { return SALLES.find((s) => s.id === id)?.nom || id; }

// Connexion aux mesures : SSE, avec une simulation locale de secours si le serveur ne répond pas
function connecter(surMesures) {
  let source = null, secours = null, recu = false;
  const simuler = () => {
    if (secours) return;
    let etatLocal = SALLES.map((s) => ({ id: `vitrine-${s.id}`, salle: s.id, temp: 19.5, hum: 49, lux: 40, visiteurs: 1, stabilite: 90, batterie: 90, signal: -60, incident: null }));
    secours = setInterval(() => {
      etatLocal = etatLocal.map((m) => ({ ...m, t: new Date().toISOString(),
        temp: +(m.temp + (Math.random() - 0.5) * 0.3).toFixed(1), hum: Math.round(m.hum + (Math.random() - 0.5) * 2),
        lux: Math.round(30 + Math.random() * 20), stabilite: Math.round(Math.min(100, Math.max(40, m.stabilite + (Math.random() - 0.5) * 4))) }));
      surMesures(etatLocal, 'local');
    }, 2000);
  };
  try {
    source = new EventSource('/api/vitrine/stream');
    source.onmessage = (e) => { recu = true; try { surMesures(JSON.parse(e.data), 'serveur'); } catch { /* message illisible */ } };
    source.onerror = () => { if (!recu || source.readyState === EventSource.CLOSED) { source.close(); simuler(); } };
  } catch { simuler(); }
  return () => { source?.close(); clearInterval(secours); };
}

export function miniVitrine(conteneur, salleId) {
  if (!SALLES.some((s) => s.id === salleId)) return undefined;
  if (!possede('vitrine-gardienne')) {
    conteneur.innerHTML = '<p class="note">Aucune Vitrine Gardienne ne surveille cette salle. <a href="#/boutique">Elle est en vente à la boutique</a>.</p>';
    return undefined;
  }
  conteneur.innerHTML = '<div class="mini-vitrine" aria-live="off"><span>Vitrine Gardienne : connexion…</span></div>';
  const boite = conteneur.querySelector('.mini-vitrine');
  return connecter((mesures) => {
    const m = mesures.find((x) => x.salle === salleId);
    if (!m) return;
    const alertes = horsZone(m);
    boite.innerHTML = `<span><strong>Vitrine Gardienne</strong> <span class="${alertes.length ? 'etat-alerte' : 'etat-ok'}">${alertes.length ? '⚠ alerte' : '✔ conditions sûres'}</span></span>
      <span>${m.temp} °C</span><span>${m.hum} % d'humidité</span><span>${m.lux} lx</span><span>Stabilité temporelle ${m.stabilite} %</span>
      <span><a href="#/vitrine">Détails</a></span>`;
  });
}

export function pageVitrine(main) {
  main.innerHTML = `
    <h1>Les Vitrines Gardiennes</h1>
    <p>En 2041, chaque salle de musée reçoit une Vitrine Gardienne : un boîtier qui protège les objets en surveillant leur environnement.
    Vous voyez ici son <strong>jumeau numérique</strong> : les mêmes données que l'appareil enverrait, simulées en direct par le serveur et partagées par tous les visiteurs.</p>
    ${possede('vitrine-gardienne') ? '<p class="succes">Vous possédez la Vitrine Gardienne : ses mesures s\'affichent aussi dans chaque salle.</p>'
      : '<p class="note">Achetez la Vitrine Gardienne à la <a href="#/boutique">boutique</a> pour voir ses mesures directement dans les salles.</p>'}
    <p id="liaison" class="note">Connexion aux capteurs…</p>
    <div class="grille" id="capteurs"></div>

    <h2>Alertes</h2>
    <ul id="alertes" aria-live="polite"><li class="note">Aucune alerte pour l'instant.</li></ul>

    <h2>Fiche technique (prototype 2041, composants de 2026)</h2>
    <table>
      <tbody>
        <tr><th scope="row">Microcontrôleur</th><td>ESP32 (Wi-Fi + Bluetooth basse consommation)</td></tr>
        <tr><th scope="row">Température et humidité</th><td>Capteur BME280 (I²C)</td></tr>
        <tr><th scope="row">Lumière</th><td>Capteur BH1750, en lux (I²C)</td></tr>
        <tr><th scope="row">Comptage de visiteurs</th><td>Capteur de distance à temps de vol à l'entrée de la salle</td></tr>
        <tr><th scope="row">Stabilité temporelle</th><td>Chrono-résonateur (composant de 2041, non disponible en 2026)</td></tr>
        <tr><th scope="row">Alimentation</th><td>Batterie lithium 2000 mAh, mesure toutes les 2 s, mise en veille entre deux mesures</td></tr>
        <tr><th scope="row">Seuils de conservation</th><td>18-22 °C · 40-55 % d'humidité · moins de 150 lx · stabilité ≥ 60 %</td></tr>
      </tbody>
    </table>

    <h2>Dernier message reçu</h2>
    <pre class="json" id="json">—</pre>`;

  const zone = main.querySelector('#capteurs');
  const liaison = main.querySelector('#liaison');
  const listeAlertes = main.querySelector('#alertes');
  const json = main.querySelector('#json');
  const historique = {};
  const enAlerte = {};

  function ajouterAlerte(texte) {
    if (listeAlertes.querySelector('.note')) listeAlertes.innerHTML = '';
    const li = document.createElement('li');
    li.textContent = `${new Date().toLocaleTimeString('fr-FR')} · ${texte}`;
    listeAlertes.prepend(li);
    while (listeAlertes.children.length > 8) listeAlertes.lastChild.remove();
  }

  function courbe(canvas, valeurs) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#3a4a6e'; ctx.lineWidth = 1;
    const ySeuil = h - (60 / 100) * h;
    ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(0, ySeuil); ctx.lineTo(w, ySeuil); ctx.stroke(); ctx.setLineDash([]);
    if (valeurs.length < 2) return;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.beginPath();
    valeurs.forEach((v, i) => { const x = (i / 59) * w, y = h - (v / 100) * h; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.stroke();
  }

  const fermer = connecter((mesures, origine) => {
    liaison.textContent = origine === 'serveur' ? 'Mesures en direct depuis le serveur (toutes les 2 secondes).' : 'Serveur injoignable : simulation locale de secours.';
    json.textContent = JSON.stringify(mesures[0], null, 2);
    if (!zone.children.length) {
      zone.innerHTML = mesures.map((m) => `<article class="carte" id="c-${m.salle}">
        <h3>${echapper(nomSalle(m.salle))}</h3>
        <p class="etat"></p>
        <dl class="capteur"></dl>
        <canvas width="240" height="60" aria-hidden="true"></canvas>
        <p class="note">Courbe : stabilité temporelle sur 2 minutes (pointillés : seuil de 60 %).</p>
      </article>`).join('');
    }
    for (const m of mesures) {
      const carte = zone.querySelector(`#c-${m.salle}`);
      if (!carte) continue;
      const alertes = horsZone(m);
      carte.querySelector('.etat').innerHTML = alertes.length
        ? `<span class="etat-alerte">⚠ Alerte : ${alertes.map((k) => SEUILS[k].nom.toLowerCase()).join(', ')}</span>`
        : '<span class="etat-ok">✔ Conditions sûres</span>';
      carte.querySelector('.capteur').innerHTML = `
        <dt>Température</dt><dd>${m.temp} °C</dd>
        <dt>Humidité</dt><dd>${m.hum} %</dd>
        <dt>Lumière</dt><dd>${m.lux} lx</dd>
        <dt>Visiteurs</dt><dd>${m.visiteurs}</dd>
        <dt>Stabilité temporelle</dt><dd>${m.stabilite} %</dd>
        <dt>Batterie · signal</dt><dd>${m.batterie} % · ${m.signal} dBm</dd>`;
      historique[m.salle] = [...(historique[m.salle] || []), m.stabilite].slice(-60);
      courbe(carte.querySelector('canvas'), historique[m.salle]);
      // une alerte n'est annoncée qu'au moment où elle commence
      const cle = alertes.join(',');
      if (cle && cle !== enAlerte[m.salle]) {
        ajouterAlerte(`${nomSalle(m.salle)} : ${alertes.map((k) => `${SEUILS[k].nom} ${m[k]} ${SEUILS[k].unite} (zone sûre ${SEUILS[k].min}-${SEUILS[k].max})`).join(' ; ')}`);
      }
      enAlerte[m.salle] = cle;
    }
  });
  return fermer;
}
