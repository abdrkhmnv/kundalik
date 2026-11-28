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
 * Mini App manzili. Tartib:
 *  1) config.MINI_APP_URL (qo'lda yozilgan bo'lsa);
 *  2) shu chat uchun o'rnatilgan menyu tugmasi (web_app);
 *  3) @BotFather'da o'rnatilgan umumiy (default) menyu tugmasi.
 * Telegram chat uchun alohida tugma bo'lmasa {type: 'default'} qaytaradi,
 * shuning uchun umumiy tugma ham alohida so'raladi. Topilgan manzil keshlanadi.
 */
let cachedMiniAppUrl = null;

/** Keshni tozalash (testlar uchun). */
export function resetMiniAppUrlCache() { cachedMiniAppUrl = null; }

function webAppUrl(btn) {
  return btn?.type === 'web_app' && typeof btn.web_app?.url === 'string' && btn.web_app.url ? btn.web_app.url : null;
}

export async function miniAppUrl(chatId) {
  if (MINI_APP_URL) return MINI_APP_URL;
  if (chatId) {
    try {
      const url = webAppUrl(await api.getChatMenuButton({ chat_id: chatId }));
      if (url) return url;
    } catch (err) {
      console.log('getChatMenuButton(chat) failed', err?.code ?? 'unknown');
    }
  }
  try {
    const url = webAppUrl(await api.getChatMenuButton({}));
    if (url) { cachedMiniAppUrl = url; return url; }
  } catch (err) {
    console.log('getChatMenuButton(default) failed', err?.code ?? 'unknown');
  }
  return cachedMiniAppUrl;
}

/** Berilgan so'rov parametrlari bilan Mini App tugmasi. */
export async function openAppButton(chatId, text = '📖 Kundalikni ochish', query = '') {
  const url = await miniAppUrl(chatId);
  if (!url) return null;
  const full = query ? `${url}${url.includes('?') ? '&' : '?'}${query}` : url;
  return { text, web_app: { url: full } };
}
