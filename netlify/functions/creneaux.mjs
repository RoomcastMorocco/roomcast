// GET /.netlify/functions/creneaux?date=AAAA-MM-JJ — plages déjà prises (aucune donnée personnelle)
import { store, allBookings, isActive, json } from '../lib/reservations.mjs';

export default async (req) => {
  const date = new URL(req.url).searchParams.get('date') || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ ok: false, error: 'Date invalide' }, 400);
  try {
    const st = await store(), now = Date.now();
    const busy = (await allBookings(st, 'bk/' + date + '/')).filter((b) => isActive(b, now)).map((b) => ({ time: b.time, hours: b.hours }));
    return json({ ok: true, date, busy });
  } catch {
    return json({ ok: false, error: 'Service indisponible' }, 503);
  }
};
