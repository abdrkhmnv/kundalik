// Kundalik — Mini App asosiy moduli: holat, navigatsiya va barcha ekranlar.
import { api } from './api.js';
import {
  html, raw, icon, avatar, gradeBadge, formatDate, timeLeft, avgText, avgClass, gradeColor,
  toast, openSheet, closeSheet, sheetOpen, confirmSheet, withLoading, haptic, tg,
  signatureSvg, createSignaturePad,
} from './ui.js';

const app = document.getElementById('app');

const state = {
  user: null,
  bot: null,
  tab: 'home',
  sub: null,            // ichki ekran, masalan { name: 'student', id }
  pending: 0,           // ustozga kelgan so'rovlar soni (nav belgisi)
  joinCode: null,       // deep link orqali kelgan kod
  gradeForm: { student_id: null, subject_id: null, grade: null, comment: '' },
  gradeFilter: { subject_id: null, teacher_id: null },
  renderId: 0,
};
let timers = [];
const clearTimers = () => { timers.forEach(clearInterval); timers = []; };

const TABS = {
  teacher: [
    { id: 'home', label: 'Asosiy', icon: 'home' },
    { id: 'students', label: 'O‘quvchilar', icon: 'users' },
    { id: 'grade', label: 'Baholash', icon: 'star' },
    { id: 'subjects', label: 'Fanlar', icon: 'book' },
    { id: 'connect', label: 'Ulanish', icon: 'link' },
    { id: 'profile', label: 'Profil', icon: 'user' },
  ],
  student: [
    { id: 'home', label: 'Asosiy', icon: 'home' },
    { id: 'grades', label: 'Baholarim', icon: 'star' },
    { id: 'subjects', label: 'Fanlarim', icon: 'book' },
    { id: 'teachers', label: 'Ustozlarim', icon: 'teacher' },
    { id: 'profile', label: 'Profil', icon: 'user' },
  ],
};

// ======================================================================
// Ishga tushirish
// ======================================================================
function setupTelegram() {
  const w = tg();
  if (!w) return;
  try {
    w.ready();
    w.expand();
    w.disableVerticalSwipes?.();
    const applyTheme = () => {
      document.documentElement.dataset.theme = w.colorScheme === 'dark' ? 'dark' : 'light';
      const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
      if (bg) { w.setHeaderColor?.(bg); w.setBackgroundColor?.(bg); w.setBottomBarColor?.(bg); }
    };
    applyTheme();
    w.onEvent?.('themeChanged', applyTheme);
    w.BackButton?.onClick(goBack);
  } catch { /* eski klient */ }
}

function readJoinCode() {
  const q = new URLSearchParams(location.search).get('join');
  const sp = tg()?.initDataUnsafe?.start_param;
  const fromStart = sp && /^join_(\d{6})$/.exec(sp)?.[1];
  const code = (q && /^\d{6}$/.test(q) ? q : null) ?? fromStart ?? null;
  return code;
}

// Har qanday baho qatori bosilganda — tafsilot (imzo bilan). Tugmalar bundan mustasno.
app.addEventListener('click', (e) => {
  const row = e.target.closest('[data-grade-id]');
  if (!row || e.target.closest('button, a, input, textarea')) return;
  openGradeDetail(Number(row.dataset.gradeId));
});

async function boot() {
  if (!tg()) document.documentElement.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  setupTelegram();
  state.joinCode = readJoinCode();
  try {
    const s = await api.session();
    state.bot = s.bot_username;
    if (!s.registered) return renderRegister(s.suggested);
    state.user = s.user;
    if (state.joinCode && state.user.role === 'student') state.tab = 'teachers';
    renderShell();
  } catch (err) {
    renderFatal(err);
  }
}

function renderFatal(err) {
  app.innerHTML = String(html`
    <main class="screen no-nav">
      <div class="empty" style="margin-top:18vh">
        <div class="empty-ico">${icon('info', 28)}</div>
        <b>Kundalikni ochib bo‘lmadi</b>
        <div>${err?.message ?? 'Noma’lum xatolik'}</div>
        <button class="btn mt16" id="retry">${icon('refresh', 18)} Qayta urinish</button>
      </div>
    </main>`);
  document.getElementById('retry').onclick = () => location.reload();
}

// ======================================================================
// Ro'yxatdan o'tish
// ======================================================================
function renderRegister(suggested = {}) {
  let role = null;
  app.innerHTML = String(html`
    <main class="screen no-nav stagger">
      <div class="center" style="margin:24px 0 26px">
        <div class="splash-logo" style="color:var(--brand);display:inline-block">
          <svg viewBox="0 0 64 64" width="68" height="68"><rect width="64" height="64" rx="18" fill="currentColor"/><path d="M20 16h20a6 6 0 0 1 6 6v26H24a4 4 0 0 1-4-4z" fill="#fff"/><path d="M26 26h14M26 33h10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>
        </div>
        <h1 class="page-title" style="margin-top:14px">Kundalikka xush kelibsiz</h1>
        <div class="page-sub">Profilingizni yarating — bu bir daqiqa vaqt oladi</div>
      </div>
      <form id="reg" autocomplete="off" novalidate>
        <label class="field">
          <span class="field-label">Ism</span>
          <input class="input" name="first_name" maxlength="40" placeholder="Masalan: Aziza" value="${suggested?.first_name ?? ''}" required>
        </label>
        <label class="field">
          <span class="field-label">Familiya</span>
          <input class="input" name="last_name" maxlength="40" placeholder="Masalan: Karimova" value="${suggested?.last_name ?? ''}" required>
        </label>
        <div class="field">
          <span class="field-label">Rolingizni tanlang</span>
          <div class="roles">
            <button type="button" class="role" data-role="teacher">
              <div class="role-ico">${icon('teacher', 22)}</div>
              <b>Ustoz</b><span>O‘quvchilarni baholayman</span>
            </button>
            <button type="button" class="role" data-role="student">
              <div class="role-ico">${icon('student', 22)}</div>
              <b>O‘quvchi</b><span>Baholarimni kuzataman</span>
            </button>
          </div>
          <div class="hint">Rolni keyinchalik o‘zgartirib bo‘lmaydi.</div>
        </div>
        <button class="btn block mt16" type="submit" id="reg-submit" disabled>Davom etish</button>
      </form>
    </main>`);

  const form = document.getElementById('reg');
  const submit = document.getElementById('reg-submit');
  const validate = () => {
    submit.disabled = !(role && form.first_name.value.trim() && form.last_name.value.trim());
  };
  form.querySelectorAll('.role').forEach((b) => b.addEventListener('click', () => {
    role = b.dataset.role;
    form.querySelectorAll('.role').forEach((x) => x.classList.toggle('active', x === b));
    haptic('select');
    validate();
  }));
  form.addEventListener('input', validate);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    withLoading(submit, async () => {
      try {
        const { user } = await api.register({
          first_name: form.first_name.value, last_name: form.last_name.value, role,
        });
        state.user = user;
        state.tab = state.joinCode && user.role === 'student' ? 'teachers' : 'home';
        toast('Profil yaratildi');
        renderShell();
      } catch (err) {
        if (err.code === 'ALREADY_REGISTERED') return boot();
        toast(err.message, 'err');
      }
    });
  });
  validate();
}

// ======================================================================
// Asosiy qobiq: ekran + pastki navigatsiya
// ======================================================================
function renderShell() {
  app.innerHTML = '<main class="screen" id="screen"></main><nav class="nav" id="nav"></nav>';
  renderNav();
  renderTab();
}

