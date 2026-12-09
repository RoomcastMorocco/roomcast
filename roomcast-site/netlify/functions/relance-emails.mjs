// Toutes les 15 minutes : renvoie les emails qui n'ont pas pu partir
import { store, loadTarifs, deliver } from '../lib/reservations.mjs';

export default async () => {
  const st = await store();
  const { blobs } = await st.list({ prefix: 'relance/' });
  if (!blobs.length) return;
  const T = await loadTarifs(process.env.URL || 'https://roomcast.ma');
  for (const x of blobs) {
    const m = await st.get(x.key, { type: 'json' });
    const b = m && await st.get(m.key, { type: 'json' });
    if (!b) { await st.delete(x.key); continue; }
    await deliver(st, m.key, b, T);
  }
};

export const config = { schedule: '*/15 * * * *' };
