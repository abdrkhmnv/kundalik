// Ustoz uchun — o'quvchilar, o'quvchi uchun — ustozlar.
import { requireUser } from '../lib/auth.js';
import { listConnections } from '../lib/connections.js';

export default async function (input, ctx) {
  const me = await requireUser(ctx);
  return { items: await listConnections(me) };
}
