// Autentifikatsiya va rol tekshiruvi.
//
// Telegram Serverless endpointga kelgan har bir chaqiruvning initData imzosini
// kodimiz ishga tushishidan OLDIN tekshiradi (yaroqsiz bo'lsa — 401).
// Biz faqat `ctx.initData.user.id` ga tayanamiz va frontend `input` ichida
// yuborgan hech qanday Telegram ID'ga ishonmaymiz.

import { fail } from './errors.js';
import { findUserByTelegramId } from './users.js';

/** Platforma tekshirgan Telegram foydalanuvchisini qaytaradi. */
export function telegramUser(ctx) {
  const user = ctx?.initData?.user;
  if (!user || !Number.isSafeInteger(user.id) || user.id <= 0) {
    fail('Avtorizatsiyadan o‘tilmadi. Mini App’ni bot orqali qayta oching.', 'UNAUTHORIZED');
  }
  return user;
}

/** Ro'yxatdan o'tgan foydalanuvchi yoki null. */
export async function currentUser(ctx) {
  const tg = telegramUser(ctx);
  return (await findUserByTelegramId(tg.id)) ?? null;
}

/**
 * Ro'yxatdan o'tgan foydalanuvchini talab qiladi.
 * @param {'teacher'|'student'} [role] — berilsa, rol qat'iy tekshiriladi.
 */
export async function requireUser(ctx, role) {
  const user = await currentUser(ctx);
  if (!user) fail('Avval ro‘yxatdan o‘ting', 'NOT_REGISTERED');
  if (role && user.role !== role) {
    fail(role === 'teacher' ? 'Bu amal faqat ustozlar uchun' : 'Bu amal faqat o‘quvchilar uchun', 'FORBIDDEN');
  }
  return user;
}

export const requireTeacher = (ctx) => requireUser(ctx, 'teacher');
export const requireStudent = (ctx) => requireUser(ctx, 'student');
