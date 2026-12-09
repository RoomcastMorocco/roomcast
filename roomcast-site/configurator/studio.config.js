/* ─────────────────────────────────────────────────────────────
   ROOMCAST — Catalogue du configurateur studio (version 2)
   Seul fichier à modifier pour ajouter un fond, un mobilier,
   un équipement, une photo ou un tarif. Voir docs/configurateur.md.
   ───────────────────────────────────────────────────────────── */
window.ROOMCAST_STUDIO = {
  /* Changer de version efface les réglages mémorisés des visiteurs */
  version: 3,

  /* Dossier des visuels optimisés (générés par tools/prepare-image.sh) */
  imageBase: 'configurator/img/',
  imageWidths: [1280, 1600],

  /* false pendant la préparation : une option dont le visuel manque reste
     proposée, avec la mention « Visuel à venir ».
     true pour la mise en ligne : seules les options photographiées
     sont proposées. */
  hideMissing: false,

  /* ── PARCOURS ──
     Étapes dans l'ordre ; sessions = types de session qui affichent l'étape. */
  steps: [
    { id: 'session', tab: 'Session', title: 'Choose my session' },
    { id: 'audio',   tab: 'Audio',   title: 'Choose my audio' },
    { id: 'camera',  tab: 'Camera',  title: 'Choose my camera',  sessions: ['av'] },
    { id: 'setup',   tab: 'Setup',   title: 'Choose my setup' },
    { id: 'lights',  tab: 'Lights',  title: 'Choose my lights',  sessions: ['av'] },
    { id: 'framing', tab: 'Framing', title: 'Angle & framing',   sessions: ['av'] },
    { id: 'time',    tab: 'Time',    title: 'Choose my time' }
  ],

  /* ── 01 — SESSION ── */
  sessions: [
    { id: 'audio', label: 'Audio Only',    detail: 'Enregistrement audio uniquement' },
    { id: 'av',    label: 'Audio & Video', detail: 'Enregistrement audio et vidéo' }
  ],

  /* ── 02 — AUDIO ──
     Le client choisit seulement un nombre. Les modèles sont attribués
     automatiquement dans l'ordre de la liste, selon les stocks
     (jamais affichés au client). */
  audio: {
    console: 'L’ensemble du dispositif audio est connecté à une console RØDECaster Pro II.',
    mics: {
      counts: [1, 2, 3],
      models: [
        { id: 'sm7b',   label: 'Shure SM7B',  stock: 1 },
        { id: 'podmic', label: 'RØDE PodMic', stock: 2 }
      ]
    },
    /* requires.setups : mobiliers compatibles (absent = toujours compatible).
       stock: null = pas de limite connue. */
    stands: [
      { id: 'floor', label: 'Floor Stand', short: 'Pied de sol', detail: 'Pied noir, base tripode', stock: null },
      { id: 'arm',   label: 'RØDE PSA1+',  short: 'Bras articulé', detail: 'Fixé à la table', stock: null, requires: { setups: ['table'] } }
    ],
    phones: {
      counts: [0, 1, 2, 3],
      models: [
        { id: 'm40x',  label: 'Audio-Technica ATH-M40x', stock: 2 },
        { id: 'dt770', label: 'Beyerdynamic DT 770 Pro', stock: 1 }
      ]
    },
    media: [
      { id: 'own',  label: 'J’apporte ma carte mémoire' },
      { id: 'need', label: 'J’ai besoin d’une carte mémoire', price: null }
    ]
  },

  /* ── 03 — CAMÉRA (Audio & Video uniquement) ── */
  cameras: [
    { id: 'byoc',   label: 'Bring Your Own Camera', detail: 'J’apporte ma caméra' },
    { id: 'osmo',   label: 'DJI Osmo Pocket 3',     detail: 'Caméra fournie par ROOMCAST', price: null, card: true },
    { id: 'obsbot', label: 'OBSBOT Meet Flip 4K',   detail: 'Caméra fournie par ROOMCAST', price: null }
  ],
  /* Question affichée pour les caméras marquées card: true */
  cameraCard: [
    { id: 'own',  label: 'J’apporte ma carte microSD' },
    { id: 'need', label: 'J’ai besoin d’une carte microSD', price: null }
  ],

  /* ── 04 — FOND ── */
  walls: [
    { id: 'black', label: 'Black Wall', detail: 'Rideaux noirs', tone: '#0d0d0d' },
    { id: 'grey',  label: 'Grey Wall',  detail: 'Rideaux gris',  tone: '#4a4a4a' }
  ],

  /* ── 05 — MOBILIER ──
     Configurations photographiées uniquement (aucune composition libre).
     photo : nom du visuel ; places : nombre de personnes assises
     (sert à proposer le bon nombre de micros) ; addSeat : visuel avec une
     assise de plus ; seats : choix contextuel d'assise.
     Aucune marque de mobilier. */
  setups: [
    { id: 'libre', label: 'Espace libre', photo: 'vide', places: 0 },
    { id: 'fauteuil-blanc', label: 'Fauteuil blanc', photo: 'fauteuil-blanc', places: 1 },
    { id: 'fauteuil-capitonne', label: 'Fauteuil capitonné', photo: 'fauteuil-taupe', places: 1,
      addSeat: { photo: 'fauteuil-taupe-2', label: '2 fauteuils capitonnés' } },
    { id: 'table', label: 'Table blanche', photo: 'table', places: 0,
      seats: [
        { id: 'none',         label: 'Sans chaise',         photo: 'table', places: 0 },
        { id: 'grise',        label: 'Chaise grise',        photo: 'table-chaise-grise', places: 1 },
        { id: 'transparente', label: 'Chaise transparente', photo: 'table-transparente-1', places: 1,
          addSeat: { photo: 'table-transparente-2', label: '2 chaises transparentes' } }
      ] }
  ],

  /* ── 06 — LUMIÈRES (Audio & Video) ── */
  lights: {
    model: 'Amaran 150c',
    kelvin: { min: 2500, max: 7500, step: 50 },
    /* Réglage de référence = éclairage au moment de la prise de vue.
       Avec ces valeurs, l'aperçu montre la photo telle quelle. */
    reference: { on: true, intensity: 70, kelvin: 5600, hue: 0, saturation: 0 },
    fixtures: [
      { id: 'L', label: 'Projecteur gauche', short: 'Gauche' },
      { id: 'R', label: 'Projecteur droit',  short: 'Droite' }
    ],
    /* Ambiances en un clic (le client peut ensuite tout ajuster) */
    presets: [
      { id: 'studio',  label: 'Studio',     L: { on: true, intensity: 70, kelvin: 5600, saturation: 0 },  R: { on: true, intensity: 70, kelvin: 5600, saturation: 0 } },
      { id: 'warm',    label: 'Chaleureux', L: { on: true, intensity: 75, kelvin: 3200, saturation: 0 },  R: { on: true, intensity: 60, kelvin: 3200, saturation: 0 } },
      { id: 'cool',    label: 'Froid',      L: { on: true, intensity: 70, kelvin: 7000, saturation: 0 },  R: { on: true, intensity: 70, kelvin: 7000, saturation: 0 } },
      { id: 'drama',   label: 'Contraste',  L: { on: true, intensity: 90, kelvin: 4300, saturation: 0 },  R: { on: true, intensity: 15, kelvin: 4300, saturation: 0 } },
      { id: 'sunset',  label: 'Sunset',     L: { on: true, intensity: 80, hue: 28,  saturation: 85 },     R: { on: true, intensity: 65, hue: 330, saturation: 60 } },
      { id: 'neon',    label: 'Néon',       L: { on: true, intensity: 80, hue: 300, saturation: 90 },     R: { on: true, intensity: 80, hue: 190, saturation: 90 } }
    ],
    /* Zone éclairée par chaque projecteur, par angle de vue
       (coordonnées relatives à l'image : 0 = gauche/haut, 1 = droite/bas).
       Inutile pour les photos livrées avec des passes lumière. */
    geometry: {
      face:   { L: { x: 0.30, y: 0.50, rx: 0.42, ry: 0.70 }, R: { x: 0.70, y: 0.50, rx: 0.42, ry: 0.70 } },
      gauche: { L: { x: 0.40, y: 0.50, rx: 0.48, ry: 0.70 }, R: { x: 0.78, y: 0.50, rx: 0.34, ry: 0.70 } },
      droite: { L: { x: 0.22, y: 0.50, rx: 0.34, ry: 0.70 }, R: { x: 0.60, y: 0.50, rx: 0.48, ry: 0.70 } }
    },
    /* Part de la lumière de la pièce qui ne vient pas des projecteurs */
    ambient: 0.35
  },

  /* ── 07 — ANGLES (Audio & Video) ──
     Un angle n'est proposé que si au moins une photo existe pour lui. */
  angles: [
    { id: 'face',   label: 'Vue frontale' },
    { id: 'gauche', label: 'Angle gauche' },
    { id: 'droite', label: 'Angle droit' }
  ],

  /* ── 09 — DURÉE ── */
  times: [
    { hours: 1, label: '1 h', detail: 'Format court' },
    { hours: 2, label: '2 h', detail: 'Format standard' },
    { hours: 4, label: '4 h', detail: 'Demi-journée' },
    { hours: 8, label: '8 h', detail: 'Journée complète' }
  ],

  /* ── TARIFS À DÉFINIR ──
     Tant qu'une grille reste à null, AUCUN montant n'est affiché au client :
     le tarif est « communiqué avec la confirmation ».
     grids : prix total en DH par durée, par type de session,
             sous la forme av: { 1: …, 2: …, 4: …, 8: … }
     extraSetup : supplément par décor supplémentaire (en DH). */
  pricing: {
    grids: { audio: null, av: null },
    extraSetup: null
  },

  /* Nombre maximal de décors pour une même session.
     null = pas de limite (à définir selon les contraintes opérationnelles). */
  maxSetups: null,

  /* Plateau proposé à la première visite */
  start: {
    session: 'av', camera: 'byoc', cameraCard: 'own', media: 'own', hours: 2,
    setup: {
      wall: 'black', setup: 'table', seat: 'transparente',
      stand: 'floor', phones: 0
      /* micros : nombre de places du mobilier, tant que le client
         ne l'a pas changé lui-même */
    }
  },

  /* ── PHOTOS DISPONIBLES ──
     Clé : 'angle/fond/visuel' → fichier imageBase + 'angle/fond__visuel'.
     passes: true si les trois prises lumière (__off, __L, __R) existent. */
  photos: {
    'face/black/vide': {}, 'face/black/table': {}, 'face/black/table-chaise-grise': {},
    'face/black/table-transparente-1': {}, 'face/black/table-transparente-2': {},
    'face/black/fauteuil-blanc': {}, 'face/black/fauteuil-taupe': {},
    'face/grey/vide': {}, 'face/grey/table': {}, 'face/grey/table-chaise-grise': {},
    'face/grey/table-transparente-1': {}, 'face/grey/table-transparente-2': {},
    'face/grey/fauteuil-blanc': {}, 'face/grey/fauteuil-taupe': {}
  }
};
