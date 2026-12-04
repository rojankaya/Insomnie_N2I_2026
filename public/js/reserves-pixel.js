// Les Réserves en pixel art : chaque sprite fait 16 × 16 pixels, affiché en double (une case = 32 px).
// Les dessins sont écrits en texte (un caractère = un pixel, « . » = transparent), puis peints une seule fois
// dans de petits canvas mis en cache. Un contour sombre est ajouté automatiquement autour des personnages.

const T = 16;      // taille d'un sprite en pixels
const ECH = 2;     // un pixel du sprite = 2 × 2 pixels à l'écran

const PALETTE = {
  k: '#2b1e16', z: '#fffaf0', q: 'rgba(43, 30, 22, .22)',
  w: '#c98f55', W: '#a86f3c', d: '#7d4f28', x: '#5a3a20',
  c: '#d4a26a', C: '#b07f47', t: '#f0e2b8',
  o: '#f6c945', O: '#d99a1e', l: '#fff3b0',
  m: '#a9b6c2', M: '#6f7c8a', s: '#dfe7ee',
  R: '#e86a5a', D: '#b4473d', e: '#fff6cf', E: '#2b1e16', y: '#ffd84a',
  n: '#f5c9a0', h: '#3f9a78', H: '#2c7259', u: '#4f86c6', v: '#5b4636', p: '#9a6b44',
  Y: '#f2c14e', K: '#3a2c22',
  // livres et boîtes des étagères (permutés selon l'étagère)
  1: '#e0705a', 2: '#5d9bd0', 3: '#f2c14e', 4: '#74b866', 5: '#a681cf',
};

const DESSINS = {
  etagere: [
    'kkkkkkkkkkkkkkkk',
    'kwwwwwwwwwwwwwwk',
    'kxxxxxxxxxxxxxxk',
    'kx11x22x333x44xk',
    'kx11x22x333x44xk',
    'kx11x22x333x44xk',
    'kx11x22x333x44xk',
    'kWWWWWWWWWWWWWWk',
    'kddddddddddddddk',
    'kxxxxxxxxxxxxxxk',
    'kx5555xx111x22xk',
    'kx5tt5xx111x22xk',
    'kx5555xx111x22xk',
    'kWWWWWWWWWWWWWWk',
    'kddddddddddddddk',
    'kkkkkkkkkkkkkkkk',
  ],
  cartons: [
    '................',
    '................',
    '................',
    '...kkkkkkkkk....',
    '...kccctccck....',
    '...kccctccck....',
    '...kCCCtCCCk....',
    '.kkkkkkkkkkkkkk.',
    '.kcctcckccctcck.',
    '.kcctcckccctcck.',
    '.kcctcckccctcck.',
    '.kcctcckccctcck.',
    '.kCCtCCkCCCtCCk.',
    '.kkkkkkkkkkkkkk.',
    '..qqqqqqqqqqqqq.',
    '................',
  ],
  porte: [
    'kkkkkkkkkkkkkkkk',
    'kddddddddddddddk',
    'kdwwwwwwwwwwwwdk',
    'kdwwwwwwwwwwwwdk',
    'kdwwwwwwwwwwwwdk',
    'kdwwwwwwwwwwwwdk',
    'kdwwwwwwwwwwwwdk',
    'kdwwwwwwwwwwwwdk',
    'kdwwwwwwwwwwwwdk',
    'kdwwwwwwwwwwwwdk',
    'kdwwwwwwwwwwwwdk',
    'kdwWWWWWWWWWWwdk',
    'kdwwwwwwwwwwoodk',
    'kdwwwwwwwwwwwwdk',
    'kddddddddddddddk',
    'kkkkkkkkkkkkkkkk',
  ],
  monteCharge: [
    'kkkkkkkkkkkkkkkk',
    'kYKYKYKYKYKYKYKk',
    'kMMMMMMMMMMMMMMk',
    'kMmmmmmMMmmmmmMk',
    'kMmmzmmMMmmmmmMk',
    'kMmzzzmMMmmmmmMk',
    'kMzzzzzMMmmmmmMk',
    'kMmmmmmMMzzzzzMk',
    'kMmmmmmMMmzzzmMk',
    'kMmmmmmMMmmzmmMk',
    'kMmmmmmMMmmmmmMk',
    'kMmmmmmMMmmmmmMk',
    'kMMMMMMMMMMMMMMk',
    'kYKYKYKYKYKYKYKk',
    'kKYKYKYKYKYKYKYk',
    'kkkkkkkkkkkkkkkk',
  ],
  coffre: [
    '................',
    '................',
    '...kkkkkkkkkk...',
    '..kOooooooooOk..',
    '..kollllllllok..',
    '..kOooooooooOk..',
    '..kkkkkkkkkkkk..',
    '..kOOOkzzkOOOk..',
    '..kookkzzkkook..',
    '..kooooooooook..',
    '..kOOOOOOOOOOk..',
    '..kkkkkkkkkkkk..',
    '...qqqqqqqqqq...',
    '................',
    '................',
    '................',
  ],
  // personnages : pas de contour dans le dessin, il est ajouté automatiquement
  explorateur: [
    '................',
    '......hhhh......',
    '.....hhhhhhhh...',
    '.....HHHHHH.....',
    '.....nnnnEn.....',
    '.....nnnnnn.....',
    '......nnnn......',
    '....ppuuuuu.....',
    '....ppuuuuuun...',
    '....ppuuuuuu....',
    '.....vvvvvv.....',
    '.....vv..vv.....',
    '.....vv..vv.....',
    '....kkk..kkk....',
    '................',
    '................',
  ],
  gardien: [
    '.......y........',
    '.......M........',
    '.....RRRRRR.....',
    '....RRRRRRRR....',
    '...RReeeeeeRR...',
    '...RReeeeeeRR...',
    '...RRRRRRRRRR...',
    '...DRRRRRRRRD...',
    '..mDRRzzzzRRDm..',
    '..mDRRRRRRRRDm..',
    '...DDRRRRRRDD...',
    '....DDDDDDDD....',
    '....mm....mm....',
    '...MMM....MMM...',
    '................',
    '................',
  ],
};

