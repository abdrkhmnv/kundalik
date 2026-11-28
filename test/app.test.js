// Kundalik — backend testlari (spetsifikatsiyaning 14-bo'limi + xavfsizlik).
// Ishga tushirish: npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, tgUser, call, ok, handler, setupPair, apiCalls, apiConfig, rawDb, sign, sampleStrokes } from './helpers.js';
import { resetMiniAppUrlCache } from '../tgcloud/lib/notify.js';

beforeEach(() => freshDb());

// 1–2. Ro'yxatdan o'tish
test('1. Ustoz ro‘yxatdan o‘tadi', async () => {
  const tg = tgUser();
  const s0 = await ok('session', {}, tg);
  assert.equal(s0.registered, false);
  const { user } = await ok('register', { first_name: 'Aziza', last_name: 'Karimova', role: 'teacher' }, tg);
  assert.equal(user.role, 'teacher');
  assert.equal(user.full_name, 'Aziza Karimova');
  assert.equal(user.telegram_id, undefined, 'telegram_id frontendga chiqmaydi');
  const s1 = await ok('session', {}, tg);
  assert.equal(s1.registered, true);
  assert.equal(s1.user.id, user.id);
});

test('2. O‘quvchi ro‘yxatdan o‘tadi (o‘zbekcha apostroflar bilan)', async () => {
  const tg = tgUser();
  const { user } = await ok('register', { first_name: 'G‘ayrat', last_name: 'O‘ktamov', role: 'student' }, tg);
  assert.equal(user.role, 'student');
  assert.equal(user.first_name, 'G‘ayrat');
});

test('Ro‘yxatdan o‘tish validatsiyasi', async () => {
  const tg = tgUser();
  assert.equal((await call('register', { first_name: '', last_name: 'X', role: 'teacher' }, tg)).code, 'BAD_INPUT');
  assert.equal((await call('register', { first_name: 'A', last_name: 'B', role: 'admin' }, tg)).code, 'BAD_INPUT');
  assert.equal((await call('register', { first_name: '<script>', last_name: 'B', role: 'student' }, tg)).code, 'BAD_INPUT');
  assert.equal((await call('register', { first_name: 'A'.repeat(41), last_name: 'B', role: 'student' }, tg)).code, 'BAD_INPUT');
  assert.equal((await call('register', 'oops', tg)).code, 'BAD_INPUT');
});

// 3. Takroriy profil
test('3. Bir Telegram ID bilan ikkinchi profil yaratilmaydi', async () => {
  const tg = tgUser();
  await ok('register', { first_name: 'Ali', last_name: 'Valiyev', role: 'teacher' }, tg);
  const again = await call('register', { first_name: 'Ali', last_name: 'Valiyev', role: 'student' }, tg);
  assert.equal(again.ok, false);
  assert.equal(again.code, 'ALREADY_REGISTERED');
  assert.equal(rawDb().prepare('SELECT COUNT(*) c FROM users').get().c, 1);
  // Parallel so'rovlar ham bitta profil yaratadi
  const tg2 = tgUser();
  const res = await Promise.all([1, 2, 3].map(() => call('register', { first_name: 'Bek', last_name: 'Bekov', role: 'student' }, tg2)));
  assert.equal(res.filter((r) => r.ok).length, 1);
  assert.equal(rawDb().prepare('SELECT COUNT(*) c FROM users WHERE telegram_id = ?').get(tg2.id).c, 1);
});

test('Avtorizatsiyasiz va ro‘yxatdan o‘tmagan chaqiruvlar rad etiladi', async () => {
  assert.equal((await call('session', {}, null)).code, 'UNAUTHORIZED');
  assert.equal((await call('dashboard', {}, tgUser())).code, 'NOT_REGISTERED');
  // Frontend kirishida yuborilgan "telegram_id" e'tiborga olinmaydi
  const victim = tgUser();
  await ok('register', { first_name: 'Vali', last_name: 'Aliyev', role: 'teacher' }, victim);
  const attacker = tgUser();
  const r = await call('dashboard', { telegram_id: victim.id, user_id: 1 }, attacker);
  assert.equal(r.code, 'NOT_REGISTERED');
});

test('Profilni tahrirlash', async () => {
  const tg = tgUser();
  await ok('register', { first_name: 'Ali', last_name: 'Valiyev', role: 'student' }, tg);
  const { user } = await ok('updateProfile', { first_name: 'Alisher', last_name: 'Navoiy' }, tg);
  assert.equal(user.full_name, 'Alisher Navoiy');
  assert.equal(user.role, 'student', 'rol o‘zgarmaydi');
});

// 4. Ulanish kodi
test('4. Ustoz 6 xonali kod yaratadi; eski kod bekor bo‘ladi', async () => {
  const tg = tgUser();
  await ok('register', { first_name: 'Aziza', last_name: 'Karimova', role: 'teacher' }, tg);
  assert.equal((await ok('getInviteCode', {}, tg)).code, null);
  const a = (await ok('createInviteCode', {}, tg)).code;
  assert.match(a.code, /^\d{6}$/);
  assert.ok(a.expires_at > Math.floor(Date.now() / 1000) + 23 * 3600);
  const b = (await ok('createInviteCode', {}, tg)).code;
  assert.equal((await ok('getInviteCode', {}, tg)).code.code, b.code);
  assert.equal(rawDb().prepare('SELECT COUNT(*) c FROM connection_codes WHERE is_active = 1').get().c, 1);
  await ok('revokeInviteCode', {}, tg);
  assert.equal((await ok('getInviteCode', {}, tg)).code, null);
});

