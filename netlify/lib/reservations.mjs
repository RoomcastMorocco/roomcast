/* ─────────────────────────────────────────────────────────────
   ROOMCAST — Réservations (logique commune aux fonctions Netlify)
   Stockage : Netlify Blobs (gratuit). Emails : SMTP de contact@roomcast.ma.
   Variables Netlify à définir (jamais dans le code) :
     SMTP_PASS       mot de passe de la boîte contact@roomcast.ma
     ADMIN_PASSWORD  mot de passe de l'interface /admin/
   Facultatives : SMTP_HOST (smtp.nindomail.com), SMTP_PORT (465),
     SMTP_USER (contact@roomcast.ma), MAIL_TO (contact@roomcast.ma)
   ───────────────────────────────────────────────────────────── */
import vm from 'node:vm';
import crypto from 'node:crypto';

export const SLOTS = ['09:00', '11:00', '14:00', '16:00'];   // créneaux de début proposés sur le site
export const HOLD_MS = 24 * 3600 * 1000;                     // créneau bloqué 24 h sans confirmation
export const MAX_ATTEMPTS = 20;                              // relances email (toutes les 15 min)
const TZ = 'Africa/Casablanca';
const env = (k, d) => (typeof Netlify !== 'undefined' && Netlify.env ? Netlify.env.get(k) : process.env[k]) || d;
export const MAIL_TO = () => env('MAIL_TO', 'contact@roomcast.ma');

/* ── Stockage ── */
export async function store() {
  if (globalThis.__RC_STORE) return globalThis.__RC_STORE; // tests locaux
  const { getStore } = await import('@netlify/blobs');
  return getStore({ name: 'reservations', consistency: 'strong' });
}
export async function allBookings(st, prefix = 'bk/') {
  const { blobs } = await st.list({ prefix });
  const out = await Promise.all(blobs.map((b) => st.get(b.key, { type: 'json' })));
  return out.filter(Boolean);
}

/* ── Statut effectif : une demande non confirmée libère son créneau après 24 h ── */
export function statusOf(b, now = Date.now()) {
  if (b.status === 'en_attente' && now > b.holdUntil) return 'expiree';
  return b.status;
}
export const isActive = (b, now) => ['en_attente', 'confirmee'].includes(statusOf(b, now));
export const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const fromMin = (m) => { const d = Math.floor(m / 1440), r = m % 1440; return String(Math.floor(r / 60)).padStart(2, '0') + ':' + String(r % 60).padStart(2, '0') + (d ? ' (+1 j)' : ''); };
export function overlaps(a, b) {
  const a0 = toMin(a.time), a1 = a0 + a.hours * 60, b0 = toMin(b.time), b1 = b0 + b.hours * 60;
  return a0 < b1 && b0 < a1;
}

/* ── Grille tarifaire : source unique tarifs.js, lue sur le site lui-même ── */
export async function loadTarifs(origin) {
  const src = globalThis.__RC_TARIFS_SRC || await (await fetch(new URL('/tarifs.js', origin))).text();
  const sandbox = { window: {}, document: { readyState: 'complete', querySelectorAll: () => [], addEventListener() {} } };
  vm.runInNewContext(src, sandbox, { timeout: 500 });
  const T = sandbox.window.ROOMCAST_TARIFS;
  if (!T || typeof T.prix !== 'function') throw new Error('Grille tarifaire illisible');
  return T;
}

/* ── Dates ── */
export function todayISO() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
export function dateLong(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(y, m - 1, d));
}
export function newRef() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.randomBytes(5);
  const d = todayISO().slice(2).replace(/-/g, '');
  return 'RC-' + d + '-' + Array.from(b, (x) => a[x % a.length]).join('');
}