function renderNav() {
  const nav = document.getElementById('nav');
  if (!nav) return;
  const tabs = TABS[state.user.role];
  nav.innerHTML = String(html`<div class="nav-inner">${tabs.map((t) => html`
    <button class="nav-item ${state.tab === t.id ? 'active' : ''}" data-tab="${t.id}" aria-label="${t.label}">
      <div class="nav-ico">${icon(t.icon, 22, state.tab === t.id ? 2.2 : 1.9)}</div>
      <span>${t.label}</span>
      ${t.id === 'connect' && state.pending ? html`<i class="badge-dot">${state.pending}</i>` : ''}
    </button>`)}</div>`);
  nav.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => go(b.dataset.tab)));
}

function go(tab, sub = null) {
  if (state.tab === tab && !sub && !state.sub) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  haptic('select');
  state.tab = tab;
  state.sub = sub;
  renderNav();
  renderTab();
}

function goBack() {
  if (sheetOpen()) return closeSheet();
  if (state.sub) { state.sub = null; renderTab(); }
}

function updateBackButton() {
  const b = tg()?.BackButton;
  if (!b) return;
  if (state.sub) b.show(); else b.hide();
}

const VIEWS = {
  teacher: { home: teacherHome, students: teacherStudents, grade: teacherGrade, subjects: subjectsView, connect: teacherConnect, profile: profileView },
  student: { home: studentHome, grades: studentGrades, subjects: subjectsView, teachers: studentTeachers, profile: profileView },
};

async function renderTab() {
  clearTimers();
  closeSheet(true);
  updateBackButton();
  const screen = document.getElementById('screen');
  if (!screen) return;
  const id = ++state.renderId;
  screen.innerHTML = String(skeleton());
  screen.style.animation = 'none'; void screen.offsetWidth; screen.style.animation = '';
  window.scrollTo(0, 0);
  const view = state.sub?.name === 'student' ? studentDetail : VIEWS[state.user.role][state.tab];
  try {
    const content = await view();
    if (id !== state.renderId) return; // foydalanuvchi boshqa bo'limga o'tdi
    screen.innerHTML = String(content.html ?? content);
    content.mount?.(screen);
  } catch (err) {
    if (id !== state.renderId) return;
    screen.innerHTML = String(html`
      <div class="empty" style="margin-top:12vh">
        <div class="empty-ico">${icon('info', 28)}</div>
        <b>Ma’lumotni yuklab bo‘lmadi</b>
        <div>${err.message}</div>
        <button class="btn mt16" data-retry>${icon('refresh', 18)} Qayta urinish</button>
      </div>`);
    screen.querySelector('[data-retry]').onclick = () => renderTab();
  }
}

const refresh = () => renderTab();

function skeleton() {
  return html`<div class="sk" style="height:22px;width:45%;margin:6px 2px 18px"></div>
    <div class="sk sk-hero"></div><div class="sk sk-row"></div><div class="sk sk-row"></div><div class="sk sk-row"></div>`;
}

// ======================================================================
// Imzo
// ======================================================================
/** Imzo chizish oynasi. Saqlangach onSaved(signature) chaqiriladi. */
function openSignaturePad(onSaved) {
  let pad = null;
  openSheet(String(html`
    <h3 class="sheet-title">Imzo chizing</h3>
    <p class="sheet-text">Barmog‘ingiz yoki stilus bilan quyidagi maydonga imzo qo‘ying. Bu imzo qo‘ygan har bir bahongizni tasdiqlaydi.</p>
    <div class="sig-pad-wrap">
      <canvas class="sig-pad" aria-label="Imzo maydoni"></canvas>
      <div class="sig-baseline"><span>✕</span></div>
      <div class="sig-placeholder">Shu yerga imzo qo‘ying</div>
    </div>
    <div class="sig-tools">
      <button class="btn ghost sm" data-undo>${icon('back', 16)} Orqaga</button>
      <button class="btn ghost sm" data-clear>${icon('eraser', 16)} Tozalash</button>
    </div>
    <div class="btn-row"><button class="btn ghost" data-close>Bekor qilish</button><button class="btn" data-save disabled>${icon('check', 18, 2.3)} Saqlash</button></div>`), {
    onMount(el) {
      const canvas = el.querySelector('canvas');
      const save = el.querySelector('[data-save]');
      const ph = el.querySelector('.sig-placeholder');
      const update = () => {
        const n = pad?.points() ?? 0;
        save.disabled = n < 8;
        ph.hidden = n > 0;
      };
      // Sheet animatsiyasi tugagach o'lcham aniq bo'ladi
      requestAnimationFrame(() => { pad = createSignaturePad(canvas, { onChange: update }); update(); });
      el.querySelector('[data-clear]').onclick = () => { pad?.clear(); haptic('light'); };
      el.querySelector('[data-undo]').onclick = () => { pad?.undo(); haptic('light'); };
      el.querySelector('[data-close]').onclick = () => { pad?.destroy(); closeSheet(); };
      save.onclick = () => withLoading(save, async () => {
        try {
          const { signature } = await api.saveSignature(pad.strokes());
          pad.destroy();
          closeSheet();
          toast('Imzo saqlandi');
          onSaved?.(signature);
        } catch (err) { toast(err.message, 'err'); }
      });
    },
  });
}

async function openGradeDetail(id) {
  haptic('light');
  openSheet(String(html`<div class="sk" style="height:220px;border-radius:18px"></div>`));
  try {
    const { grade: g } = await api.getGrade(id);
    if (!sheetOpen()) return;
    closeSheet(true);
    openSheet(String(html`
      <div class="gd-head">
        ${gradeBadge(g.grade, 'lg')}
        <div class="row-main">
          <h3 class="sheet-title" style="margin:0">${g.subject.name}</h3>
          <div class="muted" style="font-size:14px">${g.student.full_name}</div>
        </div>
      </div>
      <div class="list flat-list">
        <div class="row compact"><div class="row-main"><div class="row-sub">Ustoz</div><div class="row-title">${g.teacher.full_name}</div></div></div>
        <div class="row compact"><div class="row-main"><div class="row-sub">Sana va vaqt</div><div class="row-title">${formatDate(g.graded_at ?? g.created_at)}${g.updated_at > g.created_at + 1 ? html` <span class="muted" style="font-weight:500;font-size:13px">· tahrirlangan ${formatDate(g.updated_at)}</span>` : ''}</div></div></div>
        ${g.comment ? html`<div class="row compact"><div class="row-main"><div class="row-sub">Izoh</div><div class="row-title" style="white-space:pre-wrap;font-weight:500">${g.comment}</div></div></div>` : ''}
      </div>
      <div class="sig-doc">
        <div class="sig-doc-label">${icon('pen', 14, 2.2)} Ustoz imzosi</div>
        ${g.signature ? signatureSvg(g.signature.path, 'ink') : html`<div class="sig-missing">Bu baho imzo funksiyasi qo‘shilishidan oldin qo‘yilgan</div>`}
        <div class="sig-doc-name">${g.teacher.full_name}</div>
      </div>
      <button class="btn ghost block mt12" data-close>Yopish</button>`), {
      onMount(el) { el.querySelector('[data-close]').onclick = () => closeSheet(); },
    });
  } catch (err) {
    closeSheet(true);
    toast(err.message, 'err');
  }
}

/** Imzo kartasi (profil va baholash formasida). */
function signatureBlock(sig, { compact = false } = {}) {
  if (!sig) {
    return html`<button type="button" class="sig-empty" data-resign>
      ${icon('pen', 22)}<div><b>Imzo chizish</b><span>Baho qo‘yish uchun imzo shart</span></div></button>`;
  }
  return html`<div class="sig-card ${compact ? 'compact' : ''}">
    ${signatureSvg(sig.path, 'ink')}
    <div class="sig-card-foot">
      <span>${icon('check', 14, 2.4)} ${compact ? 'Baho imzongiz bilan tasdiqlanadi' : `Saqlangan: ${formatDate(sig.created_at)}`}</span>
      <button type="button" class="section-link" data-resign>Qayta chizish</button>
    </div>
  </div>`;
}

