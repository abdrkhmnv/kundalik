// UI yordamchilari: xavfsiz HTML shablon, ikonlar, toast, bottom sheet, formatlash.

// ---------- Xavfsiz HTML ----------
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(s);

/** Tagged template: barcha qiymatlar avtomatik escape qilinadi (XSS himoyasi). */
export function html(strings, ...values) {
  let out = '';
  strings.forEach((s, i) => {
    out += s;
    if (i < values.length) out += render(values[i]);
  });
  return new Raw(out);
}
function render(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(render).join('');
  return esc(v);
}

// ---------- Ikonlar (inline SVG) ----------
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  book: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/><path d="M8 7h8M8 11h5"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  teacher: '<path d="M2 9.5 12 5l10 4.5L12 14z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9.5V15"/>',
  student: '<path d="M4 19V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13"/><path d="M4 19a2 2 0 0 0 2 2h14"/><path d="m9 9 2 2 4-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  share: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v12M7 8l5-5 5 5"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 21v-5h-5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  inbox: '<path d="M3 13h5l1.5 3h5l1.5-3h5"/><path d="M5 5h14l2 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
  comment: '<path d="M4 5h16v11H8l-4 4z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  pen: '<path d="M3 21c3-1 5-3 6-6"/><path d="M14.5 4.5 19.5 9.5 10 19l-5 1 1-5z"/>',
  eraser: '<path d="m7 21-4-4a2 2 0 0 1 0-2.8L13.2 4a2 2 0 0 1 2.8 0l4 4a2 2 0 0 1 0 2.8L11 21"/><path d="M7 21h14M9 11l5 5"/>',
};
export function icon(name, size = 22, stroke = 1.9) {
  return raw(`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] ?? ''}</svg>`);
}

// ---------- Formatlash ----------
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const pad = (n) => String(n).padStart(2, '0');

export function formatDate(ts, withTime = true) {
  if (!ts) return '';
  const d = new Date(ts * 1000);
  const nowD = new Date();
  const today = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate());
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = Math.round((today - day) / 86400000);
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  let date;
  if (diff === 0) date = 'Bugun';
  else if (diff === 1) date = 'Kecha';
  else date = `${d.getDate()}-${MONTHS[d.getMonth()]}${d.getFullYear() !== nowD.getFullYear() ? ` ${d.getFullYear()}` : ''}`;
  return withTime ? `${date}, ${time}` : date;
}

export function timeLeft(expiresAt) {
  const s = Math.max(0, expiresAt - Math.floor(Date.now() / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (s <= 0) return 'muddati tugadi';
  if (h > 0) return `${h} soat ${m} daqiqa`;
  if (m > 0) return `${m} daqiqa`;
  return 'bir daqiqadan kam';
}

export function avgText(v) {
  if (v === null || v === undefined) return '—';
  return Number(v).toFixed(Number.isInteger(v) ? 0 : 1).replace('.', ',');
}
export const avgClass = (v) => (v === null || v === undefined ? '' : `c${Math.max(0, Math.min(5, Math.round(v)))}`);
export const gradeColor = (g) => `var(--g${g})`;

export function plural(n, word) { return `${n} ta ${word}`; }

// ---------- Avatar ----------
const AV_COLORS = ['#5b5bf7', '#8b5cf6', '#ec4899', '#f97316', '#12b76a', '#0ea5e9', '#14b8a6', '#eab308'];
export function avatar(name, id = 0, cls = '') {
  const parts = String(name ?? '').trim().split(/\s+/);
  const initials = ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
  const color = AV_COLORS[Math.abs(Number(id) || 0) % AV_COLORS.length];
  return html`<div class="avatar ${cls}" style="background:${raw(color)}">${initials}</div>`;
}

export function gradeBadge(g, cls = '') {
  return html`<div class="gb g${raw(String(Number(g)))} ${cls}" aria-label="Baho ${g}">${g}</div>`;
}

// ---------- Telegram ----------
export const tg = () => window.Telegram?.WebApp;
export function haptic(type = 'light') {
  try {
    const h = tg()?.HapticFeedback;
    if (!h) return;
    if (type === 'success' || type === 'error' || type === 'warning') h.notificationOccurred(type);
    else if (type === 'select') h.selectionChanged();
    else h.impactOccurred(type);
  } catch { /* eski klientlar */ }
}

// ---------- Toast ----------
export function toast(message, kind = 'ok') {
  const root = document.getElementById('toast-root');
  // Bir vaqtda ko'pi bilan 2 ta xabar
  while (root.children.length >= 2) root.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = `toast ${kind === 'err' ? 'err' : ''}`;
  el.innerHTML = String(html`${icon(kind === 'err' ? 'info' : 'check', 18, 2.2)}<span>${message}</span>`);
  root.appendChild(el);
  haptic(kind === 'err' ? 'error' : 'success');
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, kind === 'err' ? 3600 : 2200);
}

// ---------- Bottom sheet ----------
let activeSheet = null;
export function openSheet(content, { onMount } = {}) {
  closeSheet(true);
  const root = document.getElementById('sheet-root');
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.innerHTML = `<div class="sheet-grip"></div>${content}`;
  root.append(backdrop, sheet);
  backdrop.addEventListener('click', () => closeSheet());
  activeSheet = { backdrop, sheet };
  onMount?.(sheet);
  const first = sheet.querySelector('input, textarea');
  if (first) setTimeout(() => first.focus(), 250);
  return sheet;
}
export function closeSheet(instant = false) {
  if (!activeSheet) return;
  const { backdrop, sheet } = activeSheet;
  activeSheet = null;
  if (instant) { backdrop.remove(); sheet.remove(); return; }
  sheet.classList.add('closing'); backdrop.classList.add('closing');
  setTimeout(() => { backdrop.remove(); sheet.remove(); }, 220);
}
export const sheetOpen = () => Boolean(activeSheet);

/** Tasdiqlash oynasi. Promise<boolean> */
export function confirmSheet({ title, text, ok = 'Tasdiqlash', danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v) => { if (!settled) { settled = true; resolve(v); closeSheet(); } };
    openSheet(String(html`
      <h3 class="sheet-title">${title}</h3>
      <p class="sheet-text">${text}</p>
      <div class="btn-row">
        <button class="btn ghost" data-act="no">Bekor qilish</button>
        <button class="btn ${danger ? 'danger' : ''}" data-act="yes">${ok}</button>
      </div>`), {
      onMount(el) {
        el.querySelector('[data-act=no]').onclick = () => done(false);
        el.querySelector('[data-act=yes]').onclick = () => done(true);
        el.previousSibling?.addEventListener('click', () => done(false));
      },
    });
  });
}

