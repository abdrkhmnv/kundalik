import { requireTeacher } from '../lib/auth.js';
import { deleteGrade } from '../lib/grades.js';
import { asInput } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireTeacher(ctx);
  return await deleteGrade(me, asInput(input));
}
