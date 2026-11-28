// Mini App ochilganda chaqiriladi: foydalanuvchi ro'yxatdan o'tganmi?
import { currentUser, telegramUser } from '../lib/auth.js';
import { publicUser } from '../lib/users.js';
import { botUsername } from '../lib/notify.js';

export default async function (input, ctx) {
  const tg = telegramUser(ctx);
  const user = await currentUser(ctx);
  return {
    registered: Boolean(user),
    user: publicUser(user),
    // Ro'yxatdan o'tish formasini to'ldirish uchun Telegram ismi (faqat taklif sifatida)
    suggested: user ? null : { first_name: tg.first_name ?? '', last_name: tg.last_name ?? '' },
    bot_username: await botUsername(),
  };
}
