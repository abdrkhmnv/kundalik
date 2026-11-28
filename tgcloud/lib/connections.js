// Ustoz ↔ o'quvchi bog'lanishi: kodlar, so'rovlar, tasdiqlash.
//
// Qoidalar:
//  - Kod tasodifiy 6 xonali, 24 soat amal qiladi, ustoz istalgan payt bekor qila oladi.
//  - O'quvchi 15 daqiqada 5 martadan ko'p noto'g'ri kod kirita olmaydi (brute-force).
//  - Kod faqat so'rov yuboradi; bog'lanish FAQAT ustoz tasdiqlagandan keyin faollashadi.
//  - Takroriy (pending) so'rov va mavjud bog'lanish uchun yangi so'rov bloklanadi.
//  - Bir o'quvchi — ko'p ustoz, bir ustoz — ko'p o'quvchi.

import { db, sql, eq, and, now, first, num } from './database.js';
import { connections, connectionCodes, connectionRequests } from '../schema.js';
import { fail } from './errors.js';
import { findUserById } from './users.js';
import * as rl from './ratelimit.js';
import * as notify from './notify.js';
import * as v from './validation.js';
import {
  CODE_LENGTH, CODE_TTL_SECONDS, JOIN_MAX_FAILS, JOIN_WINDOW_SECONDS,
  CODE_GEN_MAX, CODE_GEN_WINDOW_SECONDS,
} from './config.js';

const pairKey = (teacherId, studentId) => `${teacherId}:${studentId}`;

// ---------- Kodlar ----------

function randomCode() {
  const max = 10 ** CODE_LENGTH;
  const c = globalThis.crypto;
  if (c?.getRandomValues) {
    // Rejection sampling: modul bo'yicha og'ishsiz tasodifiy son.
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    do { c.getRandomValues(buf); } while (buf[0] >= limit);
    return String(buf[0] % max).padStart(CODE_LENGTH, '0');
  }
  return String(Math.floor(Math.random() * max)).padStart(CODE_LENGTH, '0');
}

function publicCode(row) {
  if (!row) return null;
  return { code: row.code, expires_at: row.expiresAt, created_at: row.createdAt };
}

async function findLiveCode(code) {
  return db.select().from(connectionCodes)
    .where(and(eq(connectionCodes.code, code), eq(connectionCodes.isActive, true))).get()
    .then((row) => (row && row.expiresAt > now() ? row : null));
}

export async function getActiveCode(teacher) {
  const row = await db.get(sql`
    SELECT id, code, expires_at, created_at FROM connection_codes
    WHERE teacher_id = ${teacher.id} AND is_active = 1 AND expires_at > ${now()}
    ORDER BY id DESC LIMIT 1`);
  return row ? { code: row.code, expires_at: num(row.expires_at), created_at: num(row.created_at) } : null;
}

export async function revokeCodes(teacher) {
  await db.update(connectionCodes).set({ isActive: false })
    .where(and(eq(connectionCodes.teacherId, teacher.id), eq(connectionCodes.isActive, true))).run();
  return { ok: true };
}

/** Yangi kod yaratadi; eski faol kodlar bekor qilinadi. */
export async function generateCode(teacher) {
  const key = `codegen:${teacher.id}`;
  if ((await rl.attempts(key, CODE_GEN_WINDOW_SECONDS)) >= CODE_GEN_MAX) {
    fail('Juda ko‘p yangi kod yaratildi. Birozdan so‘ng urinib ko‘ring.', 'TOO_MANY');
  }
  await rl.hit(key, CODE_GEN_WINDOW_SECONDS);

  let code = null;
  for (let i = 0; i < 20; i++) {
    const candidate = randomCode();
    if (!(await findLiveCode(candidate))) { code = candidate; break; }
  }
  if (!code) fail('Kod yaratib bo‘lmadi, qayta urinib ko‘ring', 'RETRY');

  await revokeCodes(teacher);
  const ts = now();
  const row = first(await db.insert(connectionCodes).values({
    teacherId: teacher.id, code, expiresAt: ts + CODE_TTL_SECONDS, isActive: true, createdAt: ts,
  }).returning().run());
  return publicCode(row ?? { code, expiresAt: ts + CODE_TTL_SECONDS, createdAt: ts });
}

// ---------- Bog'lanishlar ----------

export async function isConnected(teacherId, studentId) {
  const row = await db.select().from(connections).where(eq(connections.pairKey, pairKey(teacherId, studentId))).get();
  return row?.status === 'active';
}

/** Ikki foydalanuvchi bog'langanmi (rolga qarab tartib). */
export async function requireConnection(teacherId, studentId) {
  if (!(await isConnected(teacherId, studentId))) fail('Bu o‘quvchi siz bilan bog‘lanmagan', 'NOT_CONNECTED');
}

// ---------- So'rovlar ----------

