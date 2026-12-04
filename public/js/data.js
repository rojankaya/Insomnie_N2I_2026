// Contenu du musée : salles et objets (inventions, découvertes, aventures humaines).
// futur: false = réussite réelle (2006-2026) ; futur: true = souvenir rapporté de 2026-2046 (imaginé).

// note: le caractère \uFE0E est ajouté à l'affichage pour forcer les symboles en version texte (pas émoji)
// Chaque salle a son accrochage : les cartels sont suspendus à des hauteurs qui dessinent une forme liée au thème
// (décalages en pixels, dans l'ordre de la visite), une pièce maîtresse plus large, et deux panneaux « Le saviez-vous ? »
// (des faits réels) glissés entre les cartels.
export const SALLES = [
  { id: 'numerique', note: "On m'a demandé de ranger les machines par taille. Impossible : la plus puissante tient dans une poche.", nom: 'Salle du Numérique', icone: '⌨', resume: 'Machines, réseaux et intelligences qui ont changé la façon de penser.',
    accrochage: { nom: 'en escalier, comme les broches d\'une puce', decalages: [0, 70, 140, 70, 0, 70] }, phare: 'smartphone',
    saviez: [
      'Le premier SMS de l\'histoire, envoyé en décembre 1992, disait simplement « Merry Christmas ».',
      'En 1947, l\'équipe de Grace Hopper trouve une vraie mite coincée dans un relais de l\'ordinateur Mark II : le premier « bug » de l\'informatique.',
    ] },
  { id: 'vivant', note: "Merci de ne pas toucher la ferme verticale. Les tomates sont vraies, et elles sont à moi.", nom: 'Salle du Vivant', icone: '✚', resume: 'Santé, biologie et alimentation : soigner et nourrir mieux.',
    accrochage: { nom: 'en double hélice, comme l\'ADN', decalages: [0, 100, 30, 110, 10, 90, 40] }, phare: 'arnm',
    saviez: [
      'Déroulé, l\'ADN d\'une seule de nos cellules mesurerait environ deux mètres.',
      'Le premier vaccin, contre la variole, a été mis au point par Edward Jenner en 1796. En 1980, la maladie était déclarée éradiquée.',
    ] },
  { id: 'cosmos', note: "Oui, la comète Tchouri ressemble à un canard en caoutchouc. Je n'invente rien, regardez les photos de Rosetta.", nom: 'Salle du Cosmos', icone: '✦', resume: 'Explorer l\'Univers, du système solaire aux trous noirs.',
    accrochage: { nom: 'en trajectoire de lancement, qui monte vers la droite', decalages: [210, 140, 70, 0, 140, 70, 0, 70] }, phare: 'trou-noir',
    saviez: [
      'La lumière du Soleil met environ 8 minutes à nous parvenir : on le voit toujours tel qu\'il était 8 minutes plus tôt.',
      'Sur Vénus, un jour dure plus longtemps qu\'une année : la planète tourne sur elle-même plus lentement qu\'autour du Soleil.',
    ] },
  { id: 'energie', note: "Un jour, cette salle s'éclairera toute seule avec le soleil stocké la veille. En 2046, c'est déjà le cas.", nom: 'Salle Énergie & Climat', icone: '☀', resume: 'Produire, stocker et partager l\'énergie sans abîmer la planète.',
    accrochage: { nom: 'en arc, comme la course du soleil dans le ciel', decalages: [120, 40, 0, 40, 120, 60, 0, 60] }, phare: 'fusion',
    saviez: [
      'En une heure et demie environ, la Terre reçoit du Soleil autant d\'énergie que l\'humanité en consomme en une année.',
      'Le premier panneau solaire au silicium, présenté par les laboratoires Bell en 1954, convertissait environ 6 % de la lumière en électricité.',
    ] },
];

export const SALLE_2046 = { id: 'vision', note: "Si vous lisez ceci, c'est que vous vous souvenez. Merci d'être revenu.", nom: 'Vision 2046', icone: '◎', resume: 'La dernière salle. Elle s\'ouvre quand chaque salle a retrouvé au moins un souvenir.' };

