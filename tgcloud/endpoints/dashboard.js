import { requireUser } from '../lib/auth.js';
import { publicUser } from '../lib/users.js';
import { teacherStats, studentDashboard } from '../lib/statistics.js';

export default async function (input, ctx) {
  const me = await requireUser(ctx);
  const stats = me.role === 'teacher' ? await teacherStats(me.id) : await studentDashboard(me.id);
  return { user: publicUser(me), stats };
}
