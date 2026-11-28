import { requireTeacher } from '../lib/auth.js';
import { revokeCodes } from '../lib/connections.js';

export default async function (input, ctx) {
  const me = await requireTeacher(ctx);
  return await revokeCodes(me);
}