// ======================================================================
// Umumiy komponentlar
// ======================================================================
function pageHead(title, sub = '', right = '') {
  return html`<div class="page-head"><div><h1 class="page-title">${title}</h1>${sub ? html`<div class="page-sub">${sub}</div>` : ''}</div>${right}</div>`;
}

function emptyState(ico, title, text, action = '') {
  return html`<div class="empty"><div class="empty-ico">${icon(ico, 26)}</div><b>${title}</b><div>${text}</div>${action}</div>`;
}

function hero(stats, label = 'O‘rtacha baho') {
  if (!stats.total) {
    return html`<div class="hero"><div class="hero-label">${label}</div><div class="hero-value">—</div><div class="hero-empty">Hozircha baholar yo‘q</div></div>`;
  }
  return html`<div class="hero">
    <div class="hero-label">${label}</div>
    <div class="hero-value">${avgText(stats.average)}<small> / 5</small></div>
    <div class="hero-meta">
      <div><b>${stats.highest}</b><span>Eng yuqori</span></div>
      <div><b>${stats.lowest}</b><span>Eng past</span></div>
      <div><b>${stats.total}</b><span>Jami baholar</span></div>
    </div>
  </div>`;
}

function tile(ico, value, label, tab) {
  return html`<button class="tile" ${tab ? raw(`data-go="${tab}"`) : ''}><div class="tile-ico">${icon(ico, 17, 2.1)}</div><div class="tile-val">${value}</div><div class="tile-lbl">${label}</div></button>`;
}

function distribution(dist, total) {
  if (!total) return '';
  const max = Math.max(1, ...Object.values(dist));
  return html`<div class="section"><div class="section-head"><h2 class="section-title">Baholar taqsimoti</h2></div>
    <div class="card"><div class="dist">${[0, 1, 2, 3, 4, 5].map((g) => html`
      <div class="dist-col">
        <div class="dist-num">${dist[g]}</div>
        <div class="dist-bar" style="height:${raw(String(Math.round((dist[g] / max) * 62) + 4))}px;background:${raw(gradeColor(g))}"></div>
        <div class="dist-lbl">${g}</div>
      </div>`)}</div></div></div>`;
}

function subjectStats(list, { showTeacher = false } = {}) {
  const rows = list.filter((s) => s.total > 0);
  if (!rows.length) return '';
  return html`<div class="section"><div class="section-head"><h2 class="section-title">Fanlar bo‘yicha</h2></div>
    <div class="list">${rows.map((s) => html`
      <div class="row compact">
        <div class="row-main">
          <div class="row-title">${s.subject.name}</div>
          <div class="row-sub">${s.total} ta baho${showTeacher && s.teacher ? html` · ${s.teacher.full_name}` : ''}</div>
          <div class="progress"><i style="width:${raw(String(Math.round(((s.average ?? 0) / 5) * 100)))}%;background:${raw(gradeColor(Math.round(s.average ?? 0)))}"></i></div>
        </div>
        <span class="chip-avg ${avgClass(s.average)}">${avgText(s.average)}</span>
      </div>`)}</div></div>`;
}

function gradeRow(g, { who = 'student', actions = false } = {}) {
  const person = who === 'student' ? g.student.full_name : g.teacher.full_name;
  return html`<div class="row" data-grade-id="${g.id}">
    ${gradeBadge(g.grade)}
    <div class="row-main">
      <div class="row-title">${g.subject.name}</div>
      <div class="row-sub">${who ? html`${person} · ` : ''}${formatDate(g.graded_at ?? g.created_at)}${g.updated_at > g.created_at + 1 ? ' · tahrirlangan' : ''}${g.signed ? html` · <span class="signed-mark">${icon('pen', 12, 2.2)} imzolangan</span>` : ''}</div>
      ${g.comment ? html`<div class="row-comment">${g.comment}</div>` : ''}
    </div>
    ${actions && g.editable !== false ? html`<div class="row-actions">
      <button class="icon-btn" data-edit-grade="${g.id}" aria-label="Tahrirlash">${icon('edit', 18)}</button>
      <button class="icon-btn danger" data-del-grade="${g.id}" aria-label="O‘chirish">${icon('trash', 18)}</button>
    </div>` : ''}
  </div>`;
}

function recentGrades(items, who) {
  return html`<div class="section"><div class="section-head"><h2 class="section-title">Oxirgi baholar</h2>
    ${items.length ? html`<button class="section-link" data-go="${state.user.role === 'teacher' ? 'grade' : 'grades'}">Barchasi</button>` : ''}</div>
    ${items.length ? html`<div class="list">${items.map((g) => gradeRow(g, { who }))}</div>`
      : html`<div class="card">${emptyState('star', 'Hozircha baholar yo‘q', state.user.role === 'teacher' ? 'Birinchi bahoni “Baholash” bo‘limida qo‘ying' : 'Ustozingiz baho qo‘yganda shu yerda ko‘rinadi')}</div>`}
  </div>`;
}

function bindCommon(root) {
  root.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
}

/** Baho tahrirlash/o'chirish tugmalarini ulaydi. */
function bindGradeActions(root, items, onChange = refresh) {
  const byId = new Map(items.map((g) => [String(g.id), g]));
  root.querySelectorAll('[data-edit-grade]').forEach((b) => b.addEventListener('click', () => editGradeSheet(byId.get(b.dataset.editGrade), onChange)));
  root.querySelectorAll('[data-del-grade]').forEach((b) => b.addEventListener('click', async () => {
    const g = byId.get(b.dataset.delGrade);
    const yes = await confirmSheet({ title: 'Bahoni o‘chirish', text: `${g.student.full_name} — ${g.subject.name}: ${g.grade}. Bu amalni qaytarib bo‘lmaydi.`, ok: 'O‘chirish', danger: true });
    if (!yes) return;
    try { await api.deleteGrade(g.id); toast('Baho o‘chirildi'); onChange(); } catch (err) { toast(err.message, 'err'); }
  }));
}

function gradePicker(selected) {
  return html`<div class="grade-picker" role="radiogroup" aria-label="Baho">${[0, 1, 2, 3, 4, 5].map((g) => html`
    <button type="button" class="gp g${g} ${selected === g ? 'active' : ''}" data-g="${g}" role="radio" aria-checked="${selected === g}">${g}</button>`)}</div>`;
}

function bindPicker(root, onPick) {
  root.querySelectorAll('.gp').forEach((b) => b.addEventListener('click', () => {
    root.querySelectorAll('.gp').forEach((x) => { x.classList.toggle('active', x === b); x.setAttribute('aria-checked', String(x === b)); });
    haptic('select');
    onPick(Number(b.dataset.g));
  }));
}

function bindCounter(root) {
  root.querySelectorAll('textarea[maxlength]').forEach((t) => {
    const c = root.querySelector(`[data-counter="${t.name}"]`);
    const upd = () => { if (c) c.textContent = `${t.value.length}/${t.maxLength}`; };
    t.addEventListener('input', upd); upd();
  });
}

function editGradeSheet(g, onChange) {
  let value = g.grade;
  openSheet(String(html`
    <h3 class="sheet-title">Bahoni tahrirlash</h3>
    <p class="sheet-text">${g.student.full_name} · ${g.subject.name}</p>
    <div class="field">${gradePicker(value)}</div>
    <div class="field"><span class="field-label">Sana va vaqt</span>
      <div class="locked-date">${icon('clock', 16)} ${formatDate(g.graded_at ?? g.created_at)} <span class="muted">· o‘zgartirib bo‘lmaydi</span></div></div>
    <label class="field"><span class="field-label">Izoh <span class="counter" data-counter="comment"></span></span>
      <textarea class="textarea" name="comment" maxlength="500" placeholder="Ixtiyoriy izoh">${g.comment}</textarea></label>
    <div class="hint" style="margin:-4px 4px 12px">${icon('pen', 12, 2.2)} Saqlanganda baho joriy imzongiz bilan qayta tasdiqlanadi</div>
    <div class="btn-row"><button class="btn ghost" data-close>Bekor qilish</button><button class="btn" data-save>Saqlash</button></div>`), {
    onMount(el) {
      bindPicker(el, (v) => { value = v; });
      bindCounter(el);
      el.querySelector('[data-close]').onclick = () => closeSheet();
      const save = el.querySelector('[data-save]');
      save.onclick = () => withLoading(save, async () => {
        try {
          await api.updateGrade({ id: g.id, grade: value, comment: el.querySelector('textarea').value });
          closeSheet(); toast('Baho yangilandi'); onChange();
        } catch (err) { toast(err.message, 'err'); }
      });
    },
  });
}

