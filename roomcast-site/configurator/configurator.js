/* ─────────────────────────────────────────────────────────────
   ROOMCAST — Configurateur studio (moteur + interface)
   Données : studio.config.js · Styles : configurator.css
   Aucune dépendance externe.
   ───────────────────────────────────────────────────────────── */
(function () {
  'use strict';

  var CAT = window.ROOMCAST_STUDIO;
  var host = document.getElementById('studio-configurator');
  if (!CAT || !host) return;

  var STORE_KEY = 'roomcast.studio.v' + (CAT.version || 1);
  var FIX = CAT.lights.fixtures;
  var REF = CAT.lights.reference;

  /* ══════════════ Utilitaires ══════════════ */
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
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
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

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
  // Couleur linéaire relative à la balance des blancs, sans l'intensité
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
    var t = lightTint(l), m = Math.max(t[0], t[1], t[2]) || 1;
    return 'rgb(' + t.map(function (v) { return Math.round(linToSrgb(v / m) * 255); }).join(',') + ')';
  }

  /* ══════════════ État ══════════════ */
  function refLight() { return { on: REF.on, intensity: REF.intensity, kelvin: REF.kelvin, hue: REF.hue, saturation: REF.saturation }; }
  var CHOICES = CAT.choices || [];
  // Un choix n'est proposé que si ses conditions (showIf) sont remplies
  function choiceActive(c, st) {
    var cond = c.showIf || {};
    return Object.keys(cond).every(function (k) { return (st || state).choices[k] === cond[k]; });
  }
  function photoKey(s) { return s.angle + '/' + s.wall + '/' + s.seat; }
  function hasPhoto(s) { return !!CAT.photos[photoKey(s)]; }
  function inAnyPhoto(kind, id) {
    var idx = { angle: 0, wall: 1, seat: 2 }[kind];
    return Object.keys(CAT.photos).some(function (k) { return k.split('/')[idx] === id; });
  }
  function listFor(kind) {
    var list = { wall: CAT.walls, seat: CAT.seats, angle: CAT.angles }[kind];
    if (!CAT.hideMissing) return list;
    var f = list.filter(function (o) { return inAnyPhoto(kind, o.id); });
    return f.length ? f : list;
  }
  function defaults() {
    var lights = {};
    FIX.forEach(function (f) { lights[f.id] = refLight(); });
    var st = CAT.start || {};
    function first(kind) { var l = listFor(kind); return (byId(l, st[kind]) || l[0]).id; }
    var choices = {};
    CHOICES.forEach(function (c) { choices[c.id] = (byId(c.options, c.default) || c.options[0]).id; });
    return {
      wall: first('wall'), seat: first('seat'), angle: first('angle'),
      aspect: '16:9', zoom: 1, cx: 0.5, cy: 0.5, lights: lights, choices: choices, touched: false
    };
  }
  function sanitize(raw) {
    var d = defaults();
    if (!raw || typeof raw !== 'object') return d;
    ['wall', 'seat', 'angle'].forEach(function (k) { if (byId(listFor(k), raw[k])) d[k] = raw[k]; });
    if (raw.aspect === '9:16') d.aspect = '9:16';
    if (isFinite(raw.zoom)) d.zoom = clamp(+raw.zoom, 1, 3);
    if (isFinite(raw.cx)) d.cx = clamp(+raw.cx, 0, 1);
    if (isFinite(raw.cy)) d.cy = clamp(+raw.cy, 0, 1);
    var kv = CAT.lights.kelvin;
    FIX.forEach(function (f) {
      var r = raw.lights && raw.lights[f.id];
      if (!r) return;
      var l = d.lights[f.id];
      l.on = !!r.on;
      if (isFinite(r.intensity)) l.intensity = clamp(Math.round(r.intensity), 0, 100);
      if (isFinite(r.kelvin)) l.kelvin = clamp(Math.round(r.kelvin), kv.min, kv.max);
      if (isFinite(r.hue)) l.hue = ((Math.round(r.hue) % 360) + 360) % 360;
      if (isFinite(r.saturation)) l.saturation = clamp(Math.round(r.saturation), 0, 100);
    });
    CHOICES.forEach(function (c) {
      var v = raw.choices && raw.choices[c.id];
      if (byId(c.options, v)) d.choices[c.id] = v;
    });
    d.touched = !!raw.touched;
    return d;
  }
  var state;
  try { state = sanitize(JSON.parse(localStorage.getItem(STORE_KEY))); } catch (e) { state = defaults(); }
  var saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {} }, 250);
  }

  /* ══════════════ Rendu WebGL ══════════════ */
  var VS = 'attribute vec2 aPos;varying vec2 vUv;void main(){vUv=aPos*0.5+0.5;gl_Position=vec4(aPos,0.0,1.0);}';
  var FS = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'varying vec2 vUv;',
    'uniform sampler2D uBase;uniform sampler2D uPassL;uniform sampler2D uPassR;',
    'uniform float uPasses;uniform vec4 uView;uniform float uAmb;',
    'uniform vec3 uColL;uniform vec3 uColR;uniform vec3 uRefL;uniform vec3 uRefR;',
    'uniform vec4 uGeoL;uniform vec4 uGeoR;',
    'vec3 toLin(vec3 c){return pow(c,vec3(2.2));}',
    'float pool(vec2 p,vec4 g){vec2 d=(p-g.xy)/g.zw;return exp(-1.6*dot(d,d));}',
    'void main(){',
    '  vec2 t=vec2(uView.x+(vUv.x-0.5)*uView.z,uView.y-(vUv.y-0.5)*uView.w);',
    '  vec3 base=toLin(texture2D(uBase,t).rgb);vec3 col;',
    '  if(uPasses>0.5){',
    // Passes lumière : la lumière s'additionne (transport lumineux linéaire)
    '    vec3 l=max(toLin(texture2D(uPassL,t).rgb)-base,0.0);',
    '    vec3 r=max(toLin(texture2D(uPassR,t).rgb)-base,0.0);',
    '    col=base+l*uColL+r*uColR;',
    '  }else{',
    // Photo unique : ré-éclairage relatif à l'éclairage de la prise de vue
    '    float pl=pool(t,uGeoL);float pr=pool(t,uGeoR);',
    '    vec3 il=vec3(uAmb)+uColL*pl+uColR*pr;',
    '    vec3 rf=vec3(uAmb)+uRefL*pl+uRefR*pr;',
    '    col=base*il/max(rf,vec3(0.001));',
    '  }',
    // Écrêtage doux des hautes lumières (n'altère jamais la photo de référence)
    '  vec3 k=max(min(base,vec3(1.0)),vec3(0.85));vec3 ov=max(col-k,0.0);',
    '  col=min(col,k)+(1.0-k)*(1.0-exp(-ov/max(1.0-k,vec3(0.0001))));',
    '  gl_FragColor=vec4(pow(clamp(col,0.0,1.0),vec3(1.0/2.2)),1.0);',
    '}'
  ].join('\n');

  function createGL(canvas) {
    var gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, alpha: false }) ||
             canvas.getContext('experimental-webgl');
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
      ['uBase', 'uPassL', 'uPassR', 'uPasses', 'uView', 'uAmb', 'uColL', 'uColR', 'uRefL', 'uRefR', 'uGeoL', 'uGeoR']
        .forEach(function (n) { loc[n] = gl.getUniformLocation(prog, n); });
      ['uBase', 'uPassL', 'uPassR'].forEach(function (n, i) {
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
      draw: function (p) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        upload('uBase', p.base);
        if (p.passL) { upload('uPassL', p.passL); upload('uPassR', p.passR); }
        gl.uniform1f(loc.uPasses, p.passL ? 1 : 0);
        gl.uniform4f(loc.uView, p.view.cx, p.view.cy, p.view.w, p.view.h);
        gl.uniform1f(loc.uAmb, p.ambient);
        gl.uniform3fv(loc.uColL, p.col.L); gl.uniform3fv(loc.uColR, p.col.R);
        gl.uniform3fv(loc.uRefL, p.ref.L); gl.uniform3fv(loc.uRefR, p.ref.R);
        gl.uniform4f(loc.uGeoL, p.geo.L.x, p.geo.L.y, p.geo.L.rx, p.geo.L.ry);
        gl.uniform4f(loc.uGeoR, p.geo.R.x, p.geo.R.y, p.geo.R.rx, p.geo.R.ry);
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
  function loadImage(stem) {
    return loadOne(stem + '.avif').catch(function () { return loadOne(stem + '.jpg'); });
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

  /* ══════════════ Interface ══════════════ */
  host.classList.add('rcfg-host');
  host.innerHTML = '';
  var root = h('div', { class: 'rcfg', 'data-aspect': state.aspect });
  var canvas = h('canvas', { class: 'rcfg-canvas', 'aria-hidden': 'true' });
  var pending = h('div', { class: 'rcfg-pending', hidden: true }, [
    h('div', { class: 'rcfg-pending-eye', text: 'Visuel à venir' }),
    h('div', { class: 'rcfg-pending-txt' })
  ]);
  var tag = h('div', { class: 'rcfg-tag' });
  var recenter = h('button', { class: 'rcfg-mini', type: 'button', text: 'Recentrer', hidden: true, onclick: function () { resetFraming(); } });
  var frame = h('div', { class: 'rcfg-frame' }, [canvas, pending, tag, h('div', { class: 'rcfg-tools' }, [recenter])]);
  var live = h('div', { class: 'rcfg-sr', 'aria-live': 'polite' });
  var stage = h('div', { class: 'rcfg-stage', role: 'img' }, [frame, live]);

  var BUILTIN = { wall: 1, seat: 1, lights: 1, angle: 1 };
  var MODULES = (CAT.modules || []).filter(function (m) {
    if (m.id === 'micro') return !!(CAT.micro && CAT.micro.enabled);
    if (BUILTIN[m.id]) return true;
    return CHOICES.some(function (c) { return c.pane === m.id; });
  }).map(function (m, i) {
    return { id: m.id, tab: m.tab, title: m.title, num: (i < 9 ? '0' : '') + (i + 1) };
  });

  var tabsEl = h('div', { class: 'rcfg-tabs', role: 'tablist', 'aria-label': 'Configurateur studio' });
  tabsEl.style.gridTemplateColumns = 'repeat(' + MODULES.length + ', 1fr)';
  var body = h('div', { class: 'rcfg-body' });
  var tabs = {}, panes = {};
  var currentTab = MODULES[0].id;
  MODULES.forEach(function (m) {
    tabs[m.id] = h('button', {
      class: 'rcfg-tab', type: 'button', role: 'tab', id: 'rcfg-tab-' + m.id, 'aria-controls': 'rcfg-pane-' + m.id,
      onclick: function () { selectTab(m.id); }
    }, [h('span', { class: 'rcfg-tab-num', text: m.num }), h('span', { class: 'rcfg-tab-lbl', text: m.tab })]);
    tabsEl.appendChild(tabs[m.id]);
    panes[m.id] = h('div', { class: 'rcfg-pane', role: 'tabpanel', id: 'rcfg-pane-' + m.id, 'aria-labelledby': 'rcfg-tab-' + m.id },
      [h('div', { class: 'rcfg-pane-title', text: m.num + ' — ' + m.title })]);
    body.appendChild(panes[m.id]);
  });
  tabsEl.addEventListener('keydown', function (e) {
    var i = MODULES.findIndex(function (m) { return m.id === currentTab; });
    if (e.key === 'ArrowRight') i = (i + 1) % MODULES.length;
    else if (e.key === 'ArrowLeft') i = (i - 1 + MODULES.length) % MODULES.length;
    else return;
    e.preventDefault(); selectTab(MODULES[i].id); tabs[MODULES[i].id].focus();
  });
  function selectTab(id) {
    currentTab = id;
    MODULES.forEach(function (m) {
      tabs[m.id].setAttribute('aria-selected', m.id === id ? 'true' : 'false');
      tabs[m.id].tabIndex = m.id === id ? 0 : -1;
      panes[m.id].hidden = m.id !== id;
    });
  }

  // ── Listes d'options (fond, mobilier, angle)
  var optButtons = { wall: [], seat: [], angle: [] };
  function optionList(kind, cls) {
    var wrap = h('div', { class: 'rcfg-opts ' + (cls || '') });
    listFor(kind).forEach(function (o) {
      var kids = [];
      if (kind === 'wall') kids.push(h('span', { class: 'rcfg-swatch', style: 'background:' + o.tone }));
      var soon = h('span', { class: 'rcfg-opt-soon', text: 'Visuel à venir', hidden: true });
      kids.push(h('span', { class: 'rcfg-opt-txt' }, [
        h('span', { class: 'rcfg-opt-lbl', text: o.label }),
        o.detail ? h('span', { class: 'rcfg-opt-det', text: o.detail }) : null,
        soon
      ]));
      var b = h('button', {
        class: 'rcfg-opt', type: 'button', 'aria-pressed': 'false',
        onclick: function () { set(kind, o.id); }
      }, kids);
      b._id = o.id; b._soon = soon;
      optButtons[kind].push(b);
      wrap.appendChild(b);
    });
    return wrap;
  }
  panes.wall.appendChild(optionList('wall', 'cols-2'));
  panes.seat.appendChild(optionList('seat', 'cols-2'));

  // ── Choix de prestation (session, caméra, supports)
  var choiceUI = {};
  CHOICES.forEach(function (c) {
    var pane = panes[c.pane];
    if (!pane) return;
    var block = h('div', { class: 'rcfg-choice' });
    if (c.question) block.appendChild(h('div', { class: 'rcfg-q' }, [
      h('span', { class: 'rcfg-q-title', text: c.question }),
      c.note ? h('span', { class: 'rcfg-q-note', text: c.note }) : null
    ]));
    var wrap = h('div', { class: 'rcfg-opts ' + (c.options.length === 2 ? 'cols-2' : '') });
    var btns = c.options.map(function (o) {
      var b = h('button', { class: 'rcfg-opt', type: 'button', 'aria-pressed': 'false',
        onclick: function () { setChoice(c.id, o.id); } }, [
        h('span', { class: 'rcfg-opt-txt' }, [
          h('span', { class: 'rcfg-opt-lbl', text: o.label }),
          o.detail ? h('span', { class: 'rcfg-opt-det', text: o.detail }) : null
        ])
      ]);
      b._id = o.id;
      wrap.appendChild(b);
      return b;
    });
    block.appendChild(wrap);
    var off = c.hiddenNote ? h('p', { class: 'rcfg-hint rcfg-choice-off', text: c.hiddenNote }) : null;
    pane.appendChild(block);
    if (off) pane.appendChild(off);
    choiceUI[c.id] = { block: block, btns: btns, off: off };
  });

  // ── Lumières
  var fx = FIX[0].id;
  var fxSeg = h('div', { class: 'rcfg-seg', role: 'group', 'aria-label': 'Projecteur' });
  var fxBtns = {};
  FIX.forEach(function (f) {
    var led = h('span', { class: 'rcfg-led' });
    fxBtns[f.id] = h('button', { type: 'button', 'aria-pressed': 'false', onclick: function () { fx = f.id; sync(); } },
      [led, f.short]);
    fxBtns[f.id]._led = led;
    fxSeg.appendChild(fxBtns[f.id]);
  });
  var swOn = h('button', { class: 'rcfg-switch', type: 'button', role: 'switch', 'aria-checked': 'true', 'aria-label': 'Allumer le projecteur',
    onclick: function () { setLight('on', !state.lights[fx].on); } });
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
  var kv = CAT.lights.kelvin;
  var sInt = slider('Intensité', '', 0, 100, 1, 'intensity', ' %');
  var sKel = slider('Température', 'kelvin', kv.min, kv.max, kv.step || 50, 'kelvin', ' K');
  var sSat = slider('Saturation', 'sat', 0, 100, 1, 'saturation', ' %');
  var knob = h('span', { class: 'rcfg-wheel-knob' });
  var wheelPrev = h('span', { class: 'rcfg-wheel-preview' });
  var wheel = h('div', { class: 'rcfg-wheel', role: 'slider', tabindex: '0', 'aria-label': 'Teinte', 'aria-valuemin': '0', 'aria-valuemax': '359' },
    [knob, wheelPrev]);
  var hueVal = h('span', { class: 'rcfg-val' });
  var dimmable = h('div', { class: 'rcfg-dim' }, [
    sInt.el, sKel.el,
    h('div', { class: 'rcfg-color' }, [wheel, h('div', { class: 'rcfg-color-side' }, [
      h('div', { class: 'rcfg-row' }, [h('span', { class: 'rcfg-row-lbl', text: 'Teinte' }), hueVal]),
      sSat.el
    ])])
  ]);
  var lightsBox = h('div', {}, [
    h('div', { class: 'rcfg-fxrow' }, [fxSeg, swOn]),
    dimmable
  ]);
  panes.lights.firstChild.appendChild(h('button', { class: 'rcfg-link', type: 'button', text: 'Réinitialiser', title: 'Réinitialiser l’éclairage', onclick: resetLights }));
  panes.lights.appendChild(lightsBox);

  function wheelPick(e) {
    var r = wheel.getBoundingClientRect();
    var a = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
    setLight('hue', Math.round((a + 360) % 360));
  }
  wheel.addEventListener('pointerdown', function (e) {
    wheel.setPointerCapture(e.pointerId); wheelPick(e);
    if (state.lights[fx].saturation === 0) setLight('saturation', 100);
  });
  wheel.addEventListener('pointermove', function (e) { if (wheel.hasPointerCapture(e.pointerId)) wheelPick(e); });
  wheel.addEventListener('keydown', function (e) {
    var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    setLight('hue', (state.lights[fx].hue + d * (e.shiftKey ? 15 : 5) + 360) % 360);
  });

  // ── Angle et cadrage
  panes.angle.appendChild(optionList('angle', 'cols-3'));
  var aspSeg = h('div', { class: 'rcfg-seg', role: 'group', 'aria-label': 'Format' });
  var aspBtns = {};
  [['16:9', 'Horizontal 16:9'], ['9:16', 'Vertical 9:16']].forEach(function (a) {
    aspBtns[a[0]] = h('button', { type: 'button', 'aria-pressed': 'false', text: a[1], onclick: function () { set('aspect', a[0]); } });
    aspSeg.appendChild(aspBtns[a[0]]);
  });
  var zoomVal = h('span', { class: 'rcfg-val' });
  var zoomIn = h('input', { class: 'rcfg-range', type: 'range', min: '100', max: '300', step: '5', id: 'rcfg-zoom',
    oninput: function () { setZoom(zoomIn.value / 100); } });
  panes.angle.appendChild(h('div', { style: 'margin-top:18px' }, [
    aspSeg,
    h('div', { class: 'rcfg-slider' }, [
      h('div', { class: 'rcfg-row' }, [h('label', { class: 'rcfg-row-lbl', for: 'rcfg-zoom', text: 'Zoom' }), zoomVal]), zoomIn
    ]),
    h('p', { class: 'rcfg-hint', text: 'Zoomez puis faites glisser l’image pour ajuster le cadrage.' })
  ]));

  // ── En-tête, pied
  var cta = h('a', { href: '#', class: 'btn-dark', text: 'Réserver avec cette configuration',
    onclick: function (e) {
      e.preventDefault();
      state.touched = true; save(); updateBooking();
      if (typeof window.openBooking === 'function') window.openBooking();
    } });
  var panel = h('div', { class: 'rcfg-panel' }, [
    h('div', { class: 'rcfg-head' }, [
      h('div', { class: 'rcfg-eye', text: 'Configurateur studio' }),
      h('div', { class: 'rcfg-title', text: 'Préparez votre plateau.' })
    ]),
    tabsEl, body,
    h('div', { class: 'rcfg-foot' }, [h('p', { class: 'rcfg-summary', text: 'Personnalisation incluse dans le tarif, sans supplément.' }), cta])
  ]);
  var caption = h('p', { class: 'rcfg-caption', text: 'Simulation indicative' });
  root.appendChild(h('div', { class: 'rcfg-main' }, [stage, caption]));
  root.appendChild(h('div', { class: 'rcfg-side' }, [panel]));
  host.appendChild(root);
  selectTab(currentTab);

  /* ══════════════ Actions ══════════════ */
  function touch() { state.touched = true; }
  function set(k, v) { state[k] = v; touch(); commit(); }
  function setChoice(k, v) { state.choices[k] = v; touch(); commit(); }
  function setLight(k, v) {
    var l = state.lights[fx]; l[k] = v;
    if (k !== 'on' && !l.on) l.on = true;
    touch(); commit();
  }
  function resetLights() { FIX.forEach(function (f) { state.lights[f.id] = refLight(); }); touch(); commit(); }
  function setZoom(z) { state.zoom = clamp(z, 1, 3); touch(); commit(); }
  function resetFraming() { state.zoom = 1; state.cx = 0.5; state.cy = 0.5; commit(); }
  function commit() { save(); sync(); updateBooking(); scheduleDraw(); }

  /* ══════════════ Synchronisation de l'interface ══════════════ */
  function labelOf(kind, id) {
    var o = byId({ wall: CAT.walls, seat: CAT.seats, angle: CAT.angles }[kind], id);
    if (!o) return id;
    if (kind === 'wall' && o.detail) return o.label + ' (' + o.detail.toLowerCase() + ')';
    return o.label + (o.detail ? ' ' + o.detail : '');
  }
  function sync() {
    root.setAttribute('data-aspect', state.aspect);
    ['wall', 'seat', 'angle'].forEach(function (kind) {
      optButtons[kind].forEach(function (b) {
        b.setAttribute('aria-pressed', b._id === state[kind] ? 'true' : 'false');
        var probe = { angle: state.angle, wall: state.wall, seat: state.seat }; probe[kind] = b._id;
        b._soon.hidden = hasPhoto(probe);
      });
    });
    FIX.forEach(function (f) {
      fxBtns[f.id].setAttribute('aria-pressed', f.id === fx ? 'true' : 'false');
      fxBtns[f.id]._led.classList.toggle('on', state.lights[f.id].on);
    });
    var l = state.lights[fx], f = byId(FIX, fx);
    swOn.setAttribute('aria-checked', l.on ? 'true' : 'false');
    swOn.setAttribute('aria-label', f.label + (l.on ? ' : allumé' : ' : éteint'));
    lightsBox.classList.toggle('rcfg-off', !l.on);
    [[sInt, l.intensity], [sKel, l.kelvin], [sSat, l.saturation]].forEach(function (p) {
      if (+p[0].input.value !== p[1]) p[0].input.value = p[1];
      p[0].val.textContent = fmt(p[1]) + p[0].unit;
    });
    var hc = 'hsl(' + l.hue + ',100%,50%)';
    sSat.input.style.setProperty('--hue-color', hc);
    hueVal.textContent = l.hue + '°';
    wheel.setAttribute('aria-valuenow', l.hue);
    wheel.setAttribute('aria-valuetext', l.hue + ' degrés');
    var R = wheel.offsetWidth / 2 || 64, ring = parseFloat(getComputedStyle(wheel, '::after').top) || 22;
    var rad = l.hue * Math.PI / 180, kr = R - ring / 2;
    knob.style.left = (R + Math.cos(rad) * kr) + 'px';
    knob.style.top = (R + Math.sin(rad) * kr) + 'px';
    knob.style.background = hc;
    wheelPrev.style.background = tintCss(l);
    CHOICES.forEach(function (c) {
      var ui = choiceUI[c.id];
      if (!ui) return;
      var on = choiceActive(c);
      ui.block.hidden = !on;
      if (ui.off) ui.off.hidden = on;
      ui.btns.forEach(function (b) { b.setAttribute('aria-pressed', b._id === state.choices[c.id] ? 'true' : 'false'); });
    });
    Object.keys(aspBtns).forEach(function (k) { aspBtns[k].setAttribute('aria-pressed', k === state.aspect ? 'true' : 'false'); });
    var zp = Math.round(state.zoom * 100);
    if (+zoomIn.value !== zp) zoomIn.value = zp;
    zoomVal.textContent = (Math.round(state.zoom * 100) / 100).toString().replace('.', ',') + '×';
    root.classList.toggle('is-zoomed', state.zoom > 1.001);
    recenter.hidden = !(state.zoom > 1.001);
    var desc = labelOf('wall', state.wall) + ' · ' + labelOf('seat', state.seat) + ' · ' + labelOf('angle', state.angle) + ' · ' + state.aspect;
    stage.setAttribute('aria-label', 'Aperçu du studio : ' + desc);
    live.textContent = desc;
    var missing = !hasPhoto(state);
    pending.hidden = !missing;
    pending.lastChild.textContent = labelOf('wall', state.wall) + ' · ' + labelOf('seat', state.seat) + ' · ' + labelOf('angle', state.angle);
  }

  /* ══════════════ Lien avec le formulaire de réservation ══════════════ */
  function describeLight(f, l) {
    if (!l.on) return f.short + ' : éteint';
    var s = f.short + ' : ' + l.intensity + ' %, ' + l.kelvin + ' K';
    if (l.saturation > 0) s += ', teinte ' + l.hue + '°, saturation ' + l.saturation + ' %';
    return s;
  }
  function optOf(c) { return byId(c.options, state.choices[c.id]); }
  // Lignes [libellé, valeur, supplément en DH ou null]
  function rows() {
    var out = [];
    CHOICES.forEach(function (c) {
      if (!choiceActive(c)) return;
      var o = optOf(c);
      out.push([c.summary || c.id, o.label + (o.detail ? ' — ' + o.detail : ''), typeof o.price === 'number' ? o.price : null]);
    });
    out.push(['Fond', labelOf('wall', state.wall), null]);
    out.push(['Assise', labelOf('seat', state.seat), null]);
    out.push(['Angle', labelOf('angle', state.angle) + ', format ' + state.aspect +
      (state.zoom > 1.001 ? ', zoom ' + state.zoom.toFixed(2).replace('.', ',') + '×' : ''), null]);
    out.push(['Lumières', FIX.map(function (f) { return describeLight(f, state.lights[f.id]); }).join(' · '), null]);
    return out;
  }
  function describe() { return rows().map(function (r) { return r[0] + ' : ' + r[1]; }); }
  function extrasTotal() { return rows().reduce(function (t, r) { return t + (r[2] || 0); }, 0); }
  // Prix de la formule selon le type de session (null = prix actuel inchangé)
  function sessionPrice(pkgName) {
    var bs = CAT.pricing && CAT.pricing.bySession, m = bs && bs[state.choices.session];
    return m && typeof m[pkgName] === 'number' ? m[pkgName] : null;
  }
  function updateBooking() {
    var field = document.getElementById('bkHiddenConfig');
    if (field) field.value = (state.touched ? '' : '[réglages par défaut] ') + describe().join(' | ');
  }
  if (typeof window.bkComputeTotal === 'function') {
    var originalTotal = window.bkComputeTotal;
    window.bkComputeTotal = function () {
      var r = originalTotal.apply(this, arguments);
      var pkg = document.querySelector('.bk-pkg.selected');
      var sp = pkg ? sessionPrice(pkg.dataset.name) : null;
      if (sp !== null) { r.total += sp - r.basePrice; r.basePrice = sp; }
      r.configCost = extrasTotal();
      r.total += r.configCost;
      return r;
    };
  }
  if (typeof window.bkUpdateSummary === 'function') {
    var originalSummary = window.bkUpdateSummary;
    window.bkUpdateSummary = function () {
      originalSummary.apply(this, arguments);
      updateBooking();
      var box = document.getElementById('bkSummary');
      var total = box && box.querySelector('.bk-summary-row.total');
      if (!total) return;
      var head = h('div', { class: 'bk-summary-row rcfg-bk-head' }, [
        h('span', { text: 'Configuration studio' }),
        h('span', { text: state.touched ? 'Personnalisée' : 'Par défaut' })
      ]);
      box.insertBefore(head, total);
      rows().forEach(function (r) {
        var val = r[1] + (r[2] ? ' (+' + fmt(r[2]) + ' DH)' : '');
        box.insertBefore(h('div', { class: 'bk-summary-row rcfg-bk-row' }, [h('span', { text: r[0] }), h('span', { text: val })]), total);
      });
    };
  }
  window.RoomcastConfigurator = { state: function () { return JSON.parse(JSON.stringify(state)); }, describe: describe };

  /* ══════════════ Dessin ══════════════ */
  var renderer = null;
  try { renderer = createGL(canvas); } catch (e) { renderer = null; }
  if (!renderer) renderer = create2D(canvas);
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', function () { if (renderer.restore) { renderer.restore(); scheduleDraw(); } });

  var current = { key: null, imgs: null };
  var loadToken = 0;
  function frameSize() { return { w: frame.clientWidth || 1, h: frame.clientHeight || 1 }; }
  function view(imgAspect) {
    var fs = frameSize(), fa = fs.w / fs.h, w = 1, hh = 1;
    if (fa < imgAspect) w = fa / imgAspect; else hh = imgAspect / fa;
    w /= state.zoom; hh /= state.zoom;
    state.cx = clamp(state.cx, w / 2, 1 - w / 2);
    state.cy = clamp(state.cy, hh / 2, 1 - hh / 2);
    return { cx: state.cx, cy: state.cy, w: w, h: hh };
  }
  function neededWidth() {
    var fs = frameSize(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var fa = fs.w / fs.h, frac = Math.min(1, fa / (16 / 9)) / state.zoom;
    return fs.w * dpr / frac;
  }
  function ensureImages() {
    var p = CAT.photos[photoKey(state)];
    if (!p) { current = { key: 'ph:' + state.wall, imgs: { base: placeholder(state.wall) } }; return Promise.resolve(); }
    var width = pickWidth(neededWidth());
    var key = p.file + '@' + width + (p.passes ? '+passes' : '');
    if (current.key === key || (current.key && current.key.indexOf(p.file + '@') === 0 && current.width >= width)) return Promise.resolve();
    var stem = CAT.imageBase + p.file, tok = ++loadToken;
    var jobs = p.passes
      ? [loadImage(stem + '__off-' + width), loadImage(stem + '__L-' + width), loadImage(stem + '__R-' + width)]
      : [loadImage(stem + '-' + width)];
    return Promise.all(jobs).then(function (r) {
      if (tok !== loadToken) return;
      current = { key: key, width: width, imgs: { base: r[0], passL: r[1] || null, passR: r[2] || null } };
    }, function () {
      if (tok !== loadToken) return;
      current = { key: 'ph:' + state.wall, imgs: { base: placeholder(state.wall) } };
      pending.hidden = false;
    });
  }
  function sizeCanvas() {
    var fs = frameSize(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.round(fs.w * dpr), hh = Math.round(fs.h * dpr);
    if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; }
  }
  var drawQueued = false;
  function scheduleDraw() {
    if (drawQueued) return;
    drawQueued = true;
    requestAnimationFrame(function () {
      drawQueued = false;
      ensureImages().then(draw);
      draw(); // dessin immédiat avec l'image disponible
    });
  }
  function draw() {
    if (!current.imgs) return;
    sizeCanvas();
    var b = current.imgs.base, ia = (b.naturalWidth || b.width) / (b.naturalHeight || b.height);
    var geo = CAT.lights.geometry[state.angle] || CAT.lights.geometry.face;
    var refPower = current.imgs.passL ? 1 : REF.intensity / 100;
    var refVec = REF.on ? [refPower, refPower, refPower] : [0, 0, 0];
    renderer.draw({
      base: b, passL: current.imgs.passL, passR: current.imgs.passR,
      view: view(ia), ambient: CAT.lights.ambient,
      col: { L: lightVec(state.lights.L), R: lightVec(state.lights.R) },
      ref: { L: refVec, R: refVec }, geo: geo
    });
    tag.innerHTML = '';
    if (renderer.kind === '2d') tag.appendChild(h('span', { class: 'rcfg-chip', text: 'Simulation lumière indisponible sur cet appareil' }));
  }

  /* ══════════════ Cadrage : glisser, pincer, molette ══════════════ */
  var pts = {}, last = null;
  function pinchDist() { var k = Object.keys(pts); if (k.length < 2) return 0; var a = pts[k[0]], b = pts[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
  frame.addEventListener('pointerdown', function (e) {
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (state.zoom <= 1.001 && Object.keys(pts).length < 2 && e.pointerType === 'touch') return;
    frame.setPointerCapture(e.pointerId);
    last = { x: e.clientX, y: e.clientY, d: pinchDist() };
    root.classList.add('is-dragging');
  });
  frame.addEventListener('pointermove', function (e) {
    if (!pts[e.pointerId]) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (!last) return;
    var n = Object.keys(pts).length, d = pinchDist();
    if (n >= 2 && last.d > 0) {
      state.zoom = clamp(state.zoom * d / last.d, 1, 3); last.d = d; touch(); commit(); return;
    }
    if (state.zoom <= 1.001) return;
    var fs = frameSize(), b = current.imgs && current.imgs.base;
    var ia = b ? (b.naturalWidth || b.width) / (b.naturalHeight || b.height) : 16 / 9, v = view(ia);
    state.cx -= (e.clientX - last.x) / fs.w * v.w;
    state.cy -= (e.clientY - last.y) / fs.h * v.h;
    last.x = e.clientX; last.y = e.clientY;
    touch(); commit();
  });
  function endPtr(e) {
    delete pts[e.pointerId];
    if (!Object.keys(pts).length) { last = null; root.classList.remove('is-dragging'); }
    else if (last) last.d = pinchDist();
  }
  frame.addEventListener('pointerup', endPtr);
  frame.addEventListener('pointercancel', endPtr);
  frame.addEventListener('wheel', function (e) {
    if (!e.ctrlKey && state.zoom <= 1.001) return; // la molette fait défiler la page
    if (!e.ctrlKey && !e.shiftKey) return;
    e.preventDefault();
    setZoom(state.zoom * Math.exp(-e.deltaY * 0.01));
  }, { passive: false });
  frame.addEventListener('dblclick', function () { if (state.zoom > 1.001) resetFraming(); else setZoom(2); });

  // Fondu en bas du panneau tant qu'il reste du contenu à faire défiler
  var side = body.parentNode.parentNode;
  function scrollHint() { side.classList.toggle('can-scroll', body.scrollHeight - body.scrollTop - body.clientHeight > 4); }
  body.addEventListener('scroll', scrollHint, { passive: true });
  MODULES.forEach(function (m) { tabs[m.id].addEventListener('click', function () { body.scrollTop = 0; scrollHint(); }); });

  /* ══════════════ Démarrage ══════════════ */
  if (window.ResizeObserver) new ResizeObserver(function () { sync(); scheduleDraw(); scrollHint(); }).observe(frame);
  else window.addEventListener('resize', scheduleDraw);
  sync(); updateBooking(); scheduleDraw();

  // Préchargement discret des autres photos du même angle (changement instantané)
  var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 1200); };
  idle(function () {
    var width = pickWidth(neededWidth());
    Object.keys(CAT.photos).forEach(function (k) {
      if (k.split('/')[0] !== state.angle) return;
      var p = CAT.photos[k], stem = CAT.imageBase + p.file;
      if (p.passes) ['__off-', '__L-', '__R-'].forEach(function (s) { loadImage(stem + s + width).catch(function () {}); });
      else loadImage(stem + '-' + width).catch(function () {});
    });
  });
})();
