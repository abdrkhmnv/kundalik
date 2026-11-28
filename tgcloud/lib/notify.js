// Telegram bot orqali bildirishnomalar. Xatolar asosiy amalni buzmasligi kerak.
// Loglarga faqat xato kodi yoziladi — matn, token yoki shaxsiy ma'lumot yozilmaydi.

import { api } from 'sdk';
import { MINI_APP_URL } from './config.js';

let cachedBotUsername = null;

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export async function send(chatId, text, extra = {}) {
  try {
    await api.sendMessage({ chat_id: chatId, text, parse_mode: 'HTML', ...extra });
    return true;
  } catch (err) {
    console.log('notify.send failed', err?.code ?? 'unknown');
    return false;
  }
}

/** Bot username (ulashish havolalari uchun). Isolate ichida keshlanadi. */
export async function botUsername() {
  if (cachedBotUsername) return cachedBotUsername;
  try {
    const me = await api.getMe();
    cachedBotUsername = me?.username ?? null;
  } catch (err) {
    console.log('getMe failed', err?.code ?? 'unknown');
  }
  return cachedBotUsername;
}

/**
 * Mini App manzili: avval config.MINI_APP_URL, bo'lmasa @BotFather'da
 * sozlangan menyu tugmasining web_app manzili.
 */
export async function miniAppUrl(chatId) {
  if (MINI_APP_URL) return MINI_APP_URL;
  try {
    const btn = await api.getChatMenuButton(chatId ? { chat_id: chatId } : {});
    if (btn?.type === 'web_app' && btn.web_app?.url) return btn.web_app.url;
  } catch (err) {
    console.log('getChatMenuButton failed', err?.code ?? 'unknown');
  }
  return null;
}

/** Berilgan so'rov parametrlari bilan Mini App tugmasi. */
export async function openAppButton(chatId, text = '📖 Kundalikni ochish', query = '') {
  const url = await miniAppUrl(chatId);
  if (!url) return null;
  const full = query ? `${url}${url.includes('?') ? '&' : '?'}${query}` : url;
  return { text, web_app: { url: full } };
}
