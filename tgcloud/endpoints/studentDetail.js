// Ustoz o'ziga ulangan o'quvchining profili, BARCHA ustozlardan olgan baholari
// statistikasi va o'quvchining o'z fanlarini ko'radi. Ulanmagan o'quvchi — ruxsat yo'q.
import { requireTeacher } from '../lib/auth.js';
import { requireConnection } from '../lib/connections.js';
import { findUserById, publicUser } from '../lib/users.js';
import { listSubjects } from '../lib/subjects.js';
import { studentStats } from '../lib/statistics.js';
import { asInput, id } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireTeacher(ctx);
  const studentId = id(asInput(input).student_id, 'O‘quvchi');
  await requireConnection(me.id, studentId);
  const row = await findUserById(studentId);
  const student = publicUser(row);
  const [stats, subjects] = await Promise.all([
    studentStats(studentId),
    listSubjects(row),
  ]);
  return {
    student,
    stats,
    subjects: subjects.map((s) => ({ id: s.id, name: s.name, created_at: s.created_at })),
  };
}
