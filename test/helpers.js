import * as schema from '../tgcloud/schema.js';
import { __resetDatabase, __raw, apiCalls, apiConfig, EndpointError } from 'sdk';

export { apiCalls, apiConfig };
export const rawDb = () => __raw();

export function freshDb() {
  __resetDatabase(schema);
  apiCalls.length = 0;
  apiConfig.failChats.clear();
}

let nextTgId = 1000;
export function tgUser(overrides = {}) {
  nextTgId += 1;
  return { id: nextTgId, first_name: 'Test', last_name: 'User', language_code: 'uz', ...overrides };
}

/**
 * tgcloud javobni o'girishda faqat satr kalitli obyektlarni qabul qiladi:
 * {0: 1} kabi raqamli (index) kalitlar "v8::Object key is not a string" xatosini beradi.
 * Testlarda shu cheklovni tekshiramiz.
 */
export function assertPlatformSerializable(value, path = 'result') {
  if (value === null || typeof value !== 'object') return;
  if (Array.isArray(value)) { value.forEach((v, i) => assertPlatformSerializable(v, `${path}[${i}]`)); return; }
  for (const [k, v] of Object.entries(value)) {
    if (/^(0|[1-9]\d*)$/.test(k)) throw new Error(`${path}: raqamli kalit "${k}" — tgcloud buni o'gira olmaydi, massiv yoki satr kalit ishlating`);
    assertPlatformSerializable(v, `${path}.${k}`);
  }
}

/** Endpointni platforma kabi chaqiradi: JSON kirish/chiqish, tekshirilgan initData. */
export async function call(name, input, user) {
  const mod = await import(`../tgcloud/endpoints/${name}.js`);
  const ctx = { initData: user ? { user, auth_date: Math.floor(Date.now() / 1000) } : {} };
  try {
    const res = await mod.default(input === undefined ? undefined : JSON.parse(JSON.stringify(input)), ctx);
    assertPlatformSerializable(res, name);
    return { ok: true, data: JSON.parse(JSON.stringify(res ?? null)) };
  } catch (err) {
    if (err instanceof EndpointError) return { ok: false, error: err.message, code: err.parameters?.code };
    throw err;
  }
}

export async function ok(name, input, user) {
  const r = await call(name, input, user);
  if (!r.ok) throw new Error(`${name} failed: ${r.code} ${r.error}`);
  return r.data;
}

export async function handler(name, payload) {
  const mod = await import(`../tgcloud/handlers/${name}.js`);
  return mod.default(payload, { update: { update_id: 1, [name]: payload } });
}

/** Namuna imzo nuqtalari (to'lqinsimon chiziq). */
export function sampleStrokes(seed = 0) {
  const a = []; const b = [];
  for (let i = 0; i <= 40; i++) a.push([60 + i * 20, Math.round(200 + Math.sin((i + seed) / 3) * 80)]);
  for (let i = 0; i <= 10; i++) b.push([300 + i * 30, 320]);
  return [a, b];
}

/** Ustoz imzosini saqlaydi. */
export async function sign(teacherTg, seed = 0) {
  return (await ok('saveSignature', { strokes: sampleStrokes(seed) }, teacherTg)).signature;
}

/** Ustoz va o'quvchini ro'yxatdan o'tkazib, bog'laydi (ustoz imzosi bilan). */
export async function setupPair(tName = ['Aziza', 'Karimova'], sName = ['Jasur', 'Toshmatov']) {
  const tTg = tgUser({ first_name: tName[0] });
  const sTg = tgUser({ first_name: sName[0] });
  const teacher = (await ok('register', { first_name: tName[0], last_name: tName[1], role: 'teacher' }, tTg)).user;
  const student = (await ok('register', { first_name: sName[0], last_name: sName[1], role: 'student' }, sTg)).user;
  const { code } = await ok('createInviteCode', {}, tTg);
  const { request } = await ok('sendJoinRequest', { code: code.code }, sTg);
  await ok('respondJoinRequest', { id: request.id, action: 'approve' }, tTg);
  await sign(tTg);
  return { tTg, sTg, teacher, student, code: code.code };
}
