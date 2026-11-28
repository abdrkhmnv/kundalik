// Ustozning joriy imzosi (yoki null).
import { requireTeacher } from '../lib/auth.js';
import { currentSignature } from '../lib/signatures.js';

export default async function (input, ctx) {
  const me = await requireTeacher(ctx);
  return { signature: await currentSignature(me.id) };
}