test('O‘quvchi kod yarata olmaydi, ustoz so‘rov yubora olmaydi', async () => {
  const s = tgUser();
  await ok('register', { first_name: 'Jasur', last_name: 'T', role: 'student' }, s);
  assert.equal((await call('createInviteCode', {}, s)).code, 'FORBIDDEN');
  const t = tgUser();
  await ok('register', { first_name: 'Aziza', last_name: 'K', role: 'teacher' }, t);
  assert.equal((await call('sendJoinRequest', { code: '123456' }, t)).code, 'FORBIDDEN');
});

// 5–6. So'rov va tasdiqlash
test('5–6. O‘quvchi kod bilan so‘rov yuboradi, ustoz bildirishnoma oladi va tasdiqlaydi', async () => {
  const t = tgUser(); const s = tgUser();
  await ok('register', { first_name: 'Aziza', last_name: 'Karimova', role: 'teacher' }, t);
  await ok('register', { first_name: 'Jasur', last_name: 'Toshmatov', role: 'student' }, s);
  const { code } = await ok('createInviteCode', {}, t);
  const { request } = await ok('sendJoinRequest', { code: code.code }, s);
  assert.equal(request.status, 'pending');
  assert.equal(request.teacher.full_name, 'Aziza Karimova');

  const msg = apiCalls.find((c) => c.method === 'sendMessage' && c.params.chat_id === t.id);
  assert.ok(msg, 'ustozga bildirishnoma yuborildi');
  assert.match(msg.params.text, /Jasur Toshmatov/);
  assert.deepEqual(msg.params.reply_markup.inline_keyboard[0].map((b) => b.callback_data), [`rq:a:${request.id}`, `rq:r:${request.id}`]);

  // Tasdiqlashdan oldin bog'lanish faol emas
  assert.equal((await ok('listConnections', {}, t)).items.length, 0);
  assert.equal((await ok('listJoinRequests', {}, t)).items.length, 1);

  // Takroriy so'rov bloklanadi
  assert.equal((await call('sendJoinRequest', { code: code.code }, s)).code, 'DUPLICATE');

  await ok('respondJoinRequest', { id: request.id, action: 'approve' }, t);
  const students = (await ok('listConnections', {}, t)).items;
  assert.equal(students.length, 1);
  assert.equal(students[0].full_name, 'Jasur Toshmatov');
  assert.equal((await ok('listConnections', {}, s)).items[0].full_name, 'Aziza Karimova');
  assert.equal((await ok('listJoinRequests', {}, s)).items[0].status, 'approved');
  assert.ok(apiCalls.some((c) => c.method === 'sendMessage' && c.params.chat_id === s.id && /tasdiqladi/.test(c.params.text)));

  // Allaqachon ulangan
  assert.equal((await call('sendJoinRequest', { code: code.code }, s)).code, 'ALREADY_CONNECTED');
  // Qayta javob berib bo'lmaydi
  assert.equal((await call('respondJoinRequest', { id: request.id, action: 'reject' }, t)).code, 'ALREADY_HANDLED');
});

test('So‘rovni rad etish va bekor qilish', async () => {
  const t = tgUser(); const s = tgUser();
  await ok('register', { first_name: 'Aziza', last_name: 'K', role: 'teacher' }, t);
  await ok('register', { first_name: 'Jasur', last_name: 'T', role: 'student' }, s);
  const { code } = await ok('createInviteCode', {}, t);
  const r1 = (await ok('sendJoinRequest', { code: code.code }, s)).request;
  await ok('respondJoinRequest', { id: r1.id, action: 'reject' }, t);
  assert.equal((await ok('listConnections', {}, t)).items.length, 0);
  const r2 = (await ok('sendJoinRequest', { code: code.code }, s)).request;
  await ok('cancelJoinRequest', { id: r2.id }, s);
  assert.equal((await ok('listJoinRequests', {}, t)).items.length, 0);
  assert.equal((await call('respondJoinRequest', { id: r2.id, action: 'approve' }, t)).code, 'ALREADY_HANDLED');
});

test('Boshqa ustoz so‘rovga javob bera olmaydi', async () => {
  const t = tgUser(); const t2 = tgUser(); const s = tgUser();
  await ok('register', { first_name: 'Aziza', last_name: 'K', role: 'teacher' }, t);
  await ok('register', { first_name: 'Bobur', last_name: 'M', role: 'teacher' }, t2);
  await ok('register', { first_name: 'Jasur', last_name: 'T', role: 'student' }, s);
  const { code } = await ok('createInviteCode', {}, t);
  const { request } = await ok('sendJoinRequest', { code: code.code }, s);
  assert.equal((await call('respondJoinRequest', { id: request.id, action: 'approve' }, t2)).code, 'NOT_FOUND');
});

test('Kod muddati o‘tgach ishlamaydi', async () => {
  const t = tgUser(); const s = tgUser();
  await ok('register', { first_name: 'Aziza', last_name: 'K', role: 'teacher' }, t);
  await ok('register', { first_name: 'Jasur', last_name: 'T', role: 'student' }, s);
  const { code } = await ok('createInviteCode', {}, t);
  rawDb().prepare('UPDATE connection_codes SET expires_at = ?').run(Math.floor(Date.now() / 1000) - 1);
  assert.equal((await call('sendJoinRequest', { code: code.code }, s)).code, 'INVALID_CODE');
  assert.equal((await ok('getInviteCode', {}, t)).code, null);
});

