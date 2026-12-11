// POST /.netlify/functions/reservation — enregistre une demande, bloque le créneau, envoie les emails
import { store, allBookings, isActive, overlaps, loadTarifs, validate, cleanRecap, cleanLayout, newRef, deliver, json, HOLD_MS } from '../lib/reservations.mjs';

const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Méthode non autorisée' }, 405);
  let p;
  try { const raw = await req.text(); if (raw.length > 40000) throw 0; p = JSON.parse(raw); } catch { return json({ ok: false, error: 'Requête invalide' }, 400); }
  if (p && p.site) return json({ ok: false, error: 'Requête refusée' }, 400); // champ piège anti-robots

  let T;
  try { T = await loadTarifs(req.url); } catch { return json({ ok: false, error: 'Service indisponible' }, 503); }
  const errors = validate(p, T);
  if (errors.length) return json({ ok: false, error: errors.join(', ') }, 422);

  const st = await store();
  const hours = +p.hours, now = Date.now();
  const want = { date: p.date, time: p.time, hours };
  const sameDay = async () => (await allBookings(st, 'bk/' + p.date + '/')).filter((b) => isActive(b, now) && overlaps(b, want));
  if ((await sameDay()).length) return json({ ok: false, error: 'Créneau indisponible', code: 'busy' }, 409);

  let ref;
  for (let i = 0; i < 5 && !ref; i++) { const r = newRef(); if (!(await st.get('ref/' + r))) ref = r; }
  const total = T.prix(p.session, hours), deposit = Math.round(total / 2);
  const nom = clip(p.nom, 120);
  const b = {
    ref, createdAt: now, holdUntil: now + HOLD_MS, status: 'en_attente',
    test: /^\s*test\b/i.test(nom),
    session: p.session, sessionLabel: T.formules[p.session].label,
    date: p.date, time: p.time, hours,
    durationLabel: T.libelle ? T.libelle(hours) : (T.durees.find((d) => d.heures === hours) || { label: hours + ' h' }).label,
    total, deposit, balance: total - deposit,
    nom, email: clip(p.email, 200), telephone: clip(p.telephone, 40), organisation: clip(p.organisation, 120), notes: clip(p.notes, 2000),
    recap: cleanRecap(p.recap, p.session),
    layout: cleanLayout(p.layout, p.session),
    mail: { team: { status: 'a_relancer', attempts: 0 }, client: { status: 'a_relancer', attempts: 0 } },
    history: [{ at: now, what: 'Demande reçue' }]
  };
  const key = 'bk/' + b.date + '/' + ref;
  try {
    await st.setJSON(key, b);
    await st.setJSON('ref/' + ref, { key });
    await st.setJSON('relance/' + ref, { key }); // retiré dès que les deux emails sont partis
  } catch {
    return json({ ok: false, error: 'Enregistrement impossible' }, 503);
  }
  // Deux demandes simultanées sur le même créneau : la première enregistrée l'emporte
  const rivals = (await sameDay()).filter((x) => x.ref !== ref && (x.createdAt < b.createdAt || (x.createdAt === b.createdAt && x.ref < ref)));
  if (rivals.length) {
    await Promise.all([st.delete(key), st.delete('ref/' + ref), st.delete('relance/' + ref)]);
    return json({ ok: false, error: 'Créneau indisponible', code: 'busy' }, 409);
  }

  // Emails : la demande est déjà enregistrée ; un échec sera relancé automatiquement
  try {
    await Promise.race([deliver(st, key, b, T), new Promise((r) => setTimeout(r, 8000))]);
  } catch { /* relance automatique */ }
  return json({ ok: true, ref, mail: { team: b.mail.team.status, client: b.mail.client.status } });
};
