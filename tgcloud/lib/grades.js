// Baholash: faqat ustoz, faqat bog'langan o'quvchiga, faqat o'z fani bo'yicha, faqat 0..5.

import { db, sql, eq, and, now, first, num } from './database.js';
import { grades } from '../schema.js';
import { fail } from './errors.js';
import { getGradableSubject } from './subjects.js';
import { requireConnection, isConnected } from './connections.js';
import { findUserById } from './users.js';
import * as notify from './notify.js';
import { requireSignature, signatureById } from './signatures.js';
import * as v from './validation.js';
import { PAGE_SIZE_MAX, TIMEZONE_OFFSET_MINUTES } from './config.js';

// Barcha ro'yxatlar uchun yagona SELECT (fan, ustoz va o'quvchi nomlari bilan).
function mapRow(r) {
  return {
    id: num(r.id),
    grade: num(r.grade),
    comment: r.comment ?? '',
    graded_at: num(r.graded_at) || num(r.created_at), // baho sanasi va vaqti (o'zgarmas)
    created_at: num(r.created_at),                     // yozuv yaratilgan payt
    updated_at: num(r.updated_at),
    signed: num(r.signature_id) > 0,
    subject: { id: num(r.subject_id), name: r.subject_name ?? 'O‘chirilgan fan' },
    teacher: { id: num(r.teacher_id), full_name: `${r.t_first ?? ''} ${r.t_last ?? ''}`.trim() },
    student: { id: num(r.student_id), full_name: `${r.s_first ?? ''} ${r.s_last ?? ''}`.trim() },
  };
}