// chiffres 3 × 5 pour les plaques des portes d'archives
const CHIFFRES = {
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '011', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'], '?': ['111', '001', '011', '000', '010'],
};

const cache = new Map();

function nouveauCanvas(l = T * ECH, h = l) {
  const c = document.createElement('canvas');
  c.width = l; c.height = h;
  return c;
}

// peint un dessin texte ; options : couleurs remplacées, miroir horizontal, contour automatique
function peindre(lignes, { couleurs = {}, miroir = false, contour = false } = {}) {
  const pal = { ...PALETTE, ...couleurs };
  const plein = (x, y) => x >= 0 && y >= 0 && x < T && y < T && lignes[y][x] !== '.';
  const c = nouveauCanvas();
  const g = c.getContext('2d');
  const point = (x, y, coul) => { g.fillStyle = coul; g.fillRect((miroir ? T - 1 - x : x) * ECH, y * ECH, ECH, ECH); };
  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) {
      const ch = lignes[y][x];
      if (ch !== '.') point(x, y, pal[ch] || '#f0f');
      else if (contour && (plein(x - 1, y) || plein(x + 1, y) || plein(x, y - 1) || plein(x, y + 1))) point(x, y, PALETTE.k);
    }
  }
  return c;
}

function memo(cle, fabriquer) {
  if (!cache.has(cle)) cache.set(cle, fabriquer());
  return cache.get(cle);
}

// parquet : planches horizontales, joints décalés d'une rangée à l'autre (deux variantes)
function parquet(variante) {
  const c = nouveauCanvas();
  const g = c.getContext('2d');
  const teintes = ['#ead0a4', '#e2c493', '#ecd5ab', '#dfbf8c'];
  for (let r = 0; r < 4; r++) {
    g.fillStyle = teintes[(r + variante) % 4];
    g.fillRect(0, r * 4 * ECH, T * ECH, 4 * ECH);
    g.fillStyle = '#c9a06e';
    g.fillRect(0, (r * 4 + 3) * ECH, T * ECH, ECH);                       // joint horizontal
    g.fillRect(((r * 5 + variante * 7) % 14 + 1) * ECH, r * 4 * ECH, ECH, 3 * ECH); // joint de bout
  }
  return c;
}