async function pendingRequest(teacherId, studentId) {
  return db.select().from(connectionRequests).where(and(
    eq(connectionRequests.teacherId, teacherId),
    eq(connectionRequests.studentId, studentId),
    eq(connectionRequests.status, 'pending'),
  )).get();
}

/** O'quvchi kod orqali so'rov yuboradi. */
export async function submitJoinRequest(student, input) {
  const key = `join:${student.id}`;
  if ((await rl.attempts(key, JOIN_WINDOW_SECONDS)) >= JOIN_MAX_FAILS) {
    const wait = Math.ceil((await rl.retryAfter(key, JOIN_WINDOW_SECONDS)) / 60);
    fail(`Juda ko‘p noto‘g‘ri urinish. ${wait} daqiqadan so‘ng qayta urinib ko‘ring.`, 'TOO_MANY');
  }
  const code = v.code(input.code);

  const codeRow = await findLiveCode(code);
  const teacher = codeRow ? await findUserById(codeRow.teacherId) : null;
  if (!codeRow || !teacher || teacher.role !== 'teacher') {
    const n = await rl.hit(key, JOIN_WINDOW_SECONDS);
    const left = Math.max(0, JOIN_MAX_FAILS - n);
    fail(`Kod noto‘g‘ri yoki muddati o‘tgan.${left ? ` Qolgan urinishlar: ${left}` : ''}`, 'INVALID_CODE');
  }

  if (await isConnected(teacher.id, student.id)) fail('Siz bu ustozga allaqachon ulangansiz', 'ALREADY_CONNECTED');
  if (await pendingRequest(teacher.id, student.id)) fail('So‘rov allaqachon yuborilgan. Ustoz javobini kuting.', 'DUPLICATE');

  const ts = now();
  const row = first(await db.insert(connectionRequests).values({
    teacherId: teacher.id, studentId: student.id, codeId: codeRow.id,
    status: 'pending', createdAt: ts, updatedAt: ts,
  }).returning().run()) ?? (await pendingRequest(teacher.id, student.id));

  // Ustozga bildirishnoma (inline tugmalar bilan).
  const keyboard = [[
    { text: '✅ Tasdiqlash', callback_data: `rq:a:${row.id}` },
    { text: '❌ Rad etish', callback_data: `rq:r:${row.id}` },
  ]];
  const open = await notify.openAppButton(teacher.telegramId, '📖 Kundalikni ochish');
  if (open) keyboard.push([open]);
  await notify.send(teacher.telegramId,
    `🔔 <b>Yangi ulanish so‘rovi</b>\n\n👤 ${notify.escapeHtml(student.firstName)} ${notify.escapeHtml(student.lastName)} sizga o‘quvchi sifatida ulanmoqchi.`,
    { reply_markup: { inline_keyboard: keyboard } });

  return {
    id: row.id,
    status: 'pending',
    teacher: { id: teacher.id, full_name: `${teacher.firstName} ${teacher.lastName}` },
    created_at: ts,
  };
}

export async function cancelJoinRequest(student, input) {
  const requestId = v.id(input.id, 'So‘rov');
  const req = await db.select().from(connectionRequests)
    .where(and(eq(connectionRequests.id, requestId), eq(connectionRequests.studentId, student.id))).get();
  if (!req) fail('So‘rov topilmadi', 'NOT_FOUND');
  if (req.status !== 'pending') fail('Bu so‘rov allaqachon ko‘rib chiqilgan', 'ALREADY_HANDLED');
  await db.update(connectionRequests).set({ status: 'cancelled', updatedAt: now() })
    .where(eq(connectionRequests.id, requestId)).run();
  return { id: requestId, status: 'cancelled' };
}

/** Ustoz so'rovni tasdiqlaydi ('approve') yoki rad etadi ('reject'). */
export async function respondJoinRequest(teacher, input) {
  const requestId = v.id(input.id, 'So‘rov');
  const action = input.action;
  if (action !== 'approve' && action !== 'reject') fail('Noto‘g‘ri amal', 'BAD_INPUT');

  const req = await db.select().from(connectionRequests)
    .where(and(eq(connectionRequests.id, requestId), eq(connectionRequests.teacherId, teacher.id))).get();
  if (!req) fail('So‘rov topilmadi', 'NOT_FOUND');
  if (req.status !== 'pending') {
    fail(req.status === 'approved' ? 'So‘rov allaqachon tasdiqlangan' : 'So‘rov allaqachon ko‘rib chiqilgan', 'ALREADY_HANDLED');
  }
  const student = await findUserById(req.studentId);
  if (!student || student.role !== 'student') {
    await db.update(connectionRequests).set({ status: 'rejected', updatedAt: now() }).where(eq(connectionRequests.id, requestId)).run();
    fail('O‘quvchi topilmadi', 'NOT_FOUND');
  }

  const ts = now();
  const status = action === 'approve' ? 'approved' : 'rejected';
  await db.update(connectionRequests).set({ status, updatedAt: ts }).where(eq(connectionRequests.id, requestId)).run();

  if (status === 'approved') {
    await db.insert(connections).values({
      teacherId: teacher.id, studentId: student.id, pairKey: pairKey(teacher.id, student.id),
      status: 'active', createdAt: ts, updatedAt: ts,
    }).onConflictDoUpdate({ target: connections.pairKey, set: { status: 'active', updatedAt: ts } }).run();
  }

  const tName = `${notify.escapeHtml(teacher.firstName)} ${notify.escapeHtml(teacher.lastName)}`;
  await notify.send(student.telegramId, status === 'approved'
    ? `✅ Ustoz <b>${tName}</b> ulanish so‘rovingizni tasdiqladi. Endi baholaringizni Kundalikda kuzatishingiz mumkin.`
    : `❌ Ustoz <b>${tName}</b> ulanish so‘rovingizni rad etdi.`);

  return {
    id: requestId,
    status,
    student: { id: student.id, full_name: `${student.firstName} ${student.lastName}` },
  };
}

