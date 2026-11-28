import { requireUser } from '../lib/auth.js';
import { listRequests } from '../lib/connections.js';

export default async function (input, ctx) {
  const me = await requireUser(ctx);
  return { items: await listRequests(me) };
}