// ======================================================================
// USTOZ: Bosh sahifa
// ======================================================================
async function teacherHome() {
  const { user, stats } = await api.dashboard();
  state.user = user;
  if (state.pending !== stats.pending_requests) { state.pending = stats.pending_requests; renderNav(); }
  return {
    html: html`<div class="stagger">
      <div class="greet"><div class="greet-hello">Assalomu alaykum,</div><div class="greet-name">${user.first_name} 👋</div></div>
      ${hero(stats, 'Qo‘yilgan baholar o‘rtachasi')}
      <div class="tiles">
        ${tile('users', stats.student_count, 'O‘quvchilar', 'students')}
        ${tile('book', stats.subject_count, 'Fanlar', 'subjects')}
        ${tile('star', stats.total, 'Baholar', 'grade')}
      </div>
      ${stats.pending_requests ? html`<button class="banner" data-go="connect">
        <div class="sq">${icon('bell', 20)}</div>
        <div class="row-main"><div class="row-title">${stats.pending_requests} ta yangi so‘rov</div><div class="row-sub">O‘quvchilar ulanishni kutmoqda</div></div>
        ${icon('chevron', 18)}</button>` : ''}
      ${!stats.student_count ? html`<button class="banner" data-go="connect" style="background:var(--accent-soft)">
        <div class="sq" style="background:var(--accent)">${icon('link', 20)}</div>
        <div class="row-main"><div class="row-title">O‘quvchi taklif qiling</div><div class="row-sub">Ulanish kodini yarating va ulashing</div></div>
        ${icon('chevron', 18)}</button>` : ''}
      ${distribution(stats.distribution, stats.total)}
      ${subjectStats(stats.subjects)}
      ${recentGrades(stats.recent, 'student')}
    </div>`,
    mount: bindCommon,
  };
}

// ======================================================================
// USTOZ: O'quvchilar
// ======================================================================
async function teacherStudents() {
  const { items } = await api.listConnections();
  return {
    html: html`
      ${pageHead('O‘quvchilar', items.length ? `${items.length} ta o‘quvchi` : '', html`<button class="btn soft sm" data-go="connect">${icon('plus', 18)} Taklif</button>`)}
      ${items.length ? html`<div class="list stagger">${items.map((s) => html`
        <button class="row" data-student="${s.id}">
          ${avatar(s.full_name, s.id)}
          <div class="row-main"><div class="row-title">${s.full_name}</div>
            <div class="row-sub">${s.grade_count ? `${s.grade_count} ta baho` : 'Hozircha baholar yo‘q'}</div></div>
          <div class="row-end">${s.grade_count ? html`<span class="chip-avg ${avgClass(s.average)}">${avgText(s.average)}</span>` : ''}${icon('chevron', 18)}</div>
        </button>`)}</div>`
        : html`<div class="card">${emptyState('users', 'Hali o‘quvchilar yo‘q', 'Ulanish kodini yarating va o‘quvchilaringizga yuboring. Ular so‘rov yuborgach, tasdiqlaysiz.',
          html`<button class="btn" data-go="connect">${icon('link', 18)} Ulanish kodini olish</button>`)}</div>`}`,
    mount(root) {
      bindCommon(root);
      root.querySelectorAll('[data-student]').forEach((b) => b.addEventListener('click', () => {
        haptic('light');
        state.sub = { name: 'student', id: Number(b.dataset.student) };
        renderTab();
      }));
    },
  };
}

async function studentDetail() {
  const studentId = state.sub.id;
  const [{ student, stats, subjects }, history] = await Promise.all([
    api.studentDetail(studentId),
    api.listGrades({ student_id: studentId, limit: 50 }),
  ]);
  const multi = stats.teachers.length > 1;
  return {
    html: html`<div class="stagger">
      <button class="back-link" data-back>${icon('back', 18)} O‘quvchilar</button>
      <div class="profile-head" style="padding-top:0">
        <div style="display:flex;justify-content:center">${avatar(student.full_name, student.id, 'lg')}</div>
        <div class="profile-name">${student.full_name}</div>
        <div class="role-badge">${icon('student', 15)} O‘quvchi</div>
      </div>
      <div class="tiles">
        ${tile('chart', avgText(stats.average), 'O‘rtacha')}
        ${tile('star', stats.total, 'Baholar')}
        ${tile('teacher', stats.teachers.length, 'Ustozlar')}
      </div>
      <button class="btn block mt12" data-grade-now>${icon('star', 18)} Baho qo‘yish</button>
      ${multi ? html`<div class="section"><div class="section-head"><h2 class="section-title">Ustozlar bo‘yicha</h2></div>
        <div class="list">${stats.teachers.map((t) => html`<div class="row">
          ${avatar(t.teacher.full_name, t.teacher.id)}
          <div class="row-main"><div class="row-title">${t.teacher.full_name}${t.teacher.id === state.user.id ? ' (siz)' : ''}</div><div class="row-sub">${t.total} ta baho</div></div>
          <span class="chip-avg ${avgClass(t.average)}">${avgText(t.average)}</span></div>`)}</div></div>` : ''}
      ${subjectStats(stats.subjects, { showTeacher: multi })}
      <div class="section"><div class="section-head"><h2 class="section-title">O‘quvchi fanlari</h2></div>
        ${subjects.length ? html`<div class="card"><div class="chips wrap">${subjects.map((x) => html`<span class="chip">${icon('book', 15)} ${x.name}</span>`)}</div></div>`
          : html`<div class="card muted" style="font-size:14px">O‘quvchi hali o‘z fanlarini qo‘shmagan</div>`}
      </div>
      <div class="section"><div class="section-head"><h2 class="section-title">Baholar tarixi${multi ? ' · barcha ustozlar' : ''}</h2></div>
        ${history.items.length ? html`<div class="list">${history.items.map((g) => gradeRow(g, { who: multi ? 'teacher' : null, actions: true }))}</div>`
          : html`<div class="card">${emptyState('star', 'Hozircha baholar yo‘q', 'Bu o‘quvchiga hali baho qo‘yilmagan')}</div>`}
        ${multi ? html`<div class="hint">Faqat o‘zingiz qo‘ygan baholarni tahrirlash mumkin.</div>` : ''}
      </div>
      <button class="btn danger block mt16" data-remove>${icon('logout', 18)} Bog‘lanishdan chiqarish</button>
    </div>`,
    mount(root) {
      root.querySelector('[data-back]').onclick = goBack;
      root.querySelector('[data-grade-now]').onclick = () => { state.gradeForm.student_id = student.id; go('grade'); };
      bindGradeActions(root, history.items);
      root.querySelector('[data-remove]').onclick = async () => {
        const yes = await confirmSheet({
          title: 'Bog‘lanishdan chiqarish',
          text: `${student.full_name} o‘quvchilaringiz ro‘yxatidan chiqariladi. Qo‘yilgan baholar tarixi saqlanib qoladi.`,
          ok: 'Chiqarish', danger: true,
        });
        if (!yes) return;
        try { await api.removeStudent(student.id); toast('O‘quvchi chiqarildi'); state.sub = null; renderTab(); } catch (err) { toast(err.message, 'err'); }
      };
    },
  };
}