test('Brute-force himoyasi: 5 ta xato urinishdan keyin bloklanadi', async () => {
  const t = tgUser(); const s = tgUser();
  await ok('register', { first_name: 'Aziza', last_name: 'K', role: 'teacher' }, t);
  await ok('register', { first_name: 'Jasur', last_name: 'T', role: 'student' }, s);
  const { code } = await ok('createInviteCode', {}, t);
  const wrong = code.code === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) assert.equal((await call('sendJoinRequest', { code: wrong }, s)).code, 'INVALID_CODE');
  // To'g'ri kod ham endi bloklangan
  const blocked = await call('sendJoinRequest', { code: code.code }, s);
  assert.equal(blocked.code, 'TOO_MANY');
  // Noto'g'ri formatdagi kod urinish hisoblanmaydi
  const s2 = tgUser();
  await ok('register', { first_name: 'Olim', last_name: 'T', role: 'student' }, s2);
  for (let i = 0; i < 6; i++) assert.equal((await call('sendJoinRequest', { code: 'abc' }, s2)).code, 'BAD_CODE');
  assert.equal((await ok('sendJoinRequest', { code: code.code }, s2)).request.status, 'pending');
});

// 7. Fanlar
test('7. Ikkala tomon fan qo‘shadi; fanlar alohida saqlanadi', async () => {
  const { tTg, sTg } = await setupPair();
  await ok('createSubject', { name: 'Matematika' }, tTg);
  await ok('createSubject', { name: 'Fizika' }, tTg);
  await ok('createSubject', { name: 'Ingliz tili' }, sTg);
  const tList = (await ok('listSubjects', {}, tTg)).items.map((x) => x.name);
  const sList = (await ok('listSubjects', {}, sTg)).items.map((x) => x.name);
  assert.deepEqual(tList, ['Fizika', 'Matematika']);
  assert.deepEqual(sList, ['Ingliz tili'], 'o‘quvchi fani ustozda ko‘rinmaydi va aksincha');
  // Takroriy nom (registrga qaramay) bloklanadi, lekin boshqa foydalanuvchida ruxsat
  assert.equal((await call('createSubject', { name: 'matematika' }, tTg)).code, 'DUPLICATE');
  await ok('createSubject', { name: 'Matematika' }, sTg);
  // Tahrirlash va o'chirish
  const fiz = (await ok('listSubjects', {}, tTg)).items.find((x) => x.name === 'Fizika');
  assert.equal((await ok('updateSubject', { id: fiz.id, name: 'Astronomiya' }, tTg)).subject.name, 'Astronomiya');
  assert.equal((await call('updateSubject', { id: fiz.id, name: 'Matematika' }, tTg)).code, 'DUPLICATE');
  assert.equal((await call('deleteSubject', { id: fiz.id }, sTg)).code, 'NOT_FOUND', 'begona fanni o‘chirib bo‘lmaydi');
  await ok('deleteSubject', { id: fiz.id }, tTg);
  assert.deepEqual((await ok('listSubjects', {}, tTg)).items.map((x) => x.name), ['Matematika']);
  assert.equal((await call('createSubject', { name: '   ' }, tTg)).code, 'BAD_INPUT');
});

// 8–10. Baholash
test('8–10. Ustoz baho qo‘yadi, o‘quvchi ko‘radi, lekin o‘zgartira olmaydi', async () => {
  const { tTg, sTg, student, teacher } = await setupPair();
  const math = (await ok('createSubject', { name: 'Matematika' }, tTg)).subject;
  const { grade } = await ok('createGrade', { student_id: student.id, subject_id: math.id, grade: 5, comment: 'Zo‘r!' }, tTg);
  assert.equal(grade.grade, 5);
  assert.equal(grade.subject.name, 'Matematika');
  assert.equal(grade.teacher.id, teacher.id);
  assert.ok(grade.created_at > 0);
  assert.ok(apiCalls.some((c) => c.method === 'sendMessage' && c.params.chat_id === sTg.id && /Yangi baho: 5/.test(c.params.text)));

  // 9. O'quvchi ko'radi (izoh bilan)
  const mine = (await ok('listGrades', {}, sTg)).items;
  assert.equal(mine.length, 1);
  assert.equal(mine[0].comment, 'Zo‘r!');

  // 10. O'quvchi o'zgartira/o'chira/qo'ya olmaydi
  assert.equal((await call('updateGrade', { id: grade.id, grade: 1 }, sTg)).code, 'FORBIDDEN');
  assert.equal((await call('deleteGrade', { id: grade.id }, sTg)).code, 'FORBIDDEN');
  assert.equal((await call('createGrade', { student_id: student.id, subject_id: math.id, grade: 5 }, sTg)).code, 'FORBIDDEN');
  assert.equal((await ok('listGrades', {}, sTg)).items[0].grade, 5);

  // Ustoz tahrirlaydi va o'chiradi
  assert.equal((await ok('updateGrade', { id: grade.id, grade: 4, comment: 'Yaxshi' }, tTg)).grade.grade, 4);
  await ok('deleteGrade', { id: grade.id }, tTg);
  assert.equal((await ok('listGrades', {}, sTg)).items.length, 0);
});

