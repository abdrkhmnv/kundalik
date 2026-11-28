import { requireUser } from '../lib/auth.js';
import { createSubject } from '../lib/subjects.js';
import { asInput } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireUser(ctx);
  return { subject: await createSubject(me, asInput(input)) };
}