/* ── Nettoyage du récapitulatif envoyé par le configurateur ── */
const str = (v, n = 300) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const pairs = (a, n = 12) => (Array.isArray(a) ? a.slice(0, n) : []).filter(Array.isArray).map((x) => [str(x[0], 60), str(x[1], 400)]);
export function cleanRecap(raw, session) {
  const r = raw && typeof raw === 'object' ? raw : {};
  let global = pairs(r.global), setups = (Array.isArray(r.setups) ? r.setups.slice(0, 12) : []).map((s) => ({
    title: str(s && s.title, 60), main: str(s && s.main, 200), rows: pairs(s && s.rows)
  }));
  if (session !== 'av') {
    // Audio Only : aucun paramètre vidéo, de décor, d'éclairage ou de cadrage
    global = [];
    setups = setups.slice(0, 1).map((s) => ({ title: 'Configuration standard', main: '', rows: s.rows.filter(([k]) => k === 'Audio') }));
  }
  return { global, setups };
}

/* ── Plan du ROOMCAST Space Simulator joint à une demande (Creator Session) ── */
export function cleanLayout(raw, session) {
  if (session !== 'av' || typeof raw !== 'string' || raw.length > 20000) return null;
  try {
    const a = JSON.parse(raw);
    if (!a || a.version !== 1 || !['black', 'grey', 'white'].includes(a.wall) || !Array.isArray(a.items) || a.items.length > 45) return null;
    return JSON.stringify(a);
  } catch { return null; }
}

/* ── Validation d'une demande ── */
export function validate(p, T) {
  const e = [];
  if (!p || typeof p !== 'object') return ['Requête invalide'];
  if (!T.formules[p.session]) e.push('Formule inconnue');
  if (T.prix(p.session, +p.hours) == null) e.push('Durée inconnue');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date || '') || isNaN(Date.parse(p.date))) e.push('Date invalide');
  else if (p.date < todayISO()) e.push('Date passée');
  if (!SLOTS.includes(p.time)) e.push('Créneau invalide');
  if (!str(p.nom, 120)) e.push('Nom manquant');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(p.email, 200))) e.push('Email invalide');
  return e;
}

/* ── Emails ── */
const money = (T, n) => T.format(n);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function sections(b, T, forTeam) {
  const S = [];
  const head = [['Référence', '#' + b.ref]];
  if (forTeam) head.push(['Nom et prénom', b.nom], ['Email', b.email], ['Téléphone', b.telephone || '—']);
  if (forTeam && b.organisation) head.push(['Organisation', b.organisation]);
  S.push({ title: forTeam ? 'Client' : 'Votre demande', rows: head });
  S.push({ title: 'Session', rows: [
    ['Formule', b.sessionLabel], ['Date', dateLong(b.date)],
    ['Horaires', b.time + ' – ' + fromMin(toMin(b.time) + b.hours * 60)], ['Durée', b.durationLabel]
  ] });
  S.push({ title: 'Règlement', rows: [['Montant total', money(T, b.total)], ['Acompte (50 %)', money(T, b.deposit)], ['Solde restant', money(T, b.balance)]] });
  const g = b.recap.global.filter(([k]) => !['Formule', 'Durée'].includes(k));
  if (b.session === 'av') {
    if (g.length) S.push({ title: 'Vidéo', rows: g });
    b.recap.setups.forEach((s, i) => S.push({
      title: (i === 0 ? 'Décor principal' : 'Décor supplémentaire ' + String(i + 1).padStart(2, '0')),
      rows: [['Fond et mobilier', s.main]].concat(s.rows)
    }));
  } else {
    const audio = (b.recap.setups[0] || { rows: [] }).rows.find(([k]) => k === 'Audio');
    S.push({ title: 'Configuration', rows: [['Décor', 'Configuration standard'], ['Audio', audio ? audio[1] : '—']] });
  }
  if (forTeam) S.push({ title: 'Informations complémentaires', rows: [['', b.notes || '—']] });
  return S;
}
function render(intro, S, outro) {
  const text = [intro.join('\n\n'), ...S.map((s) => s.title.toUpperCase() + '\n' + s.rows.map(([k, v]) => (k ? k + ' : ' : '') + v).join('\n')), outro.join('\n')].join('\n\n');
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#111;line-height:1.5;max-width:620px">' +
    intro.map((p) => '<p>' + esc(p) + '</p>').join('') +
    S.map((s) => '<h3 style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#666;margin:22px 0 6px">' + esc(s.title) + '</h3>' +
      '<table style="border-collapse:collapse;width:100%">' + s.rows.map(([k, v]) =>
        '<tr>' + (k ? '<td style="padding:5px 12px 5px 0;color:#666;vertical-align:top;white-space:nowrap">' + esc(k) + '</td>' : '') +
        '<td style="padding:5px 0;vertical-align:top"' + (k ? '' : ' colspan="2"') + '>' + esc(v).replace(/\n/g, '<br>') + '</td></tr>').join('') + '</table>').join('') +
    outro.map((p) => '<p style="margin-top:22px">' + esc(p) + '</p>').join('') + '</div>';
  return { text, html };
}
export function teamMail(b, T) {
  const m = render([(b.test ? '[TEST] ' : '') + 'Nouvelle demande de réservation reçue sur roomcast.ma.'], sections(b, T, true),
    ['Créneau bloqué jusqu’au ' + new Date(b.holdUntil).toLocaleString('fr-FR', { timeZone: TZ, dateStyle: 'long', timeStyle: 'short' }) + ' sans confirmation.']);
  return { to: MAIL_TO(), replyTo: b.email, subject: (b.test ? '[TEST] ' : '') + 'ROOMCAST — Nouvelle demande de réservation #' + b.ref, ...m };
}
export function clientMail(b, T) {
  const m = render([
    'Bonjour ' + b.nom + ',',
    'Nous avons bien reçu votre demande de réservation #' + b.ref + '.',
    'Votre réservation sera confirmée après validation par notre équipe et règlement de l’acompte de 50 % (' + money(T, b.deposit) + '). Le solde (' + money(T, b.balance) + ') est réglé sur place.',
    'Le studio et son équipement sont mis à votre disposition : vous créez vos contenus en toute autonomie.'
  ], sections(b, T, false), ['L’équipe ROOMCAST', MAIL_TO()]);
  return { to: b.email, replyTo: MAIL_TO(), subject: (b.test ? '[TEST] ' : '') + 'ROOMCAST — Votre demande de réservation #' + b.ref, ...m };
}