/** Ustoz: kelgan so'rovlar (standart — kutilayotganlar). O'quvchi: o'z so'rovlari. */
export async function listRequests(user) {
  if (user.role === 'teacher') {
    const rows = await db.all(sql`
      SELECT r.id AS id, r.status AS status, r.created_at AS created_at,
             u.id AS student_id, u.first_name AS first_name, u.last_name AS last_name
      FROM connection_requests r
      JOIN users u ON u.id = r.student_id
      WHERE r.teacher_id = ${user.id} AND r.status = 'pending'
      ORDER BY r.id DESC LIMIT 100`);
    return rows.map((r) => ({
      id: num(r.id), status: r.status, created_at: num(r.created_at),
      student: { id: num(r.student_id), full_name: `${r.first_name} ${r.last_name}` },
    }));
  }
  const rows = await db.all(sql`
    SELECT r.id AS id, r.status AS status, r.created_at AS created_at, r.updated_at AS updated_at,
           u.id AS teacher_id, u.first_name AS first_name, u.last_name AS last_name
    FROM connection_requests r
    JOIN users u ON u.id = r.teacher_id
    WHERE r.student_id = ${user.id}
    ORDER BY r.id DESC LIMIT 30`);
  return rows.map((r) => ({
    id: num(r.id), status: r.status, created_at: num(r.created_at), updated_at: num(r.updated_at),
    teacher: { id: num(r.teacher_id), full_name: `${r.first_name} ${r.last_name}` },
  }));
}

/** Ustoz: o'quvchilar ro'yxati. O'quvchi: ustozlar ro'yxati. Har biri bilan qisqa statistika. */
export async function listConnections(user) {
  const isTeacher = user.role === 'teacher';
  const rows = isTeacher
    ? await db.all(sql`
        SELECT u.id AS id, u.first_name AS first_name, u.last_name AS last_name, c.created_at AS since,
               (SELECT COUNT(*) FROM grades g WHERE g.teacher_id = c.teacher_id AND g.student_id = c.student_id) AS grade_count,
               (SELECT SUM(g.grade) FROM grades g WHERE g.teacher_id = c.teacher_id AND g.student_id = c.student_id) AS grade_sum
        FROM connections c JOIN users u ON u.id = c.student_id
        WHERE c.teacher_id = ${user.id} AND c.status = 'active'
        ORDER BY u.first_name COLLATE NOCASE, u.last_name COLLATE NOCASE`)
    : await db.all(sql`
        SELECT u.id AS id, u.first_name AS first_name, u.last_name AS last_name, c.created_at AS since,
               (SELECT COUNT(*) FROM grades g WHERE g.teacher_id = c.teacher_id AND g.student_id = c.student_id) AS grade_count,
               (SELECT SUM(g.grade) FROM grades g WHERE g.teacher_id = c.teacher_id AND g.student_id = c.student_id) AS grade_sum
        FROM connections c JOIN users u ON u.id = c.teacher_id
        WHERE c.student_id = ${user.id} AND c.status = 'active'
        ORDER BY u.first_name COLLATE NOCASE, u.last_name COLLATE NOCASE`);
  return rows.map((r) => {
    const count = num(r.grade_count);
    return {
      id: num(r.id),
      full_name: `${r.first_name} ${r.last_name}`,
      first_name: r.first_name,
      last_name: r.last_name,
      since: num(r.since),
      grade_count: count,
      average: count ? Math.round((num(r.grade_sum) / count) * 100) / 100 : null,
    };
  });
}

/** Ustoz o'quvchini bog'lanishdan chiqaradi (baholar tarixi saqlanadi). */
export async function removeStudent(teacher, input) {
  const studentId = v.id(input.student_id, 'O‘quvchi');
  await requireConnection(teacher.id, studentId);
  await db.update(connections).set({ status: 'removed', updatedAt: now() })
    .where(eq(connections.pairKey, pairKey(teacher.id, studentId))).run();
  return { student_id: studentId, status: 'removed' };
}