test('Baho validatsiyasi (server tomonida 0–5)', async () => {
  const { tTg, student } = await setupPair();
  const math = (await ok('createSubject', { name: 'Matematika' }, tTg)).subject;
  for (const bad of [6, -1, 2.5, '7', 'a', null, true, '']) {
    const r = await call('createGrade', { student_id: student.id, subject_id: math.id, grade: bad }, tTg);
    assert.equal(r.code, 'BAD_GRADE', `baho ${JSON.stringify(bad)} rad etilishi kerak`);
  }
  for (const good of [0, 1, 2, 3, 4, 5, '3']) {
    await ok('createGrade', { student_id: student.id, subject_id: math.id, grade: good }, tTg);
  }
  const { grade } = await ok('createGrade', { student_id: student.id, subject_id: math.id, grade: 2 }, tTg);
  assert.equal((await call('updateGrade', { id: grade.id, grade: 9 }, tTg)).code, 'BAD_GRADE');
  assert.equal((await call('createGrade', { student_id: student.id, subject_id: math.id, grade: 3, comment: 'x'.repeat(501) }, tTg)).code, 'BAD_INPUT');
});

test('Baho: ustoz fani yoki shu o‘quvchining fani, faqat bog‘langan o‘quvchiga', async () => {
  const { tTg, sTg, student } = await setupPair();
  // O'quvchi qo'shgan fanga ustoz baho qo'ya oladi
  const studentSubject = (await ok('createSubject', { name: 'Kimyo' }, sTg)).subject;
  const g = (await ok('createGrade', { student_id: student.id, subject_id: studentSubject.id, grade: 5 }, tTg)).grade;
  assert.equal(g.subject.name, 'Kimyo');
  // O'quvchi fani ustozning fanlar ro'yxatiga qo'shilmaydi
  assert.equal((await ok('listSubjects', {}, tTg)).items.length, 0);
  // O'quvchi ro'yxatida shu fanga qo'yilgan baholar soni ko'rinadi
  assert.equal((await ok('listSubjects', {}, sTg)).items[0].grade_count, 1);
  // O'quvchi baholangan fanini o'chira olmaydi (baholar yo'qolmasligi uchun), lekin nomini o'zgartira oladi
  assert.equal((await call('deleteSubject', { id: studentSubject.id }, sTg)).code, 'HAS_GRADES');
  await ok('updateSubject', { id: studentSubject.id, name: 'Organik kimyo' }, sTg);
  assert.equal((await ok('listGrades', {}, sTg)).items[0].subject.name, 'Organik kimyo');
  // Ustoz listConnections'da o'quvchi fanlarini oladi
  assert.deepEqual((await ok('listConnections', {}, tTg)).items[0].subjects.map((x) => x.name), ['Organik kimyo']);

  // Boshqa (ulangan) o'quvchining fani bilan bu o'quvchiga baho qo'yib bo'lmaydi
  const s2Tg = tgUser();
  await ok('register', { first_name: 'Malika', last_name: 'R', role: 'student' }, s2Tg);
  const { code } = await ok('createInviteCode', {}, tTg);
  const { request } = await ok('sendJoinRequest', { code: code.code }, s2Tg);
  await ok('respondJoinRequest', { id: request.id, action: 'approve' }, tTg);
  const s2Subject = (await ok('createSubject', { name: 'Musiqa' }, s2Tg)).subject;
  assert.equal((await call('createGrade', { student_id: student.id, subject_id: s2Subject.id, grade: 5 }, tTg)).code, 'NOT_FOUND');
  assert.equal((await call('updateGrade', { id: g.id, subject_id: s2Subject.id }, tTg)).code, 'NOT_FOUND');
  // Begona ustoz fani ham yo'q
  const t2 = tgUser();
  await ok('register', { first_name: 'Bobur', last_name: 'M', role: 'teacher' }, t2);
  const t2Subject = (await ok('createSubject', { name: 'Geografiya' }, t2)).subject;
  assert.equal((await call('createGrade', { student_id: student.id, subject_id: t2Subject.id, grade: 5 }, tTg)).code, 'NOT_FOUND');

  const stranger = tgUser();
  const s2 = (await ok('register', { first_name: 'Begona', last_name: 'O‘quvchi', role: 'student' }, stranger)).user;
  const math = (await ok('createSubject', { name: 'Matematika' }, tTg)).subject;
  assert.equal((await call('createGrade', { student_id: s2.id, subject_id: math.id, grade: 5 }, tTg)).code, 'NOT_CONNECTED');

  // Bog'lanishdan chiqarilgandan keyin baho qo'yib bo'lmaydi, tarix esa saqlanadi
  await ok('createGrade', { student_id: student.id, subject_id: math.id, grade: 4 }, tTg);
  await ok('removeStudent', { student_id: student.id }, tTg);
  assert.ok(!(await ok('listConnections', {}, tTg)).items.some((x) => x.id === student.id));
  assert.equal((await call('createGrade', { student_id: student.id, subject_id: math.id, grade: 5 }, tTg)).code, 'NOT_CONNECTED');
  assert.equal((await ok('listGrades', {}, sTg)).items.length, 2, 'baholar tarixi saqlanadi');
  assert.equal((await call('studentDetail', { student_id: student.id }, tTg)).code, 'NOT_CONNECTED');
});

test('Fan o‘chirilganda unga tegishli baholar ham o‘chadi', async () => {
  const { tTg, sTg, student } = await setupPair();
  const math = (await ok('createSubject', { name: 'Matematika' }, tTg)).subject;
  await ok('createGrade', { student_id: student.id, subject_id: math.id, grade: 4 }, tTg);
  await ok('createGrade', { student_id: student.id, subject_id: math.id, grade: 5 }, tTg);
  const res = await ok('deleteSubject', { id: math.id }, tTg);
  assert.equal(res.removed_grades, 2);
  assert.equal((await ok('listGrades', {}, sTg)).items.length, 0);
});

