// Ustoz imzosini saqlaydi (input.strokes — chizilgan nuqtalar).
import { requireTeacher } from '../lib/auth.js';
import { saveSignature } from '../lib/signatures.js';
import { asInput } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireTeacher(ctx);
  return { signature: await saveSignature(me, asInput(input)) };
}