export const OBJETS = [
  // --- Salle du Numérique ---
  { id: 'smartphone', icone: '▯', nom: 'Le smartphone tactile', annee: 2007, salle: 'numerique', prix: 20, futur: false,
    texte: 'Un écran tactile multipoint dans la poche : Internet, appareil photo et GPS deviennent des gestes du quotidien.' },
  { id: 'alphago', icone: '◐', nom: 'AlphaGo bat un champion de go', annee: 2016, salle: 'numerique', prix: 30, futur: false,
    texte: 'Un programme d\'apprentissage par renforcement bat l\'un des meilleurs joueurs du monde à un jeu réputé imprenable.' },
  { id: 'traducteur', icone: '❝', nom: 'Le traducteur universel hors ligne', annee: 2031, salle: 'numerique', prix: 70, futur: true,
    texte: 'Une oreillette sobre traduit 400 langues sans réseau. Les langues rares deviennent les mieux protégées du monde.' },
  { id: 'quantique', icone: '⚛', nom: 'Le quantique au lycée', annee: 2044, salle: 'numerique', prix: 110, futur: true,
    texte: 'Chaque lycée accède à distance à un ordinateur quantique partagé. Les élèves simulent des molécules en cours de chimie.' },
  { id: 'raspberry', icone: '▦', nom: 'L\'ordinateur à 35 dollars', annee: 2012, salle: 'numerique', prix: 20, futur: false,
    texte: 'Le Raspberry Pi, un ordinateur grand comme une carte bancaire, pensé pour apprendre la programmation à l\'école. Des millions d\'élèves s\'en servent.' },
  { id: 'ia-dialogue', icone: '⁂', nom: 'Les IA qui conversent', annee: 2022, salle: 'numerique', prix: 30, futur: false,
    texte: 'Fin 2022, une intelligence artificielle capable de dialoguer en langage courant est ouverte au grand public. Des millions de personnes l\'adoptent en quelques semaines.' },

  // --- Salle du Vivant ---
  { id: 'crispr', icone: '✂', nom: 'Les ciseaux génétiques CRISPR-Cas9', annee: 2012, salle: 'vivant', prix: 30, futur: false,
    texte: 'Emmanuelle Charpentier et Jennifer Doudna décrivent un outil qui modifie l\'ADN avec précision. Prix Nobel de chimie 2020.' },
  { id: 'alphafold', icone: '❋', nom: 'AlphaFold prédit les protéines', annee: 2020, salle: 'vivant', prix: 30, futur: false,
    texte: 'Une IA prédit la forme 3D des protéines avec une précision proche de l\'expérience, un casse-tête vieux de 50 ans.' },
  { id: 'arnm', icone: '✚', nom: 'Les vaccins à ARN messager', annee: 2020, salle: 'vivant', prix: 25, futur: false,
    texte: 'Des décennies de recherche aboutissent : des vaccins conçus en quelques semaines sont administrés en milliards de doses.' },
  { id: 'ferme', icone: '❦', nom: 'La ferme verticale de quartier', annee: 2038, salle: 'vivant', prix: 60, futur: true,
    texte: 'Dans les grandes villes, chaque quartier cultive ses légumes en tours lumineuses, avec 90 % d\'eau en moins. Les tomates voyagent 200 mètres.' },
  { id: 'paludisme', icone: '⚕', nom: 'Le premier vaccin contre le paludisme', annee: 2021, salle: 'vivant', prix: 30, futur: false,
    texte: 'L\'OMS recommande le vaccin RTS,S pour les enfants d\'Afrique subsaharienne, après un essai auprès de plus de 800 000 enfants au Ghana, au Kenya et au Malawi.' },
  { id: 'crispr-soin', icone: '✜', nom: 'La première thérapie CRISPR', annee: 2023, salle: 'vivant', prix: 35, futur: false,
    texte: 'Onze ans après l\'invention des ciseaux génétiques, le Royaume-Uni autorise le premier traitement qui les utilise, contre la drépanocytose et la bêta-thalassémie.' },
  { id: 'puce', icone: '▣', nom: 'La puce de diagnostic à 1 €', annee: 2037, salle: 'vivant', prix: 80, futur: true,
    texte: 'Une goutte de sang, une puce en papier, un diagnostic en dix minutes, partout sur la planète.' },

  // --- Salle du Cosmos ---
  { id: 'pluton', icone: '◌', nom: 'Pluton devient planète naine', annee: 2006, salle: 'cosmos', prix: 15, futur: false,
    texte: 'L\'Union astronomique internationale redéfinit ce qu\'est une planète. La science sait aussi changer d\'avis.' },
  { id: 'philae', icone: '☄', nom: 'Philae se pose sur une comète', annee: 2014, salle: 'cosmos', prix: 25, futur: false,
    texte: 'Après dix ans de voyage avec la sonde Rosetta, un petit robot européen se pose sur la comète Tchouri.' },
  { id: 'ondes', icone: '∿', nom: 'Les ondes gravitationnelles', annee: 2015, salle: 'cosmos', prix: 35, futur: false,
    texte: 'Les détecteurs LIGO captent les ondulations de l\'espace-temps nées de la fusion de deux trous noirs, comme l\'avait prédit Einstein.' },
  { id: 'trou-noir', icone: '◉', nom: 'La première image d\'un trou noir', annee: 2019, salle: 'cosmos', prix: 30, futur: false,
    texte: 'Huit radiotélescopes reliés en un « télescope » grand comme la Terre photographient l\'ombre du trou noir de M87.' },
  { id: 'webb', icone: '⬡', nom: 'Le télescope James Webb', annee: 2021, salle: 'cosmos', prix: 35, futur: false,
    texte: 'Lancé le 25 décembre 2021, il observe en infrarouge des galaxies nées peu après le Big Bang.' },
  { id: 'dart', icone: '➚', nom: 'DART dévie un astéroïde', annee: 2022, salle: 'cosmos', prix: 30, futur: false,
    texte: 'Une sonde de la NASA percute l\'astéroïde Dimorphos et raccourcit son orbite de 32 minutes. Pour la première fois, l\'humanité modifie la course d\'un astre.' },
  { id: 'bouclier', icone: '◈', nom: 'Le bouclier planétaire', annee: 2036, salle: 'cosmos', prix: 90, futur: true,
    texte: 'Un télescope spatial a repéré la plupart des astéroïdes de plus de 140 mètres qui croisent notre route, et un impacteur reste prêt à décoller. Le ciel est sous surveillance.' },
  { id: 'lune', icone: '☾', nom: 'Le village lunaire international', annee: 2039, salle: 'cosmos', prix: 100, futur: true,
    texte: 'Douze pays partagent une base au pôle Sud de la Lune. On y apprend à recycler 99 % de l\'eau.' },

  // --- Salle Énergie & Climat ---
  { id: 'fusee', icone: '⇡', nom: 'La fusée qui revient se poser', annee: 2015, salle: 'energie', prix: 25, futur: false,
    texte: 'Un premier étage de lanceur orbital atterrit à la verticale : réutiliser plutôt que jeter, même dans l\'espace.' },
  { id: 'solaire', icone: '☀', nom: 'Le solaire à prix plancher', annee: 2020, salle: 'energie', prix: 25, futur: false,
    texte: 'En dix ans, le coût du photovoltaïque s\'effondre : le soleil devient l\'une des électricités les moins chères.' },
  { id: 'fusion', icone: '✺', nom: 'L\'ignition de la fusion', annee: 2022, salle: 'energie', prix: 40, futur: false,
    texte: 'Au NIF, en Californie, une réaction de fusion libère pour la première fois plus d\'énergie que celle apportée par les lasers.' },
  { id: 'sodium', icone: '▮', nom: 'La batterie au sodium universelle', annee: 2029, salle: 'energie', prix: 60, futur: true,
    texte: 'Du sel plutôt que du lithium : des batteries bon marché stockent le soleil de midi pour la nuit.' },
  { id: 'dessalement', icone: '≈', nom: 'Le dessalement solaire pour tous', annee: 2035, salle: 'energie', prix: 80, futur: true,
    texte: 'Des membranes solaires transforment l\'eau de mer en eau potable sans électricité, au bord de chaque côte.' },
  { id: 'fusion-compacte', icone: '✹', nom: 'Les centrales à fusion', annee: 2042, salle: 'energie', prix: 120, futur: true,
    texte: 'Les premières centrales à fusion alimentent chacune une ville moyenne, sans émettre de CO₂. Les centrales à charbon deviennent des musées.' },
  { id: 'accord-paris', icone: '♁', nom: 'L\'Accord de Paris', annee: 2015, salle: 'energie', prix: 20, futur: false,
    texte: 'À la COP21, presque tous les pays du monde s\'engagent à contenir le réchauffement bien en dessous de 2 °C. Une première pour le climat.' },

  // --- Objet spécial : l'objet connecté du défi n°6, l'assistant du plan ---
  { id: 'chrono-poche', icone: '▤', nom: 'La Chrono-Poche', annee: 2041, salle: 'numerique', prix: 40, futur: true, special: true,
    texte: 'Une console portable de 1989 retrouvée dans un grenier, rafistolée en 2041 avec une IA de poche et un scanner temporel. Elle connaît chaque objet du musée.' },

  // --- Légendaire : Vision 2046 ---
  { id: 'musee-2046', icone: '⧗', nom: 'Le Musée des Souvenirs du Futur', annee: 2046, salle: 'vision', prix: 200, futur: true, legendaire: true,
    texte: 'Le musée que vous êtes en train de reconstruire. En 2046, il inspire une nouvelle génération de Nuitudiants.' },
];