// 11. Statistika
test('11. Statistika to‘g‘ri hisoblanadi', async () => {
  const { tTg, sTg, student } = await setupPair();
  const empty = (await ok('dashboard', {}, sTg)).stats;
  assert.equal(empty.total, 0);
  assert.equal(empty.average, null);
  assert.equal(empty.highest, null);

  const math = (await ok('createSubject', { name: 'Matematika' }, tTg)).subject;
  const phys = (await ok('createSubject', { name: 'Fizika' }, tTg)).subject;
  for (const g of [5, 4, 3]) await ok('createGrade', { student_id: student.id, subject_id: math.id, grade: g }, tTg);
  for (const g of [2, 0]) await ok('createGrade', { student_id: student.id, subject_id: phys.id, grade: g }, tTg);
  await ok('createSubject', { name: 'Tarix' }, sTg);

  const s = (await ok('dashboard', {}, sTg)).stats;
  assert.equal(s.total, 5);
  assert.equal(s.average, 2.8); // (5+4+3+2+0)/5
  assert.equal(s.highest, 5);
  assert.equal(s.lowest, 0);
  assert.equal(s.subject_count, 2);
  assert.equal(s.own_subject_count, 1);
  assert.equal(s.teacher_count, 1);
  assert.equal(s.recent.length, 5);
  assert.equal(s.recent[0].grade, 0, 'oxirgi qo‘yilgan baho birinchi');
  const m = s.subjects.find((x) => x.subject.name === 'Matematika');
  const f = s.subjects.find((x) => x.subject.name === 'Fizika');
  assert.equal(m.average, 4);
  assert.equal(f.average, 1);
  assert.deepEqual(s.distribution, [1, 0, 1, 1, 1, 1]);

  const t = (await ok('dashboard', {}, tTg)).stats;
  assert.equal(t.total, 5);
  assert.equal(t.average, 2.8);
  assert.equal(t.student_count, 1);
  assert.equal(t.subject_count, 2);

  const d = await ok('studentDetail', { student_id: student.id }, tTg);
  assert.equal(d.student.full_name, 'Jasur Toshmatov');
  assert.equal(d.stats.average, 2.8);

  // Filtrlash
  assert.equal((await ok('listGrades', { subject_id: math.id }, sTg)).items.length, 3);
  const page = await ok('listGrades', { limit: 2 }, sTg);
  assert.equal(page.items.length, 2);
  assert.equal(page.has_more, true);
});

// 12–13. Izolyatsiya va ko'p foydalanuvchi
test('12–13. Ko‘p ustoz/o‘quvchi: har kim faqat o‘z ma’lumotini ko‘radi', async () => {
  const tA = tgUser(); const tB = tgUser(); const s1 = tgUser(); const s2 = tgUser();
  const A = (await ok('register', { first_name: 'Aziza', last_name: 'Karimova', role: 'teacher' }, tA)).user;
  const B = (await ok('register', { first_name: 'Bobur', last_name: 'Mirzo', role: 'teacher' }, tB)).user;
  const S1 = (await ok('register', { first_name: 'Jasur', last_name: 'T', role: 'student' }, s1)).user;
  const S2 = (await ok('register', { first_name: 'Malika', last_name: 'R', role: 'student' }, s2)).user;

  const connect = async (tTg, sTg) => {
    const { code } = await ok('createInviteCode', {}, tTg);
    const { request } = await ok('sendJoinRequest', { code: code.code }, sTg);
    await ok('respondJoinRequest', { id: request.id, action: 'approve' }, tTg);
  };
  await connect(tA, s1); await connect(tA, s2); await connect(tB, s1);
  await sign(tA); await sign(tB, 5);

  const mA = (await ok('createSubject', { name: 'Matematika' }, tA)).subject;
  const eB = (await ok('createSubject', { name: 'Ingliz tili' }, tB)).subject;
  await ok('createGrade', { student_id: S1.id, subject_id: mA.id, grade: 5 }, tA);
  await ok('createGrade', { student_id: S2.id, subject_id: mA.id, grade: 3 }, tA);
  await ok('createGrade', { student_id: S1.id, subject_id: eB.id, grade: 4 }, tB);

  // Ustoz B, A ning fani bilan baho qo'ya olmaydi
  assert.equal((await call('createGrade', { student_id: S1.id, subject_id: mA.id, grade: 1 }, tB)).code, 'NOT_FOUND');
  // Ustoz B, S2 ga ulanmagan
  assert.equal((await call('createGrade', { student_id: S2.id, subject_id: eB.id, grade: 1 }, tB)).code, 'NOT_CONNECTED');
  assert.equal((await call('studentDetail', { student_id: S2.id }, tB)).code, 'NOT_CONNECTED');

  // S1 ikki ustozdan baho ko'radi, ustozlar bo'yicha ajratilgan
  const s1Stats = (await ok('dashboard', {}, s1)).stats;
  assert.equal(s1Stats.total, 2);
  assert.equal(s1Stats.teachers.length, 2);
  assert.deepEqual(s1Stats.teachers.map((x) => x.teacher.full_name).sort(), ['Aziza Karimova', 'Bobur Mirzo']);
  assert.equal((await ok('listGrades', { teacher_id: B.id }, s1)).items.length, 1);

  // S2 faqat o'z bahosini ko'radi (S1 ning bahosini filtr bilan ham ololmaydi)
  const s2Grades = (await ok('listGrades', { student_id: S1.id }, s2)).items;
  assert.equal(s2Grades.length, 1);
  assert.equal(s2Grades[0].student.id, S2.id);

  // Ulangan ustoz o'quvchining BARCHA ustozlardan olgan baholarini ko'radi, lekin faqat o'zinikini tahrirlay oladi
  const bGrades = (await ok('listGrades', { student_id: S1.id }, tB)).items;
  assert.deepEqual(bGrades.map((g) => g.teacher.id).sort(), [A.id, B.id].sort());
  assert.deepEqual(bGrades.map((g) => [g.teacher.id, g.editable]).sort(), [[A.id, false], [B.id, true]].sort());
  assert.equal((await ok('listGrades', { student_id: S1.id, teacher_id: A.id }, tB)).items.length, 1);
  const bDetail = await ok('studentDetail', { student_id: S1.id }, tB);
  assert.equal(bDetail.stats.total, 2, 'barcha ustozlar baholari ko‘rinadi');
  assert.equal(bDetail.stats.teachers.length, 2);
  // Ustozning o'z ro'yxati (filtrsiz) — faqat o'zi qo'ygan baholar
  assert.deepEqual((await ok('listGrades', {}, tB)).items.map((g) => g.teacher.id), [B.id]);
  // Ulanmagan o'quvchi: begona baholar ko'rinmaydi
  assert.equal((await ok('listGrades', { student_id: S2.id }, tB)).items.length, 0);
  assert.equal((await ok('listGrades', { student_id: S2.id, teacher_id: A.id }, tB)).items.length, 0);

  // Ustoz A ning o'quvchilari
  assert.equal((await ok('listConnections', {}, tA)).items.length, 2);
  assert.equal((await ok('listConnections', {}, s1)).items.length, 2);

  // Begona baho ID bilan tahrir/o'chirish
  const aGrade = (await ok('listGrades', {}, tA)).items[0];
  assert.equal(aGrade.editable, true);
  assert.equal((await call('updateGrade', { id: aGrade.id, grade: 0 }, tB)).code, 'NOT_FOUND');
  assert.equal((await call('deleteGrade', { id: aGrade.id }, tB)).code, 'NOT_FOUND');
});

