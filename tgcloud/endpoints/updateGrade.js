import { requireTeacher } from '../lib/auth.js';
import { updateGrade } from '../lib/grades.js';
import { asInput } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireTeacher(ctx);
  return { grade: await updateGrade(me, asInput(input)) };
}
