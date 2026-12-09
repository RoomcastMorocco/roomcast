// /.netlify/functions/admin — interface administrateur (mot de passe : variable ADMIN_PASSWORD)
//   GET  → liste des demandes
//   POST { ref, action: 'confirmer' | 'annuler' | 'renvoyer' }
import { store, allBookings, statusOf, loadTarifs, deliver, adminOK, json } from '../lib/reservations.mjs';

export default async (req) => {
  if (!adminOK(req)) { await new Promise((r) => setTimeout(r, 800)); return json({ ok: false, error: 'Accès refusé' }, 401); }
  const st = await store(), now = Date.now();
  if (req.method === 'GET') {
    const list = (await allBookings(st)).map((b) => ({ ...b, etat: statusOf(b, now) }))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    return json({ ok: true, now, list });
  }
  if (req.method !== 'POST') return json({ ok: false, error: 'Méthode non autorisée' }, 405);
  let p; try { p = await req.json(); } catch { return json({ ok: false, error: 'Requête invalide' }, 400); }
  const idx = p && typeof p.ref === 'string' && await st.get('ref/' + p.ref, { type: 'json' });
  const b = idx && await st.get(idx.key, { type: 'json' });
  if (!b) return json({ ok: false, error: 'Réservation introuvable' }, 404);
  if (p.action === 'confirmer') { b.status = 'confirmee'; b.history.push({ at: now, what: 'Confirmée (acompte reçu)' }); }
  else if (p.action === 'annuler') { b.status = 'annulee'; b.history.push({ at: now, what: 'Annulée, créneau libéré' }); }
  else if (p.action === 'renvoyer') {
    for (const m of Object.values(b.mail)) if (m.status !== 'envoye') { m.attempts = 0; m.status = 'a_relancer'; }
    b.history.push({ at: now, what: 'Renvoi des emails demandé' });
    await st.setJSON(idx.key, b);
    await deliver(st, idx.key, b, await loadTarifs(req.url));
    return json({ ok: true, booking: { ...b, etat: statusOf(b, now) } });
  } else return json({ ok: false, error: 'Action inconnue' }, 400);
  await st.setJSON(idx.key, b);
  return json({ ok: true, booking: { ...b, etat: statusOf(b, now) } });
};
