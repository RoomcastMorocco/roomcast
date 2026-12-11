/* ─────────────────────────────────────────────────────────────
   ROOMCAST — Catalogue du configurateur studio (version 3)
   Seul fichier à modifier pour ajouter un fond, un mobilier,
   un équipement ou une photo. Les prix sont dans tarifs.js.
   Voir docs/configurateur.md.
   ───────────────────────────────────────────────────────────── */
window.ROOMCAST_STUDIO = (function (RC) {
  /* Élément du catalogue unique (catalogue.js : dénomination, quantité, dimensions, précisions),
     complété des réglages propres au Configurateur (photos, détourages, calibrages). */
  function rc(id, own) {
    var it = RC.item(id), o = {}, k;
    for (k in it) o[k] = it[k];
    o.stock = it.qty == null ? null : it.qty;
    if (it.lamp) o.range = it.lamp.range;
    for (k in own || {}) o[k] = own[k];
    if (it.lamp && it.lamp.head && o.head) { o.head.tilt = it.lamp.head.tilt; o.head.tilt0 = it.lamp.head.tilt0; }
    return o;
  }
  function L(id) { return RC.label(id); }
  return {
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
  // Parcours en trois étapes ; Setup regroupe des rubriques repliables (seules celles de la formule s'affichent)
  steps: [
    { id: 'session', tab: 'Session', title: 'Choose my session' },
    { id: 'setup',   tab: 'Setup',   title: 'Configure my setup' },
    { id: 'time',    tab: 'Booking', title: 'Booking' }
  ],
  setupFolds: [
    { id: 'wall',        title: 'Choose My Wall',        sessions: ['av'] },
    { id: 'furniture',   title: 'Choose My Furniture',   sessions: ['av'] },
    { id: 'accessories', title: 'Choose My Accessories', sessions: ['av'] },
    { id: 'audio',       title: 'Choose My Mic' },
    { id: 'camera',      title: 'Choose My Camera',      sessions: ['av'] },
    { id: 'lights',      title: 'Choose My Lights',      sessions: ['av'] },
    { id: 'framing',     title: 'Choose My Framing',     sessions: ['av'] }
  ],

  /* ── 01 — SESSION ── */
  sessions: [
    { id: 'audio', label: 'Audio Session',   detail: 'Espace équipé pour l’audio, configuration standard' },
    { id: 'av',    label: 'Creator Session', detail: 'Espace entièrement configurable pour l’audio et la vidéo' }
  ],

  /* ── 02 — AUDIO ──
     Le client choisit seulement un nombre. Les modèles sont attribués
     automatiquement dans l'ordre de la liste, selon les stocks
     (jamais affichés au client). */
  audio: {
    console: 'L’ensemble du dispositif audio est connecté à une console RØDECaster Pro II.',
    mics: {
      counts: [1, 2, 3],
      /* Le client choisit le modèle de chaque micro (dans la limite du stock) ; il apparaît dans la photo.
         file : visuel ROOMCAST vu de dos (docs/visuels-a-generer.md) (orienté vers la personne), suspendu à son support ;
         pxcm : pixels par cm ; top : point d'attache au support ; body : centre du corps du micro (pixels). */
      models: [
        rc('sm7b', { file: 'audio/sm7b-dos.webp', pxcm: 23.50, top: [198.3, 2.7], body: [199.8, 250.3] }),
        rc('podmic', { file: 'audio/podmic-dos.webp', pxcm: 32.13, top: [200.2, 2.3], body: [200.0, 248.3] })
      ]
    },
    /* requires.setups : mobiliers compatibles (absent = toujours compatible).
       stock: null = pas de limite connue. */
    stands: [
      rc('floor'),
      rc('arm') // avec toute assise : bureau, ou table d'appoint ajoutée à portée de la place
    ],
    /* Supports dans la photo, en pièces détourées (repères en pixels de chaque pièce, pxcm : pixels par cm).
       boom : pied K&M 27105 (hauteur 90 à 160 cm, perche de 80,5 cm, rotule à 45 cm de l'extrémité) ;
       arm : RØDE PSA1+ (deux segments de 41 cm articulés, pince sur le bureau ou une table d'appoint). */
    rigs: {
      boom: { pxcm: 4.61, height: [90, 160], tip: 45,
        base: { file: 'audio/km-base.webp', floor: [109, 74] },
        mast: { file: 'audio/km-mast.webp', top: 4, bottom: 536, s: [14, 158], x: 18, gapTop: 3.9, gapFoot: 6.9 },
        boom: { file: 'audio/km-boom.webp', pivot: [188, 122], tip: [6, 8] } },
      arm: { pxcm: 10.95, seg: 41,
        lower: { file: 'audio/psa-lower.webp', a: [33.5, 420.5], b: [117.5, -21] },
        upper: { file: 'audio/psa-upper.webp', a: [247, 1.5], b: [32, 291.5] },
        elbow: { file: 'audio/psa-elbow.webp', c: [37.5, 39.5] },
        tip:   { file: 'audio/psa-tip.webp', c: [79, 34.5], mount: [41, 109.5] },
        base:  { file: 'audio/psa-base.webp', pivot: [38, 40.5], desk: [58, 150] } }
    },
    /* Places des micros dans chaque photo, pour 1, 2 ou 3 micros, de gauche à droite.
       u : position dans l'emprise du mobilier (0 = bord gauche, 1 = bord droit), back : cm derrière son bord avant ;
       out : debout à côté du mobilier, à cette distance (cm) de son bord (négatif = à gauche) ;
       ou fu / d : point du sol (espace vide) ; ou x / y : point du sol sous la bouche (fractions de l'image).
       h : hauteur de la bouche (cm) ; side : côté du support par défaut ;
       clear : écart (cm) jusqu'au sol libre à gauche et à droite (null = pied posé devant l'assise) ;
       tbl : côtés où une table d'appoint est à portée du bras articulé ; desk : pince sur le bord latéral du bureau, à l'extrémité du côté du micro
       (hauteur, avance depuis la place ; écart latéral si le bord n'est pas détecté) ; occ : hauteur du mobilier qui masque le bas d'un pied placé derrière.
       Les micros au-delà du nombre de places sont tenus debout. */
    voices: {
      'vide': {
        1: [{ fu: 0.5, d: 0.3, h: 158, side: 'R', clear: [32, 32] }],
        2: [{ fu: 0.38, d: 0.3, h: 158, side: 'L', clear: [32, 32] }, { fu: 0.62, d: 0.3, h: 158, side: 'R', clear: [32, 32] }],
        3: [{ fu: 0.29, d: 0.3, h: 158, side: 'L', clear: [30, 30] }, { fu: 0.5, d: 0.3, h: 158, side: 'R', clear: [null, null] },
            { fu: 0.71, d: 0.3, h: 158, side: 'R', clear: [30, 30] }]
      },
      'fauteuil-blanc': 'fauteuil',
      'fauteuil-taupe': 'fauteuil',
      'fauteuil': {
        all: { occ: 62 },
        1: [{ u: 0.5, back: 48, h: 112, side: 'R', clear: [55, 55], tbl: 'LR' }],
        2: [{ u: 0.5, back: 48, h: 112, side: 'L', clear: [55, 55], tbl: 'L' }, { out: 40, back: 15, h: 158, side: 'L', clear: [30, 30] }],
        3: [{ out: -40, back: 15, h: 158, side: 'R', clear: [30, 30] }, { u: 0.5, back: 48, h: 112, side: 'R', clear: [null, null] },
            { out: 40, back: 15, h: 158, side: 'L', clear: [30, 30] }]
      },
      'canape-gris': {
        all: { occ: 70, back: 45, h: 108 },
        1: [{ u: 0.5, side: 'R', clear: [null, null] }],
        2: [{ u: 0.2, side: 'L', clear: [null, null], tbl: 'L' }, { u: 0.8, side: 'R', clear: [null, null], tbl: 'R' }],
        3: [{ u: 0.2, side: 'L', clear: [null, null], tbl: 'L' }, { u: 0.5, side: 'R', clear: [null, null] },
            { u: 0.8, side: 'R', clear: [null, null], tbl: 'R' }]
      },
      'taupe-duo': 'canape-2', 'black-sofa': 'canape-2', 'graphite-sofa': 'canape-2',
      'canape-2': {
        all: { occ: 66, back: 45, h: 108 },
        1: [{ u: 0.5, side: 'R', clear: [null, null] }],
        2: [{ u: 0.3, side: 'L', clear: [null, null], tbl: 'L' }, { u: 0.7, side: 'R', clear: [null, null], tbl: 'R' }],
        3: [{ u: 0.3, side: 'L', clear: [null, null], tbl: 'L' }, { u: 0.7, side: 'R', clear: [null, null] },
            { out: 40, back: 15, h: 158, side: 'L', clear: [30, 30] }]
      },
      'lit-gris': {
        all: { occ: 55, occBand: true, h: 122 },
        1: [{ x: 0.38, y: 0.66, side: 'L', clear: [58, null], tbl: 'L' }],
        2: [{ x: 0.38, y: 0.66, side: 'L', clear: [58, null], tbl: 'L' }, { x: 0.62, y: 0.66, side: 'R', clear: [null, 58], tbl: 'R' }]
      },
      'table': 'bureau', 'table-chaise-grise': 'bureau', 'table-transparente-1': 'bureau',
      'table-transparente-2': {
        all: { occ: 76, back: 90, h: 115, desk: { h: 75, fwd: 25, lat: 30 } },
        1: [{ u: 0.33, side: 'L', clear: [40, 40] }],
        2: [{ u: 0.33, side: 'L', clear: [40, 40] }, { u: 0.71, side: 'R', clear: [40, 40] }],
        3: [{ u: 0.33, side: 'L', clear: [40, 40] }, { u: 0.71, side: 'R', clear: [40, 40] },
            { u: 0.52, back: 115, h: 158, side: 'R', clear: [22, 22] }] // 3e intervenant debout derrière, entre les deux chaises
      },
      'bureau': {
        all: { occ: 76, back: 90, h: 115, desk: { h: 75, fwd: 25, lat: 30 } },
        1: [{ u: 0.5, side: 'R', clear: [40, 40] }],
        2: [{ u: 0.3, side: 'L', clear: [40, 40] }, { u: 0.7, side: 'R', clear: [40, 40] }],
        3: [{ u: 0.18, side: 'L', clear: [26, 26] }, { u: 0.5, side: 'R', clear: [26, 26] }, { u: 0.82, side: 'R', clear: [26, 26] }]
      }
    },
    phones: {
      counts: [0, 1, 2],
      models: [
        rc('ath-m40x', { id: 'm40x' })
      ]
    }
  },

  /* ── 03 — CAMÉRA (Audio & Video uniquement) ── */
  cameras: [
    rc('byoc'),
    rc('osmo')
  ],
  /* Question affichée pour les caméras marquées card: true */
  cameraCard: [
    { id: 'own',  label: 'J’apporte ma carte microSD' },
    { id: 'need', label: 'J’ai besoin d’une carte microSD' }
  ],

  /* ── 04 — FOND ── */
  walls: RC.walls.map(function (w) { return { id: w.id, label: w.label, detail: w.detail, tone: w.tone }; }),

  /* ── 05 — MOBILIER ──
     Configurations photographiées uniquement (aucune composition libre).
     group : rubrique (seat = Choose my seat, desk = Choose my desk ;
             absent = espace vide, point de départ) ;
     photo : nom du visuel ; places : personnes assises (sert au nombre
     de micros proposé) ; addSeat : visuel avec une assise de plus,
     proposé seulement quand ce visuel existe. Aucune marque de mobilier. */
  /* ── ACCESSOIRES (Choose My Accessories) ──
     Accessoires détourés (fond transparent) posés dans la photo du setup choisi, sans photo
     par combinaison : le client les ajoute un par un, à gauche ou à droite, change de côté,
     règle, allume (lampadaires) ou retire chacun d'eux.
     group : deux accessoires d'un même groupe ne sont jamais du même côté ;
     place : 'back' = au fond du décor (lampadaires d'abord, contre l'angle, puis plantes vers le centre),
             'seat' = à côté de l'assise (repérée dans le masque du mobilier), sans ombre sur le mur.
     Plantes et tables d'appoint : visuels de synthèse provisoires (formes et dimensions du Space Simulator),
     à remplacer par les photos des objets réels.
     file : détourage ; heightCm : hauteur réelle du détourage ; range : hauteur réglable (cm) ;
     stretch : partie réglable du pied (fractions de la hauteur du détourage), seule à varier ; foot : point posé au sol (fractions de l'image) ;
     faceCenter : tourné vers le centre de la pièce (miroir) ; light : rendu une fois allumé.
     */
  decor: {
    title: 'Choose My Accessories',
    /* Tapis : le noir est celui des photos ; le gris remplace sa teinte au sol (tint : couleur moyenne visée) */
    rugs: [rc('tapis-noir'), rc('tapis-gris', { tint: [104, 104, 108] })],
    items: [
      rc('skurup', { file: 'decor/skurup.webp', thumb: 'decor/skurup-vignette.webp',
        group: 'lamp', place: 'back', side: 'L', heightCm: 126, stretch: [0.2825, 0.8104], foot: [0.63, 0.968], base: 0.73, faceCenter: true,
        light: { kind: 'spot', at: [0.1335, 0.0967], color: [255, 205, 150] },
        /* tête orientable : articulation (pixels du détourage), contour de la tête, inclinaison photographiée
           (tilt0, degrés au-dessus de l'horizontale), limites (à confirmer), directions (raccourci horizontal) */
        head: { pivot: [272, 222], tilt0: 21, tilt: [-30, 90], pad: [70, 120, 10],
          poly: [[0, 0], [262, 0], [262, 172], [249, 190], [262, 207], [274, 213], [277, 232], [256, 236], [0, 282]],
          dirs: { mur: { label: 'Mur', sx: 0.5 }, centre: { label: 'Centre', sx: 1 }, mobilier: { label: 'Mobilier', sx: 0.78 } } } }),
      rc('lauters', { file: 'decor/lauters.webp', thumb: 'decor/lauters-vignette.webp',
        group: 'lamp', place: 'back', side: 'R', heightCm: 147, stretch: [0.2029, 0.44], foot: [0.553, 0.965], base: 0.95,
        light: { kind: 'shade', box: [0.17, 0.0, 0.935, 0.205], color: [255, 214, 168] } }),
      rc('plante-150', { file: 'decor/plante-150.webp', thumb: 'decor/plante-150-vignette.webp',
        group: 'plant', place: 'back', side: 'R', heightCm: 152.2, foot: [0.504, 0.9795], base: 0.7207 }),
      rc('plante-170', { file: 'decor/plante-170.webp', thumb: 'decor/plante-170-vignette.webp',
        group: 'plant', place: 'back', side: 'L', heightCm: 171.8, foot: [0.502, 0.9819], base: 0.7179 }),
      rc('table-noire', { file: 'decor/table-noire.webp', thumb: 'decor/table-noire-vignette.webp',
        group: 'table', place: 'seat', side: 'L', heightCm: 54.8, foot: [0.5, 0.9517], base: 0.8667 }),
      rc('table-blanche', { file: 'decor/table-blanche.webp', thumb: 'decor/table-blanche-vignette.webp',
        group: 'table', place: 'seat', side: 'R', heightCm: 54.8, foot: [0.5, 0.9517], base: 0.8667 })
    ],
  },
  /* Sol visible de chaque cadrage (fractions de l'image) : ligne du mur du fond (wall), bords du sol
     au mur (back) et en bas de l'image (front), échelle en hauteur d'image par cm au mur (sWall),
     distance au point de fuite (depth) : la taille des accessoires suit la profondeur ;
     spot : emplacement des accessoires au fond du décor [u gauche (droite = 1 − u), profondeur] ;
     table : tables d'appoint quand le meuble occupe toute la largeur de la photo ('front' : devant l'accoudoir,
     [u, profondeur] : emplacement fixe, ici à côté de la tête de lit). */
  floors: {
    room: { wall: 0.8378, back: [0.0775, 0.924], front: [0, 1], sWall: 0.004189, depth: 1.144, spot: [0.1, 0.06] },
    roomWhite: { wall: 0.8191, back: [0.0807, 0.9199], front: [0, 1], sWall: 0.004011, depth: 1.0957, spot: [0.1, 0.06] },
    sofa: { wall: 0.6463, back: [0.0595, 0.9437], front: [0, 1], sWall: 0.003171, depth: 0.8642, spot: [0.08, 0.06], table: 'front' },
    bed: { wall: 0.6279, back: [0.0687, 0.9246], front: [0, 1], sWall: 0.003076, depth: 0.8399, spot: [0.08, 0.06], table: [0.15, 0.03] }
  },

  setupGroups: [
    { id: 'seat', title: 'Choose my seat' },
    { id: 'desk', title: 'Choose my desk' }
  ],
  setups: [
    { id: 'libre', label: 'Espace vide', photo: 'vide', places: 0 },
    { id: 'fauteuil-blanc', group: 'seat', label: L('ivory-seat'), photo: 'fauteuil-blanc', places: 1, furniture: ['ivory-seat'] },
    { id: 'fauteuil-capitonne', group: 'seat', label: L('taupe-sofa'), photo: 'fauteuil-taupe', places: 1, furniture: ['taupe-sofa'],
      addSeat: { photo: 'fauteuil-taupe-2', label: '2 Taupe Sofas' } },
    { id: 'canape-gris', group: 'seat', label: L('grey-sofa'), photo: 'canape-gris', places: 3, furniture: ['grey-sofa'] },
    { id: 'taupe-duo', group: 'seat', label: L('taupe-duo'), photo: 'taupe-duo', places: 2, furniture: ['taupe-duo'] },
    { id: 'black-sofa', group: 'seat', label: L('black-sofa'), photo: 'black-sofa', places: 2, furniture: ['black-sofa'] },
    { id: 'graphite-sofa', group: 'seat', label: L('graphite-sofa'), photo: 'graphite-sofa', places: 2, furniture: ['graphite-sofa'] },
    { id: 'lit-gris', group: 'seat', label: L('grey-bed'), photo: 'lit-gris', places: 2, maxMics: 2, furniture: ['grey-bed'] },
    { id: 'desk', group: 'desk', label: L('white-desk'), short: L('white-desk'), photo: 'table', places: 0, furniture: ['white-desk'] },
    { id: 'desk-grise', group: 'desk', label: L('white-desk') + ' + ' + L('graphite-chair'), short: '+ ' + L('graphite-chair'), photo: 'table-chaise-grise', places: 1, furniture: ['white-desk', 'graphite-chair'] },
    { id: 'desk-transparente', group: 'desk', label: L('white-desk') + ' + ' + L('ice-chair'), short: '+ ' + L('ice-chair'), photo: 'table-transparente-1', places: 1, furniture: ['white-desk', 'ice-chair'] },
    { id: 'desk-duo', group: 'desk', label: L('white-desk') + ' + 2 ' + L('ice-chair') + 's', short: '+ 2 ' + L('ice-chair') + 's', photo: 'table-transparente-2', places: 2, furniture: ['white-desk', 'ice-chair', 'ice-chair'] }
  ],
  /* Audio Only : configuration standard, sans personnalisation */
  standard: { wall: 'black', setup: 'libre' },

  /* ── 06 — LUMIÈRES (Audio & Video) ── */
  lights: {
    model: 'Amaran 150c',
    kelvin: RC.lights.kelvin,
    /* Réglage de référence = éclairage au moment de la prise de vue.
       Avec ces valeurs, l'aperçu montre la photo telle quelle. */
    reference: RC.lights.reference,
    fixtures: [
      { id: 'L', label: 'Projecteur gauche', short: 'Gauche' },
      { id: 'R', label: 'Projecteur droit',  short: 'Droite' },
      /* Tube RGB : éteint au départ et absent de la photo de référence.
         power = puissance par rapport à un Amaran (1 = autant). */
      { id: 'T', label: 'Tube RGB', short: 'Tube RGB', kind: 'tube', power: 1.1, start: { on: false } }
    ],
    /* Ambiances en un clic (le client peut ensuite tout ajuster) */
    presets: RC.lights.presets,
    /* Zone éclairée par chaque projecteur, par angle de vue
       (coordonnées relatives à l'image : 0 = gauche/haut, 1 = droite/bas).
       Inutile pour les photos livrées avec des passes lumière. */
    geometry: {
      face:   { L: { x: 0.18, y: 0.45, rx: 0.36, ry: 0.85 }, R: { x: 0.82, y: 0.45, rx: 0.36, ry: 0.85 } },
      gauche: { L: { x: 0.40, y: 0.50, rx: 0.48, ry: 0.70 }, R: { x: 0.78, y: 0.50, rx: 0.34, ry: 0.70 } },
      droite: { L: { x: 0.22, y: 0.50, rx: 0.34, ry: 0.70 }, R: { x: 0.60, y: 0.50, rx: 0.48, ry: 0.70 } }
    },
    /* Ombres portées par le mobilier (décalage en fraction de l'image) :
       le projecteur gauche projette l'ombre vers la droite, et inversement */
    shadows: { strength: 0.85, soft: 0.006, L: { dx: 0.05, dy: 0.008 }, R: { dx: -0.05, dy: 0.008 } },
    /* Tube RGB : au sol, derrière le mobilier, invisible, orienté vers le rideau.
       hem = bas du rideau (fraction de la hauteur), rise = hauteur du dégradé,
       width = étendue horizontale, floor = halo sur le tapis, bounce = rebond très faible dans la pièce.
       Le rideau noir absorbe la lumière, le gris la renvoie : la photo de chaque rideau fait la différence. */
    tube: { hem: 0.82, rise: 0.12, width: 0.45, floor: 0.025, bounce: 0.006,
            /* reflet propre au tissu : le velours noir absorbe mais garde un léger reflet coloré */
            sheen: { black: 0.16, grey: 0, white: 0 } },
    /* Lumière renvoyée par la pièce (murs, plafond), en part de celle des sources :
       toutes les sources éteintes → pièce entièrement noire */
    ambient: 0.22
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
    session: 'av', camera: 'byoc', cameraCard: 'own', hours: 2,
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
    // Une seule pièce pour les deux fonds : l'image Grey Wall sans mobilier (base).
    // Black Wall = cette pièce + le rideau noir en calque ; le mobilier se pose ensuite
    // en calques transparents, du fond vers l'avant (layers).
    'face/grey/vide': { base: 'face/grey__vide', layers: [] },
    'face/black/vide': { base: 'face/grey__vide', layers: ['rideau-noir'] },
    'face/grey/table': { base: 'face/grey__vide', layers: ['table'] },
    'face/black/table': { base: 'face/grey__vide', layers: ['rideau-noir', 'table'] },
    'face/grey/table-chaise-grise': { base: 'face/grey__vide', layers: ['chaise-grise', 'table'] },
    'face/black/table-chaise-grise': { base: 'face/grey__vide', layers: ['rideau-noir', 'chaise-grise', 'table'] },
    'face/grey/table-transparente-1': { base: 'face/grey__vide', layers: ['chaise-transparente-1', 'table'] },
    'face/black/table-transparente-1': { base: 'face/grey__vide', layers: ['rideau-noir', 'chaise-transparente-1', 'table'] },
    'face/grey/table-transparente-2': { base: 'face/grey__vide', layers: ['chaises-transparentes-2', 'table'] },
    'face/black/table-transparente-2': { base: 'face/grey__vide', layers: ['rideau-noir', 'chaises-transparentes-2', 'table'] },
    'face/grey/fauteuil-blanc': { base: 'face/grey__vide', layers: ['fauteuil-blanc'] },
    'face/black/fauteuil-blanc': { base: 'face/grey__vide', layers: ['rideau-noir', 'fauteuil-blanc'] },
    'face/grey/fauteuil-taupe': { base: 'face/grey__vide', layers: ['fauteuil-taupe'] },
    'face/black/fauteuil-taupe': { base: 'face/grey__vide', layers: ['rideau-noir', 'fauteuil-taupe'] },
    'face/grey/taupe-duo': { base: 'face/grey__vide', layers: ['taupe-duo'] },
    'face/black/taupe-duo': { base: 'face/grey__vide', layers: ['rideau-noir', 'taupe-duo'] },
    'face/grey/black-sofa': { base: 'face/grey__vide', layers: ['black-sofa'] },
    'face/black/black-sofa': { base: 'face/grey__vide', layers: ['rideau-noir', 'black-sofa'] },
    'face/grey/graphite-sofa': { base: 'face/grey__vide', layers: ['graphite-sofa'] },
    'face/black/graphite-sofa': { base: 'face/grey__vide', layers: ['rideau-noir', 'graphite-sofa'] },
    // White Wall : une seule pièce pour les sept configurations, celle du visuel validé White Desk + Graphite Chair ;
    // seul le mobilier change (fichiers exacts, sans perte, avec leur masque d'éclairage)
    'face/white/vide': { src: 'face/white__vide.webp', matte: 'face/white__vide__matte.png' },
    'face/white/table': { src: 'face/white__table.webp', matte: 'face/white__table__matte.png' },
    'face/white/table-chaise-grise': { src: 'face/white__table-chaise-grise.webp', matte: 'face/white__table-chaise-grise__matte.png' },
    'face/white/table-transparente-1': { src: 'face/white__table-transparente-1.webp', matte: 'face/white__table-transparente-1__matte.png' },
    'face/white/table-transparente-2': { src: 'face/white__table-transparente-2.webp', matte: 'face/white__table-transparente-2__matte.png' },
    'face/white/fauteuil-blanc': { src: 'face/white__fauteuil-blanc.webp', matte: 'face/white__fauteuil-blanc__matte.png' },
    'face/white/fauteuil-taupe': { src: 'face/white__fauteuil-taupe.webp', matte: 'face/white__fauteuil-taupe__matte.png' },
    'face/white/taupe-duo': { src: 'face/white__taupe-duo.webp', matte: 'face/white__taupe-duo__matte.png' },
    'face/white/black-sofa': { src: 'face/white__black-sofa.webp', matte: 'face/white__black-sofa__matte.png' },
    'face/white/graphite-sofa': { src: 'face/white__graphite-sofa.webp', matte: 'face/white__graphite-sofa__matte.png' },
    // Grey Sofa et Grey Bed : photos validées fournies pour chaque fond, utilisées telles quelles
    // (cadrage propre à ces photos), avec leur masque d'éclairage (rouge = mur ou rideau, vert = mobilier)
    'face/black/canape-gris': { src: 'face/black__canape-gris.webp', matte: 'face/black__canape-gris__matte.png', floor: 'sofa', frame: '3:2' },
    'face/grey/canape-gris': { src: 'face/grey__canape-gris.webp', matte: 'face/grey__canape-gris__matte.png', floor: 'sofa', frame: '3:2' },
    'face/white/canape-gris': { src: 'face/white__canape-gris.webp', matte: 'face/white__canape-gris__matte.png', floor: 'sofa', frame: '3:2' },
    'face/black/lit-gris': { src: 'face/black__lit-gris.jpg', matte: 'face/black__lit-gris__matte.png', frame: '5:4', floor: 'bed' },
    'face/grey/lit-gris': { src: 'face/grey__lit-gris.jpg', matte: 'face/grey__lit-gris__matte.png', frame: '5:4', floor: 'bed' },
    'face/white/lit-gris': { src: 'face/white__lit-gris.jpg', matte: 'face/white__lit-gris__matte.png', frame: '5:4', floor: 'bed' }
  },

  /* ── CALQUES DE MOBILIER ──
     Fichier imageBase + 'angle/meuble__<id>__layer-<largeur>.avif' (PNG en secours), communs aux deux fonds.
     Une seule table pour toutes les configurations : elle ne bouge jamais quand on change de chaise.
     add: true → reflets du verre en calque additif (« __add »), justes sur n'importe quel rideau. */
  /* Contour du rideau (commun aux deux fonds) : guide le tube RGB */
  curtainMask: 'rideau__noir__mask',

  layers: {
    // rideau noir : couleur (« __color », compressée) découpée par un masque sans perte (« __mask », PNG),
    // pour que murs, panneaux et tapis restent identiques au pixel près entre les deux fonds
    'rideau-noir': { file: 'rideau__noir', masked: true },
    // item : meuble du catalogue (Wall Simulator : sélection, déplacement, stock) ; photo : décor dont il reprend les places des micros
    'table': { item: 'white-desk' }, 'chaise-grise': { item: 'graphite-chair', places: 1, chair: true },
    'chaise-transparente-1': { add: true, item: 'ice-chair', places: 1, chair: true },
    'chaises-transparentes-2': { add: true, item: 'ice-chair', n: 2, places: 2, chair: true },
    'fauteuil-blanc': { item: 'ivory-seat', places: 1, photo: 'fauteuil-blanc' }, 'fauteuil-taupe': { item: 'taupe-sofa', places: 1, photo: 'fauteuil-taupe' },
    // canapés 2 places : même échelle et même profondeur que les fauteuils (6,24 px/cm à 1600 px), ombre de contact incluse
    'taupe-duo': { item: 'taupe-duo', places: 2, photo: 'taupe-duo' }, 'black-sofa': { item: 'black-sofa', places: 2, photo: 'black-sofa' },
    'graphite-sofa': { item: 'graphite-sofa', places: 2, photo: 'graphite-sofa' }
  }
};
})(window.ROOMCAST_CATALOGUE);