// ======================================================================
// USTOZ: Baholash
// ======================================================================
async function teacherGrade() {
  const [{ items: students }, { items: subjects }, history, { signature: initialSig }] = await Promise.all([
    api.listConnections(), api.listSubjects(), api.listGrades({ limit: 20 }), api.getSignature(),
  ]);
  let sig = initialSig;
  const f = state.gradeForm;
  if (!students.some((s) => s.id === f.student_id)) f.student_id = students.length === 1 ? students[0].id : null;

  // Tanlangan o'quvchi uchun mumkin bo'lgan fanlar: ustozning fanlari + o'quvchining o'z fanlari
  const studentSubjects = () => students.find((s) => s.id === f.student_id)?.subjects ?? [];
  const allowed = () => [...subjects, ...studentSubjects()];
  const fixSubject = () => {
    const list = allowed();
    if (!list.some((s) => s.id === f.subject_id)) f.subject_id = list.length === 1 ? list[0].id : null;
  };
  fixSubject();

  let historyItems = history.items;
  let nextOffset = history.next_offset;

  const chip = (s) => html`<button type="button" class="chip ${f.subject_id === s.id ? 'active' : ''}" data-v="${s.id}">${s.name}</button>`;
  const subjectChips = () => {
    const own = subjects;
    const st = studentSubjects();
    if (!f.student_id) return html`<div class="hint" style="margin-top:0">Avval o‘quvchini tanlang</div>`;
    if (!own.length && !st.length) {
      return html`<div class="hint" style="margin-top:0">Fanlar yo‘q. <button type="button" class="section-link" data-go="subjects">Fan qo‘shish</button></div>`;
    }
    return html`
      ${own.length ? html`<div class="sub-label">Mening fanlarim</div><div class="chips wrap">${own.map(chip)}</div>` : ''}
      ${st.length ? html`<div class="sub-label">O‘quvchi fanlari</div><div class="chips wrap">${st.map(chip)}</div>` : ''}`;
  };

  const formHtml = !students.length
    ? html`<div class="card">${emptyState('users', 'Hali o‘quvchilar yo‘q', 'Baho qo‘yish uchun avval o‘quvchini ulang', html`<button class="btn" data-go="connect">${icon('link', 18)} O‘quvchi taklif qilish</button>`)}</div>`
    : html`<form class="card" id="grade-form" novalidate>
          <div class="field"><span class="field-label">1. O‘quvchi</span>
            <div class="chips" data-pick="student_id">${students.map((s) => html`<button type="button" class="chip ${f.student_id === s.id ? 'active' : ''}" data-v="${s.id}">${s.full_name}</button>`)}</div></div>
          <div class="field"><span class="field-label">2. Fan</span>
            <div id="subject-chips" data-pick="subject_id">${subjectChips()}</div></div>
          <div class="field"><span class="field-label">3. Baho</span>${gradePicker(f.grade)}</div>
          <label class="field"><span class="field-label">4. Izoh (ixtiyoriy) <span class="counter" data-counter="comment"></span></span>
            <textarea class="textarea" name="comment" maxlength="500" placeholder="Masalan: Uy vazifasi a’lo bajarilgan">${f.comment}</textarea></label>
          <div class="field"><span class="field-label">5. Imzo</span><div id="sig-box">${signatureBlock(sig, { compact: true })}</div></div>
          <button class="btn block" type="submit" id="grade-save">${icon('check', 19, 2.3)} Imzolash va saqlash</button>
          <div class="hint center">${icon('clock', 13)} Sana va vaqt saqlash paytida avtomatik yoziladi va o‘zgartirilmaydi</div>
        </form>`;

  const historyHtml = (items) => (items.length
    ? html`<div class="list" id="hist">${items.map((g) => gradeRow(g, { who: 'student', actions: true }))}</div>`
    : html`<div class="card">${emptyState('star', 'Hozircha baholar yo‘q', 'Qo‘yilgan baholar shu yerda ko‘rinadi')}</div>`);

  return {
    html: html`${pageHead('Baholash', 'O‘quvchiga baho qo‘ying')}
      ${formHtml}
      <div class="section"><div class="section-head"><h2 class="section-title">Baholar tarixi</h2></div>
        <div id="hist-wrap">${historyHtml(historyItems)}</div>
        <button class="btn ghost sm more" id="hist-more" ${history.has_more ? '' : raw('hidden')}>Ko‘proq ko‘rsatish</button>
      </div>`,
    mount(root) {
      bindCommon(root);
      const form = root.querySelector('#grade-form');
      const wrap = root.querySelector('#hist-wrap');
      const rebindHistory = () => bindGradeActions(wrap, historyItems, refresh);
      rebindHistory();

      const more = root.querySelector('#hist-more');
      more.onclick = () => withLoading(more, async () => {
        try {
          const page = await api.listGrades({ limit: 20, offset: nextOffset });
          historyItems = historyItems.concat(page.items);
          nextOffset = page.next_offset;
          wrap.innerHTML = String(historyHtml(historyItems));
          rebindHistory();
          more.hidden = !page.has_more;
        } catch (err) { toast(err.message, 'err'); }
      });

      if (!form) return;
      const save = form.querySelector('#grade-save');
      const subjectBox = form.querySelector('#subject-chips');
      const validate = () => { save.disabled = !(f.student_id && f.subject_id && f.grade !== null && sig); };
      const sigBox = form.querySelector('#sig-box');
      const bindSig = () => {
        sigBox.querySelector('[data-resign]').onclick = () => openSignaturePad((newSig) => {
          sig = newSig;
          sigBox.innerHTML = String(signatureBlock(sig, { compact: true }));
          bindSig(); validate();
        });
      };
      bindSig();

      const bindSubjects = () => {
        bindCommon(subjectBox);
        subjectBox.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
          f.subject_id = Number(c.dataset.v);
          subjectBox.querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x === c));
          haptic('select'); validate();
        }));
      };
      bindSubjects();

      form.querySelectorAll('[data-pick=student_id] .chip').forEach((c) => c.addEventListener('click', () => {
        f.student_id = Number(c.dataset.v);
        form.querySelectorAll('[data-pick=student_id] .chip').forEach((x) => x.classList.toggle('active', x === c));
        fixSubject();
        subjectBox.innerHTML = String(subjectChips());
        bindSubjects();
        haptic('select'); validate();
      }));

      bindPicker(form, (g) => { f.grade = g; validate(); });
      bindCounter(form);
      const ta = form.querySelector('textarea');
      ta.addEventListener('input', () => { f.comment = ta.value; });

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        withLoading(save, async () => {
          try {
            await api.createGrade({ student_id: f.student_id, subject_id: f.subject_id, grade: f.grade, comment: f.comment });
            toast('Baho imzolandi va saqlandi');
            f.grade = null; f.comment = '';
            refresh();
          } catch (err) { toast(err.message, 'err'); }
        });
      });
      validate();
    },
  };
}

