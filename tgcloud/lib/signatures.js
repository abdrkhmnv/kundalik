// Ustoz imzosi: barmoq/stilus bilan chiziladi, server tekshirib SVG path sifatida saqlaydi.
//
// Mijozdan faqat nuqtalar keladi: strokes = [[[x, y], [x, y], ...], ...]
// (x: 0..1000, y: 0..400, butun sonlar). Path satrini SERVER quradi — shuning uchun
// saqlangan qiymatda faqat "M", "L" va raqamlar bo'ladi (XSS/inyeksiya imkonsiz).

import { db, sql, eq, now, first, num } from './database.js';
import { signatures } from '../schema.js';
import { fail } from './errors.js';
import * as rl from './ratelimit.js';
import {
  SIGNATURE_WIDTH, SIGNATURE_HEIGHT, SIGNATURE_MAX_STROKES, SIGNATURE_MAX_POINTS,
  SIGNATURE_MIN_POINTS, SIGNATURE_SAVE_MAX, SIGNATURE_SAVE_WINDOW_SECONDS,
} from './config.js';

const PATH_RE = /^[ML0-9 ]+$/;

function isCoord(v, max) {
  return Number.isInteger(v) && v >= 0 && v <= max;
}

/** Nuqtalarni tekshiradi va ixcham SVG path quradi. */
export function buildPath(strokes) {
  if (!Array.isArray(strokes) || strokes.length === 0) fail('Imzo chizilmagan', 'BAD_SIGNATURE');
  if (strokes.length > SIGNATURE_MAX_STROKES) fail('Imzo juda murakkab. Soddaroq chizing.', 'BAD_SIGNATURE');
  let total = 0;
  const parts = [];
  for (const stroke of strokes) {
    if (!Array.isArray(stroke) || stroke.length === 0) fail('Imzo ma’lumoti noto‘g‘ri', 'BAD_SIGNATURE');
    total += stroke.length;
    if (total > SIGNATURE_MAX_POINTS) fail('Imzo juda murakkab. Soddaroq chizing.', 'BAD_SIGNATURE');
    let prev = null;
    const cmds = [];
    for (const pt of stroke) {
      if (!Array.isArray(pt) || pt.length !== 2 || !isCoord(pt[0], SIGNATURE_WIDTH) || !isCoord(pt[1], SIGNATURE_HEIGHT)) {
        fail('Imzo ma’lumoti noto‘g‘ri', 'BAD_SIGNATURE');
      }
      // Juda yaqin nuqtalarni tashlab yuboramiz (hajmni kamaytirish)
      if (prev && Math.abs(pt[0] - prev[0]) + Math.abs(pt[1] - prev[1]) < 3) continue;
      cmds.push(`${prev ? 'L' : 'M'}${pt[0]} ${pt[1]}`);
      prev = pt;
    }
    // Bitta nuqtali chiziq (nuqta) ham ko'rinsin
    if (cmds.length === 1) cmds.push(`L${Math.min(prev[0] + 1, SIGNATURE_WIDTH)} ${prev[1]}`);
    parts.push(cmds.join(''));
  }
  if (total < SIGNATURE_MIN_POINTS) fail('Imzo juda qisqa. To‘liqroq chizing.', 'BAD_SIGNATURE');
  const path = parts.join('');
  if (!PATH_RE.test(path)) fail('Imzo ma’lumoti noto‘g‘ri', 'BAD_SIGNATURE');
  return path;
}

export function publicSignature(row) {
  if (!row) return null;
  const path = String(row.path ?? '');
  return { id: num(row.id), path: PATH_RE.test(path) ? path : '', created_at: num(row.created_at ?? row.createdAt) };
}

/** Foydalanuvchining joriy (oxirgi) imzosi yoki null. */
export async function currentSignature(userId) {
  const row = await db.get(sql`
    SELECT id, path, created_at FROM signatures WHERE user_id = ${userId} ORDER BY id DESC LIMIT 1`);
  return row ? publicSignature(row) : null;
}

/** Baho qo'yish uchun imzo shart. */
export async function requireSignature(userId) {
  const sig = await currentSignature(userId);
  if (!sig) fail('Baho qo‘yish uchun avval imzongizni chizing', 'NO_SIGNATURE');
  return sig;
}

export async function saveSignature(user, input) {
  const key = `sign:${user.id}`;
  if ((await rl.attempts(key, SIGNATURE_SAVE_WINDOW_SECONDS)) >= SIGNATURE_SAVE_MAX) {
    fail('Imzo juda ko‘p marta o‘zgartirildi. Keyinroq urinib ko‘ring.', 'TOO_MANY');
  }
  const path = buildPath(input.strokes);
  await rl.hit(key, SIGNATURE_SAVE_WINDOW_SECONDS);
  const ts = now();
  const row = first(await db.insert(signatures).values({ userId: user.id, path, createdAt: ts }).returning().run());
  return row ? publicSignature(row) : currentSignature(user.id);
}

export async function signatureById(id) {
  const row = await db.select().from(signatures).where(eq(signatures.id, id)).get();
  return row ? publicSignature(row) : null;
}
