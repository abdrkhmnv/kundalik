// Ustoz — o'zi qo'ygan baholar; o'quvchi — o'ziga qo'yilgan baholar.
import { requireUser } from '../lib/auth.js';
import { listGrades } from '../lib/grades.js';
import { asInput } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireUser(ctx);
  return await listGrades(me, asInput(input));
}
