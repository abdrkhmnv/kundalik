// Brauzerda to'liq foydalanuvchi oqimi (Playwright). Dev-server ishlab turgan bo'lishi kerak.
// node test/ui-flow.mjs [baseUrl] [shotsDir]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const BASE = process.argv[2] || 'http://localhost:5173';
const SHOTS = process.argv[3] || '/tmp/shots';
const errors = [];

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const mk = async (user, name, extra = '') => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 400/.test(m.text())) errors.push(`${name} console: ${m.text()}`); });
  await p.goto(`${BASE}/?user=${user}&name=${encodeURIComponent(name)}${extra}`);
  return p;
};
const shot = (p, n) => p.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true });
const settle = (p) => p.waitForTimeout(450);
const step = (s) => console.log('✓', s);

/** Imzo maydoniga sichqoncha bilan to'lqinsimon imzo chizadi va saqlaydi. */
async function drawSignature(p, shotName) {
  await p.waitForSelector('.sheet canvas.sig-pad');
  await p.waitForTimeout(400);
  const box = await p.locator('.sheet canvas.sig-pad').boundingBox();
  const sx = box.x + box.width * 0.12; const sy = box.y + box.height * 0.55;
  await p.mouse.move(sx, sy); await p.mouse.down();
  for (let i = 1; i <= 40; i++) await p.mouse.move(sx + i * box.width * 0.016, sy + Math.sin(i / 2.5) * box.height * 0.22 - i * 0.6);
  await p.mouse.up();
  await p.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.35); await p.mouse.down();
  for (let i = 1; i <= 15; i++) await p.mouse.move(box.x + box.width * (0.55 + i * 0.02), box.y + box.height * (0.35 + Math.cos(i / 2) * 0.12));
  await p.mouse.up();
  if (await p.isDisabled('.sheet [data-save]')) throw new Error('imzo saqlash tugmasi faol emas');
  if (shotName) await shot(p, shotName);
  await p.click('.sheet [data-save]');
  await p.waitForSelector('.toast:has-text("Imzo saqlandi")');
}

// --- Ustoz ro'yxatdan o'tadi
const T = await mk(2001, 'Aziza', '&last=Karimova');
await T.waitForSelector('#reg');
await shot(T, '01-register');
await T.click('[data-role=teacher]');
await T.click('#reg-submit');
await T.waitForSelector('.greet-name'); await settle(T);
await shot(T, '02-teacher-home-empty');
step('ustoz ro‘yxatdan o‘tdi');

// --- Fan qo'shish
await T.click('[data-tab=subjects]');
for (const n of ['Matematika', 'Fizika', 'Ingliz tili']) {
  await T.fill('#add-subject input', n);
  await T.click('#add-subject button');
  await T.waitForFunction((n) => [...document.querySelectorAll('.row-title')].some((e) => e.textContent === n), n);
}
await settle(T); await shot(T, '03-teacher-subjects');
step('fanlar qo‘shildi');

// --- Ulanish kodi
await T.click('[data-tab=connect]');
await T.click('[data-new]');
await T.waitForSelector('.code-digits'); await settle(T);
const code = await T.$$eval('.code-digits span', (s) => s.map((x) => x.textContent).join(''));
await T.click('[data-copy]');
await T.click('[data-share]');
const links = await T.evaluate(() => window.__devLinks);
if (!links[0]?.includes('t.me/share/url') || !decodeURIComponent(links[0]).includes(`start=join_${code}`)) throw new Error('share link noto‘g‘ri: ' + links[0]);
await shot(T, '04-teacher-code');
step(`kod yaratildi: ${code}`);

// --- O'quvchi ro'yxatdan o'tadi (deep link bilan kod avtomatik qo'yiladi)
const S = await mk(3001, 'Jasur', `&last=Toshmatov&join=${code}`);
await S.waitForSelector('#reg');
await S.click('[data-role=student]');
await S.click('#reg-submit');
await S.waitForSelector('#join'); await settle(S);
const prefilled = await S.inputValue('#join input');
if (prefilled !== code) throw new Error('kod avtomatik qo‘yilmadi');
await shot(S, '05-student-join-prefilled');
await S.click('#join-btn');
await S.waitForSelector('.pill.pending'); await settle(S);
await shot(S, '06-student-request-pending');
step('o‘quvchi so‘rov yubordi');

