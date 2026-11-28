// Ustoz uchun — o'quvchilar (har birining o'z fanlari bilan), o'quvchi uchun — ustozlar.
import { requireUser } from '../lib/auth.js';
import { listConnections } from '../lib/connections.js';
import { subjectsOfStudents } from '../lib/subjects.js';

export default async function (input, ctx) {
  const me = await requireUser(ctx);
  const items = await listConnections(me);
  if (me.role === 'teacher') {
    const subs = await subjectsOfStudents(me.id);
    for (const it of items) it.subjects = subs.filter((x) => x.owner_id === it.id).map(({ id, name }) => ({ id, name }));
  }
  return { items };
}
