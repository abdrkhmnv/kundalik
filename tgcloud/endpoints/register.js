import { telegramUser } from '../lib/auth.js';
import { registerUser, publicUser } from '../lib/users.js';
import { asInput } from '../lib/validation.js';

export default async function (input, ctx) {
  const tg = telegramUser(ctx); // Telegram ID faqat tekshirilgan initData'dan
  const user = await registerUser(tg.id, asInput(input));
  return { user: publicUser(user) };
}