async function getOwnGrade(teacherId, gradeId) {
  const g = await db.select().from(grades).where(and(eq(grades.id, gradeId), eq(grades.teacherId, teacherId))).get();
  if (!g) fail('Baho topilmadi', 'NOT_FOUND');
  return g;
}

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
function formatLocal(ts) {
  const d = new Date((ts + TIMEZONE_OFFSET_MINUTES * 60) * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}, ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

export async function getGradeView(gradeId) {
  const r = await db.get(sql`
    SELECT g.id AS id, g.grade AS grade, g.comment AS comment, g.graded_at AS graded_at, g.signature_id AS signature_id, g.created_at AS created_at, g.updated_at AS updated_at,
           g.subject_id AS subject_id, s.name AS subject_name,
           g.teacher_id AS teacher_id, t.first_name AS t_first, t.last_name AS t_last,
           g.student_id AS student_id, st.first_name AS s_first, st.last_name AS s_last
    FROM grades g
    LEFT JOIN subjects s ON s.id = g.subject_id
    LEFT JOIN users t ON t.id = g.teacher_id
    LEFT JOIN users st ON st.id = g.student_id
    WHERE g.id = ${gradeId}`);
  return r ? mapRow(r) : null;
}

export async function createGrade(teacher, input) {
  const studentId = v.id(input.student_id, 'O‘quvchi');
  const subjectId = v.id(input.subject_id, 'Fan');
  const value = v.grade(input.grade);
  const text = v.comment(input.comment);
  // Sana va vaqt — faqat server vaqti; mijoz belgilay olmaydi va keyin o'zgartirilmaydi.
  if (input.graded_at !== undefined) fail('Baho sanasi va vaqti avtomatik yoziladi, uni belgilab bo‘lmaydi', 'DATE_LOCKED');
  const ts = now();
  const gradedAt = ts;

  await requireConnection(teacher.id, studentId);
  // Ustozning o'z fani yoki shu o'quvchining o'z fani
  const subject = await getGradableSubject(teacher.id, studentId, subjectId);
  // Har bir baho ustozning joriy imzosi bilan tasdiqlanadi
  const signature = await requireSignature(teacher.id);

  const row = first(await db.insert(grades).values({
    teacherId: teacher.id, studentId, subjectId, grade: value, comment: text,
    gradedAt, signatureId: signature.id, createdAt: ts, updatedAt: ts,
  }).returning().run());

  const student = await findUserById(studentId);
  if (student && input.notify !== false) {
    const open = await notify.openAppButton(student.telegramId, '📖 Baholarni ko‘rish');
    await notify.send(student.telegramId,
      `⭐ <b>Yangi baho: ${value}</b>\n📘 ${notify.escapeHtml(subject.name)}\n📅 ${formatLocal(gradedAt)}\n👤 ${notify.escapeHtml(teacher.firstName)} ${notify.escapeHtml(teacher.lastName)} ✍️ imzolangan${text ? `\n💬 ${notify.escapeHtml(text)}` : ''}`,
      open ? { reply_markup: { inline_keyboard: [[open]] } } : {});
  }
  return getGradeView(row?.id ?? (await db.get(sql`SELECT last_insert_rowid() AS id`)).id);
}

export async function updateGrade(teacher, input) {
  const gradeId = v.id(input.id, 'Baho');
  const current = await getOwnGrade(teacher.id, gradeId);
  // Tahrirlangan baho ustozning joriy imzosi bilan qayta tasdiqlanadi
  const patch = { updatedAt: now(), signatureId: (await requireSignature(teacher.id)).id };
  if (input.grade !== undefined) patch.grade = v.grade(input.grade);
  if (input.comment !== undefined) patch.comment = v.comment(input.comment);
  if (input.graded_at !== undefined) fail('Baho sanasi va vaqtini o‘zgartirib bo‘lmaydi', 'DATE_LOCKED');
  if (input.subject_id !== undefined) {
    const subjectId = v.id(input.subject_id, 'Fan');
    await getGradableSubject(teacher.id, current.studentId, subjectId);
    patch.subjectId = subjectId;
  }
  await db.update(grades).set(patch).where(and(eq(grades.id, current.id), eq(grades.teacherId, teacher.id))).run();
  return getGradeView(gradeId);
}

export async function deleteGrade(teacher, input) {
  const gradeId = v.id(input.id, 'Baho');
  await getOwnGrade(teacher.id, gradeId);
  await db.delete(grades).where(and(eq(grades.id, gradeId), eq(grades.teacherId, teacher.id))).run();
  return { id: gradeId, deleted: true };
}

/**
 * Baholar ro'yxati. Ko'rish huquqi:
 *  - ustoz, student_id bilan va o'quvchi unga ULANGAN bo'lsa: o'quvchining BARCHA
 *    ustozlardan olgan baholari (ixtiyoriy: teacher_id, subject_id);
 *  - ustoz, aks holda: faqat o'zi qo'ygan baholar;
 *  - o'quvchi: faqat o'ziga qo'yilgan baholar (ixtiyoriy: teacher_id, subject_id).
 * `editable` — bahoni shu foydalanuvchi tahrirlay oladimi (faqat o'zi qo'ygan baho).
 */
export async function listGrades(user, input = {}) {
  const subjectId = v.optionalId(input.subject_id, 'Fan');
  const limit = v.limit(input.limit, 30, PAGE_SIZE_MAX);
  const offset = v.offset(input.offset);

  let teacherId, studentId;
  if (user.role === 'teacher') {
    studentId = v.optionalId(input.student_id, 'O‘quvchi');
    const teacherFilter = v.optionalId(input.teacher_id, 'Ustoz');
    teacherId = studentId && (await isConnected(user.id, studentId)) ? teacherFilter : user.id;
  } else {
    studentId = user.id;
    teacherId = v.optionalId(input.teacher_id, 'Ustoz');
  }

  const rows = await db.all(sql`
    SELECT g.id AS id, g.grade AS grade, g.comment AS comment, g.graded_at AS graded_at, g.signature_id AS signature_id, g.created_at AS created_at, g.updated_at AS updated_at,
           g.subject_id AS subject_id, s.name AS subject_name,
           g.teacher_id AS teacher_id, t.first_name AS t_first, t.last_name AS t_last,
           g.student_id AS student_id, st.first_name AS s_first, st.last_name AS s_last
    FROM grades g
    LEFT JOIN subjects s ON s.id = g.subject_id
    LEFT JOIN users t ON t.id = g.teacher_id
    LEFT JOIN users st ON st.id = g.student_id
    WHERE (${teacherId} IS NULL OR g.teacher_id = ${teacherId})
      AND (${studentId} IS NULL OR g.student_id = ${studentId})
      AND (${subjectId} IS NULL OR g.subject_id = ${subjectId})
    ORDER BY COALESCE(g.graded_at, g.created_at) DESC, g.id DESC
    LIMIT ${limit + 1} OFFSET ${offset}`);

  const items = rows.slice(0, limit).map((r) => {
    const g = mapRow(r);
    g.editable = user.role === 'teacher' && g.teacher.id === user.id;
    return g;
  });
  return { items, has_more: rows.length > limit, next_offset: offset + items.length };
}

/**
 * Bitta baho tafsiloti imzo bilan. Ko'rish huquqi: o'quvchining o'zi, bahoni qo'ygan ustoz
 * yoki o'quvchiga ulangan ustoz.
 */
export async function getGradeDetail(user, input) {
  const gradeId = v.id(input.id, 'Baho');
  const g = await db.select().from(grades).where(eq(grades.id, gradeId)).get();
  const allowed = g && (
    (user.role === 'student' && g.studentId === user.id)
    || (user.role === 'teacher' && (g.teacherId === user.id || (await isConnected(user.id, g.studentId))))
  );
  if (!allowed) fail('Baho topilmadi', 'NOT_FOUND');
  const view = await getGradeView(gradeId);
  view.editable = user.role === 'teacher' && g.teacherId === user.id;
  view.signature = g.signatureId ? await signatureById(g.signatureId) : null;
  return view;
}