/** Tugmani yuklanish holatiga o'tkazib, amalni bajaradi. */
export async function withLoading(btn, fn) {
  if (!btn || btn.classList.contains('loading')) return;
  btn.classList.add('loading');
  btn.disabled = true;
  try { return await fn(); } finally { btn.classList.remove('loading'); btn.disabled = false; }
}

// ---------- Imzo ----------
export const SIG_W = 1000;
export const SIG_H = 400;
const SIG_PATH_RE = /^[ML0-9 ]+$/;

/** Saqlangan imzoni SVG sifatida ko'rsatadi (path faqat server qurgan M/L buyruqlari). */
export function signatureSvg(path, cls = '') {
  if (!path || !SIG_PATH_RE.test(path)) return html`<div class="sig-svg ${cls} sig-missing">Imzo yo‘q</div>`;
  return raw(`<svg class="sig-svg ${esc(cls)}" viewBox="0 0 ${SIG_W} ${SIG_H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Imzo"><path d="${path}" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
}

/**
 * Chizish maydoni: barmoq, stilus yoki sichqoncha bilan.
 * Nuqtalar mantiqiy koordinatalarda (0..1000 x 0..400) yig'iladi.
 */
export function createSignaturePad(canvas, { onChange } = {}) {
  const MAX_POINTS = 4800;
  const strokes = [];
  let current = null;
  let total = 0;
  const ctx = canvas.getContext('2d');

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    redraw();
  };
  const toLogical = (e) => {
    const r = canvas.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * SIG_W);
    const y = Math.round(((e.clientY - r.top) / r.height) * SIG_H);
    return [Math.max(0, Math.min(SIG_W, x)), Math.max(0, Math.min(SIG_H, y))];
  };
  const style = () => {
    ctx.strokeStyle = getComputedStyle(canvas).color;
    ctx.lineWidth = (7 * canvas.width) / SIG_W;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };
  const px = (p) => [(p[0] / SIG_W) * canvas.width, (p[1] / SIG_H) * canvas.height];
  function drawStroke(st) {
    if (!st.length) return;
    ctx.beginPath();
    let [x, y] = px(st[0]);
    ctx.moveTo(x, y);
    if (st.length === 1) ctx.lineTo(x + 0.5, y);
    for (let i = 1; i < st.length; i++) {
      // Silliq chiziq: o'rta nuqtalar orqali kvadratik egri chiziq
      const [x1, y1] = px(st[i - 1]);
      const [x2, y2] = px(st[i]);
      ctx.quadraticCurveTo(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2);
      if (i === st.length - 1) ctx.lineTo(x2, y2);
    }
    ctx.stroke();
  }
  function redraw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    style();
    strokes.forEach(drawStroke);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (total >= MAX_POINTS) return;
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    current = [toLogical(e)];
    strokes.push(current);
    total += 1;
    redraw();
    onChange?.();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!current) return;
    e.preventDefault();
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of events.length ? events : [e]) {
      const p = toLogical(ev);
      const last = current[current.length - 1];
      if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 3) continue;
      if (total >= MAX_POINTS) break;
      current.push(p);
      total += 1;
    }
    redraw();
  });
  const end = () => { if (current) { current = null; onChange?.(); } };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', end);

  const ro = window.ResizeObserver ? new ResizeObserver(resize) : null;
  ro?.observe(canvas);
  resize();

  return {
    clear() { strokes.length = 0; total = 0; current = null; redraw(); onChange?.(); },
    undo() { strokes.pop(); total = strokes.reduce((a, st) => a + st.length, 0); redraw(); onChange?.(); },
    points: () => total,
    strokes: () => strokes.map((st) => st.map((p) => [p[0], p[1]])),
    destroy() { ro?.disconnect(); },
  };
}
