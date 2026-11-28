// Database yordamchilari: SDK obyektlarini bir joydan eksport qiladi.
import { db } from 'sdk';
import { sql, eq, and, or, desc, asc, inArray } from 'sdk/db';

export { db, sql, eq, and, or, desc, asc, inArray };

/** Joriy vaqt — unix sekund. */
export function now() {
  return Math.floor(Date.now() / 1000);
}

/** `.returning().run()` natijasidan birinchi qatorni oladi. */
export function first(result) {
  if (Array.isArray(result)) return result[0];
  if (result && Array.isArray(result.rows)) return result.rows[0];
  return result ?? undefined;
}

/** Raw SQL natijasidagi sonni xavfsiz o'qiydi. */
export function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** O'rtacha baho = yig'indi / soni, 2 xonagacha yaxlitlanadi. Baho bo'lmasa — null. */
export function average(sum, count) {
  const c = num(count);
  if (c <= 0) return null;
  return Math.round((num(sum) / c) * 100) / 100;
}

/** Unique cheklov buzilganini aniqlaydi (parallel so'rovlar uchun). */
export function isUniqueViolation(err) {
  const msg = String(err?.message ?? err ?? '');
  return /UNIQUE constraint failed|SQLITE_CONSTRAINT/i.test(msg);
}