// ======================================================================
// Fanlar (ustoz va o'quvchi uchun umumiy)
// ======================================================================
async function subjectsView() {
  const isTeacher = state.user.role === 'teacher';
  const [{ items }, dash] = await Promise.all([api.listSubjects(), isTeacher ? null : api.dashboard()]);
  const graded = dash?.stats?.subjects ?? [];
  const multiTeacher = (dash?.stats?.teachers?.length ?? 0) > 1;

  return {
    html: html`
      ${pageHead(isTeacher ? 'Fanlar' : 'Fanlarim', items.length ? `${items.length} ta fan` : 'Fanlaringizni qo‘shing')}
      <form class="inline-form" id="add-subject" autocomplete="off">
        <input class="input" name="name" maxlength="60" placeholder="Fan nomi, masalan: Matematika" required>
        <button class="btn" type="submit" aria-label="Qo‘shish">${icon('plus', 20, 2.3)} Qo‘shish</button>
      </form>
      ${isTeacher ? html`<div class="hint">Baho shu fanlaringiz yoki o‘quvchining o‘zi qo‘shgan fanlari bo‘yicha qo‘yiladi.</div>`
        : html`<div class="hint">Bu sizning shaxsiy fanlar ro‘yxatingiz. Sizga ulangan ustozlar uni ko‘radi va shu fanlar bo‘yicha ham baho qo‘ya oladi. Baho qo‘yilgan fanni o‘chirib bo‘lmaydi.</div>`}
      <div class="section">
        ${items.length ? html`<div class="list stagger">${items.map((s) => html`
          <div class="row">
            <div class="sq">${icon('book', 20)}</div>
            <div class="row-main"><div class="row-title">${s.name}</div>
              <div class="row-sub">${s.grade_count ? html`${s.grade_count} ta baho · o‘rtacha ${avgText(s.average)}` : (isTeacher ? 'Hozircha baholar yo‘q' : `Qo‘shilgan: ${formatDate(s.created_at, false)}`)}</div></div>
            <div class="row-actions">
              <button class="icon-btn" data-rename="${s.id}" aria-label="Tahrirlash">${icon('edit', 18)}</button>
              <button class="icon-btn danger" data-delete="${s.id}" aria-label="O‘chirish">${icon('trash', 18)}</button>
            </div>
          </div>`)}</div>`
          : html`<div class="card">${emptyState('book', 'Fanlar ro‘yxati bo‘sh', 'Yuqoridagi maydonga istalgan fan nomini yozib qo‘shing')}</div>`}
      </div>
      ${!isTeacher && graded.length ? html`<div class="section"><div class="section-head"><h2 class="section-title">Ustozlar baholagan fanlar</h2></div>
        <div class="list">${graded.map((s) => html`<div class="row compact">
          <div class="row-main"><div class="row-title">${s.subject.name}</div><div class="row-sub">${s.total} ta baho${multiTeacher ? html` · ${s.teacher.full_name}` : ''}</div></div>
          <span class="chip-avg ${avgClass(s.average)}">${avgText(s.average)}</span></div>`)}</div></div>` : ''}`,
    mount(root) {
      const form = root.querySelector('#add-subject');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const btn = form.querySelector('button');
        withLoading(btn, async () => {
          try { await api.createSubject(form.name.value); toast('Fan qo‘shildi'); refresh(); } catch (err) { toast(err.message, 'err'); }
        });
      });
      const byId = new Map(items.map((s) => [String(s.id), s]));
      root.querySelectorAll('[data-rename]').forEach((b) => b.addEventListener('click', () => renameSubjectSheet(byId.get(b.dataset.rename))));
      root.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', async () => {
        const s = byId.get(b.dataset.delete);
        const yes = await confirmSheet({
          title: 'Fanni o‘chirish',
          text: s.grade_count && isTeacher ? `“${s.name}” fani va unga siz qo‘ygan ${s.grade_count} ta baho butunlay o‘chiriladi.` : `“${s.name}” fani ro‘yxatdan o‘chiriladi.`,
          ok: 'O‘chirish', danger: true,
        });
        if (!yes) return;
        try { await api.deleteSubject(s.id); toast('Fan o‘chirildi'); refresh(); } catch (err) { toast(err.message, 'err'); }
      }));
    },
  };
}

function renameSubjectSheet(s) {
  openSheet(String(html`
    <h3 class="sheet-title">Fan nomini tahrirlash</h3>
    <p class="sheet-text">Yangi nomni kiriting</p>
    <label class="field"><input class="input" name="name" maxlength="60" value="${s.name}"></label>
    <div class="btn-row"><button class="btn ghost" data-close>Bekor qilish</button><button class="btn" data-save>Saqlash</button></div>`), {
    onMount(el) {
      el.querySelector('[data-close]').onclick = () => closeSheet();
      const save = el.querySelector('[data-save]');
      const input = el.querySelector('input');
      const run = () => withLoading(save, async () => {
        try { await api.updateSubject(s.id, input.value); closeSheet(); toast('Fan nomi yangilandi'); refresh(); } catch (err) { toast(err.message, 'err'); }
      });
      save.onclick = run;
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
    },
  });
}

// ======================================================================
// USTOZ: Ulanish (kod + so'rovlar)
// ======================================================================
async function teacherConnect() {
  const [{ code, bot_username: bot }, { items: requests }] = await Promise.all([api.getInviteCode(), api.listJoinRequests()]);
  if (bot) state.bot = bot;
  if (state.pending !== requests.length) { state.pending = requests.length; renderNav(); }

  return {
    html: html`
      ${pageHead('Ulanish', 'O‘quvchilarni taklif qiling')}
      ${code ? html`<div class="card code-card">
          <div class="muted" style="font-size:13px;font-weight:600">ULANISH KODI</div>
          <div class="code-digits" aria-label="Kod ${code.code}">${code.code.split('').map((d) => html`<span>${d}</span>`)}</div>
          <div class="code-exp">${icon('clock', 15)} <span id="code-exp">Amal qiladi: ${timeLeft(code.expires_at)}</span></div>
          <div class="code-actions">
            <button class="btn soft" data-copy>${icon('copy', 18)} Nusxalash</button>
            <button class="btn" data-share>${icon('share', 18)} Ulashish</button>
            <button class="btn ghost sm" data-new>${icon('refresh', 16)} Yangi kod</button>
            <button class="btn ghost sm" data-revoke>${icon('x', 16)} Bekor qilish</button>
          </div>
        </div>`
        : html`<div class="card">${emptyState('key', 'Faol kod yo‘q', 'Kod yarating va uni o‘quvchiga yuboring. Kod 24 soat amal qiladi.',
          html`<button class="btn" data-new>${icon('key', 18)} Kod yaratish</button>`)}</div>`}
      <div class="hint" style="margin-top:10px">O‘quvchi “Ustozlarim” bo‘limida kodni kiritadi. Bog‘lanish faqat siz tasdiqlaganingizdan so‘ng faollashadi.</div>

      <div class="section"><div class="section-head"><h2 class="section-title">Kelgan so‘rovlar</h2>${requests.length ? html`<span class="badge-dot">${requests.length}</span>` : ''}</div>
        ${requests.length ? html`<div class="list stagger">${requests.map((r) => html`
          <div class="row">
            ${avatar(r.student.full_name, r.student.id)}
            <div class="row-main"><div class="row-title">${r.student.full_name}</div><div class="row-sub">${formatDate(r.created_at)}</div></div>
            <div class="row-actions">
              <button class="btn danger sm" data-reject="${r.id}" aria-label="Rad etish">${icon('x', 18, 2.3)}</button>
              <button class="btn sm" data-approve="${r.id}" aria-label="Tasdiqlash">${icon('check', 18, 2.3)}</button>
            </div>
          </div>`)}</div>`
          : html`<div class="card">${emptyState('inbox', 'Yangi so‘rovlar yo‘q', 'O‘quvchi kod bilan so‘rov yuborganda, shu yerda va botda xabar olasiz')}</div>`}
      </div>`,
    mount(root) {
      if (code) {
        const exp = root.querySelector('#code-exp');
        timers.push(setInterval(() => {
          exp.textContent = `Amal qiladi: ${timeLeft(code.expires_at)}`;
          if (code.expires_at <= Math.floor(Date.now() / 1000)) refresh();
        }, 30000));
        root.querySelector('[data-copy]').onclick = () => copyText(code.code);
        root.querySelector('[data-share]').onclick = () => shareCode(code.code);
        root.querySelector('[data-revoke]').onclick = async () => {
          const yes = await confirmSheet({ title: 'Kodni bekor qilish', text: 'Bu kod bilan endi so‘rov yuborib bo‘lmaydi.', ok: 'Bekor qilish', danger: true });
          if (!yes) return;
          try { await api.revokeInviteCode(); toast('Kod bekor qilindi'); refresh(); } catch (err) { toast(err.message, 'err'); }
        };
      }
      root.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => withLoading(b, async () => {
        try { await api.createInviteCode(); toast('Yangi kod yaratildi'); refresh(); } catch (err) { toast(err.message, 'err'); }
      })));
      const respond = (id, action, btn) => withLoading(btn, async () => {
        try {
          await api.respondJoinRequest(id, action);
          toast(action === 'approve' ? 'O‘quvchi qo‘shildi' : 'So‘rov rad etildi');
          refresh();
        } catch (err) { toast(err.message, 'err'); refresh(); }
      });
      root.querySelectorAll('[data-approve]').forEach((b) => b.addEventListener('click', () => respond(Number(b.dataset.approve), 'approve', b)));
      root.querySelectorAll('[data-reject]').forEach((b) => b.addEventListener('click', async () => {
        const yes = await confirmSheet({ title: 'So‘rovni rad etish', text: 'O‘quvchi ro‘yxatingizga qo‘shilmaydi.', ok: 'Rad etish', danger: true });
        if (yes) respond(Number(b.dataset.reject), 'reject', b);
      }));
    },
  };
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const t = document.createElement('textarea');
    t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); } catch { /* ignore */ }
    t.remove();
  }
  toast('Kod nusxalandi');
}

