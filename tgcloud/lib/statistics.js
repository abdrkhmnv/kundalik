// Statistika — har doim real database ma'lumotlaridan hisoblanadi.
// O'rtacha baho = baholar yig'indisi / baholar soni.

import { db, sql, num, average } from './database.js';
import { listGrades } from './grades.js';

function summary(r) {
  const count = num(r?.c);
  return {
    total: count,
    sum: num(r?.s),
    average: average(r?.s, count),
    highest: count ? num(r?.hi) : null,
    lowest: count ? num(r?.lo) : null,
  };
}

/**
 * Baholar taqsimoti: massiv [0 lar soni, 1 lar soni, ..., 5 lar soni].
 * MUHIM: tgcloud javobni o'girishda raqamli kalitli obyektlarni ({0: n})
 * qabul qilmaydi ("v8::Object key is not a string"), shuning uchun massiv.
 */
function distribution(rows) {
  const d = [0, 0, 0, 0, 0, 0];
  for (const r of rows) {
    const g = num(r.grade, -1);
    if (g >= 0 && g <= 5) d[g] = num(r.c);
  }
  return d;
}

/**
 * O'quvchi statistikasi. teacherId berilsa — faqat shu ustoz qo'ygan baholar
 * (ustoz o'z o'quvchisini ko'rganda ishlatiladi).
 */
export async function studentStats(studentId, teacherId = null) {
  const t = teacherId;
  const totals = await db.get(sql`
    SELECT COUNT(*) AS c, SUM(grade) AS s, MAX(grade) AS hi, MIN(grade) AS lo
    FROM grades WHERE student_id = ${studentId} AND (${t} IS NULL OR teacher_id = ${t})`);

  const bySubject = await db.all(sql`
    SELECT g.subject_id AS subject_id, s.name AS subject_name,
           g.teacher_id AS teacher_id, u.first_name AS t_first, u.last_name AS t_last,
           COUNT(*) AS c, SUM(g.grade) AS s, MAX(g.grade) AS hi, MIN(g.grade) AS lo, MAX(COALESCE(g.graded_at, g.created_at)) AS last_at
    FROM grades g
    LEFT JOIN subjects s ON s.id = g.subject_id
    LEFT JOIN users u ON u.id = g.teacher_id
    WHERE g.student_id = ${studentId} AND (${t} IS NULL OR g.teacher_id = ${t})
    GROUP BY g.subject_id, g.teacher_id
    ORDER BY s.name COLLATE NOCASE`);

  const byTeacher = await db.all(sql`
    SELECT g.teacher_id AS teacher_id, u.first_name AS t_first, u.last_name AS t_last,
           COUNT(*) AS c, SUM(g.grade) AS s, MAX(g.grade) AS hi, MIN(g.grade) AS lo
    FROM grades g LEFT JOIN users u ON u.id = g.teacher_id
    WHERE g.student_id = ${studentId} AND (${t} IS NULL OR g.teacher_id = ${t})
    GROUP BY g.teacher_id
    ORDER BY u.first_name COLLATE NOCASE`);

  const dist = await db.all(sql`
    SELECT grade, COUNT(*) AS c FROM grades
    WHERE student_id = ${studentId} AND (${t} IS NULL OR teacher_id = ${t})
    GROUP BY grade`);

  const recent = await listGrades({ id: studentId, role: 'student' }, { teacher_id: t ?? undefined, limit: 5 });

  return {
    ...summary(totals),
    subject_count: bySubject.length,
    distribution: distribution(dist),
    subjects: bySubject.map((r) => ({
      subject: { id: num(r.subject_id), name: r.subject_name ?? 'O‘chirilgan fan' },
      teacher: { id: num(r.teacher_id), full_name: `${r.t_first ?? ''} ${r.t_last ?? ''}`.trim() },
      last_at: num(r.last_at),
      ...summary(r),
    })),
    teachers: byTeacher.map((r) => ({
      teacher: { id: num(r.teacher_id), full_name: `${r.t_first ?? ''} ${r.t_last ?? ''}`.trim() },
      ...summary(r),
    })),
    recent: recent.items,
  };
}

/** Ustoz dashboard statistikasi. */
export async function teacherStats(teacherId) {
  const totals = await db.get(sql`
    SELECT COUNT(*) AS c, SUM(grade) AS s, MAX(grade) AS hi, MIN(grade) AS lo
    FROM grades WHERE teacher_id = ${teacherId}`);
  const students = await db.get(sql`
    SELECT COUNT(*) AS c FROM connections WHERE teacher_id = ${teacherId} AND status = 'active'`);
  const subjectsCount = await db.get(sql`
    SELECT COUNT(*) AS c FROM subjects WHERE owner_id = ${teacherId}`);
  const pending = await db.get(sql`
    SELECT COUNT(*) AS c FROM connection_requests WHERE teacher_id = ${teacherId} AND status = 'pending'`);
  const bySubject = await db.all(sql`
    SELECT s.id AS subject_id, s.name AS subject_name,
           COUNT(g.id) AS c, SUM(g.grade) AS s, MAX(g.grade) AS hi, MIN(g.grade) AS lo
    FROM subjects s
    LEFT JOIN grades g ON g.subject_id = s.id AND g.teacher_id = ${teacherId}
    WHERE s.owner_id = ${teacherId}
    GROUP BY s.id
    ORDER BY s.name COLLATE NOCASE`);
  const dist = await db.all(sql`
    SELECT grade, COUNT(*) AS c FROM grades WHERE teacher_id = ${teacherId} GROUP BY grade`);

  const recent = await listGrades({ id: teacherId, role: 'teacher' }, { limit: 5 });

  return {
    ...summary(totals),
    student_count: num(students?.c),
    subject_count: num(subjectsCount?.c),
    pending_requests: num(pending?.c),
    distribution: distribution(dist),
    subjects: bySubject.map((r) => ({
      subject: { id: num(r.subject_id), name: r.subject_name },
      ...summary(r),
    })),
    recent: recent.items,
  };
}

/** O'quvchi dashboardi: o'z fanlari soni ham ko'rsatiladi. */
export async function studentDashboard(studentId) {
  const stats = await studentStats(studentId);
  const own = await db.get(sql`SELECT COUNT(*) AS c FROM subjects WHERE owner_id = ${studentId}`);
  const teachers = await db.get(sql`
    SELECT COUNT(*) AS c FROM connections WHERE student_id = ${studentId} AND status = 'active'`);
  return { ...stats, own_subject_count: num(own?.c), teacher_count: num(teachers?.c) };
}
