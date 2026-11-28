import { requireUser } from '../lib/auth.js';
import { renameSubject } from '../lib/subjects.js';
import { asInput } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireUser(ctx);
  return { subject: await renameSubject(me, asInput(input)) };
}
