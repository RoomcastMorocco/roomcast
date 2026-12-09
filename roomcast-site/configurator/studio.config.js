/* ─────────────────────────────────────────────────────────────
   ROOMCAST — Catalogue du configurateur studio (version 3)
   Seul fichier à modifier pour ajouter un fond, un mobilier,
   un équipement ou une photo. Les prix sont dans tarifs.js.
   Voir docs/configurateur.md.
   ───────────────────────────────────────────────────────────── */
window.ROOMCAST_STUDIO = {
  /* Changer de version efface les réglages mémorisés des visiteurs */
  version: 4,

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
    { id: 'setup',   tab: 'Setup',   title: 'Configure your room', sessions: ['av'] },
    { id: 'lights',  tab: 'Lights',  title: 'Choose my lights',  sessions: ['av'] },
    { id: 'framing', tab: 'Framing', title: 'Angle & framing',   sessions: ['av'] },
    { id: 'time',    tab: 'Time',    title: 'Choose my time' }
  ],

  /* ── 01 — SESSION ── */
  sessions: [
    { id: 'audio', label: 'Audio Only',    detail: 'Enregistrement audio professionnel, configuration standard' },
    { id: 'av',    label: 'Audio & Video', detail: 'Enregistrement audio et vidéo, espace entièrement personnalisable' }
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
      { id: 'arm',   label: 'RØDE PSA1+',  short: 'Bras articulé', detail: 'Fixé à la table', stock: null,
        requires: { setups: ['desk', 'desk-grise', 'desk-transparente', 'desk-duo'] } }
    ],
    phones: {
      counts: [0, 1, 2],
      models: [
        { id: 'm40x',  label: 'Audio-Technica ATH-M40x', stock: 2 }
      ]
    },
    media: [
      { id: 'own',  label: 'J’apporte ma carte mémoire' },
      { id: 'need', label: 'J’ai besoin d’une carte mémoire' }
    ]
  },

  /* ── 03 — CAMÉRA (Audio & Video uniquement) ── */
  cameras: [
    { id: 'byoc',   label: 'Bring Your Own Camera', detail: 'J’apporte ma caméra' },
    { id: 'osmo',   label: 'DJI Osmo Pocket 3',     detail: 'Smart Video 4K fournie par ROOMCAST', card: true }
  ],
  /* Question affichée pour les caméras marquées card: true */
  cameraCard: [
    { id: 'own',  label: 'J’apporte ma carte microSD' },
    { id: 'need', label: 'J’ai besoin d’une carte microSD' }
  ],

  /* ── 04 — FOND ── */
  walls: [
    { id: 'black', label: 'Black Wall', detail: 'Rideaux noirs', tone: '#0d0d0d' },
    { id: 'grey',  label: 'Grey Wall',  detail: 'Rideaux gris',  tone: '#4a4a4a' }
  ],

  /* ── 05 — MOBILIER ──
     Configurations photographiées uniquement (aucune composition libre).
     group : rubrique (seat = Choose my seat, desk = Choose my desk ;
             absent = espace vide, point de départ) ;
     photo : nom du visuel ; places : personnes assises (sert au nombre
     de micros proposé) ; addSeat : visuel avec une assise de plus,
     proposé seulement quand ce visuel existe. Aucune marque de mobilier. */
  setupGroups: [
    { id: 'seat', title: 'Choose my seat' },
    { id: 'desk', title: 'Choose my desk' }
  ],
  setups: [
    { id: 'libre', label: 'Espace vide', photo: 'vide', places: 0 },
    { id: 'fauteuil-blanc', group: 'seat', label: 'Fauteuil blanc cassé', photo: 'fauteuil-blanc', places: 1 },
    { id: 'fauteuil-capitonne', group: 'seat', label: 'Fauteuil capitonné', photo: 'fauteuil-taupe', places: 1,
      addSeat: { photo: 'fauteuil-taupe-2', label: 'Deux fauteuils capitonnés' } },
    { id: 'desk', group: 'desk', label: 'Table blanche seule', short: 'Table seule', photo: 'table', places: 0 },
    { id: 'desk-grise', group: 'desk', label: 'Table blanche + chaise grise', short: '+ chaise grise', photo: 'table-chaise-grise', places: 1 },
    { id: 'desk-transparente', group: 'desk', label: 'Table blanche + une chaise transparente', short: '+ une chaise transparente', photo: 'table-transparente-1', places: 1 },
    { id: 'desk-duo', group: 'desk', label: 'Table blanche + deux chaises transparentes', short: '+ deux chaises transparentes', photo: 'table-transparente-2', places: 2 }
  ],
  /* Audio Only : configuration standard, sans personnalisation */
  standard: { wall: 'black', setup: 'libre' },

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
    { hours: 1, label: '1 h', detail: 'Session express' },
    { hours: 2, label: '2 h', detail: 'Session standard' },
    { hours: 4, label: '4 h', detail: 'Demi-journée' },
    { hours: 8, label: '8 h', detail: 'Journée complète' }
  ],

  /* ── TARIFS ──
     Les prix par formule et par durée viennent de tarifs.js (source unique).
     Plusieurs décors : aucun supplément, les changements de décor se font
     pendant le temps réservé. */

  /* Nombre maximal de décors pour une même session.
     null = pas de limite (à définir selon les contraintes opérationnelles). */
  maxSetups: null,

  /* Plateau proposé à la première visite : un espace vide à aménager */
  start: {
    session: 'av', camera: 'byoc', cameraCard: 'own', media: 'own', hours: 2,
    setup: {
      wall: 'black', setup: 'libre',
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
