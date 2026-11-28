import { requireStudent } from '../lib/auth.js';
import { cancelJoinRequest } from '../lib/connections.js';
import { asInput } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireStudent(ctx);
  return { request: await cancelJoinRequest(me, asInput(input)) };
}
