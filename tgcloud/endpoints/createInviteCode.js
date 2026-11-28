import { requireTeacher } from '../lib/auth.js';
import { generateCode } from '../lib/connections.js';
import { botUsername } from '../lib/notify.js';

export default async function (input, ctx) {
  const me = await requireTeacher(ctx);
  return { code: await generateCode(me), bot_username: await botUsername() };
}
