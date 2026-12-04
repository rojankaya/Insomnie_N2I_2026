// Musée des Souvenirs du Futur — serveur Node.js sans dépendance
// Sert le site statique (dossier public/) et une petite API :
//   GET  /api/scores            classement du labyrinthe (défi n°11)
//   POST /api/scores            enregistrer un score {pseudo, score}
//   GET  /api/chrono-poche/stream  télémétrie de l'assistant Chrono-Poche en direct (SSE, défi n°6)
//   GET  /api/chrono-poche/etat    dernière télémétrie (secours si SSE indisponible)
//   POST /api/chrono-poche/simuler simule une surchauffe de 20 s (bouton « Simuler un dépassement »)
//   GET  /api/pingu-visuel         chemin du visuel officiel de Pingu s'il existe

'use strict';
const http = require('http');
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const DATA = path.join(__dirname, 'data');
const SCORES_FILE = path.join(DATA, 'scores.json');
// derrière un hébergeur (proxy), mettre TRUST_PROXY=1 pour lire la vraie adresse du visiteur dans X-Forwarded-For
const TRUST_PROXY = process.env.TRUST_PROXY === '1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

// ---------- utilitaires ----------
function envoyerJSON(res, code, obj) {
  res.writeHead(code, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function lireCorps(req, limite = 10_000) {
  return new Promise((resolve, reject) => {
    let taille = 0;
    const morceaux = [];
    req.on('data', (c) => {
      taille += c.length;
      if (taille > limite) { reject(new Error('trop gros')); req.removeAllListeners('data'); req.resume(); return; }
      morceaux.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(morceaux).toString('utf8') || '{}')); }
      catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

// ---------- classement du labyrinthe ----------
// le classement est gardé en mémoire : le fichier n'est lu qu'une fois, puis seulement réécrit
let scoresEnMemoire = null;
function lireScores() {
  if (!scoresEnMemoire) {
    try { scoresEnMemoire = JSON.parse(fs.readFileSync(SCORES_FILE, 'utf8')); } catch { scoresEnMemoire = []; }
    if (!Array.isArray(scoresEnMemoire)) scoresEnMemoire = [];
  }
  return scoresEnMemoire;
}
function ecrireScores(scores) {
  scoresEnMemoire = scores;
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(SCORES_FILE, JSON.stringify(scores, null, 2));
}

async function postScore(req, res) {
  let corps;
  try { corps = await lireCorps(req); } catch { return envoyerJSON(res, 400, { erreur: 'JSON invalide' }); }
  const pseudo = String(corps.pseudo || '').replace(/[^\p{L}\p{N} _\-.]/gu, '').trim().slice(0, 20);
  const score = Number(corps.score);
  // Vérification minimale : un score impossible est refusé
  if (!pseudo) return envoyerJSON(res, 400, { erreur: 'Pseudo manquant' });
  if (!Number.isInteger(score) || score < 0 || score > 5000) return envoyerJSON(res, 400, { erreur: 'Score invalide' });
  const scores = [...lireScores()];
  scores.push({ pseudo, score, date: new Date().toISOString() });
  scores.sort((a, b) => b.score - a.score);
  const top = scores.slice(0, 50);
  ecrireScores(top);
  envoyerJSON(res, 201, { classement: top.slice(0, 10) });
}

// ---------- Chrono-Poche : jumeau numérique de l'assistant (défi n°6) ----------
// L'objet connecté imaginé : une vieille console portable retapée en 2041, avec une IA de poche
// et un « scanner temporel » qui capte où se cachent les souvenirs du musée.
// Le serveur simule sa télémétrie comme si elle venait de l'appareil, et la diffuse en direct (SSE).
const SALLES_SCAN = ['numerique', 'vivant', 'cosmos', 'energie'];
const clientsSSE = new Set();
const appareil = {
  batterie: 87,          // %
  enCharge: false,
  signal: -62,           // dBm
  tempCpu: 39,           // °C
  scanner: Object.fromEntries(SALLES_SCAN.map((s) => [s, 30 + Math.random() * 50])), // intensité du signal temporel, 0-100
  simulationJusqua: 0,   // fin de la surchauffe simulée (horodatage)
};
// Seuils de l'objet : au-delà, il réagit (voir la page du jumeau numérique, #/chrono-poche)
const SEUILS = { tempCpu: 60, batterie: 15, signal: -85 };
const DUREE_SIMULATION = 20000;

function borne(v, min, max) { return Math.max(min, Math.min(max, v)); }
function derive(v, pas, min, max) { return borne(v + (Math.random() - 0.5) * pas, min, max); }

function tickAppareil() {
  const a = appareil;
  if (a.batterie < 15) a.enCharge = true;
  if (a.batterie > 98) a.enCharge = false;
  a.batterie = borne(a.batterie + (a.enCharge ? 1.5 : -0.08), 0, 100);
  a.signal = derive(a.signal, 3, -90, -45);
  if (Date.now() < a.simulationJusqua) a.tempCpu = borne(a.tempCpu + 6 + Math.random() * 3, 0, 79);   // surchauffe simulée
  else if (a.tempCpu > 58) a.tempCpu -= 3.5;                                                             // il refroidit
  else a.tempCpu = derive(a.tempCpu + (40 + clientsSSE.size * 0.5 - a.tempCpu) * 0.05, 0.6, 32, 58);
  for (const s of SALLES_SCAN) a.scanner[s] = derive(a.scanner[s], 9, 0, 100);
}

function telemetrie() {
  const a = appareil;
  const plusFort = SALLES_SCAN.reduce((m, s) => (a.scanner[s] > a.scanner[m] ? s : m), SALLES_SCAN[0]);
  return {
    id: 'chrono-poche-01',
    t: new Date().toISOString(),
    batterie: Math.round(a.batterie),
    enCharge: a.enCharge,
    signal: Math.round(a.signal),
    tempCpu: +a.tempCpu.toFixed(1),
    scanner: Object.fromEntries(SALLES_SCAN.map((s) => [s, Math.round(a.scanner[s])])),
    signalLePlusFort: plusFort,
    connectes: clientsSSE.size,
    seuils: SEUILS,
    alertes: [
      ...(a.tempCpu > SEUILS.tempCpu ? ['surchauffe'] : []),
      ...(a.batterie < SEUILS.batterie ? ['batterie'] : []),
      ...(a.signal < SEUILS.signal ? ['signal'] : []),
    ],
    simulation: Date.now() < a.simulationJusqua ? Math.ceil((a.simulationJusqua - Date.now()) / 1000) : 0,
  };
}

function diffuser() {
  const msg = `data: ${JSON.stringify(telemetrie())}\n\n`;
  for (const res of clientsSSE) res.write(msg);
}

setInterval(() => { tickAppareil(); diffuser(); }, 2000);

function streamAppareil(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 3000\n\n');
  res.write(`data: ${JSON.stringify(telemetrie())}\n\n`);
  clientsSSE.add(res);
  req.on('close', () => clientsSSE.delete(res));
}

// ---------- fichiers statiques ----------
// Petit cache en mémoire : chaque fichier est lu (et compressé) une seule fois, puis relu seulement s'il a changé sur le disque.
const cacheFichiers = new Map(); // chemin -> { mtime, contenu, gzip, etag }
const COMPRESSIBLES = new Set(['.html', '.css', '.js', '.json', '.svg', '.txt']);

function lireFichier(fichier, suite) {
  fs.stat(fichier, (err, st) => {
    if (err || !st.isFile()) return suite(err || new Error('pas un fichier'));
    const enCache = cacheFichiers.get(fichier);
    if (enCache && enCache.mtime === st.mtimeMs && enCache.taille === st.size) return suite(null, enCache);
    fs.readFile(fichier, (err2, contenu) => {
      if (err2) return suite(err2);
      const ext = path.extname(fichier);
      const entree = {
        mtime: st.mtimeMs,
        taille: st.size,
        contenu,
        gzip: COMPRESSIBLES.has(ext) && contenu.length > 1024 ? zlib.gzipSync(contenu) : null,
        etag: `W/"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`,
      };
      cacheFichiers.set(fichier, entree);
      suite(null, entree);
    });
  });
}

function envoyerFichier(req, res, code, ext, f, entetes) {
  const gz = f.gzip && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  res.writeHead(code, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    ...(f.gzip ? { Vary: 'Accept-Encoding' } : {}),
    ...(gz ? { 'Content-Encoding': 'gzip' } : {}),
    ...entetes,
  });
  res.end(req.method === 'HEAD' ? undefined : gz ? f.gzip : f.contenu);
}

function servirStatique(req, res, cheminUrl) {
  let rel;
  // une adresse mal encodée (ex. /%E0%A4%A) faisait planter tout le serveur
  try { rel = decodeURIComponent(cheminUrl); } catch { return page404(req, res); }
  if (rel.includes('\0')) return page404(req, res);
  if (rel.endsWith('/')) rel += 'index.html';
  const fichier = path.normalize(path.join(PUBLIC, rel));
  // le fichier doit être DANS public/ (et pas dans un dossier voisin nommé public-xxx)
  if (!fichier.startsWith(PUBLIC + path.sep)) return page404(req, res);
  lireFichier(fichier, (err, f) => {
    if (err) return page404(req, res);
    const ext = path.extname(fichier);
    const entetes = { 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300', ETag: f.etag };
    // le navigateur a déjà la bonne version : rien à renvoyer
    if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, entetes); return res.end(); }
    envoyerFichier(req, res, 200, ext, f, entetes);
  });
}

function page404(req, res) {
  lireFichier(path.join(PUBLIC, '404.html'), (err, f) => {
    if (err) { res.writeHead(404, { 'Content-Type': MIME['.html'] }); return res.end('Rien ne va plus : page introuvable.'); }
    envoyerFichier(req, res, 404, '.html', f, {});
  });
}

// limite anti-spam : 10 scores par minute et par adresse IP
const envois = new Map();
function tropDEnvois(req) {
  // X-Forwarded-For peut être inventé par n'importe qui : on ne le croit que derrière un proxy de confiance
  const ip = (TRUST_PROXY && req.headers['x-forwarded-for']?.split(',')[0].trim()) || req.socket.remoteAddress || '?';
  const maintenant = Date.now();
  const recents = (envois.get(ip) || []).filter((t) => maintenant - t < 60_000);
  recents.push(maintenant);
  envois.set(ip, recents);
  if (envois.size > 5000) for (const [cle, t] of envois) if (!t.some((x) => maintenant - x < 60_000)) envois.delete(cle);
  return recents.length > 10;
}

function routeur(req, res) {
  // en-têtes de sécurité de base
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch { return envoyerJSON(res, 400, { erreur: 'Adresse invalide' }); }
  const p = url.pathname;
  if (p === '/api/scores' && req.method === 'POST' && tropDEnvois(req)) return envoyerJSON(res, 429, { erreur: 'Trop de scores envoyés, réessayez dans une minute' });
  if (p === '/api/scores' && req.method === 'GET') return envoyerJSON(res, 200, { classement: lireScores().slice(0, 10) });
  if (p === '/api/scores' && req.method === 'POST') return postScore(req, res);
  if (p === '/api/chrono-poche/stream' && req.method === 'GET') return streamAppareil(req, res);
  if (p === '/api/chrono-poche/etat' && req.method === 'GET') return envoyerJSON(res, 200, telemetrie());
  if (p === '/api/chrono-poche/simuler' && req.method === 'POST') {
    // « Simuler un dépassement » : la température monte au-delà du seuil pendant 20 s, puis l'appareil refroidit
    if (Date.now() >= appareil.simulationJusqua) appareil.simulationJusqua = Date.now() + DUREE_SIMULATION;
    tickAppareil(); diffuser();
    return envoyerJSON(res, 200, telemetrie());
  }
  if (p === '/api/pingu-visuel' && req.method === 'GET') {
    // visuel officiel de Pingu fourni par KPS, s'il a été déposé dans public/img/
    const f = ['pingu-officiel.png', 'pingu-officiel.svg', 'pingu-officiel.webp'].find((n) => fs.existsSync(path.join(PUBLIC, 'img', n)));
    return envoyerJSON(res, 200, { fichier: f ? `/img/${f}` : null });
  }
  if (p.startsWith('/api/')) return envoyerJSON(res, 404, { erreur: 'Route inconnue' });
  if (req.method !== 'GET' && req.method !== 'HEAD') return envoyerJSON(res, 405, { erreur: 'Méthode non autorisée' });
  servirStatique(req, res, p);
}

const serveur = http.createServer((req, res) => {
  try {
    const r = routeur(req, res);
    if (r && typeof r.catch === 'function') r.catch((e) => erreurInterne(res, e));
  } catch (e) {
    erreurInterne(res, e);
  }
});

function erreurInterne(res, e) {
  console.error('Erreur interne :', e);
  if (!res.headersSent) envoyerJSON(res, 500, { erreur: 'Erreur interne' });
  else res.end();
}

// filet de sécurité : une erreur imprévue est journalisée au lieu d'arrêter le musée en pleine nuit
process.on('uncaughtException', (e) => console.error('Erreur non rattrapée :', e));
process.on('unhandledRejection', (e) => console.error('Promesse rejetée :', e));

serveur.listen(PORT, () => {
  console.log(`Musée des Souvenirs du Futur : http://localhost:${PORT}`);
});