function shareCode(code) {
  const link = state.bot ? `https://t.me/${state.bot}?start=join_${code}` : '';
  const text = `📚 Kundalik: menga o‘quvchi sifatida ulaning!\n🔑 Ulanish kodi: ${code}${link ? '' : '\nBotda “Ustozlarim” bo‘limiga kodni kiriting.'}`;
  const url = `https://t.me/share/url?url=${encodeURIComponent(link || code)}&text=${encodeURIComponent(text)}`;
  haptic('light');
  if (tg()?.openTelegramLink) tg().openTelegramLink(url);
  else window.open(url, '_blank', 'noopener');
}

// ======================================================================
// O'QUVCHI: Bosh sahifa
// ======================================================================
async function studentHome() {
  const { user, stats } = await api.dashboard();
  state.user = user;
  const multi = stats.teachers.length > 1;
  return {
    html: html`<div class="stagger">
      <div class="greet"><div class="greet-hello">Assalomu alaykum,</div><div class="greet-name">${user.first_name} 👋</div></div>
      ${hero(stats, 'Umumiy o‘rtacha baho')}
      <div class="tiles">
        ${tile('star', stats.total, 'Jami baholar', 'grades')}
        ${tile('book', stats.subject_count, 'Fanlar', 'subjects')}
        ${tile('teacher', stats.teacher_count, 'Ustozlar', 'teachers')}
      </div>
      ${!stats.teacher_count ? html`<button class="banner" data-go="teachers" style="background:var(--accent-soft)">
        <div class="sq" style="background:var(--accent);color:var(--accent-text)">${icon('link', 20)}</div>
        <div class="row-main"><div class="row-title">Ustozga ulaning</div><div class="row-sub">Ustozingiz bergan 6 xonali kodni kiriting</div></div>
        ${icon('chevron', 18)}</button>` : ''}
      ${distribution(stats.distribution, stats.total)}
      ${subjectStats(stats.subjects, { showTeacher: multi })}
      ${recentGrades(stats.recent, multi ? 'teacher' : null)}
    </div>`,
    mount: bindCommon,
  };
}

// ======================================================================
// O'QUVCHI: Baholarim
// ======================================================================
async function studentGrades() {
  const f = state.gradeFilter;
  const [{ stats }, page] = await Promise.all([
    api.dashboard(),
    api.listGrades({ subject_id: f.subject_id ?? undefined, teacher_id: f.teacher_id ?? undefined, limit: 50 }),
  ]);
  const teachers = stats.teachers.map((t) => t.teacher);
  // Fan filtrlari (ustoz tanlansa — faqat o'sha ustoz fanlari)
  const subjectMap = new Map();
  for (const s of stats.subjects) {
    if (f.teacher_id && s.teacher.id !== f.teacher_id) continue;
    subjectMap.set(s.subject.id, s.subject.name);
  }
  if (f.subject_id && !subjectMap.has(f.subject_id)) f.subject_id = null;

  let items = page.items;
  let nextOffset = page.next_offset;

  const body = (list) => {
    if (!list.length) return html`<div class="card">${emptyState('star', 'Hozircha baholar yo‘q', f.subject_id || f.teacher_id ? 'Tanlangan filtr bo‘yicha baho topilmadi' : 'Ustozingiz baho qo‘yganda shu yerda ko‘rinadi')}</div>`;
    // Bir nechta ustoz bo'lsa — har bir ustoz baholari alohida guruhda
    if (!f.teacher_id && teachers.length > 1) {
      const groups = new Map();
      for (const g of list) {
        if (!groups.has(g.teacher.id)) groups.set(g.teacher.id, { teacher: g.teacher, items: [] });
        groups.get(g.teacher.id).items.push(g);
      }
      return html`${[...groups.values()].map((grp) => {
        const sum = grp.items.reduce((a, g) => a + g.grade, 0);
        return html`<div class="teacher-group">
          <div class="group-head">${avatar(grp.teacher.full_name, grp.teacher.id)}<b>${grp.teacher.full_name}</b>
            <span class="chip-avg ${avgClass(sum / grp.items.length)}">${avgText(Math.round((sum / grp.items.length) * 100) / 100)}</span></div>
          <div class="list">${grp.items.map((g) => gradeRow(g, { who: null }))}</div></div>`;
      })}`;
    }
    return html`<div class="list">${list.map((g) => gradeRow(g, { who: teachers.length > 1 ? 'teacher' : null }))}</div>`;
  };

  return {
    html: html`
      ${pageHead('Baholarim', stats.total ? `Jami ${stats.total} ta baho · o‘rtacha ${avgText(stats.average)}` : '')}
      ${teachers.length > 1 ? html`<div class="chips" data-filter="teacher_id">
        <button class="chip ${!f.teacher_id ? 'active' : ''}" data-v="">Barcha ustozlar</button>
        ${teachers.map((t) => html`<button class="chip ${f.teacher_id === t.id ? 'active' : ''}" data-v="${t.id}">${t.full_name}</button>`)}</div>` : ''}
      ${subjectMap.size ? html`<div class="chips mt8" data-filter="subject_id">
        <button class="chip ${!f.subject_id ? 'active' : ''}" data-v="">Barcha fanlar</button>
        ${[...subjectMap].map(([id, name]) => html`<button class="chip ${f.subject_id === id ? 'active' : ''}" data-v="${id}">${name}</button>`)}</div>` : ''}
      <div class="section" style="margin-top:12px"><div id="g-body">${body(items)}</div>
        <button class="btn ghost sm more" id="g-more" ${page.has_more ? '' : raw('hidden')}>Ko‘proq ko‘rsatish</button></div>`,
    mount(root) {
      root.querySelectorAll('[data-filter]').forEach((grp) => grp.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => {
        f[grp.dataset.filter] = c.dataset.v ? Number(c.dataset.v) : null;
        haptic('select');
        renderTab();
      })));
      const more = root.querySelector('#g-more');
      more.onclick = () => withLoading(more, async () => {
        try {
          const next = await api.listGrades({ subject_id: f.subject_id ?? undefined, teacher_id: f.teacher_id ?? undefined, limit: 50, offset: nextOffset });
          items = items.concat(next.items); nextOffset = next.next_offset;
          root.querySelector('#g-body').innerHTML = String(body(items));
          more.hidden = !next.has_more;
        } catch (err) { toast(err.message, 'err'); }
      });
    },
  };
}