// --- Ustoz tasdiqlaydi
await T.click('[data-tab=home]');
await T.waitForSelector('.banner'); await settle(T);
await T.click('[data-tab=connect]');
await T.waitForSelector('[data-approve]'); await settle(T);
await shot(T, '07-teacher-requests');
await T.click('[data-approve]');
await T.waitForSelector('.empty b:text("Yangi so‘rovlar yo‘q")');
step('ustoz tasdiqladi');

// --- Baho qo'yish
await T.click('[data-tab=grade]');
await T.waitForSelector('#grade-form');
// Imzosiz saqlab bo'lmaydi
await T.click('#subject-chips .chip:text-is("Matematika")'); await T.click('.gp[data-g="5"]');
if (!(await T.isDisabled('#grade-save'))) throw new Error('imzosiz saqlash tugmasi faol bo‘lmasligi kerak');
await T.click('#sig-box [data-resign]');
await drawSignature(T, '07b-signature-pad');
await T.waitForSelector('#sig-box .sig-card');
step('ustoz imzo chizdi');
const grades = [[ 'Matematika', 5, 'A’lo! Uy vazifasi to‘liq bajarilgan' ], ['Matematika', 4, ''], ['Fizika', 3, 'Formulalarni takrorlang'], ['Ingliz tili', 5, '']];
for (const [subj, g, c] of grades) {
  await T.click(`#subject-chips .chip:text-is("${subj}")`);
  await T.click(`.gp[data-g="${g}"]`);
  if (c) await T.fill('#grade-form textarea', c);
  if (g === 5 && subj === 'Matematika') { await settle(T); await shot(T, '08-teacher-grade-form'); }
  if (await T.isDisabled('#grade-save')) throw new Error('saqlash tugmasi faol emas');
  await T.click('#grade-save');
  await T.waitForSelector('.toast'); await T.waitForSelector('#grade-form');
  await T.waitForTimeout(150);
}
await settle(T); await shot(T, '09-teacher-grade-history');
step('4 ta baho qo‘yildi');

// --- Bahoni tahrirlash
await T.click('[data-edit-grade]');
await T.waitForSelector('.sheet .gp'); await settle(T);
await shot(T, '10-edit-grade-sheet');
await T.click('.sheet .gp[data-g="4"]');
await T.click('.sheet [data-save]');
await T.waitForSelector('.toast:has-text("Baho yangilandi")');
step('baho tahrirlandi');

// --- O'quvchi detali
await T.click('[data-tab=students]');
await T.waitForSelector('[data-student]'); await settle(T);
await shot(T, '11-teacher-students');
await T.click('[data-student]');
await T.waitForSelector('[data-remove]'); await settle(T);
await shot(T, '12-teacher-student-detail');
await T.click('[data-tab=profile]'); await T.waitForSelector('#p-sig .sig-card'); await settle(T);
await shot(T, '12b-teacher-profile-signature');
await T.click('[data-tab=home]');
await T.waitForSelector('.hero-value'); await settle(T);
await shot(T, '13-teacher-home');
step('ustoz dashboard');

// --- O'quvchi baholarini ko'radi
await S.click('[data-tab=home]');
await S.waitForSelector('.hero-value'); await settle(S);
await shot(S, '14-student-home');
const avg = await S.textContent('.hero-value');
if (!avg.startsWith('4')) throw new Error('o‘rtacha noto‘g‘ri: ' + avg); // (4+4+3+5)/4 = 4
await S.click('[data-tab=grades]');
await S.waitForSelector('[data-grade-id]');
if (await S.$('[data-edit-grade], [data-del-grade]')) throw new Error('o‘quvchida tahrir tugmasi bor!');
await settle(S); await shot(S, '15-student-grades');
// Baho tafsiloti — ustoz imzosi bilan
await S.click('[data-grade-id] .row-title');
await S.waitForSelector('.sheet .sig-doc svg.sig-svg path'); await settle(S);
await shot(S, '15b-student-grade-detail-signature');
await S.click('.sheet [data-close]'); await S.waitForTimeout(300);
step('o‘quvchi baho tafsilotida ustoz imzosini ko‘rdi');
await S.click('[data-filter=subject_id] .chip:text-is("Fizika")');
await S.waitForFunction(() => document.querySelectorAll('[data-grade-id]').length === 1);
step('o‘quvchi baholarni ko‘rdi va filtrladi');

