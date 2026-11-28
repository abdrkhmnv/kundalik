import { fail } from './errors.js';
import { NAME_MAX, SUBJECT_NAME_MAX, COMMENT_MAX, MIN_GRADE, MAX_GRADE, GRADE_DATE_MAX_FUTURE_SECONDS, GRADE_DATE_MIN } from './config.js';

// Boshqaruv belgilari va ko'rinmas "bidi" belgilarni olib tashlaydi.
const CONTROL_RE = /[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁦-⁩﻿]/g;

/** Endpoint kirishini obyekt sifatida qaytaradi. */
export function asInput(input) {
  if (input === undefined || input === null) return {};
  if (typeof input !== 'object' || Array.isArray(input)) fail('Noto‘g‘ri so‘rov', 'BAD_INPUT');
  return input;
}

/** Matnni tozalaydi: boshqaruv belgilarini olib tashlaydi, bo'shliqlarni siqadi. */
export function cleanText(value, { field, max, min = 0, multiline = false }) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') fail(`${field}: matn kiritilishi kerak`, 'BAD_INPUT');
  let s = multiline
    ? value.replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(CONTROL_RE, '').replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim()
    : value.replace(CONTROL_RE, '').replace(/\s+/g, ' ').trim();
  if (s.length < min) fail(min <= 1 ? `${field} kiritilishi shart` : `${field} kamida ${min} ta belgidan iborat bo‘lsin`, 'BAD_INPUT');
  if (s.length > max) fail(`${field} ${max} ta belgidan oshmasin`, 'BAD_INPUT');
  return s;
}

// Ism/familiya: harflar, apostrof turlari, tire, nuqta va bo'shliq.
const PERSON_NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}'ʻʼ‘’` .\-]*$/u;

export function personName(value, field) {
  const s = cleanText(value, { field, max: NAME_MAX, min: 1 });
  if (!PERSON_NAME_RE.test(s)) fail(`${field} faqat harflardan iborat bo‘lsin`, 'BAD_INPUT');
  return s;
}

export function subjectName(value) {
  return cleanText(value, { field: 'Fan nomi', max: SUBJECT_NAME_MAX, min: 1 });
}

export function comment(value) {
  return cleanText(value, { field: 'Izoh', max: COMMENT_MAX, min: 0, multiline: true });
}

export function role(value) {
  if (value !== 'teacher' && value !== 'student') fail('Rolni tanlang: Ustoz yoki O‘quvchi', 'BAD_INPUT');
  return value;
}

/** Musbat butun ID. */
export function id(value, field = 'ID') {
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (!Number.isSafeInteger(n) || n <= 0) fail(`${field} noto‘g‘ri`, 'BAD_INPUT');
  return n;
}

/** Ixtiyoriy ID: bo'sh bo'lsa null. */
export function optionalId(value, field) {
  if (value === undefined || value === null || value === '') return null;
  return id(value, field);
}

/** Baho: faqat 0..5 oralig'idagi butun son. */
export function grade(value) {
  const n = typeof value === 'string' && /^\d$/.test(value) ? Number(value) : value;
  if (!Number.isInteger(n) || n < MIN_GRADE || n > MAX_GRADE) {
    fail(`Baho ${MIN_GRADE} dan ${MAX_GRADE} gacha bo‘lishi kerak`, 'BAD_GRADE');
  }
  return n;
}

export function code(value) {
  const s = typeof value === 'number' ? String(value) : String(value ?? '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(s)) fail('Kod 6 ta raqamdan iborat bo‘lishi kerak', 'BAD_CODE');
  return s;
}

export function limit(value, def = 20, max = 100) {
  if (value === undefined || value === null) return def;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) return def;
  return Math.min(n, max);
}

export function offset(value) {
  const n = Number(value ?? 0);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

/** Baho sanasi/vaqti (unix sekund). Bo'sh bo'lsa — `fallback`. */
export function gradeDate(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (!Number.isInteger(n)) fail('Sana va vaqt noto‘g‘ri', 'BAD_DATE');
  const nowSec = Math.floor(Date.now() / 1000);
  if (n < GRADE_DATE_MIN) fail('Sana juda eski', 'BAD_DATE');
  if (n > nowSec + GRADE_DATE_MAX_FUTURE_SECONDS) fail('Kelajakdagi sanaga baho qo‘yib bo‘lmaydi', 'BAD_DATE');
  return n;
}
