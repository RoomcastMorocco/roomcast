/* ─────────────────────────────────────────────────────────────
   ROOMCAST — Catalogue unique
   Source commune du Configurateur (configurator/studio.config.js) et du Space Simulator (simulateur/).
   Ajouter, retirer, renommer un élément, changer ses dimensions, sa quantité ou son visuel : uniquement ici.
   Les deux outils le lisent au chargement ; rien d'autre à modifier, sauf la mise en scène propre à chacun
   (photos et calibrages du Configurateur).

   Champs d'un élément :
     id     : identifiant stable (réglages enregistrés, récapitulatifs) ;
     sim    : nom de l'élément dans les plans du Space Simulator (ne jamais changer : anciens plans) ;
     label  : dénomination affichée dans les deux outils ; detail : précision ;
     group  : furniture | decor | micro | equipment | lights ;
     size   : [largeur, profondeur, hauteur] en cm ; color : teinte du plan ; shape : dessin du plan ;
     qty    : quantité disponible chez ROOMCAST (null : sans limite connue) ;
     thumb  : vignette (chemin depuis la racine du site) ; tools : outils qui le proposent.
   ───────────────────────────────────────────────────────────── */
window.ROOMCAST_CATALOGUE = (function () {
  var BOTH = ['configurator', 'simulator'];
  var C = {
    version: 1,

    /* Fonds : tone = couleur de l'interface du Configurateur ; plan = couleur dans le Space Simulator */
    walls: [
      { id: 'black', label: 'Black Wall', detail: 'Rideaux noirs', tone: '#0d0d0d', plan: '#222225' },
      { id: 'grey',  label: 'Grey Wall',  detail: 'Rideaux gris',  tone: '#4a4a4a', plan: '#85858b' },
      { id: 'white', label: 'White Wall', detail: 'Mur blanc',     tone: '#d6d4d6', plan: '#ffffff' }
    ],

    items: [
      /* ── Mobilier ── */
      { id: 'ivory-seat', sim: 'Ivory Seat', label: 'Ivory Seat', group: 'furniture', size: [90, 85, 85], color: '#f1e9dc', shape: 'seat', qty: 1, places: 1, tools: BOTH },
      { id: 'taupe-sofa', sim: 'Velvet Seat', label: 'Taupe Sofa', group: 'furniture', size: [100, 90, 90], color: '#b49c87', shape: 'tufted', qty: 2, places: 1, tools: BOTH },
      { id: 'taupe-duo', sim: 'Taupe Duo', label: 'Taupe Duo', group: 'furniture', size: [165, 90, 90], color: '#b49c87', shape: 'tufted', qty: 1, places: 2, tools: BOTH, visual: 'à venir' },
      { id: 'grey-sofa', sim: 'Canapé 3 places', label: 'Grey Sofa', group: 'furniture', size: [210, 90, 90], color: '#85858b', shape: 'chester', qty: 2, places: 3, tools: BOTH },
      { id: 'black-sofa', sim: 'Canapé', label: 'Black Sofa', group: 'furniture', size: [160, 85, 80], color: '#222225', shape: 'leather', qty: 1, places: 2, tools: BOTH, visual: 'à venir' },
      { id: 'graphite-sofa', sim: 'Canapé IKEA 2 places', label: 'Graphite Sofa', group: 'furniture', size: [121, 78, 68], color: '#414344', shape: 'ikea', qty: 2, places: 2, tools: BOTH, visual: 'à venir' },
      { id: 'grey-bed', sim: 'Lit 180 × 200 cm', label: 'Grey Bed', detail: '180 × 200 cm', group: 'furniture', size: [180, 200, 110], color: '#77777e', shape: 'bed', qty: 1, places: 2, tools: BOTH },
      { id: 'white-desk', sim: 'White Desk', label: 'White Desk', group: 'furniture', size: [160, 75, 75], color: '#ffffff', shape: 'desk', qty: 1, desk: true, tools: BOTH },
      { id: 'graphite-chair', sim: 'Graphite Chair', label: 'Graphite Chair', group: 'furniture', size: [58, 58, 90], color: '#545458', shape: 'chair', qty: 1, places: 1, tools: BOTH },
      { id: 'ice-chair', sim: 'Ice Chair', label: 'Ice Chair', group: 'furniture', size: [55, 56, 85], color: '#b7d5dc', shape: 'chair', qty: 2, places: 1, tools: BOTH },

      /* ── Accessoires (Choose My Accessories) ── */
      { id: 'skurup', sim: 'Black Floor Lamp', label: 'Black Floor Lamp', detail: 'IKEA SKURUP · noir', group: 'decor', size: [30, 30, 126], color: '#1c1c1e', shape: 'floorlamp', qty: 1,
        lamp: { range: [118, 187], head: { tilt: [-30, 90], tilt0: 21, dirs: ['mur', 'centre', 'mobilier'] } }, thumb: 'configurator/img/decor/skurup-vignette.webp', tools: BOTH },
      { id: 'lauters', sim: 'Wood Floor Lamp', label: 'Wood Floor Lamp', detail: 'IKEA LAUTERS · frêne et blanc', group: 'decor', size: [62, 62, 147], color: '#c9a27a', shape: 'tripodlamp', qty: 1,
        lamp: { range: [119, 151] }, thumb: 'configurator/img/decor/lauters-vignette.webp', tools: BOTH },
      { id: 'plante-150', sim: 'Plante 150 cm', label: 'Plant 150 cm', detail: 'Cache-pot noir', group: 'decor', size: [50, 50, 150], color: '#456840', shape: 'plant', qty: 1,
        thumb: 'configurator/img/decor/plante-150-vignette.webp', tools: BOTH },
      { id: 'plante-170', sim: 'Plante 170 cm', label: 'Plant 170 cm', detail: 'Cache-pot noir', group: 'decor', size: [50, 50, 170], color: '#456840', shape: 'plant', qty: 2,
        thumb: 'configurator/img/decor/plante-170-vignette.webp', tools: BOTH },
      { id: 'table-noire', sim: 'Table noire', label: 'Black Side Table', detail: 'Ø 30 cm · H. 50 cm', group: 'decor', size: [30, 30, 50], color: '#29292b', shape: 'circle', qty: 1,
        thumb: 'configurator/img/decor/table-noire-vignette.webp', tools: BOTH },
      { id: 'table-blanche', sim: 'Table blanche', label: 'White Side Table', detail: 'Ø 30 cm · H. 50 cm', group: 'decor', size: [30, 30, 50], color: '#f5f5f3', shape: 'circle', qty: 1,
        thumb: 'configurator/img/decor/table-blanche-vignette.webp', tools: BOTH },
      { id: 'tapis-noir', sim: 'Tapis noir', label: 'Black Rug', detail: '260 × 280 cm', group: 'decor', size: [260, 280, 1], color: '#202023', shape: 'rug', qty: 1, rug: true, tools: BOTH },
      { id: 'tapis-gris', sim: 'Tapis gris', label: 'Grey Rug', detail: '260 × 280 cm', group: 'decor', size: [260, 280, 1], color: '#77777b', shape: 'rug', qty: 1, rug: true, tools: BOTH },

      /* ── Micros et supports (3 micros au plus, tous supports confondus) ── */
      { id: 'sm7b', label: 'Shure SM7B', group: 'micro', kind: 'mic', size: [12, 10, 20], qty: 1, tools: BOTH },
      { id: 'podmic', label: 'RØDE PodMic', group: 'micro', kind: 'mic', size: [11, 6, 17], qty: 2, tools: BOTH },
      { id: 'floor', sim: 'Micro · Trépied', label: 'Floor Stand', short: 'Pied de sol', detail: 'Pied noir, base tripode', group: 'micro', kind: 'stand',
        size: [55, 55, 125], color: '#222222', shape: 'micstand', qty: null, boom: { reach: [20, 80], length: 80.5, height: [90, 160] }, tools: BOTH },
      { id: 'arm', sim: 'Micro · Bras', label: 'RØDE PSA1+', short: 'Bras articulé', detail: 'Fixé à la table', group: 'micro', kind: 'stand',
        size: [75, 24, 125], color: '#222222', shape: 'arm', qty: null, mount: ['desk', 'side-table'], reach: [94, 86], tools: BOTH },

      /* ── Équipements ── */
      { id: 'byoc', label: 'Bring Your Own Camera', detail: 'J’apporte ma caméra', group: 'equipment', kind: 'camera', tools: BOTH },
      { id: 'osmo', label: 'DJI Osmo Pocket 3', detail: 'Mise à disposition par ROOMCAST', group: 'equipment', kind: 'camera', qty: 1, card: true, tools: BOTH },
      { id: 'camera', sim: 'Caméra', label: 'Caméra', detail: 'Sur trépied', group: 'equipment', size: [45, 45, 145], color: '#303030', shape: 'tripod', qty: 1, tools: ['simulator'] },
      { id: 'ath-m40x', sim: 'Casque', label: 'Audio-Technica ATH-M40x', short: 'Casque', group: 'equipment', kind: 'phones', size: [20, 18, 9], color: '#1b1b1d', shape: 'phones', qty: 2, tools: BOTH },
      { id: 'rodecaster', sim: 'Console', label: 'RØDECaster Pro II', short: 'Console', group: 'equipment', size: [39, 27, 8], color: '#1d1d20', shape: 'console', qty: 1, tools: BOTH },

      /* ── Lumières ── */
      { id: 'amaran', sim: 'Amaran 150c', label: 'Amaran 150c', group: 'lights', size: [90, 90, 190], color: '#e5dfcb', shape: 'light', qty: 2, tools: BOTH },
      { id: 'tube', sim: 'Tube RGB', label: 'Tube RGB', group: 'lights', size: [100, 12, 12], color: '#9081e8', shape: 'rgb', qty: 1, tools: BOTH }
    ],

    /* Réglages des Amaran, communs aux deux outils */
    lights: {
      kelvin: { min: 2500, max: 7500, step: 50 },
      reference: { on: true, intensity: 70, kelvin: 5600, hue: 0, saturation: 0 },
      presets: [
        { id: 'studio',  label: 'Studio',     L: { on: true, intensity: 70, kelvin: 5600, saturation: 0 },  R: { on: true, intensity: 70, kelvin: 5600, saturation: 0 } },
        { id: 'warm',    label: 'Chaleureux', L: { on: true, intensity: 75, kelvin: 3200, saturation: 0 },  R: { on: true, intensity: 60, kelvin: 3200, saturation: 0 } },
        { id: 'cool',    label: 'Froid',      L: { on: true, intensity: 70, kelvin: 7000, saturation: 0 },  R: { on: true, intensity: 70, kelvin: 7000, saturation: 0 } },
        { id: 'drama',   label: 'Contraste',  L: { on: true, intensity: 90, kelvin: 4300, saturation: 0 },  R: { on: true, intensity: 15, kelvin: 4300, saturation: 0 } },
        { id: 'sunset',  label: 'Sunset',     L: { on: true, intensity: 80, hue: 28,  saturation: 85 },     R: { on: true, intensity: 65, hue: 330, saturation: 60 } },
        { id: 'neon',    label: 'Néon',       L: { on: true, intensity: 80, hue: 300, saturation: 90 },     R: { on: true, intensity: 80, hue: 190, saturation: 90 } }
      ]
    },

    rules: { micsMax: 3 }
  };

  /* Couleur d'une source (même modèle que le Configurateur) : blanc selon la température (Kelvin),
     mélangé à la teinte (hue) selon la saturation. Résultat linéaire, 5600 K = blanc neutre. */
  function lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function kelvinRGB(k) {
    var t = k / 100, r, g, b;
    if (t <= 66) { r = 255; g = 99.4708025861 * Math.log(t) - 161.1195681661; b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307; }
    else { r = 329.698727446 * Math.pow(t - 60, -0.1332047592); g = 288.1221695283 * Math.pow(t - 60, -0.0755148492); b = 255; }
    return [r, g, b].map(function (v) { return Math.max(0, Math.min(255, v)) / 255; });
  }
  function hueRGB(h) {
    var hh = ((h % 360) + 360) % 360 / 60, x = 1 - Math.abs(hh % 2 - 1), i = Math.floor(hh);
    return [[1, x, 0], [x, 1, 0], [0, 1, x], [0, x, 1], [x, 0, 1], [1, 0, x]][i % 6];
  }
  var WB = kelvinRGB(5600).map(lin);
  C.lightTint = function (l) {
    var k = kelvinRGB(l.kelvin || 5600).map(lin), hu = hueRGB(l.hue || 0), s = (l.saturation || 0) / 100;
    return [0, 1, 2].map(function (i) { return (1 - s) * (k[i] / WB[i]) + s * hu[i]; });
  };
  C.kelvinRGB = kelvinRGB; C.hueRGB = hueRGB; C.srgbToLin = lin;

  var byId = {}, bySim = {};
  C.items.forEach(function (it) { byId[it.id] = it; if (it.sim) bySim[it.sim] = it; });
  C.item = function (id) { return byId[id] || null; };
  C.bySim = function (name) { return bySim[name] || null; };
  C.list = function (filter) { return C.items.filter(function (it) { for (var k in filter) if (it[k] !== filter[k]) return false; return true; }); };
  C.label = function (idOrSim) { var it = byId[idOrSim] || bySim[idOrSim]; return it ? it.label : idOrSim; };
  return C;
})();