await S.click('[data-tab=subjects]');
await S.fill('#add-subject input', 'Tarix');
await S.click('#add-subject button');
await S.waitForSelector('.row-title:text-is("Tarix")'); await settle(S);
await shot(S, '16-student-subjects');
await S.click('[data-tab=teachers]'); await S.waitForSelector('[data-teacher]'); await settle(S);
await shot(S, '17-student-teachers');
await S.click('[data-tab=profile]'); await S.waitForSelector('#profile'); await settle(S);
await shot(S, '18-student-profile');
step('o‘quvchi fan qo‘shdi, ustozlar va profil');

// --- Ikkinchi ustoz: o'quvchi ikki ustozga ulanadi, baholar alohida ko'rinadi
const T2 = await mk(2002, 'Bobur', '&last=Mirzayev');
await T2.click('[data-role=teacher]'); await T2.click('#reg-submit'); await T2.waitForSelector('.greet-name');
await T2.click('[data-tab=subjects]'); await T2.fill('#add-subject input', 'Kimyo'); await T2.click('#add-subject button');
await T2.waitForSelector('.row-title:text-is("Kimyo")');
await T2.click('[data-tab=connect]'); await T2.click('[data-new]'); await T2.waitForSelector('.code-digits');
const code2 = await T2.$$eval('.code-digits span', (s) => s.map((x) => x.textContent).join(''));
await S.click('[data-tab=teachers]'); await S.waitForSelector('#join');
await S.fill('#join input', code2); await S.click('#join-btn'); await S.waitForSelector('.pill.pending');
await T2.click('[data-tab=home]'); await T2.click('[data-tab=connect]'); await T2.waitForSelector('[data-approve]'); await T2.click('[data-approve]');
await T2.waitForSelector('.empty b:text("Yangi so‘rovlar yo‘q")');
await T2.click('[data-tab=grade]'); await T2.waitForSelector('#grade-form');
await T2.click('#sig-box [data-resign]'); await drawSignature(T2);
await T2.click('#subject-chips .chip:text-is("Kimyo")');
await T2.click('.gp[data-g="2"]'); await T2.fill('#grade-form textarea', 'Laboratoriya ishini qayta topshiring'); await T2.click('#grade-save');
await T2.waitForSelector('.toast');
await S.click('[data-tab=grades]'); await S.waitForSelector('[data-filter=teacher_id]');
await S.click('[data-filter=teacher_id] .chip:text-is("Barcha ustozlar")');
await S.waitForSelector('[data-filter=subject_id]');
await S.click('[data-filter=subject_id] .chip:text-is("Barcha fanlar")');
await S.waitForFunction(() => document.querySelectorAll('.teacher-group').length === 2, null, { timeout: 5000 }).catch(() => {});
await settle(S);
const groups = await S.$$eval('.teacher-group', (g) => g.length);
if (groups !== 2) throw new Error('ustozlar bo‘yicha guruhlar: ' + groups);
await shot(S, '19-student-grades-two-teachers');
step('ikki ustoz baholari alohida guruhlarda');

// --- Ustoz A o'quvchi sahifasida ikkala ustoz baholarini va o'quvchi fanlarini ko'radi
await T.click('[data-tab=students]'); await T.waitForSelector('[data-student]'); await T.click('[data-student]');
await T.waitForSelector('[data-remove]'); await settle(T);
const rows = await T.$$eval('[data-grade-id]', (r) => r.length);
const editBtns = await T.$$eval('[data-edit-grade]', (r) => r.length);
const hasTarix = await T.$$eval('.chip', (c) => c.some((x) => x.textContent.includes('Tarix')));
if (rows !== 5 || editBtns !== 4 || !hasTarix) throw new Error(`o‘quvchi sahifasi: baholar=${rows}, tahrir=${editBtns}, Tarix=${hasTarix}`);
await shot(T, '19b-teacher-sees-all-grades');
step('ustoz barcha ustozlar baholari va o‘quvchi fanlarini ko‘rdi (begona baho tahrirlanmaydi)');

