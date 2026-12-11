/* ─────────────────────────────────────────────────────────────
   ROOMCAST — Configurateur studio (moteur + interface), version 3
   Données : studio.config.js · Tarifs : tarifs.js · Styles : configurator.css
   Aucune dépendance externe.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var CAT = window.ROOMCAST_STUDIO;
  var host = document.getElementById('studio-configurator');
  if (!CAT || !host) return;

  var STORE_KEY = 'roomcast.studio.v' + (CAT.version || 1);
  var TARIFS = window.ROOMCAST_TARIFS || null;
  // Une seule offre : durées et prix viennent de tarifs.js (source unique)
  if (TARIFS && TARIFS.durees) CAT.times = TARIFS.durees.map(function (d) { return { hours: d.heures, label: d.label, detail: d.nom || '' }; });
  var LIGHTS = CAT.lights, FIX = LIGHTS.fixtures, REF = LIGHTS.reference, AUD = CAT.audio;
  // Les deux Amaran (sélection « Les deux », ambiances) ; le tube RGB se règle à part
  var AMA = FIX.filter(function (f) { return f.kind !== 'tube'; }), TUBES = FIX.filter(function (f) { return f.kind === 'tube'; });
  var MAX_SETUPS = CAT.maxSetups > 0 ? CAT.maxSetups : Infinity;
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ══════════════ Utilitaires ══════════════ */
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function byId(list, id) { for (var i = 0; i < (list || []).length; i++) if (list[i].id === id) return list[i]; return null; }
  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var LAY = CAT.layers || {}; // calques de mobilier (Wall Simulator)
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function h(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  var SVG = {
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10.5l5-3v9l-5-3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/>',
    close: '<path d="M7 7l10 10M17 7L7 17"/>',
    next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    prev: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    land: '<rect x="3" y="7" width="18" height="10" rx="1.5"/>',
    port: '<rect x="7" y="3" width="10" height="18" rx="1.5"/>',
    move: '<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'
  };
  function icon(name, cls) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('class', 'rcfg-ico' + (cls ? ' ' + cls : ''));
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = SVG[name];
    return s;
  }

  /* ══════════════ Couleur de la lumière ══════════════ */
  function srgbToLin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function linToSrgb(c) { c = clamp(c, 0, 1); return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; }
  // Approximation du corps noir (Tanner Helland), résultat sRGB 0–1
  function kelvinRGB(k) {
    var t = k / 100, r, g, b;
    if (t <= 66) {
      r = 255;
      g = 99.4708025861 * Math.log(t) - 161.1195681661;
      b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
    } else {
      r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
      g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
      b = 255;
    }
    return [r, g, b].map(function (v) { return clamp(v, 0, 255) / 255; });
  }
  function hueRGB(hdeg) {
    var hh = ((hdeg % 360) + 360) % 360 / 60, x = 1 - Math.abs(hh % 2 - 1), i = Math.floor(hh);
    return [[1, x, 0], [x, 1, 0], [0, 1, x], [0, x, 1], [x, 0, 1], [1, 0, x]][i % 6];
  }
  var WB = kelvinRGB(REF.kelvin).map(srgbToLin); // balance des blancs de la prise de vue
  function lightTint(l) {
    var k = kelvinRGB(l.kelvin).map(srgbToLin), hu = hueRGB(l.hue), s = l.saturation / 100;
    return [0, 1, 2].map(function (i) { return (1 - s) * (k[i] / WB[i]) + s * hu[i]; });
  }
  function lightVec(l) {
    if (!l.on) return [0, 0, 0];
    var t = lightTint(l), p = l.intensity / 100;
    return t.map(function (v) { return v * p; });
  }
  function tintCss(l) {
    if (!l.on) return '#1a1a1a';
    var t = lightTint(l), m = Math.max(t[0], t[1], t[2]) || 1;
    return 'rgb(' + t.map(function (v) { return Math.round(linToSrgb(v / m) * 255); }).join(',') + ')';
  }

  /* ══════════════ Équipement : attribution automatique selon les stocks ══════════════ */
  function stockOf(m) { return m.stock == null ? Infinity : m.stock; }
  function totalStock(group) { return group.models.reduce(function (t, m) { return t + stockOf(m); }, 0); }
  // Quantités proposées (jamais au-delà du stock total, jamais affiché)
  function counts(group) { return group.counts.filter(function (n) { return n <= totalStock(group); }); }
  // Modèles attribués pour n éléments, dans l'ordre de priorité du catalogue
  function autoMix(group, n) {
    var mix = {}, left = n;
    group.models.forEach(function (m) { var k = Math.min(left, stockOf(m)); if (k > 0) { mix[m.id] = k; left -= k; } });
    return mix;
  }
  function mixLabel(group, mix) {
    return group.models.filter(function (m) { return mix[m.id]; })
      .map(function (m) { return (mix[m.id] > 1 ? mix[m.id] + ' × ' : '') + m.label; }).join(' + ');
  }

  /* ══════════════ Catalogue : mobilier et photos ══════════════ */
  var ANGLES = CAT.angles.filter(function (a) {
    return Object.keys(CAT.photos).some(function (k) { return k.split('/')[0] === a.id; });
  });
  if (!ANGLES.length) ANGLES = [CAT.angles[0]];
  function photoExists(angle, wall, photo) { return !!CAT.photos[angle + '/' + wall + '/' + photo]; }
  // Photo livrée telle quelle (meta.src : fichier exact, jamais recompressé) ou visuel standard décliné en largeurs
  function photoFile(angle, wall, photo) { var m = CAT.photos[angle + '/' + wall + '/' + photo]; return m && m.src ? m.src : angle + '/' + wall + '__' + photo; }
  function setupDef(s) { return byId(CAT.setups, s.setup) || CAT.setups[0]; }
  function seatDef(s) { var d = setupDef(s); return d.seats ? (byId(d.seats, s.seatBy[d.id]) || d.seats[0]) : null; }
  function visualKnown(wall, photo) {
    return Object.keys(CAT.photos).some(function (k) { var p = k.split('/'); return p[1] === wall && p[2] === photo; });
  }
  // L'ajout d'une assise n'est proposé que si son visuel existe (ex. : duo de fauteuils capitonnés à venir)
  function addSeatDef(s) {
    var sd = seatDef(s), a = sd ? (sd.addSeat || null) : (setupDef(s).addSeat || null);
    return a && visualKnown(s.wall, a.photo) ? a : null;
  }
  function dblKey(s) { var sd = seatDef(s); return setupDef(s).id + (sd ? '/' + sd.id : ''); }
  function isDouble(s) { return !!(addSeatDef(s) && s.double[dblKey(s)]); }
  function soloPhoto(s) { var sd = seatDef(s); return sd ? sd.photo : setupDef(s).photo; }
  function photoOf(s) { return isDouble(s) ? addSeatDef(s).photo : soloPhoto(s); }
  function furnitureLabel(s) {
    var d = setupDef(s), sd = seatDef(s);
    if (sd) return sd.photo === d.photo ? d.label + ', sans chaise' : d.label + ' + ' + (isDouble(s) ? sd.addSeat.label : sd.label.toLowerCase());
    return isDouble(s) ? d.addSeat.label : d.label;
  }
  // Nombre de personnes assises dans le décor (sert au nombre de micros proposé)
  function placesOf(s) {
    var d = setupDef(s), sd = seatDef(s), n = sd ? (sd.places || 0) : (d.places || 0);
    return (isDouble(s) ? n + 1 : n) + extraPlaces(s);
  }
  function maxMicsOf(s) { var d = setupDef(eff(s)); return d.maxMics || Infinity; }
  function suggestedMics(s) {
    var c = counts(AUD.mics), want = Math.min(maxMicsOf(s), placesOf(eff(s))), best = c[0]; // espace vide : aucun micro
    c.forEach(function (n) { if (n <= want) best = n; });
    return best;
  }
  function micsText(n) { return n ? n + ' micro' + (n > 1 ? 's' : '') : 'Aucun micro'; }
  function wallLabel(id) { var w = byId(CAT.walls, id); return w ? w.label : id; }
  function standOK(st, s) {
    if (st.requires && st.requires.setups && st.requires.setups.indexOf(eff(s).setup) < 0) return false;
    return stockOf(st) >= s.mics;
  }
  function standText(st) { return st.short ? st.short.toLowerCase() + ' (' + st.label + ')' : st.label; }
  function standsFor(s) { return AUD.stands.filter(function (st) { return standOK(st, s); }); }
  function standOf(s) {
    var p = byId(AUD.stands, s.stand);
    return p && standOK(p, s) ? p : (standsFor(s)[0] || AUD.stands[0]);
  }

  /* ══════════════ État ══════════════ */
  function refLight() { return { on: REF.on, intensity: REF.intensity, kelvin: REF.kelvin, hue: REF.hue, saturation: REF.saturation }; }
  function lightsDefault() { var o = {}; FIX.forEach(function (f) { o[f.id] = applyLight(refLight(), f.start); }); return o; }
  function anyLightOn(s) { return FIX.some(function (f) { return s.lights[f.id].on; }); }
  function applyLight(l, r) {
    var kv = LIGHTS.kelvin;
    if (!r || typeof r !== 'object') return l;
    if ('on' in r) l.on = !!r.on;
    if (isFinite(r.intensity)) l.intensity = clamp(Math.round(r.intensity), 0, 100);
    if (isFinite(r.kelvin)) l.kelvin = clamp(Math.round(r.kelvin), kv.min, kv.max);
    if (isFinite(r.hue)) l.hue = ((Math.round(r.hue) % 360) + 360) % 360;
    if (isFinite(r.saturation)) l.saturation = clamp(Math.round(r.saturation), 0, 100);
    return l;
  }
  /* Accessoires (Choose My Accessories) : détourages posés dans la photo, à gauche ou à droite
     (side 'L' / 'R') ; par côté, un accessoire de chaque groupe (deux plantes au plus).
     Un accessoire disponible en plusieurs exemplaires (quantité du catalogue unique) est proposé autant de fois. */
  var DEC = CAT.decor || { items: [] }, FLOORS = CAT.floors || {};
  DEC.items = DEC.items.reduce(function (a, d) {
    a.push(d);
    for (var n = 2; n <= (d.stock || 1); n++) {
      var c = {}, k; for (k in d) c[k] = d[k];
      c.id = d.id + '-' + n; c.of = d.id; c.label = d.label + ' · ' + n; c.side = d.side === 'L' ? 'R' : 'L';
      a.push(c);
    }
    return a;
  }, []);
  var SIDE_CAP = { plant: 2 }, RUGS = (DEC.rugs || []);
  function decorDef(id) { return byId(DEC.items, id); }
  function sameGroup(a, b) { return (decorDef(a.id).group || a.id) === (decorDef(b.id).group || b.id); }
  // côté complet pour ce groupe (sans compter « except »)
  function sideFull(dl, id, side, except) {
    var g = decorDef(id).group || id;
    return dl.filter(function (o) { return o !== except && o.side === side && (decorDef(o.id).group || o.id) === g; }).length >= (SIDE_CAP[g] || 1);
  }
  function cleanDecor(raw) {
    var out = [], seen = {};
    (Array.isArray(raw) ? raw : []).forEach(function (o) {
      if (!o || !decorDef(o.id) || seen[o.id]) return;
      seen[o.id] = 1;
      var side = o.side === 'L' || o.side === 'R' ? o.side : (isFinite(o.u) ? (+o.u < 0.5 ? 'L' : 'R') : decorDef(o.id).side || 'L');
      var def = decorDef(o.id), rg = def.range || [def.heightCm, def.heightCm];
      var it = { id: o.id, side: side, on: o.on !== false, h: isFinite(o.h) ? clamp(Math.round(+o.h), rg[0], rg[1]) : def.heightCm };
      if (+o.dx) it.dx = clamp(+o.dx, -400, 400); if (+o.dz) it.dz = clamp(+o.dz, -300, 300);
      if (def.head) { var hp = headPose(def, o); it.tilt = hp.tilt; it.dir = hp.dir; }
      out.push(it);
    });
    out.forEach(function (o, i) { // capacité de chaque côté
      if (sideFull(out.slice(0, i), o.id, o.side)) o.side = o.side === 'L' ? 'R' : 'L';
    });
    return out;
  }
  function baseSetup() {
    return {
      wall: CAT.walls[0].id, setup: CAT.setups[0].id, seatBy: {}, double: {},
      angle: ANGLES[0].id, aspect: '16:9', zoom: 1, cx: 0.5, cy: 0.5, lights: lightsDefault(),
      mics: counts(AUD.mics)[0], micsAuto: true, stand: AUD.stands[0].id,
      phones: counts(AUD.phones)[0], decor: [], micCfg: cleanMicCfg(), rug: RUGS.length ? RUGS[0].id : null
    };
  }
  // Applique des réglages (mémorisés ou du catalogue) en ne gardant que les valeurs valides
  function applySetup(d, raw) {
    if (!raw || typeof raw !== 'object') return d;
    if (byId(CAT.walls, raw.wall)) d.wall = raw.wall;
    if (byId(CAT.setups, raw.setup)) d.setup = raw.setup;
    CAT.setups.forEach(function (x) {
      if (!x.seats) return;
      var v = raw.seatBy && raw.seatBy[x.id];
      if (byId(x.seats, v)) d.seatBy[x.id] = v;
      if (raw.seat && x.id === d.setup && byId(x.seats, raw.seat)) d.seatBy[x.id] = raw.seat;
    });
    if (raw.double && typeof raw.double === 'object') for (var k in raw.double) d.double[k] = !!raw.double[k];
    if (raw.double === true) d.double[dblKey(d)] = true;
    if (byId(ANGLES, raw.angle)) d.angle = raw.angle;
    if (raw.aspect === '16:9' || raw.aspect === '9:16') d.aspect = raw.aspect;
    if (isFinite(raw.zoom)) d.zoom = clamp(+raw.zoom, 1, 3);
    if (isFinite(raw.cx)) d.cx = clamp(+raw.cx, 0, 1);
    if (isFinite(raw.cy)) d.cy = clamp(+raw.cy, 0, 1);
    if (raw.lights) FIX.forEach(function (f) { applyLight(d.lights[f.id], raw.lights[f.id]); });
    ['mics', 'phones'].forEach(function (k) { if (counts(AUD[k]).indexOf(raw[k]) >= 0) d[k] = raw[k]; });
    if ('micsAuto' in raw) d.micsAuto = !!raw.micsAuto;
    else if (counts(AUD.mics).indexOf(raw.mics) >= 0) d.micsAuto = false;
    if (d.micsAuto) d.mics = suggestedMics(d);
    if (byId(AUD.stands, raw.stand)) d.stand = raw.stand;
    if (raw.micCfg) d.micCfg = cleanMicCfg(raw.micCfg);
    if (byId(RUGS, raw.rug)) d.rug = raw.rug;
    if (raw.decor) d.decor = cleanDecor(raw.decor);
    // Wall Simulator : positions (cm) des meubles du décor et meubles ajoutés
    if (raw.pose && typeof raw.pose === 'object') { d.pose = {}; Object.keys(raw.pose).forEach(function (k) { var q = raw.pose[k]; if (LAY[k] && LAY[k].item && q) d.pose[k] = { dx: clamp(+q.dx || 0, -400, 400), dz: clamp(+q.dz || 0, -300, 300) }; }); }
    if (Array.isArray(raw.extra)) d.extra = raw.extra.filter(function (e) { return e && LAY[e.layer] && LAY[e.layer].photo; }).slice(0, 4)
      .map(function (e) { return { layer: e.layer, dx: clamp(+e.dx || 0, -400, 400), dz: clamp(+e.dz || 0, -300, 300) }; });
    return d;
  }
  var START = CAT.start || {};
  function setupDefaults() { return applySetup(baseSetup(), START.setup); }
  function applyGlobal(d, raw) {
    if (!raw || typeof raw !== 'object') return d;
    if (byId(CAT.sessions, raw.session)) d.session = raw.session;
    if (byId(CAT.cameras, raw.camera)) d.camera = raw.camera;
    if (byId(CAT.cameraCard, raw.cameraCard)) d.cameraCard = raw.cameraCard;
    if (CAT.times.some(function (t) { return t.hours === +raw.hours; })) d.hours = +raw.hours; // durée d'une ancienne grille : durée par défaut
    return d;
  }
  function defaults() {
    var d = applyGlobal({
      session: CAT.sessions[CAT.sessions.length - 1].id, camera: CAT.cameras[0].id,
      cameraCard: CAT.cameraCard[0].id, hours: 2
    }, START);
    d.setups = [setupDefaults()]; d.active = 0; d.touched = false; d.space = null;
    return d;
  }
  function sanitize(raw) {
    var d = defaults();
    if (!raw || typeof raw !== 'object') return d;
    applyGlobal(d, raw);
    if (Array.isArray(raw.setups) && raw.setups.length) {
      d.setups = raw.setups.slice(0, MAX_SETUPS).map(function (r) { return applySetup(setupDefaults(), r); });
    }
    d.active = clamp(Math.round(+raw.active || 0), 0, d.setups.length - 1);
    d.touched = !!raw.touched;
    d.space = cleanSpace(raw.space);
    return d;
  }
  /* Aménagement validé dans le ROOMCAST Space Simulator (page simulateur/) :
     plan complet (JSON du simulateur), fond, lignes de son récapitulatif et points à vérifier */
  function cleanSpace(p) {
    if (!p || typeof p !== 'object' || typeof p.data !== 'string' || p.data.length > 20000) return null;
    var a; try { a = JSON.parse(p.data); } catch (e) { return null; }
    if (!a || a.version !== 1 || !byId(CAT.walls, a.wall) || !Array.isArray(a.items)) return null;
    var txt = function (v, n) { return String(v == null ? '' : v).slice(0, n); };
    var mics = a.items.filter(function (o) { return o && /^Micro · /.test(o.name); }).length;
    return {
      data: p.data, wall: a.wall, mics: mics, sig: typeof p.sig === 'string' && p.sig.length < 20000 ? p.sig : null,
      rows: (Array.isArray(p.rows) ? p.rows : []).filter(Array.isArray).slice(0, 8)
        .map(function (r) { return [txt(r[0], 60), txt(r[1], 300)]; }).filter(function (r) { return r[0] && r[0] !== 'Fond'; }),
      warnings: (Array.isArray(p.warnings) ? p.warnings : []).slice(0, 6).map(function (w) { return txt(w, 120); }),
      approx: p.approx === true, t: +p.t || 0
    };
  }
  var state;
  try { state = sanitize(JSON.parse(localStorage.getItem(STORE_KEY))); } catch (e) { state = defaults(); }
  // En Audio Only, un seul jeu de réglages audio (celui du premier décor)
  function cur() { return isAV() ? state.setups[state.active] : state.setups[0]; }
  // Décor réellement utilisé : en Audio Only, la configuration standard (sans personnalisation)
  var STD = CAT.standard || { wall: CAT.walls[0].id, setup: CAT.setups[0].id };
  function eff(s) {
    if (isAV()) return s;
    return { wall: STD.wall, setup: STD.setup, seatBy: {}, double: {}, angle: ANGLES[0].id, aspect: '16:9', zoom: 1, cx: 0.5, cy: 0.5,
      lights: s.lights, mics: s.mics, micsAuto: s.micsAuto, stand: s.stand, phones: s.phones, micCfg: s.micCfg };
  }
  function isAV() { return !state || state.session === 'av'; } // pendant le chargement, réglages de décor
  function angleOf(s) { return isAV() && byId(ANGLES, s.angle) ? s.angle : ANGLES[0].id; }

  var saveTimer = null;
  function saveNow() {
    clearTimeout(saveTimer); saveTimer = null;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 250); }
  window.addEventListener('pagehide', function () { if (saveTimer) saveNow(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && saveTimer) saveNow(); });

  /* ══════════════ Rendu WebGL ══════════════ */
  var VS = 'attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.0,1.0);}';
  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'varying vec2 vUv;',
    'uniform sampler2D uBase;uniform sampler2D uPassL;uniform sampler2D uPassR;',
    'uniform float uPasses;uniform vec4 uView;uniform vec3 uAmbC;uniform vec3 uAmbR;uniform float uOn;',
    'uniform vec3 uColL;uniform vec3 uColR;uniform vec3 uColT;uniform vec3 uRefL;uniform vec3 uRefR;',
    'uniform vec4 uGeoL;uniform vec4 uGeoR;',
    'uniform sampler2D uMatte;uniform float uHasMatte;uniform vec4 uTube;uniform vec4 uShL;uniform vec4 uShR;uniform float uSheen;',
    'uniform vec4 uLP[3];uniform vec3 uLC[3];uniform vec4 uLD[3];uniform float uLN;uniform vec2 uFl;',
    'vec3 toLin(vec3 c){return pow(c,vec3(2.2));}',
    'float pool(vec2 p,vec4 g){vec2 d=(p-g.xy)/g.zw;return exp(-1.6*dot(d,d));}',
    'float cov(vec2 p){return uHasMatte*texture2D(uMatte,p).g;}',
    // Ombre portée par le mobilier : sur le rideau elle part à l'opposé du projecteur et un peu vers le bas,
    // au sol elle part vers l'arrière (vers le haut de l'image)
    'float shade(vec2 t,vec4 s){',
    '  vec2 d=vec2(s.x,t.y>uTube.x?-abs(s.y)*2.5:abs(s.y));float a=0.0;',
    '  for(int i=0;i<5;i++){vec2 o=t-d*(0.55+0.2*float(i));',
    '    a+=cov(o)+cov(o+vec2(s.z,0.0))+cov(o-vec2(s.z,0.0));}',
    '  return clamp(a/15.0,0.0,1.0)*(1.0-cov(t))*s.w;',
    '}',
    // Tube RGB posé au sol derrière le mobilier, orienté vers le rideau : fort en bas, dégradé vers le haut,
    // masqué par le mobilier ; un léger halo sur le tapis au pied du rideau
    'float tube(vec2 t){',
    '  vec4 m=texture2D(uMatte,t)*uHasMatte;float free=1.0-max(m.g,m.b);float dy=uTube.x-t.y;',
    '  float hx=exp(-pow(abs(t.x-0.5)/uTube.z,4.0));',
    '  float onC=m.r*(dy>=0.0?exp(-dy/uTube.y):1.0);',
    '  float onF=(1.0-m.r)*(dy<0.0?0.45*exp(dy/uTube.w):0.0);',
    '  return (onC+onF)*free*hx;',
    '}',
    // Lampadaires : sources ponctuelles indépendantes qui s'additionnent. Position de la tête dans la photo,
    // orientation et ouverture du faisceau, couleur, atténuation avec la distance (échelle du mur), profondeur du sol,
    // ombre portée par le mobilier (marche vers la source dans le masque) et lumière renvoyée par la pièce.
    'vec3 lamps(vec2 t){',
    '  vec3 acc=vec3(0.0);if(uLN<0.5)return acc;',
    '  vec4 m=texture2D(uMatte,t)*uHasMatte;',
    '  float fl=(1.0-max(max(m.r,m.g),m.b))*step(uFl.y,t.y);float dep=fl*(t.y-uFl.y)/max(1.0-uFl.y,0.01);',
    '  for(int i=0;i<3;i++){',
    '    if(float(i)>=uLN)break;',
    '    vec4 P=uLP[i];vec4 D=uLD[i];vec2 d=(t-P.xy)*vec2(uFl.x,1.0);',
    '    float r=length(d)/P.z;float dz=P.w+dep*1.6;float r2=r*r+dz*dz;',
    '    float cone=1.0;if(D.z>0.0){float c=dot(d/max(length(d),0.0001),D.xy);cone=mix(D.w,1.0,pow(max(c,0.0),D.z));}',
    '    float inc=1.0-0.3*m.g-0.2*fl;',
    // ombre douce : part du trajet vers la source masquée par le mobilier (forte au sol, légère sur le mur, voisin du mobilier)
    '    float occ=0.0;if(m.g<0.5){for(int k=1;k<17;k++){vec2 q=mix(t,P.xy,float(k)/17.0);occ+=texture2D(uMatte,q).g+0.5*texture2D(uMatte,q+vec2(0.004,0.0)).g+0.5*texture2D(uMatte,q-vec2(0.004,0.0)).g;}occ=clamp(occ/16.0,0.0,1.0);}',
    '    float ow=mix(0.3,0.85,fl);',
    '    acc+=uLC[i]*(cone*inc*(1.0-ow*occ*uHasMatte)/(1.0+1.6*r2)+0.06/(1.0+0.3*r2));',
    '  }',
    '  return acc;',
    '}',
    'void main(){',
    '  vec2 t=vec2(uView.x+(vUv.x-0.5)*uView.z,uView.y-(vUv.y-0.5)*uView.w);',
    '  vec3 base=toLin(texture2D(uBase,t).rgb);vec3 col;',
    '  if(uPasses>0.5){',
    // Trois prises de vue : éteint + gauche seul + droite seul (la lumière s'additionne)
    '    vec3 l=max(toLin(texture2D(uPassL,t).rgb)-base,0.0);',
    '    vec3 r=max(toLin(texture2D(uPassR,t).rgb)-base,0.0);',
    '    col=base*uOn+l*uColL*(1.0-shade(t,uShL))+r*uColR*(1.0-shade(t,uShR))+base*uColT*tube(t)+(base+l+r)*lamps(t);',
    '  }else{',
    // Photo unique : ré-éclairage relatif à l'éclairage de la prise de vue
    '    float pl=pool(t,uGeoL);float pr=pool(t,uGeoR);',
    // lumière renvoyée par la pièce : proportionnelle aux sources (toutes éteintes = noir complet)
    '    vec3 il=uAmbC+uColL*pl*(1.0-shade(t,uShL))+uColR*pr*(1.0-shade(t,uShR))+uColT*tube(t)+lamps(t);',
    '    vec3 rf=uAmbR+uRefL*pl+uRefR*pr;',
    '    col=base*il/max(rf,vec3(0.001));',
    // velours noir : léger reflet coloré du tube qui suit les plis du rideau
    '    float fold=clamp(dot(base,vec3(0.333))/0.02,0.0,1.0);',
    '    col+=uColT*tube(t)*texture2D(uMatte,t).r*uHasMatte*uSheen*(0.35+0.65*fold);',
    '  }',
    // Écrêtage doux des hautes lumières (n'altère jamais la photo de référence)
    '  vec3 k=max(min(base,vec3(1.0)),vec3(0.85));vec3 ov=max(col-k,0.0);',
    '  col=min(col,k)+(1.0-k)*(1.0-exp(-ov/max(1.0-k,vec3(0.0001))));',
    '  gl_FragColor=vec4(pow(clamp(col,0.0,1.0),vec3(1.0/2.2)),1.0);',
    '}'
  ].join('\n');

  function createGL(canvas) {
    var opts = { antialias: false, premultipliedAlpha: false, alpha: false, preserveDrawingBuffer: true };
    var gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    if (!gl) return null;
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var prog, loc = {}, tex = {};
    function init() {
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var aPos = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      ['uBase', 'uPassL', 'uPassR', 'uPasses', 'uView', 'uAmbC', 'uAmbR', 'uOn', 'uColL', 'uColR', 'uColT', 'uRefL', 'uRefR', 'uGeoL', 'uGeoR', 'uMatte', 'uHasMatte', 'uTube', 'uShL', 'uShR', 'uSheen', 'uLP', 'uLC', 'uLD', 'uLN', 'uFl']
        .forEach(function (n) { loc[n] = gl.getUniformLocation(prog, n); });
      ['uBase', 'uPassL', 'uPassR', 'uMatte'].forEach(function (n, i) {
        var t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
        gl.uniform1i(loc[n], i);
        tex[n] = { t: t, unit: i, src: null };
      });
    }
    init();
    function upload(name, img) {
      var x = tex[name];
      if (x.src === img) return;
      gl.activeTexture(gl.TEXTURE0 + x.unit);
      gl.bindTexture(gl.TEXTURE_2D, x.t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      x.src = img;
    }
    return {
      kind: 'webgl',
      restore: function () { tex = {}; loc = {}; init(); },
      invalidate: function () { if (tex.uBase) { tex.uBase.src = null; tex.uMatte.src = null; } },
      draw: function (p) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        upload('uBase', p.base);
        if (p.passL) { upload('uPassL', p.passL); upload('uPassR', p.passR); }
        if (p.matte) upload('uMatte', p.matte);
        gl.uniform1f(loc.uHasMatte, p.matte ? 1 : 0); gl.uniform1f(loc.uSheen, p.tube.sheen || 0);
        gl.uniform4f(loc.uTube, p.tube.hem, p.tube.rise, p.tube.width, p.tube.floor);
        gl.uniform4f(loc.uShL, p.shadow.L.dx, p.shadow.L.dy, p.shadow.soft, p.shadow.strength);
        gl.uniform4f(loc.uShR, p.shadow.R.dx, p.shadow.R.dy, p.shadow.soft, p.shadow.strength);
        gl.uniform1f(loc.uPasses, p.passL ? 1 : 0);
        gl.uniform4f(loc.uView, p.view.cx, p.view.cy, p.view.w, p.view.h);
        gl.uniform3fv(loc.uAmbC, p.amb.C); gl.uniform3fv(loc.uAmbR, p.amb.R); gl.uniform1f(loc.uOn, p.on ? 1 : 0);
        gl.uniform3fv(loc.uColL, p.col.L); gl.uniform3fv(loc.uColR, p.col.R); gl.uniform3fv(loc.uColT, p.col.T);
        gl.uniform3fv(loc.uRefL, p.ref.L); gl.uniform3fv(loc.uRefR, p.ref.R);
        gl.uniform4f(loc.uGeoL, p.geo.L.x, p.geo.L.y, p.geo.L.rx, p.geo.L.ry);
        gl.uniform4f(loc.uGeoR, p.geo.R.x, p.geo.R.y, p.geo.R.rx, p.geo.R.ry);
        var lp = p.lamps || { n: 0 };
        gl.uniform1f(loc.uLN, lp.n || 0);
        if (lp.n) { gl.uniform4fv(loc.uLP, lp.P); gl.uniform3fv(loc.uLC, lp.C); gl.uniform4fv(loc.uLD, lp.D); gl.uniform2f(loc.uFl, lp.asp, lp.wall); }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  }
  // Repli sans WebGL : la photo s'affiche, sans simulation de lumière
  function create2D(canvas) {
    var ctx = canvas.getContext('2d');
    return {
      kind: '2d',
      draw: function (p) {
        if (!p.on) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height); return; }
        var iw = p.base.naturalWidth || p.base.width, ih = p.base.naturalHeight || p.base.height;
        ctx.drawImage(p.base, (p.view.cx - p.view.w / 2) * iw, (p.view.cy - p.view.h / 2) * ih,
          p.view.w * iw, p.view.h * ih, 0, 0, canvas.width, canvas.height);
      }
    };
  }

  /* ══════════════ Images ══════════════ */
  var imgCache = {};
  function loadOne(url) {
    if (!imgCache[url]) imgCache[url] = new Promise(function (res, rej) {
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () { (im.decode ? im.decode() : Promise.resolve()).then(function () { res(im); }, function () { res(im); }); };
      im.onerror = function () { delete imgCache[url]; rej(new Error(url)); };
      im.src = url;
    });
    return imgCache[url];
  }
  // AVIF d'abord, JPEG en secours
  function loadImage(stem) { return loadOne(stem + '.avif').catch(function () { return loadOne(stem + '.jpg'); }); }
  // Calque de mobilier transparent (AVIF, PNG en secours)
  function loadLayer(stem) { return loadOne(stem + '.avif').catch(function () { return loadOne(stem + '.png'); }); }
  // Fond (espace vide) + calques de mobilier, réunis avant l'éclairage :
  // le fond reste strictement identique, le mobilier est le même sur les deux rideaux
  var layerCache = {}, layerOrder = [];
  // Masque d'éclairage (rouge = rideau, vert = mobilier) : il guide le tube RGB et les ombres portées
  function paintMatte(mg, img, color, w, hh) {
    var t = document.createElement('canvas'); t.width = w; t.height = hh;
    var tg = t.getContext('2d');
    tg.drawImage(img, 0, 0, w, hh);
    tg.globalCompositeOperation = 'source-in';
    tg.fillStyle = color; tg.fillRect(0, 0, w, hh);
    mg.globalCompositeOperation = 'lighter'; mg.drawImage(t, 0, 0); mg.globalCompositeOperation = 'source-over';
  }
  function composeLayers(key, bg, parts, curtain) {
    if (layerCache[key]) return layerCache[key];
    var w = bg.naturalWidth || bg.width, hh = bg.naturalHeight || bg.height;
    var c = document.createElement('canvas'); c.width = w; c.height = hh;
    var g = c.getContext('2d');
    var m = document.createElement('canvas'); m.width = w; m.height = hh;
    var mg = m.getContext('2d');
    mg.fillStyle = '#000'; mg.fillRect(0, 0, w, hh);
    if (curtain) paintMatte(mg, curtain, '#f00', w, hh);
    parts.forEach(function (p) { if (!p.mask) paintMatte(mg, p.layer, '#0f0', w, hh); });
    g.drawImage(bg, 0, 0, w, hh);
    parts.forEach(function (p) {
      if (p.mask) {
        // couleur découpée par le masque exact, puis posée sur la pièce
        var t = document.createElement('canvas'); t.width = w; t.height = hh;
        var tg = t.getContext('2d');
        tg.drawImage(p.mask, 0, 0, w, hh);
        tg.globalCompositeOperation = 'source-in';
        tg.drawImage(p.layer, 0, 0, w, hh);
        g.drawImage(t, 0, 0);
        return;
      }
      g.drawImage(p.layer, 0, 0, w, hh);
      if (p.add) { g.globalCompositeOperation = 'lighter'; g.drawImage(p.add, 0, 0, w, hh); g.globalCompositeOperation = 'source-over'; }
    });
    layerOrder.push(key);
    if (layerOrder.length > 8) delete layerCache[layerOrder.shift()];
    return (layerCache[key] = { base: c, matte: m });
  }
  function layerStem(angle, id) { return CAT.imageBase + angle + '/' + (((CAT.layers || {})[id] || {}).file || 'meuble__' + id); }
  function hasAdd(id) { return !!((CAT.layers || {})[id] || {}).add; }
  function isMasked(id) { return !!((CAT.layers || {})[id] || {}).masked; }
  // Deux fichiers par calque : [calque, reflets] ou, pour un calque découpé, [couleur, masque]
  function layerJobs(angle, id, width) {
    var st = layerStem(angle, id);
    if (isMasked(id)) return [loadImage(st + '__color-' + width), loadOne(st + '__mask-' + width + '.png')];
    return [loadLayer(st + '__layer-' + width), hasAdd(id) ? loadLayer(st + '__add-' + width) : Promise.resolve(null)];
  }
  var placeholders = {};
  function placeholder(wallId) {
    if (placeholders[wallId]) return placeholders[wallId];
    var c = document.createElement('canvas'); c.width = 1280; c.height = 720;
    var g = c.getContext('2d'), w = byId(CAT.walls, wallId);
    g.fillStyle = (w && w.tone) || '#111'; g.fillRect(0, 0, c.width, c.height);
    var v = g.createRadialGradient(640, 360, 120, 640, 360, 760);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = v; g.fillRect(0, 0, c.width, c.height);
    return (placeholders[wallId] = c);
  }
  function pickWidth(need) {
    var ws = (CAT.imageWidths || [1280]).slice().sort(function (a, b) { return a - b; });
    for (var i = 0; i < ws.length; i++) if (ws[i] >= need) return ws[i];
    return ws[ws.length - 1];
  }
  // Petite image (vignette) avec repli JPEG
  function photoImg(file, cls) {
    var im = h('img', { class: cls || '', alt: '', decoding: 'async', draggable: 'false' });
    im.onerror = function () {
      if (/\.avif$/.test(im.src)) im.src = im.src.replace(/\.avif$/, '.jpg');
      else im.style.visibility = 'hidden';
    };
    setImg(im, file);
    return im;
  }
  function setImg(im, file) {
    var src = file ? CAT.imageBase + file + (/\.\w+$/.test(file) ? '' : '-' + (CAT.imageWidths || [1280])[0] + '.avif') : '';
    if (im._file === file) return;
    im._file = file; im.style.visibility = file ? '' : 'hidden';
    if (file) im.src = src; else im.removeAttribute('src');
  }
  // Visuel à afficher pour un décor (repli sur la version solo si le visuel manque)
  function visualFor(s) {
    s = eff(s);
    var a = angleOf(s), ph = photoOf(s);
    if (photoExists(a, s.wall, ph)) return { file: photoFile(a, s.wall, ph), meta: CAT.photos[a + '/' + s.wall + '/' + ph], missing: false };
    var alts = [soloPhoto(s), setupDef(s).photo];
    for (var i = 0; i < alts.length; i++) {
      if (photoExists(a, s.wall, alts[i])) return { file: photoFile(a, s.wall, alts[i]), meta: CAT.photos[a + '/' + s.wall + '/' + alts[i]], missing: true };
    }
    return { file: null, meta: null, missing: true };
  }

  /* ══════════════ Interface : composants ══════════════ */
  // Groupe d'options : reconstruit seulement si la liste change (le focus est préservé)
  function OptGroup(cls, label) {
    var wrap = h('div', { class: 'rcfg-opts ' + (cls || ''), role: 'group', 'aria-label': label || null });
    var sig = null, btns = [];
    return {
      el: wrap,
      render: function (items, selected, onPick) {
        var s = items.map(function (i) { return [i.id, i.label, i.detail || '', i.soon ? 1 : 0, i.img || '', i.swatch || '', i.price || ''].join('|'); }).join('~');
        if (s !== sig) {
          sig = s; wrap.innerHTML = '';
          btns = items.map(function (it) {
            var kids = [];
            if (it.img !== undefined) kids.push(h('span', { class: 'rcfg-opt-pic' }, [photoImg(it.img)]));
            if (it.icon) kids.push(icon(it.icon, 'rcfg-opt-ico'));
            if (it.swatch) kids.push(h('span', { class: 'rcfg-swatch', style: 'background:' + it.swatch }));
            kids.push(h('span', { class: 'rcfg-opt-txt' }, [
              h('span', { class: 'rcfg-opt-lbl', text: it.label }),
              it.detail ? h('span', { class: 'rcfg-opt-det', text: it.detail }) : null,
              it.soon ? h('span', { class: 'rcfg-opt-soon', text: 'Visuel à venir' }) : null
            ]));
            if (it.price) kids.push(h('span', { class: 'rcfg-opt-price', text: it.price }));
            var b = h('button', { class: 'rcfg-opt' + (it.img !== undefined ? ' has-pic' : ''), type: 'button', 'aria-pressed': 'false' }, kids);
            b._id = it.id;
            b.addEventListener('click', function () { b._pick(it.id); });
            wrap.appendChild(b);
            return b;
          });
        }
        btns.forEach(function (b) { b._pick = onPick; b.setAttribute('aria-pressed', b._id === selected ? 'true' : 'false'); });
      }
    };
  }
  // Commande segmentée (quantités, format…)
  function Seg(label, items, onPick) {
    var el = h('div', { class: 'rcfg-seg', role: 'group', 'aria-label': label });
    var btns = items.map(function (it) {
      var b = h('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': it.aria || null,
        onclick: function () { onPick(it.id); } }, [it.icon ? icon(it.icon) : null, it.label]);
      b._id = it.id; el.appendChild(b); return b;
    });
    return {
      el: el,
      set: function (v, enabled) {
        btns.forEach(function (b) {
          b.setAttribute('aria-pressed', b._id === v ? 'true' : 'false');
          b.disabled = enabled ? !enabled(b._id) : false;
        });
      }
    };
  }
  function section(title, kids, cls) {
    return h('div', { class: 'rcfg-sec' + (cls ? ' ' + cls : '') }, [title ? h('div', { class: 'rcfg-sec-t', text: title }) : null].concat(kids));
  }

  /* ══════════════ Interface : structure ══════════════ */
  host.classList.add('rcfg-host');
  host.innerHTML = '';
  var root = h('div', { class: 'rcfg' });
  var canvas = h('canvas', { class: 'rcfg-canvas', 'aria-hidden': 'true' });
  var fade = h('canvas', { class: 'rcfg-fade', 'aria-hidden': 'true' });
  var pendingTxt = h('div', { class: 'rcfg-pending-txt' });
  var pending = h('div', { class: 'rcfg-pending', hidden: true }, [h('div', { class: 'rcfg-pending-eye', text: 'Visuel à venir' }), pendingTxt]);
  var tag = h('div', { class: 'rcfg-tag' });
  var gesture = h('div', { class: 'rcfg-gesture', hidden: true }, [icon('move'), h('span', { text: 'Glissez pour cadrer · molette ou pincement pour zoomer' })]);
  var stageReset = h('button', { class: 'rcfg-mini', type: 'button', hidden: true, onclick: function () { resetFraming(); } },
    [icon('reset'), 'Reset framing']);
  // Fiche du plateau en direct, posée sur l'aperçu : chaque choix s'y inscrit
  var specEl = h('div', { class: 'rcfg-spec', 'aria-hidden': 'true' });
  var caption = h('p', { class: 'rcfg-caption', text: 'Simulation indicative' });
  var glowCv = h('canvas', { class: 'rcfg-glow', 'aria-hidden': 'true' });
  var frame = h('div', { class: 'rcfg-frame' }, [canvas, glowCv, fade, pending, tag, caption, specEl, gesture, h('div', { class: 'rcfg-tools' }, [stageReset])]);
  var live = h('div', { class: 'rcfg-sr', 'aria-live': 'polite' });
  var stage = h('div', { class: 'rcfg-stage', role: 'img' }, [frame, live]);

  // Bandeau des décors (miniatures) sous l'aperçu
  var thumbsEl = h('div', { class: 'rcfg-thumbs', role: 'group', 'aria-label': 'Décors de la session' });
  var addSetupBtn = h('button', { class: 'rcfg-addsetup', type: 'button', onclick: function () { addSetup(); },
    title: 'Préparer un autre décor, installé pendant votre session (sans supplément)' },
    [icon('plus'), h('span', { class: 'rcfg-addsetup-t' }, [h('span', { class: 'rcfg-addsetup-l', text: 'Add another setup' }), h('span', { class: 'rcfg-addsetup-d', text: 'Pendant votre session · sans supplément' })]),
     h('span', { class: 'rcfg-addsetup-s', text: 'Add setup' })]);
  var strip = h('div', { class: 'rcfg-strip' }, [thumbsEl, addSetupBtn]);

  // Panneau
  var tabsEl = h('div', { class: 'rcfg-tabs', role: 'tablist', 'aria-label': 'Étapes du configurateur' });
  var body = h('div', { class: 'rcfg-body' });
  var tabs = {}, panes = {}, paneTitles = {}, paneScope = {};
  var currentStep = CAT.steps[0].id;
  var visited = {}; visited[currentStep] = true;
  CAT.steps.forEach(function (st) {
    tabs[st.id] = h('button', {
      class: 'rcfg-tab', type: 'button', role: 'tab', id: 'rcfg-tab-' + st.id, 'aria-controls': 'rcfg-pane-' + st.id,
      onclick: function () { go(st.id); }
    }, [h('span', { class: 'rcfg-tab-num' }), h('span', { class: 'rcfg-tab-lbl', text: st.tab })]);
    tabs[st.id]._num = tabs[st.id].firstChild;
    tabsEl.appendChild(tabs[st.id]);
    paneTitles[st.id] = h('span', {});
    paneScope[st.id] = h('span', { class: 'rcfg-scope', hidden: true });
    panes[st.id] = h('div', { class: 'rcfg-pane', role: 'tabpanel', id: 'rcfg-pane-' + st.id, 'aria-labelledby': 'rcfg-tab-' + st.id, tabindex: '-1' },
      [h('div', { class: 'rcfg-pane-title' }, [paneTitles[st.id], paneScope[st.id]])]);
    body.appendChild(panes[st.id]);
  });
  tabsEl.addEventListener('keydown', function (e) {
    var vs = visibleSteps(), i = vs.indexOf(currentStep);
    if (e.key === 'ArrowRight') i = (i + 1) % vs.length;
    else if (e.key === 'ArrowLeft') i = (i - 1 + vs.length) % vs.length;
    else return;
    e.preventDefault(); go(vs[i]); tabs[vs[i]].focus();
  });
  function visibleSteps() {
    return CAT.steps.filter(function (st) { return !st.sessions || st.sessions.indexOf(state.session) >= 0; })
      .map(function (st) { return st.id; });
  }
  var PER_SETUP = { setup: 1 };
  // rubriques repliables de l'étape Setup : chacune a son contenu (barre d'outils en tête)
  var FOLDS = CAT.setupFolds || [], folds = {}, foldVal = {};
  FOLDS.forEach(function (f) { panes[f.id] = h('div', { class: 'rcfg-fold-body' }, [h('div', { class: 'rcfg-fold-tools' })]); });
  function foldOn(f) { return !f.sessions || f.sessions.indexOf(state.session) >= 0; }
  function foldOpen(id) { return currentStep === 'setup' && folds[id] && folds[id].open && !folds[id].hidden; }

  // ── 01 Session
  var gTime = OptGroup('rcfg-durations', 'Durée de la session');
  panes.session.appendChild(gTime.el);

  // ── 02 Audio : le client choisit des quantités, les modèles suivent
  var micSeg = Seg('Nombre de microphones', counts(AUD.mics).map(function (n) { return { id: n, label: String(n), aria: n + ' microphone' + (n > 1 ? 's' : '') }; }),
    function (n) { var s = cur(); s.mics = n; s.micsAuto = false; change(); });
  var micNote = h('p', { class: 'rcfg-note' });
  // chaque micro : modèle, support et côté du support, visibles aussitôt dans la photo
  var micList = h('div', { class: 'rcfg-mics' });
  var micRows = [0, 1, 2].map(function (i) {
    var n = i + 1;
    var model = Seg('Modèle du micro ' + n, AUD.mics.models.map(function (m) { return { id: m.id, label: m.label }; }), function (id) { pickMicModel(i, id); });
    var stand = Seg('Support du micro ' + n, AUD.stands.map(function (st) { return { id: st.id, label: st.short || st.label }; }), function (id) { pickStand(i, id); });
    var side = Seg('Côté du support du micro ' + n, [{ id: 'L', label: 'À gauche' }, { id: 'R', label: 'À droite' }], function (id) { setMic(i, 'side', id); });
    var note = h('p', { class: 'rcfg-note' });
    var el = h('div', { class: 'rcfg-mic' }, [h('div', { class: 'rcfg-mic-t', text: 'Micro ' + n }), model.el, stand.el, side.el, note]);
    micList.appendChild(el);
    return { el: el, model: model, stand: stand, side: side, note: note };
  });
  var phoneSeg = Seg('Nombre de casques', counts(AUD.phones).map(function (n) { return { id: n, label: String(n), aria: n + ' casque' + (n > 1 ? 's' : '') }; }),
    function (n) { cur().phones = n; change(); });
  var phoneNote = h('p', { class: 'rcfg-note' });
  panes.audio.appendChild(section('Microphones', [micSeg.el, micNote, micList]));
  panes.audio.appendChild(section('Headphones', [phoneSeg.el, phoneNote]));
  panes.audio.appendChild(h('p', { class: 'rcfg-hint', text: AUD.console }));

  // ── 03 Caméra
  var gCamera = OptGroup('', 'Caméra');
  var gCard = OptGroup('compact', 'Carte microSD');
  var cardSec = section('Do you need a memory card?', [gCard.el], 'rcfg-ctx');
  panes.camera.appendChild(gCamera.el);
  panes.camera.appendChild(cardSec);

  // ── 04 + 05 Décor : fond et mobilier
  var gWall = OptGroup('cols-2', 'Fond');
  // Mobilier par rubrique (Choose my seat, Choose my desk) ; on part d'un espace vide
  var furnGroups = (CAT.setupGroups || []).map(function (g) {
    return { def: g, opt: OptGroup('cols-2 furn', g.title) };
  });
  var emptyLink = h('button', { class: 'rcfg-link', type: 'button', onclick: function () { cur().setup = CAT.setups[0].id; cur().micsAuto = true; change(); } },
    [icon('reset'), CAT.setups[0].label]);
  var addSeatLbl = h('span', {}), addSeatIco = h('span', { class: 'rcfg-addseat-ico' });
  var addSeatSoon = h('span', { class: 'rcfg-opt-soon', text: 'Visuel à venir', hidden: true });
  var addSeatBtn = h('button', { class: 'rcfg-addseat', type: 'button', onclick: function () { toggleSeat(); } },
    [addSeatIco, addSeatLbl, h('span', { class: 'rcfg-addseat-d', text: 'Sans supplément' }), addSeatSoon]);
  panes.furniture.firstChild.appendChild(emptyLink);
  panes.wall.appendChild(section(null, [gWall.el]));
  furnGroups.forEach(function (g) {
    panes.furniture.appendChild(section(g.def.title, g.def.id === 'seat' ? [g.opt.el, addSeatBtn] : [g.opt.el]));
  });
  // Meubles ajoutés au décor (Wall Simulator), dans la limite du stock
  var addPieceBtns = Object.keys(LAY).filter(function (id) { return LAY[id].photo; }).map(function (id) {
    var it = catItem(LAY[id].item);
    var b = h('button', { class: 'rcfg-addpiece', type: 'button', 'aria-pressed': 'false', onclick: function () { togglePiece(id); } }, [icon('plus'), it ? it.label : id]);
    b._layer = id; return b;
  });
  var addPieceNote = h('p', { class: 'rcfg-note' });
  var addPieceSec = section('Add furniture', [h('div', { class: 'rcfg-addpieces' }, addPieceBtns), addPieceNote]);
  panes.furniture.appendChild(addPieceSec);
  var decorCards = h('div', { class: 'rcfg-opts rcfg-decor-opts', role: 'group', 'aria-label': DEC.title || 'Choose My Accessories' });
  var decorBtns = DEC.items.map(function (def) {
    var b = h('button', { class: 'rcfg-opt has-pic', type: 'button', 'aria-pressed': 'false', onclick: function () { toggleDecor(def.id); } }, [
      h('span', { class: 'rcfg-opt-pic' }, [h('img', { src: CAT.imageBase + def.thumb, alt: '', decoding: 'async', draggable: 'false' })]),
      h('span', { class: 'rcfg-opt-txt' }, [h('span', { class: 'rcfg-opt-lbl', text: def.label }), h('span', { class: 'rcfg-opt-det', text: def.detail })])
    ]);
    b._id = def.id; decorCards.appendChild(b); return b;
  });
  var decorCtl = h('div', { class: 'rcfg-decor-ctl' });
  // tapis : celui des photos (noir) ou le tapis gris, posé à sa place
  var rugSeg = Seg('Tapis', RUGS.map(function (r) { return { id: r.id, label: r.label }; }), function (id) { cur().rug = id; change(); });
  var rugRow = h('div', { class: 'rcfg-row rcfg-rug' }, [h('span', { class: 'rcfg-row-lbl', text: 'Rug' }), rugSeg.el]);
  var decorSec = section(null, [decorCards, RUGS.length ? rugRow : null, decorCtl]);
  if (DEC.items.length) panes.accessories.appendChild(decorSec);
  var simLbl = h('span', {}), simNote = h('p', { class: 'rcfg-note' });
  var simBtn = h('button', { class: 'rcfg-addseat rcfg-sim-open', type: 'button', onclick: function () { openSim('setup'); } },
    [h('span', { class: 'rcfg-addseat-ico' }, [icon('next')]), simLbl, h('span', { class: 'rcfg-addseat-d', text: 'Sans supplément' })]);
  var simDrop = h('button', { class: 'rcfg-link rcfg-sim-drop', type: 'button', onclick: function () { dropSpace(); change(); } },
    [icon('reset'), 'Retirer l’aménagement']);
  var simSec = section('Space Simulator', [simBtn, simNote, simDrop], 'rcfg-sim-sec');
  simSec.firstChild.appendChild(h('span', { class: 'rcfg-sim-tag', text: 'Personnalisation avancée' }));
  panes.setup.appendChild(simSec);

  // ── 06 Lumières
  var fx = FIX[0].id; // 'L', 'R' ou 'both'
  var presetsEl = h('div', { class: 'rcfg-presets', role: 'group', 'aria-label': 'Ambiances' });
  var presetBtns = (LIGHTS.presets || []).map(function (p) {
    var dot = h('span', { class: 'rcfg-preset-dot' });
    var b = h('button', { class: 'rcfg-preset', type: 'button', 'aria-pressed': 'false', onclick: function () { applyPreset(p); } }, [dot, p.label]);
    var pl = presetLights(p);
    dot.style.background = 'linear-gradient(90deg,' + tintCss(pl.L) + ' 50%,' + tintCss(pl.R) + ' 50%)';
    b._p = p; presetsEl.appendChild(b); return b;
  });
  var fxSeg = h('div', { class: 'rcfg-seg', role: 'group', 'aria-label': 'Projecteur' });
  var fxBtns = {};
  AMA.concat([{ id: 'both', short: 'Les deux' }], TUBES).forEach(function (f) {
    var led = h('span', { class: 'rcfg-led' });
    fxBtns[f.id] = h('button', { type: 'button', 'aria-pressed': 'false', onclick: function () { fx = f.id; sync(); } }, [led, f.short]);
    fxBtns[f.id]._led = led;
    fxSeg.appendChild(fxBtns[f.id]);
  });
  var fxName = h('span', { class: 'rcfg-row-lbl' });
  var swOn = h('button', { class: 'rcfg-switch', type: 'button', role: 'switch', 'aria-checked': 'true',
    onclick: function () { setLight('on', !fxLight().on); } });
  function slider(label, cls, min, max, step, key, unit) {
    var val = h('span', { class: 'rcfg-val' });
    var id = 'rcfg-' + key;
    var input = h('input', { class: 'rcfg-range ' + (cls || ''), type: 'range', min: min, max: max, step: step, id: id,
      oninput: function () { setLight(key, +input.value); } });
    var blk = h('div', { class: 'rcfg-slider' }, [
      h('div', { class: 'rcfg-row' }, [h('label', { class: 'rcfg-row-lbl', for: id, text: label }), val]), input
    ]);
    return { el: blk, input: input, val: val, unit: unit };
  }
  var kv = LIGHTS.kelvin;
  var sInt = slider('Intensité', '', 0, 100, 1, 'intensity', ' %');
  var sKel = slider('Température', 'kelvin', kv.min, kv.max, kv.step || 50, 'kelvin', ' K');
  var sSat = slider('Saturation', 'sat', 0, 100, 1, 'saturation', ' %');
  var knob = h('span', { class: 'rcfg-wheel-knob' });
  var wheelPrev = h('span', { class: 'rcfg-wheel-preview' });
  var wheel = h('div', { class: 'rcfg-wheel', role: 'slider', tabindex: '0', 'aria-label': 'Teinte', 'aria-valuemin': '0', 'aria-valuemax': '359' }, [knob, wheelPrev]);
  var hueVal = h('span', { class: 'rcfg-val' });
  // Blanc (température de couleur) ou RGB (teinte + saturation)
  var modeSeg = Seg('Mode d’éclairage', [{ id: 'white', label: 'Blanc' }, { id: 'rgb', label: 'RGB' }], function (m) {
    if (m === 'white') setLight('saturation', 0);
    else if (fxLight().saturation === 0) setLight('saturation', 100);
  });
  modeSeg.el.classList.add('rcfg-mode');
  var lightsBox = h('div', {}, [
    h('div', { class: 'rcfg-fxrow' }, [fxSeg]),
    h('div', { class: 'rcfg-row rcfg-fxon' }, [fxName, swOn]),
    h('div', { class: 'rcfg-dim' }, [
      sInt.el, h('div', { class: 'rcfg-row' }, [h('span', { class: 'rcfg-row-lbl', text: 'Couleur de la lumière' }), modeSeg.el]), sKel.el,
      h('div', { class: 'rcfg-color' }, [wheel, h('div', { class: 'rcfg-color-side' }, [
        h('div', { class: 'rcfg-row' }, [h('span', { class: 'rcfg-row-lbl', text: 'Couleur' }), hueVal]), sSat.el
      ])])
    ])
  ]);
  // Toutes les sources : éteindre (pièce noire) puis rallumer comme avant
  var allOffLbl = h('span', { text: 'Tout éteindre' });
  var allOffBtn = h('button', { class: 'rcfg-wide rcfg-alloff', type: 'button', 'aria-pressed': 'false', onclick: function () { toggleAllLights(); } }, [allOffLbl]);
  var lightsReset = h('button', { class: 'rcfg-link', type: 'button', onclick: function () { resetLights(); } }, [icon('reset'), 'Reset']);
  panes.lights.firstChild.appendChild(lightsReset);
  panes.lights.appendChild(section('Ambiance', [presetsEl]));
  panes.lights.appendChild(section(LIGHTS.model + ' RGB' + (TUBES.length ? ' · ' + TUBES.map(function (f) { return f.label; }).join(' · ') : ''), [lightsBox, allOffBtn]));
  function wheelPick(e) {
    var r = wheel.getBoundingClientRect();
    var a = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
    setLight('hue', Math.round((a + 360) % 360));
  }
  wheel.addEventListener('pointerdown', function (e) {
    wheel.setPointerCapture(e.pointerId);
    if (fxLight().saturation === 0) setLight('saturation', 100);
    wheelPick(e);
  });
  wheel.addEventListener('pointermove', function (e) { if (wheel.hasPointerCapture(e.pointerId)) wheelPick(e); });
  wheel.addEventListener('keydown', function (e) {
    var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    setLight('hue', (fxLight().hue + d * (e.shiftKey ? 15 : 5) + 360) % 360);
  });

  // ── 07 Angle et cadrage
  var gAngle = OptGroup('cols-3 compact', 'Angle de vue');
  var angleSec = section('Angle', [gAngle.el]);
  var aspSeg = Seg('Format', [{ id: '16:9', label: '16:9', icon: 'land' }, { id: '9:16', label: '9:16', icon: 'port' }],
    function (v) { cur().aspect = v; change(); });
  var zoomVal = h('span', { class: 'rcfg-val' });
  var zoomIn = h('input', { class: 'rcfg-range', type: 'range', min: '100', max: '300', step: '1', id: 'rcfg-zoom', 'aria-label': 'Zoom',
    oninput: function () { zoomAt(zoomIn.value / 100); } });
  var zMinus = h('button', { class: 'rcfg-step', type: 'button', 'aria-label': 'Dézoomer', onclick: function () { zoomAt(cur().zoom / 1.25); } }, [icon('minus')]);
  var zPlus = h('button', { class: 'rcfg-step', type: 'button', 'aria-label': 'Zoomer', onclick: function () { zoomAt(cur().zoom * 1.25); } }, [icon('plus')]);
  var paneReset = h('button', { class: 'rcfg-wide', type: 'button', onclick: function () { resetFraming(); } }, [icon('reset'), 'Reset framing']);
  panes.framing.appendChild(angleSec);
  panes.framing.appendChild(section('Format', [aspSeg.el]));
  panes.framing.appendChild(section('Zoom', [
    h('div', { class: 'rcfg-zoom' }, [zMinus, zoomIn, zPlus, zoomVal])
  ]));
  panes.framing.appendChild(paneReset);
  panes.framing.appendChild(h('p', { class: 'rcfg-hint', text: 'Faites glisser l’aperçu pour cadrer. Molette, pincement ou double-clic pour zoomer.' }));

  // ── Booking : durée modifiable à tout moment, récapitulatif, puis date et coordonnées dans la réservation
  var timeSeg = Seg('Durée', CAT.times.map(function (t) { return { id: t.hours, label: t.hours + ' h', aria: t.label }; }), function (n) { setHours(n); });
  var timeNote = h('p', { class: 'rcfg-hint', hidden: true });
  var setupNote = h('p', { class: 'rcfg-hint', hidden: true });
  var bookRecap = h('div', { class: 'rcfg-bookrecap' });
  panes.time.appendChild(section('Durée', [timeSeg.el]));
  panes.time.appendChild(timeNote);
  panes.time.appendChild(bookRecap);
  panes.time.appendChild(setupNote);

  // Étape Setup : rubriques repliables, dans l'ordre du parcours, puis l'accès au Space Simulator
  FOLDS.forEach(function (f) {
    foldVal[f.id] = h('span', { class: 'rcfg-fold-v' });
    var d = h('details', { class: 'rcfg-fold', 'data-fold': f.id }, [
      h('summary', { class: 'rcfg-fold-t' }, [h('span', { class: 'rcfg-fold-l', text: f.title }), foldVal[f.id]]), panes[f.id]]);
    d.addEventListener('toggle', function () { scheduleRender(); });
    folds[f.id] = d; panes.setup.appendChild(d);
  });
  panes.setup.appendChild(simSec);
  function openFirstFold() {
    var f = FOLDS.filter(foldOn)[0];
    if (f && !FOLDS.some(function (x) { return foldOn(x) && folds[x.id].open; })) folds[f.id].open = true;
  }

  // En-tête et pied
  var footSummaryTxt = h('span', {});
  var bookNow = h('button', { class: 'rcfg-booknow', type: 'button', onclick: function () { book(); } }, ['Réserver maintenant', icon('next')]);
  var footSummary = h('div', { class: 'rcfg-summary' }, [footSummaryTxt, bookNow]);
  var backBtn = h('button', { class: 'rcfg-back', type: 'button', 'aria-label': 'Étape précédente', onclick: function () { step(-1); } }, [icon('prev')]);
  var nextLbl = h('span', {});
  var nextBtn = h('button', { class: 'btn-dark rcfg-next', type: 'button', onclick: function () { step(1); } }, [nextLbl, icon('next')]);
  var panel = h('div', { class: 'rcfg-panel' }, [
    h('div', { class: 'rcfg-head' }, [h('div', { class: 'rcfg-title', text: 'Composez votre plateau.' })]),
    tabsEl, body,
    h('div', { class: 'rcfg-foot' }, [footSummary, h('div', { class: 'rcfg-foot-row' }, [backBtn, nextBtn])])
  ]);
  root.appendChild(h('div', { class: 'rcfg-main' }, [stage, strip]));
  root.appendChild(h('div', { class: 'rcfg-side' }, [panel]));
  host.appendChild(root);

  /* ══════════════ Actions ══════════════ */
  function change() {
    var s = cur();
    if (s.micsAuto) s.mics = suggestedMics(s); // les micros suivent le nombre de places tant que le client n'a pas choisi
    if (s.mics > maxMicsOf(s)) s.mics = suggestedMics(s);
    state.touched = true; commit();
  }
  function commit() { save(); scheduleRender(); updateBooking(); pushSpace(); if (typeof histTrack === 'function') histTrack(); } // champs transmis toujours à jour (rien de vidéo en Audio Only)
  function go(id) {
    if (visibleSteps().indexOf(id) < 0) id = visibleSteps()[0];
    var changed = id !== currentStep;
    currentStep = id; visited[id] = true;
    if (id === 'setup') openFirstFold();
    if (changed) { body.scrollTop = 0; panes[id].classList.remove('rcfg-in'); void panes[id].offsetWidth; panes[id].classList.add('rcfg-in'); revealStep(); }
    scheduleRender();
  }
  // À chaque changement d'étape : affichage replacé au début des nouveaux réglages
  function revealStep() {
    var top = tabsEl.getBoundingClientRect().top, d;
    if (window.matchMedia('(max-width: 900px)').matches) {
      d = top - stage.getBoundingClientRect().bottom; // juste sous l'aperçu, qui reste visible en haut
      if (Math.abs(d) < 4) return;
    } else {
      var head = 70; // hauteur du menu fixe
      if (top >= head && top <= window.innerHeight * 0.4) return; // début des réglages déjà en vue
      d = top - head - 8;
    }
    window.scrollBy({ top: d, behavior: REDUCED ? 'auto' : 'smooth' });
  }
  function step(d) {
    var vs = visibleSteps(), i = vs.indexOf(currentStep) + d;
    if (i >= vs.length) return book();
    if (i < 0) return;
    go(vs[i]);
  }
  var sessionTimer = null;
  // Durée : le décor est conservé, seul le total change
  function setHours(n, advance) {
    if (!CAT.times.some(function (t) { return t.hours === +n; })) return;
    state.hours = +n; change();
    if (typeof refreshSlots === 'function') refreshSlots();
    // premier choix depuis l'étape Session : passage automatique au décor
    clearTimeout(sessionTimer);
    if (advance && !visited.setup) sessionTimer = setTimeout(function () { if (currentStep === 'session') go('setup'); }, 220);
  }
  var LKEYS = ['on', 'intensity', 'kelvin', 'hue', 'saturation'];
  // « Les deux » : réglage commun. Si les deux Amaran diffèrent, le premier réglage fait dans « Les deux »
  // les aligne sur le projecteur de référence (affiché), puis l'applique aux deux : l'affichage reste exact.
  function setLight(k, v) {
    var s = cur();
    if (fx === 'both') {
      var ref = fxLight();
      if (k === 'on') v = !AMA.every(function (f) { return s.lights[f.id].on; }); // mixte ou éteints → tout allumer
      AMA.forEach(function (f) {
        var l = s.lights[f.id];
        if (k !== 'on') LKEYS.forEach(function (x) { l[x] = ref[x]; });
        l[k] = v;
        if (k !== 'on') l.on = true;
      });
    } else {
      var l = s.lights[fx]; l[k] = v;
      if (k !== 'on' && !l.on) l.on = true;
    }
    change();
  }
  // projecteur de référence affiché : en « Les deux », le premier allumé (sinon le gauche)
  function fxLight() {
    var s = cur();
    if (fx !== 'both') return s.lights[fx];
    var on = AMA.filter(function (f) { return s.lights[f.id].on; })[0];
    return s.lights[(on || AMA[0]).id];
  }
  var lastOn = null;
  function toggleAllLights() {
    var s = cur();
    if (anyLightOn(s)) { lastOn = {}; FIX.forEach(function (f) { lastOn[f.id] = s.lights[f.id].on; s.lights[f.id].on = false; }); }
    else {
      var back = lastOn && FIX.some(function (f) { return lastOn[f.id]; });
      FIX.forEach(function (f) { s.lights[f.id].on = back ? !!lastOn[f.id] : f.kind !== 'tube'; });
    }
    change();
  }
  // Les ambiances règlent les deux Amaran ; le tube RGB garde son réglage
  function presetLights(p) {
    var o = {};
    AMA.forEach(function (f) { o[f.id] = applyLight(refLight(), p[f.id]); });
    return o;
  }
  function presetActive(p, s) {
    var pl = presetLights(p);
    return AMA.every(function (f) {
      var a = pl[f.id], b = s.lights[f.id];
      return a.on === b.on && a.intensity === b.intensity && a.saturation === b.saturation &&
        (a.saturation > 0 ? a.hue === b.hue : true) && (a.saturation < 100 ? a.kelvin === b.kelvin : true);
    });
  }
  function applyPreset(p) { var pl = presetLights(p); AMA.forEach(function (f) { cur().lights[f.id] = pl[f.id]; }); change(); }
  function resetLights() { cur().lights = lightsDefault(); change(); }
  function toggleSeat() { var s = cur(); s.double[dblKey(s)] = !isDouble(s); change(); }
  function framingChanged(s) { return s.zoom > 1.001 || Math.abs(s.cx - 0.5) > 0.002 || Math.abs(s.cy - 0.5) > 0.002; }
  // Réinitialisation complète du cadrage (zoom, déplacements), sans toucher au format ni au reste
  function resetFraming() {
    var s = cur();
    s.zoom = 1; s.cx = 0.5; s.cy = 0.5;
    pts = {}; last = null; root.classList.remove('is-dragging');
    state.touched = true;
    saveNow();
    scheduleRender();
  }
  function zoomAt(z, px, py) {
    var s = cur(); z = clamp(z, 1, 3);
    var r = frame.getBoundingClientRect(), v = viewFor(s);
    var ux = px == null ? 0.5 : clamp((px - r.left) / (r.width || 1), 0, 1);
    var uy = py == null ? 0.5 : clamp((py - r.top) / (r.height || 1), 0, 1);
    var ix = v.cx + (ux - 0.5) * v.w, iy = v.cy + (uy - 0.5) * v.h, k = s.zoom / z;
    s.zoom = z;
    s.cx = ix - (ux - 0.5) * v.w * k;
    s.cy = iy - (uy - 0.5) * v.h * k;
    if (z <= 1.001) { s.zoom = 1; }
    change();
  }
  function addSetup() {
    if (state.setups.length >= MAX_SETUPS) return;
    var c = JSON.parse(JSON.stringify(cur()));
    state.setups.push(c);
    state.active = state.setups.length - 1;
    toast('Décor ' + pad(state.active + 1) + ' ajouté — personnalisez-le');
    go('setup');
    change();
  }
  function removeSetup(i) {
    if (state.setups.length < 2) return;
    var removed = state.setups.splice(i, 1)[0];
    thumbSnaps.delete(removed);
    if (state.active >= state.setups.length || state.active > i) state.active = Math.max(0, state.active - 1);
    else if (state.active === i) state.active = Math.min(i, state.setups.length - 1);
    change();
  }
  function selectSetup(i) { if (i === state.active) return; state.active = i; change(); }
  var toastTimer = null;
  function toast(text) {
    tag.innerHTML = '';
    tag.appendChild(h('span', { class: 'rcfg-chip', text: text }));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { tag.innerHTML = ''; drawTag(); }, 2600);
  }
  function spaceWall(id) {
    if (!state.space) return;
    try { var a = JSON.parse(state.space.data); a.wall = id; state.space.data = JSON.stringify(a); state.space.wall = id; } catch (e) {}
  }
  // aménagement retiré : le nombre de micros suit de nouveau le mobilier choisi
  function dropSpace() { if (state.space) { state.space = null; cur().micsAuto = true; } }
  /* Configuration échangée avec le Space Simulator (identifiants du catalogue unique) :
     fond, mobilier, accessoires et côtés, tapis, micros (modèle, support, côté), casques, console, caméra, lumières. */
  function cfgOf(s) {
    var d = setupDef(s), furn = (d.furniture || []).slice();
    if (isDouble(s)) furn = furn.concat(furn);
    if (baseLayersOf(s)) (s.extra || []).forEach(function (e) { var L = LAY[e.layer]; if (L && L.item) furn.push(L.item); }); // meubles ajoutés
    return {
      wall: s.wall, furniture: furn,
      decor: (s.decor || []).map(function (o) { var def = decorDef(o.id); return { id: def.of || def.id, side: o.side, on: !!o.on, h: o.h, tilt: o.tilt, dir: o.dir, dx: o.dx || 0, dz: o.dz || 0 }; }),
      place: placeOut(s),
      rug: s.rug || null,
      mics: micPlan(s).map(function (p) { return { m: p.m, st: p.st, side: p.side }; }),
      phones: s.phones, console: true, camera: state.camera,
      lights: { L: s.lights.L, R: s.lights.R, T: s.lights.T }
    };
  }
  function sigOf(s) { var c = cfgOf(s); delete c.wall; c.place = c.place.map(JSON.stringify).sort(); return JSON.stringify(c); } // le fond suit déjà le plan (spaceWall)
  // déplacements des meubles (cm, depuis leur place d'origine), de gauche à droite : partagés avec le Space Simulator
  function lateralOrder(s, ls) {
    var geo = {}; ((current && current.imgs && current.imgs.pieces) || []).forEach(function (g) { geo[g.key] = g; });
    return ls.map(function (p, i) { return { p: p, x: (geo[p.key] ? geo[p.key].X0 : i * 50) + p.dx }; }).sort(function (a, b) { return a.x - b.x; }).map(function (e) { return e.p; });
  }
  function placeOut(s) {
    var ls = pieceList(s), out = [], r1 = function (v) { return Math.round((v || 0) * 10) / 10; };
    if (!ls) return out;
    lateralOrder(s, ls).forEach(function (p) {
      var L = LAY[p.layer] || {};
      for (var k = 0; k < (L.n || 1) && L.item; k++) out.push({ item: L.item, dx: r1(p.dx), dz: r1(p.dz) });
    });
    return out;
  }
  function placeIn(s, list) {
    var ls = pieceList(s); if (!ls || !Array.isArray(list)) return;
    var by = {};
    list.forEach(function (f) { if (f && f.item) (by[f.item] = by[f.item] || []).push(f); });
    lateralOrder(s, ls).forEach(function (p) {
      var L = LAY[p.layer] || {}, q = (by[L.item] || []).splice(0, L.n || 1)[0];
      if (!q || (L.chair && baseLayersOf(s).indexOf('table') >= 0)) return; // les chaises suivent le bureau
      var dx = clamp(+q.dx || 0, -400, 400), dz = clamp(+q.dz || 0, -300, 300);
      if (p.extra != null) { var e = s.extra[p.extra]; if (e) { e.dx = dx; e.dz = dz; } }
      else { s.pose = s.pose || {}; s.pose[p.layer] = { dx: dx, dz: dz }; }
    });
  }
  function applyCfg(s, c) {
    if (!c || typeof c !== 'object') return;
    if (byId(CAT.walls, c.wall)) s.wall = c.wall;
    // mobilier : la configuration photographiée qui contient exactement les mêmes meubles
    var key = function (a) { return (a || []).slice().sort().join(','); }, want = key(c.furniture), best = null;
    CAT.setups.forEach(function (d) {
      if (best) return;
      if (key(d.furniture) === want) best = { id: d.id, dbl: false };
      else if (d.addSeat && d.furniture && key(d.furniture.concat(d.furniture)) === want) best = { id: d.id, dbl: true };
    });
    // sinon : une configuration photographiée et des meubles ajoutés (Wall Simulator), dans la limite de 4
    if (!best && (c.furniture || []).length) CAT.setups.forEach(function (d) {
      var rest = (c.furniture || []).slice(), fu = d.furniture || [];
      if (!fu.length || !fu.every(function (f) { var j = rest.indexOf(f); if (j < 0) return false; rest.splice(j, 1); return true; })) return;
      var lays = rest.map(function (f) { return Object.keys(LAY).filter(function (l) { return LAY[l].photo && LAY[l].item === f && !(LAY[l].n > 1); })[0]; });
      if (lays.length > 4 || lays.some(function (l) { return !l; })) return;
      if (!best || fu.length > best.n) best = { id: d.id, dbl: false, n: fu.length, extra: lays };
    });
    if (best) {
      s.setup = best.id; s.double[dblKey(s)] = best.dbl;
      var keep = (s.extra || []).slice();
      s.extra = (best.extra || []).map(function (l) { var j = -1; keep.some(function (e, k) { if (e.layer === l) { j = k; return true; } }); return j >= 0 ? keep.splice(j, 1)[0] : { layer: l, dx: 0, dz: 0 }; });
      if (!baseLayersOf(s)) s.extra = [];
      if (Array.isArray(c.place)) placeIn(s, c.place);
    }
    var seen = {}, dec = [];
    (Array.isArray(c.decor) ? c.decor : []).forEach(function (o) {
      if (!o) return;
      var n = (seen[o.id] = (seen[o.id] || 0) + 1), id = n > 1 ? o.id + '-' + n : o.id;
      if (decorDef(id)) dec.push({ id: id, side: o.side, on: o.on, h: o.h, tilt: o.tilt, dir: o.dir, dx: o.dx, dz: o.dz });
    });
    s.decor = cleanDecor(dec);
    if (byId(RUGS, c.rug)) s.rug = c.rug;
    var mics = Array.isArray(c.mics) ? c.mics : [], n = Math.min(mics.length, maxMicsOf(s));
    if (counts(AUD.mics).indexOf(n) >= 0 && n !== s.mics) { s.mics = n; s.micsAuto = false; } // même nombre : les micros suivent toujours le mobilier
    s.micCfg = cleanMicCfg(mics);
    if (counts(AUD.phones).indexOf(c.phones) >= 0) s.phones = c.phones;
    if (byId(CAT.cameras, c.camera)) state.camera = c.camera;
    if (c.lights) FIX.forEach(function (f) { if (c.lights[f.id]) s.lights[f.id] = applyLight(refLight(), c.lights[f.id]); });
    return !!best || !(c.furniture || []).length; // faux : mobilier du plan sans équivalent photographié
  }
  // le plan reçu ne décrit plus la configuration affichée (modifiée depuis) : à mettre à jour dans le Space Simulator
  function spaceOn() { return !!state.space && !spaceStale(); }
  function spaceStale() { return !!(state.space && state.space.sig && state.space.sig !== sigOf(cur())); }
  function attachSpace(pkg) {
    var sp = cleanSpace(pkg);
    if (!sp) return false;
    state.space = sp; state.session = 'av';
    var s = cur(); s.wall = sp.wall;
    if (pkg.cfg) sp.approx = !applyCfg(s, pkg.cfg);
    else if (counts(AUD.mics).indexOf(sp.mics) >= 0) { s.mics = sp.mics; s.micsAuto = false; }
    sp.sig = sigOf(s);
    change(); saveNow();
    return true;
  }
  var simLayer = null;
  var spaceSeq = 0, pushT = 0, pushPending = false, fromSpace = false, lastPushed = null;
  function simFrame() { var f = simLayer && simLayer.querySelector('iframe'); return f && f.contentWindow ? f : null; }
  function sendSpace(cfg) {
    var fr = simFrame(); if (!fr) return;
    lastPushed = JSON.stringify(cfg);
    fr.contentWindow.postMessage({ type: 'roomcast-config', cfg: cfg, seq: ++spaceSeq }, location.origin);
  }
  function keepHandoff() { try { localStorage.setItem('roomcast-config-handoff', JSON.stringify(cfgOf(cur()))); } catch (e) {} } // Space Simulator ouvert ou rechargé à part
  function pushSpace() {
    if (!state) return;
    if (fromSpace) { keepHandoff(); return; }
    clearTimeout(pushT); pushPending = true;
    pushT = setTimeout(function () {
      pushPending = false;
      var cfg = cfgOf(cur()), sig = JSON.stringify(cfg);
      keepHandoff();
      if (sig !== lastPushed) sendSpace(cfg);
    }, 250);
  }
  // modifications reçues du Space Simulator : appliquées sans être renvoyées
  function fromSim(pkg) {
    fromSpace = true;
    try { var ok = attachSpace(pkg); } finally { fromSpace = false; }
    lastPushed = JSON.stringify(cfgOf(cur()));
    return ok;
  }
  var simBack = null;
  function openSim(from) {
    if (!simLayer) {
      simBack = h('button', { type: 'button', class: 'rcfg-sim-close', onclick: closeSim });
      simLayer = h('div', { class: 'rcfg-sim', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'ROOMCAST Space Simulator' }, [
        h('div', { class: 'rcfg-sim-bar' }, [simBack])
      ]);
      document.body.appendChild(simLayer);
    }
    simBack.textContent = from === 'site' ? '← Retour au site' : '← Retour au configurateur';
    // depuis le configurateur, le simulateur reçoit toute la configuration compatible (il garde les positions de son plan)
    var cfg = cfgOf(cur()), fr = simLayer.querySelector('iframe'); // toujours la configuration en cours, quel que soit le point d'entrée
    if (cfg) try { localStorage.setItem('roomcast-config-handoff', JSON.stringify(cfg)); } catch (e) {}
    // le simulateur garde son état tant que la page est ouverte ; sinon il reprend l'aménagement enregistré
    if (!fr) simLayer.appendChild(h('iframe', {
      src: 'simulateur/?embed=1&wall=' + cur().wall + (state.space ? '&reprendre=1' : '') + (cfg ? '&depuis=config' : ''),
      title: 'ROOMCAST Space Simulator', allow: 'fullscreen; clipboard-write'
    }));
    else { clearTimeout(pushT); pushPending = false; sendSpace(cfg); }
    simLayer.hidden = false;
    document.documentElement.classList.add('rcfg-sim-on');
  }
  function closeSim() {
    if (!simLayer) return;
    simLayer.hidden = true;
    document.documentElement.classList.remove('rcfg-sim-on');
  }
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data) return;
    if (e.data.type === 'roomcast-space-sync') { // modifications faites dans le Space Simulator
      if (pushPending || (isFinite(e.data.seq) && e.data.seq < spaceSeq)) return; // réponse à une version déjà dépassée
      fromSim(e.data.pkg); return;
    }
    if (e.data.type !== 'roomcast-space') return;
    if (fromSim(e.data.pkg)) { closeSim(); book(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && simLayer && !simLayer.hidden) closeSim(); });
  function toggleDecor(id) {
    var s = cur(), dl = s.decor || (s.decor = []), i = -1;
    dl.forEach(function (o, k) { if (o.id === id) i = k; });
    if (i >= 0) dl.splice(i, 1);
    else {
      // côté préféré de l'accessoire ; s'il est pris par un accessoire du même groupe, le côté opposé
      var want = decorDef(id).side || 'L', taken = sideFull(dl, id, want);
      var nd = decorDef(id), it = { id: id, side: taken ? (want === 'L' ? 'R' : 'L') : want, on: !!nd.light, h: nd.heightCm };
      if (nd.head) { it.tilt = nd.head.tilt0; it.dir = 'centre'; }
      dl.push(it);
    }
    change();
  }
  // changer de côté : l'accessoire du même groupe éventuel passe du côté libéré
  function tiltText(t) { return t === 0 ? 'horizontale' : Math.abs(t) + '° vers le ' + (t > 0 ? 'haut' : 'bas'); }
  function switchSide(id) {
    var dl = cur().decor || [], o = dl.filter(function (x) { return x.id === id; })[0];
    if (!o) return;
    var to = o.side === 'L' ? 'R' : 'L';
    if (sideFull(dl, o.id, to, o)) { // le côté visé est complet : un accessoire du même groupe passe du côté libéré
      var sw = dl.filter(function (x) { return x !== o && x.side === to && sameGroup(x, o); })[0];
      if (sw) sw.side = o.side;
    }
    o.side = to;
    change();
  }
  function decorText(s) {
    var rug = byId(RUGS, s.rug), head = rug && rug.id !== (RUGS[0] || {}).id ? [rug.label + ' (' + rug.detail + ')'] : [];
    return head.concat((s.decor || []).slice().sort(function (a, b) { return a.side === 'L' ? -1 : 1; }).map(function (o) {
      var def = decorDef(o.id), cote = o.side === 'L' ? 'gauche' : 'droite';
      if (def.place === 'seat') return def.label + ' (à ' + cote + ' de l’assise)';
      return def.label + ' (au fond à ' + cote + (def.light ? ', ' + (o.on ? 'allumé' : 'éteint') : '') + ')';
    })).join(' ; ');
  }
  function floorOf(v) { // v = visualFor(s)
    if (!v || !v.file) return null;
    var m = v.meta || {};
    return FLOORS[m.floor || (/white__/.test(v.file) ? 'roomWhite' : 'room')] || null;
  }
  // sol visible : (u, d) → point de l'image (fractions), et inversement
  function floorPoint(F, u, d) {
    var l = F.back[0] + (F.front[0] - F.back[0]) * d, r = F.back[1] + (F.front[1] - F.back[1]) * d;
    return { x: l + (r - l) * u, y: F.wall + (1 - F.wall) * d };
  }
  function cmAt(F, y) { return F.sWall * (y - F.wall + F.depth) / F.depth; } // fraction de hauteur d'image par cm
  var spriteImg = {}, spriteReq = {}, silCache = {};
  function decorSprite(def) {
    if (!spriteImg[def.id] && !spriteReq[def.id]) {
      spriteReq[def.id] = 1;
      loadOne(CAT.imageBase + def.file).then(function (im) { spriteImg[def.id] = im; scheduleRender(); }, function () { spriteReq[def.id] = 0; });
    }
    return spriteImg[def.id] || null;
  }
  var variants = {}, variantOrder = [];
  // Variante du détourage pour un réglage donné :
  //  - hauteur : seule la partie réglable du pied (stretch) est étirée ou raccourcie ;
  //  - tête orientable (def.head) : la tête pivote autour de son articulation (tilt), et se tourne
  //    vers le mur, le centre du décor ou le mobilier (raccourci horizontal) ; le pied ne bouge pas.
  function headPose(def, o) {
    var H = def.head; if (!H) return null;
    var tilt = isFinite(o && o.tilt) ? clamp(Math.round(o.tilt), H.tilt[0], H.tilt[1]) : H.tilt0;
    var dir = o && H.dirs[o.dir] ? o.dir : 'centre';
    return { tilt: tilt, dir: dir };
  }
  function lampVariant(def, im, o) {
    var rg = def.range, h0 = def.heightCm, hcm = o && o.h;
    hcm = rg ? clamp(Math.round(hcm || h0), rg[0], rg[1]) : h0;
    var pose = headPose(def, o), H = def.head;
    var plain = !pose || (pose.tilt === H.tilt0 && pose.dir === 'centre');
    if ((!def.stretch || hcm === h0) && plain) return { def: def, im: im };
    var key = def.id + '@' + hcm + (pose ? '/' + pose.tilt + pose.dir : '');
    if (variants[key]) return variants[key];
    var Ws = im.naturalWidth, Hs = im.naturalHeight, ppc = Hs / h0;
    var a = def.stretch ? Math.round(def.stretch[0] * Hs) : Hs, b = def.stretch ? Math.round(def.stretch[1] * Hs) : Hs;
    var mid = def.stretch ? Math.max(4, b - a + Math.round((hcm - h0) * ppc)) : 0, nH = a + mid + (Hs - b);
    var pad = H ? H.pad : [0, 0, 0], pL = pad[0], pT = pad[1], pR = pad[2];
    var CW = Ws + pL + pR, CH = nH + pT;
    var c = document.createElement('canvas'); c.width = CW; c.height = CH;
    var g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, 0, Ws, a, pL, pT, Ws, a);                  // tête ou abat-jour : proportions réelles
    if (mid) g.drawImage(im, 0, a, Ws, b - a, pL, pT + a, Ws, mid); // partie réglable du pied
    if (Hs > b) g.drawImage(im, 0, b, Ws, Hs - b, pL, pT + a + mid, Ws, Hs - b); // socle : posé au sol
    var tf = null;
    if (pose) {
      // tête isolée (polygone autour de la coupelle, du col et du support jusqu'à l'articulation)
      var hc = document.createElement('canvas'); hc.width = CW; hc.height = CH;
      var hg = hc.getContext('2d');
      function poly(ctx) { ctx.beginPath(); H.poly.forEach(function (pt, k) { ctx[k ? 'lineTo' : 'moveTo'](pt[0] + pL, pt[1] + pT); }); ctx.closePath(); }
      poly(hg); hg.clip(); hg.drawImage(c, 0, 0);
      if (pose.dir === 'mur') { // tournée vers le mur : on voit l'arrière de la coupelle, le réflecteur est caché
        var id = hg.getImageData(0, 0, CW, CH), px = id.data;
        for (var q = 0; q < px.length; q += 4) {
          var lum = (px[q] + px[q + 1] + px[q + 2]) / 3;
          if (px[q + 3] && lum > 110) { var t = Math.min(1, (lum - 110) / 90); px[q] = px[q] * (1 - t) + 38 * t; px[q + 1] = px[q + 1] * (1 - t) + 38 * t; px[q + 2] = px[q + 2] * (1 - t) + 40 * t; }
        }
        hg.putImageData(id, 0, 0);
      }
      g.save(); g.globalCompositeOperation = 'destination-out'; poly(g); g.fill(); g.restore();
      var px0 = H.pivot[0] + pL, py0 = H.pivot[1] + pT, d = (pose.tilt - H.tilt0) * Math.PI / 180, sx = H.dirs[pose.dir].sx;
      g.save(); g.translate(px0, py0); g.scale(sx, 1); g.rotate(d); g.translate(-px0, -py0); g.drawImage(hc, 0, 0); g.restore();
      tf = function (x, y) { // point de la tête (pixels du détourage d'origine) → pixels de la variante
        var dx = x + pL - px0, dy = y + pT - py0;
        return [px0 + sx * (Math.cos(d) * dx - Math.sin(d) * dy), py0 + Math.sin(d) * dx + Math.cos(d) * dy];
      };
    }
    var dd = {};
    for (var p in def) dd[p] = def[p];
    dd._key = key;
    dd.heightCm = hcm * CH / nH;  // le canevas inclut la marge prévue pour la tête
    dd.lampFrac = nH / CH;
    dd.foot = [(def.foot[0] * Ws + pL) / CW, (def.foot[1] * Hs + (nH - Hs) + pT) / CH];
    dd.base = (def.base || 0.6) * Ws / CW;
    if (def.light) {
      var L = {}; for (var q2 in def.light) L[q2] = def.light[q2];
      if (L.at) {
        var at = tf ? tf(L.at[0] * Ws, L.at[1] * Hs) : [L.at[0] * Ws + pL, L.at[1] * Hs + pT];
        L.at = [at[0] / CW, at[1] / CH];
      }
      if (L.box) { var k = Hs / CH; L.box = [(L.box[0] * Ws + pL) / CW, (L.box[1] * Hs + pT) / CH, (L.box[2] * Ws + pL) / CW, (L.box[3] * Hs + pT) / CH]; }
      if (pose) { L.tilt = pose.tilt; L.dir = pose.dir; }
      dd.light = L;
    }
    variants[key] = { def: dd, im: c };
    variantOrder.push(key);
    while (variantOrder.length > 8) { // pendant les réglages : seules les dernières variantes restent en mémoire
      var old = variantOrder.shift(); delete variants[old]; delete silCache[old]; delete softCache[old]; delete softCache[old + ':m'];
    }
    return variants[key];
  }
  function silhouette(def, im) { // détourage en bleu dans le masque d'éclairage : masque le tube RGB, sans ombre portée floue
    var sk = def._key || def.id;
    if (silCache[sk]) return silCache[sk];
    var c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height;
    var g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#00f'; g.fillRect(0, 0, c.width, c.height);
    return (silCache[sk] = c);
  }
  // Mobilier de la photo (vert du masque) : calque seul et ligne de contact au sol par colonne,
  // pour qu'un accessoire placé derrière un meuble soit masqué par lui
  function furnitureOf(imgs, W, H) {
    if (imgs._furn && imgs._furn.W === W) return imgs._furn;
    var res = { W: W, H: H, fg: null, front: null };
    if (imgs.matte) {
      try {
        var c = document.createElement('canvas'); c.width = W; c.height = H;
        var g = c.getContext('2d'); g.drawImage(imgs.matte, 0, 0, W, H);
        var md = g.getImageData(0, 0, W, H).data, bottom = new Float32Array(W), x, y, i;
        for (x = 0; x < W; x++) bottom[x] = -1;
        for (y = 0; y < H; y++) for (x = 0; x < W; x++) if (md[(y * W + x) * 4 + 1] > 128) bottom[x] = y;
        // meuble = colonnes contiguës : sa ligne de contact au sol est la plus basse de l'ensemble
        for (x = 0; x < W;) {
          if (bottom[x] < 0) { x++; continue; }
          var a = x, m = -1; while (x < W && bottom[x] >= 0) { m = Math.max(m, bottom[x]); x++; }
          for (i = a; i < x; i++) bottom[i] = m;
        }
        g.clearRect(0, 0, W, H); g.drawImage(imgs.base, 0, 0, W, H);
        var id = g.getImageData(0, 0, W, H), px = id.data;
        for (i = 0; i < W * H; i++) px[i * 4 + 3] = md[i * 4 + 1];
        g.putImageData(id, 0, 0);
        res.fg = c; res.front = bottom;
      } catch (e) { /* lecture impossible : pas de masquage */ }
    }
    return (imgs._furn = res);
  }
  // emprise du mobilier (masque) : bords gauche et droit, et ligne de contact au sol de chaque bord
  function furnitureSpan(fu, W) {
    if (!fu.front) return null;
    var x0 = -1, x1 = -1, x, minW = Math.max(4, W * 0.02);
    for (x = 0; x < W;) {
      if (fu.front[x] < 0) { x++; continue; }
      var a = x; while (x < W && fu.front[x] >= 0) x++;
      if (x - a < minW) continue;
      if (x0 < 0) x0 = a; x1 = x - 1;
    }
    return x0 < 0 ? null : { x0: x0, x1: x1, y0: fu.front[x0], y1: fu.front[x1] };
  }
  // u (0 → 1 de gauche à droite) d'un point de l'image à la profondeur de la ligne y
  function floorU(F, x, y) {
    var d = (y - F.wall) / (1 - F.wall), l = F.back[0] + (F.front[0] - F.back[0]) * d, r = F.back[1] + (F.front[1] - F.back[1]) * d;
    return (x - l) / (r - l);
  }
  var SIN_VIEW = Math.sin(12 * Math.PI / 180); // légère plongée des photos du studio
  /* ══════════════ Wall Simulator : repère physique commun (cm) ══════════════
     X : latéral depuis l'axe de la pièce (vers la droite +) ; Z : distance au rideau du fond (vers la caméra +).
     Le Space Simulator utilise le même repère (voir spaceOfPhys). */
  function kZ(F) { return F.sWall * SIN_VIEW / F.depth; }
  function zOfY(F, yf) { return Math.log(Math.max(1e-6, (yf - F.wall + F.depth) / F.depth)) / kZ(F); }
  function yOfZ(F, Z) { return F.wall - F.depth + F.depth * Math.exp(kZ(F) * Z); }
  function edgesAt(F, yf) { var d = (yf - F.wall) / (1 - F.wall); return [F.back[0] + (F.front[0] - F.back[0]) * d, F.back[1] + (F.front[1] - F.back[1]) * d]; }
  function axisAt(F, yf) { var e = edgesAt(F, yf); return (e[0] + e[1]) / 2; }
  // échelle latérale réelle des photos : 6,24 px/cm au pied des meubles (1600 px), soit HS fois l'échelle du sol
  var HS = CAT.hScale || 1.49;
  function physOf(F, p, W, H) { return { X: (p.x - axisAt(F, p.y)) * W / (cmAt(F, p.y) * H * HS), Z: zOfY(F, p.y) }; }
  function fracOf(F, X, Z, W, H) { var y = yOfZ(F, Z); return { x: axisAt(F, y) + X * cmAt(F, y) * H * HS / W, y: y }; }
  function halfFloor(F, Z, W, H) { var y = yOfZ(F, Z), e = edgesAt(F, y); return (e[1] - e[0]) / 2 * W / (cmAt(F, y) * H * HS); }
  function zMax(F) { return zOfY(F, 0.995); } // au-delà, le pied de l'objet sort du cadre photographique

  /* ── Mobilier manipulable : calques détourés des photos (fonds gris et noir ; White Wall recomposé sur son fond vide) */
  function isPiece(id) { return !!(LAY[id] && LAY[id].item); }
  function catItem(id) { var RC = window.ROOMCAST_CATALOGUE; return (RC && RC.item && RC.item(id)) || null; } // catalogue unique : dimensions, stock
  // calques du décor choisi (repris du fond gris pour le White Wall) ; null : photo d'un seul tenant (non manipulable)
  function baseLayersOf(s) {
    if (!isAV()) return null;
    var m = CAT.photos[angleOf(s) + '/grey/' + photoOf(s)];
    return m && m.layers && CAT.photos[angleOf(s) + '/' + s.wall + '/vide'] ? m.layers.filter(isPiece) : null;
  }
  function pieceList(s) {
    var ls = baseLayersOf(s); if (!ls) return null;
    // les chaises du bureau, photographiées sous son plateau, se déplacent avec lui
    var pose = s.pose || {}, desk = ls.indexOf('table') >= 0, out = ls.map(function (id) { var p = pose[desk && LAY[id].chair ? 'table' : id] || {}; return { key: id, layer: id, dx: p.dx || 0, dz: p.dz || 0, main: true }; });
    (s.extra || []).forEach(function (e, i) { out.push({ key: 'x' + i, layer: e.layer, dx: e.dx || 0, dz: e.dz || 0, extra: i }); });
    return out;
  }
  function poseActive(s) {
    if (!baseLayersOf(s)) return false;
    if ((s.extra || []).length) return true;
    var p = s.pose || {};
    return Object.keys(p).some(function (k) { return p[k] && (p[k].dx || p[k].dz); });
  }
  function extraPlaces(s) {
    if (!baseLayersOf(s)) return 0;
    return (s.extra || []).reduce(function (t, e) { return t + ((LAY[e.layer] || {}).places || 0); }, 0);
  }
  // quantités utilisées par catalogue (décor principal + pièces ajoutées)
  function usedItems(s) {
    var u = {}, d = setupDef(s), sd = seatDef(s);
    ((sd && sd.furniture) || d.furniture || []).forEach(function (id) { u[id] = (u[id] || 0) + 1; });
    if (isDouble(s)) ((sd || d).furniture || []).forEach(function (id) { u[id] = (u[id] || 0) + 1; });
    if (baseLayersOf(s)) (s.extra || []).forEach(function (e) { var it = LAY[e.layer].item; u[it] = (u[it] || 0) + (LAY[e.layer].n || 1); });
    return u;
  }
  function canAdd(s, layer) {
    var it = catItem(LAY[layer].item), u = usedItems(s);
    return !!it && (it.qty == null || (u[it.id] || 0) + (LAY[layer].n || 1) <= it.qty);
  }
  // emprise d'un calque (pixels du calque) : boîte des pixels opaques, ligne de contact au sol
  function layerBox(im) {
    if (im._box) return im._box;
    var w = im.naturalWidth || im.width, hh = im.naturalHeight || im.height, c = document.createElement('canvas');
    c.width = w; c.height = hh;
    var g = c.getContext('2d'); g.drawImage(im, 0, 0);
    var d = g.getImageData(0, 0, w, hh).data, x0 = w, x1 = -1, y0 = hh, y1 = -1, x, y;
    for (y = 0; y < hh; y++) for (x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 200) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return (im._box = x1 < 0 ? null : { x0: x0, x1: x1, y0: y0, y1: y1, w: w, h: hh, a: d });
  }
  // calque → image composée : échelle et décalage du cadre (le White Wall a son propre cadrage), puis position choisie
  function pieceGeo(F, pc, im, frame, W, H) {
    var b = layerBox(im); if (!b) return null;
    var s0 = frame.s * (1600 / b.w), ox = frame.ox, oy = frame.oy;
    var xc = ox + s0 * (b.x0 + b.x1) / 2, yF = oy + s0 * b.y1, yf = yF / H;
    var Z0 = zOfY(F, yf), X0 = (xc / W - axisAt(F, yf)) * W / (cmAt(F, yf) * H * HS);
    var Z = Z0 + pc.dz, X = X0 + pc.dx, y1 = yOfZ(F, Z), k = cmAt(F, y1) / cmAt(F, yf), xN = (axisAt(F, y1) + X * cmAt(F, y1) * H * HS / W) * W, yN = y1 * H;
    var L = LAY[pc.layer] || {}, it = catItem(L.item) || { size: [100, 80, 80] };
    var t = { left: xN + k * (ox - xc), top: yN + k * (oy - yF), w: k * s0 * b.w, h: k * s0 * b.h };
    return { pc: pc, key: pc.key, layer: pc.layer, X: X, Z: Z, X0: X0, Z0: Z0, fy: yN, fx: xN, k: k, t: t,
      box: [xN + k * (ox + s0 * b.x0 - xc), yN + k * (oy + s0 * b.y0 - yF), xN + k * (ox + s0 * b.x1 - xc), yN],
      wCm: (b.x1 - b.x0) * s0 / (cmAt(F, yf) * H * HS), dCm: it.size[1] * (L.n || 1) / (L.n || 1), chair: !!L.chair, places: L.places || 0, photo: L.photo };
  }
  // limites physiques : sol visible, rideau du fond, pas de chevauchement entre meubles (chaises sous le bureau admises)
  function poseOK(list, g, F, W, H, skip) {
    if (g.Z - g.dCm < 4 && g.Z < g.Z0) return false;
    if (g.Z > zMax(F) && g.Z > g.Z0) return false;
    var hf = halfFloor(F, g.Z, W, H);
    if (Math.abs(g.X) + g.wCm / 2 > hf + 2 && Math.abs(g.X) > Math.abs(g.X0)) return false;
    return !list.some(function (o) {
      if (o === g || o.key === g.key || (skip && skip.indexOf(o.key) >= 0)) return false;
      if ((o.chair && g.layer === 'table') || (g.chair && o.layer === 'table')) return false;
      var ox = Math.abs(o.X - g.X) < (o.wCm + g.wCm) / 2 - 2, oz = (g.Z - g.dCm) < o.Z - 2 && (o.Z - o.dCm) < g.Z - 2;
      return ox && oz;
    });
  }
  function decorPoint(F, o, def, H, W, slot, span) {
    var sp = F.spot || [0.1, 0.08];
    if (def.place === 'seat') {
      if (Array.isArray(F.table)) return floorPoint(F, o.side === 'L' ? F.table[0] : 1 - F.table[0], F.table[1]);
      if (span) {
        var yE = (o.side === 'L' ? span.y0 : span.y1) / H, px = cmAt(F, yE) * H, half = 15 * px, gap = 6 * px;
        if (F.table === 'front') { // devant l'accoudoir, juste en avant du meuble
          var xf = o.side === 'L' ? span.x0 + gap + half : span.x1 - gap - half;
          return { x: xf / W, y: yE + 10 * SIN_VIEW * cmAt(F, yE) };
        }
        // à côté de l'assise, à mi-profondeur, à 6 cm de son bord
        var x = o.side === 'L' ? span.x0 - gap - half : span.x1 + gap + half;
        x = clamp(x, W * 0.03 + half, W * 0.97 - half);
        return { x: x / W, y: yE - 32 * SIN_VIEW * cmAt(F, yE) };
      }
      return floorPoint(F, o.side === 'L' ? 0.3 : 0.7, 0.35);
    }
    // au fond : le premier contre l'angle ; le suivant plus près du mur latéral et un peu en avant
    var u = slot ? sp[0] * 0.5 : sp[0];
    return floorPoint(F, o.side === 'L' ? u : 1 - u, sp[1] + slot * 0.09);
  }
  function decorGeo(F, o, def, im, W, H, slot, span) {
    var p = decorPoint(F, o, def, H, W, slot || 0, span);
    if (o.dx || o.dz) { var q0 = physOf(F, p, W, H), q1 = fracOf(F, q0.X + (o.dx || 0), q0.Z + (o.dz || 0), W, H); p = { x: q1.x, y: q1.y }; }
    var iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    var hPx = def.heightCm * cmAt(F, p.y) * H, wPx = iw * hPx / ih;
    var mirror = !!(def.faceCenter && p.x < 0.5), fx = mirror ? 1 - def.foot[0] : def.foot[0];
    return { def: def, o: o, im: im, mirror: mirror, x: p.x * W - fx * wPx, y: p.y * H - def.foot[1] * hPx, w: wPx, h: hPx, fx: p.x * W, fy: p.y * H, W: W, H: H, F: F };
  }
  function drawSprite(g, im, G) {
    g.save();
    if (G.mirror) { g.translate(G.x + G.w, G.y); g.scale(-1, 1); g.drawImage(im, 0, 0, G.w, G.h); }
    else g.drawImage(im, G.x, G.y, G.w, G.h);
    g.restore();
  }
  // ombre douce : silhouette noire réduite puis floutée par échantillonnage (identique dans tous les navigateurs)
  var softCache = {};
  function softShadow(G) {
    var k = (G.def._key || G.def.id) + (G.mirror ? ':m' : '');
    if (softCache[k]) return softCache[k];
    var sil = silhouette(G.def, G.im), sc = 0.25, pad = Math.max(6, Math.round(sil.width * sc * 0.14));
    var tw = Math.round(sil.width * sc) + 2 * pad, th = Math.round(sil.height * sc) + 2 * pad;
    function cv() { var c = document.createElement('canvas'); c.width = tw; c.height = th; return c; }
    var a = cv(), ag = a.getContext('2d');
    ag.save(); if (G.mirror) { ag.translate(tw, 0); ag.scale(-1, 1); }
    ag.drawImage(sil, pad, pad, tw - 2 * pad, th - 2 * pad); ag.restore();
    ag.globalCompositeOperation = 'source-in'; ag.fillStyle = '#000'; ag.fillRect(0, 0, tw, th);
    function blur(src, r) {
      var d = cv(), dg = d.getContext('2d'), n = 16;
      dg.globalAlpha = 0.13;
      for (var q = 0; q < n; q++) { var an = q / n * Math.PI * 2, rr = r * (q % 2 ? 1 : 0.5); dg.drawImage(src, Math.cos(an) * rr, Math.sin(an) * rr); }
      return d;
    }
    var out = blur(blur(a, pad * 0.8), pad * 0.35);
    return (softCache[k] = { cv: out, pad: pad, sc: sc, sw: sil.width });
  }
  /* ══════════════ Micros et supports dans la photo ══════════════
     Détourages des visuels officiels (Shure SM7B, RØDE PodMic, RØDE PSA1+, pied K&M 27105) assemblés devant
     les places du setup : chaque micro, vu de dos (tourné vers la personne), est suspendu à son support ;
     le pied règle sa hauteur et oriente sa perche, le bras articulé plie ses deux segments. */
  var RIGS = AUD.rigs || {}, MICS_AT = AUD.voices || {};
  var pieceImg = {}, pieceReq = {}, blueCache = {};
  function piece(file) {
    if (!pieceImg[file] && !pieceReq[file]) {
      pieceReq[file] = 1;
      loadOne(CAT.imageBase + file).then(function (im) { pieceImg[file] = im; scheduleRender(); }, function () { pieceReq[file] = 0; });
    }
    return pieceImg[file] || null;
  }
  function blueOf(file, im) { // pièce en bleu pour le masque d'éclairage
    if (blueCache[file]) return blueCache[file];
    var c = document.createElement('canvas'); c.width = im.naturalWidth || im.width; c.height = im.naturalHeight || im.height;
    var g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#00f'; g.fillRect(0, 0, c.width, c.height);
    return (blueCache[file] = c);
  }
  function photoName(v) { return v && v.file ? v.file.replace(/^.*__/, '').replace(/\.\w+$/, '') : ''; }
  // places des micros pour le nombre choisi, de gauche à droite (null : photo sans repères)
  function micSpots(s, n) {
    var P = MICS_AT[photoName(visualFor(s))];
    if (n == null) n = s.mics;
    if (typeof P === 'string') P = MICS_AT[P];
    var L = P && (P[n] || P[String(n)]);
    if (!L) return null;
    return L.map(function (v) { var o = {}, k; for (k in P.all || {}) o[k] = P.all[k]; for (k in v) o[k] = v[k]; return o; });
  }
  // modèles attribués : choix du client tant que le stock le permet, sinon premier modèle encore disponible
  function micModels(s) {
    var cfg = s.micCfg || [], left = {}, out = [], i;
    AUD.mics.models.forEach(function (m) { left[m.id] = stockOf(m); });
    for (i = 0; i < s.mics; i++) {
      var want = cfg[i] && cfg[i].m;
      if (!want || !(left[want] > 0)) want = null; else left[want]--;
      out.push(want);
    }
    return out.map(function (m) {
      if (m) return m;
      var f = AUD.mics.models.filter(function (x) { return left[x.id] > 0; })[0] || AUD.mics.models[0];
      left[f.id]--; return f.id;
    });
  }
  function mixOf(ids) { var o = {}; ids.forEach(function (id) { o[id] = (o[id] || 0) + 1; }); return o; }
  function tableOn(s, side) {
    return isAV() && (s.decor || []).some(function (o) { var d = decorDef(o.id); return d && d.group === 'table' && o.side === side; });
  }
  // micro par micro : modèle, support et côté effectifs (le bras articulé se fixe au bureau,
  // ou à une table d'appoint placée du côté du support et à portée de la place)
  // shown : micros visibles dans le décor photo, un par place assise ; les autres restent réservés sans être dessinés
  function micPlan(s, shown) {
    var tot = placesOf(eff(s)), nx = isAV() ? extraPlaces(s) : 0;
    if (shown && s.wall === 'white') { tot -= nx; nx = 0; } // White Wall : meubles ajoutés non photographiés, leurs micros non plus
    var n = shown ? Math.min(s.mics, tot) : s.mics;
    var nm = nx ? Math.max(0, Math.min(n, tot - nx)) : n;
    var models = micModels(s).slice(0, n), spots = (nm ? micSpots(s, nm) : []) || [], cfg = s.micCfg || [], used = {};
    // meubles ajoutés : leurs places, dans l'ordre d'ajout
    if (nx) (s.extra || []).forEach(function (e, j) {
      var q = (LAY[e.layer] || {}).places || 0, P = MICS_AT[LAY[e.layer].photo];
      if (typeof P === 'string') P = MICS_AT[P];
      var Lq = P && (P[q] || P[String(q)]);
      (Lq || []).forEach(function (v) { var o = { _piece: 'x' + j }, k; for (k in P.all || {}) o[k] = P.all[k]; for (k in v) o[k] = v[k]; spots.push(o); });
    });
    return models.map(function (m, i) {
      var v = spots[i] || { side: 'R' }, c = cfg[i] || {}, side = c.side || v.side || 'R';
      var onDesk = !!v.desk, st = c.st || s.stand || AUD.stands[0].id, armOK;
      if (onDesk) { // un bras par extrémité du bureau : si ce côté est pris, le bras passe à l'autre extrémité
        var other = side === 'L' ? 'R' : 'L';
        armOK = !used[side] || !used[other];
        if (st === 'arm' && used[side] && !used[other]) side = other;
      } else armOK = (v.tbl || '').indexOf(side) >= 0 && tableOn(s, side) && !used[side];
      if (st === 'arm' && !armOK) st = 'floor';
      if (st === 'arm') used[side] = 1;
      return { i: i, m: m, st: st, side: side, armOK: armOK, onDesk: onDesk, v: spots[i] || null, ox: c.ox || 0, oz: c.oz || 0, dh: c.dh || 0 };
    });
  }
  function cleanMicCfg(raw) {
    var out = [];
    for (var i = 0; i < 3; i++) {
      var r = (Array.isArray(raw) && raw[i]) || {};
      var mo = { m: byId(AUD.mics.models, r.m) ? r.m : null, st: byId(AUD.stands, r.st) ? r.st : null, side: r.side === 'L' || r.side === 'R' ? r.side : null };
      ['ox', 'oz', 'dh'].forEach(function (k) { if (+r[k]) mo[k] = clamp(Math.round(+r[k]), -90, 90); });
      out.push(mo);
    }
    return out;
  }
  // choix d'un modèle : si le stock est dépassé, l'autre micro de ce modèle passe au modèle libre
  function pickMicModel(i, id) {
    var s = cur(), cfg = s.micCfg || (s.micCfg = cleanMicCfg()), ms = micModels(s), used;
    ms[i] = id; used = mixOf(ms);
    for (var j = ms.length - 1; j >= 0 && used[id] > stockOf(byId(AUD.mics.models, id)); j--) {
      if (j === i || ms[j] !== id) continue;
      var alt = AUD.mics.models.filter(function (x) { return x.id !== id && (used[x.id] || 0) < stockOf(x); })[0];
      if (alt) { ms[j] = alt.id; used[id]--; used[alt.id] = (used[alt.id] || 0) + 1; }
    }
    ms.forEach(function (m, k) { cfg[k].m = m; });
    change();
  }
  function setMic(i, k, v) { var s = cur(); (s.micCfg || (s.micCfg = cleanMicCfg()))[i][k] = v; change(); }

  // ── Géométrie : repère local de la place (cm) → pixels de la photo
  function spotPoint(F, v, W, H, fu, span) {
    var x, y;
    if (v.x != null) { x = v.x * W; y = v.y * H; }
    else if ((v.u != null || v.out != null) && span) {
      // out : personne debout à côté du mobilier, à cette distance (cm) de son bord (négatif = à gauche)
      if (v.out != null) { var ey = v.out < 0 ? span.y0 : span.y1; x = (v.out < 0 ? span.x0 : span.x1) + v.out * cmAt(F, ey / H) * H; }
      else x = span.x0 + v.u * (span.x1 - span.x0);
      var xi = clamp(Math.round(x), 0, W - 1), yf = fu.front && fu.front[xi] >= 0 ? fu.front[xi] : Math.max(span.y0, span.y1);
      y = yf - (v.back || 0) * SIN_VIEW * cmAt(F, yf / H) * H;
    } else { var p = floorPoint(F, v.fu != null ? v.fu : 0.5, v.d != null ? v.d : 0.3); x = p.x * W; y = p.y * H; }
    return { x: x, y: y, k: cmAt(F, y / H) * H };
  }
  function pj(P, lat, fwd, up) { return [P.x + lat * P.k, P.y + fwd * SIN_VIEW * P.k - up * P.k]; }
  // pièce posée par un repère (échelle uniforme, miroir éventuel autour du repère)
  function placeAt(at, pt, sc, mirror) { return { mode: 'at', at: at, pt: pt, sc: sc, mirror: !!mirror }; }
  // pièce allongée entre deux repères a→A, b→B ; épaisseur à l'échelle k ; reflect : retournée (miroir)
  function placeSeg(a, b, A, B, k, reflect) {
    var ux = b[0] - a[0], uy = b[1] - a[1], ls = Math.hypot(ux, uy), Ux = B[0] - A[0], Uy = B[1] - A[1], lt = Math.hypot(Ux, Uy) || 1e-6;
    ux /= ls; uy /= ls; Ux /= lt; Uy /= lt;
    var s1 = lt / ls, s2 = reflect ? -k : k;
    var m11 = Ux * s1 * ux + Uy * s2 * uy, m12 = Ux * s1 * uy - Uy * s2 * ux, m21 = Uy * s1 * ux - Ux * s2 * uy, m22 = Uy * s1 * uy + Ux * s2 * ux;
    return { mode: 'm', m: [m11, m21, m12, m22, A[0] - (m11 * a[0] + m12 * a[1]), A[1] - (m21 * a[0] + m22 * a[1])] };
  }
  function drawPiece(g, im, pl) {
    g.save();
    if (pl.mode === 'm') { g.transform.apply(g, pl.m); g.drawImage(im, 0, 0); }
    else {
      var w = (im.naturalWidth || im.width) * pl.sc, h = (im.naturalHeight || im.height) * pl.sc;
      if (pl.mirror) { g.translate(pl.at[0], pl.at[1]); g.scale(-1, 1); g.drawImage(im, -pl.pt[0] * pl.sc, -pl.pt[1] * pl.sc, w, h); }
      else g.drawImage(im, pl.at[0] - pl.pt[0] * pl.sc, pl.at[1] - pl.pt[1] * pl.sc, w, h);
    }
    g.restore();
  }
  // mât du pied : seule la partie coulissante s'allonge
  function drawMast(g, im, R, x, yTop, yBot, sc) {
    var M = R.mast, a = M.s[0], b = M.s[1], h0 = M.top, hz = M.bottom, iw = im.naturalWidth || im.width;
    var top = (a - h0) * sc, bot = (hz - b) * sc, mid = Math.max(0, yBot - yTop - top - bot), w = iw * sc, x0 = x - M.x * sc;
    g.drawImage(im, 0, h0, iw, a - h0, x0, yTop, w, top);
    if (mid > 0.5) g.drawImage(im, 0, a, iw, b - a, x0, yTop + top, w, mid);
    g.drawImage(im, 0, b, iw, hz - b, x0, yTop + top + mid, w, bot);
  }
  // Assemblage d'un micro et de son support → liste de pièces à dessiner (ordre d'affichage)
  function micRig(F, p, W, H, fu, span, geo) {
    var v = p.v, mm = byId(AUD.mics.models, p.m); if (!v || !mm) return null;
    var P = spotPoint(F, v, W, H, fu, span), sg = p.side === 'L' ? -1 : 1, k = P.k;
    var mic = piece(mm.file); if (!mic) return null;
    // micro : 14 cm devant la bouche, 5 cm plus bas, légèrement décalé côté support
    var M3 = [sg * 7, 14, v.h + (p.dh || 0) - 5], dTop = [(mm.top[0] - mm.body[0]) / mm.pxcm, (mm.body[1] - mm.top[1]) / mm.pxcm];
    var T3 = [M3[0] + dTop[0], M3[1], M3[2] + dTop[1] + 0.6], T = pj(P, T3[0], T3[1], T3[2]);
    var ops = [], fy, occ = null, shadow = null;
    if (p.st === 'arm') {
      var A = RIGS.arm, C, kc, flip;
      // pince sur le bord latéral : extrémité gauche ou droite du bureau, côté intervenant d'une table d'appoint ;
      // la mâchoire s'ouvre vers le plateau (flip : plateau à droite de la pince)
      if (v.desk) {
        kc = k; var lat = sg * v.desk.lat;
        if (span) { // bord du plateau ramené à la profondeur de la pince (perspective de la pièce)
          var ue = floorU(F, (sg < 0 ? span.x0 : span.x1) / W, (sg < 0 ? span.y0 : span.y1) / H);
          var dC = (pj(P, 0, v.desk.fwd, 0)[1] / H - F.wall) / (1 - F.wall);
          var lC = F.back[0] + (F.front[0] - F.back[0]) * dC, rC = F.back[1] + (F.front[1] - F.back[1]) * dC;
          lat = ((lC + ue * (rC - lC)) * W - P.x) / P.k;
        }
        C = pj(P, lat, v.desk.fwd, v.desk.h); fy = P.y; occ = { y: C[1] + 1, h: 14 * kc, x: C[0] }; flip = sg < 0;
      } else {
        var G = geo.filter(function (x) { return x.def.group === 'table' && x.o.side === p.side; })[0];
        if (!G) return null;
        kc = cmAt(F, G.fy / H) * H; C = [G.fx - sg * 14 * kc, G.fy - 50 * kc]; fy = G.fy + 0.5; flip = sg > 0;
      }
      var sc = kc / A.pxcm, imB = piece(A.base.file), imL = piece(A.lower.file), imU = piece(A.upper.file), imE = piece(A.elbow.file), imT = piece(A.tip.file);
      if (!imB || !imL || !imU || !imE || !imT) return null;
      var B = [C[0] + (A.base.pivot[0] - A.base.desk[0]) * sc * (flip ? -1 : 1), C[1] + (A.base.pivot[1] - A.base.desk[1]) * sc];
      var mx = (A.tip.mount[0] - A.tip.c[0]) * sc * (sg < 0 ? -1 : 1), J = [T[0] - mx, T[1] - (A.tip.mount[1] - A.tip.c[1]) * sc];
      var dx = J[0] - B[0], dy = J[1] - B[1], D = Math.hypot(dx, dy), L = A.seg * kc * 0.92;
      if (D > 2 * L * 0.985) L = D / (2 * 0.985);
      var hh = Math.sqrt(Math.max(0, L * L - D * D / 4)), nx = -dy / D, ny = dx / D, mid = [(B[0] + J[0]) / 2, (B[1] + J[1]) / 2];
      var E1 = [mid[0] + nx * hh, mid[1] + ny * hh], E2 = [mid[0] - nx * hh, mid[1] - ny * hh], E = E1[1] < E2[1] ? E1 : E2; // coude vers le haut
      ops.push([A.lower.file, imL, placeSeg(A.lower.a, A.lower.b, B, E, sc, false)]);
      ops.push([A.base.file, imB, placeAt(C, A.base.desk, sc, flip)]);
      ops.push(['occ']);
      ops.push([A.upper.file, imU, placeSeg(A.upper.a, A.upper.b, E, J, sc, false)]);
      ops.push([A.elbow.file, imE, placeAt(E, A.elbow.c, sc, sg < 0)]);
      ops.push([A.tip.file, imT, placeAt(J, A.tip.c, sc, sg < 0)]);
      shadow = { x: C[0], y: C[1] + 1, rx: 6 * kc, a: 0.35 };
    } else {
      var R = RIGS.boom, cl = v.clear ? v.clear[p.side === 'L' ? 0 : 1] : null;
      // devant l'assise : pied sur le côté extérieur de l'intervenant (hors de sa silhouette), perche à portée de la bouche
      var bl = cl == null ? sg * 30 : sg * cl, bf = cl == null ? T3[1] + Math.sqrt(Math.max(0, Math.pow(R.tip - 2, 2) - Math.pow(sg * 30 - T3[0], 2))) : 8;
      bl += p.ox || 0; bf += p.oz || 0; // position du pied choisie dans l'aperçu (la perche garde sa portée réelle)
      var hx = bl - T3[0], hz = bf - T3[1], dh = Math.hypot(hx, hz), lim = R.tip - 2;
      if (dh > lim) { bl = T3[0] + hx * lim / dh; bf = T3[1] + hz * lim / dh; dh = lim; }
      // au bureau : pied en retrait derrière l'intervenant, perche presque horizontale à hauteur de bouche (au-dessus du plateau)
      if (v.desk && Math.abs(hx) < lim) { bf = T3[1] - Math.sqrt(lim * lim - hx * hx); dh = lim; }
      var hp = clamp(T3[2] - Math.sqrt(R.tip * R.tip - dh * dh), R.height[0], R.height[1]);
      var Pv = pj(P, bl, bf, hp), Fl = pj(P, bl, bf, 0), ks = k / R.pxcm;
      var imBa = piece(R.base.file), imMa = piece(R.mast.file), imBo = piece(R.boom.file);
      if (!imBa || !imMa || !imBo) return null;
      fy = Fl[1];
      ops.push(['mast', imMa, { x: Pv[0], yTop: Pv[1] + R.mast.gapTop * k, yBot: Fl[1] - R.mast.gapFoot * k, sc: ks }]);
      ops.push([R.base.file, imBa, placeAt(Fl, R.base.floor, ks, sg < 0)]);
      ops.push([R.boom.file, imBo, placeSeg(R.boom.pivot, R.boom.tip, Pv, T, ks, T[0] > Pv[0])]);
      if (v.occ && fu.front) { // pied derrière le mobilier : masqué par toute la silhouette du meuble (pas une hauteur fixe,
        var xi = clamp(Math.round(Fl[0]), 0, W - 1); // qui ne suit pas la taille réelle du meuble photographié)
        // occBand : meuble dont la partie haute est derrière le pied (tête de lit) → seul le bas (occ cm) le masque
        if (fu.front[xi] > Fl[1] + 1) occ = { y: v.occBand ? Fl[1] - v.occ * k : 0, h: (v.occBand ? v.occ * k : Fl[1]) + 30 * k * 0.3, x: Fl[0], all: true };
      }
      shadow = { x: Fl[0], y: Fl[1], rx: 30 * k, a: 0.5 };
    }
    var bc = M3, Mi = pj(P, bc[0], bc[1], bc[2]);
    ops.push([mm.file, mic, placeAt(Mi, mm.body, k / mm.pxcm, false)]);
    var hp2 = [T, Mi, [Mi[0], Mi[1] - 12 * k]].concat(p.st === 'arm' ? [C, B, E] : [Pv, Fl]), hb = [1e9, 1e9, -1e9, -1e9];
    hp2.forEach(function (q) { if (!q) return; hb[0] = Math.min(hb[0], q[0]); hb[1] = Math.min(hb[1], q[1]); hb[2] = Math.max(hb[2], q[0]); hb[3] = Math.max(hb[3], q[1]); });
    hb[0] -= 8 * k; hb[2] += 8 * k;
    // zones de prise : la tête du micro et la perche (ou le bras), jamais le pied caché derrière un meuble
    var grab = [[Mi[0] - 9 * k, Mi[1] - 16 * k, Mi[0] + 9 * k, Mi[1] + 4 * k]], seg2 = p.st === 'arm' ? [J || T, E] : [T, Pv];
    for (var gi = 1; gi <= 4; gi++) { var gx = seg2[0][0] + (seg2[1][0] - seg2[0][0]) * gi / 4, gy = seg2[0][1] + (seg2[1][1] - seg2[0][1]) * gi / 4; grab.push([gx - 5 * k, gy - 5 * k, gx + 5 * k, gy + 5 * k]); }
    if (p.st !== 'arm' && !occ) grab.push([Fl[0] - 4 * k, Pv[1], Fl[0] + 4 * k, Fl[1]]);
    return { hit: hb, grab: grab, arm: p.st === 'arm', fl: p.st === 'arm' ? C : Fl, fy: fy, ops: ops, occ: occ, shadow: shadow, key: [p.m, p.st, p.side, Math.round(P.x), Math.round(P.y), Math.round(T[0]), Math.round(T[1]), Math.round(fy)].join(':') };
  }
  function drawRig(g, mg, R, fu) {
    if (R.shadow) {
      var S = R.shadow;
      g.save(); g.translate(S.x, S.y); g.scale(1, 0.2);
      var sh = g.createRadialGradient(0, 0, 0, 0, 0, S.rx);
      sh.addColorStop(0, 'rgba(0,0,0,' + S.a + ')'); sh.addColorStop(0.6, 'rgba(0,0,0,' + S.a * 0.45 + ')'); sh.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sh; g.beginPath(); g.arc(0, 0, S.rx, 0, Math.PI * 2); g.fill(); g.restore();
    }
    R.ops.forEach(function (op) {
      if (op[0] === 'occ') { occlude(g, R, fu); return; }
      if (op[0] === 'mast') {
        drawMast(g, op[1], RIGS.boom, op[2].x, op[2].yTop, op[2].yBot, op[2].sc);
        mg.globalCompositeOperation = 'lighter'; drawMast(mg, blueOf('mast', op[1]), RIGS.boom, op[2].x, op[2].yTop, op[2].yBot, op[2].sc); mg.globalCompositeOperation = 'source-over';
        return;
      }
      drawPiece(g, op[1], op[2]);
      mg.globalCompositeOperation = 'lighter'; drawPiece(mg, blueOf(op[0], op[1]), op[2]); mg.globalCompositeOperation = 'source-over';
      if (R.occ && R.occ.all && op[0] === RIGS.boom.base.file) occlude(g, R, fu);
    });
  }
  // mobilier devant le support (bureau sous la pince, assise devant le bas du pied)
  function occlude(g, R, fu) {
    if (!R.occ || !fu.fg) return;
    var o = R.occ, w = o.all ? 60 * (R.shadow ? R.shadow.rx / 30 : 1) : o.h * 4;
    g.save(); g.beginPath(); g.rect(o.x - w, o.y, 2 * w, o.h); g.clip(); g.drawImage(fu.fg, 0, 0); g.restore();
  }

  // Tapis gris : le sol visible (hors mur, rideaux et mobilier) prend sa teinte en gardant la texture du tapis photographié
  function recolorRug(g, mg, F, W, H, tint) {
    var y0 = Math.floor(F.wall * H), id = g.getImageData(0, y0, W, H - y0), md = mg.getImageData(0, y0, W, H - y0).data, px = id.data;
    var lin = function (v) { v /= 255; return v * v; }, sum = 0, n = 0, x, y, i, inside = [];
    for (y = 0; y < H - y0; y++) {
      var d = (y + y0) / H, dd = (d - F.wall) / (1 - F.wall), l = (F.back[0] + (F.front[0] - F.back[0]) * dd) * W, r = (F.back[1] + (F.front[1] - F.back[1]) * dd) * W;
      for (x = Math.max(0, Math.ceil(l)); x < Math.min(W, r); x++) {
        i = (y * W + x) * 4;
        if (md[i] > 60 || md[i + 1] > 60 || md[i + 2] > 60) continue;
        inside.push(i); sum += lin(px[i]) * 0.3 + lin(px[i + 1]) * 0.59 + lin(px[i + 2]) * 0.11; n++;
      }
    }
    if (!n) return;
    var m = sum / n, k = [lin(tint[0]) / m, lin(tint[1]) / m, lin(tint[2]) / m];
    inside.forEach(function (j) {
      for (var c = 0; c < 3; c++) px[j + c] = Math.min(255, Math.sqrt(lin(px[j + c]) * k[c]) * 255);
    });
    g.putImageData(id, 0, y0);
  }
  var decorComp = { sig: null, out: null, geo: [], base: null, matte: null };
  function withDecor(imgs, s) {
    var dl = isAV() ? (s.decor || []) : [], F = floorOf(visualFor(s));
    var list = dl.map(function (o) {
      var def = decorDef(o.id), im = def && decorSprite(def); if (!im) return null;
      var vv = lampVariant(def, im, o); return { o: o, def: vv.def, im: vv.im };
    }).filter(Boolean);
    var plan = micPlan(s, true), rug = isAV() ? byId(RUGS, s.rug) : null;
    if (rug && !rug.tint) rug = null;
    if ((!list.length && !plan.length && !rug) || !F || !imgs || !imgs.base || current.key.indexOf('ph:') === 0) { decorComp.geo = []; hitRigs = []; return imgs; }
    var W = imgs.base.naturalWidth || imgs.base.width, H = imgs.base.naturalHeight || imgs.base.height;
    var fu = furnitureOf(imgs, W, H), span = furnitureSpan(fu, W), mspan = span;
    // meubles ajoutés : places, micros et accessoires d'assise restent calés sur le mobilier principal ;
    // les accessoires du fond (lampadaires, plantes) s'écartent de l'ensemble des meubles
    if (imgs.pieces && imgs.pieces.some(function (g) { return !g.pc.main; })) {
      var mp = imgs.pieces.filter(function (g) { return g.pc.main; }).sort(function (a, b) { return a.box[0] - b.box[0]; });
      if (mp.length) {
        var r0 = mp.reduce(function (a, b) { return b.box[2] > a.box[2] ? b : a; });
        mspan = { x0: mp[0].box[0], x1: r0.box[2], y0: mp[0].box[3], y1: r0.box[3] };
      }
    }
    // au fond : lampadaire contre l'angle, puis plantes vers le centre
    var rank = { lamp: 0, plant: 1 };
    var geo = list.map(function (x) {
      var slot = 0;
      if (x.def.place !== 'seat') list.forEach(function (y) {
        if (y !== x && y.def.place !== 'seat' && y.o.side === x.o.side && ((rank[y.def.group] || 0) < (rank[x.def.group] || 0) || ((rank[y.def.group] || 0) === (rank[x.def.group] || 0) && dl.indexOf(y.o) < dl.indexOf(x.o)))) slot++;
      });
      return decorGeo(F, x.o, x.def, x.im, W, H, slot, x.def.place === 'seat' ? mspan : span);
    }).sort(function (a, b) { return a.fy - b.fy; });
    decorComp.geo = geo; decorComp.F = F;
    var rigs = plan.map(function (p, i) {
      var sp = mspan;
      if (p.v && p.v._piece) { // place d'un meuble ajouté : emprise de ce meuble
        var G = (imgs.pieces || []).filter(function (g) { return g.key === p.v._piece; })[0];
        if (!G) return null;
        sp = { x0: G.box[0], x1: G.box[2], y0: G.box[3], y1: G.box[3] };
      }
      var R = micRig(F, p, W, H, fu, sp, geo); if (R) R.i = i; return R;
    }).filter(Boolean);
    hitRigs = rigs;
    var sig = current.key + '|' + W + '|' + (rug ? rug.id : '') + '|' + geo.map(function (G) { return (G.def._key || G.def.id) + ':' + G.o.side + '@' + Math.round(G.fx) + ',' + Math.round(G.fy) + ',' + Math.round(G.h); }).join(',') +
      '|' + rigs.map(function (R) { return R.key; }).join(',');
    if (decorComp.sig === sig && decorComp.src === imgs) return decorComp.out;
    var c = decorComp.base || (decorComp.base = document.createElement('canvas')), m = decorComp.matte || (decorComp.matte = document.createElement('canvas'));
    if (c.width !== W || c.height !== H) { c.width = m.width = W; c.height = m.height = H; }
    var g = c.getContext('2d'), mg = m.getContext('2d');
    g.globalCompositeOperation = 'source-over'; g.drawImage(imgs.base, 0, 0, W, H);
    mg.globalCompositeOperation = 'source-over'; mg.fillStyle = '#000'; mg.fillRect(0, 0, W, H);
    if (imgs.matte) mg.drawImage(imgs.matte, 0, 0, W, H);
    if (rug && imgs.matte) recolorRug(g, mg, F, W, H, rug.tint);
    // accessoires et micros, du fond vers l'avant
    geo.concat(rigs).sort(function (a, b) { return a.fy - b.fy; }).forEach(function (G) {
      if (G.ops) { drawRig(g, mg, G, fu); return; }
      var rx = G.w * (G.def.base || 0.6) * 0.56, ry = Math.max(2, rx * 0.2);
      // ombre de contact au sol, douce, sous le socle
      g.save(); g.translate(G.fx, G.fy); g.scale(1, ry / rx);
      var sh = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      sh.addColorStop(0, 'rgba(0,0,0,0.55)'); sh.addColorStop(0.55, 'rgba(0,0,0,0.28)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sh; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
      // ombre portée sur le mur du fond : les Amaran, à l'avant, la repoussent vers l'extérieur du décor
      if (G.def.place !== 'seat') { // loin du mur, une table d'appoint n'y projette pas d'ombre
        var soft = softShadow(G), u = G.w / soft.sw, pp = soft.pad / soft.sc * u, out = G.fx < W / 2 ? -1 : 1;
        g.save(); g.globalAlpha = 0.2;
        g.drawImage(soft.cv, G.x - pp + out * G.h * 0.035, G.y - pp - G.h * 0.012, soft.cv.width / soft.sc * u, soft.cv.height / soft.sc * u);
        g.restore();
      }
      drawSprite(g, G.im, G);
      mg.globalCompositeOperation = 'lighter'; drawSprite(mg, silhouette(G.def, G.im), G); mg.globalCompositeOperation = 'source-over';
      // derrière un meuble (sa ligne de contact au sol est plus proche de la caméra) : le meuble passe devant
      if (fu.fg) {
        var x0 = Math.max(0, Math.floor(G.fx - rx)), x1 = Math.min(W - 1, Math.ceil(G.fx + rx)), behind = false;
        for (var x = x0; x <= x1; x++) if (fu.front[x] > G.fy + 1) { behind = true; break; }
        if (behind) {
          g.save(); g.beginPath(); g.rect(G.x - 4, G.y - 4, G.w + 8, G.h + ry + 8); g.clip(); g.drawImage(fu.fg, 0, 0); g.restore();
        }
      }
    });
    if (renderer.invalidate) renderer.invalidate();
    decorComp.sig = sig; decorComp.src = imgs;
    decorComp.out = { base: c, matte: m, passL: imgs.passL, passR: imgs.passR };
    return decorComp.out;
  }
  // Lumière des lampes allumées, ajoutée à l'image éclairée (mode « screen ») : indépendante des Amaran
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function blob(g, x, y, rx, ry, stops) {
    if (rx <= 0 || ry <= 0) return;
    g.save(); g.translate(x, y); g.scale(1, ry / rx);
    var gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    stops.forEach(function (st) { gr.addColorStop(st[0], st[1]); });
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
  }
  // Lampadaires allumés → sources du moteur d'éclairage (coordonnées de la photo)
  function lampLights() {
    var P = [], C = [], D = [], n = 0, F = decorComp.F, asp = 1;
    if (!isAV() || !F) return { n: 0 };
    decorComp.geo.forEach(function (G) {
      var L = G.def.light; if (!L || !G.o.on || n >= 3) return;
      asp = G.W / G.H;
      var c = L.color.map(function (x) { return srgbToLin(x / 255); }), mx = Math.max.apply(null, c), px, py, d = [0, 0, 0, 1];
      if (L.kind === 'shade') {
        var bx0 = G.mirror ? 1 - L.box[2] : L.box[0], bx1 = G.mirror ? 1 - L.box[0] : L.box[2];
        px = G.x + (bx0 + bx1) / 2 * G.w; py = G.y + (L.box[1] + L.box[3]) / 2 * G.h;
        c = c.map(function (x) { return x / mx * 0.9; });
      } else {
        var ax = G.mirror ? 1 - L.at[0] : L.at[0], dx = G.mirror ? 1 : -1, md = L.dir || 'centre';
        var tt = (isFinite(L.tilt) ? L.tilt : (G.def.head ? G.def.head.tilt0 : 20)) * Math.PI / 180, ux = dx * Math.cos(tt), uy = -Math.sin(tt);
        px = G.x + ax * G.w; py = G.y + L.at[1] * G.h;
        if (md === 'mobilier') { ux *= 0.75; uy = uy * 0.8 + 0.12; }
        var m = Math.hypot(ux, uy) || 1;
        d = md === 'mur' ? [ux / m, uy / m, 0.7, 0.55] : [ux / m, uy / m, md === 'mobilier' ? 2.2 : 2.6, md === 'mobilier' ? 0.2 : 0.15];
        c = c.map(function (x) { return x / mx * 1.1; });
      }
      P.push(px / G.W, py / G.H, F.sWall * 100, 0.3); C.push(c[0], c[1], c[2]); D.push(d[0], d[1], d[2], d[3]); n++;
    });
    while (P.length < 12) P.push(0); while (C.length < 9) C.push(0); while (D.length < 12) D.push(0);
    return { n: n, P: new Float32Array(P), C: new Float32Array(C), D: new Float32Array(D), asp: asp, wall: F.wall };
  }
  function drawDecorFx(v) {
    var cw = canvas.width, ch = canvas.height;
    if (glowCv.width !== cw || glowCv.height !== ch) { glowCv.width = cw; glowCv.height = ch; }
    var g = glowCv.getContext('2d'); g.clearRect(0, 0, cw, ch);
    decorComp.geo.forEach(function (G) {
      var L = G.def.light; if (!L || !G.o.on) return;
      var S = function (x, y) { return [(x / G.W - (v.cx - v.w / 2)) / v.w * cw, (y / G.H - (v.cy - v.h / 2)) / v.h * ch]; };
      var k = cw / (v.w * G.W), Hs = G.h * k, col = L.color;
      if (L.kind === 'shade') {
        var bx0 = G.mirror ? 1 - L.box[2] : L.box[0], bx1 = G.mirror ? 1 - L.box[0] : L.box[2];
        var c = S(G.x + (bx0 + bx1) / 2 * G.w, G.y + (L.box[1] + L.box[3]) / 2 * G.h), sw = (bx1 - bx0) * G.w * k, sh = (L.box[3] - L.box[1]) * G.h * k;
        blob(g, c[0], c[1], sw * 1.1, sw * 1.0, [[0, rgba(col, 0.22)], [0.5, rgba(col, 0.07)], [1, rgba(col, 0)]]);           // halo
        blob(g, c[0], c[1] - sh * 0.62, sw * 0.62, sw * 0.38, [[0, rgba(col, 0.22)], [1, rgba(col, 0)]]);                    // ouverture du haut
        blob(g, c[0], c[1], sw * 0.56, sh * 0.62, [[0, 'rgba(255,246,228,0.62)'], [0.75, rgba(col, 0.42)], [1, rgba(col, 0)]]); // abat-jour diffusant
      } else if (L.kind === 'spot') {
        var Hl = Hs * (G.def.lampFrac || 1), dx = G.mirror ? 1 : -1;      // vers le centre du décor
        var ax = G.mirror ? 1 - L.at[0] : L.at[0], a = S(G.x + ax * G.w, G.y + L.at[1] * G.h);
        var tt = (isFinite(L.tilt) ? L.tilt : (G.def.head ? G.def.head.tilt0 : 20)) * Math.PI / 180, md = L.dir || 'centre';
        var ux = dx * Math.cos(tt), uy = -Math.sin(tt);
        if (md === 'mur') {
          // lumière renvoyée par le mur du fond, tout près de la tête
          blob(g, a[0], a[1], Hl * 0.05, Hl * 0.05, [[0, rgba(col, 0.55)], [1, rgba(col, 0)]]);
        } else {
          var far = md === 'mobilier' ? 0.95 : 0.75, wide = md === 'mobilier' ? 1.15 : 1;
          if (md === 'mobilier') { ux *= 0.75; uy = uy * 0.8 + 0.12; } // tournée vers l'avant, sur le mobilier
          blob(g, a[0] + ux * Hl * 0.12, a[1] + uy * Hl * 0.12, Hl * 0.16 * wide, Hl * 0.12 * wide, [[0, rgba(col, 0.22)], [1, rgba(col, 0)]]);          // sortie du faisceau
          blob(g, a[0], a[1], Hl * (md === 'mobilier' ? 0.1 : 0.075), Hl * 0.07, [[0, 'rgba(255,248,232,0.9)'], [1, rgba(col, 0)]]); // réflecteur
        }
      }
    });
  }
  function book() {
    state.touched = true; saveNow(); updateBooking();
    if (typeof window.openBooking === 'function') {
      window.openBooking(); // le récapitulatif vient d'être affiché dans Booking : on passe directement à la date
      if (currentStep === 'time' && typeof window.bkGoToStep === 'function') window.bkGoToStep(2);
    }
  }

  /* ══════════════ Wall Simulator : sélection et manipulation directe dans l'aperçu ══════════════ */
  var sel = null, drag = null, hitRigs = [];
  var selBox = h('div', { class: 'rcfg-selbox', hidden: true, 'aria-hidden': 'true' });
  var ctxBar = h('div', { class: 'rcfg-ctxbar', hidden: true, role: 'toolbar', 'aria-label': 'Objet sélectionné' });
  var DIRECT_EDIT = false; // Wall Simulator : composition automatique, la photographie n'est pas une interface d'édition
  if (DIRECT_EDIT) { frame.appendChild(selBox); frame.appendChild(ctxBar); }
  function imgDims() { var b = current.imgs && current.imgs.base; return b ? { W: b.naturalWidth || b.width, H: b.naturalHeight || b.height } : null; }
  function toImg(cx, cy) {
    var r = frame.getBoundingClientRect(), v = viewFor(cur()), d = imgDims(); if (!d) return null;
    return { x: (v.cx - v.w / 2 + (cx - r.left) / r.width * v.w) * d.W, y: (v.cy - v.h / 2 + (cy - r.top) / r.height * v.h) * d.H };
  }
  function toScreen(x, y) {
    var v = viewFor(cur()), d = imgDims(), fs = frameSize();
    return { x: (x / d.W - (v.cx - v.w / 2)) / v.w * fs.w, y: (y / d.H - (v.cy - v.h / 2)) / v.h * fs.h };
  }
  // objets sous le pointeur, du premier plan vers le fond
  function hitsAt(p) {
    var out = [], pad = 6;
    var inB = function (b) { return p.x >= b[0] - pad && p.x <= b[2] + pad && p.y >= b[1] - pad && p.y <= b[3] + pad; };
    hitRigs.forEach(function (R) { if ((R.grab || [R.hit]).some(inB)) out.push({ kind: 'mic', i: R.i, fy: R.fy + 1e4 }); });
    (decorComp.geo || []).forEach(function (G) { if (inB([G.x, G.y, G.x + G.w, G.y + G.h])) out.push({ kind: 'decor', id: G.o.id, fy: G.fy }); });
    // meubles : au pixel près (opacité du calque), pour distinguer une chaise du bureau qui la couvre
    ((current.imgs && current.imgs.pieces) || []).forEach(function (G) {
      if (!inB(G.box)) return;
      var b = layerBox(G.im.layer), t = G.t, lx = Math.round((p.x - t.left) / t.w * b.w), ly = Math.round((p.y - t.top) / t.h * b.h);
      if (lx < 0 || ly < 0 || lx >= b.w || ly >= b.h || b.a[(ly * b.w + lx) * 4 + 3] < 96) return;
      out.push({ kind: 'piece', key: G.key, fy: G.fy - 1e3 + (G.layer === 'table' ? 1 : 0) });
    });
    return out.sort(function (a, b) { return b.fy - a.fy; });
  }
  function sameSel(a, b) { return !!a && !!b && a.kind === b.kind && a.i === b.i && a.id === b.id && a.key === b.key; }
  function selObj() {
    if (!sel) return null;
    var s = cur();
    if (sel.kind === 'decor') return (s.decor || []).filter(function (o) { return o.id === sel.id; })[0] || null;
    if (sel.kind === 'piece') return ((current.imgs && current.imgs.pieces) || []).filter(function (G) { return G.key === sel.key; })[0] || null;
    if (sel.kind === 'mic') return hitRigs.filter(function (R) { return R.i === sel.i; })[0] || null;
    return null;
  }
  function select(x) { sel = x; renderCtx(); scheduleRender(); }
  function pieceState(s, key) {
    if (key.charAt(0) === 'x') return (s.extra || [])[+key.slice(1)] || null;
    if (LAY[key] && LAY[key].chair) key = 'table';
    s.pose = s.pose || {}; return s.pose[key] || (s.pose[key] = { dx: 0, dz: 0 });
  }
  // déplacement d'un meuble : limites du studio et collisions vérifiées axe par axe
  function movePiece(key, dx, dz) {
    var s = cur(), im = current.imgs, list = (im && im.pieces) || [], G = list.filter(function (g) { return g.key === key; })[0], st = pieceState(s, key);
    if (!G || !st) return;
    // bureau et chaises : un seul ensemble (toutes ses pièces doivent rester valides)
    var group = list.filter(function (g) { return g.key === key || (G.layer === 'table' || G.chair) && (g.layer === 'table' || g.chair) && g.pc.main; });
    if (!G.pc.main) group = [G];
    // un meuble qui en chevauche déjà un autre (après un changement de mobilier) peut s'en dégager librement
    var others = list.filter(function (x) { return group.indexOf(x) < 0; }), stuck = [];
    group.forEach(function (x) { others.forEach(function (o) { if (!poseOK([o], x, G.F || im.F, im.W, im.H) && stuck.indexOf(o.key) < 0) stuck.push(o.key); }); });
    var tryAt = function (a, b) {
      var moved = group.map(function (x) { return pieceGeo(x.F || im.F, { key: x.key, layer: x.layer, dx: a, dz: b, main: x.pc.main }, x.im.layer, x.frame, im.W, im.H); });
      var rest = others.concat(moved);
      return moved.every(function (g) { return g && poseOK(rest, g, G.F || im.F, im.W, im.H, stuck); });
    };
    var ox = st.dx || 0, oz = st.dz || 0;
    if (tryAt(dx, dz)) { st.dx = dx; st.dz = dz; }
    else if (tryAt(dx, oz)) st.dx = dx;
    else if (tryAt(ox, dz)) st.dz = dz;
    else return false;
    st.dx = Math.round(st.dx * 10) / 10; st.dz = Math.round(st.dz * 10) / 10;
    return true;
  }
  function moveDecor(o, dx, dz) {
    var G = (decorComp.geo || []).filter(function (g) { return g.o === o; })[0], F = decorComp.F, d = imgDims();
    if (!G || !F || !d) return;
    var base = physOf(F, { x: G.fx / d.W, y: G.fy / d.H }, d.W, d.H), X = base.X - (o.dx || 0) + dx, Z = base.Z - (o.dz || 0) + dz;
    var r = (G.w / (cmAt(F, G.fy / d.H) * d.H * HS)) / 2;
    Z = clamp(Z, 6 + r * 0.6, zMax(F)); X = clamp(X, -halfFloor(F, Z, d.W, d.H) + r, halfFloor(F, Z, d.W, d.H) - r);
    o.dx = Math.round((X - base.X + (o.dx || 0)) * 10) / 10; o.dz = Math.round((Z - base.Z + (o.dz || 0)) * 10) / 10;
  }
  function micCfgOf(i) { var s = cur(); s.micCfg = s.micCfg || cleanMicCfg(); return s.micCfg[i]; }
  function moveMic(i, ox, oz) { var c = micCfgOf(i); c.ox = clamp(Math.round(ox), -90, 90); c.oz = clamp(Math.round(oz), -60, 90); }

  frame.addEventListener('pointerdown', function (e) {
    if (!DIRECT_EDIT || onControl(e) || !isAV() || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('.rcfg-ctxbar')) return;
    var p = toImg(e.clientX, e.clientY); if (!p) return;
    var hs = hitsAt(p);
    if (!hs.length) { if (sel) select(null); return; }
    // nouveau clic au même endroit : objet suivant, derrière
    var was = hs.filter(function (x) { return sameSel(x, sel); })[0], pick = was || hs[0];
    if (!was) select(pick);
    if (pick.kind === 'mic' && (selObj() || {}).arm) { drag = { id: e.pointerId, sel: pick, was: !!was, hs: hs, moved: false, fixed: true }; e.stopImmediatePropagation(); return; } // bras fixé : réglages dans la barre
    var s = cur(), ref = pick.kind === 'decor' ? selObj() : pick.kind === 'piece' ? pieceState(s, pick.key) : micCfgOf(pick.i);
    var G = selObj(), d = imgDims(), F = (current.imgs && current.imgs.F) || decorComp.F;
    var fy = pick.kind === 'piece' ? G.fy : pick.kind === 'decor' ? ((decorComp.geo || []).filter(function (g) { return g.o === ref; })[0] || {}).fy : G.fl[1];
    drag = { id: e.pointerId, sel: pick, was: !!was, hs: hs, x: e.clientX, y: e.clientY, moved: false, fy: fy, F: F,
      a: pick.kind === 'mic' ? (ref.ox || 0) : (ref.dx || 0), b: pick.kind === 'mic' ? (ref.oz || 0) : (ref.dz || 0), ref: ref };
    try { frame.setPointerCapture(e.pointerId); } catch (err) {}
    e.stopImmediatePropagation(); e.preventDefault();
  }, true);
  frame.addEventListener('pointermove', function (e) {
    if (!drag || drag.id !== e.pointerId) return;
    e.stopImmediatePropagation();
    if (drag.fixed) return;
    var fs = frameSize(), v = viewFor(cur()), d = imgDims(), F = drag.F; if (!d || !F) return;
    var dxI = (e.clientX - drag.x) / fs.w * v.w * d.W, dyI = (e.clientY - drag.y) / fs.h * v.h * d.H;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
    drag.moved = true; root.classList.add('is-moving');
    var pc = cmAt(F, drag.fy / d.H) * d.H, ux = dxI / (pc * (drag.sel.kind === 'mic' ? 1 : HS)), uz = dyI / (SIN_VIEW * pc);
    if (drag.sel.kind === 'piece') movePiece(drag.sel.key, drag.a + ux, drag.b + uz);
    else if (drag.sel.kind === 'decor') moveDecor(drag.ref, drag.a + ux, drag.b + uz);
    else moveMic(drag.sel.i, drag.a + ux, drag.b + uz);
    scheduleRender();
  }, true);
  function endDrag(e) {
    if (!drag || drag.id !== e.pointerId) return;
    var dd = drag, moved = drag.moved; drag = null; root.classList.remove('is-moving');
    if (moved) { change(); return; }
    // nouveau toucher sur l'objet déjà sélectionné : l'objet suivant, derrière lui
    if (dd.was && dd.hs.length > 1) { var k = 0; dd.hs.forEach(function (x, j) { if (sameSel(x, sel)) k = (j + 1) % dd.hs.length; }); select(dd.hs[k]); }
    else renderCtx();
  }
  frame.addEventListener('pointerup', endDrag, true);
  frame.addEventListener('pointercancel', endDrag, true);
  document.addEventListener('keydown', function (e) {
    if (!DIRECT_EDIT || !sel || !isAV() || /input|textarea|select/i.test((e.target && e.target.tagName) || '')) return;
    var st = e.shiftKey ? 20 : 5, k = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
    if (e.key === 'Escape') { select(null); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); return; }
    if (!k) return;
    e.preventDefault(); nudge(k[0], k[1]);
  });
  function nudge(ux, uz) {
    var s = cur();
    if (sel.kind === 'piece') { var st = pieceState(s, sel.key); if (st) movePiece(sel.key, (st.dx || 0) + ux, (st.dz || 0) + uz); }
    else if (sel.kind === 'decor') { var o = selObj(); if (o) moveDecor(o, (o.dx || 0) + ux, (o.dz || 0) + uz); }
    else { var c = micCfgOf(sel.i); moveMic(sel.i, (c.ox || 0) + ux, (c.oz || 0) + uz); }
    change();
  }

  // Suppression : un meuble support propose son alternative (bras PSA1+ → pied au sol)
  var DESK_DOWN = { 'chaise-grise': 'desk', 'chaise-transparente-1': 'desk', 'chaises-transparentes-2': 'desk-transparente' };
  function removeSel() {
    var s = cur(); if (!sel) return;
    if (sel.kind === 'decor') {
      var def = decorDef(sel.id), dSide = ((s.decor || []).filter(function (o) { return o.id === sel.id; })[0] || {}).side;
      var held = def.group === 'table' ? micPlan(s, true).filter(function (p) { return p.st === 'arm' && !p.onDesk && p.side === dSide; }) : [];
      if (held.length && !window.confirm('Un bras RØDE PSA1+ est fixé sur cette table. Le micro passera sur un pied au sol (Floor Stand). Continuer ?')) return;
      if (held.length) { s.micCfg = s.micCfg || cleanMicCfg(); held.forEach(function (p) { var c = s.micCfg[p.i]; if (c) c.st = 'floor'; }); }
      toggleDecor(sel.id);
    } else if (sel.kind === 'piece') {
      if (sel.key.charAt(0) === 'x') { s.extra.splice(+sel.key.slice(1), 1); }
      else if (DESK_DOWN[sel.key] && CAT.setups.some(function (x) { return x.id === DESK_DOWN[sel.key]; })) { s.setup = DESK_DOWN[sel.key]; if (s.pose) delete s.pose[sel.key]; }
      else {
        var onDesk = sel.key === 'table' && micPlan(s, true).some(function (p) { return p.st === 'arm'; });
        if (onDesk && !window.confirm('Les bras RØDE PSA1+ sont fixés au bureau. Les micros passeront sur pieds au sol (Floor Stand). Retirer le bureau ?')) return;
        if (onDesk) (s.micCfg || []).forEach(function (c) { if (c && c.st === 'arm') c.st = 'floor'; });
        s.setup = CAT.setups[0].id; s.pose = {};
      }
      change();
    } else {
      var n = s.mics - 1, ok = counts(AUD.mics).indexOf(n) >= 0;
      if (!ok) { toast('Au moins un micro est nécessaire pour la session.'); return; }
      s.micCfg = s.micCfg || cleanMicCfg(); s.micCfg.splice(sel.i, 1); s.micCfg.push(cleanMicCfg()[0]);
      s.mics = n; s.micsAuto = false; change();
    }
    select(null);
  }
  // Pièce ajoutée : à côté du décor, à la première place libre (dans la limite du stock)
  function addPiece(layer) {
    var s = cur(); if (!baseLayersOf(s) || !canAdd(s, layer)) return;
    s.extra = s.extra || [];
    var im = current.imgs, list = (im && im.pieces) || [];
    s.extra.push({ layer: layer, dx: 0, dz: 0 });
    var idx = s.extra.length - 1, e = s.extra[idx];
    // recherche d'un emplacement sans chevauchement : de part et d'autre, puis plus en avant
    var tries = [], k;
    for (k = 1; k <= 6; k++) { tries.push([-k * 45, 0], [k * 45, 0]); }
    for (k = 1; k <= 6; k++) { tries.push([-k * 45, 60], [k * 45, 60]); }
    var F = (im && im.F) || floorOf(visualFor(s)), d = imgDims(), ang = angleOf(s), vm = CAT.photos[ang + '/' + s.wall + '/vide'];
    Promise.all(layerJobs(ang, layer, 1600)).then(function (r) {
      var W = d ? d.W : 1600, H = d ? d.H : 900, fr = frameOf(vm, W);
      var ok = tries.some(function (t) {
        var g = pieceGeo(F, { key: 'x' + idx, layer: layer, dx: t[0], dz: t[1] }, r[0], fr, W, H);
        if (g && poseOK(list, g, F, W, H)) { e.dx = t[0]; e.dz = t[1]; return true; }
      });
      // sinon : les meubles en place se décalent d'un côté, le nouveau prend l'autre (côte à côte, 8 cm d'écart)
      if (!ok && list.length) {
        var g0 = pieceGeo(F, { key: 'x' + idx, layer: layer, dx: 0, dz: 0 }, r[0], fr, W, H);
        var lo = Math.min.apply(null, list.map(function (g) { return g.X - g.wCm / 2; })), hi = Math.max.apply(null, list.map(function (g) { return g.X + g.wCm / 2; }));
        [1, -1].some(function (sd) {
          return [0, -15, -30].some(function (dz) {
            var shift = sd > 0 ? -(g0.wCm + 8) / 2 : (g0.wCm + 8) / 2;
            var moved = list.map(function (g) { return pieceGeo(g.F || F, { key: g.key, layer: g.layer, dx: g.pc.dx + shift, dz: g.pc.dz, main: g.pc.main }, g.im.layer, g.frame, W, H); });
            var edge = sd > 0 ? hi + shift : lo + shift, nx = edge + sd * (4 + g0.wCm / 2) - g0.X0;
            var gn = pieceGeo(F, { key: 'x' + idx, layer: layer, dx: nx, dz: dz }, r[0], fr, W, H), all = moved.concat([gn]);
            if (!all.every(function (g) { return g && poseOK(all, g, F, W, H); })) return false;
            list.forEach(function (g) { var st = pieceState(s, g.key); if (st) st.dx = Math.round((g.pc.dx + shift) * 10) / 10; });
            e.dx = Math.round(nx * 10) / 10; e.dz = dz; ok = true; return true;
          });
        });
      }
      if (!ok) { s.extra.splice(idx, 1); var it0 = catItem((LAY[layer] || {}).item); toast((it0 ? it0.label : 'Ce meuble') + ' : pas assez de place à côté de ce mobilier dans le cadre.'); change(); return; }
      if (s.micsAuto) s.mics = suggestedMics(s);
      sel = { kind: 'piece', key: 'x' + idx };
      change();
    }, function () { s.extra.splice(idx, 1); toast('Visuel indisponible pour ce meuble.'); });
  }

  // côte à côte : les autres meubles se décalent d'un côté, le meuble g prend l'autre (8 cm d'écart)
  function sideBySide(s, others, g, F, W, H) {
    if (!others.length) return false;
    var lo = Math.min.apply(null, others.map(function (o) { return o.X - o.wCm / 2; })), hi = Math.max.apply(null, others.map(function (o) { return o.X + o.wCm / 2; }));
    return [1, -1].some(function (sd) {
      return [0, -15, -30].some(function (dz) {
        var shift = sd > 0 ? -(g.wCm + 8) / 2 : (g.wCm + 8) / 2;
        var moved = others.map(function (o) { return pieceGeo(o.F || F, { key: o.key, layer: o.layer, dx: o.pc.dx + shift, dz: o.pc.dz, main: o.pc.main, extra: o.pc.extra }, o.im.layer, o.frame, W, H); });
        var edge = sd > 0 ? hi + shift : lo + shift, nx = edge + sd * (4 + g.wCm / 2) - g.X0;
        var gn = pieceGeo(F, { key: g.key, layer: g.layer, dx: nx, dz: g.pc.dz + dz, extra: g.pc.extra }, g.im.layer, g.frame, W, H), all = moved.concat([gn]);
        if (!all.every(function (x) { return x && poseOK(all, x, F, W, H); })) return false;
        others.forEach(function (o) { var st = pieceState(s, o.key); if (st) st.dx = Math.round((o.pc.dx + shift) * 10) / 10; });
        var e = pieceState(s, g.key); e.dx = Math.round(nx * 10) / 10; e.dz = Math.round((g.pc.dz + dz) * 10) / 10;
        return true;
      });
    });
  }

  // meuble ajouté : un second appui le retire
  var hiddenNote = '';
  function togglePiece(layer) {
    var s = cur(), i = -1;
    (s.extra || []).forEach(function (e, k) { if (e.layer === layer) i = k; });
    if (i < 0) { addPiece(layer); return; }
    s.extra.splice(i, 1);
    if (s.micsAuto) s.mics = suggestedMics(s);
    change();
  }
  // Barre contextuelle : uniquement les commandes de l'objet sélectionné
  function ctxBtn(label, fn, opt) {
    opt = opt || {};
    return h('button', { type: 'button', class: 'rcfg-ctxb' + (opt.cls ? ' ' + opt.cls : ''), 'aria-pressed': opt.on == null ? null : (opt.on ? 'true' : 'false'),
      'aria-label': opt.aria || null, title: opt.aria || null, onclick: function (e) { e.stopPropagation(); fn(); } }, [opt.icon ? icon(opt.icon) : null, label]);
  }
  function renderCtx() {
    var s = cur();
    if (!sel || !isAV()) { ctxBar.hidden = true; selBox.hidden = true; root.classList.remove('has-sel'); return; }
    var G = selObj();
    if (!G) { ctxBar.hidden = true; selBox.hidden = true; return; } // visuel en cours de composition : la sélection est conservée
    root.classList.add('has-sel');
    var kids = [], depth = function (d) { return function () { nudge(0, d); }; };
    if (sel.kind === 'piece') {
      var L = LAY[G.layer] || {}, it = catItem(L.item);
      kids.push(h('span', { class: 'rcfg-ctxt', text: (it ? (L.n > 1 ? L.n + ' × ' : '') + it.label : 'Meuble') + (L.chair && baseLayersOf(s).indexOf('table') >= 0 ? ' · avec le bureau' : '') }));
      kids.push(ctxBtn('Reculer', depth(-10), { aria: 'Reculer (vers le fond)' }), ctxBtn('Avancer', depth(10), { aria: 'Avancer (vers la caméra)' }));
      if (L.photo && canAdd(s, G.layer)) kids.push(ctxBtn('Dupliquer', function () { addPiece(G.layer); }, { icon: 'plus' }));
      kids.push(ctxBtn('Supprimer', removeSel, { cls: 'is-x' }));
    } else if (sel.kind === 'decor') {
      var o = G, def = decorDef(o.id);
      kids.push(h('span', { class: 'rcfg-ctxt', text: def.label }));
      kids.push(ctxBtn('Reculer', depth(-10)), ctxBtn('Avancer', depth(10)));
      if (def.light) kids.push(ctxBtn(o.on ? 'Allumée' : 'Éteinte', function () { o.on = !o.on; change(); }, { on: o.on }));
      if (def.range) kids.push(ctxBtn('−', function () { o.h = clamp(o.h - 5, def.range[0], def.range[1]); change(); }, { aria: 'Baisser' }),
        h('span', { class: 'rcfg-ctxv', text: o.h + ' cm' }), ctxBtn('+', function () { o.h = clamp(o.h + 5, def.range[0], def.range[1]); change(); }, { aria: 'Monter' }));
      if (def.head) kids.push(ctxBtn('↘', function () { o.tilt = clamp(o.tilt - 5, def.head.tilt[0], def.head.tilt[1]); change(); }, { aria: 'Incliner vers le bas' }),
        h('span', { class: 'rcfg-ctxv', text: o.tilt + '°' }), ctxBtn('↗', function () { o.tilt = clamp(o.tilt + 5, def.head.tilt[0], def.head.tilt[1]); change(); }, { aria: 'Incliner vers le haut' }));
      kids.push(ctxBtn('Supprimer', removeSel, { cls: 'is-x' }));
    } else {
      var p = micPlan(s, true)[sel.i], c = micCfgOf(sel.i);
      if (!p) { sel = null; return renderCtx(); }
      var mm = byId(AUD.mics.models, p.m);
      kids.push(h('span', { class: 'rcfg-ctxt', text: 'Micro ' + (sel.i + 1) }));
      AUD.mics.models.forEach(function (m) { kids.push(ctxBtn(m.short || m.label.replace(/^(Shure|RØDE) /, ''), function () { pickMicModel(sel.i, m.id); }, { on: p.m === m.id })); });
      AUD.stands.forEach(function (st) { kids.push(ctxBtn(st.short || st.label, function () { pickStand(sel.i, st.id); }, { on: p.st === st.id })); });
      kids.push(ctxBtn(p.side === 'L' ? 'Côté gauche' : 'Côté droit', function () { setMic(sel.i, 'side', p.side === 'L' ? 'R' : 'L'); }, { aria: 'Changer de côté' }));
      kids.push(ctxBtn('−', function () { c.dh = clamp((c.dh || 0) - 3, -15, 15); change(); }, { aria: 'Baisser le micro' }),
        h('span', { class: 'rcfg-ctxv', text: 'Hauteur ' + ((c.dh || 0) > 0 ? '+' : '') + (c.dh || 0) + ' cm' }),
        ctxBtn('+', function () { c.dh = clamp((c.dh || 0) + 3, -15, 15); change(); }, { aria: 'Monter le micro' }));
      kids.push(ctxBtn('Supprimer', removeSel, { cls: 'is-x' }));
      if (mm) ctxBar.setAttribute('aria-label', mm.label);
    }
    ctxBar.innerHTML = ''; kids.forEach(function (k) { ctxBar.appendChild(k); });
    ctxBar.hidden = false; placeSel();
  }
  function placeSel() {
    if (!sel) return;
    var G = selObj(); if (!G || !imgDims()) { selBox.hidden = true; return; }
    var b = sel.kind === 'piece' ? G.box : sel.kind === 'mic' ? G.hit : (function () { var g = (decorComp.geo || []).filter(function (x) { return x.o === G; })[0]; return g ? [g.x, g.y, g.x + g.w, g.y + g.h] : null; })();
    if (!b) { selBox.hidden = true; return; }
    var a = toScreen(b[0], b[1]), z = toScreen(b[2], b[3]), fs = frameSize();
    selBox.hidden = false;
    selBox.style.left = a.x + 'px'; selBox.style.top = a.y + 'px'; selBox.style.width = Math.max(8, z.x - a.x) + 'px'; selBox.style.height = Math.max(8, z.y - a.y) + 'px';
    var bw = ctxBar.offsetWidth || 300, bh = ctxBar.offsetHeight || 36;
    ctxBar.style.left = clamp((a.x + z.x) / 2 - bw / 2, 6, fs.w - bw - 6) + 'px';
    ctxBar.style.top = (a.y - bh - 10 > 6 ? a.y - bh - 10 : Math.min(fs.h - bh - 6, z.y + 10)) + 'px';
  }
  // PSA1+ : avec n'importe quelle assise ; sans bureau ni table à portée, une table d'appoint est ajoutée et le bras s'y fixe
  function pickStand(i, id) {
    var s = cur(), p = micPlan(s, true)[i] || micPlan(s)[i];
    if (id === 'arm' && p && !p.armOK && !p.onDesk) {
      var v = p.v || {}, sides = (v.tbl || '').split('').filter(function (x) { return x === 'L' || x === 'R'; });
      if (!sides.length) { toast('Bras PSA1+ hors de portée pour cette place : aucun bureau ni table d’appoint possible à côté.'); return; }
      var side = sides.indexOf(p.side) >= 0 ? p.side : sides[0], dl = s.decor || (s.decor = []);
      if (!tableOn(s, side)) {
        var t = DEC.items.filter(function (d) { return d.group === 'table' && !dl.some(function (o) { return o.id === d.id; }); })[0];
        if (!t) { toast('Aucune table d’appoint disponible pour fixer le bras PSA1+.'); return; }
        var nd = { id: t.id, side: side, on: !!t.light, h: t.heightCm };
        dl.filter(function (o) { return decorDef(o.id).group === 'table' && o.side === side; }).forEach(function (o) { o.side = side === 'L' ? 'R' : 'L'; });
        dl.push(nd);
        toast(t.label + ' ajoutée ' + (side === 'L' ? 'à gauche' : 'à droite') + ' : le bras PSA1+ y est fixé.');
      }
      var c = micCfgOf(i); c.side = side;
    }
    setMic(i, 'st', id);
  }

  // Annuler / rétablir (chaque modification regroupée sur une demi-seconde) et réinitialisation confirmée
  var hist = [], fut = [], histCur = null, histT = 0, restoring = false;
  function histTrack() {
    if (restoring) return;
    var j = JSON.stringify({ setups: state.setups, active: state.active, session: state.session, hours: state.hours, camera: state.camera, cameraCard: state.cameraCard });
    if (histCur === null) { histCur = j; return; }
    if (j === histCur) return;
    if (Date.now() - histT > 500) { hist.push(histCur); if (hist.length > 80) hist.shift(); }
    histT = Date.now(); histCur = j; fut = [];
    histBtns();
  }
  function histGo(from, to) {
    if (!from.length) return;
    to.push(histCur); histCur = from.pop();
    var o = JSON.parse(histCur); restoring = true;
    Object.keys(o).forEach(function (k) { state[k] = o[k]; });
    if (state.active >= state.setups.length) state.active = 0;
    sel = null; current.key = null; commit(); restoring = false; histBtns(); renderCtx();
  }
  var undoBtn = h('button', { class: 'rcfg-mini rcfg-hist', type: 'button', 'aria-label': 'Annuler', title: 'Annuler', onclick: function () { histGo(hist, fut); } }, ['↶']);
  var redoBtn = h('button', { class: 'rcfg-mini rcfg-hist', type: 'button', 'aria-label': 'Rétablir', title: 'Rétablir', onclick: function () { histGo(fut, hist); } }, ['↷']);
  var posReset = h('button', { class: 'rcfg-mini', type: 'button', onclick: function () {
    if (!window.confirm('Réinitialiser le décor ? Les positions des meubles, accessoires et micros reviennent à leur place d’origine, et les meubles ajoutés sont retirés.')) return;
    var s = cur(); s.pose = {}; s.extra = [];
    (s.decor || []).forEach(function (o) { delete o.dx; delete o.dz; });
    (s.micCfg || []).forEach(function (c) { delete c.ox; delete c.oz; delete c.dh; });
    select(null); change();
  } }, [icon('reset'), 'Reset']);
  function histBtns() { undoBtn.disabled = !hist.length; redoBtn.disabled = !fut.length; }
  if (DIRECT_EDIT) frame.querySelector('.rcfg-tools').prepend(undoBtn, redoBtn, posReset);
  document.addEventListener('keydown', function (e) {
    if (!DIRECT_EDIT || !(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || /input|textarea/i.test((e.target && e.target.tagName) || '')) return;
    if (!host.contains(document.activeElement) && document.activeElement !== document.body) return;
    e.preventDefault(); if (e.shiftKey) histGo(fut, hist); else histGo(hist, fut);
  });
  function edited(s) {
    return poseActive(s) || (s.decor || []).some(function (o) { return o.dx || o.dz; }) || (s.micCfg || []).some(function (c) { return c && (c.ox || c.oz || c.dh); });
  }

  /* ══════════════ Synchronisation de l'interface ══════════════ */
  var renderQueued = false;
  function scheduleRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(function () {
      renderQueued = false;
      sync();
      ensureImages().then(draw);
      draw();
    });
  }
  var stripSig = null, thumbSnaps = new Map(), thumbImgs = new Map();
  function renderStrip() {
    var sig = state.setups.length + ':' + state.active;
    if (sig !== stripSig) {
      stripSig = sig;
      thumbsEl.innerHTML = '';
      state.setups.forEach(function (s, i) {
        var snap = thumbSnaps.get(s);
        if (!snap) { snap = h('canvas', { class: 'rcfg-thumb-snap', width: 192, height: 108 }); thumbSnaps.set(s, snap); }
        var img = thumbImgs.get(s);
        if (!img) { img = photoImg(null, 'rcfg-thumb-img'); thumbImgs.set(s, img); }
        var name = i === 0 ? 'Principal' : 'Décor ' + pad(i + 1);
        var btn = h('button', { class: 'rcfg-thumb', type: 'button', 'aria-pressed': i === state.active ? 'true' : 'false',
          'aria-label': (i === 0 ? 'Décor principal' : 'Décor ' + pad(i + 1)), onclick: function () { selectSetup(i); } }, [
          h('span', { class: 'rcfg-thumb-pic' }, [img, snap]),
          h('span', { class: 'rcfg-thumb-lbl' }, [h('b', { text: pad(i + 1) }), i === 0 ? 'Principal' : 'Décor'])
        ]);
        var wrap = h('div', { class: 'rcfg-thumbwrap' }, [btn,
          state.setups.length > 1 ? h('button', { class: 'rcfg-thumb-x', type: 'button', 'aria-label': 'Supprimer : ' + name,
            onclick: function () { removeSetup(i); } }, [icon('close')]) : null]);
        thumbsEl.appendChild(wrap);
      });
    }
    state.setups.forEach(function (s) { var v = visualFor(s), im = thumbImgs.get(s); if (im) setImg(im, v.file); });
    // « Add another setup » : Audio & Video uniquement, une fois le premier décor configuré
    // (étapes Setup, Lights et Framing parcourues jusqu'au cadrage) ou s'il existe déjà plusieurs décors
    var firstDone = state.setups.length > 1 || visited.framing || visited.time;
    addSetupBtn.hidden = !firstDone || state.setups.length >= MAX_SETUPS;
    thumbsEl.hidden = state.setups.length < 2; // une seule vignette n'apporte rien
    strip.hidden = !isAV() || (addSetupBtn.hidden && thumbsEl.hidden);
    root.classList.toggle('has-setups', state.setups.length > 1);
  }
  function sync() {
    var s = cur(), av = isAV(), vs = visibleSteps();
    if (vs.indexOf(currentStep) < 0) currentStep = vs[0];
    var aspect = av ? s.aspect : '16:9', vm = visualFor(s).meta;
    root.setAttribute('data-aspect', aspect);
    if (aspect === '16:9' && vm && vm.frame) root.setAttribute('data-frame', vm.frame); else root.removeAttribute('data-frame');
    root.setAttribute('data-session', state.session);

    // Étapes visibles et numérotation
    CAT.steps.forEach(function (st) {
      var i = vs.indexOf(st.id), on = i >= 0;
      tabs[st.id].hidden = !on;
      panes[st.id].hidden = st.id !== currentStep;
      tabs[st.id].setAttribute('aria-selected', st.id === currentStep ? 'true' : 'false');
      tabs[st.id].tabIndex = st.id === currentStep ? 0 : -1;
      var done = on && visited[st.id] && st.id !== currentStep && i < vs.indexOf(currentStep);
      tabs[st.id].classList.toggle('is-done', !!done);
      if (on) {
        tabs[st.id]._num.textContent = done ? '✓' : pad(i + 1);
        paneTitles[st.id].textContent = pad(i + 1) + ' — ' + st.title;
      }
      var multi = av && state.setups.length > 1 && PER_SETUP[st.id];
      paneScope[st.id].hidden = !multi;
      paneScope[st.id].textContent = multi ? (state.active === 0 ? 'Principal' : 'Décor ' + pad(state.active + 1)) : '';
    });
    tabsEl.style.gridTemplateColumns = 'repeat(' + vs.length + ', 1fr)';
    FOLDS.forEach(function (f) { folds[f.id].hidden = !foldOn(f); });
    var segOf = function (o) { return o ? o.label : ''; };
    foldVal.wall.textContent = av ? segOf(byId(CAT.walls, s.wall)) : '';
    foldVal.furniture.textContent = av ? furnitureLabel(s) : '';
    foldVal.audio.textContent = micsText(s.mics);
    var lay0 = !!baseLayersOf(s);
    addPieceSec.hidden = !av;
    var white = s.wall === 'white';
    addPieceBtns.forEach(function (b) {
      var on = (s.extra || []).some(function (e) { return e.layer === b._layer; });
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.disabled = !on && (!lay0 || white || !canAdd(s, b._layer));
    });
    var xs = (s.extra || []).map(function (e) { var it = catItem((LAY[e.layer] || {}).item); return it ? it.label : ''; }).filter(Boolean);
    addPieceNote.textContent = !lay0 ? 'Ce mobilier ne peut pas être complété.'
      : white ? (xs.length ? xs.join(', ') + ' : conservé dans votre configuration, non représenté sur White Wall.' : 'Mobilier supplémentaire : Black Wall et Grey Wall.')
      : hiddenNote;
    foldVal.camera.textContent = av ? segOf(byId(CAT.cameras, state.camera)) : '';

    // Session

    // Audio
    var plan = micPlan(s);
    micSeg.set(s.mics, function (n) { return n <= maxMicsOf(s); });
    micNote.textContent = mixLabel(AUD.mics, mixOf(plan.map(function (p) { return p.m; })));
    micRows.forEach(function (r, i) {
      var p = plan[i]; r.el.hidden = !p;
      if (!p) return;
      var std = byId(AUD.stands, p.st);
      r.model.set(p.m);
      r.stand.set(p.st, function (id) { return id !== 'arm' || p.armOK || p.onDesk || !!(p.v && p.v.tbl); });
      r.side.set(p.side);
      r.note.textContent = std.label + ' · ' + (p.st === 'arm' ? (p.onDesk ? 'fixé au bureau' : 'fixé à la table d’appoint') : std.detail) +
        ', ' + (p.side === 'L' ? 'à gauche' : 'à droite') + (p.armOK ? '' : p.onDesk ? ' · Bras articulé : un seul par extrémité du bureau' : ' · Bras articulé : sur un bureau, ou sur une table d’appoint placée de ce côté');
    });
    phoneSeg.set(s.phones);
    phoneNote.textContent = s.phones ? mixLabel(AUD.phones, autoMix(AUD.phones, s.phones)) : 'Sans casque';

    // Caméra
    gCamera.render(CAT.cameras.map(function (x) { return { id: x.id, label: x.label, detail: x.detail }; }), state.camera,
      function (id) { state.camera = id; change(); });
    var cam = byId(CAT.cameras, state.camera);
    cardSec.hidden = !(cam && cam.card);
    gCard.render(CAT.cameraCard.map(function (x) { return { id: x.id, label: x.label }; }), state.cameraCard,
      function (id) { state.cameraCard = id; change(); });

    // Décor
    var a = angleOf(s);
    gWall.render(CAT.walls.map(function (w) { return { id: w.id, label: w.label, detail: w.detail, swatch: w.tone }; }), s.wall,
      function (id) { cur().wall = id; spaceWall(id); change(); });
    furnGroups.forEach(function (g) {
      var list = CAT.setups.filter(function (d) { return d.group === g.def.id && (!CAT.hideMissing || photoExists(a, s.wall, d.photo) || d.id === s.setup); });
      g.opt.render(list.map(function (d) {
        return { id: d.id, label: d.label, img: photoExists(a, s.wall, d.photo) ? photoFile(a, s.wall, d.photo) : null, soon: !photoExists(a, s.wall, d.photo) };
      }), s.setup, function (id) { var c = cur(); c.setup = c.setup === id ? CAT.setups[0].id : id; change(); });
    });
    emptyLink.hidden = s.setup === CAT.setups[0].id;
    var sp = state.space, furn = sp && sp.rows.filter(function (r) { return r[0] === 'Mobilier'; })[0];
    // une seule configuration, partagée automatiquement avec le Space Simulator
    simLbl.textContent = 'Ouvrir le Space Simulator';
    simNote.textContent = sp && sp.approx && !spaceStale() ? 'Ce mobilier n’est représenté que dans le Space Simulator.'
      : 'Visualisez l’aménagement de la pièce : plan, perspectives, mobilier et micros.';
    simDrop.hidden = true;
    var dl = s.decor || [];
    decorBtns.forEach(function (b) { b.setAttribute('aria-pressed', dl.some(function (o) { return o.id === b._id; }) ? 'true' : 'false'); });
    if (RUGS.length) rugSeg.set(byId(RUGS, s.rug) ? s.rug : RUGS[0].id);
    var ctlSig = dl.map(function (o) { return o.id + o.side + (o.on ? '1' : '0') + (o.dir || ''); }).join('|');
    if (decorCtl._sig !== ctlSig) {
      decorCtl._sig = ctlSig; decorCtl.innerHTML = '';
      dl.forEach(function (o) {
        var def = decorDef(o.id);
        decorCtl.appendChild(h('div', { class: 'rcfg-decor-row' }, [
          h('span', { class: 'rcfg-decor-name', text: def.label }),
          h('span', { class: 'rcfg-decor-side', role: 'group', 'aria-label': 'Côté' }, ['L', 'R'].map(function (sd) {
            return h('button', { type: 'button', 'aria-pressed': o.side === sd ? 'true' : 'false', onclick: function () { if (o.side !== sd) switchSide(o.id); } }, [sd === 'L' ? 'Gauche' : 'Droite']);
          })),
          def.light ? h('button', { type: 'button', class: 'rcfg-decor-on', 'aria-pressed': o.on ? 'true' : 'false', onclick: function () { o.on = !o.on; change(); } },
            [h('span', { class: 'rcfg-decor-dot' }), o.on ? 'Allumé' : 'Éteint']) : null,
          def.head ? (function () {
            var H = def.head, val = h('span', { class: 'rcfg-val', text: tiltText(o.tilt) });
            var inp = h('input', { class: 'rcfg-range', type: 'range', min: H.tilt[0], max: H.tilt[1], step: 1, value: o.tilt,
              'aria-label': 'Tilt ' + def.label,
              oninput: function () { o.tilt = +inp.value; val.textContent = tiltText(o.tilt); change(); } });
            var seg = h('span', { class: 'rcfg-decor-side rcfg-decor-dir', role: 'group', 'aria-label': 'Direction' }, Object.keys(H.dirs).map(function (dk) {
              return h('button', { type: 'button', 'aria-pressed': o.dir === dk ? 'true' : 'false', onclick: function () { o.dir = dk; change(); } }, [H.dirs[dk].label]);
            }));
            return h('div', { class: 'rcfg-decor-h' }, [
              h('div', { class: 'rcfg-row' }, [h('span', { class: 'rcfg-row-lbl', text: 'Tilt' }), val]), inp,
              h('div', { class: 'rcfg-row rcfg-decor-dirrow' }, [h('span', { class: 'rcfg-row-lbl', text: 'Direction' }), seg])
            ]);
          })() : null,
          def.range ? (function () {
            var val = h('span', { class: 'rcfg-val', text: o.h + ' cm' });
            var inp = h('input', { class: 'rcfg-range', type: 'range', min: def.range[0], max: def.range[1], step: 1, value: o.h,
              'aria-label': 'Hauteur ' + def.label,
              oninput: function () { o.h = +inp.value; val.textContent = o.h + ' cm'; change(); } });
            return h('div', { class: 'rcfg-decor-h' }, [h('div', { class: 'rcfg-row' }, [h('span', { class: 'rcfg-row-lbl', text: 'Hauteur' }), val]), inp]);
          })() : null,
          h('button', { type: 'button', class: 'rcfg-link rcfg-decor-x', onclick: function () { toggleDecor(o.id); } }, [icon('reset'), 'Retirer'])
        ]));
      });
    }
    var add = addSeatDef(s), dbl = isDouble(s);
    var addMissing = add ? !photoExists(a, s.wall, add.photo) : false;
    addSeatBtn.hidden = !add || (CAT.hideMissing && addMissing && !dbl);
    addSeatBtn.setAttribute('aria-pressed', dbl ? 'true' : 'false');
    addSeatLbl.textContent = dbl ? 'Remove a seat' : 'Add a seat';
    addSeatIco.innerHTML = ''; addSeatIco.appendChild(icon(dbl ? 'minus' : 'plus'));
    addSeatSoon.hidden = !addMissing;

    // Lumières
    Object.keys(fxBtns).forEach(function (id) {
      var f = { id: id };
      fxBtns[f.id].setAttribute('aria-pressed', f.id === fx ? 'true' : 'false');
      var on = f.id === 'both' ? AMA.some(function (x) { return s.lights[x.id].on; }) : s.lights[f.id].on;
      fxBtns[f.id]._led.classList.toggle('on', on);
      fxBtns[f.id]._led.style.background = !on ? '' : f.id === 'both'
        ? 'linear-gradient(90deg,' + AMA.map(function (x) { return s.lights[x.id].on ? tintCss(s.lights[x.id]) : '#333'; }).join(' 50%,') + ' 50%)'
        : tintCss(s.lights[f.id]);
    });
    var lit = anyLightOn(s);
    allOffLbl.textContent = lit ? 'Tout éteindre' : 'Tout rallumer';
    allOffBtn.setAttribute('aria-pressed', lit ? 'false' : 'true');
    var l = fxLight(), both = fx === 'both';
    var nOn = AMA.filter(function (x) { return s.lights[x.id].on; }).length;
    var swState = both ? (nOn === AMA.length ? 'true' : nOn ? 'mixed' : 'false') : (l.on ? 'true' : 'false');
    swOn.setAttribute('aria-checked', swState);
    fxName.textContent = both ? 'Les deux projecteurs' + (nOn === 1 ? ' · un seul allumé' : '') : byId(FIX, fx).label;
    swOn.setAttribute('aria-label', fxName.textContent + (swState === 'true' ? ' : allumés' : swState === 'mixed' ? ' : un seul allumé' : ' : éteint'));
    lightsBox.classList.toggle('rcfg-off', !l.on);
    // en « Les deux », une valeur qui diffère entre les deux projecteurs (allumés) est signalée « Différents »
    var onIds = AMA.filter(function (x) { return s.lights[x.id].on; });
    function differs(k) { return both && onIds.length > 1 && onIds.some(function (x) { return s.lights[x.id][k] !== s.lights[onIds[0].id][k]; }); }
    [[sInt, l.intensity, 'intensity'], [sKel, l.kelvin, 'kelvin'], [sSat, l.saturation, 'saturation']].forEach(function (p) {
      if (+p[0].input.value !== p[1]) p[0].input.value = p[1];
      p[0].val.textContent = differs(p[2]) ? 'Différents' : fmt(p[1]) + p[0].unit;
    });
    var hc = 'hsl(' + l.hue + ',100%,50%)';
    sSat.input.style.setProperty('--hue-color', hc);
    hueVal.textContent = differs('hue') || differs('saturation') ? 'Différentes' : l.saturation > 0 ? l.hue + '°' : 'Blanc';
    modeSeg.set(l.saturation > 0 ? 'rgb' : 'white');
    wheel.setAttribute('aria-valuenow', l.hue);
    wheel.setAttribute('aria-valuetext', l.hue + ' degrés');
    var R = wheel.offsetWidth / 2 || 44, ring = 17;
    var rad = l.hue * Math.PI / 180, kr = R - ring / 2;
    knob.style.left = (R + Math.cos(rad) * kr) + 'px';
    knob.style.top = (R + Math.sin(rad) * kr) + 'px';
    knob.style.background = hc;
    wheelPrev.style.background = tintCss(l);
    presetBtns.forEach(function (b) { b.setAttribute('aria-pressed', presetActive(b._p, s) ? 'true' : 'false'); });

    // Cadrage
    angleSec.hidden = ANGLES.length < 2;
    if (ANGLES.length > 1) gAngle.render(ANGLES.map(function (x) { return { id: x.id, label: x.label }; }), a, function (id) { cur().angle = id; change(); });
    aspSeg.set(s.aspect);
    var zp = Math.round(s.zoom * 100);
    if (+zoomIn.value !== zp) zoomIn.value = zp;
    zoomVal.textContent = (Math.round(s.zoom * 100) / 100).toFixed(2).replace('.', ',') + '×';
    zMinus.disabled = s.zoom <= 1.001; zPlus.disabled = s.zoom >= 2.999;
    var fchg = av && framingChanged(s);
    paneReset.disabled = !fchg;
    stageReset.hidden = !fchg;
    root.classList.toggle('is-framed', !!fchg);
    root.classList.toggle('is-zoomed', av && s.zoom > 1.001);
    gesture.hidden = !(av && foldOpen('framing') && !fchg);
    specEl.hidden = !gesture.hidden;

    // Durée
    gTime.render(CAT.times.map(function (t) {
      var p = priceFor(state.session, t.hours);
      return { id: String(t.hours), label: t.label, detail: t.detail, price: p == null ? '' : money(p) };
    }), String(state.hours),
      function (id) { setHours(+id, true); });
    timeSeg.set(state.hours);
    if (currentStep === 'time') { bookRecap.innerHTML = ''; bookRecap.appendChild(plateauBlock(false)); }
    var known = CAT.times.some(function (t) { return t.hours === state.hours; });
    timeNote.hidden = known;
    timeNote.textContent = known ? '' : 'Durée choisie lors de la réservation : ' + state.hours + ' h.';
    var extra = state.setups.length - 1;
    setupNote.hidden = !extra;
    setupNote.textContent = extra ? state.setups.length + ' décors prévus : les changements de décor se font pendant votre temps de réservation, sans supplément.' : '';

    // Pied
    var vi = vs.indexOf(currentStep), last = vi === vs.length - 1;
    backBtn.disabled = vi === 0;
    nextLbl.textContent = last ? 'Récapitulatif et réservation' : 'Continuer · ' + byId(CAT.steps, vs[vi + 1]).tab;
    nextBtn.classList.toggle('is-final', last);
    footSummaryTxt.textContent = [durationLabel(state.hours)].concat(av && state.setups.length > 1 ? [state.setups.length + ' décors'] : [])
      .concat([priceText()]).join(' · ');
    bookNow.hidden = last;
    renderSpec(s);

    renderStrip();
    keepInView(tabsEl, tabs[currentStep]);
    furnGroups.forEach(function (g) { keepInView(g.opt.el, g.opt.el.querySelector('[aria-pressed="true"]')); });

    // Aperçu
    var v = visualFor(s);
    pending.hidden = !v.missing;
    var es = eff(s);
    pendingTxt.textContent = wallLabel(es.wall) + ' · ' + furnitureLabel(es);
    var desc = av ? wallLabel(s.wall) + ', ' + furnitureLabel(s) + ', ' + byId(CAT.angles, a).label + ', ' + aspect : 'Configuration standard';
    stage.setAttribute('aria-label', 'Aperçu du studio : ' + desc);
    if (live.textContent !== desc) live.textContent = desc;
    scrollHint();
  }

  /* ══════════════ Lien avec le formulaire de réservation ══════════════ */
  function describeLight(f, l) {
    if (!l.on) return f.short + ' éteint';
    var t = f.short + ' ' + l.intensity + ' %';
    t += l.saturation > 0 ? ', teinte ' + l.hue + '°, saturation ' + l.saturation + ' %' : ', ' + l.kelvin + ' K';
    return t;
  }
  function describeAudio(s) {
    var n = s.mics, p = s.phones;
    var mics = micPlan(s).map(function (q) {
      return byId(AUD.mics.models, q.m).label + ' sur ' + standText(byId(AUD.stands, q.st)) + ', à ' + (q.side === 'L' ? 'gauche' : 'droite');
    });
    return (n ? micsText(n) + ' : ' + mics.join(' ; ') : micsText(0)) +
      ' · ' + (p ? p + ' casque' + (p > 1 ? 's' : '') + ' (' + mixLabel(AUD.phones, autoMix(AUD.phones, p)) + ')' : 'sans casque');
  }
  // Récapitulatif structuré : lignes générales + une entrée par décor
  // Tarifs : source unique tarifs.js (aucun supplément selon le décor ou le nombre de décors)
  function money(n) { return TARIFS && TARIFS.format ? TARIFS.format(n) : fmt(n) + ' DH'; }
  function priceFor(session, hours) { return TARIFS && TARIFS.prix ? TARIFS.prix(session, hours) : null; }
  function priceTotal() { return priceFor(state.session, state.hours); }
  function priceText() { var t = priceTotal(); return t == null ? 'Communiqué avec la confirmation' : money(t); }
  function durationLabel(hours) {
    if (TARIFS && TARIFS.libelle) return TARIFS.libelle(hours);
    var d = TARIFS && (TARIFS.durees || []).filter(function (x) { return x.heures === hours; })[0];
    return d ? d.label : hours + ' h';
  }
  function sessionLabel() { return durationLabel(state.hours); }
  function formuleText() { return sessionLabel(); }

  // Récapitulatif structuré : lignes générales + une entrée par décor
  function recap(display) {
    var av = isAV(), g = [], cam = byId(CAT.cameras, state.camera);
    g.push(['Durée', durationLabel(state.hours)]);
    if (av) {
      g.push(['Caméra', cam.label]);
      if (cam.card) g.push(['Carte microSD', byId(CAT.cameraCard, state.cameraCard).label]);
    }
    var setups;
    if (!av) {
      setups = [{ title: 'Configuration standard', main: '', rows: [['Audio', describeAudio(cur())]] }];
    } else {
      setups = state.setups.map(function (s, i) {
        var rows = [['Audio', describeAudio(s)]];
        rows.push(['Éclairage', display ? lightSummary(s) : FIX.map(function (f) { return describeLight(f, s.lights[f.id]); }).join(' · ')]);
        rows.push(['Cadrage', byId(CAT.angles, angleOf(s)).label + ', ' + s.aspect + (s.zoom > 1.001 ? ', zoom ' + s.zoom.toFixed(2).replace('.', ',') + '×' : '')]);
        if (decorText(s)) rows.push(['Décoration', decorText(s)]);
        if (!display && placementText(s)) rows.push(['Placement', placementText(s)]); // pour l'équipe seulement
        return { title: state.setups.length === 1 ? 'Décor' : 'Décor ' + pad(i + 1), main: wallLabel(s.wall) + ' · ' + furnitureLabel(s) + addedLabel(s), rows: rows };
      });
    }
    return { global: g, setups: setups, extra: av ? state.setups.length - 1 : 0 };
  }
  // Wall Simulator : meubles ajoutés et déplacements (en cm depuis la place photographiée), pour le plan et l'administration
  function addedLabel(s) {
    if (!baseLayersOf(s)) return '';
    return (s.extra || []).map(function (e) { var it = catItem((LAY[e.layer] || {}).item); return it ? ' + ' + it.label : ''; }).join('');
  }
  function cmText(dx, dz) {
    var a = [];
    if (Math.abs(dx) >= 1) a.push(Math.round(Math.abs(dx)) + ' cm à ' + (dx < 0 ? 'gauche' : 'droite'));
    if (Math.abs(dz) >= 1) a.push(Math.round(Math.abs(dz)) + ' cm ' + (dz > 0 ? 'en avant' : 'en arrière'));
    return a.join(', ');
  }
  function placementText(s) {
    var out = [], ls = baseLayersOf(s);
    (pieceList(s) || []).forEach(function (p) {
      var L = LAY[p.layer] || {}, it = catItem(L.item), t = cmText(p.dx, p.dz);
      if (L.chair && ls.indexOf('table') >= 0) return; // les chaises suivent le bureau
      if (it && (t || p.extra != null)) out.push(it.label + (p.extra != null ? ' (ajouté)' : '') + (t ? ' : ' + t : ''));
    });
    (s.decor || []).forEach(function (o) { var t = cmText(o.dx || 0, o.dz || 0); if (t) out.push(decorDef(o.id).label + ' : ' + t); });
    (s.micCfg || []).slice(0, s.mics).forEach(function (c, i) {
      if (!c || !(c.ox || c.oz || c.dh)) return;
      out.push('Micro ' + (i + 1) + ' : ' + [cmText(c.ox || 0, c.oz || 0), c.dh ? 'hauteur ' + (c.dh > 0 ? '+' : '−') + Math.abs(Math.round(c.dh)) + ' cm' : ''].filter(Boolean).join(', '));
    });
    return out.join(' ; ');
  }
  function spaceRecap(display) {
    var sp = state.space, s = cur(), n = s.mics, p = s.phones, rows = sp.rows.slice();
    if (!display && sp.warnings.length) rows.push(['À vérifier', sp.warnings.join(' ; ')]); // pour l'équipe seulement
    rows.push(['Audio', micsText(n) + (n ? ' (' + mixLabel(AUD.mics, mixOf(micModels(s))) + ')' : '') + ' · ' +
      (p ? p + ' casque' + (p > 1 ? 's' : '') + ' (' + mixLabel(AUD.phones, autoMix(AUD.phones, p)) + ')' : 'sans casque')]);
    return { title: 'Décor', main: wallLabel(sp.wall) + ' · Space Simulator (aménagement personnalisé)', rows: rows };
  }
  function extraSetupText(n) {
    return n + ' changement' + (n > 1 ? 's' : '') + ' de décor pendant la session · sans supplément';
  }
  function describe() {
    var r = recap(), out = r.global.map(function (x) { return x[0] + ' : ' + x[1]; });
    out.splice(1, 0, 'Total : ' + priceText());
    r.setups.forEach(function (s) {
      out.push(s.title + (s.main ? ' : ' + s.main : '') + ' — ' + s.rows.map(function (x) { return x[0] + ' : ' + x[1]; }).join(' ; '));
    });
    if (r.extra) out.push('Décors : ' + extraSetupText(r.extra));
    return out;
  }
  function updateBooking() {
    var field = $('bkHiddenConfig');
    if (field) field.value = (state.touched ? '' : '[réglages par défaut] ') + describe().join('\n');
    var f = $('bkHiddenFormule'); if (f) f.value = formuleText();
    var du = $('bkHiddenDuree'); if (du) du.value = durationLabel(state.hours);
    var tf = $('bkHiddenTarif'); if (tf) tf.value = priceText();
    var hrs = $('bkHiddenHeures'); if (hrs) hrs.value = 'Sans objet (durée : ' + durationLabel(state.hours) + ')';
    renderBookingPlateau();
  }

  /* Le formulaire de réservation devient la suite directe du configurateur :
     étape 1 = le plateau composé (plus d'anciennes formules ni de prix),
     étape 2 = date et créneau (la durée est déjà choisie). */
  var bk = { ready: false };
  function row(k, v, cls) { return h('div', { class: 'rcfg-bk-row' + (cls ? ' ' + cls : '') }, [h('span', { text: k }), h('span', { text: v })]); }
  function plateauBlock(withEdit) {
    var r = recap(true);
    var blk = h('div', { class: 'rcfg-bk' }, [
      h('div', { class: 'rcfg-bk-head' }, [
        h('span', { text: 'Votre session' }),
        withEdit ? h('button', { type: 'button', class: 'rcfg-bk-edit', text: 'Modifier', onclick: function () { editFromBooking(); } }) : null
      ])
    ]);
    r.global.forEach(function (x) { blk.appendChild(row(x[0], x[1])); });
    r.setups.forEach(function (s) {
      blk.appendChild(h('div', { class: 'rcfg-bk-setup' }, [row(s.title, s.main || '', 'strong')]
        .concat(s.rows.map(function (x) { return row(x[0], x[1], 'sub'); }))));
    });
    if (r.extra) blk.appendChild(row('Décors', extraSetupText(r.extra)));
    blk.appendChild(row('Total', priceText(), 'price'));
    return blk;
  }
  function renderBookingPlateau() {
    if (!bk || !bk.ready) return;
    bk.plateau.innerHTML = ''; bk.plateau.appendChild(plateauBlock(false));
    if (bk.hours) bk.hours.value = String(state.hours);
    bk.duration.textContent = priceText();
  }
  function setupBookingForm() {
    var step1 = $('bkStep1'), step2 = $('bkStep2');
    if (!step1 || !step2) return;
    var label = document.querySelector('.bk-progress-step[data-step="1"] .bk-progress-label');
    if (label) label.textContent = 'Session';
    // Étape 1 : récapitulatif du plateau à la place des anciennes formules
    [].forEach.call(step1.children, function (el) { el.style.display = 'none'; });
    bk.plateau = h('div', { class: 'rcfg-bk-plateau' });
    step1.insertBefore(h('div', { class: 'rcfg-bk-step' }, [
      h('div', { class: 'bk-eye', text: 'Étape 1' }),
      h('h2', { text: 'Votre session.' }),
      h('p', { class: 'bk-sub', text: 'Votre durée et votre configuration.' }),
      bk.plateau,
      h('div', { class: 'bk-btn-row' }, [
        h('button', { type: 'button', class: 'bk-btn-back', text: '← Modifier ma configuration', onclick: function () { editFromBooking(); } }),
        h('button', { type: 'button', class: 'bk-btn-next', text: 'Choisir une date →', onclick: function () { window.bkGoToStep(2); } })
      ])
    ]), step1.firstChild);
    // Étape 2 : la durée est déjà choisie, plus de sélecteur d'heures supplémentaires
    var sel = $('bkDuree'), field = sel && sel.closest('.bk-field');
    if (field) field.style.display = 'none';
    // Étape 2 : durée modifiable ici aussi ; les créneaux et le total suivent aussitôt
    bk.duration = h('span', { class: 'rcfg-bk-total' });
    bk.hours = h('select', { id: 'rcfgBkHours', 'aria-label': 'Durée', onchange: function () { setHours(+bk.hours.value); } },
      CAT.times.map(function (t) { return h('option', { value: String(t.hours), text: t.label }); }));
    var grid = $('bkTimeGrid');
    if (grid) grid.parentNode.insertBefore(h('div', { class: 'rcfg-bk-duration' }, [
      h('label', { class: 'rcfg-bk-duration-k', for: 'rcfgBkHours', text: 'Durée' }), bk.hours, bk.duration
    ]), grid);
    bk.ready = true;
    renderBookingPlateau();
  }
  setupBookingForm();

  if (typeof window.openBooking === 'function') {
    var originalOpen = window.openBooking;
    // Les anciennes formules ne sont plus proposées : quel que soit le bouton,
    // la réservation part du plateau composé.
    window.openBooking = function () {
      var r = originalOpen.call(this);
      updateBooking();
      return r;
    };
  }
  window.bkValidateStep1 = function () { window.bkGoToStep(2); };
  if (typeof window.bkValidateStep2 === 'function') {
    var originalStep2 = window.bkValidateStep2;
    window.bkValidateStep2 = function () { var r = originalStep2.apply(this, arguments); updateBooking(); return r; };
  }
  // 2026-12-31 → « jeudi 31 décembre 2026 »
  function dateFr(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return iso || '';
    try { return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return iso; }
  }
  window.bkComputeTotal = function () {
    var t = priceTotal() || 0;
    return { basePrice: t, extraHours: 0, extraCost: 0, total: t };
  };
  window.bkUpdateSummary = function () {
    updateBooking();
    var box = $('bkSummary'); if (!box) return;
    var time = document.querySelector('.bk-time-slot.selected');
    box.innerHTML = '';
    var v = function (id) { return (($(id) || {}).value || '').trim(); };
    [['Date', dateFr(v('bkDate'))], ['Créneau', time ? time.dataset.time : ''], ['Nom', v('bkFullName')], ['Email', v('bkEmail')],
     ['Téléphone', v('bkPhone')], ['Organisation', v('bkOrg')], ['Informations complémentaires', v('bkNotes')]]
      .filter(function (x, i) { return i < 4 || x[1]; })
      .forEach(function (x) { box.appendChild(h('div', { class: 'bk-summary-row' }, [h('span', { text: x[0] }), h('span', { text: x[1] })])); });
    box.appendChild(plateauBlock(true));
  };
  if (typeof window.bkGoToStep === 'function') {
    var originalGo = window.bkGoToStep;
    window.bkGoToStep = function (n) {
      var r = originalGo.apply(this, arguments);
      if (n === 5) {
        var c = $('bkConfirmBox'), time = document.querySelector('.bk-time-slot.selected');
        if (c) {
          c.innerHTML = '';
          [['Référence', window.__bkRef ? '#' + window.__bkRef : ''],
           ['Date', dateFr(($('bkDate') || {}).value || '') + (time ? ' à ' + time.dataset.time : '')],
           ['Durée', durationLabel(state.hours)],
           ['Décors', isAV() && state.setups.length > 1 ? state.setups.length + ' décors' : ''], ['Total', priceText()]]
            .filter(function (x) { return x[1]; })
            .forEach(function (x) { c.appendChild(h('div', { class: 'bk-summary-row' }, [h('span', { text: x[0] }), h('span', { text: x[1] })])); });
        }
      }
      if (n === 2) refreshSlots();
      return r;
    };
  }
  // Créneaux déjà demandés ou confirmés : grisés pour la durée choisie
  var slotsReq = 0;
  function refreshSlots() {
    var dateEl = $('bkDate'), slots = [].slice.call(document.querySelectorAll('.bk-time-slot'));
    var date = dateEl && dateEl.value, id = ++slotsReq;
    slots.forEach(function (el) { el.classList.remove('is-busy'); el.removeAttribute('aria-disabled'); });
    if (!date) return;
    fetch('/.netlify/functions/creneaux?date=' + encodeURIComponent(date), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.busy || id !== slotsReq) return;
        var m = function (t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; };
        slots.forEach(function (el) {
          var a0 = m(el.dataset.time), a1 = a0 + state.hours * 60;
          var busy = d.busy.some(function (b) { var b0 = m(b.time), b1 = b0 + b.hours * 60; return a0 < b1 && b0 < a1; });
          el.classList.toggle('is-busy', busy);
          if (busy) { el.setAttribute('aria-disabled', 'true'); el.classList.remove('selected'); }
        });
      })
      .catch(function () {});
  }
  var dateField = $('bkDate');
  if (dateField) { dateField.addEventListener('change', refreshSlots); dateField.min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function editFromBooking(stepId) {
    if (typeof window.closeBooking === 'function') window.closeBooking();
    if (stepId) go(stepId);
    var y = host.getBoundingClientRect().top + window.pageYOffset - 80;
    window.scrollTo({ top: Math.max(0, y), behavior: REDUCED ? 'auto' : 'smooth' });
  }

  /* ══════════════ Dessin ══════════════ */
  var renderer = null;
  try { renderer = createGL(canvas); } catch (e) { renderer = null; }
  if (!renderer) renderer = create2D(canvas);
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', function () { if (renderer.restore) { renderer.restore(); current.key = null; scheduleRender(); } });
  var fctx = fade.getContext('2d');

  var current = { key: null, width: 0, imgs: null };
  var loadToken = 0;
  function frameSize() { return { w: frame.clientWidth || 1, h: frame.clientHeight || 1 }; }
  function imgAspect() { var b = current.imgs && current.imgs.base; return b ? (b.naturalWidth || b.width) / (b.naturalHeight || b.height) : 16 / 9; }
  // Fenêtre visible dans la photo (jamais au-delà de ses bords)
  function viewFor(s) {
    var fs = frameSize(), fa = fs.w / fs.h, ia = imgAspect(), w = 1, hh = 1;
    if (fa < ia) w = fa / ia; else hh = ia / fa;
    var av = isAV(), z = av ? s.zoom : 1;
    w /= z; hh /= z;
    var cx = clamp(av ? s.cx : 0.5, w / 2, 1 - w / 2), cy = clamp(av ? s.cy : 0.5, hh / 2, 1 - hh / 2);
    if (av) { s.cx = cx; s.cy = cy; }
    return { cx: cx, cy: cy, w: w, h: hh };
  }
  function pannable() { var v = viewFor(cur()); return v.w < 0.999 || v.h < 0.999; }
  function neededWidth() {
    var fs = frameSize(), dpr = Math.min(window.devicePixelRatio || 1, 2), s = cur();
    var fa = fs.w / fs.h, frac = Math.min(1, fa / (16 / 9)) / (isAV() ? s.zoom : 1);
    return fs.w * dpr / frac;
  }
  function targetSize() {
    var fs = frameSize(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    return { w: Math.round(fs.w * dpr), h: Math.round(fs.h * dpr) };
  }
  // Fondu enchaîné entre deux visuels (aucun écran noir entre deux configurations)
  function crossfade() {
    if (REDUCED || !current.imgs) return;
    var t = targetSize();
    if (canvas.width !== t.w || canvas.height !== t.h) return;
    if (fade.width !== canvas.width || fade.height !== canvas.height) { fade.width = canvas.width; fade.height = canvas.height; }
    try { fctx.drawImage(canvas, 0, 0); } catch (e) { return; }
    fade.style.transition = 'none'; fade.style.opacity = '1';
    void fade.offsetWidth;
    fade.style.transition = 'opacity 0.34s ease'; fade.style.opacity = '0';
  }
  function swap(key, width, imgs) {
    if (current.key && current.key !== key) crossfade();
    current = { key: key, width: width, imgs: imgs };
  }
  // Décor recomposé : fond vide du mur, rideau éventuel, puis chaque meuble à sa position (du fond vers l'avant)
  function ensurePosed(s, v) {
    var ang = angleOf(s), F = floorOf(v), vm = CAT.photos[ang + '/' + s.wall + '/vide'] || {}, width = 1600;
    var ps = pieceList(s), sig = 'pose:' + ang + '/' + s.wall + ':' + ps.map(function (p) { return p.layer + '@' + p.dx.toFixed(1) + ',' + p.dz.toFixed(1); }).join(';');
    if (current.key === sig) return Promise.resolve();
    var tok = ++loadToken, fixed = (vm.layers || []).filter(function (id) { return !isPiece(id); });
    var jobs = [vm.src ? loadOne(CAT.imageBase + vm.src) : loadImage(CAT.imageBase + (vm.base || ang + '/grey__vide') + '-' + width),
      vm.matte ? loadOne(CAT.imageBase + vm.matte).catch(function () { return null; }) : Promise.resolve(null),
      !vm.src && CAT.curtainMask ? loadOne(CAT.imageBase + ang + '/' + CAT.curtainMask + '-' + width + '.png').catch(function () { return null; }) : Promise.resolve(null)];
    fixed.forEach(function (id) { jobs = jobs.concat(layerJobs(ang, id, width)); });
    var uniq = []; ps.forEach(function (p) { if (uniq.indexOf(p.layer) < 0) uniq.push(p.layer); });
    uniq.forEach(function (id) { jobs = jobs.concat(layerJobs(ang, id, width)); });
    return Promise.all(jobs).then(function (r) {
      if (tok !== loadToken) return;
      var bg = r[0], W = bg.naturalWidth || bg.width, H = bg.naturalHeight || bg.height, at = 3, fx = [], lay = {};
      fixed.forEach(function (id) { var a = r[at++], b = r[at++]; fx.push(isMasked(id) ? { layer: a, mask: b } : { layer: a, add: b }); });
      uniq.forEach(function (id) { lay[id] = { layer: r[at++], add: r[at++] }; });
      // White Wall : cadre propre (1672 × 940), les calques du fond gris y sont posés à leur place
      var geo = piecesGeo(ps, F, lay, frameOf(vm, W), W, H);
      // meuble ajouté qui en chevaucherait un autre (mobilier principal changé) : il se décale vers la place libre la plus proche
      geo = geo.map(function (g) {
        if (!g.pc.main) return g;
        var others = geo.filter(function (o) { return o !== g && o.pc.main; });
        if (poseOK(others, g, F, W, H)) return g;
        var out = g;
        [0.75, 0.5, 0.25, 0].some(function (k) {
          var g2 = pieceGeo(F, { key: g.key, layer: g.layer, dx: g.pc.dx * k, dz: g.pc.dz * k, main: true }, g.im.layer, g.frame, W, H);
          if (!g2) return false; g2.im = g.im; g2.frame = g.frame; g2.F = F;
          if (k === 0 || poseOK(others, g2, F, W, H)) { out = g2; return true; }
        });
        return out;
      });
      var moved = false, drop = [];
      geo.forEach(function (g) {
        var e = g.pc.extra != null && s.extra[g.pc.extra], others = geo.filter(function (o) { return o !== g; });
        if (!e || poseOK(others, g, F, W, H)) return;
        var tries = [], k;
        for (k = 1; k <= 10; k++) tries.push([-k * 25, 0], [k * 25, 0]);
        for (k = 1; k <= 10; k++) tries.push([-k * 25, 40], [k * 25, 40]);
        tries.some(function (t) {
          var g2 = pieceGeo(F, { key: g.key, layer: g.layer, dx: e.dx + t[0], dz: e.dz + t[1], extra: g.pc.extra }, g.im.layer, g.frame, W, H);
          if (!g2 || !poseOK(others, g2, F, W, H)) return false;
          e.dx = Math.round((e.dx + t[0]) * 10) / 10; e.dz = Math.round((e.dz + t[1]) * 10) / 10; moved = true; return true;
        }) || sideBySide(s, others, g, F, W, H) && (moved = true) || drop.push(g.pc.extra);
      });
      if (moved) {
        ps = pieceList(s); geo = piecesGeo(ps, F, lay, frameOf(vm, W), W, H); saveNow();
        sig = 'pose:' + ang + '/' + s.wall + ':' + ps.map(function (p) { return p.layer + '@' + p.dx.toFixed(1) + ',' + p.dz.toFixed(1); }).join(';');
      }
      // aucune place à côté de ce mobilier : le meuble ajouté reste choisi mais n'est pas dessiné (jamais retiré sans accord)
      geo = geo.filter(function (g) { return drop.indexOf(g.pc.extra) < 0; });
      hiddenNote = drop.map(function (i) { var it = catItem((LAY[s.extra[i].layer] || {}).item); return (it ? it.label : 'Meuble') + ' : pas assez de place à côté de ce mobilier.'; }).join(' ');
      addPieceNote.textContent = hiddenNote;
      var c = document.createElement('canvas'), m = document.createElement('canvas'); c.width = m.width = W; c.height = m.height = H;
      var g = c.getContext('2d'), mg = m.getContext('2d');
      mg.fillStyle = '#000'; mg.fillRect(0, 0, W, H);
      if (r[1]) mg.drawImage(r[1], 0, 0, W, H);
      if (r[2]) paintMatte(mg, r[2], '#f00', W, H);
      g.drawImage(bg, 0, 0, W, H);
      fx.forEach(function (p) {
        if (p.mask) {
          var t = document.createElement('canvas'); t.width = W; t.height = H;
          var tg = t.getContext('2d'); tg.drawImage(p.mask, 0, 0, W, H); tg.globalCompositeOperation = 'source-in'; tg.drawImage(p.layer, 0, 0, W, H);
          g.drawImage(t, 0, 0);
        } else g.drawImage(p.layer, 0, 0, W, H);
      });
      drawOrder(geo).forEach(function (G) {
        var t = G.t;
        g.drawImage(G.im.layer, t.left, t.top, t.w, t.h);
        if (G.im.add) { g.globalCompositeOperation = 'lighter'; g.drawImage(G.im.add, t.left, t.top, t.w, t.h); g.globalCompositeOperation = 'source-over'; }
        var q = document.createElement('canvas'); q.width = W; q.height = H;
        var qg = q.getContext('2d'); qg.drawImage(G.im.layer, t.left, t.top, t.w, t.h);
        qg.globalCompositeOperation = 'source-in'; qg.fillStyle = '#0f0'; qg.fillRect(0, 0, W, H);
        mg.globalCompositeOperation = 'lighter'; mg.drawImage(q, 0, 0); mg.globalCompositeOperation = 'source-over';
      });
      swap(sig, Infinity, { base: c, matte: m, pieces: geo, F: F, W: W, H: H });
    }).catch(function () {
      if (tok !== loadToken) return;
      s.pose = {}; s.extra = []; // calque indisponible : retour au décor photographié, sans incohérence
      toast('Déplacement indisponible pour ce décor : visuel d’origine conservé.');
      current.key = null; scheduleRender();
    });
  }
  function frameOf(vm, W) { return vm && vm.src ? { s: W / 1672, ox: 35 * W / 1672, oy: 16 * W / 1672 } : { s: W / 1600, ox: 0, oy: 0 }; }
  function piecesGeo(ps, F, lay, frame, W, H) {
    return ps.map(function (p) { var g = lay[p.layer] && pieceGeo(F, p, lay[p.layer].layer, frame, W, H); if (g) { g.im = lay[p.layer]; g.frame = frame; g.F = F; } return g; }).filter(Boolean);
  }
  // ordre de dessin : celui de la photo pour le décor choisi ; une pièce ajoutée se place selon sa profondeur
  function drawOrder(geo) {
    var main = geo.filter(function (g) { return g.pc.main; }), out = main.slice();
    geo.filter(function (g) { return !g.pc.main; }).sort(function (a, b) { return a.fy - b.fy; }).forEach(function (x) {
      var i = 0; while (i < out.length && out[i].fy <= x.fy) i++;
      out.splice(i, 0, x);
    });
    return out;
  }
  // Décor photographié (positions d'origine) : emprise de chaque meuble, pour le sélectionner dans l'aperçu
  function attachPieces(imgs, s, v) {
    var ps = pieceList(s), F = floorOf(v); if (!ps || !ps.length || !F || !imgs || !imgs.base) return;
    var ang = angleOf(s), vm = CAT.photos[ang + '/' + s.wall + '/vide'], W = imgs.base.naturalWidth || imgs.base.width, H = imgs.base.naturalHeight || imgs.base.height;
    var jobs = []; ps.forEach(function (p) { jobs = jobs.concat(layerJobs(ang, p.layer, 1600)); });
    Promise.all(jobs).then(function (r) {
      var lay = {}; ps.forEach(function (p, i) { lay[p.layer] = { layer: r[i * 2], add: r[i * 2 + 1] }; });
      imgs.pieces = piecesGeo(ps, F, lay, frameOf(vm, W), W, H); imgs.F = F; imgs.W = W; imgs.H = H;
      scheduleRender();
    }, function () {});
  }
  function ensureImages() {
    var s = cur(), v = visualFor(s);
    if (v.file && poseActive(s) && s.wall !== 'white') return ensurePosed(s, v); // White Wall : photographies d'origine, jamais recomposées
    hiddenNote = '';
    if (!v.file) { if (current.key !== 'ph:' + s.wall) swap('ph:' + s.wall, 0, { base: placeholder(s.wall) }); return Promise.resolve(); }
    if (v.meta && v.meta.src) {
      // photo complète fournie : affichée à sa taille d'origine ; son masque d'éclairage
      // (rouge = mur, vert = mobilier) guide le tube RGB et les ombres comme pour les calques
      if (current.key === v.meta.src) return Promise.resolve();
      var tk = ++loadToken;
      return Promise.all([loadOne(CAT.imageBase + v.meta.src),
        v.meta.matte ? loadOne(CAT.imageBase + v.meta.matte).catch(function () { return null; }) : Promise.resolve(null)])
        .then(function (r) { if (tk === loadToken) { swap(v.meta.src, Infinity, { base: r[0], matte: r[1] }); attachPieces(current.imgs, s, v); } },
          function () { if (tk !== loadToken) return; swap('ph:' + s.wall, 0, { base: placeholder(s.wall) }); pending.hidden = false; });
    }
    var width = pickWidth(neededWidth()), passes = !!(v.meta && v.meta.passes);
    var key = v.file + (passes ? '+passes' : '');
    if (current.key === key && current.width >= width) return Promise.resolve();
    var stem = CAT.imageBase + v.file, tok = ++loadToken;
    if (v.meta && v.meta.layers && !passes) {
      var ang = v.file.split('/')[0], jobs0 = [loadImage(CAT.imageBase + (v.meta.base || v.file.replace(/__[^\/]*$/, '__vide')) + '-' + width)];
      v.meta.layers.forEach(function (id) { jobs0 = jobs0.concat(layerJobs(ang, id, width)); });
      jobs0.push(CAT.curtainMask ? loadOne(CAT.imageBase + ang + '/' + CAT.curtainMask + '-' + width + '.png').catch(function () { return null; }) : Promise.resolve(null));
      return Promise.all(jobs0).then(function (r) {
        if (tok !== loadToken) return;
        var parts = v.meta.layers.map(function (id, i) {
          var a = r[1 + i * 2], b = r[2 + i * 2];
          return isMasked(id) ? { layer: a, mask: b } : { layer: a, add: b };
        });
        var cp = composeLayers(key + '@' + width, r[0], parts, r[r.length - 1]);
        swap(key, width, { base: cp.base, matte: cp.matte }); attachPieces(current.imgs, s, v);
      }, function () {
        // calque indisponible : visuel aplati équivalent
        return loadImage(stem + '-' + width).then(function (im) { if (tok === loadToken) swap(key, width, { base: im }); });
      }).catch(function () {
        if (tok !== loadToken) return;
        swap('ph:' + s.wall, 0, { base: placeholder(s.wall) });
        pending.hidden = false;
      });
    }
    var jobs = passes
      ? [loadImage(stem + '__off-' + width), loadImage(stem + '__L-' + width), loadImage(stem + '__R-' + width)]
      : [loadImage(stem + '-' + width)];
    return Promise.all(jobs).then(function (r) {
      if (tok !== loadToken) return;
      swap(key, width, { base: r[0], passL: r[1] || null, passR: r[2] || null });
    }, function () {
      if (tok !== loadToken) return;
      swap('ph:' + s.wall, 0, { base: placeholder(s.wall) });
      pending.hidden = false;
    });
  }
  function sizeCanvas() {
    var t = targetSize();
    if (canvas.width !== t.w || canvas.height !== t.h) { canvas.width = t.w; canvas.height = t.h; }
  }
  function draw() {
    if (!current.imgs) return;
    sizeCanvas();
    var s = cur(), av = isAV();
    var geo = LIGHTS.geometry[angleOf(s)] || LIGHTS.geometry.face;
    var refPower = current.imgs.passL ? 1 : REF.intensity / 100;
    var refVec = REF.on ? [refPower, refPower, refPower] : [0, 0, 0];
    var refCol = lightVec(refLight()), v = viewFor(s);
    root.classList.toggle('is-pannable', av && (v.w < 0.999 || v.h < 0.999));
    // Audio Only : pas d'éclairage vidéo, la photo est montrée telle quelle
    var col = av ? { L: lightVec(s.lights.L), R: lightVec(s.lights.R) } : { L: refCol, R: refCol };
    col.T = [0, 0, 0];
    if (av) TUBES.forEach(function (f) { var t = lightVec(s.lights[f.id]), k = f.power == null ? 1 : f.power; col.T = col.T.map(function (x, i) { return x + t[i] * k; }); });
    var amb = LIGHTS.ambient, TB = LIGHTS.tube || {}, SH = LIGHTS.shadows || {};
    var im = withDecor(current.imgs, s), lamps = lampLights();
    renderer.draw({
      lamps: lamps,
      base: im.base, passL: im.passL, passR: im.passR,
      view: v, on: !av || anyLightOn(s) || lamps.n > 0,
      // lumière renvoyée par la pièce : celle des deux Amaran, plus un faible rebond du tube
      amb: { C: [0, 1, 2].map(function (i) { return amb * (col.L[i] + col.R[i]) / 2 + (TB.bounce || 0) * col.T[i]; }), R: refVec.map(function (x) { return amb * x; }) },
      col: col, ref: { L: refVec, R: refVec }, geo: geo, matte: im.matte || null,
      tube: { hem: TB.hem || 0.82, rise: TB.rise || 0.2, width: TB.width || 0.45, floor: TB.floor || 0.03, sheen: (TB.sheen || {})[s.wall] || 0 },
      // Audio Only : photo telle quelle, sans ombres simulées
      shadow: { L: SH.L || { dx: 0.04, dy: 0.008 }, R: SH.R || { dx: -0.04, dy: 0.008 }, soft: SH.soft || 0.006, strength: av ? (SH.strength || 0) : 0 }
    });
    drawDecorFx(v);
    if (sel) { if (!selObj() || ctxBar.hidden) renderCtx(); else placeSel(); }
    snapThumb(s);
    if (!toastTimer) drawTag();
  }
  // Fiche du plateau : les éléments modifiés s'allument brièvement
  var specPrev = {};
  function lightSummary(s) {
    if (!anyLightOn(s)) return 'Lumières éteintes';
    var p = (LIGHTS.presets || []).filter(function (x) { return presetActive(x, s); })[0];
    var tubes = TUBES.filter(function (f) { return s.lights[f.id].on; }).map(function (f) { return ' + ' + f.short; }).join('');
    return (p ? 'Ambiance ' + p.label : 'Lumière sur mesure') + tubes;
  }
  function renderSpec(s) {
    var items = isAV() ? [['wall', wallLabel(s.wall)], ['furn', furnitureLabel(s)]] : [['furn', 'Configuration standard']];
    items = items.concat([['audio', micsText(s.mics) + (s.phones ? ' · ' + s.phones + ' casque' + (s.phones > 1 ? 's' : '') : '')]]);
    if (isAV()) {
      items.push(['light', lightSummary(s)]);
      if (s.aspect === '9:16') items.push(['fmt', 'Vertical 9:16']);
    }
    var key = state.active + ':' + state.session;
    var reset = specPrev._key !== key;
    specPrev._key = key;
    var sig = items.map(function (x) { return x[0]; }).join(',');
    if (specEl._sig !== sig) {
      specEl._sig = sig; specEl.innerHTML = ''; specEl._els = {};
      items.forEach(function (x) { specEl._els[x[0]] = specEl.appendChild(h('span', { class: 'rcfg-spec-i rcfg-spec-' + x[0] })); });
    }
    items.forEach(function (x) {
      var el = specEl._els[x[0]];
      if (el.textContent === x[1]) return;
      el.textContent = x[1];
      if (!reset && specPrev[x[0]] !== undefined) { el.classList.remove('is-new'); void el.offsetWidth; el.classList.add('is-new'); }
      specPrev[x[0]] = x[1];
    });
  }
  // Fait défiler horizontalement une rangée pour montrer l'élément choisi (sans bouger la page)
  function keepInView(row, el) {
    if (!el || row.scrollWidth <= row.clientWidth + 1 || !row.offsetParent) return;
    var l = el.offsetLeft - row.offsetLeft, r = l + el.offsetWidth, pad = 20;
    if (l - pad < row.scrollLeft) row.scrollLeft = Math.max(0, l - pad);
    else if (r + pad > row.scrollLeft + row.clientWidth) row.scrollLeft = r + pad - row.clientWidth;
  }
  function drawTag() {
    toastTimer = null;
    tag.innerHTML = '';
    if (renderer.kind === '2d' && isAV()) tag.appendChild(h('span', { class: 'rcfg-chip', text: 'Simulation lumière indisponible sur cet appareil' }));
  }
  function snapThumb(s) {
    var c = thumbSnaps.get(s);
    if (!c || !canvas.width) return;
    var g = c.getContext('2d'), W = c.width, H = c.height, cw = canvas.width, ch = canvas.height;
    var sc = cw >= ch ? Math.max(W / cw, H / ch) : Math.min(W / cw, H / ch);
    g.fillStyle = '#050505'; g.fillRect(0, 0, W, H);
    try { g.drawImage(canvas, (W - cw * sc) / 2, (H - ch * sc) / 2, cw * sc, ch * sc); c.classList.add('on'); } catch (e) {}
  }

  /* ══════════════ Cadrage : glisser, pincer, molette ══════════════ */
  var pts = {}, last = null;
  function ptList() { return Object.keys(pts).map(function (k) { return pts[k]; }); }
  function pinchDist() { var p = ptList(); return p.length < 2 ? 0 : Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }
  function pinchMid() { var p = ptList(); return { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 }; }
  // Les boutons posés sur l'aperçu ne doivent jamais déclencher le cadrage
  // (sinon la capture du pointeur leur vole le clic : c'était la cause du bug « Reset framing »)
  function onControl(e) { return !!(e.target && e.target.closest && e.target.closest('button, a, input')); }
  frame.addEventListener('pointerdown', function (e) {
    if (onControl(e) || !isAV()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    var n = ptList().length;
    if (e.pointerType === 'touch' && n < 2 && !pannable()) return; // laisse défiler la page
    try { frame.setPointerCapture(e.pointerId); } catch (err) {}
    last = { x: e.clientX, y: e.clientY, d: pinchDist() };
    root.classList.add('is-dragging');
  });
  frame.addEventListener('pointermove', function (e) {
    if (!pts[e.pointerId]) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (!last) return;
    if (ptList().length >= 2) {
      var d = pinchDist(), m = pinchMid();
      if (last.d > 0 && d > 0) zoomAt(cur().zoom * d / last.d, m.x, m.y);
      last.d = d;
      return;
    }
    var s = cur(), fs = frameSize(), v = viewFor(s);
    if (v.w >= 0.999 && v.h >= 0.999) { last.x = e.clientX; last.y = e.clientY; return; }
    s.cx -= (e.clientX - last.x) / fs.w * v.w;
    s.cy -= (e.clientY - last.y) / fs.h * v.h;
    last.x = e.clientX; last.y = e.clientY;
    change();
  });
  function endPtr(e) {
    delete pts[e.pointerId];
    var rest = ptList();
    if (!rest.length) { last = null; root.classList.remove('is-dragging'); }
    else if (last) { last.x = rest[0].x; last.y = rest[0].y; last.d = pinchDist(); }
  }
  frame.addEventListener('pointerup', endPtr);
  frame.addEventListener('pointercancel', endPtr);
  frame.addEventListener('lostpointercapture', function (e) { if (pts[e.pointerId]) endPtr(e); });
  frame.addEventListener('wheel', function (e) {
    if (!isAV() || onControl(e)) return;
    var pinch = e.ctrlKey || e.metaKey; // pincement sur pavé tactile
    if (!pinch && !foldOpen('framing')) return; // ailleurs, la molette fait défiler la page
    var s = cur(), dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    var z = s.zoom * Math.exp(-dy * (pinch ? 0.01 : 0.0018));
    if (!pinch && ((z < s.zoom && s.zoom <= 1.001) || (z > s.zoom && s.zoom >= 2.999))) return; // en butée : la page défile
    e.preventDefault();
    zoomAt(z, e.clientX, e.clientY);
  }, { passive: false });
  frame.addEventListener('dblclick', function (e) {
    if (onControl(e) || !isAV()) return;
    if (cur().zoom > 1.001) resetFraming(); else zoomAt(2, e.clientX, e.clientY);
  });

  // Fondu en bas du panneau tant qu'il reste du contenu à faire défiler
  var side = panel.parentNode;
  function scrollHint() { side.classList.toggle('can-scroll', body.scrollHeight - body.scrollTop - body.clientHeight > 4); }
  body.addEventListener('scroll', scrollHint, { passive: true });

  /* ══════════════ API (tests, intégrations) ══════════════ */
  // « Configurer mon espace » : amène le client au configurateur, durée éventuellement présélectionnée (carte tarif)
  function configure(hours) {
    if (CAT.times.some(function (t) { return t.hours === +hours; })) { if (state.hours !== +hours) setHours(+hours); go('setup'); }
    else if (hours === 'av') go('setup'); // ancien lien
    else go('session');
    var y = host.getBoundingClientRect().top + window.pageYOffset - (window.matchMedia('(max-width: 900px)').matches ? 0 : 24);
    window.scrollTo({ top: Math.max(0, y), behavior: REDUCED ? 'auto' : 'smooth' });
  }
  window.configureSpace = configure;
  window.RoomcastConfigurator = {
    bookingPayload: function () {
      var o = { session: state.session, hours: state.hours, recap: recap(false) };
      if (isAV() && state.space && !spaceStale()) o.layout = state.space.data; // plan complet, pour préparer l'espace
      return o;
    },
    refreshSlots: function () { refreshSlots(); },
    openSimulator: function () { openSim('site'); }, // accès libre depuis l'accueil, sans réservation
    configure: configure,
    state: function () { return JSON.parse(JSON.stringify(state)); },
    describe: describe,
    go: go,
    resetFraming: resetFraming
  };

  /* ══════════════ Démarrage ══════════════ */
  // Sur smartphone, l'aperçu s'épingle juste sous le menu du site
  function measureStick() {
    var nav = document.querySelector('.mobile-nav'), cs = nav && getComputedStyle(nav);
    var top = cs && cs.display !== 'none' && cs.position === 'sticky' ? nav.offsetHeight + (parseFloat(cs.top) || 0) : 0;
    root.style.setProperty('--rcfg-stick', top + 'px');
  }
  measureStick();
  window.addEventListener('resize', measureStick);
  if (window.ResizeObserver) new ResizeObserver(function () { scheduleRender(); }).observe(frame);
  else window.addEventListener('resize', scheduleRender);
  sync(); updateBooking(); scheduleRender();
  function pullStandalone() {
    var p = null; try { p = JSON.parse(localStorage.getItem('roomcast-space-handoff')); } catch (e) {}
    if (p && +p.t && !(state.space && state.space.t >= +p.t) && fromSim(p)) { state.space.t = +p.t; saveNow(); }
  }
  pullStandalone(); keepHandoff();
  window.addEventListener('storage', function (e) { if (e.key === 'roomcast-space-handoff') pullStandalone(); });
  if (/[?&]espace=1(&|$)/.test(location.search)) {
    var handoff = null;
    try { handoff = JSON.parse(localStorage.getItem('roomcast-space-handoff')); } catch (e) {}
    history.replaceState(null, '', location.pathname + location.hash);
    if (attachSpace(handoff)) setTimeout(book, 300);
  }

  // Préchargement discret des autres visuels de l'angle (changements instantanés)
  var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 1200); };
  idle(function () {
    var width = pickWidth(neededWidth()), a = angleOf(cur());
    Object.keys(CAT.photos).forEach(function (k) {
      var p = k.split('/');
      if (p[0] !== a) return;
      var stem = CAT.imageBase + photoFile(p[0], p[1], p[2]);
      if (CAT.photos[k].src) { loadOne(stem).catch(function () {}); return; }   // photo fournie : fichier unique
      if (CAT.photos[k].passes) ['__off-', '__L-', '__R-'].forEach(function (x) { loadImage(stem + x + width).catch(function () {}); });
      else if (CAT.photos[k].layers) CAT.photos[k].layers.forEach(function (id) {
        layerJobs(p[0], id, width).forEach(function (j) { j.catch(function () {}); });
      });
      else loadImage(stem + '-' + width).catch(function () {});
      if (width !== (CAT.imageWidths || [1280])[0]) loadImage(stem + '-' + CAT.imageWidths[0]).catch(function () {});
    });
  });
})();
