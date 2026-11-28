import { db, eq, now, first, isUniqueViolation } from './database.js';
import { users } from '../schema.js';
import { fail } from './errors.js';
import * as v from './validation.js';

export async function findUserByTelegramId(telegramId) {
  return db.select().from(users).where(eq(users.telegramId, telegramId)).get();
}

export async function findUserById(id) {
  return db.select().from(users).where(eq(users.id, id)).get();
}

/** Frontendga qaytariladigan xavfsiz ko'rinish (telegram_id chiqarilmaydi). */
export function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    first_name: u.firstName,
    last_name: u.lastName,
    full_name: `${u.firstName} ${u.lastName}`.trim(),
    role: u.role,
    created_at: u.createdAt,
  };
}

/**
 * Yangi profil yaratadi. Bitta Telegram ID uchun faqat bitta profil.
 * @param {number} telegramId — faqat ctx.initData.user.id dan olinadi.
 */
export async function registerUser(telegramId, input) {
  const firstName = v.personName(input.first_name, 'Ism');
  const lastName = v.personName(input.last_name, 'Familiya');
  const role = v.role(input.role);

  const existing = await findUserByTelegramId(telegramId);
  if (existing) fail('Bu Telegram akkaunt uchun profil allaqachon mavjud', 'ALREADY_REGISTERED');

  const ts = now();
  try {
    const row = first(await db.insert(users).values({
      telegramId, firstName, lastName, role, createdAt: ts, updatedAt: ts,
    }).returning().run());
    return row ?? (await findUserByTelegramId(telegramId));
  } catch (err) {
    // Parallel ikki so'rov bo'lsa, UNIQUE(telegram_id) ikkinchisini to'xtatadi.
    if (isUniqueViolation(err)) fail('Bu Telegram akkaunt uchun profil allaqachon mavjud', 'ALREADY_REGISTERED');
    throw err;
  }
}

export async function updateProfile(userId, input) {
  const firstName = v.personName(input.first_name, 'Ism');
  const lastName = v.personName(input.last_name, 'Familiya');
  await db.update(users).set({ firstName, lastName, updatedAt: now() }).where(eq(users.id, userId)).run();
  return findUserById(userId);
}
