import { requireTeacher } from '../lib/auth.js';
import { respondJoinRequest } from '../lib/connections.js';
import { asInput } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireTeacher(ctx);
  return { request: await respondJoinRequest(me, asInput(input)) };
}