// mur du bâtiment (le bord des réserves) : des briques
function briques() {
  const c = nouveauCanvas();
  const g = c.getContext('2d');
  g.fillStyle = '#7a6656'; g.fillRect(0, 0, T * ECH, T * ECH);
  for (let r = 0; r < 4; r++) {
    for (let b = -1; b < 3; b++) {
      const x = b * 8 + (r % 2 ? 4 : 0);
      g.fillStyle = (r + b) % 3 ? '#a4826a' : '#b08f75';
      g.fillRect((x + 1) * ECH, (r * 4 + 1) * ECH, 6 * ECH, 2 * ECH);
      g.fillStyle = '#c4a58a';
      g.fillRect((x + 1) * ECH, (r * 4 + 1) * ECH, 6 * ECH, ECH / 2);
    }
  }
  return c;
}

// ---------- ce que le jeu utilise ----------
export const TAILLE = T * ECH;

export function sprite(nom, x = 0, y = 0) {
  const v = Math.abs((x * 73856093) ^ (y * 19349663)) % 6; // variante stable selon la case
  if (nom === 'sol') return memo(`sol${v % 2}`, () => parquet(v % 2));
  if (nom === 'bord') return memo('bord', briques);
  if (nom === 'etagere') {
    // les livres changent de couleur et l'étagère se retourne, pour que le mur ne soit pas répétitif
    const rotation = v % 3;
    const couleurs = Object.fromEntries([1, 2, 3, 4, 5].map((i) => [i, PALETTE[((i - 1 + rotation) % 5) + 1]]));
    return memo(`etagere${v}`, () => peindre(DESSINS.etagere, { couleurs, miroir: v >= 3 }));
  }
  if (nom === 'cartons') return memo('cartons', () => peindre(DESSINS.cartons));
  if (nom === 'porte') return memo('porte', () => peindre(DESSINS.porte));
  if (nom === 'monteCharge') return memo('monteCharge', () => peindre(DESSINS.monteCharge));
  if (nom === 'coffre') return memo('coffre', () => peindre(DESSINS.coffre));
  return null;
}

export function explorateur(versGauche, couleurs = {}) {
  const cle = `explorateur${versGauche ? 'G' : 'D'}${JSON.stringify(couleurs)}`;
  return memo(cle, () => peindre(DESSINS.explorateur, { miroir: versGauche, contour: true, couleurs }));
}

// gardien : l'œil regarde dans sa direction de marche ; étourdi, il devient gris avec des yeux en croix
export function gardien(dx, etourdi) {
  return memo(`gardien${dx}${etourdi ? 'z' : ''}`, () => {
    const couleurs = etourdi ? { R: '#9aa3ad', D: '#6d7680', y: '#6d7680', e: '#dfe4e8' } : {};
    const c = peindre(DESSINS.gardien, { contour: true, couleurs });
    const g = c.getContext('2d');
    g.fillStyle = PALETTE.E;
    if (etourdi) {
      for (const [x, y] of [[5, 4], [6, 5], [6, 4], [5, 5], [9, 4], [10, 5], [10, 4], [9, 5]]) if ((x + y) % 2 === 1) g.fillRect(x * ECH, y * ECH, ECH, ECH);
    } else {
      const px = 7 + dx * 2;
      g.fillRect(px * ECH, 4 * ECH, 2 * ECH, 2 * ECH);
    }
    return c;
  });
}

// plaque de laiton avec l'année en chiffres pixel (ou « ???? » pendant le brouillage)
export function plaque(texte) {
  return memo(`plaque${texte}`, () => {
    const c = nouveauCanvas(T * ECH, 7 * ECH);
    const g = c.getContext('2d');
    g.fillStyle = PALETTE.k; g.fillRect(0, 0, T * ECH, 7 * ECH);
    g.fillStyle = PALETTE.o; g.fillRect(ECH / 2, ECH / 2, T * ECH - ECH, 6 * ECH);
    g.fillStyle = PALETTE.l; g.fillRect(ECH / 2, ECH / 2, T * ECH - ECH, ECH / 2);
    g.fillStyle = PALETTE.k;
    [...String(texte)].slice(0, 4).forEach((ch, i) => {
      const glyphe = CHIFFRES[ch] || CHIFFRES['?'];
      glyphe.forEach((ligne, gy) => [...ligne].forEach((b, gx) => {
        if (b === '1') g.fillRect((i * 4 + gx) * ECH + ECH / 2, (1 + gy) * ECH, ECH, ECH);
      }));
    });
    return c;
  });
}

// petite image pour la légende sous le jeu (data URL)
export function vignette(dessin) {
  return dessin.toDataURL();
}
