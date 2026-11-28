// Bitta baho tafsiloti (ustoz imzosi bilan).
import { requireUser } from '../lib/auth.js';
import { getGradeDetail } from '../lib/grades.js';
import { asInput } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireUser(ctx);
  return { grade: await getGradeDetail(me, asInput(input)) };
}