test('Ulangan ustoz o‘quvchining o‘z fanlarini ko‘radi, ulanmagani — yo‘q', async () => {
  const { tTg, sTg, student } = await setupPair();
  await ok('createSubject', { name: 'Tarix' }, sTg);
  await ok('createSubject', { name: 'Biologiya' }, sTg);
  const d = await ok('studentDetail', { student_id: student.id }, tTg);
  assert.deepEqual(d.subjects.map((x) => x.name), ['Biologiya', 'Tarix']);
  // O'quvchi fanlari ustozning o'z fanlar ro'yxatiga qo'shilmaydi va baho huquqini bermaydi
  assert.equal((await ok('listSubjects', {}, tTg)).items.length, 0);
  const other = tgUser();
  await ok('register', { first_name: 'Begona', last_name: 'Ustoz', role: 'teacher' }, other);
  assert.equal((await call('studentDetail', { student_id: student.id }, other)).code, 'NOT_CONNECTED');
});

test('SQL injection urinishlari zararsiz', async () => {
  const { tTg, sTg } = await setupPair();
  const evil = "x'); DROP TABLE grades; --";
  await ok('createSubject', { name: evil }, tTg);
  assert.equal((await ok('listSubjects', {}, tTg)).items[0].name, evil);
  assert.equal((await call('listGrades', { subject_id: '1 OR 1=1' }, sTg)).code, 'BAD_INPUT');
  assert.equal((await call('sendJoinRequest', { code: "1' OR '1'='1" }, sTg)).code, 'BAD_CODE');
  assert.ok(rawDb().prepare("SELECT name FROM sqlite_master WHERE name = 'grades'").get());
});

// Bot handlerlari
test('Bot: /start xush kelibsiz xabari va Mini App tugmasi', async () => {
  await handler('message', { chat: { id: 77, type: 'private' }, from: { id: 77 }, text: '/start' });
  const msg = apiCalls.find((c) => c.method === 'sendMessage');
  assert.match(msg.params.text, /Kundalik platformasiga xush kelibsiz!/);
  const btn = msg.params.reply_markup.inline_keyboard[0][0];
  assert.equal(btn.text, '📖 Kundalikni ochish');
  assert.equal(btn.web_app.url, 'https://app123.tgcloud.ai/');

  apiCalls.length = 0;
  await handler('message', { chat: { id: 77, type: 'private' }, from: { id: 77 }, text: '/start join_583921' });
  const m2 = apiCalls.find((c) => c.method === 'sendMessage');
  assert.equal(m2.params.reply_markup.inline_keyboard[0][0].web_app.url, 'https://app123.tgcloud.ai/?join=583921');

  apiCalls.length = 0;
  await handler('message', { chat: { id: -5, type: 'group' }, from: { id: 77 }, text: '/start' });
  assert.equal(apiCalls.length, 0, 'guruhlarda javob bermaydi');

  apiCalls.length = 0;
  apiConfig.menuUrl = null;
  resetMiniAppUrlCache();
  await handler('message', { chat: { id: 77, type: 'private' }, from: { id: 77 }, text: '/start' });
  const m3 = apiCalls.find((c) => c.method === 'sendMessage');
  assert.equal(m3.params.reply_markup, undefined);
  assert.match(m3.params.text, /menyu tugmasini bosing/);
  apiConfig.menuUrl = 'https://app123.tgcloud.ai/';

  // Chat uchun alohida tugma 'default' bo'lsa ham, umumiy (BotFather) tugma manzili olinadi
  apiCalls.length = 0;
  await handler('message', { chat: { id: 88, type: 'private' }, from: { id: 88 }, text: '/start' });
  const m4 = apiCalls.find((c) => c.method === 'sendMessage');
  assert.equal(m4.params.reply_markup.inline_keyboard[0][0].web_app.url, 'https://app123.tgcloud.ai/');
  const menuCalls = apiCalls.filter((c) => c.method === 'getChatMenuButton');
  assert.deepEqual(menuCalls.map((c) => Boolean(c.params.chat_id)), [true, false]);

  // Chat uchun alohida tugma bo'lsa — o'sha ishlatiladi
  apiConfig.chatMenus.set(99, 'https://app999.tgcloud.ai/');
  apiCalls.length = 0;
  await handler('message', { chat: { id: 99, type: 'private' }, from: { id: 99 }, text: '/start' });
  assert.equal(apiCalls.find((c) => c.method === 'sendMessage').params.reply_markup.inline_keyboard[0][0].web_app.url, 'https://app999.tgcloud.ai/');
  apiConfig.chatMenus.clear();
});

