import { requireUser } from '../lib/auth.js';
import { deleteSubject } from '../lib/subjects.js';
import { asInput } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireUser(ctx);
  return await deleteSubject(me, asInput(input));
}
