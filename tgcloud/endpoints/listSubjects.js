import { requireUser } from '../lib/auth.js';
import { listSubjects } from '../lib/subjects.js';

export default async function (input, ctx) {
  const me = await requireUser(ctx);
  return { items: await listSubjects(me) };
}