// ======================================================================
// O'QUVCHI: Ustozlarim (ulanish + ro'yxat)
// ======================================================================
const STATUS = { pending: 'Kutilmoqda', approved: 'Tasdiqlandi', rejected: 'Rad etildi', cancelled: 'Bekor qilindi' };

async function studentTeachers() {
  const [{ items: teachers }, { items: requests }] = await Promise.all([api.listConnections(), api.listJoinRequests()]);
  const visibleRequests = requests.filter((r) => r.status === 'pending' || (Date.now() / 1000 - r.updated_at) < 7 * 86400).slice(0, 10);
  const prefill = state.joinCode ?? '';

  return {
    html: html`
      ${pageHead('Ustozlarim', teachers.length ? `${teachers.length} ta ustoz` : '')}
      <form class="card" id="join" autocomplete="off" novalidate>
        <div class="row-title" style="margin-bottom:4px">Ustozga ulanish</div>
        <div class="muted" style="font-size:13.5px;margin-bottom:14px">Ustozingiz bergan 6 xonali kodni kiriting</div>
        <input class="input code-input" name="code" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="••••••" value="${prefill}" aria-label="Ulanish kodi">
        <button class="btn block mt12" type="submit" id="join-btn">${icon('link', 18)} So‘rov yuborish</button>
      </form>

      ${visibleRequests.length ? html`<div class="section"><div class="section-head"><h2 class="section-title">So‘rovlarim</h2></div>
        <div class="list">${visibleRequests.map((r) => html`
          <div class="row">
            ${avatar(r.teacher.full_name, r.teacher.id)}
            <div class="row-main"><div class="row-title">${r.teacher.full_name}</div><div class="row-sub">${formatDate(r.created_at)}</div></div>
            <div class="row-end"><span class="pill ${r.status}">${STATUS[r.status]}</span>
              ${r.status === 'pending' ? html`<button class="icon-btn danger" data-cancel="${r.id}" aria-label="Bekor qilish">${icon('x', 18)}</button>` : ''}</div>
          </div>`)}</div></div>` : ''}

      <div class="section"><div class="section-head"><h2 class="section-title">Bog‘langan ustozlar</h2></div>
        ${teachers.length ? html`<div class="list stagger">${teachers.map((t) => html`
          <button class="row" data-teacher="${t.id}">
            ${avatar(t.full_name, t.id)}
            <div class="row-main"><div class="row-title">${t.full_name}</div><div class="row-sub">${t.grade_count ? `${t.grade_count} ta baho` : 'Hozircha baholar yo‘q'}</div></div>
            <div class="row-end">${t.grade_count ? html`<span class="chip-avg ${avgClass(t.average)}">${avgText(t.average)}</span>` : ''}${icon('chevron', 18)}</div>
          </button>`)}</div>`
          : html`<div class="card">${emptyState('teacher', 'Hali ustozlar yo‘q', 'Kod orqali so‘rov yuboring. Ustoz tasdiqlagach, u shu yerda paydo bo‘ladi.')}</div>`}
      </div>`,
    mount(root) {
      const form = root.querySelector('#join');
      const input = form.code;
      const btn = form.querySelector('#join-btn');
      const validate = () => { input.value = input.value.replace(/\D/g, '').slice(0, 6); btn.disabled = input.value.length !== 6; };
      input.addEventListener('input', validate);
      validate();
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        withLoading(btn, async () => {
          try {
            const { request } = await api.sendJoinRequest(input.value);
            state.joinCode = null;
            toast(`So‘rov yuborildi: ${request.teacher.full_name}`);
            refresh();
          } catch (err) { toast(err.message, 'err'); }
        });
      });
      if (prefill) setTimeout(() => btn.focus(), 300);
      root.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', async () => {
        const yes = await confirmSheet({ title: 'So‘rovni bekor qilish', text: 'Ustozga yuborilgan so‘rov bekor qilinadi.', ok: 'Bekor qilish', danger: true });
        if (!yes) return;
        try { await api.cancelJoinRequest(Number(b.dataset.cancel)); toast('So‘rov bekor qilindi'); refresh(); } catch (err) { toast(err.message, 'err'); }
      }));
      root.querySelectorAll('[data-teacher]').forEach((b) => b.addEventListener('click', () => {
        state.gradeFilter = { teacher_id: Number(b.dataset.teacher), subject_id: null };
        go('grades');
      }));
    },
  };
}

// ======================================================================
// Profil
// ======================================================================
async function profileView() {
  const u = state.user;
  const tgUser = tg()?.initDataUnsafe?.user;
  let sig = u.role === 'teacher' ? (await api.getSignature()).signature : null;
  return {
    html: html`
      <div class="profile-head stagger">
        <div style="display:flex;justify-content:center">${avatar(u.full_name, u.id, 'lg')}</div>
        <div class="profile-name">${u.full_name}</div>
        <div class="role-badge">${icon(u.role === 'teacher' ? 'teacher' : 'student', 15)} ${u.role === 'teacher' ? 'Ustoz' : 'O‘quvchi'}</div>
      </div>
      <form class="card" id="profile" autocomplete="off" novalidate>
        <div class="row-title" style="margin-bottom:12px">Shaxsiy ma’lumotlar</div>
        <label class="field"><span class="field-label">Ism</span><input class="input" name="first_name" maxlength="40" value="${u.first_name}"></label>
        <label class="field"><span class="field-label">Familiya</span><input class="input" name="last_name" maxlength="40" value="${u.last_name}"></label>
        <button class="btn block" type="submit" id="p-save" disabled>Saqlash</button>
      </form>
      ${u.role === 'teacher' ? html`<div class="section"><div class="section-head"><h2 class="section-title">Imzom</h2></div>
        <div id="p-sig">${signatureBlock(sig)}</div>
        <div class="hint">Imzo qo‘ygan har bir bahongizni tasdiqlaydi. Qayta chizsangiz, eski baholar avvalgi imzo bilan qoladi.</div></div>` : ''}
      <div class="section"><div class="list">
        <div class="row compact"><div class="row-main"><div class="row-sub">Telegram akkaunt</div><div class="row-title">${tgUser?.username ? `@${tgUser.username}` : (tgUser ? `${tgUser.first_name ?? ''} ${tgUser.last_name ?? ''}` : '—')}</div></div></div>
        <div class="row compact"><div class="row-main"><div class="row-sub">Ro‘yxatdan o‘tgan sana</div><div class="row-title">${formatDate(u.created_at, false)}</div></div></div>
        <div class="row compact"><div class="row-main"><div class="row-sub">Rol</div><div class="row-title">${u.role === 'teacher' ? 'Ustoz' : 'O‘quvchi'}</div></div></div>
      </div></div>
      <div class="footer-note">Kundalik · Telegram akkauntingiz orqali xavfsiz kirish</div>`,
    mount(root) {
      const pSig = root.querySelector('#p-sig');
      const bindSig = () => {
        pSig?.querySelector('[data-resign]')?.addEventListener('click', () => openSignaturePad((newSig) => {
          sig = newSig;
          pSig.innerHTML = String(signatureBlock(sig));
          bindSig();
        }));
      };
      bindSig();
      const form = root.querySelector('#profile');
      const save = form.querySelector('#p-save');
      form.addEventListener('input', () => {
        save.disabled = !(form.first_name.value.trim() && form.last_name.value.trim())
          || (form.first_name.value.trim() === u.first_name && form.last_name.value.trim() === u.last_name);
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        withLoading(save, async () => {
          try {
            const { user } = await api.updateProfile({ first_name: form.first_name.value, last_name: form.last_name.value });
            state.user = user; toast('Profil yangilandi'); refresh();
          } catch (err) { toast(err.message, 'err'); }
        });
      });
    },
  };
}

boot();
