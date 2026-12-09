/* ─────────────────────────────────────────────────────────────
   ROOMCAST — Catalogue du configurateur studio
   Seul fichier à modifier pour ajouter un fond, un mobilier,
   un angle, un équipement ou une photo. Voir docs/configurateur.md.
   ───────────────────────────────────────────────────────────── */
window.ROOMCAST_STUDIO = {
  version: 1,

  /* Dossier des visuels optimisés (générés par tools/prepare-image.sh) */
  imageBase: 'configurator/img/',
  imageWidths: [1280, 1600],

  /* false pendant la préparation : les options sans photo affichent
     un emplacement neutre « visuel à venir ».
     true pour la mise en ligne : seules les options photographiées
     sont proposées. */
  hideMissing: false,

  /* Configuration affichée à la première visite */
  start: { wall: 'black', seat: 'table-tobias-2', angle: 'face' },

  /* Ordre des onglets (la numérotation 01, 02… suit cet ordre).
     'micro' n'apparaît que lorsque micro.enabled vaut true. */
  modules: [
    { id: 'session', tab: 'Session', title: 'Choose my session' },
    { id: 'camera',  tab: 'Camera',  title: 'Choose my camera' },
    { id: 'wall',    tab: 'Wall',    title: 'Choose my wall' },
    { id: 'seat',    tab: 'Seat',    title: 'Choose my seat / desk' },
    { id: 'lights',  tab: 'Lights',  title: 'Choose my lights' },
    { id: 'angle',   tab: 'Angle',   title: 'Choose my angle' },
    { id: 'micro',   tab: 'Micro',   title: 'Choose my micro' }
  ],

  /* ── CHOIX DE PRESTATION (session, caméra, supports) ──
     pane     : onglet où le choix s'affiche
     showIf   : le choix n'est proposé que si un autre choix a cette valeur
     price    : supplément en DH — null = à définir (aucun impact sur le total)
     summary  : libellé dans le récapitulatif de réservation */
  choices: [
    {
      id: 'session', pane: 'session', summary: 'Session', default: 'audio-video',
      options: [
        { id: 'audio',       label: 'Audio Only',    detail: 'Enregistrement audio uniquement', price: null },
        { id: 'audio-video', label: 'Audio & Video', detail: 'Enregistrement audio et vidéo',   price: null }
      ]
    },
    {
      id: 'audioMedia', pane: 'session', summary: 'Support audio RØDECaster Pro II', default: 'no',
      question: 'Recording media?', note: 'Support d’enregistrement du RØDECaster Pro II',
      options: [
        { id: 'yes', label: 'Yes', detail: 'J’ai besoin d’une carte microSD', price: null },
        { id: 'no',  label: 'No',  detail: 'J’apporte mon propre support',        price: null }
      ]
    },
    {
      id: 'camera', pane: 'camera', summary: 'Caméra', default: 'byoc',
      showIf: { session: 'audio-video' },
      hiddenNote: 'Session audio uniquement : aucune caméra n’est nécessaire.',
      options: [
        { id: 'byoc', label: 'Bring Your Own Camera', detail: 'J’apporte ma caméra',              price: null },
        { id: 'osmo', label: 'DJI Osmo Pocket 3',     detail: 'Caméra mise à disposition par ROOMCAST', price: null },
        { id: 'none', label: 'No Camera',             detail: 'Sans caméra',                           price: null }
      ]
    },
    {
      id: 'cameraCard', pane: 'camera', summary: 'Carte microSD (DJI Osmo Pocket 3)', default: 'no',
      showIf: { session: 'audio-video', camera: 'osmo' },
      question: 'Do you need a memory card?',
      options: [
        { id: 'yes', label: 'Yes', detail: 'J’ai besoin d’une carte microSD', price: null },
        { id: 'no',  label: 'No',  detail: 'J’apporte ma propre carte microSD',  price: null }
      ]
    }
  ],

  /* ── TARIFS SELON LE TYPE DE SESSION (à définir) ──
     null = les prix actuels du formulaire de réservation s'appliquent.
     Exemple futur : 'audio': { 'Session mobile': 3500 } */
  pricing: {
    bySession: { 'audio': null, 'audio-video': null }
  },

  /* ── CHOOSE MY WALL ── */
  walls: [
    { id: 'black', label: 'Black Wall', detail: 'Rideaux noirs', tone: '#0d0d0d' },
    { id: 'grey',  label: 'Grey Wall',  detail: 'Rideaux gris',  tone: '#3b3b3b' }
  ],

  /* ── 02 — CHOOSE MY SEAT / DESK ── */
  seats: [
    { id: 'vide',            label: 'Espace vide' },
    { id: 'table',           label: 'Table blanche' },
    { id: 'table-chaise-grise', label: 'Table blanche', detail: '+ chaise grise IKEA, coussin gris foncé' },
    { id: 'table-tobias-1',  label: 'Table blanche', detail: '+ 1 chaise IKEA TOBIAS' },
    { id: 'table-tobias-2',  label: 'Table blanche', detail: '+ 2 chaises IKEA TOBIAS' },
    { id: 'fauteuil-blanc',  label: 'Fauteuil blanc' },
    { id: 'fauteuil-taupe',  label: 'Fauteuil capitonné', detail: 'taupe' }
  ],

  /* ── 04 — CHOOSE MY ANGLE ── */
  angles: [
    { id: 'face',   label: 'Vue frontale' },
    { id: 'gauche', label: 'Angle gauche' },
    { id: 'droite', label: 'Angle droit' }
  ],

  /* ── 03 — CHOOSE MY LIGHTS ── */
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
    /* Zone éclairée par chaque projecteur, par angle de vue
       (coordonnées relatives à l'image : 0 = gauche/haut, 1 = droite/bas).
       À ajuster sur les vraies photos ; inutile pour les photos
       livrées avec des passes lumière (voir README). */
    geometry: {
      face:   { L: { x: 0.30, y: 0.50, rx: 0.42, ry: 0.70 }, R: { x: 0.70, y: 0.50, rx: 0.42, ry: 0.70 } },
      gauche: { L: { x: 0.40, y: 0.50, rx: 0.48, ry: 0.70 }, R: { x: 0.78, y: 0.50, rx: 0.34, ry: 0.70 } },
      droite: { L: { x: 0.22, y: 0.50, rx: 0.34, ry: 0.70 }, R: { x: 0.60, y: 0.50, rx: 0.48, ry: 0.70 } }
    },
    /* Part de la lumière de la pièce qui ne vient pas des projecteurs */
    ambient: 0.35
  },

  /* ── 05 — CHOOSE MY MICRO (prévu, non activé) ── */
  micro: { enabled: false, options: [] },

  /* ── Photos disponibles ──
     Clé : 'angle/fond/assise'. Valeur : nom de base des fichiers
     dans imageBase, sans largeur ni extension.
     passes: true si les passes lumière (__off, __L, __R) existent.
     Exemple :
     'face/grey/table-tobias-2': { file: 'face/grey__table-tobias-2', passes: false }
  */
  photos: {
    'face/black/vide':               { file: 'face/black__vide' },
    'face/black/table':              { file: 'face/black__table' },
    'face/black/table-chaise-grise': { file: 'face/black__table-chaise-grise' },
    'face/black/table-tobias-2':     { file: 'face/black__table-tobias-2' },
    'face/black/table-tobias-1':     { file: 'face/black__table-tobias-1' },
    'face/black/fauteuil-blanc':     { file: 'face/black__fauteuil-blanc' },
    'face/black/fauteuil-taupe':     { file: 'face/black__fauteuil-taupe' },
    'face/grey/vide':                { file: 'face/grey__vide' },
    'face/grey/table':               { file: 'face/grey__table' },
    'face/grey/table-chaise-grise':  { file: 'face/grey__table-chaise-grise' },
    'face/grey/table-tobias-1':      { file: 'face/grey__table-tobias-1' },
    'face/grey/table-tobias-2':      { file: 'face/grey__table-tobias-2' },
    'face/grey/fauteuil-blanc':      { file: 'face/grey__fauteuil-blanc' },
    'face/grey/fauteuil-taupe':      { file: 'face/grey__fauteuil-taupe' }
  }
};