const PAR_ID = new Map(OBJETS.map((o) => [o.id, o]));
export function objetsDe(salle) { return OBJETS.filter((o) => o.salle === salle); }
export function objet(id) { return PAR_ID.get(id); }
export const nomSalle = (id) => (id === SALLE_2046.id ? SALLE_2046.nom : SALLES.find((s) => s.id === id)?.nom || id);

// Mémoires mystère : elles ne s'achètent pas. Chaque partie de casino a une petite chance d'en débloquer une.
export const MYSTERES = [
  { id: 'carnet', nom: 'Le carnet de l\'inventeur anonyme', annee: 2034,
    texte: 'Trouvé sous une table du concours Lépine 2034 : 300 inventions dessinées à la main, aucune signature. Trois d\'entre elles sont aujourd\'hui dans nos poches.' },
  { id: 'sablier', nom: 'Le sablier inversé', annee: 2038,
    texte: 'Le 19 janvier 2038, à cause d\'un bug d\'horloge informatique, ce sablier de démonstration s\'est mis à couler vers le haut. Personne n\'a jamais su le réparer.' },
  { id: 'graine', nom: 'La graine du désert', annee: 2040,
    texte: 'Une graine qui germe avec la seule humidité de l\'air nocturne. Le premier champ a poussé au milieu du Sahara, sans une goutte d\'arrosage.' },
  { id: 'signal', nom: 'Le signal répété', annee: 2043,
    texte: 'Un radiotélescope capte le même motif de 7 impulsions, chaque nuit, à la même heure. On ne sait toujours pas qui l\'envoie, mais on a appris à répondre.' },
  { id: 'partition', nom: 'La partition des étoiles', annee: 2045,
    texte: 'Une symphonie composée note à note à partir des ondes gravitationnelles captées depuis 2015. Elle dure exactement 30 ans.' },
  { id: 'jeton-zero', nom: 'Le jeton zéro', annee: 2046,
    texte: 'Le tout premier Chronos jamais frappé. Celui qui le possède, dit la légende, se souvient de tout.' },
];
