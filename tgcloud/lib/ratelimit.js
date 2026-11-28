// Oddiy "fixed window" hisoblagich — brute-force va spamdan himoya.
import { db, eq, now } from './database.js';
import { rateLimits } from '../schema.js';

async function read(key) {
  return db.select().from(rateLimits).where(eq(rateLimits.key, key)).get();
}

/** Joriy oynadagi urinishlar soni. */
export async function attempts(key, windowSec) {
  const row = await read(key);
  if (!row || now() - row.windowStart >= windowSec) return 0;
  return row.count;
}

/** Oyna tugashiga qolgan soniyalar. */
export async function retryAfter(key, windowSec) {
  const row = await read(key);
  if (!row) return 0;
  return Math.max(0, row.windowStart + windowSec - now());
}

/** Urinishni qayd qiladi. */
export async function hit(key, windowSec) {
  const ts = now();
  const row = await read(key);
  if (!row || ts - row.windowStart >= windowSec) {
    await db.insert(rateLimits).values({ key, windowStart: ts, count: 1 })
      .onConflictDoUpdate({ target: rateLimits.key, set: { windowStart: ts, count: 1 } }).run();
    return 1;
  }
  await db.update(rateLimits).set({ count: row.count + 1 }).where(eq(rateLimits.key, key)).run();
  return row.count + 1;
}

export async function reset(key) {
  await db.delete(rateLimits).where(eq(rateLimits.key, key)).run();
}
