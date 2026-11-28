import { requireTeacher } from '../lib/auth.js';
import { removeStudent } from '../lib/connections.js';
import { asInput } from '../lib/validation.js';

export default async function (input, ctx) {
  const me = await requireTeacher(ctx);
  return await removeStudent(me, asInput(input));
}
