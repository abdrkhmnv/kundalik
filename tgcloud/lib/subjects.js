// Fanlar: har bir foydalanuvchi (ustoz ham, o'quvchi ham) o'z fanlarini mustaqil boshqaradi.
// O'quvchi qo'shgan fan ustozning fanlar ro'yxatiga qo'shilmaydi. Ustoz baho qo'yishi mumkin bo'lgan
// fanlar: o'zining fanlari + baholanayotgan (ulangan) o'quvchining o'z fanlari (getGradableSubject).

import { db, sql, eq, and, now, first, num, isUniqueViolation } from './database.js';
import { subjects, grades } from '../schema.js';
import { fail } from './errors.js';
import { MAX_SUBJECTS_PER_USER } from './config.js';
import * as v from './validation.js';

const ownerKey = (ownerId, name) => `${ownerId}:${name.toLocaleLowerCase('uz')}`;

export function publicSubject(s) {
  return s ? { id: s.id, name: s.name, created_at: s.createdAt } : null;
}

/** Foydalanuvchi fanlari + har biridagi baholar soni. */
export async function listSubjects(user) {
  if (user.role === 'teacher') {
    const rows = await db.all(sql`
      SELECT s.id AS id, s.name AS name, s.created_at AS created_at,
             COUNT(g.id) AS grade_count,
             SUM(g.grade) AS grade_sum
      FROM subjects s
      LEFT JOIN grades g ON g.subject_id = s.id AND g.teacher_id = ${user.id}
      WHERE s.owner_id = ${user.id}
      GROUP BY s.id
      ORDER BY s.name COLLATE NOCASE ASC`);
    return rows.map((r) => ({
      id: num(r.id), name: r.name, created_at: num(r.created_at),
      grade_count: num(r.grade_count),
      average: num(r.grade_count) ? Math.round((num(r.grade_sum) / num(r.grade_count)) * 100) / 100 : null,
    }));
  }
  // O'quvchi: o'z fanlari + ustozlar shu fanlarga qo'ygan baholar soni
  const rows = await db.all(sql`
    SELECT s.id AS id, s.name AS name, s.created_at AS created_at,
           COUNT(g.id) AS grade_count, SUM(g.grade) AS grade_sum
    FROM subjects s
    LEFT JOIN grades g ON g.subject_id = s.id AND g.student_id = ${user.id}
    WHERE s.owner_id = ${user.id}
    GROUP BY s.id
    ORDER BY s.name COLLATE NOCASE ASC`);
  return rows.map((r) => ({
    id: num(r.id), name: r.name, created_at: num(r.created_at),
    grade_count: num(r.grade_count),
    average: num(r.grade_count) ? Math.round((num(r.grade_sum) / num(r.grade_count)) * 100) / 100 : null,
  }));
}

export async function getOwnSubject(ownerId, subjectId) {
  const s = await db.select().from(subjects)
    .where(and(eq(subjects.id, subjectId), eq(subjects.ownerId, ownerId))).get();
  if (!s) fail('Fan topilmadi', 'NOT_FOUND');
  return s;
}

/**
 * Ustoz shu o'quvchiga baho qo'yishi mumkin bo'lgan fan: ustozning o'z fani
 * yoki o'quvchining o'z fani. Ulanish alohida tekshiriladi (requireConnection).
 */
export async function getGradableSubject(teacherId, studentId, subjectId) {
  const s = await db.select().from(subjects).where(eq(subjects.id, subjectId)).get();
  if (!s || (s.ownerId !== teacherId && s.ownerId !== studentId)) fail('Fan topilmadi', 'NOT_FOUND');
  return s;
}

/** Ustozga ulangan barcha o'quvchilarning o'z fanlari: [{ id, name, owner_id }]. */
export async function subjectsOfStudents(teacherId) {
  const rows = await db.all(sql`
    SELECT s.id AS id, s.name AS name, s.owner_id AS owner_id
    FROM subjects s
    JOIN connections c ON c.student_id = s.owner_id AND c.teacher_id = ${teacherId} AND c.status = 'active'
    ORDER BY s.name COLLATE NOCASE ASC`);
  return rows.map((r) => ({ id: num(r.id), name: r.name, owner_id: num(r.owner_id) }));
}

async function ensureUniqueName(ownerId, name, exceptId = null) {
  const dup = await db.select().from(subjects).where(eq(subjects.ownerKey, ownerKey(ownerId, name))).get();
  if (dup && dup.id !== exceptId) fail('Bunday nomli fan allaqachon mavjud', 'DUPLICATE');
}

export async function createSubject(user, input) {
  const name = v.subjectName(input.name);
  const total = await db.$count(subjects, eq(subjects.ownerId, user.id));
  if (total >= MAX_SUBJECTS_PER_USER) fail(`Ko‘pi bilan ${MAX_SUBJECTS_PER_USER} ta fan qo‘shish mumkin`, 'LIMIT');
  await ensureUniqueName(user.id, name);
  const ts = now();
  try {
    const row = first(await db.insert(subjects).values({
      ownerId: user.id, name, ownerKey: ownerKey(user.id, name), createdAt: ts, updatedAt: ts,
    }).returning().run());
    return publicSubject(row);
  } catch (err) {
    if (isUniqueViolation(err)) fail('Bunday nomli fan allaqachon mavjud', 'DUPLICATE');
    throw err;
  }
}

export async function renameSubject(user, input) {
  const subjectId = v.id(input.id, 'Fan');
  const name = v.subjectName(input.name);
  await getOwnSubject(user.id, subjectId);
  await ensureUniqueName(user.id, name, subjectId);
  try {
    await db.update(subjects)
      .set({ name, ownerKey: ownerKey(user.id, name), updatedAt: now() })
      .where(and(eq(subjects.id, subjectId), eq(subjects.ownerId, user.id))).run();
  } catch (err) {
    if (isUniqueViolation(err)) fail('Bunday nomli fan allaqachon mavjud', 'DUPLICATE');
    throw err;
  }
  return publicSubject(await getOwnSubject(user.id, subjectId));
}

/**
 * Fanni o'chiradi. Foreign key yo'qligi sababli, ustoz fani o'chirilganda
 * shu fan bo'yicha qo'yilgan baholar ham kod orqali o'chiriladi (yetim yozuv qolmaydi).
 */
export async function deleteSubject(user, input) {
  const subjectId = v.id(input.id, 'Fan');
  await getOwnSubject(user.id, subjectId);
  let removedGrades = 0;
  if (user.role === 'teacher') {
    removedGrades = await db.$count(grades, and(eq(grades.subjectId, subjectId), eq(grades.teacherId, user.id)));
    await db.delete(grades).where(and(eq(grades.subjectId, subjectId), eq(grades.teacherId, user.id))).run();
  } else {
    // O'quvchi baholarni o'chira olmaydi: fanga ustoz baho qo'ygan bo'lsa, fan o'chirilmaydi.
    const graded = await db.$count(grades, eq(grades.subjectId, subjectId));
    if (graded > 0) fail(`Bu fanga ustoz ${graded} ta baho qo‘ygan, shuning uchun uni o‘chirib bo‘lmaydi. Nomini o‘zgartirishingiz mumkin.`, 'HAS_GRADES');
  }
  await db.delete(subjects).where(and(eq(subjects.id, subjectId), eq(subjects.ownerId, user.id))).run();
  return { id: subjectId, removed_grades: removedGrades };
}
