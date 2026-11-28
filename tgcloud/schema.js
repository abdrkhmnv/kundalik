// Kundalik — database sxemasi (tgcloud SDK, SQLite).
//
// MUHIM: Telegram Serverless foreign key'larni qo'llab-quvvatlamaydi
// (`.references()` va `foreignKey()` deploy'ni to'xtatadi). Shuning uchun
// bog'lanishlar oddiy integer ustunlar orqali saqlanadi, yaxlitlik esa
// tgcloud/lib/* modullarida kod darajasida tekshiriladi.
//
// Vaqt ustunlari — unix sekundlar (integer). Kodda `now()` bilan yoziladi.

import { table, integer, text, boolean, index, sql } from 'sdk/db';

// Foydalanuvchilar: bitta Telegram akkaunt = bitta profil (telegram_id UNIQUE).
export const users = table('users', {
  id:         integer('id').primaryKey({ autoIncrement: true }),
  telegramId: integer('telegram_id').notNull().unique(),
  firstName:  text('first_name').notNull(),
  lastName:   text('last_name').notNull(),
  role:       text('role').notNull(), // 'teacher' | 'student'
  createdAt:  integer('created_at').notNull().default(sql`(unixepoch())`),
  updatedAt:  integer('updated_at').notNull().default(sql`(unixepoch())`),
}, (t) => ({
  roleIdx: index('idx_users_role').on(t.role),
}));

// Fanlar: har bir foydalanuvchining o'z ro'yxati.
// owner_key = "<owner_id>:<nom kichik harfda>" — bitta egada takroriy nomni bloklaydi.
export const subjects = table('subjects', {
  id:        integer('id').primaryKey({ autoIncrement: true }),
  ownerId:   integer('owner_id').notNull(),
  name:      text('name').notNull(),
  ownerKey:  text('owner_key').notNull().unique(),
  createdAt: integer('created_at').notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at').notNull().default(sql`(unixepoch())`),
}, (t) => ({
  ownerIdx: index('idx_subjects_owner').on(t.ownerId),
}));

// Ustoz–o'quvchi bog'lanishi. pair_key = "<teacher_id>:<student_id>" (UNIQUE).
export const connections = table('connections', {
  id:        integer('id').primaryKey({ autoIncrement: true }),
  teacherId: integer('teacher_id').notNull(),
  studentId: integer('student_id').notNull(),
  pairKey:   text('pair_key').notNull().unique(),
  status:    text('status').notNull(), // 'active' | 'removed'
  createdAt: integer('created_at').notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at').notNull().default(sql`(unixepoch())`),
}, (t) => ({
  teacherIdx: index('idx_connections_teacher').on(t.teacherId),
  studentIdx: index('idx_connections_student').on(t.studentId),
}));

// Ustoz yaratgan 6 xonali ulanish kodlari.
export const connectionCodes = table('connection_codes', {
  id:        integer('id').primaryKey({ autoIncrement: true }),
  teacherId: integer('teacher_id').notNull(),
  code:      text('code').notNull(),
  expiresAt: integer('expires_at').notNull(),
  isActive:  boolean('is_active').notNull().default(true),
  createdAt: integer('created_at').notNull().default(sql`(unixepoch())`),
}, (t) => ({
  codeIdx:    index('idx_codes_code').on(t.code),
  teacherIdx: index('idx_codes_teacher').on(t.teacherId),
}));

// O'quvchidan ustozga ulanish so'rovlari.
export const connectionRequests = table('connection_requests', {
  id:        integer('id').primaryKey({ autoIncrement: true }),
  teacherId: integer('teacher_id').notNull(),
  studentId: integer('student_id').notNull(),
  codeId:    integer('code_id').notNull(),
  status:    text('status').notNull(), // 'pending' | 'approved' | 'rejected' | 'cancelled'
  createdAt: integer('created_at').notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at').notNull().default(sql`(unixepoch())`),
}, (t) => ({
  teacherIdx: index('idx_requests_teacher').on(t.teacherId),
  studentIdx: index('idx_requests_student').on(t.studentId),
}));

// Baholar (0–5). Faqat ustoz yozadi. Fan — ustozning o'z fani yoki o'quvchining o'z fani.
export const grades = table('grades', {
  id:        integer('id').primaryKey({ autoIncrement: true }),
  teacherId: integer('teacher_id').notNull(),
  studentId: integer('student_id').notNull(),
  subjectId: integer('subject_id').notNull(),
  grade:     integer('grade').notNull(),
  comment:   text('comment').notNull().default(''),
  // Bahoning sanasi va vaqti: qo'yilgan payt (server vaqti), keyin o'zgarmaydi. Unix sekund.
  // Nullable: mavjud jadvalga xavfsiz qo'shilgan; bo'sh bo'lsa created_at ishlatiladi.
  gradedAt:  integer('graded_at'),
  // Baho qaysi imzo bilan tasdiqlangan (signatures.id). Eski baholarda bo'sh.
  signatureId: integer('signature_id'),
  createdAt: integer('created_at').notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at').notNull().default(sql`(unixepoch())`),
}, (t) => ({
  teacherIdx: index('idx_grades_teacher').on(t.teacherId),
  studentIdx: index('idx_grades_student').on(t.studentId),
  subjectIdx: index('idx_grades_subject').on(t.subjectId),
  createdIdx: index('idx_grades_created').on(t.createdAt),
  gradedIdx:  index('idx_grades_graded').on(t.gradedAt),
}));

// Ustoz imzolari (chizilgan). path — server tekshirib qurgan SVG path (faqat M/L buyruqlari va raqamlar).
// Har yangi chizish yangi qator: eski baholar o'z imzosini saqlab qoladi. Joriy imzo — eng oxirgisi.
export const signatures = table('signatures', {
  id:        integer('id').primaryKey({ autoIncrement: true }),
  userId:    integer('user_id').notNull(),
  path:      text('path').notNull(),
  createdAt: integer('created_at').notNull().default(sql`(unixepoch())`),
}, (t) => ({
  userIdx: index('idx_signatures_user').on(t.userId),
}));

// Brute-force himoyasi uchun oddiy hisoblagich (masalan, "join:<user_id>").
export const rateLimits = table('rate_limits', {
  key:         text('key').primaryKey(),
  windowStart: integer('window_start').notNull(),
  count:       integer('count').notNull().default(0),
});