let transport = null;
async function send(msg) {
  if (globalThis.__RC_MAIL) return globalThis.__RC_MAIL(msg); // tests locaux
  const pass = env('SMTP_PASS');
  if (!pass) throw new Error('SMTP_PASS non défini');
  if (!transport) {
    const nodemailer = (await import('nodemailer')).default;
    const port = +env('SMTP_PORT', '465');
    transport = nodemailer.createTransport({
      host: env('SMTP_HOST', 'smtp.nindomail.com'), port, secure: port === 465,
      auth: { user: env('SMTP_USER', 'contact@roomcast.ma'), pass }
    });
  }
  return transport.sendMail({ from: '"ROOMCAST" <' + env('SMTP_USER', 'contact@roomcast.ma') + '>', ...msg });
}

/* Envoie les emails encore en attente d'une réservation ; met à jour son état */
export async function deliver(st, key, b, T) {
  const jobs = { team: teamMail, client: clientMail };
  let changed = false;
  for (const k of Object.keys(jobs)) {
    const m = b.mail[k];
    if (m.status === 'envoye' || m.attempts >= MAX_ATTEMPTS) continue;
    m.attempts += 1; m.last = Date.now(); changed = true;
    try { const r = await send(jobs[k](b, T)); m.status = 'envoye'; m.id = r && r.messageId; m.error = null; }
    catch (err) { m.status = m.attempts >= MAX_ATTEMPTS ? 'echec' : 'a_relancer'; m.error = String(err && err.message || err).slice(0, 300); }
  }
  if (changed) {
    await st.setJSON(key, b);
    const pending = Object.values(b.mail).some((m) => m.status === 'a_relancer');
    if (pending) await st.setJSON('relance/' + b.ref, { key }); else await st.delete('relance/' + b.ref);
  }
  return b;
}

/* ── Réponses ── */
export const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
});
export function adminOK(req) {
  const want = env('ADMIN_PASSWORD');
  const got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!want || !got) return false;
  const a = crypto.createHash('sha256').update(want).digest(), b = crypto.createHash('sha256').update(got).digest();
  return crypto.timingSafeEqual(a, b);
}
