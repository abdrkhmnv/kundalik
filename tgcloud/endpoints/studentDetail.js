// Ustoz o'z o'quvchisining profili, statistikasi va baholarini ko'radi.
import { requireTeacher } from '../lib/auth.js';
import { requireConnection } from '../lib/connections.js';
import { findUserById, publicUser } from '../lib/users.js';
import { studentStats } from '../lib/statistics.js';
import { asInput, id } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireTeacher(ctx);
  const studentId = id(asInput(input).student_id, 'O‘quvchi');
  await requireConnection(me.id, studentId);
  const student = publicUser(await findUserById(studentId));
  return { student, stats: await studentStats(studentId, me.id) };
}