test('Bot: bildirishnomadagi tugma orqali so‘rovni tasdiqlash', async () => {
  const t = tgUser(); const s = tgUser(); const other = tgUser();
  await ok('register', { first_name: 'Aziza', last_name: 'K', role: 'teacher' }, t);
  await ok('register', { first_name: 'Jasur', last_name: 'T', role: 'student' }, s);
  await ok('register', { first_name: 'Bobur', last_name: 'M', role: 'teacher' }, other);
  const { code } = await ok('createInviteCode', {}, t);
  const { request } = await ok('sendJoinRequest', { code: code.code }, s);

  // Begona ustoz tugmani bossa
  apiCalls.length = 0;
  await handler('callback_query', { id: 'q1', from: { id: other.id }, data: `rq:a:${request.id}`, message: { chat: { id: other.id }, message_id: 1 } });
  assert.equal(apiCalls.find((c) => c.method === 'answerCallbackQuery').params.show_alert, true);
  assert.equal((await ok('listConnections', {}, t)).items.length, 0);

  apiCalls.length = 0;
  await handler('callback_query', { id: 'q2', from: { id: t.id }, data: `rq:a:${request.id}`, message: { chat: { id: t.id }, message_id: 5 } });
  assert.match(apiCalls.find((c) => c.method === 'answerCallbackQuery').params.text, /tasdiqlandi/);
  assert.ok(apiCalls.some((c) => c.method === 'editMessageText'));
  assert.equal((await ok('listConnections', {}, t)).items.length, 1);

  // Ikkinchi bosish
  apiCalls.length = 0;
  await handler('callback_query', { id: 'q3', from: { id: t.id }, data: `rq:r:${request.id}`, message: { chat: { id: t.id }, message_id: 5 } });
  assert.match(apiCalls.find((c) => c.method === 'answerCallbackQuery').params.text, /allaqachon/);
});

test('Bildirishnoma xatosi asosiy amalni buzmaydi (bot bloklangan)', async () => {
  const t = tgUser(); const s = tgUser();
  await ok('register', { first_name: 'Aziza', last_name: 'K', role: 'teacher' }, t);
  await ok('register', { first_name: 'Jasur', last_name: 'T', role: 'student' }, s);
  apiConfig.failChats.add(t.id);
  const { code } = await ok('createInviteCode', {}, t);
  const r = await call('sendJoinRequest', { code: code.code }, s);
  assert.equal(r.ok, true);
});

test('Kod tasodifiyligi: 10 ta kod — hammasi 6 xonali va xilma-xil', async () => {
  const t = tgUser();
  await ok('register', { first_name: 'Aziza', last_name: 'K', role: 'teacher' }, t);
  const seen = new Set();
  for (let i = 0; i < 10; i++) seen.add((await ok('createInviteCode', {}, t)).code.code);
  assert.ok([...seen].every((c) => /^\d{6}$/.test(c)));
  assert.ok(seen.size >= 9);
  // Chastota cheklovi
  assert.equal((await call('createInviteCode', {}, t)).code, 'TOO_MANY');
});

test('Baho sanasi va vaqti avtomatik saqlanadi va o‘zgartirilmaydi', async () => {
  const { tTg, sTg, student } = await setupPair();
  const math = (await ok('createSubject', { name: 'Matematika' }, tTg)).subject;
  const nowSec = Math.floor(Date.now() / 1000);

  // Server vaqti yoziladi
  const a = (await ok('createGrade', { student_id: student.id, subject_id: math.id, grade: 4 }, tTg)).grade;
  assert.ok(Math.abs(a.graded_at - nowSec) <= 2);
  const msg = apiCalls.filter((c) => c.method === 'sendMessage' && c.params.chat_id === sTg.id).at(-1);
  assert.match(msg.params.text, /📅 \d{1,2}-[a-z]+, \d{2}:\d{2}/);

  // O'tgan (yoki istalgan) sanani belgilab bo'lmaydi
  for (const d of [nowSec - 3 * 86400, nowSec, String(nowSec)]) {
    assert.equal((await call('createGrade', { student_id: student.id, subject_id: math.id, grade: 5, graded_at: d }, tTg)).code, 'DATE_LOCKED');
  }
  // Tahrirlashda ham sana o'zgarmaydi
  assert.equal((await call('updateGrade', { id: a.id, graded_at: nowSec - 86400 }, tTg)).code, 'DATE_LOCKED');
  rawDb().prepare('UPDATE grades SET graded_at = graded_at - 7200 WHERE id = ?').run(a.id); // 2 soat oldin qo'yilgan deb faraz
  const before = (await ok('listGrades', {}, sTg)).items[0].graded_at;
  const edited = (await ok('updateGrade', { id: a.id, grade: 5, comment: 'Qayta ko‘rildi' }, tTg)).grade;
  assert.equal(edited.grade, 5);
  assert.equal(edited.graded_at, before, 'baho tahrirlanganda sana va vaqt o‘zgarmaydi');
  assert.ok(edited.updated_at >= edited.created_at);
});

