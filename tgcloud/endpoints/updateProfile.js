import { requireUser } from '../lib/auth.js';
import { updateProfile, publicUser } from '../lib/users.js';
import { asInput } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireUser(ctx);
  return { user: publicUser(await updateProfile(me.id, asInput(input))) };
}