// --- Ustoz o'quvchi qo'shgan fanga baho qo'yadi; sana/vaqt avtomatik, tanlash maydoni yo'q
await T.click('[data-tab=grade]'); await T.waitForSelector('#grade-form');
if (await T.$('input[type=datetime-local]')) throw new Error('sana tanlash maydoni bo‘lmasligi kerak');
await T.click('#subject-chips .chip:text-is("Tarix")');
await T.click('.gp[data-g="5"]');
await T.fill('#grade-form textarea', 'Referat');
await settle(T); await shot(T, '19c-grade-student-subject-with-date');
await T.click('#grade-save'); await T.waitForSelector('.toast:has-text("saqlandi")');
await S.click('[data-tab=home]'); await S.click('[data-tab=grades]'); await S.waitForSelector('[data-grade-id]');
await S.click('[data-filter=subject_id] .chip:text-is("Tarix")');
await S.waitForFunction(() => document.querySelectorAll('[data-grade-id]').length === 1);
const sub = await S.textContent('[data-grade-id] .row-sub');
const hm = new Date(); const hhmm = `${String(hm.getHours()).padStart(2, '0')}:`;
if (!sub.includes('Bugun, ' + hhmm.slice(0, 2))) throw new Error('sana/vaqt noto‘g‘ri: ' + sub);
// Tahrirlash oynasida sana faqat ko'rsatiladi
await T.click('[data-tab=grade]'); await T.waitForSelector('[data-edit-grade]'); await T.click('[data-edit-grade]');
await T.waitForSelector('.sheet .locked-date');
if (await T.$('.sheet input[type=datetime-local]')) throw new Error('tahrirlashda sana o‘zgartirilmasligi kerak');
await settle(T); await shot(T, '19e-edit-sheet-locked-date');
await T.click('.sheet [data-close]');
await S.click('[data-tab=subjects]'); await S.waitForSelector('[data-delete]');
await S.click('[data-delete]'); await S.click('.sheet [data-act=yes]');
await S.waitForSelector('.toast.err'); await settle(S);
await shot(S, '19d-student-cannot-delete-graded-subject');
step('o‘quvchi fanida baho; sana/vaqt avtomatik va o‘zgarmas; baholangan fan o‘chirilmaydi');

// --- Dark mode
const D = await mk(3001, 'Jasur', '&theme=dark');
await D.waitForSelector('.hero-value'); await settle(D);
await shot(D, '20-student-home-dark');
const DT = await mk(2001, 'Aziza', '&theme=dark');
await DT.waitForSelector('.hero-value'); await DT.click('[data-tab=grade]'); await DT.waitForSelector('#grade-form'); await settle(DT);
await shot(DT, '21-teacher-grade-dark');
step('dark mode');

// --- Xatolik ko'rinishi: noto'g'ri kod
const S3 = await mk(3003, 'Olim', '&last=Qodirov');
await S3.click('[data-role=student]'); await S3.click('#reg-submit');
await S3.waitForSelector('[data-tab=teachers]'); await S3.click('[data-tab=teachers]'); await S3.waitForSelector('#join');
await S3.fill('#join input', code === '000000' ? '111111' : '000000'); await S3.click('#join-btn');
await S3.waitForSelector('.toast.err'); await S3.waitForTimeout(250);
await shot(S3, '22-invalid-code-toast');
step('noto‘g‘ri kod xabari');

// --- Kichik ekran (320px)
const small = await browser.newContext({ viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true });
const SP = await small.newPage(); SP.on('pageerror', (e) => errors.push('small: ' + e.message));
await SP.goto(`${BASE}/?user=2001&name=Aziza`); await SP.waitForSelector('.hero-value'); await settle(SP);
const overflow = await SP.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
if (overflow) throw new Error('320px ekranda gorizontal overflow');
await shot(SP, '23-small-screen');
step('320px ekran');

await browser.close();
if (errors.length) { console.error('JS xatolar:\n' + errors.join('\n')); process.exit(1); }
console.log('UI oqimi muvaffaqiyatli');