test('Imzo: chizish, tekshiruv, baho imzo bilan tasdiqlanadi', async () => {
  const t = tgUser(); const s = tgUser();
  const T = (await ok('register', { first_name: 'Aziza', last_name: 'K', role: 'teacher' }, t)).user;
  const S = (await ok('register', { first_name: 'Jasur', last_name: 'T', role: 'student' }, s)).user;
  const { code } = await ok('createInviteCode', {}, t);
  const { request } = await ok('sendJoinRequest', { code: code.code }, s);
  await ok('respondJoinRequest', { id: request.id, action: 'approve' }, t);
  const math = (await ok('createSubject', { name: 'Matematika' }, t)).subject;

  // Imzosiz baho qo'yib bo'lmaydi
  assert.equal((await ok('getSignature', {}, t)).signature, null);
  assert.equal((await call('createGrade', { student_id: S.id, subject_id: math.id, grade: 5 }, t)).code, 'NO_SIGNATURE');

  // Noto'g'ri imzo ma'lumotlari
  for (const bad of [undefined, [], [[]], [[[1, 2, 3]]], [[[1001, 5], [2, 2]]], [[[-1, 5]]], [[[1.5, 2]]], [[['<', 'svg']]], [[[1, 1], [2, 2]]], 'M0 0']) {
    assert.equal((await call('saveSignature', { strokes: bad }, t)).code, 'BAD_SIGNATURE', JSON.stringify(bad));
  }
  const many = Array.from({ length: 61 }, () => [[1, 1], [50, 50]]);
  assert.equal((await call('saveSignature', { strokes: many }, t)).code, 'BAD_SIGNATURE');
  // O'quvchi imzo saqlay olmaydi
  assert.equal((await call('saveSignature', { strokes: sampleStrokes() }, s)).code, 'FORBIDDEN');

  const sig1 = await sign(t);
  assert.match(sig1.path, /^M\d+ \d+(?:[ML]\d+ \d+)+$/);
  assert.equal((await ok('getSignature', {}, t)).signature.id, sig1.id);

  // Baho imzo bilan
  const g1 = (await ok('createGrade', { student_id: S.id, subject_id: math.id, grade: 5 }, t)).grade;
  assert.equal(g1.signed, true);
  const msg = apiCalls.filter((c) => c.method === 'sendMessage' && c.params.chat_id === s.id).at(-1);
  assert.match(msg.params.text, /imzolangan/);

  // O'quvchi baho tafsilotida imzoni ko'radi
  const d1 = (await ok('getGrade', { id: g1.id }, s)).grade;
  assert.equal(d1.signature.path, sig1.path);
  assert.equal(d1.editable, false);

  // Ustoz imzoni qayta chizadi: eski baho eski imzoni saqlaydi, yangisi yangi imzo bilan
  const sig2 = await sign(t, 7);
  assert.notEqual(sig2.path, sig1.path);
  const g2 = (await ok('createGrade', { student_id: S.id, subject_id: math.id, grade: 4 }, t)).grade;
  assert.equal((await ok('getGrade', { id: g1.id }, s)).grade.signature.path, sig1.path);
  assert.equal((await ok('getGrade', { id: g2.id }, s)).grade.signature.path, sig2.path);
  // Tahrirlanganda joriy imzo bilan qayta tasdiqlanadi
  await ok('updateGrade', { id: g1.id, grade: 4 }, t);
  assert.equal((await ok('getGrade', { id: g1.id }, t)).grade.signature.id, sig2.id);

  // Ruxsatsiz ko'rish
  const other = tgUser();
  await ok('register', { first_name: 'Begona', last_name: 'U', role: 'teacher' }, other);
  assert.equal((await call('getGrade', { id: g1.id }, other)).code, 'NOT_FOUND');
  const otherStudent = tgUser();
  await ok('register', { first_name: 'Begona', last_name: 'O', role: 'student' }, otherStudent);
  assert.equal((await call('getGrade', { id: g1.id }, otherStudent)).code, 'NOT_FOUND');
  // Ulangan boshqa ustoz ko'ra oladi
  const { code: c2 } = await ok('createInviteCode', {}, other);
  const { request: r2 } = await ok('sendJoinRequest', { code: c2.code }, s);
  await ok('respondJoinRequest', { id: r2.id, action: 'approve' }, other);
  assert.equal((await ok('getGrade', { id: g1.id }, other)).grade.signature.id, sig2.id);
  assert.equal((await ok('getGrade', { id: g1.id }, other)).grade.editable, false);
  void T;
});

test('Imzo saqlash chastotasi cheklangan', async () => {
  const t = tgUser();
  await ok('register', { first_name: 'Aziza', last_name: 'K', role: 'teacher' }, t);
  for (let i = 0; i < 20; i++) await sign(t, i);
  assert.equal((await call('saveSignature', { strokes: sampleStrokes() }, t)).code, 'TOO_MANY');
});
